# catatan-keuangan

Aplikasi catatan keuangan pribadi untuk Android (PWA). Input cukup dengan mengetik kalimat,
misalnya `beli makan di solaria 20rb dari BCA`, lalu aplikasi menebak jenis, nominal, akun dan kategorinya.

## Struktur

- `src/data.js` — akun, kategori dan kata kunci bawaan
- `src/parser.js` — mesin pembaca kalimat (tanpa AI)
- `test/` — tes, jalankan dengan `npm test` (Node 20+)
