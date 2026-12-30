import * as THREE from 'three';
import { GRIP_Y } from './ranger.js';
const FILES = import.meta.glob('./assets/*', { query: '?url', import: 'default', eager: true }), url = (n) => FILES['./assets/' + n];

// Model bertekstur untuk lima set toko kelas Assassins. Sumber dan lisensi: assets/assassin/SOURCE.md
// body = berkas bentuk, C/N/M = tekstur warna/normal/logam, sword = pedang, glow = kuat nyala pedang. Set 0 (Basic) tetap model kode.
export const LOOKS = [null,
  { body: 'masked', C: 'maskedDuskC', N: 'maskedN', M: 'maskedM', metal: 0.85, sword: 'sword1', glow: 1.6 },
  { body: 'horned', C: 'hornedJadeC', metal: 0.35, rough: 0.5, sword: 'sword3', glow: 1.6 },
  { body: 'masked', C: 'maskedRedC', N: 'maskedN', M: 'maskedM', metal: 0.85, sword: 'sword4', E: 'sword4FireE', SC: 'sword4FireC', glow: 1.6 },
  { body: 'horned', C: 'hornedGoldC', metal: 0.35, rough: 0.5, sword: 'sword2', glow: 1.6 },
  { body: 'horned', C: 'hornedIceC', metal: 0.45, rough: 0.36, sword: 'sword4', glow: 1.6 },
];
const GRIP = { x: 0.258, y: GRIP_Y, z: 0.02 };
/** Geser maju per pedang, supaya kepalan memegang gagang dan pelindung/hiasannya ada di depan jari. */
const SLIDE = { sword1: 0.034, sword2: 0.074, sword3: 0.012, sword4: 0.05 };
/** Bilah sword2 aslinya bercabang dan dari jauh terbaca seperti pecah dua: kedua sisinya dirapatkan ke tengah. */
function join(g) {
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = THREE.MathUtils.smoothstep(p.getZ(i), 0.1, 0.16), s = Math.sign(y); p.setY(i, y + (s * Math.max(-0.001, (Math.abs(y) - 0.02) * 1.2) - y) * k); }
  return g;
}
/** Pangkal dan ujung bilah relatif ke tulang tangan, untuk jejak tebasan. */
export const swordCut = (set) => [0.16, 0.64].map((u) => new THREE.Vector3(0, GRIP.y - 0.92, GRIP.z + SLIDE[LOOKS[set].sword] + u));

/** Berkas .bin: panjang kepala, kepala JSON {v, i, s, g, a}, lalu posisi i16, normal i8, uv u16, tulang dan bobot u8 (kalau s), indeks u16. */
function unpack(b) {
  const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), m = H.v, g = new THREE.BufferGeometry(); let o = 4 + n;
  const p = new Int16Array(b, o, m * 3), P = new Float32Array(m * 3); for (let i = 0; i < p.length; i++) P[i] = p[i] / 16000; o += m * 6 + (m % 2 ? 2 : 0);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o, m * 4), 4, true)); o += m * 4; g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b, o, m * 2), 2, true)); o += m * 4;
  if (H.s) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b, o, m * 4), 4)); o += m * 4; g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b, o, m * 4), 4, true)); o += m * 4; }
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o, H.i), 1)); g.userData = { parts: H.g, ax: H.a?.[0] ?? 0, lx: H.a?.[1] ?? 0 }; return g;
}
/** Sepasang pedang dari satu, menempel ke tulang tangan. */
function pair(g, hL, hR, dz) {
  const m = g.attributes.position.count, k = g.index.count, out = new THREE.BufferGeometry(), P = new Float32Array(m * 6), N = new Int8Array(m * 8), U = new Uint16Array(m * 4), S = new Uint8Array(m * 8), W = new Uint8Array(m * 8), X = new Uint16Array(k * 2), p = g.attributes.position.array;
  [1, -1].forEach((s, q) => {
    for (let i = 0; i < m; i++) { const d = (q * m + i) * 3; P[d] = p[i * 3] + GRIP.x * s; P[d + 1] = p[i * 3 + 1] + GRIP.y; P[d + 2] = p[i * 3 + 2] + GRIP.z + dz; S[(q * m + i) * 4] = s > 0 ? hL : hR; W[(q * m + i) * 4] = 255; }
    N.set(g.attributes.normal.array, q * m * 4); U.set(g.attributes.uv.array, q * m * 2); for (let i = 0; i < k; i++) X[q * k + i] = g.index.array[i] + q * m;
  });
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); out.setAttribute('skinIndex', new THREE.BufferAttribute(S, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); out.setIndex(new THREE.BufferAttribute(X, 1)); return out;
}

/** Isi setelah loadSkin selesai: {body, sword, tex} per nama berkas. null = belum siap, pakai model kode. */
export let skin = null;
export async function loadSkin(hL, hR) {
  const L = LOOKS.filter(Boolean), uniq = (a) => [...new Set(a.filter(Boolean))], tl = new THREE.TextureLoader();
  const all = async (names, f) => Object.fromEntries(await Promise.all(names.map(async (n) => [n, await f(n)])));
  const bin = async (n) => unpack(await (await fetch(url(n + '.bin'))).arrayBuffer());
  // gambar dimuat semua, tapi baru naik ke GPU saat set-nya benar-benar tampil
  const tex = async (n) => { const t = await tl.loadAsync(url(n + '.webp')); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (/[CE]$/.test(n)) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [body, sword, T] = await Promise.all([all(uniq(L.map((q) => q.body)), bin), all(uniq(L.map((q) => q.sword)), async (n) => { const g = await bin(n); return pair(n === 'sword2' ? join(g) : g, hL, hR, SLIDE[n]); }),
    all(uniq(L.flatMap((q) => [q.C, q.N, q.M, q.SC ?? q.sword + 'C', q.E ?? q.sword + 'E', q.sword + 'N', q.sword + 'M'])), tex)]);
  skin = { body, sword, tex: T };
}
const std = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
/** Bahan satu set, dibuat per petarung; tekstur dipakai bersama. what: body, sword. */
export function skinMat(set, what, patch) {
  const q = LOOKS[set], T = skin.tex;
  if (what === 'sword') return patch(std({ map: T[q.SC ?? q.sword + 'C'], emissiveMap: T[q.E ?? q.sword + 'E'], normalMap: T[q.sword + 'N'], roughnessMap: T[q.sword + 'M'], metalnessMap: T[q.sword + 'M'], roughness: 1, metalness: 0.8, envMapIntensity: 1.2, emissive: '#ffffff', emissiveIntensity: q.glow }));
  return patch(std({ map: T[q.C], normalMap: T[q.N] ?? null, roughnessMap: T[q.M] ?? null, metalnessMap: T[q.M] ?? null, roughness: q.rough ?? 1, metalness: q.metal, envMapIntensity: 1.35 }), q.body === 'masked' ? 'kain' : undefined);
}
