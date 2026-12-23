-- Rumah Kita: tabel, aturan akses, dan penyimpanan foto di Supabase.
-- Setelah dijalankan, daftarkan pemilik satu kali (email akun Google, huruf kecil):
--   insert into public.izin (email, utama) values ('email-pemilik', true);

create schema if not exists privat;

-- Email yang boleh masuk. Hanya pemilik (utama) yang bisa menambah atau menghapus.
create table public.izin (
  email  text primary key check (email = lower(btrim(email)) and email like '%_@_%' and length(email) <= 254),
  utama  boolean not null default false,
  dibuat timestamptz not null default now()
);

-- Satu baris per dokumen aplikasi. data kosong (null) berarti dokumen sudah dihapus:
-- barisnya dipertahankan supaya HP lain ikut tahu.
create sequence privat.urutan;
create table public.dok (
  koleksi text not null check (koleksi ~ '^[a-z]{2,20}$'),
  id      text not null check (length(id) between 1 and 200),
  data    jsonb check (data is null or (jsonb_typeof(data) = 'object' and pg_column_size(data) < 900000)),
  versi   bigint not null default 0,
  primary key (koleksi, id)
);
create index dok_versi on public.dok (versi);

-- Boleh = masuk lewat Google dengan email yang terdaftar di tabel izin.
create function privat.boleh() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.identities i join public.izin z on z.email = lower(i.email)
    where i.user_id = (select auth.uid()) and i.provider = 'google')
$$;
create function privat.utama() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.identities i join public.izin z on z.email = lower(i.email)
    where i.user_id = (select auth.uid()) and i.provider = 'google' and z.utama)
$$;

create function privat.naik_versi() returns trigger
language plpgsql security definer set search_path = '' as $$
begin new.versi := nextval('privat.urutan'); return new; end $$;
create trigger dok_versi before insert or update on public.dok
  for each row execute function privat.naik_versi();

-- Gabungkan perubahan ke dalam dokumen, sampai ke lapisan terdalam.
create function privat.gabung(a jsonb, b jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
begin
  for k, v in select * from jsonb_each(b) loop
    if jsonb_typeof(v) = 'object' and jsonb_typeof(a -> k) = 'object' then v := privat.gabung(a -> k, v); end if;
    a := a || jsonb_build_object(k, v);
  end loop;
  return a;
end $$;

-- Tulis satu dokumen. Untuk tx dan chat isinya digabung, supaya dua HP yang
-- membuat dokumen bulan baru bersamaan tidak saling menimpa.
create function public.dok_tulis(p_koleksi text, p_id text, p_data jsonb) returns setof public.dok
language sql security invoker set search_path = '' as $$
  insert into public.dok as d (koleksi, id, data) values (p_koleksi, p_id, p_data)
  on conflict (koleksi, id) do update set data =
    case when d.koleksi in ('tx', 'chat') and d.data is not null then privat.gabung(d.data, excluded.data) else excluded.data end
  returning *
$$;
create function public.dok_ubah(p_koleksi text, p_id text, p_data jsonb) returns setof public.dok
language sql security invoker set search_path = '' as $$
  update public.dok set data = privat.gabung(data, p_data)
  where koleksi = p_koleksi and id = p_id and data is not null returning *
$$;
create function public.dok_hapus(p_koleksi text, p_id text) returns setof public.dok
language sql security invoker set search_path = '' as $$
  update public.dok set data = null where koleksi = p_koleksi and id = p_id returning *
$$;
create function public.saya() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('boleh', privat.boleh(), 'utama', privat.utama())
$$;

alter table public.izin enable row level security;
alter table public.dok enable row level security;
create policy "anggota melihat izin" on public.izin for select to authenticated using ((select privat.boleh()));
create policy "pemilik menambah izin" on public.izin for insert to authenticated with check ((select privat.utama()) and not utama);
create policy "pemilik menghapus izin" on public.izin for delete to authenticated using ((select privat.utama()) and not utama);
create policy "anggota membaca" on public.dok for select to authenticated using ((select privat.boleh()));
create policy "anggota menambah" on public.dok for insert to authenticated with check ((select privat.boleh()));
create policy "anggota mengubah" on public.dok for update to authenticated using ((select privat.boleh())) with check ((select privat.boleh()));

revoke all on public.izin, public.dok from anon, authenticated;
grant select, insert, delete on public.izin to authenticated;
grant select, insert, update on public.dok to authenticated;
revoke execute on all functions in schema privat from public;
revoke execute on function public.dok_tulis(text, text, jsonb), public.dok_ubah(text, text, jsonb), public.dok_hapus(text, text), public.saya() from public, anon;
grant usage on schema privat to authenticated;
grant execute on function privat.boleh(), privat.utama(), privat.gabung(jsonb, jsonb) to authenticated;
grant execute on function public.dok_tulis(text, text, jsonb), public.dok_ubah(text, text, jsonb), public.dok_hapus(text, text), public.saya() to authenticated;

-- Perubahan langsung muncul di HP pasangan
alter publication supabase_realtime add table public.dok;

-- Foto: tertutup, hanya bisa dibuka anggota
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto', 'foto', false, 5242880, array['image/jpeg']);
create policy "anggota melihat foto" on storage.objects for select to authenticated using (bucket_id = 'foto' and (select privat.boleh()));
create policy "anggota mengunggah foto" on storage.objects for insert to authenticated with check (bucket_id = 'foto' and (select privat.boleh()));
