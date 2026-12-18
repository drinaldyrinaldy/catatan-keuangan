// Mesin pembaca kalimat transaksi (tanpa AI).
// parseTransaction("beli makan di solaria 20rb dari BCA") ->
//   { type: 'expense', amount: 20000, accountId: 'bca', categoryId: 'makan', ... }

import {
  ACCOUNTS,
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORY,
  DEFAULT_EXPENSE_CATEGORY,
} from './data.js';

// Salah ketik dan singkatan yang sering muncul.
const TYPO = {
  belim: 'beli', bli: 'beli', bel: 'beli', mkn: 'makan', maem: 'makan',
  trf: 'transfer', trnsfer: 'transfer', tranfer: 'transfer', transfet: 'transfer',
  tarnsfer: 'transfer', transfr: 'transfer', trasnfer: 'transfer',
  dri: 'dari', dr: 'dari', gji: 'gaji', byr: 'bayar', bayr: 'bayar',
  pke: 'pake', pk: 'pake', kmrn: 'kemarin', kemaren: 'kemarin', kmarin: 'kemarin',
  rek: 'rekening',
};

const FILLER = new Set(['rekening', 'akun', 'saldo', 'di', 'e-wallet', 'ewallet', 'bank', 'atm', 'kartu', 'debit', 'lewat']);
const FROM_WORDS = new Set(['dari', 'pakai', 'pake', 'via', 'from', 'pakek', 'potong']);
const TO_WORDS = new Set(['ke', 'masuk', 'to', 'kirim', 'buat']);

const TRANSFER_STRONG = /(?<![a-z])(transfer|tf|pindah|pindahin|mindahin|topup|top up|isi saldo|tariktunai|tarik|setortunai|setor)(?![a-z])/;
const TRANSFER_WEAK = /(?<![a-z])(isi|kirim)(?![a-z])/;
const TOPUP_WORDS = /(?<![a-z])(topup|top up|isi saldo|isi)(?![a-z])/;
const INCOME_WORDS = /(?<![a-z])(masuk|terima|diterima|nerima|dapat|dapet|gajian|cair)(?![a-z])/;
const EXPENSE_WORDS = /(?<![a-z])(beli|bayar|bayarin|belanja|jajan|keluar|habis|checkout|langganan)(?![a-z])/;

const MONTHS = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember', 'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'agu', 'agt', 'sep', 'okt', 'nov', 'des'];

const STOPWORDS = new Set([
  'di', 'ke', 'dari', 'buat', 'untuk', 'utk', 'beli', 'bayar', 'pakai', 'pake', 'via', 'yang', 'dan',
  'sama', 'isi', 'masuk', 'saldo', 'rekening', 'hari', 'ini', 'bulan', 'tadi', 'aku', 'gw', 'gue',
  'saya', 'nya', 'lagi', 'rp', 'the', 'ama', 'abis', 'habis', 'keluar', 'terima', 'dapat', 'dapet',
  ...MONTHS,
]);

