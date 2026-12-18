import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReceipt, parseRupiah, receiptToSentence } from '../src/receipt.js';
import { parseTransaction } from '../src/parser.js';

test('format rupiah', () => {
  assert.equal(parseRupiah('85.000'), 85000);
  assert.equal(parseRupiah('85,000'), 85000);
  assert.equal(parseRupiah('Rp 1.250.000,00'), 1250000);
  assert.equal(parseRupiah('85000.00'), 85000);
  assert.equal(parseRupiah('abc'), null);
});

const solaria = `SOLARIA
Mall Kota Kasablanka Lt. UG
Jl. Casablanca Raya Kav 88
Telp 021-2948xxxx
No: 1023  Kasir: Rina
18/12/2026 12:41
1 Nasi Goreng Spesial    45.000
1 Es Teh Manis           12.000
1 Kwetiau Siram          38.000
SUBTOTAL                 95.000
PB1 10%                   9.500
TOTAL                   104.500
TUNAI                   110.000
KEMBALI                   5.500
Terima kasih`;

test('struk restoran: total, nama, tanggal', () => {
  assert.deepEqual(parseReceipt(solaria), { merchant: 'solaria', total: 104500, date: '2026-12-18', payment: null });
});

test('struk minimarket dengan GRAND TOTAL dan baris pembayaran', () => {
  const r = parseReceipt(`INDOMARET
PT INDOMARCO PRISMATAMA
JL RAYA BOGOR KM 30
05.12.26-19:02 2.0.38 1234/KSR/01
AQUA 600ML   2   3.500   7.000
ROTI TAWAR   1  16.500  16.500
TOTAL ITEM 3
HARGA JUAL   :   23.500
GRAND TOTAL  :   23.500
DEBIT BCA    :   23.500
KEMBALI      :        0`);
  assert.equal(r.merchant, 'indomaret');
  assert.equal(r.total, 23500);
  assert.equal(r.date, '2026-12-05');
});

test('OCR baca 0 sebagai O, total di baris berikutnya', () => {
  const r = parseReceipt(`Kopi Kenangan
Jl Sudirman
Kopi Susu  2  4O.OOO
TOTAL
Rp 40.0O0`);
  assert.equal(r.total, 40000);
  assert.equal(r.merchant, 'kopi kenangan');
});

test('tanpa label total -> angka terbesar selain pembayaran', () => {
  const r = parseReceipt(`Warung Bu Siti
nasi rames 15000
es jeruk 5000
20000
tunai 50000`);
  assert.equal(r.total, 20000);
});

test('hasil scan diteruskan ke pembaca kalimat', () => {
  const sentence = receiptToSentence(parseReceipt(solaria));
  assert.equal(sentence, 'beli di solaria 104500');
  const t = parseTransaction(sentence + ' bca');
  assert.equal(t.type, 'expense');
  assert.equal(t.amount, 104500);
  assert.equal(t.categoryId, 'makan');
});

test('screenshot pesanan Shopee', () => {
  const r = parseReceipt(`14:05 4G 78%
Rincian Pesanan
Pesanan Selesai
Toko Official Store XYZ
Kaos Polos Cotton Combed 30s
x2 Rp89.000
Subtotal untuk Produk Rp178.000
Subtotal Pengiriman Rp12.000
Biaya Layanan Rp1.000
Voucher Shopee -Rp10.000
Total Pesanan Rp181.000
Metode Pembayaran ShopeePay
No. Pesanan 241218ABCDEF`);
  assert.equal(r.merchant, 'shopee');
  assert.equal(r.total, 181000);
});

test('screenshot Tokopedia dengan Total Pembayaran', () => {
  const r = parseReceipt(`Detail Transaksi
tokopedia
Total Harga (3 Barang) Rp250.000
Total Ongkos Kirim Rp15.000
Biaya Jasa Aplikasi Rp1.000
Total Belanja Rp266.000
Total Pembayaran Rp266.000`);
  assert.equal(r.merchant, 'tokopedia');
  assert.equal(r.total, 266000);
});

test('cara bayar dari struk jadi akun', () => {
  const shopee = parseReceipt(`Rincian Pesanan\nVoucher Shopee -Rp10.000\nTotal Pesanan Rp181.000\nMetode Pembayaran ShopeePay`);
  const t = parseTransaction(receiptToSentence(shopee));
  assert.equal(t.accountId, 'shopeepay');
  assert.equal(t.categoryId, 'belanja');
  const indo = parseReceipt(`INDOMARET\nGRAND TOTAL : 23.500\nDEBIT BCA : 23.500`);
  assert.equal(parseTransaction(receiptToSentence(indo)).accountId, 'bca');
});
