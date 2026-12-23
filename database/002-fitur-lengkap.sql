-- Rumah Kita, tahap 2: uang pribadi, rekaman suara, dan notifikasi HP.
-- Hanya menambah. Tidak ada data yang diubah atau dihapus.

-- 1. Koleksi "pribadi" hanya untuk pemiliknya. Id dokumennya selalu diawali id akun pemilik.
--    "totalpri" boleh dibaca berdua, tapi hanya ditulis pemiliknya.
create function privat.boleh_baca(k text, i text) returns boolean
language sql stable set search_path = '' as $$
  select k <> 'pribadi' or starts_with(i, (select auth.uid())::text || '~')
$$;
create function privat.boleh_tulis(k text, i text) returns boolean
language sql stable set search_path = '' as $$
  select case k when 'pribadi' then starts_with(i, (select auth.uid())::text || '~') when 'totalpri' then i = (select auth.uid())::text else true end
$$;
revoke execute on function privat.boleh_baca(text, text), privat.boleh_tulis(text, text) from public;
grant execute on function privat.boleh_baca(text, text), privat.boleh_tulis(text, text) to authenticated;
alter policy "anggota membaca" on public.dok using ((select privat.boleh()) and privat.boleh_baca(koleksi, id));
alter policy "anggota menambah" on public.dok with check ((select privat.boleh()) and privat.boleh_tulis(koleksi, id));
alter policy "anggota mengubah" on public.dok using ((select privat.boleh()) and privat.boleh_tulis(koleksi, id)) with check ((select privat.boleh()) and privat.boleh_tulis(koleksi, id));

-- 2. Rekaman jawaban kartu obrolan memakai tempat yang sama dengan foto
update storage.buckets set allowed_mime_types = array['image/jpeg', 'audio/webm', 'audio/mp4', 'audio/ogg'] where id = 'foto';

-- 3. HP yang menerima notifikasi. Alamatnya dibatasi ke layanan push resmi.
create table public.langganan (
  endpoint text primary key check (length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|web\.push\.apple\.com)/'),
  orang    uuid not null,
  kunci    jsonb not null check (jsonb_typeof(kunci) = 'object' and pg_column_size(kunci) < 1000),
  dibuat   timestamptz not null default now()
);
alter table public.langganan enable row level security;
create policy "milik sendiri" on public.langganan for select to authenticated using (orang = (select auth.uid()) and (select privat.boleh()));
create policy "hapus milik sendiri" on public.langganan for delete to authenticated using (orang = (select auth.uid()));
revoke all on public.langganan from anon, authenticated;
grant select, delete on public.langganan to authenticated;
-- Satu HP bisa berganti akun, jadi alamat yang sama dipindah ke akun yang sedang masuk
create function privat.langgan(p_endpoint text, p_kunci jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privat.boleh() then raise insufficient_privilege; end if;
  insert into public.langganan (endpoint, orang, kunci) values (p_endpoint, auth.uid(), p_kunci)
  on conflict (endpoint) do update set orang = excluded.orang, kunci = excluded.kunci;
end $$;
create function public.langgan(p_endpoint text, p_kunci jsonb) returns void
language sql security invoker set search_path = '' as $$ select privat.langgan(p_endpoint, p_kunci) $$;
revoke execute on function privat.langgan(text, jsonb) from public;
revoke execute on function public.langgan(text, jsonb) from public, anon;
grant execute on function privat.langgan(text, jsonb), public.langgan(text, jsonb) to authenticated;

-- 4. Kunci pengirim notifikasi. Diisi sendiri oleh fungsi "kabar", tidak bisa dibaca dari aplikasi.
create table privat.kabar (
  satu    boolean primary key default true check (satu),
  publik  text,
  rahasia jsonb,
  sandi   text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  terakhir date
);
alter table privat.kabar enable row level security;
insert into privat.kabar default values;