const UNIT = { juta: 1e6, jt: 1e6, ribu: 1e3, rb: 1e3, k: 1e3 };

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function wordRegex(phrase) {
  const body = phrase.split(/\s+/).map(escapeRegex).join('\\s+');
  return new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9])`, 'g');
}

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[a.length][b.length];
}

// Ganti potongan teks dengan spasi supaya posisi karakter lain tetap sama.
function mask(text, start, end) {
  return text.slice(0, start) + ' '.repeat(end - start) + text.slice(end);
}

export function normalize(text) {
  let t = String(text).toLowerCase();
  // Buang tanda baca, tapi pertahankan . dan , di dalam angka.
  t = t.replace(/[^a-z0-9.,\s-]/g, ' ');
  t = t.replace(/[.,](?!\d)/g, ' ').replace(/(?<!\d)[.,]/g, ' ');
  t = t.replace(/(?<![a-z])-|-(?![a-z])/g, ' ');
  t = t.replace(/[a-z]+/g, (w) => TYPO[w] ?? w);
  // Frasa yang mengandung nama akun ("tunai") tapi sebenarnya kata kerja.
  t = t.replace(/tarik\s+tunai/g, 'tariktunai').replace(/setor\s+tunai/g, 'setortunai');
  return t.replace(/\s+/g, ' ').trim();
}

function parseNumber(numStr, unit) {
  if (unit) {
    const decimal = /^\d+[.,]\d{1,2}$/.test(numStr);
    const n = decimal ? parseFloat(numStr.replace(',', '.')) : parseInt(numStr.replace(/[.,]/g, ''), 10);
    return Math.round(n * UNIT[unit]);
  }
  if (/^\d{1,3}([.,]\d{3})+$/.test(numStr)) return parseInt(numStr.replace(/[.,]/g, ''), 10);
  if (/[.,]\d{1,2}$/.test(numStr)) return Math.round(parseFloat(numStr.replace(',', '.')));
  return parseInt(numStr.replace(/[.,]/g, ''), 10);
}

function extractDate(text) {
  let offset = 0;
  let t = text;
  const rules = [
    [/(?<![a-z])kemarin lusa(?![a-z])/, () => 2],
    [/(?<![a-z0-9])(\d{1,2}) hari (yang )?(lalu|kemarin)(?![a-z])/, (m) => parseInt(m[1], 10)],
    [/(?<![a-z])kemarin(?![a-z])/, () => 1],
    [/(?<![a-z])(hari ini|tadi pagi|tadi siang|tadi malam|tadi)(?![a-z])/, () => 0],
  ];
  for (const [re, fn] of rules) {
    const m = re.exec(t);
    if (m) {
      offset = Math.max(offset, fn(m));
      t = mask(t, m.index, m.index + m[0].length);
    }
  }
  return { offset, text: t };
}

function extractAmount(text) {
  const re = /(?<![a-z0-9])(?:rp\s*)?(\d+(?:[.,]\d+)*)\s*(juta|jt|ribu|rb|k)?(?![a-z0-9])/g;
  const withUnit = [];
  const plain = [];
  let m;
  while ((m = re.exec(text))) {
    const before = text.slice(0, m.index).trim().split(' ').pop();
    const value = parseNumber(m[1], m[2]);
    const cand = { value, start: m.index, end: m.index + m[0].length };
    if (m[2] || /^rp/.test(m[0])) withUnit.push(cand);
    else if (!(value >= 1900 && value <= 2100 && (MONTHS.includes(before) || before === 'tahun'))) plain.push(cand);
  }
  const pick = withUnit[0] ?? plain.sort((a, b) => b.value - a.value)[0];
  if (!pick || !(pick.value > 0)) return { amount: null, text };
  return { amount: pick.value, text: mask(text, pick.start, pick.end) };
}

function roleBefore(text, start) {
  const words = text.slice(0, start).trim().split(' ').filter(Boolean);
  for (let i = words.length - 1; i >= 0 && i >= words.length - 3; i--) {
    const w = words[i];
    if (FROM_WORDS.has(w)) return 'from';
    if (TO_WORDS.has(w)) return 'to';
    if (!FILLER.has(w)) return null;
  }
  return null;
}

function extractAccounts(text, accounts) {
  const found = [];
  let t = text;
  const aliases = accounts
    .flatMap((a) => [a.name.toLowerCase(), ...(a.aliases ?? [])].map((alias) => ({ alias, id: a.id })))
    .sort((x, y) => y.alias.length - x.alias.length);
  for (const { alias, id } of aliases) {
    const re = wordRegex(alias);
    let m;
    while ((m = re.exec(t))) {
      found.push({ id, start: m.index, end: m.index + m[0].length });
      t = mask(t, m.index, m.index + m[0].length);
    }
  }
  // Toleransi salah ketik satu huruf untuk nama akun yang panjang (mandri, gopy).
  const longAliases = aliases.filter((a) => a.alias.length >= 5 && !a.alias.includes(' '));
  const tokenRe = /[a-z]{5,}/g;
  let m;
  while ((m = tokenRe.exec(t))) {
    const tok = m[0];
    if (STOPWORDS.has(tok)) continue;
    const hit = longAliases.find((a) => levenshtein(tok, a.alias) <= 1);
    if (hit) found.push({ id: hit.id, start: m.index, end: m.index + tok.length });
  }
  for (const f of found) t = mask(t, f.start, f.end);
  found.sort((a, b) => a.start - b.start);
  const unique = [];
  for (const f of found) {
    if (!unique.some((u) => u.id === f.id)) unique.push({ ...f, role: roleBefore(text, f.start) });
  }
  return { accounts: unique, text: t };
}

function matchKeywords(text, categories) {
  let best = null;
  for (const cat of categories) {
    for (const kw of cat.keywords) {
      const m = wordRegex(kw).exec(text);
      if (m && (!best || kw.length > best.len || (kw.length === best.len && m.index < best.pos))) {
        best = { id: cat.id, len: kw.length, pos: m.index };
      }
    }
  }
  return best?.id ?? null;
}

function tokensOf(text) {
  return (text.match(/[a-z][a-z0-9]{2,}/g) ?? []).filter((w) => !STOPWORDS.has(w));
}

function matchLearned(text, learnedForType) {
  if (!learnedForType) return null;
  const votes = new Map();
  for (const tok of tokensOf(text)) {
    const id = learnedForType[tok];
    if (id) votes.set(id, (votes.get(id) ?? 0) + 1);
  }
  let best = null;
  for (const [id, n] of votes) if (!best || n > best.n) best = { id, n };
  return best?.id ?? null;
}

function formatDate(d) {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${da}`;
}

