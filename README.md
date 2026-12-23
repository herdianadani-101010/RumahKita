# Rumah Kita

Aplikasi rumah tangga bersama untuk suami dan istri. HTML, CSS dan JavaScript biasa, tanpa proses build.

- Hosting: GitHub Pages dari branch `main`.
- Login, data dan foto: Supabase. Aturan akses ada di `database/skema.sql`.
- `pengaturan.js`: alamat project dan kunci publishable Supabase. Jangan menaruh kunci secret di repo ini.
- `awan.js`: sambungan ke Supabase. `inti.js`: perhitungan dan penyimpanan. `app.js`: tampilan dan formulir.
- `supabase.js`: salinan supabase-js 2.121.0.
