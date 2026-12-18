# catatan-keuangan

Aplikasi catatan keuangan pribadi untuk Android (PWA). Input cukup dengan mengetik kalimat,
misalnya `beli makan di solaria 20rb dari BCA`, lalu aplikasi menebak jenis, nominal, akun dan kategorinya.

## Struktur

- `src/data.js` — akun, kategori dan kata kunci bawaan
- `src/parser.js` — mesin pembaca kalimat (tanpa AI)
- `test/` — tes, jalankan dengan `npm test` (Node 20+)
- `index.html`, `styles.css`, `src/app.js` — tampilan aplikasi
- `src/store.js` — penyimpanan di HP (localStorage), saldo dan budget
- `sw.js`, `manifest.webmanifest`, `icons/` — supaya bisa di-install di Android dan jalan offline

Coba di komputer: `npx http-server .` lalu buka alamat yang muncul.
- `src/receipt.js`, `src/scan.js` — scan struk: foto dibaca Tesseract (offline, tanpa AI) lalu diambil nama toko, total dan tanggal
- `vendor/tesseract/` — salinan Tesseract.js 5.1.1 (Apache-2.0) beserta data bahasa Indonesia dan Inggris
