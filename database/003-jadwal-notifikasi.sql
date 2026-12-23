-- Pengingat pagi, jam 07.00 WIB (00.00 UTC). Ganti alamatnya jika memakai proyek Supabase lain.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
select cron.schedule('rumah-kita-pagi', '0 0 * * *', $$
  select net.http_post(
    url := 'https://bhskhiwivypdscjlames.supabase.co/functions/v1/kabar',
    headers := jsonb_build_object('content-type', 'application/json', 'x-sandi', (select sandi from privat.kabar)),
    body := '{"aksi":"harian"}'::jsonb)
$$);
