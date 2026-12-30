import * as THREE from 'three';

// Daging Berserker: otot dan jari dipahat dari bentuk-bentuk bulat yang melebur jadi satu permukaan, bukan ditempel satu-satu.
// Ukurannya sudah ukuran jadi di layar (sesudah badan dilebarkan). u = ke arah luar badan, y = tinggi, z = depan.
// ell = lonjong [pusat, jari-jari], rod = ruas dari a ke b dengan tebal ra ke rb. k = lebar leburan dengan bentuk sebelumnya.
export const ell = (c, r, k = 0.03) => ({ c, r, k, e: true }), rod = (a, b, ra, rb, k = 0.03) => ({ a, b, ra, rb, k });
export function dist(P, x, y, z) {
  let d = 9;
  for (const q of P) {
    let v; if (q.e) { const a = (x - q.c[0]) / q.r[0], b = (y - q.c[1]) / q.r[1], c = (z - q.c[2]) / q.r[2], k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / q.r[0], b / q.r[1], c / q.r[2]); v = k1 < 1e-9 ? -Math.min(...q.r) : (k0 * (k0 - 1)) / k1; }
    else { const ax = q.b[0] - q.a[0], ay = q.b[1] - q.a[1], az = q.b[2] - q.a[2], px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2], t = Math.max(0, Math.min(1, (px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az))); v = Math.hypot(px - ax * t, py - ay * t, pz - az * t) - q.ra - (q.rb - q.ra) * t; }
    if (q.cut) { const h = Math.max(0, q.k - Math.abs(d + v)); d = Math.max(d, -v) + (h * h) / (4 * q.k); continue; } // cekungan
    const h = Math.max(0, q.k - Math.abs(d - v)); d = Math.min(d, v) - (q.k ? (h * h) / (4 * q.k) : 0);
  }
  return d;
}
/** Permukaan d = 0 jadi jaring segitiga halus. h = besar petak. Celah antar otot dan jari digelapkan lewat atribut tint. */
function carve(P, h, w = 0.03) {
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const q of P) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q.e ? q.c[i] - q.r[i] : Math.min(q.a[i] - q.ra, q.b[i] - q.rb)); hi[i] = Math.max(hi[i], q.e ? q.c[i] + q.r[i] : Math.max(q.a[i] + q.ra, q.b[i] + q.rb)); }
  const o = lo.map((v) => v - h * 2.5), [nx, ny, nz] = hi.map((v, i) => Math.ceil((v + h * 2.5 - o[i]) / h) + 1), F = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), S = 4;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) { // petak besar yang jauh dari permukaan cukup dihitung sekali
    const m = (S - 1) / 2, c = dist(P, o[0] + (i + m) * h, o[1] + (j + m) * h, o[2] + (k + m) * h), far = Math.abs(c) > h * S * 1.9;
    for (let c2 = k; c2 < Math.min(nz, k + S); c2++) for (let b = j; b < Math.min(ny, j + S); b++) for (let a = i; a < Math.min(nx, i + S); a++) F[at(a, b, c2)] = far ? c : dist(P, o[0] + a * h, o[1] + b * h, o[2] + c2 * h);
  }
  const id = new Int32Array(F.length).fill(-1), pos = [], ix = [], C = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const g = at(i, j, k); let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) { const p = F[g + C[a]], q = F[g + C[b]]; if (p < 0 === q < 0) continue; const t = p / (p - q); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    if (n) { id[g] = pos.length / 3; pos.push(o[0] + (i + x / n) * h, o[1] + (j + y / n) * h, o[2] + (k + z / n) * h); }
  }
  const step = [1, nx, nx * ny], quad = (a, b, c, d, flip) => (flip ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const g = at(i, j, k), s = F[g] < 0; for (let a = 0; a < 3; a++) if (s !== F[g + step[a]] < 0) { const u = step[(a + 1) % 3], v = step[(a + 2) % 3]; quad(id[g - u - v], id[g - v], id[g - u], id[g], !s); } }
  const N = new Float32Array(pos.length), T = new Float32Array(pos.length / 3), e = h * 0.5;
  for (let i = 0; i < T.length; i++) {
    const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], a = dist(P, x + e, y, z) - dist(P, x - e, y, z), b = dist(P, x, y + e, z) - dist(P, x, y - e, z), c = dist(P, x, y, z + e) - dist(P, x, y, z - e), l = Math.hypot(a, b, c) || 1; N.set([a / l, b / l, c / l], i * 3);
    const open = dist(P, x + (a / l) * w, y + (b / l) * w, z + (c / l) * w) / w; T[i] = 0.42 + 0.58 * Math.max(0, Math.min(1, open)) ** 1.3;
  }
  return { pos: Float32Array.from(pos), N, T, ix };
}
/** Pasang hasil pahatan di badan. to(u, y, z) mengembalikan titik sebelum badan dilebarkan. s = 1 kiri, -1 kanan. */
function place(m, s, to) {
  const n = m.T.length, p = new Float32Array(n * 3), N = Float32Array.from(m.N), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const [x, y, z] = to(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]); p.set([x * s, y, z], i * 3); N[i * 3] *= s; }
  const ix = s > 0 ? m.ix : m.ix.map((_, i) => m.ix[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i]); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(0.5), 2)); g.setAttribute('tint', new THREE.BufferAttribute(Float32Array.from(m.T), 1)); g.setIndex(ix); return g;
}
const made = {}, once = (k, f) => (made[k] ??= f()), axis = (y) => 0.215 + (1.5 - y) * 0.075;

