// Data bawaan: akun, kategori dan kata kunci.
// Semua kata kunci ditulis huruf kecil.

export const ACCOUNTS = [
  { id: 'bca', name: 'BCA', kind: 'bank', aliases: ['bca'], logo: { domain: 'bca.co.id', bg: '#0060AF', fg: '#fff', text: 'BCA' } },
  { id: 'bni', name: 'BNI', kind: 'bank', aliases: ['bni'], logo: { domain: 'bni.co.id', bg: '#F15A23', fg: '#fff', text: 'BNI' } },
  { id: 'jenius', name: 'Jenius', kind: 'bank', aliases: ['jenius', 'btpn'], logo: { domain: 'jenius.com', bg: '#00A9E0', fg: '#fff', text: 'J' } },
  { id: 'mandiri', name: 'Mandiri', kind: 'bank', aliases: ['mandiri', 'livin'], logo: { domain: 'bankmandiri.co.id', bg: '#003D79', fg: '#FFB700', text: 'mdr' } },
  { id: 'shopeepay', name: 'ShopeePay', kind: 'ewallet', aliases: ['shopeepay', 'shopee pay', 'spay'], logo: { domain: 'shopeepay.co.id', bg: '#EE4D2D', fg: '#fff', text: 'SP' } },
  { id: 'gopay', name: 'GoPay', kind: 'ewallet', aliases: ['gopay', 'go pay', 'gojek pay'], logo: { domain: 'gopay.co.id', bg: '#00AED6', fg: '#fff', text: 'GP' } },
  { id: 'cash', name: 'Cash', kind: 'cash', aliases: ['cash', 'tunai', 'uang tunai', 'dompet'], logo: { bg: '#334155', fg: '#fff', text: '💵' } },
];

export const INCOME_CATEGORIES = [
  { id: 'gaji', icon: '💼', name: 'Gaji', keywords: ['gaji', 'gajian', 'salary', 'thr'] },
  { id: 'bonus', icon: '🎉', name: 'Bonus', keywords: ['bonus', 'insentif', 'komisi'] },
  { id: 'investasi', icon: '📈', name: 'Investasi', keywords: ['dividen', 'bunga', 'profit', 'cuan', 'reksadana'] },
  { id: 'pemasukan-lain', icon: '💰', name: 'Pemasukan lain', keywords: ['refund', 'cashback', 'dikasih', 'jual', 'hadiah masuk'] },
];

export const EXPENSE_CATEGORIES = [
  { id: 'makan', icon: '🍜', name: 'Makan & Minum', keywords: ['makan', 'minum', 'kopi', 'sarapan', 'makan siang', 'makan malam', 'jajan', 'solaria', 'mcd', 'kfc', 'starbucks', 'warteg', 'gofood', 'grabfood', 'shopeefood', 'nasi', 'bakso', 'mie'] },
  { id: 'transportasi', icon: '🛵', name: 'Transportasi', keywords: ['bensin', 'parkir', 'tol', 'gojek', 'goride', 'grab', 'ojol', 'ojek', 'krl', 'mrt', 'lrt', 'transjakarta', 'tiket kereta', 'taksi', 'servis motor', 'servis mobil'] },
  { id: 'belanja-harian', icon: '🛒', name: 'Belanja Harian', keywords: ['indomaret', 'alfamart', 'supermarket', 'sayur', 'sabun', 'galon', 'groceries', 'pasar'] },
  { id: 'belanja', icon: '🛍️', name: 'Belanja', keywords: ['shopee', 'tokopedia', 'tokped', 'lazada', 'baju', 'celana', 'sepatu', 'gadget', 'checkout'] },
  { id: 'tagihan', icon: '💡', name: 'Tagihan', keywords: ['listrik', 'pln', 'token', 'pdam', 'air', 'internet', 'wifi', 'indihome', 'pulsa', 'paket data', 'kuota', 'bpjs', 'asuransi'] },
  { id: 'tempat-tinggal', icon: '🏠', name: 'Tempat Tinggal', keywords: ['kos', 'kost', 'sewa', 'kontrakan', 'cicilan rumah', 'kpr', 'ipl'] },
  { id: 'hiburan', icon: '🎬', name: 'Hiburan', keywords: ['nonton', 'bioskop', 'netflix', 'spotify', 'youtube premium', 'game', 'konser', 'langganan', 'liburan'] },
  { id: 'kesehatan', icon: '💊', name: 'Kesehatan', keywords: ['dokter', 'obat', 'apotek', 'klinik', 'rumah sakit', 'vitamin', 'gym'] },
  { id: 'pendidikan', icon: '📚', name: 'Pendidikan', keywords: ['kursus', 'buku', 'sekolah', 'kuliah', 'udemy', 'les'] },
  { id: 'sosial', icon: '🎁', name: 'Sosial & Hadiah', keywords: ['kado', 'hadiah', 'sumbangan', 'donasi', 'zakat', 'sedekah', 'kondangan', 'traktir', 'arisan'] },
  { id: 'lain-lain', icon: '📦', name: 'Lain-lain', keywords: [] },
];

export const DEFAULT_INCOME_CATEGORY = 'pemasukan-lain';
export const DEFAULT_EXPENSE_CATEGORY = 'lain-lain';
