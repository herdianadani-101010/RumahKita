# Rumah Kita

Aplikasi rumah tangga bersama untuk suami dan istri. HTML, CSS dan JavaScript biasa, tanpa proses build.

- Hosting: GitHub Pages dari branch `main`.
- Login, data dan foto: Supabase. Aturan akses ada di `database/skema.sql`.
- `pengaturan.js`: alamat project dan kunci publishable Supabase. Jangan menaruh kunci secret di repo ini.
- `awan.js`: sambungan ke Supabase. `inti.js`: perhitungan dan penyimpanan. `app.js`: tampilan dan formulir.
- `supabase.js`: salinan supabase-js 2.121.0.

## Tahap 2

- `uang.js`, `berdua.js`, `lain.js`: fitur tambahan, dimuat setelah `app.js`. `nyala()` dipanggil di akhir `lain.js`.
- `database/002-fitur-lengkap.sql` dan `003-jadwal-notifikasi.sql` (lalu `004-telegram.sql`): dijalankan setelah `skema.sql`.
- `fungsi/kabar`: Edge Function pengirim notifikasi (tanpa verifikasi JWT bawaan, karena memeriksa sendiri). Kuncinya dibuat otomatis dan tersimpan di `privat.kabar`.
- `database/004-telegram.sql` dan `fungsi/kabar/telegram.js`: kabar isian baru ke bot Telegram masing-masing. Token dan chat ID diisi dari Pengaturan, tersimpan di `privat.telegram`, tidak pernah di repo ini. Uang pribadi tidak dikirim.
- `sw.js`: hanya untuk notifikasi, tidak menyimpan halaman.
- Koleksi `pribadi` hanya bisa dibaca akun pemiliknya; id dokumennya diawali id akun.