/** Pahatan umum dengan ukuran jadi. to(u, y, z) = letak di badan. */
export const sculpt = (key, P, h, s = 1, to = (u, y, z) => [u, y, z]) => place(once(key, () => carve(P(), h, h * 2)), s, to);

/** Lengan: bahu tiga belah, bisep dua belah, trisep, siku, otot lengan bawah, urat, dan pembuluh. */
const ARM = () => [
  rod([0, 1.5, 0], [0, 1.22, 0], 0.098, 0.078), rod([0, 1.22, 0], [0, 0.93, 0], 0.078, 0.08),
  ell([0.052, 1.462, 0], [0.108, 0.108, 0.074], 0.03), ell([0.018, 1.458, 0.078], [0.09, 0.104, 0.068], 0.014), ell([0.018, 1.452, -0.078], [0.09, 0.104, 0.068], 0.014), rod([0.075, 1.42, 0], [0.07, 1.335, 0.002], 0.06, 0.026, 0.03),
  ell([0.024, 1.333, 0.082], [0.046, 0.092, 0.07], 0.014), ell([-0.03, 1.328, 0.082], [0.046, 0.088, 0.066], 0.01), rod([-0.004, 1.26, 0.09], [0, 1.19, 0.066], 0.026, 0.016, 0.03), ell([0.076, 1.285, 0.018], [0.034, 0.064, 0.046], 0.014),
  ell([0.05, 1.375, -0.074], [0.056, 0.098, 0.066], 0.014), ell([-0.03, 1.36, -0.08], [0.056, 0.108, 0.064], 0.01), ell([0.008, 1.27, -0.066], [0.05, 0.06, 0.036], 0.03), ell([0, 1.205, -0.066], [0.036, 0.034, 0.03], 0.02),
  rod([0.074, 1.262, 0.03], [0.05, 1.03, 0.056], 0.032, 0.03, 0.02), ell([0.062, 1.135, 0.046], [0.056, 0.092, 0.056], 0.014), ell([-0.052, 1.13, 0.034], [0.064, 0.1, 0.07], 0.014), ell([0.05, 1.12, -0.05], [0.058, 0.1, 0.056], 0.012), ell([-0.03, 1.11, -0.056], [0.058, 0.1, 0.054], 0.012),
  rod([0.056, 1.04, -0.034], [0.052, 0.93, -0.03], 0.03, 0.038, 0.02), rod([-0.036, 1.05, 0.06], [-0.026, 0.93, 0.056], 0.022, 0.026, 0.016), rod([0.012, 1.05, 0.074], [0.012, 0.93, 0.066], 0.018, 0.022, 0.014),
  // pembuluh menonjol tipis
  ...[[[0.03, 1.42, 0.135], [0.0, 1.36, 0.147], [0.03, 1.29, 0.142], [0.01, 1.22, 0.086]], [[0.01, 1.2, 0.085], [0.05, 1.14, 0.1], [0.02, 1.08, 0.1], [0.045, 1.0, 0.082]], [[0.1, 1.17, 0.03], [0.112, 1.11, 0.014], [0.088, 1.03, 0.02]]].flatMap((l) => l.slice(1).map((q, i) => rod(l[i], q, 0.0085, 0.0085, 0.012))),
];
/** k = tebal; di balik zirah dirampingkan supaya otot tidak menembus pelat. */
export const armFlesh = (s, k = 1) => place(once('arm', () => carve(ARM(), 0.0135)), s, (u, y, z) => [axis(y) + (u * k) / 2, y, (z * k) / 2]);

