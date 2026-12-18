// Mengambil nama toko, total dan tanggal dari teks hasil scan struk (OCR).

const TOTAL_LABELS = [
  // urutan = prioritas
  /grand\s*t[o0]ta[l1]/i,
  /t[o0]ta[l1]\s*(bayar|pembayaran|tagihan|belanja|harga|akhir)/i,
  /t[o0]ta[l1]\s*(pesanan|order|transaksi|tagihan)/i,
  /(jumlah|jml)\s*(bayar|tagihan|total)/i,
  /tota[l1]\s*(rp|idr)?\s*[:.]?/i,
  /(amount\s*due|net\s*total|tagihan|jumlah)/i,
];
const NOT_TOTAL = /(sub\s*-?\s*t[o0]ta[l1]|total\s*(item|qty|produk|disk|diskon|hemat|potongan|pajak|ppn|tax|poin|ongkos|ongkir|biaya)|ongkos\s*kirim|ongkir|biaya\s*(layanan|penanganan|jasa|admin)|voucher|kembali|change|tunai|cash|debit|kredit|card|ovo|gopay|dana|qris|bayar\s*:|hemat|disc)/i;
const SKIP_MERCHANT = /(struk|receipt|nota|invoice|jl\.?|jalan|telp|tlp|phone|npwp|no\.|kasir|cashier|tanggal|tgl|date|www|http|@|\d{4,}|pt\.?\s*$|cabang|branch|selamat|welcome|terima kasih)/i;

// "85.000", "85,000", "Rp 1.250.000,00", "85000" -> angka rupiah
export function parseRupiah(str) {
  let s = String(str).replace(/[^\d.,]/g, '');
  if (!/\d/.test(s)) return null;
  s = s.replace(/[.,]\d{2}$/, ''); // sen (",00") dibuang
  const n = parseInt(s.replace(/[.,]/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function numbersIn(line) {
  const out = [];
  line = line.replace(/(?<=[\d.,])[oO]|[oO](?=[\d.,]*\d)/g, '0'); // OCR sering baca 0 jadi O
  const re = /(?:rp\.?\s*)?(\d{1,3}(?:[.,]\s?\d{3})+(?:[.,]\d{2})?|\d{3,9}(?:[.,]\d{2})?)/gi;
  let m;
  while ((m = re.exec(line))) {
    const v = parseRupiah(m[1].replace(/\s/g, ''));
    if (v) out.push(v);
  }
  return out;
}

function cleanMerchant(line) {
  return line
    .replace(/[^A-Za-z0-9&' .-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Toko online / aplikasi: dikenali di mana saja di teks (screenshot tidak selalu diawali nama toko).
const PLATFORMS = [
  ['shopeefood', /shopee\s*food/i], ['tokopedia', /tokopedia/i], ['lazada', /lazada/i],
  ['blibli', /blibli/i], ['tiktok shop', /tiktok\s*shop/i], ['shopee', /shopee(?!\s*pay)/i], ['gofood', /go\s*food/i], ['grabfood', /grab\s*food/i],
  ['gojek', /gojek|goride|gocar/i], ['grab', /\bgrab\b/i], ['traveloka', /traveloka/i], ['tiket.com', /tiket\.com/i],
  ['alfamart', /alfamart/i], ['indomaret', /indomaret/i],
];

export function parseReceipt(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Total: cari baris berlabel total, ambil angka terakhir di baris itu (atau baris berikutnya).
  let total = null;
  for (const label of TOTAL_LABELS) {
    for (let i = lines.length - 1; i >= 0 && total === null; i--) {
      const line = lines[i];
      if (!label.test(line) || NOT_TOTAL.test(line.replace(label, ''))) continue;
      if (NOT_TOTAL.test(line) && !/grand/i.test(line)) continue;
      const nums = numbersIn(line.replace(label, ' '));
      const next = lines[i + 1] && !/[a-z]{3,}/i.test(lines[i + 1]) ? numbersIn(lines[i + 1]) : [];
      const v = nums.at(-1) ?? next.at(-1);
      if (v && v >= 100) total = v;
    }
    if (total !== null) break;
  }
  // Cadangan: angka terbesar yang bukan baris pembayaran/kembalian.
  if (total === null) {
    const cands = lines.filter((l) => !NOT_TOTAL.test(l) && !/telp|npwp|no\.|\d{2}[/-]\d{2}[/-]\d{2,4}/i.test(l)).flatMap(numbersIn);
    total = cands.length ? Math.max(...cands.filter((n) => n < 1e9)) : null;
  }

  // Nama toko: platform yang dikenali, atau baris awal pertama yang berupa nama.
  let merchant = PLATFORMS.find(([, re]) => re.test(text))?.[0] ?? null;
  for (const line of merchant ? [] : lines.slice(0, 6)) {
    const c = cleanMerchant(line);
    const letters = (c.match(/[A-Za-z]/g) ?? []).length;
    if (letters >= 3 && letters / c.length > 0.6 && !SKIP_MERCHANT.test(line)) {
      merchant = c.toLowerCase();
      break;
    }
  }

  // Tanggal: dd/mm/yyyy, dd-mm-yy, dd.mm.yyyy
  let date = null;
  const dm = String(text).match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (dm) {
    const d = +dm[1];
    const mo = +dm[2];
    let y = +dm[3];
    if (y < 100) y += 2000;
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && y >= 2000 && y <= 2100) {
      date = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Cara bayar (misalnya "Metode Pembayaran ShopeePay", "DEBIT BCA") untuk menebak akun.
  const payLine = lines.find((l) => /(metode\s*pembayaran|dibayar\s*(dengan|pakai|via)|bayar\s*(pakai|via)|^debit|^kartu\s*debit|^qris)/i.test(l));
  const payment = payLine
    ? payLine.replace(/(metode\s*pembayaran|dibayar\s*(dengan|pakai|via)|bayar\s*(pakai|via))\s*:?/i, '').replace(/[\d.,:]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase() || null
    : null;

  return { merchant, total, date, payment };
}

// Kalimat untuk kolom ketik, misalnya "solaria 85000".
export function receiptToSentence({ merchant, total, payment }) {
  return [merchant ? `beli di ${merchant}` : 'belanja', total ? String(total) : '', payment ? `dari ${payment}` : '']
    .filter(Boolean).join(' ');
}
