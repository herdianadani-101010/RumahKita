// Web Push tanpa pustaka: VAPID (RFC 8292) dan enkripsi aes128gcm (RFC 8291).
const enc = new TextEncoder();
export const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const dari64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const gabung = (...a) => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { r.set(x, i); i += x.length; } return r; };

export async function buatKunci() {
  const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  return { publik: b64(await crypto.subtle.exportKey("raw", k.publicKey)), rahasia: await crypto.subtle.exportKey("jwk", k.privateKey) };
}
async function vapid(endpoint, kunci, subjek) {
  const isi = [{ typ: "JWT", alg: "ES256" }, { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subjek }].map((o) => b64(enc.encode(JSON.stringify(o)))).join(".");
  const { kty, crv, x, y, d } = kunci.rahasia;
  const k = await crypto.subtle.importKey("jwk", { kty, crv, x, y, d }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const ttd = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, enc.encode(isi));
  return `vapid t=${isi}.${b64(ttd)}, k=${kunci.publik}`;
}
async function hkdf(garam, bahan, info, n) {
  const k = await crypto.subtle.importKey("raw", bahan, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: garam, info }, k, n * 8));
}
export async function enkripsi(teks, kunciHp) {
  const hp = dari64(kunciHp.p256dh), sandi = dari64(kunciHp.auth);
  const saya = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const publik = new Uint8Array(await crypto.subtle.exportKey("raw", saya.publicKey));
  const lawan = await crypto.subtle.importKey("raw", hp, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const bersama = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: lawan }, saya.privateKey, 256));
  const bahan = await hkdf(sandi, bersama, gabung(enc.encode("WebPush: info\0"), hp, publik), 32);
  const garam = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(garam, bahan, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(garam, bahan, enc.encode("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const isi = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, gabung(enc.encode(teks), new Uint8Array([2]))));
  return gabung(garam, new Uint8Array([0, 0, 16, 0, publik.length]), publik, isi);
}
export async function kirimPush(langganan, pesan, kunci, subjek, ambil = fetch) {
  return await ambil(langganan.endpoint, {
    method: "POST", redirect: "manual",
    headers: { authorization: await vapid(langganan.endpoint, kunci, subjek), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "43200", urgency: "high" },
    body: await enkripsi(JSON.stringify(pesan), langganan.kunci),
  });
}
