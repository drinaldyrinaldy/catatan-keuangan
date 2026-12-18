import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTransaction, learnCategory } from '../src/parser.js';

const now = new Date(2026, 11, 18); // 18 Des 2026
const p = (text, opts = {}) => parseTransaction(text, { now, ...opts });

function expectTx(text, expected, opts) {
  const r = p(text, opts);
  for (const [k, v] of Object.entries(expected)) {
    assert.deepEqual(r[k], v, `"${text}" -> ${k}: dapat ${JSON.stringify(r[k])}, harusnya ${JSON.stringify(v)}`);
  }
  return r;
}

// Contoh dari dokumen desain.
const examples = [
  ['gaji bulan oktober 10jt masuk rekening BNI', { type: 'income', amount: 10_000_000, accountId: 'bni', categoryId: 'gaji', missing: [] }],
  ['beli makan di solaria 20rb dari BCA', { type: 'expense', amount: 20_000, accountId: 'bca', categoryId: 'makan', missing: [] }],
  ['belim makan di solaria 20rb dari BCA', { type: 'expense', amount: 20_000, accountId: 'bca', categoryId: 'makan' }],
  ['transfer dari BNI ke BCA 10rb', { type: 'transfer', amount: 10_000, fromAccountId: 'bni', toAccountId: 'bca', missing: [] }],
  ['topup gopay 100rb dari jenius', { type: 'transfer', amount: 100_000, fromAccountId: 'jenius', toAccountId: 'gopay' }],
  ['tarik tunai 500rb dari mandiri ke cash', { type: 'transfer', amount: 500_000, fromAccountId: 'mandiri', toAccountId: 'cash' }],
  ['bayar listrik 350rb pakai mandiri', { type: 'expense', amount: 350_000, accountId: 'mandiri', categoryId: 'tagihan' }],
  ['isi bensin 50k gopay', { type: 'expense', amount: 50_000, accountId: 'gopay', categoryId: 'transportasi' }],
  ['checkout shopee 1,2jt spay', { type: 'expense', amount: 1_200_000, accountId: 'shopeepay', categoryId: 'belanja' }],
  ['dapat cashback 15rb di shopeepay', { type: 'income', amount: 15_000, accountId: 'shopeepay', categoryId: 'pemasukan-lain' }],
  ['kemarin kopi 35rb cash', { type: 'expense', amount: 35_000, accountId: 'cash', categoryId: 'makan', date: '2026-12-17' }],
  ['netflix 186rb', { type: 'expense', amount: 186_000, accountId: null, categoryId: 'hiburan', missing: ['account'] }],
];
for (const [text, expected] of examples) {
  test(`contoh dokumen: ${text}`, () => expectTx(text, expected));
}

test('format nominal', () => {
  assert.equal(p('makan 20 ribu bca').amount, 20_000);
  assert.equal(p('makan rp25.000 bca').amount, 25_000);
  assert.equal(p('makan 25000 bca').amount, 25_000);
  assert.equal(p('makan 25,000 bca').amount, 25_000);
  assert.equal(p('laptop 1.5jt bca').amount, 1_500_000);
  assert.equal(p('laptop 1,5 juta bca').amount, 1_500_000);
  assert.equal(p('motor 12jt bca').amount, 12_000_000);
  assert.equal(p('gaji oktober 2026 10jt bni').amount, 10_000_000);
});

test('nominal tidak ada -> ditandai', () => {
  const r = p('makan siang bca');
  assert.equal(r.amount, null);
  assert.deepEqual(r.missing, ['amount']);
});

test('transfer tanpa dari/ke: urutan sebut = asal lalu tujuan', () => {
  expectTx('tf bca bni 50rb', { type: 'transfer', fromAccountId: 'bca', toAccountId: 'bni' });
});

test('transfer dengan satu akun saja -> akun lain ditandai', () => {
  const r = expectTx('transfer 100rb dari bca', { type: 'transfer', fromAccountId: 'bca', toAccountId: null });
  assert.deepEqual(r.missing, ['toAccount']);
});

test('tarik tunai satu akun -> masuk ke Cash', () => {
  expectTx('tarik tunai 200rb mandiri', { type: 'transfer', fromAccountId: 'mandiri', toAccountId: 'cash' });
});

test('isi gopay pakai bca', () => {
  expectTx('isi gopay 50rb pakai bca', { type: 'transfer', fromAccountId: 'bca', toAccountId: 'gopay' });
});

test('salah ketik nama akun satu huruf', () => {
  expectTx('makan bakso 15rb mandri', { accountId: 'mandiri', categoryId: 'makan' });
});

test('kata kunci paling spesifik menang (gofood vs gojek)', () => {
  expectTx('gojek gofood 45rb gopay', { categoryId: 'makan' });
});

test('kategori tidak dikenal -> Lain-lain', () => {
  expectTx('potong rambut 50rb cash', { type: 'expense', categoryId: 'lain-lain' });
});

test('belajar dari koreksi', () => {
  const learned = learnCategory({}, 'potong rambut 50rb cash', 'expense', 'kesehatan');
  expectTx('potong rambut 60rb bca', { categoryId: 'kesehatan' }, { learned });
});

test('tanggal relatif', () => {
  assert.equal(p('makan 20rb bca').date, '2026-12-18');
  assert.equal(p('kemarin lusa makan 20rb bca').date, '2026-12-16');
  assert.equal(p('3 hari lalu makan 20rb bca').date, '2026-12-15');
  assert.equal(p('3 hari lalu makan 20rb bca').amount, 20_000);
});
