// Fungsi "kabar": mengirim notifikasi ke HP anggota rumah.
// kunci  : memberi kunci publik ke aplikasi
// kirim  : kabar dari satu anggota ke anggota lain (dipakai obrolan)
// harian : pengingat pagi, dipanggil jadwal database dengan sandi
import postgres from "npm:postgres@3.4.5";
import { buatKunci, kirimPush } from "./push.js";
import { susun } from "./harian.js";

const SITUS = "https://herdianadani-101010.github.io";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const kepala = { "access-control-allow-origin": SITUS, "access-control-allow-headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version", "access-control-allow-methods": "POST, OPTIONS", vary: "origin" };
const balas = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...kepala, "content-type": "application/json" } });

async function kunciPengirim() {
  let [k] = await sql`select publik, rahasia, sandi from privat.kabar`;
  if (!k.publik) {
    const b = await buatKunci();
    await sql`update privat.kabar set publik = ${b.publik}, rahasia = ${sql.json(b.rahasia as never)} where publik is null`;
    [k] = await sql`select publik, rahasia, sandi from privat.kabar`;
  }
  return k;
}
// Hanya HP milik orang yang saat ini masih diizinkan
const penerima = () => sql`
  select l.endpoint, l.kunci, l.orang, (select d.data ->> 'role' from public.dok d where d.koleksi = 'members' and d.id = l.orang::text) as peran
  from public.langganan l where exists (
    select 1 from auth.identities i join public.izin z on z.email = lower(i.email) where i.user_id = l.orang and i.provider = 'google')`;
async function anggota(req: Request) {
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", { headers: { authorization: req.headers.get("authorization") ?? "", apikey: req.headers.get("apikey") ?? "" } });
  if (!r.ok) return null;
  const { id } = await r.json();
  const [ada] = await sql`select 1 from auth.identities i join public.izin z on z.email = lower(i.email) where i.user_id = ${id} and i.provider = 'google'`;
  return ada ? id as string : null;
}
async function sebar(daftar: { endpoint: string; kunci: unknown }[], pesan: (l: never) => unknown) {
  const k = await kunciPengirim();
  let terkirim = 0;
  await Promise.all(daftar.map(async (l) => {
    const p = pesan(l as never);
    if (!p) return;
    try {
      const r = await kirimPush(l as never, p, k, SITUS + "/RumahKita/");
      if (r.status === 404 || r.status === 410) await sql`delete from public.langganan where endpoint = ${l.endpoint}`;
      else if (r.ok) terkirim++;
      else console.error("push", r.status, (await r.text()).slice(0, 200));
    } catch (e) { console.error("push", (e as Error).message); }
  }));
  return terkirim;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: kepala });
  if (req.method !== "POST") return balas({ galat: "metode" }, 405);
  try {
    const b = await req.json().catch(() => ({}));
    if (b.aksi === "harian") {
      const k = await kunciPengirim();
      if (req.headers.get("x-sandi") !== k.sandi) return balas({ galat: "ditolak" }, 401);
      const T = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
      // Sekali sehari, walau jadwalnya terpanggil dua kali
      const [giliran] = await sql`update privat.kabar set terakhir = ${T} where terakhir is distinct from ${T}::date returning 1`;
      if (!giliran) return balas({ terkirim: 0, sudah: true });
      const orang = await penerima();
      if (!orang.length) return balas({ terkirim: 0 });
      const baris = await sql`select koleksi, id, data from public.dok where data is not null and koleksi in ('events', 'bills', 'tasks', 'debts', 'rutin', 'config', 'tx')`;
      return balas({ terkirim: await sebar(orang as never, (l: { peran?: string }) => susun(baris as never, l.peran, T)) });
    }
    const id = await anggota(req);
    if (!id) return balas({ galat: "ditolak" }, 401);
    if (b.aksi === "kunci") return balas({ kunci: (await kunciPengirim()).publik });
    if (b.aksi === "kirim") {
      const potong = (s: unknown, n: number) => String(s ?? "").slice(0, n);
      const pesan = { judul: potong(b.judul, 80), isi: potong(b.isi, 240), tujuan: potong(b.tujuan, 40).replace(/[^a-z/]/g, "") };
      return balas({ terkirim: await sebar((await penerima()).filter((l) => l.orang !== id) as never, () => pesan) });
    }
    return balas({ galat: "aksi" }, 400);
  } catch (e) {
    console.error((e as Error).message);
    return balas({ galat: "server" }, 500);
  }
});
