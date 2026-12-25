// Fungsi "kabar": mengirim notifikasi ke HP anggota rumah.
// kunci  : memberi kunci publik ke aplikasi
// kirim  : kabar dari satu anggota ke anggota lain (dipakai obrolan)
// harian : pengingat pagi, dipanggil jadwal database dengan sandi
// baru   : ada isian baru, dipanggil pemicu tabel dok dengan sandi, diteruskan ke Telegram
// tele-* : pengaturan Telegram milik orang yang sedang masuk
import postgres from "npm:postgres@3.4.5";
import { buatKunci, kirimPush } from "./push.js";
import { susun } from "./harian.js";
import { artiGalat, BENTUK_CHAT, BENTUK_TOKEN, kirimTele, panggil, susunBaru } from "./telegram.js";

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

/* ---- Telegram ---- */
type Tele = { orang: string; token: string; chat: string; sendiri: boolean; peran?: string };
const TAUTAN = SITUS + "/RumahKita/";
const penerimaTele = () => sql<Tele[]>`
  select t.orang, t.token, t.chat, t.sendiri, (select d.data ->> 'role' from public.dok d where d.koleksi = 'members' and d.id = t.orang::text) as peran
  from privat.telegram t where exists (
    select 1 from auth.identities i join public.izin z on z.email = lower(i.email) where i.user_id = t.orang and i.provider = 'google')`;