/** Empat jari dari telunjuk ke kelingking: letak z, tinggi buku jari, tebal. */
const FING = [[0.131, -0.2, 0.0385], [0.052, -0.216, 0.041], [-0.027, -0.208, 0.039], [-0.1, -0.186, 0.0345]], U = 0.012;
const joints = ([z, y, r]) => { const c = z * 0.93; return [[0.066 + U, y, z], [-0.05 + U, y - 0.04, c + 0.004], [-0.088 + U, y + 0.052, c], [-0.052 + U, y + 0.092, c], r]; };
/** Kepalan: tulang telapak, buku jari, tiga ruas per jari yang menekuk, jempol menyilang, urat punggung tangan. */
const HAND = () => [
  rod([0, 0.05, 0], [0.004, -0.05, 0], 0.082, 0.076), ell([U, -0.115, 0.012], [0.084, 0.115, 0.125], 0.05), ell([-0.036, -0.1, 0.098], [0.062, 0.09, 0.058], 0.03), ell([-0.036, -0.105, -0.07], [0.054, 0.09, 0.056], 0.03),
  ...FING.map(([z, y, r]) => rod([0.022, -0.03, z * 0.45], [0.066 + U, y, z], 0.05, r + 0.003, 0.026)),
  ...FING.flatMap((f) => { const [A, B, C, D, r] = joints(f); return [ell(A, [r * 1.14, r * 1.2, r * 1.02], 0.012), rod(A, B, r * 0.96, r * 0.88, 0.006), ell(B, [r * 1.02, r * 1.05, r * 0.98], 0.006), rod(B, C, r * 0.88, r * 0.82, 0.006), ell(C, [r * 0.92, r * 0.9, r * 0.92], 0.006), rod(C, D, r * 0.84, r * 0.74, 0.006)]; }),
  rod([-0.03, -0.05, 0.11], [-0.086, -0.115, 0.158], 0.05, 0.042, 0.022), ell([-0.086, -0.115, 0.158], [0.046, 0.046, 0.044], 0.01), rod([-0.086, -0.115, 0.158], [-0.138, -0.17, 0.118], 0.04, 0.036, 0.008), ell([-0.138, -0.17, 0.118], [0.04, 0.039, 0.039], 0.008), rod([-0.138, -0.17, 0.118], [-0.146, -0.186, 0.048], 0.036, 0.029, 0.008),
  ...FING.map(([z, y]) => rod([0.066, -0.035, z * 0.42], [0.116, y + 0.02, z], 0.012, 0.014, 0.016)), rod([0.074, -0.06, 0.03], [0.112, -0.14, 0.012], 0.009, 0.008, 0.01), rod([0.07, -0.05, -0.03], [0.106, -0.13, -0.06], 0.009, 0.008, 0.01),
];
const hand = (u, y, z) => { const Y = 0.93 + y / 1.4; return [axis(Y) + u / 1.4, Y, 0.014 + z / 1.4]; };
export const handFlesh = (s) => place(once('hand', () => carve(HAND(), 0.0115)), s, hand);
/** Kuku jempol; kuku jari lain tersembunyi di dalam kepalan. */
export const nail = (s) => place(once('nail', () => carve([ell([-0.172, -0.186, 0.052], [0.009, 0.019, 0.024], 0)], 0.006)), s, hand);
/** Ruas zirah jari: tiap ruas satu cangkang, sendi di antaranya kelihatan (kulit gelap, atau lahar untuk set api). */
const LAMES = () => {
  const o = 0.012, mid = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), bone = (p, q, a, b, u, v) => rod(mid(p, q, u), mid(p, q, v), a + o, b + o, 0), M = [-0.086, -0.115, 0.158], I = [-0.138, -0.17, 0.118], E = [-0.146, -0.186, 0.048];
  return [...FING.flatMap((f) => { const [A, B, C, D, r] = joints(f); return [ell(A, [r * 1.18 + o, r * 1.22 + o, r + o * 0.6], 0), rod(mid(A, B, 0.2), mid(A, B, 0.76), r * 0.95 + o, r * 0.86 + o, 0.012), bone(B, C, r * 0.86, r * 0.8, 0.3, 0.8), bone(C, D, r * 0.8, r * 0.74, 0.35, 1)]; }), bone(M, I, 0.043, 0.037, 0, 0.72), bone(I, E, 0.036, 0.03, 0.28, 1)];
};
export const lames = (s) => place(once('lame', () => carve(LAMES(), 0.0115)), s, hand);
