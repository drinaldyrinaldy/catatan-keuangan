// Data bawaan: akun, kategori dan kata kunci.
// Semua kata kunci ditulis huruf kecil.

export const ACCOUNTS = [
  { id: 'bca', name: 'BCA', kind: 'bank', aliases: ['bca'] },
  { id: 'bni', name: 'BNI', kind: 'bank', aliases: ['bni'] },
  { id: 'jenius', name: 'Jenius', kind: 'bank', aliases: ['jenius', 'btpn'] },
  { id: 'mandiri', name: 'Mandiri', kind: 'bank', aliases: ['mandiri', 'livin'] },
  { id: 'shopeepay', name: 'ShopeePay', kind: 'ewallet', aliases: ['shopeepay', 'shopee pay', 'spay'] },
  { id: 'gopay', name: 'GoPay', kind: 'ewallet', aliases: ['gopay', 'go pay', 'gojek pay'] },
  { id: 'cash', name: 'Cash', kind: 'cash', aliases: ['cash', 'tunai', 'uang tunai', 'dompet'] },
];

export const INCOME_CATEGORIES = [
  { id: 'gaji', name: 'Gaji', keywords: ['gaji', 'gajian', 'salary', 'thr'] },
  { id: 'bonus', name: 'Bonus', keywords: ['bonus', 'insentif', 'komisi'] },
  { id: 'investasi', name: 'Investasi', keywords: ['dividen', 'bunga', 'profit', 'cuan', 'reksadana'] },
  { id: 'pemasukan-lain', name: 'Pemasukan lain', keywords: ['refund', 'cashback', 'dikasih', 'jual', 'hadiah masuk'] },
];

export const EXPENSE_CATEGORIES = [
  { id: 'makan', name: 'Makan & Minum', keywords: ['makan', 'minum', 'kopi', 'sarapan', 'makan siang', 'makan malam', 'jajan', 'solaria', 'mcd', 'kfc', 'starbucks', 'warteg', 'gofood', 'grabfood', 'shopeefood', 'nasi', 'bakso', 'mie'] },
  { id: 'transportasi', name: 'Transportasi', keywords: ['bensin', 'parkir', 'tol', 'gojek', 'goride', 'grab', 'ojol', 'ojek', 'krl', 'mrt', 'lrt', 'transjakarta', 'tiket kereta', 'taksi', 'servis motor', 'servis mobil'] },
  { id: 'belanja-harian', name: 'Belanja Harian', keywords: ['indomaret', 'alfamart', 'supermarket', 'sayur', 'sabun', 'galon', 'groceries', 'pasar'] },
  { id: 'belanja', name: 'Belanja', keywords: ['shopee', 'tokopedia', 'tokped', 'lazada', 'baju', 'celana', 'sepatu', 'gadget', 'checkout'] },
  { id: 'tagihan', name: 'Tagihan', keywords: ['listrik', 'pln', 'token', 'pdam', 'air', 'internet', 'wifi', 'indihome', 'pulsa', 'paket data', 'kuota', 'bpjs', 'asuransi'] },
  { id: 'tempat-tinggal', name: 'Tempat Tinggal', keywords: ['kos', 'kost', 'sewa', 'kontrakan', 'cicilan rumah', 'kpr', 'ipl'] },
  { id: 'hiburan', name: 'Hiburan', keywords: ['nonton', 'bioskop', 'netflix', 'spotify', 'youtube premium', 'game', 'konser', 'langganan', 'liburan'] },
  { id: 'kesehatan', name: 'Kesehatan', keywords: ['dokter', 'obat', 'apotek', 'klinik', 'rumah sakit', 'vitamin', 'gym'] },
  { id: 'pendidikan', name: 'Pendidikan', keywords: ['kursus', 'buku', 'sekolah', 'kuliah', 'udemy', 'les'] },
  { id: 'sosial', name: 'Sosial & Hadiah', keywords: ['kado', 'hadiah', 'sumbangan', 'donasi', 'zakat', 'sedekah', 'kondangan', 'traktir', 'arisan'] },
  { id: 'lain-lain', name: 'Lain-lain', keywords: [] },
];

export const DEFAULT_INCOME_CATEGORY = 'pemasukan-lain';
export const DEFAULT_EXPENSE_CATEGORY = 'lain-lain';
