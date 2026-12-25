// Kabar ke Telegram. Token tidak pernah masuk ke log atau jawaban: alamat API memuat token, jadi galat jaringan tidak diteruskan.
const API = () => globalThis.Deno?.env.get("TELEGRAM_API") || "https://api.telegram.org";
export const BENTUK_TOKEN = /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/, BENTUK_CHAT = /^-?\d{4,20}$/;
export async function panggil(token, cara, isi = {}) {
  for (let n = 0; ; n++) {
    let j;
    try {
      const r = await fetch(`${API()}/bot${token}/${cara}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(isi), signal: AbortSignal.timeout(10000) });
      j = await r.json();
    } catch { return { ok: false, error_code: 0, description: "jaringan" }; }
    const jeda = j.parameters?.retry_after;
    if (j.ok || n || j.error_code !== 429 || !(jeda <= 8)) return j;
    await new Promise((s) => setTimeout(s, jeda * 1000));
  }
}
export const kirimTele = (t, teks, tautan) => panggil(t.token, "sendMessage", { chat_id: t.chat, text: teks.slice(0, 3500), link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [[{ text: "Buka Rumah Kita", url: tautan }]] } });
export function artiGalat(j) {
  if (j.error_code === 401 || j.error_code === 404) return "Token bot tidak dikenali Telegram. Salin ulang dari BotFather.";
  if (j.error_code === 403) return "Bot tidak bisa mengirim ke chat ini. Buka bot itu di Telegram, tekan Start, lalu coba lagi.";
  if (j.error_code === 400) return "Chat ID tidak ditemukan. Buka bot itu di Telegram, tekan Start, lalu coba lagi.";
  return "Telegram belum bisa dihubungi. Coba lagi sebentar.";
}

const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tgl = (s) => /^\d{4}-\d\d-\d\d$/.test(s || "") ? `${+s.slice(8)} ${BLN[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : "";
const KAT = { makan: "Makan & dapur", belanja: "Belanja rumah", listrik: "Listrik, air, internet", transport: "Transport & bensin", anak: "Anak", sekolah: "Sekolah", sehat: "Kesehatan", cicilan: "Cicilan & utang", sosial: "Sosial & ibadah", hiburan: "Hiburan & jalan", pakaian: "Pakaian", perbaikan: "Servis & perbaikan", lain: "Lainnya", gaji: "Gaji", usaha: "Usaha", bonus: "Bonus & THR", hadiah: "Hadiah", lainin: "Lainnya" };
const JENIS = { in: "Uang masuk", out: "Uang keluar", move: "Pindah dompet", save: "Nabung", take: "Ambil tabungan", back: "Piutang dibayar", lend: "Meminjamkan", borrow: "Terima pinjaman", aset: "Beli aset", jual: "Jual aset", kepri: "Ke uang pribadi", daripri: "Dari uang pribadi" };
const ULANG = { d: "tiap hari", w: "tiap minggu", m: "tiap bulan", y: "tiap tahun" };
const baris = (...a) => a.filter(Boolean).join("\n");

/* Menyusun teks untuk satu kejadian. acuan(koleksi, id) mengambil dokumen lain, misalnya nama dompet.
   Hasil null berarti tidak perlu dikabarkan: pemulihan cadangan, isian lama, atau jenis yang tidak dikenal. */
export function susunBaru(b, data, acuan, sekarang = Date.now()) {
  const rumah = acuan("config", "home") || {}, peran = acuan("members", b.oleh)?.role;
  const rp = (n) => (rumah.mata || "Rp") + Math.round(Number(n) || 0).toLocaleString("id-ID");
  const nm = (r) => r === "b" ? "berdua" : rumah[r] || (r === "s" ? "Suami" : r === "i" ? "Istri" : "Seseorang");
  const segar = (at) => sekarang - Number(at) < 36e5;
  if (b.koleksi === "tx" || b.koleksi === "chat") {
    let a = (b.baris || []).map((id) => ({ ...data.items?.[id], id })).filter((t) => !t.del && (t.amt || t.t || t.photo));
    if (b.koleksi === "chat") {
      a = a.filter((m) => segar(m.at));
      if (!a.length) return null;
      const topik = data.topic === "umum" ? "" : acuan("topics", data.topic)?.title;
      return { obrolan: true, teks: baris(`${nm(a[0].by)}${topik ? ` di topik ${topik}` : ""}:`, ...a.map((m) => m.t || "Mengirim foto")) };
    }
    if (/^impor~/.test(b.id)) return a.length ? { teks: `${nm(peran)} mengimpor ${a.length} transaksi` } : null;
    const lama = new Date(sekarang - 4 * 864e5).toISOString().slice(0, 10);
    a = a.filter((t) => t.rut && t.id.startsWith("r-") ? t.date >= lama : segar(t.at));
    if (!a.length) return null;
    if (a.length > 5) return { teks: `${a.length} transaksi baru dicatat` };
    return { teks: a.map((t) => {
      const w = acuan("wallets", t.wallet)?.name, ke = t.type === "move" && acuan("wallets", t.to)?.name, kat = t.cat && (KAT[t.cat] || acuan("cats", t.cat)?.name);
      return baris(`${JENIS[t.type] || "Transaksi"} ${rp(t.amt)}`, t.note, [kat, w && (ke ? `${w} ke ${ke}` : w), tgl(t.date)].filter(Boolean).join(", "), t.photo && "Ada foto bukti", t.id.startsWith("r-") ? "Tercatat otomatis dari transaksi rutin" : `Dicatat oleh ${nm(t.by)}`);
    }).join("\n\n") };
  }
  if (!segar(data.at)) return null;
  const oleh = nm(data.by || peran), ulang = ULANG[data.rep] ? `, ${ULANG[data.rep]}` : "";
  const isi = {
    events: () => baris(`${data.kencan ? "Kencan" : "Acara"} baru: ${data.title}`, `${tgl(data.date)}${data.time ? " jam " + data.time : ""}${ulang}`, data.place),
    bills: () => baris(`Tagihan baru: ${data.name}`, `${rp(data.amt)}, jatuh tempo ${tgl(data.date)}${ulang}`),
    debts: () => baris(`${data.kind === "h" ? "Utang baru ke" : "Piutang baru"} ${data.who}`, rp(data.total) + (data.due ? `, jatuh tempo ${tgl(data.due)}` : "")),
    goals: () => baris(`Target tabungan baru: ${data.name}`, rp(data.target) + (data.due ? `, sampai ${tgl(data.due)}` : "")),
    topics: () => `Topik obrolan baru: ${data.title}`,
    shop: () => `Daftar belanja: ${data.name}`,
    tasks: () => baris(`Tugas baru: ${data.title}`, `Untuk ${nm(data.who)}${data.due ? `, sampai ${tgl(data.due)}` : ""}${ulang}`),
    care: () => `Barang yang dirawat: ${data.name}`,
    memories: () => baris(`Kenangan baru: ${data.title}`, tgl(data.date)),
    notes: () => baris(`Catatan baru: ${data.title || "tanpa judul"}`, String(data.text || "").slice(0, 300)),
    links: () => baris(`Link baru: ${data.title}`, data.url),
    aset: () => baris(`Aset baru: ${data.name}`, rp(data.val)),
    rutin: () => baris(`Transaksi rutin baru: ${data.note || JENIS[data.type] || ""}`, rp(data.amt) + ulang),
    pos: () => baris(`Pos baru: ${data.name}`, data.budget ? "Batas " + rp(data.budget) : ""),
    budgets: () => `Anggaran ${KAT[b.id] || acuan("cats", b.id)?.name || ""} ${rp(data.amt)} per bulan`,
    wallets: () => `Dompet baru: ${data.name}`,
    cats: () => `Kategori baru: ${data.name}`,
    refleksi: () => "Refleksi bulanan sudah diisi",
    kartu: () => b.id.includes("~") ? "Kartu obrolan hari ini sudah dijawab" : null,
  }[b.koleksi]?.();
  return isi ? { teks: baris(isi, `Oleh ${oleh}`) } : null;
}