// Teks yang tersisa setelah nominal, tanggal dan akun dibuang.
function strip(text, accounts) {
  const n = normalize(text);
  const d = extractDate(n);
  const a = extractAmount(d.text);
  const acc = extractAccounts(a.text, accounts);
  return { normalized: n, date: d, amount: a, acc };
}

/**
 * Membaca satu kalimat transaksi.
 * @param {string} text kalimat yang diketik
 * @param {object} [opts]
 * @param {Date} [opts.now] tanggal acuan (bawaan: sekarang)
 * @param {Array} [opts.accounts] daftar akun (bawaan: ACCOUNTS)
 * @param {Array} [opts.incomeCategories]
 * @param {Array} [opts.expenseCategories]
 * @param {object} [opts.learned] hasil learnCategory: { income: {kata: kategori}, expense: {...} }
 */
export function parseTransaction(text, opts = {}) {
  const accounts = opts.accounts ?? ACCOUNTS;
  const incomeCats = opts.incomeCategories ?? INCOME_CATEGORIES;
  const expenseCats = opts.expenseCategories ?? EXPENSE_CATEGORIES;
  const now = opts.now ?? new Date();

  const { date, amount, acc } = strip(text, accounts);
  const rest = acc.text;
  const found = acc.accounts;
  const kind = (id) => accounts.find((a) => a.id === id)?.kind;

  const strong = TRANSFER_STRONG.exec(rest);
  const weak = TRANSFER_WEAK.test(rest);
  const hasFrom = found.some((f) => f.role === 'from');
  const hasTo = found.some((f) => f.role === 'to');

  let type;
  if (found.length >= 2 && (strong || weak || (hasFrom && hasTo))) type = 'transfer';
  else if (strong) type = 'transfer';
  else if (!EXPENSE_WORDS.test(rest) && (INCOME_WORDS.test(rest) || matchKeywords(rest, incomeCats) || matchLearned(rest, opts.learned?.income))) type = 'income';
  else type = 'expense';

  const result = {
    type,
    amount: amount.amount,
    accountId: null,
    fromAccountId: null,
    toAccountId: null,
    categoryId: null,
    date: formatDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - date.offset)),
    note: String(text).trim(),
    missing: [],
  };

  if (type === 'transfer') {
    let from = found.find((f) => f.role === 'from');
    let to = found.find((f) => f.role === 'to' && f !== from);
    const others = found.filter((f) => f !== from && f !== to);
    const word = strong?.[1] ?? '';
    if (found.length === 1 && !from && !to) {
      const only = found[0];
      if (word === 'tariktunai' || word === 'tarik') to = { id: 'cash' };
      else if (word === 'setortunai' || word === 'setor') from = { id: 'cash' };
      if (to && !from) from = only;
      else if (from && !to) to = only;
      else if (TOPUP_WORDS.test(rest) || kind(only.id) === 'ewallet') to = only;
      else from = only;
    } else if (found.length === 1) {
      if (word === 'tariktunai' || word === 'tarik') to = to ?? { id: 'cash' };
      if (word === 'setortunai' || word === 'setor') from = from ?? { id: 'cash' };
    }
    if (!from && !to && others.length >= 2 && TOPUP_WORDS.test(rest)) {
      const ew = others.filter((f) => kind(f.id) === 'ewallet');
      if (ew.length === 1) {
        to = ew[0];
        from = others.find((f) => f !== to);
      }
    }
    if (!from) from = others.find((f) => f !== to);
    if (!to) to = others.find((f) => f !== from);
    result.fromAccountId = from?.id ?? null;
    result.toAccountId = to?.id ?? null;
    if (!result.fromAccountId) result.missing.push('fromAccount');
    if (!result.toAccountId) result.missing.push('toAccount');
  } else {
    const preferred = type === 'income' ? 'to' : 'from';
    const pick = found.find((f) => f.role === preferred) ?? found[0];
    result.accountId = pick?.id ?? null;
    if (!result.accountId) result.missing.push('account');
    const cats = type === 'income' ? incomeCats : expenseCats;
    result.categoryId =
      matchLearned(rest, opts.learned?.[type]) ??
      matchKeywords(rest, cats) ??
      (type === 'income' ? DEFAULT_INCOME_CATEGORY : DEFAULT_EXPENSE_CATEGORY);
  }

  if (!result.amount) result.missing.push('amount');
  return result;
}

/**
 * Mengingat koreksi kategori. Mengembalikan objek learned baru (tidak mengubah yang lama).
 */
export function learnCategory(learned, text, type, categoryId, opts = {}) {
  const accounts = opts.accounts ?? ACCOUNTS;
  const next = { income: { ...(learned?.income ?? {}) }, expense: { ...(learned?.expense ?? {}) } };
  if (type !== 'income' && type !== 'expense') return next;
  const { acc } = strip(text, accounts);
  for (const tok of tokensOf(acc.text)) {
    if (/^\d/.test(tok)) continue;
    next[type][tok] = categoryId;
  }
  return next;
}
