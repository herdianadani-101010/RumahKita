// Menyusun pengingat pagi dari isi tabel dok. Aturan tanggalnya sama dengan inti.js.
const p2 = (n) => String(n).padStart(2, "0");
const urai = (s) => s.split("-").map(Number);
const hari = (s) => { const [y, m, d] = urai(s); return Date.UTC(y, m - 1, d) / 864e5; };
const jadi = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
export const geser = (s, n) => jadi(hari(s) + n);
export function kenaTanggal(x, d) {
  if (!/^\d{4}-\d\d-\d\d$/.test(x.date || "") || d < x.date) return false;
  if (d === x.date) return true;
  if (x.rep === "d") return true;
  if (x.rep === "w") return (hari(d) - hari(x.date)) % 7 === 0;
  const [y, m, h] = urai(d), [, m0, h0] = urai(x.date), ujung = Math.min(h0, new Date(Date.UTC(y, m, 0)).getUTCDate());
  if (x.rep === "m") return h === ujung;
  if (x.rep === "y") return m === m0 && h === ujung;
  return false;
}
const rp = (n) => "Rp" + Math.round(Number(n) || 0).toLocaleString("id-ID");
// baris: [{koleksi,id,data}], peran: 's' | 'i' | undefined
export function susun(baris, peran, T) {
  const isi = (k) => baris.filter((b) => b.koleksi === k && b.data).map((b) => ({ ...b.data, id: b.id }));
  const tx = isi("tx").flatMap((d) => Object.values(d.items || {})).filter((t) => t && !t.del);
  const dibayar = (id) => tx.reduce((n, t) => t.ref === id && (t.type === "out" || t.type === "back") ? n + (Number(t.amt) || 0) : n, 0);
  const besok = geser(T, 1), kapan = (d) => (d === T ? "hari ini" : "besok"), untukku = (w) => !w || w === "b" || !peran || w === peran, r = [];
  for (const d of [T, besok]) {
    for (const e of isi("events")) if (untukku(e.who) && kenaTanggal(e, d)) r.push(`${e.title} ${kapan(d)}${e.time ? " " + e.time : ""}`);
    for (const b of isi("bills")) if (kenaTanggal(b, d) && !tx.some((t) => t.ref === b.id && t.per === d.slice(0, 7))) r.push(`Tagihan ${b.name} ${rp(b.amt)} ${kapan(d)}`);
    for (const x of isi("tasks")) if (!x.done && x.due === d && untukku(x.who)) r.push(`Tugas ${x.title} ${kapan(d)}`);
    for (const x of isi("debts")) if (x.due === d && Number(x.total) > dibayar(x.id)) r.push(`${x.kind === "h" ? "Utang ke" : "Piutang"} ${x.who} jatuh tempo ${kapan(d)}`);
  }
  for (const x of isi("rutin")) if (!x.auto && !x.arc && T >= (x.sejak || "") && kenaTanggal(x, T) && !tx.some((t) => t.rut === x.id && t.rper === T)) r.push(`Catat ${x.note || "transaksi rutin"} ${rp(x.amt)}`);
  const telat = isi("tasks").filter((x) => !x.done && x.due && x.due < T && untukku(x.who)).length;
  if (telat) r.push(`${telat} tugas terlewat`);
  const w = baris.find((b) => b.koleksi === "config" && b.id === "home")?.data?.wed;
  if (w && w < T && kenaTanggal({ date: w, rep: "y" }, T)) r.unshift(`Selamat ulang tahun pernikahan ke-${+T.slice(0, 4) - +w.slice(0, 4)}`);
  return r.length ? { judul: r.length === 1 ? "Pengingat hari ini" : `${r.length} hal untuk diingat`, isi: r.slice(0, 5).join("\n") + (r.length > 5 ? `\ndan ${r.length - 5} lainnya` : ""), tujuan: "kalender" } : null;
}