async function sebarTele(daftar: Tele[], teks: (t: Tele) => string | null | undefined) {
  let n = 0;
  await Promise.all(daftar.map(async (t) => {
    const s = teks(t);
    if (!s) return;
    const j = await kirimTele(t, s, TAUTAN);
    if (j.ok) n++; else console.error("telegram", j.error_code);
    // Masalah terakhir ditampilkan di pengaturan orang itu
    await sql`update privat.telegram set galat = ${j.ok ? null : artiGalat(j)} where orang = ${t.orang} and galat is distinct from ${j.ok ? null : artiGalat(j)}`;
  }));
  return n;
}
async function kabarBaru(b: { koleksi: string; id: string; baris?: string[]; oleh?: string }) {
  if (["pribadi", "totalpri", "config", "members"].includes(b.koleksi)) return 0;
  const daftar = await penerimaTele();
  if (!daftar.length) return 0;
  const [d] = await sql`select data from public.dok where koleksi = ${b.koleksi} and id = ${b.id} and data is not null`;
  if (!d) return 0;
  const lain = await sql`select koleksi, id, data from public.dok where data is not null and koleksi in ('config', 'members', 'wallets', 'cats', 'topics')`;
  const p = susunBaru(b, d.data, (k: string, i: string) => lain.find((x) => x.koleksi === k && x.id === i)?.data);
  // Isian sendiri ikut dikirim kalau dipilih, kecuali pesan obrolan
  return p ? await sebarTele(daftar.filter((t) => t.orang !== b.oleh || (t.sendiri && !p.obrolan)), () => p.teks) : 0;
}
const statusTele = async (id: string) => {
  const [t] = await sql`select chat, bot, nama, sendiri, galat from privat.telegram where orang = ${id}`;
  return { aktif: !!t, ...t };
};
async function simpanTele(id: string, b: { token?: unknown; chat?: unknown }) {
  const [ada] = await sql`select token from privat.telegram where orang = ${id}`;
  const token = String(b.token ?? "").trim() || ada?.token || "";
  let chat = String(b.chat ?? "").trim(), nama = "";
  if (!BENTUK_TOKEN.test(token)) return { pesan: "Token bot belum benar. Bentuknya seperti 123456789:AAE… dari BotFather." };
  if (chat && !BENTUK_CHAT.test(chat)) return { pesan: "Chat ID hanya berisi angka. Boleh dikosongkan supaya dicari otomatis." };
  const saya = await panggil(token, "getMe");
  if (!saya.ok) return { pesan: artiGalat(saya) };
  if (!chat) {
    const u = await panggil(token, "getUpdates", { limit: 100, allowed_updates: ["message"] });
    if (u.error_code === 409) return { pesan: "Bot ini sedang dipakai layanan lain. Isi chat ID sendiri, atau buat bot baru." };
    if (!u.ok) return { pesan: artiGalat(u) };
    const orang = new Map<string, string>();
    for (const x of u.result) if (x.message?.chat?.type === "private") orang.set(String(x.message.chat.id), String(x.message.chat.first_name ?? "").slice(0, 40));
    if (!orang.size) return { pesan: `Chat belum ditemukan. Buka @${saya.result.username} di Telegram, tekan Start, kirim satu pesan, lalu simpan lagi.` };
    // Jangan menebak: salah pilih berarti kabar rumah terkirim ke orang lain
    if (orang.size > 1) return { pesan: "Beberapa orang pernah mengirim pesan ke bot ini. Isi chat ID milikmu: " + [...orang].slice(0, 5).map(([i, n]) => `${n} ${i}`).join(", ") };
    [[chat, nama]] = [...orang];
  }
  const uji = await kirimTele({ token, chat }, "Rumah Kita sudah tersambung. Kabar rumah akan muncul di sini.", TAUTAN);
  if (!uji.ok) return { pesan: artiGalat(uji) };
  nama ||= String(uji.result?.chat?.first_name ?? uji.result?.chat?.title ?? "").slice(0, 40);
  await sql`insert into privat.telegram (orang, token, chat, bot, nama) values (${id}, ${token}, ${chat}, ${String(saya.result.username ?? "")}, ${nama})
    on conflict (orang) do update set token = excluded.token, chat = excluded.chat, bot = excluded.bot, nama = excluded.nama, galat = null, diubah = now()`;
  return await statusTele(id);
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
      const orang = await penerima(), tele = await penerimaTele();
      if (!orang.length && !tele.length) return balas({ terkirim: 0 });
      const baris = await sql`select koleksi, id, data from public.dok where data is not null and koleksi in ('events', 'bills', 'tasks', 'debts', 'rutin', 'config', 'tx')`;
      const terkirim = await sebar(orang as never, (l: { peran?: string }) => susun(baris as never, l.peran, T));
      const telegram = await sebarTele(tele, (t) => { const p = susun(baris as never, t.peran, T); return p && `${p.judul}\n${p.isi}`; });
      return balas({ terkirim, telegram });
    }
    if (b.aksi === "baru") {
      if (req.headers.get("x-sandi") !== (await kunciPengirim()).sandi) return balas({ galat: "ditolak" }, 401);
      return balas({ telegram: await kabarBaru(b) });
    }
    const id = await anggota(req);
    if (!id) return balas({ galat: "ditolak" }, 401);
    if (b.aksi === "kunci") return balas({ kunci: (await kunciPengirim()).publik });
    if (b.aksi === "kirim") {
      const potong = (s: unknown, n: number) => String(s ?? "").slice(0, n);
      const pesan = { judul: potong(b.judul, 80), isi: potong(b.isi, 240), tujuan: potong(b.tujuan, 40).replace(/[^a-z/]/g, "") };
      return balas({ terkirim: await sebar((await penerima()).filter((l) => l.orang !== id) as never, () => pesan) });
    }
    if (b.aksi === "tele-status") return balas(await statusTele(id));
    if (b.aksi === "tele-simpan") return balas(await simpanTele(id, b));
    if (b.aksi === "tele-sendiri") { await sql`update privat.telegram set sendiri = ${!!b.nilai} where orang = ${id}`; return balas(await statusTele(id)); }
    if (b.aksi === "tele-lepas") { await sql`delete from privat.telegram where orang = ${id}`; return balas(await statusTele(id)); }
    return balas({ galat: "aksi" }, 400);
  } catch (e) {
    console.error((e as Error).message);
    return balas({ galat: "server" }, 500);
  }
});
