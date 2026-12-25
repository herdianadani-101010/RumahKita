-- Rumah Kita, tahap 3: kabar ke Telegram masing-masing.
-- Hanya menambah. Tidak ada data yang diubah atau dihapus.

-- Token bot disimpan di skema privat: aplikasi dan pasangan tidak bisa membacanya, hanya fungsi "kabar".
create table privat.telegram (
  orang   uuid primary key,
  token   text not null check (token ~ '^\d{5,15}:[A-Za-z0-9_-]{30,60}$'),
  chat    text not null check (chat ~ '^-?\d{4,20}$'),
  bot     text not null default '',
  nama    text not null default '',
  sendiri boolean not null default true,
  galat   text,
  diubah  timestamptz not null default now()
);
alter table privat.telegram enable row level security;

-- Setiap isian baru dilaporkan ke fungsi "kabar". Yang dikirim hanya petunjuk (koleksi dan id), bukan isinya.
-- Uang pribadi tidak pernah dilaporkan. Kegagalan di sini tidak boleh menggagalkan penyimpanan.
create function privat.kabari_telegram() returns trigger
language plpgsql security definer set search_path = '' as $$
declare baris text[];
begin
  if new.data is null or new.koleksi in ('pribadi', 'totalpri', 'config', 'members') then return null; end if;
  if not exists (select 1 from privat.telegram) then return null; end if;
  if new.koleksi in ('tx', 'chat') then
    select array_agg(k) into baris from jsonb_object_keys(coalesce(new.data -> 'items', '{}')) k
    where tg_op = 'INSERT' or old.data is null or not coalesce(old.data -> 'items', '{}') ? k;
    if baris is null then return null; end if;
  elsif tg_op = 'UPDATE' and old.data is not null then return null;
  end if;
  perform net.http_post(
    url := 'https://bhskhiwivypdscjlames.supabase.co/functions/v1/kabar',
    headers := jsonb_build_object('content-type', 'application/json', 'x-sandi', (select sandi from privat.kabar)),
    body := jsonb_build_object('aksi', 'baru', 'koleksi', new.koleksi, 'id', new.id, 'baris', baris, 'oleh', auth.uid()),
    timeout_milliseconds := 15000);
  return null;
exception when others then
  raise warning 'kabar telegram: %', sqlerrm;
  return null;
end $$;
revoke execute on function privat.kabari_telegram() from public;
create trigger dok_telegram after insert or update on public.dok
  for each row execute function privat.kabari_telegram();
