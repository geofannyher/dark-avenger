import * as THREE from 'three';
import { ball, box, dense, leaf, loft, plain, slab } from './shapes.js';
import { sculpt, ell, rod, dist } from './flesh.js';

// Archer: badan, wajah, rambut, tangan, busur, dan set khususnya. 0 Basic (kulit polos), 9 Ranger's Green, 10 Silverwind, 11 Shadow Huntress, 12 Crimson Falcon.
// Semua ukuran di sini sudah ukuran jadi: b.raw mematikan pelebaran badan per kelas.
const SIDES = [1, -1], TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const side = (s, n) => n + (s > 0 ? 'L' : 'R'), noise = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
const mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const AX = (y) => 0.185 + (1.5 - y) * 0.075, LX = (y) => 0.104 + 0.01 * Math.min(1, Math.max(0, (0.96 - y) / 0.4));
const TORSO = ['ch', 1.3, 0.08, 'sp', 1.08, 0.07, 'hp'], CAPE = ['ch', 1.24, 0.16, 'fB'], NECK = ['hd', 1.6, 0.07, 'ch'];
const armB = (s) => [side(s, 'a'), 1.21, 0.05, side(s, 'f')], legB = (s) => [side(s, 't'), 0.52, 0.07, side(s, 'k')];
/** Kain di bahu ikut lengan sebagian, supaya tidak tertembus saat busur diangkat. */
const SHAWL = (x) => { const w = step(0.11, 0.21, Math.abs(x)) * 0.45; return [['ch', 1 - w], [x > 0 ? 'aL' : 'aR', w]]; };
/** Rok: tengah ikut juntai, sisi ikut paha. */
const HEM = (x, y, z) => { const w = step(0.05, 0.17, Math.abs(x)) * 0.85; return [[z > 0 ? 'fF' : 'fB', 1 - w], [x > 0 ? 'tL' : 'tR', w]]; };

/** Permukaan dari fungsi f(u, v), u dan v dari 0 sampai 1. */
function sheet(f, nu, nv, ku = 3, kv = 3, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
  const p = [], uv = [], ix = [], w = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = mix(u0, u1, i / nu), v = mix(v0, v1, j / nv); p.push(...f(u, v)); uv.push(u * ku, v * kv); if (i && j) { const k = j * w + i; ix.push(k, k - w, k - 1, k - 1, k - w, k - w - 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal; if (Math.hypot(p[0] - p[nu * 3], p[1] - p[nu * 3 + 1], p[2] - p[nu * 3 + 2]) < 1e-4) for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu, n = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); }
  return g;
}
const curve = (rings, n = 64) => { const R = dense(rings, n), lo = R[0][0], hi = R[n - 1][0]; return (y) => { const q = Math.min(hi, Math.max(lo, y)); let i = 0; while (i < n - 2 && R[i + 1][0] < q) i++; const a = R[i], b = R[i + 1], t = (q - a[0]) / (b[0] - a[0] || 1); return a.map((v, k) => v + (b[k] - v) * t); }; };
/** Tabung badan: titik di sudut a (0 = depan), tinggi y, jarak keluar o. */
const tubeOf = (rings) => { const c = curve(rings); return (a, y, o = 0) => { const [, rx, rz, cx, cz] = c(y); return [cx + Math.sin(a) * (rx + o), y, cz + Math.cos(a) * (rz + o)]; }; };
const TRUNK = tubeOf([[0.9, 0.13, 0.1], [0.95, 0.157, 0.116, 0, -0.004], [1.0, 0.155, 0.116, 0, -0.005], [1.06, 0.131, 0.1], [1.13, 0.108, 0.086, 0, 0.004], [1.18, 0.105, 0.084, 0, 0.004], [1.25, 0.115, 0.09], [1.33, 0.134, 0.098], [1.4, 0.147, 0.1], [1.46, 0.149, 0.093, 0, -0.004], [1.51, 0.125, 0.078, 0, -0.008], [1.55, 0.075, 0.062, 0, -0.01], [1.57, 0.055, 0.055, 0, -0.01]]);
/** Badan dengan dada, tulang belikat, dan alur punggung. */
const trunk = (a, y, o = 0) => { const p = TRUNK(a, y, o), x = Math.abs(p[0]); if (Math.cos(a) > 0) { const d = y - 1.372, u = (x - 0.064) / 0.05, v = d / (d < 0 ? 0.048 : 0.07); p[2] += 0.05 * Math.exp(-u * u - v * v); } else p[2] -= 0.01 * Math.exp(-(((x - 0.07) / 0.04) ** 2) - ((y - 1.42) / 0.06) ** 2) - 0.009 * Math.exp(-((x / 0.016) ** 2)) * step(1.0, 1.1, y); return p; };
const mirror = (rings, s, X) => rings.map(([y, x, z, dx = 0, cz = 0]) => [y, x, z, (X(y) + dx) * s, cz]);
const ARM = [[0.915, 0.022, 0.026], [0.95, 0.024, 0.028], [1.02, 0.031, 0.034, 0, 0.002], [1.1, 0.039, 0.041, 0.002, 0.002], [1.16, 0.039, 0.042, 0.003], [1.21, 0.034, 0.038], [1.26, 0.036, 0.04], [1.32, 0.04, 0.046, 0, 0.004], [1.38, 0.043, 0.049, 0.001, 0.002], [1.44, 0.049, 0.056, 0.003], [1.49, 0.05, 0.057, -0.003], [1.525, 0.041, 0.049, -0.014], [1.548, 0.02, 0.026, -0.03]];
const LEG = [[0.075, 0.032, 0.038], [0.13, 0.032, 0.038, 0, -0.002], [0.2, 0.037, 0.043, 0, -0.006], [0.28, 0.048, 0.054, 0.002, -0.013], [0.35, 0.055, 0.063, 0.003, -0.018], [0.41, 0.053, 0.06, 0.002, -0.013], [0.47, 0.048, 0.053, 0, 0], [0.52, 0.05, 0.057, 0, 0.006], [0.57, 0.053, 0.06, 0, 0.003], [0.66, 0.065, 0.073, 0, 0.004], [0.76, 0.076, 0.087, 0, 0.003], [0.86, 0.085, 0.098, -0.002], [0.94, 0.085, 0.102, -0.008, -0.004], [1.0, 0.066, 0.085, -0.016, -0.006]];
const armS = (s) => tubeOf(mirror(ARM, s, AX)), legS = (s) => tubeOf(mirror(LEG, s, LX));
/** Lapisan melingkar di atas permukaan f antara dua tinggi, tepinya menekuk masuk. tilt = miring kiri-kanan. */
const wrap = (f, y0, y1, o, tilt = 0, nu = 30, nv = 4, edge = 0.001, a0 = -Math.PI, a1 = Math.PI) => sheet((u, v) => { const a = a0 + (a1 - a0) * u, e = v === 0 || v === 1 || (a1 - a0 < 6 && (u === 0 || u === 1)); return f(a, mix(y0, y1, v) + tilt * Math.sin(a), e ? edge : o); }, nu, nv, 5, (y1 - y0) * 12);
/** Tabung tipis mengikuti titik-titik. */
const wire = (pts, r, n = 30, closed = false, k = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed), n, r, k, closed);
const hoop = (f, y, o, r, tilt = 0) => wire(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; return f(a, y + tilt * Math.sin(a), o); }), r, 30, true, 4);
/** Pita pipih meruncing: helai rambut, dahan busur, renda. out(p) = arah muka pita. w dan t = setengah lebar dan tebal sepanjang pita. */
function ribbon(pts, w, t, out, n = 22, k = 8) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), p = [], uv = [], ix = [], N = V(), B = V(), W = typeof w === 'function' ? w : () => w, D = typeof t === 'function' ? t : () => t;
  for (let i = 0; i <= n; i++) { const q = i / n, o = c.getPoint(q), T = c.getTangent(q); N.copy(out(o)); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N); for (let j = 0; j <= k; j++) { const a = (j / k) * TAU, x = Math.cos(a) * W(q), y = Math.sin(a) * D(q); p.push(o.x + B.x * x + N.x * y, o.y + B.y * x + N.y * y, o.z + B.z * x + N.z * y); uv.push(j / k, q * 3); if (i && j) { const m = i * (k + 1) + j; ix.push(m, m - 1, m - k - 1, m - 1, m - k - 2, m - k - 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Tempel bentuk datar di permukaan f pada (u, v), menghadap keluar. */
function stick(f, u, v, g, o = 0.004, sc = 1, ry = 0) {
  const e = 0.004, p = V(...f(u, v)), a = V(...f(Math.min(1, u + e), v)).sub(V(...f(Math.max(0, u - e), v))).normalize(), d = V(...f(u, Math.max(0, v - e))).sub(V(...f(u, Math.min(1, v + e)))).normalize(), n = a.clone().cross(d).normalize(); if (n.x * p.x + n.z * p.z < 0) { n.negate(); a.negate(); }
  d.crossVectors(n, a).normalize(); return g.scale(sc, sc, 1).rotateZ(ry).applyMatrix4(new THREE.Matrix4().makeBasis(a, d, n).setPosition(p.addScaledVector(n, o)));
}
/** Kain bertepi: isi, lalu jalur tepi mengikuti pinggirnya (t = lebar tepi, L R B = sisi yang bertepi). f(u, v, o). */
function edged(b, f, nu, nv, col, trim, bind, { t = 0.07, tv = t, L = 1, R = 1, B = 1, shade = 0.4, back, mat = 'cloth', o = 0.004 } = {}) {
  const q = (d) => (u, v) => f(u, v, d); b.add('cloth', sheet(q(0), nu, nv, 4, 5), col, bind, shade); if (back) b.add('cloth', sheet(q(-0.007), nu, nv, 4, 5), back, bind, shade); if (!trim) return;
  if (B) b.add(mat, sheet(q(o), nu, 2, 5, 1, 0, 1, 1 - tv, 1), trim, bind, 0.15); if (L) b.add(mat, sheet(q(o), 1, nv, 1, 6, 0, t), trim, bind, 0.2); if (R) b.add(mat, sheet(q(o), 1, nv, 1, 6, 1 - t, 1), trim, bind, 0.2);
}
const poly = (pts, d = 0.01, bv = 0.004) => slab((q) => { q.moveTo(...pts[0]); pts.slice(1).forEach((p) => q.lineTo(...p)); }, d, bv);
const gem = (w, h, d = 0.012) => new THREE.OctahedronGeometry(1).scale(w, h, d);
/** Permata berbingkai. */
const jewel = (b, x, y, z, w, h, col, rim, bind, ry = 0) => { b.add('metal', poly([[0, h * 1.5], [w * 1.5, 0], [0, -h * 1.5], [-w * 1.5, 0]], 0.008, 0.004).rotateY(ry).translate(x, y, z), rim, bind, 0.2); b.add('ice', gem(w, h).rotateY(ry).translate(x + Math.sin(ry) * 0.006, y, z + Math.cos(ry) * 0.006), col, bind, 0.1); };

// ---------- wajah ----------
const FACE = () => [
  ell([0, 1.757, -0.012], [0.072, 0.084, 0.089], 0), ell([0, 1.716, 0.03], [0.057, 0.08, 0.06], 0.03), ell([0, 1.664, 0.034], [0.036, 0.041, 0.047], 0.03), ell([0, 1.633, 0.066], [0.015, 0.012, 0.014], 0.026),
  ...SIDES.flatMap((s) => [ell([0.036 * s, 1.704, 0.06], [0.018, 0.016, 0.019], 0.028), rod([0.012 * s, 1.757, 0.083], [0.04 * s, 1.758, 0.068], 0.007, 0.007, 0.016), ell([0.072 * s, 1.716, -0.006], [0.007, 0.021, 0.013], 0.006)]),
  ...SIDES.map((s) => ell([0.028 * s, 1.672, 0.046], [0.02, 0.03, 0.031], 0.03)), ell([0, 1.67, 0.066], [0.022, 0.017, 0.021], 0.02),
  rod([0, 1.744, 0.085], [0, 1.709, 0.1], 0.0052, 0.007, 0.013), ell([0, 1.704, 0.1015], [0.0078, 0.0068, 0.008], 0.008), ...SIDES.map((s) => ell([0.0085 * s, 1.7015, 0.0935], [0.0052, 0.005, 0.006], 0.005)),
  rod([0, 1.65, -0.012], [0, 1.53, -0.014], 0.041, 0.046, 0.02), ...SIDES.map((s) => rod([0.03 * s, 1.64, 0.0], [0.014 * s, 1.545, 0.032], 0.012, 0.01, 0.02)),
  ...SIDES.map((s) => ({ ...ell([0.0275 * s, 1.7355, 0.1], [0.0165, 0.0098, 0.0225], 0.008), cut: true })), { ...ell([0, 1.6685, 0.098], [0.014, 0.0016, 0.012], 0.004), cut: true },
];
/** Kedalaman muka di (x, y), supaya bibir dan alis persis di permukaannya. */
let PRIM; const skinZ = (x, y) => { PRIM ??= FACE(); let a = 0.02, b = 0.13; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (dist(PRIM, x, y, m) < 0) a = m; else b = m; } return a; };
const LIPS = () => SIDES.flatMap((s) => { const p = (x, y, d) => [x * s, y, skinZ(x * s, y) + d]; return [rod(p(0.0035, 1.6722, 0.0004), p(0.012, 1.6712, 0), 0.0028, 0.0023, 0.002), rod(p(0.012, 1.6712, 0), p(0.0215, 1.6688, -0.0002), 0.0023, 0.001, 0.002), rod(p(0.002, 1.6648, 0.0002), p(0.011, 1.6655, 0), 0.0034, 0.0027, 0.002), rod(p(0.011, 1.6655, 0), p(0.019, 1.668, -0.0004), 0.0027, 0.001, 0.002)]; });
const SKIN = '#dba083', RED = ['#8a2c14', '#a33a1a', '#6d210f'], BLOND = ['#c3ab7c', '#d8c497', '#a78d62'];
export function face(b) {
  const M = b.cls === 'mage', IRIS = M ? '#4a6fa8' : '#40663c', BROW = M ? '#8a7350' : '#5a2010';
  b.raw = true; const A = (g, c, sh = 0) => b.add('cloth', plain(g), c, 'hd', sh); b.add('cloth', sculpt('face', FACE, 0.0054), SKIN, NECK, 0.1); b.add('cloth', sculpt('lips', LIPS, 0.0014), '#a8454a', 'hd', 0.1);
  for (const s of SIDES) {
    const x = 0.0275 * s, y = 1.7355, E = [x, y, 0.0705], on = (a, e, r) => [E[0] + Math.sin(a) * Math.cos(e) * r, E[1] + Math.sin(e) * r, E[2] + Math.cos(a) * Math.cos(e) * r], edge = (e, r, out = 0) => Array.from({ length: 7 }, (_, i) => { const q = i / 6; return on(mix(-0.95, 1.1 + out, q) * s, e + (q - 0.4) * 0.12, r); });
    const lid = (r, up, e) => new THREE.SphereGeometry(r, 18, 6, 0, TAU, up ? 0 : Math.PI / 2 + e, Math.PI / 2 - e).rotateZ(0.1 * s).translate(...E);
    A(new THREE.SphereGeometry(0.0125, 18, 12).translate(...E), '#e6dacd'); const eye = (r, d, c) => A(new THREE.SphereGeometry(r, 14, 8).scale(1, 1, 0.35).translate(x, y - 0.0006, E[2] + d), c);
    eye(0.0062, 0.0112, IRIS); eye(0.0029, 0.0125, '#0d0908'); b.add('glow', ball(0.0009, x + 0.002, y + 0.0014, E[2] + 0.0135, 1, 1, 0.6, 6), '#ffffff', 'hd');
    A(lid(0.0138, true, 0.38), '#c58b6f', 0.2); A(lid(0.0134, false, 0.42), SKIN); A(wire(edge(0.37, 0.0142, 0.25), 0.0013, 16), '#1c0d09'); A(wire(edge(-0.42, 0.0136), 0.0007, 12), '#8a5140');
    A(ribbon([[0.0135, 1.7545], [0.03, 1.7583], [0.0475, 1.7538]].map(([X, y]) => [X * s, y, skinZ(X * s, y) + 0.0006]), (q) => 0.0026 * (1 - q * 0.75), 0.0014, () => V(0, 0.1, 1), 12, 6), BROW);
  }
  b.raw = false;
}

// ---------- rambut ----------
const SC = [0, 1.757, -0.012], cap3 = (a, t, o = 0.008) => V(SC[0] + Math.sin(a) * Math.sin(t) * (0.073 + o), SC[1] + Math.cos(t) * (0.085 + o), SC[2] + Math.cos(a) * Math.sin(t) * (0.09 + o));
const outward = (p) => V(p.x, Math.max(0, p.y - 1.78) * 3, p.z + 0.02).normalize();
/** Helai panjang bergelombang. hood = hanya yang keluar di depan tudung, thick = tebal kain di dada dan punggung yang harus dilewati. */
export function tresses(b, { hood = false, thick = 0, end = 1.34 } = {}) {
  const HAIR = b.cls === 'mage' ? BLOND : RED; b.raw = true; const lock = (pts, w, t, i, n = 18) => b.add('cloth', plain(ribbon(pts, (q) => w * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(0.5, q * 1.6 + 0.12))) * (1 - q ** 3 * 0.92), (q) => t * (1 - q ** 3 * 0.8), outward, n, 6)), HAIR[(i * 7) % 3], NECK, 0.35);
  const chest = (y) => 0.118 + 0.045 * Math.exp(-(((y - 1.37) / 0.08) ** 2)) + thick * step(1.62, 1.5, y), back = (y) => -0.112 - 0.012 * step(1.6, 1.45, y) - thick * 0.8 * step(1.62, 1.5, y);
  for (const s of SIDES) {
    for (let i = 0; i < 3; i++) lock([[0.006 * s, 1.846 - i * 0.001, 0.045 - i * 0.012], [(0.03 + i * 0.004) * s, 1.832, 0.074 - i * 0.008], [(0.056 + i * 0.005) * s, 1.79, 0.074 - i * 0.004], [(0.069 + i * 0.004) * s, 1.735 - i * 0.012, 0.064], [(0.071 + i * 0.004) * s, 1.665 - i * 0.02, 0.066 + i * 0.004]], 0.0125, 0.0055, i, 12); // poni belah tengah
    for (let i = 0; i < 6; i++) { // helai depan jatuh di dada
      const e = noise(i * 5 + (s > 0 ? 1 : 40)), wv = (k) => Math.sin(k * 2.1 + i * 1.7) * 0.011, x = 0.066 + i * 0.0105, y1 = end + e * 0.09 + i * 0.012, z = (y) => chest(y) - i * 0.006, p = (y, k, dx = 0) => [(x + wv(k) + dx) * s, y, z(y)];
      lock([hood ? [0.055 * s, 1.815, 0.07 - i * 0.008] : [0.008 * s, 1.848, 0.022 - i * 0.012], [(0.068 + i * 0.002) * s, 1.795, 0.05 - i * 0.014], [(0.083 + i * 0.002) * s, 1.71, 0.05 - i * 0.014], [(0.082 + i * 0.004) * s, 1.63, 0.075 - i * 0.012], p(1.56, 1, 0.004), p(mix(1.56, y1, 0.4), 2.2), p(mix(1.56, y1, 0.75), 3.6), p(y1, 5)], 0.0155, 0.0075, i + 3);
    }
    if (hood) continue;
    for (let i = 0; i < 7; i++) { const a = (1.75 + i * 0.22) * s, e = noise(i * 9 + (s > 0 ? 3 : 70)), y1 = end + 0.03 + e * 0.08, x = Math.sin(a) * 0.1, wv = (k) => Math.sin(k * 1.9 + i * 2.3) * 0.012, P = (t, o) => cap3(a, t, o).toArray(), p = (y, k) => [x * (1.02 + (1.6 - y) * 0.3) + wv(k), y, back(y) - 0.004 * (i % 2)];
      lock([[0.006 * s, 1.85, -0.02 - i * 0.008], P(0.7, 0.01), P(1.35, 0.014), P(1.95, 0.02), p(1.6, 1), p(mix(1.6, y1, 0.45), 2.4), p(mix(1.6, y1, 0.78), 3.7), p(y1, 5)], 0.0215, 0.0095, i + 1); }
  }
  if (!hood) b.add('cloth', plain(sheet((u, v) => { const a = (u - 0.5) * TAU, c = Math.cos(a), t = v * (c > 0 ? mix(1.62, 0.92, c ** 0.7) : mix(1.62, 2.35, (-c) ** 0.7)), p = cap3(a, t, 0.007 + 0.0022 * Math.cos(a * 26) * v); if (Math.abs(p.x) < 0.012 && p.z > -0.04) p.y -= 0.004 * (1 - Math.abs(p.x) / 0.012); return p.toArray(); }, 78, 9)), HAIR[0], 'hd', 0.3);
  b.raw = false;
}

// ---------- tangan ----------
// u = ke arah punggung tangan (luar), y dari pergelangan 0.92 ke bawah, z = telunjuk di depan. Gagang busur lewat di u 0, y 0.855, z 0.02.
const FING = [[0.031, 0.0087, 1], [0.0105, 0.0092, 1.06], [-0.01, 0.0088, 1], [-0.029, 0.0076, 0.86]];
const palm = [rod([0, 0.935, 0], [0.004, 0.9, 0.004], 0.0215, 0.022, 0), ell([0.013, 0.872, 0.012], [0.0135, 0.036, 0.037], 0.018), ell([0.002, 0.885, 0.036], [0.012, 0.022, 0.014], 0.014)];
const bones = (P) => P.slice(1).flatMap(([p, r], i) => [rod(P[i][0], p, P[i][1], r, i ? 0.0025 : 0.007), ell(p, [r * 1.08, r * 1.08, r * 1.08], 0.002)]);
/** Menggenggam gagang busur. */
const GRIP = () => [...palm, ...FING.flatMap(([z, r, l]) => { const Z = 0.012 + z; return bones([[[0.015, 0.862, Z], r * 1.02], [[0.02, 0.838, Z], r * 1.08], [[0.004, 0.822 - (l - 1) * 0.01, Z + 0.001], r], [[-0.021, 0.832, Z + 0.001], r * 0.94], [[-0.022, 0.856, Z], r * 0.82]]); }), ...bones([[[-0.002, 0.892, 0.034], 0.011], [[-0.014, 0.874, 0.05], 0.0098], [[-0.024, 0.855, 0.046], 0.0088], [[-0.027, 0.838, 0.036], 0.0074]])];
/** Santai: jari sedikit menekuk, cocok juga untuk mengait tali busur. */
const REST = () => [...palm, ...FING.flatMap(([z, r, l], i) => { const Z = 0.012 + z * 1.04, c = i * 0.0025; return bones([[[0.013, 0.862, Z], r * 1.02], [[0.016, 0.84, Z], r * 1.08], [[0.01 - c, 0.84 - 0.034 * l, Z + 0.001], r * 0.98], [[-0.006 - c, 0.84 - 0.054 * l, Z], r * 0.88], [[-0.02 - c, 0.84 - 0.062 * l, Z - 0.001], r * 0.72]]); }), ...bones([[[0, 0.893, 0.036], 0.011], [[-0.009, 0.868, 0.054], 0.0098], [[-0.015, 0.846, 0.058], 0.0086], [[-0.019, 0.826, 0.056], 0.0068]])];
/** only = 'L': tangan kiri santai saja (Mage; tangan kanannya memegang tongkat). */
export function hands(b, col, only) { b.raw = true; for (const s of only ? [1] : SIDES) b.add('cloth', sculpt(s > 0 && !only ? 'grip' : 'rest', s > 0 && !only ? GRIP : REST, 0.0041, s, (u, y, z) => [0.232 + u, y, z]), col, side(s, 'h'), 0.15); b.raw = false; }

// Kepalan Assassin: gagang melintang di (u -0.006, y 0.85), tepat di tengah telapak. Dua bantalan telapak menekan dari atas, empat jari melingkar dari luar ke bawah lalu
// ujungnya kembali ke telapak, jempol datang dari arah berlawanan di sisi dalam dan mengunci telunjuk serta jari tengah.
const FIST = () => [rod([-0.004, 0.9035, 0], [0.004, 0.888, 0.006], 0.0225, 0.0235, 0), ell([0.015, 0.878, 0.012], [0.0135, 0.031, 0.038], 0.018), ell([-0.007, 0.8845, -0.01], [0.0195, 0.0175, 0.025], 0.012), ell([-0.007, 0.8865, 0.026], [0.0185, 0.0175, 0.02], 0.012), rod([-0.005, 0.8505, -0.004], [-0.005, 0.8505, 0.034], 0.0135, 0.0135, 0.004), // isi genggaman: gagang setipis apa pun tidak menyisakan rongga
 
  ...FING.flatMap(([z, r, l]) => { const Z = 0.012 + z, o = (l - 1) * 0.012; return [ell([0.0195, 0.8685, Z], [r * 1.22, r * 1.3, r * 1.08], 0.006), ...bones([[[0.0195, 0.868, Z], r * 1.04], [[0.0185, 0.8385 - o, Z], r * 1.08], [[0.0035, 0.8245 - o, Z + 0.001], r * 1.02], [[-0.0205, 0.829 - o * 0.6, Z + 0.001], r * 0.98], [[-0.0285, 0.8475, Z], r * 0.92], [[-0.0245, 0.865, Z], r * 0.84]])]; }),
  ...bones([[[0, 0.893, 0.032], 0.0138], [[-0.0195, 0.888, 0.046], 0.0122], [[-0.0385, 0.8705, 0.041], 0.0108], [[-0.0425, 0.8495, 0.027], 0.0096], [[-0.0415, 0.838, 0.016], 0.008]])];
const FK = 1.22;
/** Manset di ujung lengan bawah: menutup sambungan ke kepalan. Pangkal kepalan persis di sendi, jadi tidak menonjol saat pergelangan ditekuk. */
export function cuffs(b, x, z, k, dark, col) {
  for (const s of SIDES) { const F = side(s, 'f'), r = (y, a, c = 1) => [y, a * k * c, a * k, x * s, z];
    b.add('cloth', loft(dense([r(0.904, 0.026), r(0.908, 0.034), r(0.93, 0.0375), r(0.965, 0.044)], 10), 18), dark, F, 0.3);
    b.add('metal', loft(dense([r(0.926, 0.037), r(0.929, 0.0425), r(0.936, 0.0435), r(0.944, 0.042), r(0.975, 0.0475), r(1.005, 0.0535), r(1.012, 0.0555), r(1.02, 0.0545), r(1.024, 0.049)], 26), 24), col, F, 0.3);
    for (const [y, a] of [[0.936, 0.0435], [1.013, 0.0553]]) b.add('metal', new THREE.TorusGeometry(a * k, 0.0032, 6, 28).rotateX(Math.PI / 2).translate(x * s, y, z), col, F, 0); }
}
/** Sepasang kepalan yang menggenggam gagang di x = ±gx, y GRIP_Y. Punggung tangan dipanjangkan dari pergelangan ke gagang supaya proporsinya wajar. */
export const GRIP_Y = 0.838;
export function fistsOn(b, gx, col, only = SIDES, K = FK) {
  const at = (u, y, z) => [gx + (u + 0.006) * K, 0.855 + (y - 0.85) * K + (0.0535 * (FK - K)) * THREE.MathUtils.smoothstep(y, 0.866, 0.9035) - (0.855 - GRIP_Y) * (1 - THREE.MathUtils.smoothstep(y, 0.866, 0.9035)), 0.016 + (z - 0.013) * K];
  for (const s of only) b.add('cloth', sculpt('sword', FIST, 0.0046, s, at), col, side(s, 'h'), 0.15);
}

// ---------- badan dasar ----------
export function figure(b, dark, main) {
  b.raw = true; b.add('cloth', sheet((u, v) => trunk((u - 0.5) * TAU, mix(0.9, 1.565, v), 0), 40, 30, 5, 6), main, TORSO, 0.3);
  for (const s of SIDES) {
    b.add('cloth', loft(dense(mirror(ARM, s, AX), 24), 14), dark, armB(s), 0.25); b.add('cloth', loft(dense(mirror(LEG, s, LX), 24), 14), dark, legB(s), 0.25);
    for (const [y, o, t] of [[1.235, 0.0015, 0.012], [1.19, 0.0015, -0.012]]) b.add('cloth', hoop(armS(s), y, o, 0.004, t), dark, armB(s), 0); // kerut siku dan lutut
    for (const [y, o, t] of [[0.565, 0.001, 0.014], [0.6, 0.001, -0.012]]) b.add('cloth', hoop(legS(s), y, o, 0.0045, t), dark, legB(s), 0);
  }
  b.raw = false;
}

// ---------- busur ----------
// Lengkung satu dahan: [z dari gagang, y]. Punggung busur ke -y (ke arah sasaran saat lengan lurus), tali di +y.
const LIMB = [[0, 0], [0.09, -0.006], [0.18, -0.012], [0.3, 0.008], [0.42, 0.052], [0.53, 0.106], [0.62, 0.148], [0.68, 0.16], [0.73, 0.146], [0.765, 0.112]], BX = 0.232, BY = 0.855, BZ = 0.02;
/** Titik ikat tali: [tinggi dari gagang, jarak z] per set senjata. Set lama memakai busur lama. */
export const nockOf = (set) => (set && set < 6 ? [0.17, [0, 0.62, 0.7, 0.66, 0.68, 0.64][set]] : [0.163, 0.672]);
const BOWS = {
  0: { limb: '#6b4a2e', grip: '#2f2018', tip: '#3d2b1e', bind: '#8d7a60' }, 9: { limb: '#4a3420', grip: '#3b2a1c', tip: '#8f8447', bind: '#9aa04e', leaf: ['#5d6b2b', '#8f8447'] }, 10: { limb: '#aeb6c6', grip: '#1d2746', tip: '#dfe4ee', bind: '#3a5fae', gem: '#5fb4ff', fin: ['#dfe4ee', '#8fa0c4'] },
  11: { limb: '#2a2233', grip: '#17121d', tip: '#8d84a0', bind: '#5a3291', gem: '#b06bff', fin: ['#5a3291', '#2a2233'], spike: 1 }, 12: { limb: '#4a2418', grip: '#7c1a14', tip: '#d09a3a', bind: '#d09a3a', gem: '#ff7a3a', fin: ['#d09a3a', '#a3241b'], wing: 1 },
};
export function longbow(b, set) {
  b.raw = true; const C = BOWS[set], B = 'hL', M = set ? 'metal' : 'cloth', at = (s, i) => [BX, BY + LIMB[i][1], BZ + LIMB[i][0] * s], up = () => V(0, 1, 0);
  for (const s of SIDES) {
    b.add(set === 10 ? 'metal' : 'cloth', ribbon(LIMB.map((_, i) => at(s, i)), (q) => mix(0.016, 0.0075, q), (q) => mix(0.0125, 0.0052, q), up, 40, 10), C.limb, B, 0.1); const P = (z, dy = 0) => { let i = 0; while (i < LIMB.length - 2 && LIMB[i + 1][0] < z) i++; const t = (z - LIMB[i][0]) / (LIMB[i + 1][0] - LIMB[i][0]); return [BX, BY + mix(LIMB[i][1], LIMB[i + 1][1], t) + dy, BZ + z * s]; };
    b.add(M, ribbon([P(0.66), P(0.7), P(0.735), P(0.77, 0.002)], (q) => 0.0115 * (1 - q * 0.6), (q) => 0.0085 * (1 - q * 0.5), up, 12, 8), C.tip, B, 0.1); for (const z of [0.085, 0.1, 0.27, 0.285, 0.3, 0.57]) b.add('cloth', new THREE.TorusGeometry(z < 0.2 ? 0.0172 : z < 0.4 ? 0.0158 : 0.0118, 0.0034, 5, 14).scale(1, 0.82, 1).translate(...P(z)), C.bind, B, 0);
    const put = (g, z, a, m, c, dy = -0.008) => b.add(m, g.rotateX(a * s).translate(...P(z, dy)), c, B, 0.2), blade = (l, w) => leaf(l, w, 0, 0, 0).rotateY(Math.PI / 2); // tumbuh ke +y lalu diputar di bidang busur
    if (C.leaf) for (let i = 0; i < 5; i++) put(leaf(0.075 - i * 0.006, 0.02, 0, 0, 0, 0, i % 2 ? 0.7 : -0.7), 0.13 + i * 0.085, 1.75 - (i % 2) * 0.5, i % 2 ? 'metal' : 'cloth', C.leaf[i % 2]);
    if (C.fin && !C.wing) for (let i = 0; i < 3; i++) put(blade((C.spike ? 0.15 : 0.19) - i * 0.03, C.spike ? 0.022 : 0.026), 0.12 + i * 0.1, (C.spike ? 2.15 : 1.82) - i * 0.12, 'metal', C.fin[i % 2]);
    if (C.wing) for (let i = 0; i < 5; i++) put(blade(0.21 - i * 0.022, 0.024), 0.07 + i * 0.045, 1.95 - i * 0.12, 'metal', C.fin[i % 2], -0.01);
    if (C.gem) b.add('glow', ribbon([P(0.31, -0.012), P(0.4, -0.0105), P(0.5, -0.009), P(0.56, -0.008)], 0.0028, 0.0015, up, 16, 6), C.gem, B);
  }
  b.add('cloth', ribbon([[BX, BY, BZ - 0.075], [BX, BY + 0.002, BZ - 0.03], [BX, BY + 0.002, BZ + 0.03], [BX, BY, BZ + 0.075]], (q) => 0.0165 + 0.004 * Math.cos(q * TAU), 0.0155, up, 14, 12), C.grip, B, 0); for (const z of [-0.07, 0.07]) b.add(M, new THREE.TorusGeometry(0.018, 0.005, 6, 16).translate(BX, BY - 0.002, BZ + z), C.tip, B, 0);
  if (C.gem) { b.add('metal', gem(0.021, 0.024, 0.03).translate(BX, BY - 0.02, BZ), C.tip, B, 0.2); b.add('ice', gem(0.013, 0.028, 0.018).translate(BX, BY - 0.022, BZ), C.gem, B, 0.1); }
  if (b.only !== undefined) { const [h, l] = nockOf(set); b.add('cloth', plain(new THREE.CylinderGeometry(0.0025, 0.0025, l * 2, 5).rotateX(Math.PI / 2).translate(BX, BY + h, BZ)), '#d8cdb4', B, 0); }
  quiver(b, set); b.raw = false;
}
const QUIVER = { 0: ['#4a3423', '#2f2018', '#b9a88a', '#7d6a52'], 9: ['#3f2d1e', '#6f6a35', '#d8d6b0', '#66752f'], 10: ['#1d2746', '#b9bfcc', '#eef1f7', '#5b7fd0'], 11: ['#1d1724', '#6b4a96', '#3a2d4a', '#8a5ac0'], 12: ['#4a1c14', '#d09a3a', '#e4ddcf', '#a3241b'] };
/** Tabung panah menyilang di punggung, bibirnya bertepi dan talinya menyeberang dada. */
function quiver(b, set) {
  const [body, rim, f1, f2] = QUIVER[set], q = (g) => g.rotateX(0.1).rotateZ(0.5).translate(-0.015, 1.35, -0.185 - (set ? 0.012 : 0)), R = [[-0.25, 0.034, 0.034], [-0.235, 0.044, 0.044], [0, 0.052, 0.052], [0.2, 0.06, 0.06], [0.215, 0.063, 0.063]], F = tubeOf(R);
  b.add('cloth', q(loft(dense(R, 14), 20)), body, 'ch', 0.35); for (const y of [0.205, 0.06, -0.2]) b.add(set ? 'metal' : 'cloth', q(wrap(F, y - 0.014, y + 0.014, 0.005, 0, 24, 3)), rim, 'ch', 0.1); for (const a of [2.4, 3.9]) b.add('cloth', q(wire([F(a, -0.2, 0.002), F(a, 0, 0.002), F(a, 0.2, 0.002)], 0.003, 10)), rim, 'ch', 0);
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.012 + 0.026 * noise(i), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.29 + noise(i * 3) * 0.05, l = (g) => q(g.rotateZ((noise(i + 5) - 0.5) * 0.1).translate(x, 0, z)); b.add('cloth', plain(l(new THREE.CylinderGeometry(0.0042, 0.0042, 0.22, 6).translate(0, h - 0.08, 0))), '#8a6a48', 'ch', 0);
    for (let k = 0; k < 3; k++) b.add('cloth', plain(l(slab((p) => { p.moveTo(0.003, 0); p.quadraticCurveTo(0.024, 0.012, 0.022, 0.03); p.lineTo(0.019, 0.078); p.lineTo(0.003, 0.07); }, 0.0012, 0).rotateY(k * 2.09 + i).translate(0, h - 0.05, 0))), k ? f1 : f2, 'ch', 0.15); }
}

// ---------- potongan pakaian ----------
/** Mantel pendek menutup bahu. n = jumlah ujung, len = panjang, tip = dalamnya ujung, open = celah di depan. */
function mantle(b, { col, trim, back, n = 7, len = 1, tip = 0.05, fold = 0.007, seed = 0, tv = 0.1, neck = 1.575, puff = 0, mat = 'cloth', slit = 0 }) {
  const c = curve([[0, 0.06, 0.06, neck], [0.14, 0.082, 0.08, neck - 0.014], [0.32, 0.135, 0.106, 1.543], [0.5, 0.19, 0.13, 1.512], [0.66, 0.232, 0.152, 1.462], [0.82, 0.25, 0.17, 1.405], [1, 0.258, 0.18, 1.35]]);
  const f = (u, v, o = 0) => { const a = (u - 0.5) * TAU, k = u * n, i = Math.floor(k) % n, t = Math.max(0, 1 - Math.abs((k % 1) * 2 - 1)), [, x, z, y] = c(v * len), w = fold * v * (Math.sin(a * 9 + seed) + 0.6 * Math.sin(a * 5 + seed * 2)), cut = slit ? slit * step(slit * 2.2, 0, Math.min(a, TAU - a)) * v : 0; return [Math.sin(a) * (x + w + o + puff), y - tip * v * v * v * t ** 1.2 * (0.6 + noise(i + seed) * 0.8) + cut * 0.4, Math.cos(a) * (z + w + o + puff) + (Math.cos(a) > 0 ? 0.012 * v : 0.04 * Math.cos(a) * Math.min(1, v * 1.7))]; }; // punggung mantel melewati pangkal jubah
  edged(b, f, n * 6, 12, col, trim, SHAWL, { L: 0, R: 0, tv, back, shade: 0.45, mat }); return f;
}
/** Gulungan kain di leher dengan lipatan tidak rata. */
function cowl(b, col, { r = 0.092, t = 0.03, y = 1.555, dip = 0.03, seed = 1 } = {}) {
  b.add('cloth', sheet((u, v) => { const a = (u - 0.5) * TAU, q = v * TAU, w = 1 + 0.16 * Math.sin(q * 3 + a * 2 + seed) + 0.1 * Math.sin(a * 5 + q + seed * 2), R = r + Math.cos(q) * t * w; return [Math.sin(a) * R * 1.12, y + Math.sin(q) * t * 0.85 * w - dip * Math.max(0, Math.cos(a)) + 0.008 * Math.sin(a * 2 + seed), Math.cos(a) * R + 0.004]; }, 44, 12, 8, 2), col, ['hd', 1.63, 0.05, 'ch'], 0.5);
}
/** Tudung: lengkung dari bibir depan sampai tengkuk. */
function cowlHood(b, col, trim, inner, { peak = 0.014, mat = 'cloth' } = {}) {
  const c = curve([[0, 0.092, 1.874, 0.1], [0.12, 0.102, 1.892, 0.075], [0.35, 0.114, 1.902, 0.018], [0.6, 0.112, 1.886, -0.055], [0.8, 0.094, 1.842, -0.112], [0.93, 0.064, 1.78, -0.142], [1, 0.001, 1.72, -0.152]]);
  const f = (u, v, o = 0) => { const [, w, top, z] = c(v), t = u * 2 - 1, m = 1.735 - v * 0.03, yb = 1.565 + 0.01 * v, h = Math.abs(t); let x, y, dz = 0; if (h < 0.5) { const g = t * Math.PI; x = (w + o) * Math.sin(g); y = m + (top + o - m) * Math.max(0, Math.cos(g)) ** 0.82 + peak * (1 - h * 2) ** 2; dz = -0.012 * h * 2; } else { const q = (h - 0.5) * 2; x = Math.sign(t) * (w + o) * (1 - 0.1 * q * q); y = m - q * (m - yb); dz = -0.012 - 0.02 * q * (1 - v) + 0.03 * q * q * v; } const k = 0.0035 * Math.sin(v * 17 + t * 5) * Math.sin(h * 3); return [x * (1 + k * 4), y, z + dz + k - o * v * 1.6]; };
  b.add('cloth', sheet((u, v) => f(u, v), 34, 16, 5, 4), col, ['hd', 1.6, 0.05, 'ch'], 0.4); b.add('cloth', sheet((u, v) => f(u, v, -0.006), 34, 16, 5, 4), inner, ['hd', 1.6, 0.05, 'ch'], 0.3);
  b.add(mat, wire(Array.from({ length: 23 }, (_, i) => f(i / 22, 0, 0.001)), 0.0058, 66), trim, 'hd', 0.2); b.add('cloth', wire(Array.from({ length: 23 }, (_, i) => { const p = f(i / 22, 0.07, 0.0035); return p; }), 0.0022, 66), trim, 'hd', 0.2);
  b.add('cloth', wire(Array.from({ length: 14 }, (_, i) => f(0.5, 0.02 + i * 0.07, 0.002)), 0.003, 40), inner, 'hd', 0); return f;
}
/** Topi kepala tanpa tudung: rambut tetap terlihat. */
function cap(b, col, rim, { mat = 'cloth', low = 0.98, crest = rim } = {}) {
  const f = (u, v, o = 0) => { const a = (u - 0.5) * TAU, c = Math.cos(a), t = Math.max(0.001, v) * (c > 0 ? mix(1.3, low, c) : mix(1.3, 1.5, -c)); return cap3(a, t, 0.017 + o).toArray(); };
  b.add(mat, sheet((u, v) => f(u, v), 48, 14, 5, 3), col, 'hd', 0.35); b.add('metal', wire(Array.from({ length: 28 }, (_, i) => f(i / 28, 1, 0.001)), 0.0052, 84, true), rim, 'hd', 0.1); b.add('metal', ribbon([f(0.5, 1, 0.004), f(0.5, 0.6, 0.006), f(0.5, 0.05, 0.007), f(0, 0.5, 0.006), f(0, 1, 0.003)], 0.0065, 0.004, (p) => V(p.x, p.y - 1.757, p.z), 30, 8), crest, 'hd', 0.1); return f;
}
/** Jubah dari bahu sampai betis. pts = tinggi tiap ujung dari kiri ke kanan; ujungnya runcing, tepinya mengikuti. */
function cloak(b, { col, trim, back, w0 = 0.17, w1 = 0.37, len = 0.86, pts = [0.1, 0.2, 0.1, 0.2, 0.1], z = -0.122, tv = 0.055, t = 0.035, mat = 'cloth', wrapF = 0.13, bind = CAPE, y = 1.53, fold = 0.017, seed = 0 }) {
  const n = pts.length, f = (u, v, o = 0) => { const q = u * 2 - 1, k = u * n, i = Math.min(n - 1, Math.floor(k)), e = Math.max(0, 1 - Math.abs((k - i) * 2 - 1)), W = mix(w0, w1, v ** 0.85), hem = v ** 3 * pts[i] * e ** 0.9; return [q * W, y - v * len - hem - 0.02 * q * q * (1 - v), z - 0.085 * v ** 0.8 + q * q * wrapF * (1 - v * 0.25) + Math.sin(q * 11 + seed) * fold * (0.25 + v) + Math.sin(q * 23 + seed * 3) * 0.004 * v - o]; };
  edged(b, f, n * 6, 18, col, trim, bind, { t, tv, back, mat, shade: 0.5 }); return f;
}
/** Panel rok mengelilingi pinggul dari sudut a0 ke a1. */
function tail(b, a0, a1, len, { col, trim, back, y = 1.02, flare = 0.5, tip = 0.08, slant = 0, o = 0, n = 1, t = 0.09, tv = 0.06, seed = 0, mat = 'cloth', bind = HEM }) {
  const f = (u, v, d = 0) => { const a = mix(a0, a1, u), k = u * n, i = Math.min(n - 1, Math.floor(k)), e = Math.max(0, 1 - Math.abs((k - i) * 2 - 1)), F = 1 + v ** 0.9 * flare, w = Math.sin(u * 9 + seed) * 0.009 * v; return [Math.sin(a) * ((0.158 + o + d) * F + w), y - v * (len + slant * (u - 0.5)) - tip * v ** 3 * e ** 0.9 * (n > 1 ? 0.6 + noise(i + seed) * 0.8 : 1), Math.cos(a) * ((0.122 + o + d) * F + w)]; };
  edged(b, f, 8 + n * 4, 11, col, trim, bind, { t, tv, back, mat, shade: 0.45 }); return f;
}
/** Sabuk kulit dengan gesper. */
function belt(b, y, h, col, buckle, { tilt = 0, o = 0.01, at = 0, big = 1, bind = 'hp' } = {}) {
  b.add('cloth', wrap(trunk, y - h, y + h, o, tilt, 32, 4), col, bind, 0.3); for (const d of [-h * 0.72, h * 0.72]) b.add('cloth', hoop(trunk, y + d, o + 0.001, 0.0018, tilt), buckle, bind, 0);
  if (!big) return; const p = trunk(at, y + tilt * Math.sin(at), o + 0.004), k = h * 1.25 * big, m = (g) => g.rotateY(at * 0.9).translate(...p); b.add('metal', m(new THREE.TorusGeometry(k, k * 0.2, 5, 4).rotateZ(Math.PI / 4).scale(1.15, 1, 1)), buckle, bind, 0.1); b.add('metal', m(box(k * 0.18, k * 1.7, 0.006, 0, 0, 0.004)), buckle, bind, 0);
}
const pouch = (b, a, y, w, h, col, pin, o = 0.03) => { const p = trunk(a, y, o), m = (g) => g.rotateY(a).translate(...p); b.add('cloth', m(loft([[-h, w * 0.7, 0.012], [-h * 0.8, w, 0.02], [h * 0.4, w * 0.95, 0.022], [h, w * 0.8, 0.012]], 12)), col, 'hp', 0.4); b.add('cloth', m(poly([[-w, h], [w, h], [w * 1.02, h * 0.1], [0, -h * 0.35], [-w * 1.02, h * 0.1]], 0.006, 0.004).translate(0, 0, 0.022)), col, 'hp', 0.25); b.add('metal', m(ball(0.006, 0, -h * 0.05, 0.03, 1, 1, 0.6, 7)), pin, 'hp', 0); };
const strap = (b, col, pin) => { const P = Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * TAU; return trunk(a, 1.3 + 0.2 * Math.sin(a + (Math.cos(a) > 0 ? 0.0 : 0)), 0.012); }); b.add('cloth', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => V(...p)), true), 80, 0.011, 6, true), col, TORSO, 0.2); if (pin) { const p = trunk(0.35, 1.3 + 0.2 * Math.sin(0.35), 0.024); b.add('metal', new THREE.TorusGeometry(0.018, 0.0038, 4, 4).rotateY(0.3).translate(...p), pin, TORSO, 0); } };
/** Korset berpanel: dada, sisi, perut, dengan jahitan tegak dan tali di depan. */
function corset(b, { cup, belly, sidec, seam, lace, back = sidec }) {
  const y0 = 1.075, y1 = 1.275, seg = [[-0.42, 0.42, belly], [0.42, 1.25, sidec], [1.25, 2.3, belly], [2.3, TAU - 2.3, back], [TAU - 2.3, TAU - 1.25, belly], [TAU - 1.25, TAU - 0.42, sidec]];
  for (const [a, c, col] of seg) b.add('cloth', wrap(trunk, y0, y1, 0.0085, 0, 10, 10, 0.003, a, c), col, TORSO, 0.35);
  for (const [a] of seg) b.add('cloth', wire([1.08, 1.13, 1.18, 1.23, 1.275].map((y) => trunk(a, y, 0.009)), 0.0032, 16), seam, TORSO, 0);
  b.add('cloth', sheet((u, v) => { const a = mix(-1.5, 1.5, u), top = 1.465 - 0.05 * Math.exp(-((a / 0.3) ** 2)), bot = 1.262 - 0.03 * Math.exp(-((a / 0.35) ** 2)); return trunk(a, mix(bot, top, v), v === 0 || v === 1 ? 0.002 : 0.01); }, 40, 14, 4, 3), cup, TORSO, 0.35);
  b.add('cloth', sheet((u, v) => trunk(mix(1.5, TAU - 1.5, u), mix(1.262, 1.47, v), v === 0 || v === 1 ? 0.002 : 0.008), 30, 12, 4, 3), back, TORSO, 0.35);
  const rim = (k) => wire(Array.from({ length: 21 }, (_, i) => { const a = mix(-1.5, 1.5, i / 20); return trunk(a, k ? 1.465 - 0.05 * Math.exp(-((a / 0.3) ** 2)) : 1.262 - 0.03 * Math.exp(-((a / 0.35) ** 2)), 0.008); }), 0.0042, 60); b.add('cloth', rim(1), seam, TORSO, 0); b.add('cloth', rim(0), seam, TORSO, 0);
  for (const s of SIDES) b.add('cloth', wire([[0.72, 1.262], [0.62, 1.31], [0.56, 1.36], [0.6, 1.41], [0.7, 1.462]].map(([a, y]) => trunk(a * s, y, 0.0105)), 0.0028, 18), seam, TORSO, 0);
  if (lace) for (let i = 0; i < 6; i++) for (const s of SIDES) { const y = 1.09 + i * 0.03; b.add('cloth', wire([trunk(-0.16 * s, y, 0.0115), trunk(0, y + 0.014, 0.0135), trunk(0.16 * s, y + 0.028, 0.0115)], 0.0024, 8), lace, TORSO, 0); }
}
/** Pelindung lengan kulit bersusun. spike = lempeng runcing di sisi luar. */
function bracer(b, s, { base, ring, plate, trim, n = 4, spike = 0, mat = 'cloth' }) {
  const F = armS(s), B = side(s, 'f'), y = (i) => 0.965 + i * (0.205 / n);
  b.add('cloth', wrap(F, 0.945, 1.185, 0.007, 0, 18, 6), base, B, 0.35); for (let i = 0; i < n; i++) { b.add(mat, wrap(F, y(i), y(i) + 0.17 / n, 0.013, i % 2 ? 0.005 : -0.005, 24, 4, 0.005), ring, B, 0.35); b.add(trim ? 'metal' : 'cloth', hoop(F, y(i) + 0.085 / n, 0.0135, 0.0028, i % 2 ? 0.005 : -0.005), trim ?? base, B, 0); }
  if (plate) { const f = (u, v, o = 0) => { const q = u * 2 - 1, yy = mix(0.955, 1.2, v), w = 1.05 * (1 - 0.75 * step(0.72, 1, v)) * (1 - 0.35 * step(0.25, 0, v)); return F(s * (Math.PI / 2 + q * w), yy + spike * step(0.72, 1, v) * 0.4, 0.019 + 0.008 * (1 - q * q) + o); }; b.add('metal', sheet((u, v) => f(u, v), 12, 14, 2, 3), plate, B, 0.3); for (const u of [0, 1]) b.add('metal', wire(Array.from({ length: 12 }, (_, i) => f(u, i / 11)), 0.0032, 24), trim, B, 0);
    if (spike) b.add('metal', leaf(spike * 1.5, 0.03, 0, 0, 0, 0, Math.PI / 2, -0.28 * s).translate(...F((s * Math.PI) / 2, 1.165, 0.026)), trim, B, 0.2); }
}
/** Sepatu bertumit dan betis berzirah. knee: [warna, tepi, tinggi runcing]. */
function boot(b, s, { leather, sole, ring, buckle, plate, trim, knee, toe, n = 4 }) {
  const N = side(s, 'n'), K = side(s, 'k'), x = 0.114 * s, F = legS(s), m = (g) => g.translate(x, 0, 0);
  b.add('cloth', m(loft(dense([[-0.078, 0.02, 0.03, 0, -0.004], [-0.066, 0.035, 0.044, 0, -0.004], [-0.02, 0.037, 0.05, 0, -0.008], [0.04, 0.038, 0.04], [0.1, 0.043, 0.029, 0, 0.012], [0.15, 0.04, 0.023, 0, 0.018], [0.185, 0.026, 0.016, 0, 0.022], [0.2, 0.008, 0.007, 0, 0.024]], 24), 16).rotateX(Math.PI / 2).translate(0, 0.056, 0)), leather, N, 0.35);
  b.add('cloth', m(slab((q) => { q.moveTo(-0.034, -0.07); q.quadraticCurveTo(0, -0.092, 0.034, -0.07); q.lineTo(0.034, 0); q.quadraticCurveTo(0.05, 0.11, 0.032, 0.172); q.quadraticCurveTo(0, 0.216, -0.032, 0.172); q.quadraticCurveTo(-0.05, 0.11, -0.034, 0); }, 0.011, 0.003).rotateX(Math.PI / 2).translate(0, 0.011, 0)), sole, N, 0); b.add('cloth', m(box(0.066, 0.026, 0.055, 0, 0.018, -0.046)), sole, N, 0);
  b.add('cloth', wrap(F, 0.075, 0.45, 0.009, 0, 20, 12), leather, K, 0.35); b.add('cloth', wrap(F, 0.425, 0.468, 0.016, 0, 26, 4), ring, K, 0.2);
  for (let i = 0; i < n; i++) { const y = 0.125 + (i * 0.29) / n; b.add('cloth', wrap(F, y, y + 0.024, 0.0145, i % 2 ? 0.006 : -0.006, 26, 3), ring, K, 0.2); b.add('metal', box(0.016, 0.02, 0.006, ...F(s * 0.9, y + 0.012, 0.0165), 0, s * 0.9), buckle, K, 0); }
  if (plate) { const f = (u, v) => { const q = u * 2 - 1; return F(q * mix(0.75, 1.15, v), mix(0.12, 0.43, v) - 0.03 * q * q, 0.02 + 0.007 * (1 - q * q)); }; b.add('metal', sheet(f, 12, 14, 2, 4), plate, K, 0.35); b.add('metal', wire([...Array.from({ length: 10 }, (_, i) => f(0, 1 - i / 9)), ...Array.from({ length: 6 }, (_, i) => f((i + 1) / 6, 0)), ...Array.from({ length: 9 }, (_, i) => f(1, (i + 1) / 9))], 0.0035, 70), trim, K, 0); b.add('metal', wire(Array.from({ length: 9 }, (_, i) => f(0.5, i / 8)), 0.0035, 20), trim, K, 0); }
  if (knee) { const [c, t, h] = knee, p = F(0, 0.5, 0.02), g = (k, d) => poly([[0, h * k], [0.034 * k, 0.035 * k], [0.043 * k, -0.005], [0.022 * k, -0.05 * k], [0, -0.075 * k], [-0.022 * k, -0.05 * k], [-0.043 * k, -0.005], [-0.034 * k, 0.035 * k]], d, 0.004); b.add('metal', ball(0.05, x, 0.51, 0.02, 0.98, 1.05, 0.98, 14), c, K, 0.3); b.add('metal', g(1, 0.012).rotateX(-0.08).translate(p[0], p[1] + 0.01, p[2] + 0.002), t, K, 0.2); b.add('metal', g(0.74, 0.014).rotateX(-0.08).translate(p[0], p[1] + 0.01, p[2] + 0.006), c, K, 0.3); for (const q of SIDES) b.add('metal', leaf(h * 0.7, 0.02, 0, 0, 0, -0.1, 0, -0.85 * q).translate(p[0] + 0.03 * q, p[1] + 0.012, p[2] - 0.008), t, K, 0.2); }
  if (toe) b.add('metal', m(ball(0.036, 0, 0.034, 0.142, 1.12, 0.78, 1.5, 12)), toe, N, 0.3);
}
/** Lempeng bahu bersusun. */
function spaulder(b, s, cols, trim, { k = 1, mat = 'metal', tm = 'metal', tip = 0 } = {}) {
  const A = side(s, 'a'); cols.forEach((c, i) => { const y0 = 1.375 + i * 0.038, y1 = y0 + 0.085 + (i === cols.length - 1 ? 0.045 : 0), f = (u, v, o = 0) => { const a = mix(-0.62, Math.PI + 0.62, u), q = Math.sin(((a + 0.62) / (Math.PI + 1.24)) * Math.PI), y = mix(y0, y1, v) - tip * (1 - v) * q ** 6, w = i === cols.length - 1 ? Math.max(0, Math.cos((v * Math.PI) / 2)) ** 0.7 : 1 - v * 0.22, r = (0.072 + i * 0.003) * k * Math.max(0.02, w) + o; return [(AX(y) - (1 - w) * 0.022 + Math.sin(a) * r * 0.98) * s, y, Math.cos(a) * r * 1.1]; }; b.add(mat, sheet((u, v) => f(u, v), 24, 8, 3, 1), c, A, 0.4); b.add(tm, wire(Array.from({ length: 18 }, (_, j) => f(j / 17, 0, 0.001)), 0.0042, 40), trim, A, 0.1); });
}

// ---------- hiasan ----------
/** Ranting berdaun di atas kain. */
const sprig = (b, f, u, v, r, k, col, bind = CAPE) => { const m = (g, x, y, a) => b.add('metal', stick(f, u, v, g.rotateZ(a).translate(x, y, 0), 0.007, k, r), col, bind, 0); m(box(0.05, 1, 0.05, 0, 0, 0).scale(0.1, 0.12, 0.06), 0, 0.02, 0); for (const [x, y, a, l] of [[0, 0.07, 0, 0.055], [0.004, 0.035, -0.8, 0.045], [-0.004, 0.035, 0.8, 0.045], [0.004, 0.0, -1, 0.036], [-0.004, 0.0, 1, 0.036]]) m(leaf(l, 0.012, 0, 0, 0), x, y, a); };
/** Bintang arah angin berujung panjang. */
const compass = (b, f, u, v, k, col, mid, bind = CAPE) => { const m = (g, a) => b.add('metal', stick(f, u, v, g.rotateZ(a), 0.008, k), col, bind, 0); for (let i = 0; i < 8; i++) m(poly([[0, i % 2 ? 0.045 : i === 4 ? 0.11 : 0.08], [0.011, 0.012], [-0.011, 0.012]], 0.004, 0.002), (i / 8) * TAU); b.add('ice', stick(f, u, v, gem(0.012, 0.012, 0.008), 0.012, k), mid, bind, 0); };
/** Sepasang sayap dengan badan burung di tengah. */
const falcon = (b, f, u, v, k, col, bind = CAPE) => { const m = (g) => b.add('metal', stick(f, u, v, g, 0.009, k), col, bind, 0); m(leaf(0.13, 0.016, 0, -0.06, 0)); m(leaf(0.075, 0.02, 0, -0.02, 0, 0, 0, Math.PI)); m(ball(0.011, 0, 0.055, 0, 1, 1.2, 0.5, 8)); for (const s of SIDES) for (let i = 0; i < 6; i++) m(leaf(0.125 - i * 0.013, 0.013, 0, 0, 0, 0, 0, -(0.55 + i * 0.27) * s).translate(0.012 * s, 0.022 - i * 0.012, 0)); };
const wingPin = (b, x, y, z, s, k, col, bind, ry = 0) => { for (let i = 0; i < 4; i++) b.add('metal', leaf((0.085 - i * 0.012) * k, 0.012 * k, 0, 0, 0, -0.25, 0, -(0.35 + i * 0.32) * s).rotateY(ry).translate(x, y - i * 0.006, z), col, bind, 0.15); };

// ---------- 0: Basic ----------
const HIDE = '#3c332b', TAN = '#5b4a39', WOOL = '#7a6a50', CORD = '#8d7a60', IRON = '#7d7a76';
const classic = [
  (b) => { face(b); tresses(b); b.raw = true; const f = cap(b, WOOL, TAN, { crest: TAN }); for (const u of [0.25, 0.75]) b.add('cloth', wire([f(u, 0.05, 0.002), f(u, 0.5, 0.002), f(u, 1, 0.002)], 0.0022, 14), TAN, 'hd', 0); cowl(b, TAN, { r: 0.078, t: 0.022, dip: 0.014 }); b.raw = false; },
  (b) => { b.raw = true; corset(b, { cup: '#4d4237', belly: '#483d33', sidec: '#3d342c', seam: '#2a221c', lace: CORD }); for (let i = 0; i < 4; i++) b.add('cloth', hoop(trunk, 1.105 + i * 0.045, 0.01, 0.0036, i % 2 ? 0.01 : -0.01), '#2a221c', TORSO, 0);
    strap(b, TAN, IRON); belt(b, 1.03, 0.022, TAN, IRON); pouch(b, 1.15, 0.985, 0.028, 0.034, TAN, IRON);
    tail(b, -0.72, 0.72, 0.36, { col: '#6b5c46', tip: 0.05, o: 0.004, flare: 0.45, trim: '#4d4132', t: 0.035, tv: 0.03 }); tail(b, Math.PI - 0.85, Math.PI + 0.85, 0.38, { col: '#5d4f3d', tip: 0.05, o: 0.004, trim: '#4d4132', t: 0.035, tv: 0.03 }); for (const s of SIDES) tail(b, 0.6 * s, 2.5 * s, 0.32, { col: '#54483a', tip: 0.03, flare: 0.4 });
    cloak(b, { col: '#54412f', back: '#3a2c21', pts: [0.09, 0.14, 0.08, 0.15, 0.09], len: 0.78, w1: 0.33 }); for (const s of SIDES) spaulder(b, s, ['#453b32', '#4d4237'], '#2f2620', { mat: 'cloth', tm: 'cloth' }); b.raw = false; },
  (b) => { hands(b, '#2e2621'); b.raw = true; for (const s of SIDES) bracer(b, s, { base: HIDE, ring: '#4d4035', n: 4 }); b.raw = false; },
  (b) => { b.raw = true; for (const s of SIDES) boot(b, s, { leather: HIDE, sole: '#1d1713', ring: '#4d4035', buckle: IRON }); b.raw = false; },
  (b) => longbow(b, 0),
];

// ---------- 9: Ranger's Green ----------
const MOSS = '#4c5a24', FERN = '#64742e', BARK = '#33271d', SADDLE = '#5f4028', OLIVE = '#a59a55';
const ranger = [
  (b) => { face(b); tresses(b, { hood: true, thick: 0.045 }); b.raw = true; const f = cowlHood(b, MOSS, OLIVE, '#2c3416'); for (const s of SIDES) for (let i = 0; i < 3; i++) b.add('cloth', stick(f, 0.5 + (0.13 + i * 0.05) * s, 0.2 + i * 0.13, leaf(0.05, 0.014, 0, 0, 0), 0.004, 1, 1.2 * s), OLIVE, 'hd', 0); cowl(b, FERN, { r: 0.1, t: 0.032, dip: 0.035 }); b.raw = false; },
  (b) => { b.raw = true; corset(b, { cup: '#3f3024', belly: '#46362a', sidec: BARK, seam: '#6b4c30', lace: '#a08a5a' });
    belt(b, 1.045, 0.024, SADDLE, '#a08a5a', { big: 1.1 }); belt(b, 0.985, 0.014, SADDLE, '#a08a5a', { tilt: 0.05, o: 0.026, at: -0.6 }); pouch(b, -1.05, 0.965, 0.03, 0.036, SADDLE, '#a08a5a', 0.045); pouch(b, -1.65, 0.975, 0.026, 0.032, SADDLE, '#a08a5a', 0.045); pouch(b, 1.35, 0.965, 0.03, 0.036, SADDLE, '#a08a5a', 0.045);
    for (const s of SIDES) { tail(b, 0.85 * s, 2.35 * s, 0.33, { col: '#46362a', trim: SADDLE, tip: 0.08, n: 2, flare: 0.45, t: 0.05, tv: 0.05 }); tail(b, 0.4 * s, 1.15 * s, 0.24, { col: BARK, trim: SADDLE, tip: 0.07, o: 0.012, flare: 0.5 }); }
    const F = tail(b, -0.16, 0.62, 0.5, { col: MOSS, trim: OLIVE, tip: 0.1, o: 0.008, slant: 0.1, flare: 0.42 }); sprig(b, F, 0.5, 0.78, Math.PI, 0.7, OLIVE, HEM); tail(b, -0.66, -0.02, 0.36, { col: FERN, trim: OLIVE, tip: 0.09, o: 0.004, slant: -0.08, flare: 0.4 });
    const C = cloak(b, { col: MOSS, back: '#39441b', trim: OLIVE, pts: [0.18, 0.24, 0.1, 0.24, 0.18], len: 0.86, w1: 0.41, tv: 0.028, t: 0.018 }); for (const [u, v, r, k] of [[0.16, 0.84, 0.3, 1.1], [0.3, 0.9, -0.2, 1.2], [0.7, 0.9, 0.2, 1.2], [0.84, 0.84, -0.3, 1.1], [0.22, 0.68, 0.5, 0.8], [0.78, 0.68, -0.5, 0.8]]) sprig(b, C, u, v, Math.PI + r, k, OLIVE);
    const D = cloak(b, { col: FERN, trim: OLIVE, w0: 0.15, w1: 0.1, len: 0.36, pts: [0.17], z: -0.146, wrapF: 0.05, fold: 0.004, tv: 0.09, t: 0.07 }); sprig(b, D, 0.5, 0.86, Math.PI, 1.05, OLIVE); for (const q of SIDES) for (let i = 0; i < 3; i++) b.add('metal', stick(D, 0.5, 0.42, leaf(0.085 - i * 0.014, 0.02, 0, 0, 0, 0, 0, -(0.5 + i * 0.5) * q), 0.012), OLIVE, CAPE, 0.1);
    mantle(b, { col: '#56652a', trim: OLIVE, n: 9, tip: 0.075, tv: 0.07, seed: 2 }); mantle(b, { col: FERN, n: 7, len: 0.72, tip: 0.05, seed: 2, puff: 0.011 }); strap(b, SADDLE, '#a08a5a'); b.add('metal', leaf(0.06, 0.03, 0, 1.475, 0.165, -0.3), OLIVE, 'ch', 0.2); for (const s of SIDES) b.add('metal', leaf(0.06, 0.018, 0, 1.485, 0.163, -0.3, 0, -1.1 * s), OLIVE, 'ch', 0.2); b.raw = false; },
  (b) => { hands(b, '#2b221b'); b.raw = true; for (const s of SIDES) { bracer(b, s, { base: '#3f3024', ring: SADDLE, plate: '#4a3625', trim: '#a08a5a', n: 4 }); b.add('metal', leaf(0.09, 0.024, 0, 0, 0, 0, Math.PI / 2, 0).translate(...armS(s)((s * Math.PI) / 2, 1.03, 0.03)), OLIVE, side(s, 'f'), 0.2); } b.raw = false; },
  (b) => { b.raw = true; for (const s of SIDES) { boot(b, s, { leather: '#3f3024', sole: '#1d1713', ring: SADDLE, buckle: '#a08a5a', plate: '#4a3625', trim: '#8a7446', n: 4 }); b.add('metal', leaf(0.1, 0.03, 0, 0, 0, -0.1).translate(...legS(s)(0, 0.44, 0.024)), OLIVE, side(s, 'k'), 0.2); } b.raw = false; },
  (b) => longbow(b, 9),
];

// ---------- 10: Silverwind Archer ----------
const IVORY = '#d2d5dd', NAVY = '#1c2748', AZURE = '#3558a6', SILVER = '#c0c7d6', ICE = '#5fb8ff';
const silver = [
  (b) => { face(b); tresses(b, { thick: 0.045, end: 1.4 }); b.raw = true; const f = cap(b, IVORY, SILVER, { mat: 'metal' }); jewel(b, ...cap3(0, 0.95, 0.024).toArray(), 0.008, 0.014, ICE, SILVER, 'hd'); for (const s of SIDES) wingPin(b, 0.088 * s, 1.782, 0.012, s, 0.95, SILVER, 'hd', 0.9 * s); void f; b.raw = false; },
  (b) => { b.raw = true; corset(b, { cup: '#24325c', belly: NAVY, sidec: '#24325c', seam: SILVER, back: NAVY }); for (const s of SIDES) b.add('metal', wrap(trunk, 1.1, 1.24, 0.014, 0, 8, 8, 0.008, s > 0 ? 0.5 : -1.15, s > 0 ? 1.15 : -0.5), '#8b97b4', TORSO, 0.3); jewel(b, ...trunk(0, 1.33, 0.018), 0.012, 0.02, ICE, SILVER, TORSO);
    belt(b, 1.04, 0.022, '#6b5f5a', SILVER, { big: 0 }); belt(b, 0.99, 0.012, '#6b5f5a', SILVER, { tilt: 0.03, o: 0.024, big: 0 }); jewel(b, ...trunk(0, 1.035, 0.022), 0.02, 0.022, ICE, SILVER, 'hp'); for (const s of SIDES) { jewel(b, ...trunk(0.75 * s, 1.03, 0.02), 0.011, 0.014, ICE, SILVER, 'hp', 0.75 * s); wingPin(b, 0.028 * s, 1.03, 0.142, s, 0.7, SILVER, 'hp'); }
    for (const s of SIDES) { tail(b, 0.95 * s, 2.5 * s, 0.36, { col: NAVY, trim: SILVER, tip: 0.12, n: 2, t: 0.04, tv: 0.04 }); const Q = tail(b, 0.34 * s, 1.35 * s, 0.4, { col: IVORY, back: AZURE, trim: AZURE, tip: 0.12, o: 0.012, slant: 0.24, flare: 0.62, t: 0.05, tv: 0.035 }); void Q; }
    const F = tail(b, -0.36, 0.36, 0.42, { col: AZURE, trim: SILVER, tip: 0.13, o: 0.006, flare: 0.4 }); compass(b, F, 0.5, 0.72, 0.6, SILVER, ICE, HEM);
    const C = cloak(b, { col: NAVY, back: AZURE, trim: IVORY, pts: [0.26, 0.16, 0.05, 0.16, 0.26], len: 0.84, w1: 0.42, tv: 0.085, t: 0.05 }); for (const [u, r] of [[0.14, 0.15], [0.3, 0], [0.7, 0], [0.86, -0.15]]) for (const [x, l] of [[0, 0.13], [0.035, 0.085], [-0.035, 0.085]]) b.add('metal', stick(C, u, 0.84, poly([[x, l], [x + 0.006, 0], [x - 0.006, 0]], 0.004, 0.002), 0.008, 1, r), SILVER, CAPE, 0);
    const D = cloak(b, { col: IVORY, trim: SILVER, w0: 0.15, w1: 0.115, len: 0.5, pts: [0.17], z: -0.146, wrapF: 0.05, fold: 0.005, tv: 0.06, t: 0.06 }); compass(b, D, 0.5, 0.88, 1.05, SILVER, ICE);
    mantle(b, { col: IVORY, back: AZURE, trim: SILVER, n: 5, tip: 0.07, tv: 0.05, seed: 1, fold: 0.01 }); cowl(b, '#dcdfe6', { r: 0.108, t: 0.034, y: 1.545, dip: 0.035, seed: 3 }); jewel(b, 0, 1.485, 0.178, 0.013, 0.018, ICE, SILVER, 'ch'); jewel(b, 0.105, 1.5, 0.148, 0.011, 0.015, ICE, SILVER, 'ch', 0.5); b.raw = false; },
  (b) => { hands(b, '#1a1f33'); b.raw = true; for (const s of SIDES) { bracer(b, s, { base: NAVY, ring: '#2b3a68', plate: SILVER, trim: '#eef1f7', n: 3, spike: 0.075, mat: 'metal' }); jewel(b, ...armS(s)((s * Math.PI) / 2, 1.1, 0.032), 0.009, 0.015, ICE, SILVER, side(s, 'f'), (s * Math.PI) / 2); } b.raw = false; },
  (b) => { b.raw = true; for (const s of SIDES) boot(b, s, { leather: '#20294a', sole: '#12162a', ring: '#5a6488', buckle: SILVER, plate: SILVER, trim: '#eef1f7', knee: [SILVER, '#eef1f7', 0.095], toe: SILVER, n: 3 }); b.raw = false; },
  (b) => longbow(b, 10),
];

// ---------- 11: Shadow Huntress ----------
const NIGHT = '#241d2d', VIOLET = '#54308a', LILAC = '#8b60c4', STEEL = '#7f7692', HEX = '#b06bff';
const shadow = [
  (b) => { face(b); tresses(b, { hood: true, thick: 0.045 }); b.raw = true; const f = cowlHood(b, NIGHT, STEEL, '#120e18', { peak: 0.022, mat: 'metal' }); const P = f(0.5, 0.0, 0.004); for (const [x, l, a] of [[0, 0.07, 0], [0.012, 0.05, -0.55], [-0.012, 0.05, 0.55], [0.022, 0.036, -1.05], [-0.022, 0.036, 1.05]]) b.add('metal', leaf(l, 0.014, x, P[1] - 0.006, P[2] + 0.004, -0.35, 0, a), STEEL, 'hd', 0.1); b.add('metal', leaf(0.045, 0.016, 0, P[1] - 0.002, P[2] + 0.006, 2.95), STEEL, 'hd', 0.1); b.add('ice', gem(0.0075, 0.013, 0.008).translate(0, P[1] + 0.004, P[2] + 0.012), HEX, 'hd', 0); cowl(b, '#2b2336', { r: 0.1, t: 0.032, dip: 0.035, seed: 4 }); b.raw = false; },
  (b) => { b.raw = true; corset(b, { cup: '#33264a', belly: VIOLET, sidec: '#2a2236', seam: STEEL, lace: LILAC }); for (const s of SIDES) for (let i = 0; i < 3; i++) b.add('metal', poly([[0, 0.034], [0.017, 0], [0, -0.034], [-0.017, 0]], 0.006, 0.003).rotateY(0.62 * s).translate(...trunk(0.62 * s, 1.11 + i * 0.055, 0.014)), i % 2 ? '#3a2d4a' : VIOLET, TORSO, 0.2);
    belt(b, 1.045, 0.02, '#1b1522', STEEL, { big: 0 }); belt(b, 0.99, 0.013, '#1b1522', STEEL, { tilt: 0.045, o: 0.024, big: 0 }); jewel(b, ...trunk(0, 1.04, 0.022), 0.019, 0.023, HEX, STEEL, 'hp'); pouch(b, -1.2, 0.975, 0.027, 0.034, '#2a2236', STEEL, 0.042);
    for (const s of SIDES) { tail(b, 0.9 * s, 2.6 * s, 0.4, { col: NIGHT, trim: VIOLET, tip: 0.17, n: 3, t: 0.03, tv: 0.05, seed: 3 }); tail(b, 0.3 * s, 1.3 * s, 0.36, { col: '#33264a', back: VIOLET, trim: LILAC, tip: 0.13, o: 0.012, slant: 0.26, flare: 0.6, t: 0.04, tv: 0.04 }); }
    tail(b, -0.05, 0.42, 0.44, { col: VIOLET, trim: LILAC, tip: 0.15, o: 0.008, flare: 0.4, t: 0.08 }); tail(b, -0.4, 0.02, 0.34, { col: '#33264a', trim: LILAC, tip: 0.12, o: 0.004, flare: 0.4, t: 0.08 });
    const C = cloak(b, { col: '#2b2235', back: '#3f2866', trim: VIOLET, pts: [0.3, 0.2, 0.26, 0.12, 0.26, 0.2, 0.3], len: 0.8, w1: 0.42, tv: 0.06, t: 0.02, fold: 0.02 }); for (const u of [0.07, 0.214, 0.357, 0.643, 0.786, 0.93]) b.add('metal', wire([0.42, 0.6, 0.78, 0.95].map((v) => C(u, v, 0.006)), 0.0026, 20), '#4f3b70', CAPE, 0);
    const D = cloak(b, { col: '#33283f', trim: STEEL, w0: 0.15, w1: 0.17, len: 0.4, pts: [0.2], z: -0.148, wrapF: 0.05, fold: 0.008, tv: 0.035, t: 0.025 }); for (const [a, l] of [[Math.PI, 0.14], [2.5, 0.09], [-2.5, 0.09], [0, 0.08], [0.9, 0.06], [-0.9, 0.06]]) b.add('metal', stick(D, 0.5, 0.86, poly([[0, l], [0.016, 0.008], [-0.016, 0.008]], 0.006, 0.003).rotateZ(a), 0.01), STEEL, CAPE, 0); b.add('ice', stick(D, 0.5, 0.86, gem(0.013, 0.02, 0.01), 0.016), HEX, CAPE, 0);
    mantle(b, { col: '#2f253b', back: '#3f2866', trim: STEEL, n: 9, tip: 0.1, tv: 0.035, seed: 7, fold: 0.01 }); mantle(b, { col: '#281f32', n: 7, len: 0.74, tip: 0.07, seed: 7, puff: 0.011, fold: 0.01 }); jewel(b, 0, 1.475, 0.176, 0.011, 0.018, HEX, STEEL, 'ch'); b.raw = false; },
  (b) => { hands(b, '#17121d'); b.raw = true; for (const s of SIDES) bracer(b, s, { base: '#1f1928', ring: '#33283f', plate: '#3a2d4a', trim: STEEL, n: 4, spike: 0.07 }); b.raw = false; },
  (b) => { b.raw = true; for (const s of SIDES) boot(b, s, { leather: '#231c2c', sole: '#0f0c13', ring: '#3a2d4a', buckle: STEEL, plate: '#3a2d4a', trim: STEEL, knee: ['#3a2d4a', STEEL, 0.115], toe: '#3a2d4a', n: 4 }); b.raw = false; },
  (b) => longbow(b, 11),
];

// ---------- 12: Crimson Falcon ----------
const BLOOD = '#8c1c16', ROSE = '#a3281e', GOLD = '#d39d3e', CREAM = '#e2dac9', COAL = '#2b1d19';
const crimson = [
  (b) => { face(b); tresses(b, { thick: 0.045, end: 1.4 }); b.raw = true; cap(b, '#cbb78c', GOLD, { mat: 'metal' }); b.add('metal', leaf(0.055, 0.02, 0, 0, 0, -0.5).translate(...cap3(0, 0.95, 0.02).toArray()), GOLD, 'hd', 0.1); b.add('ice', gem(0.007, 0.01, 0.007).translate(...cap3(0, 0.93, 0.028).toArray()), '#ff5a2a', 'hd', 0); for (const s of SIDES) wingPin(b, 0.087 * s, 1.782, -0.002, s, 1.15, GOLD, 'hd', 0.95 * s); b.raw = false; },
  (b) => { b.raw = true; corset(b, { cup: '#3a2620', belly: '#442b23', sidec: COAL, seam: GOLD, back: COAL }); for (let i = 0; i < 5; i++) b.add('metal', ball(0.0065, ...trunk(0, 1.1 + i * 0.036, 0.013), 1, 1, 0.6, 7), GOLD, TORSO, 0); strap(b, '#5c3322', GOLD);
    belt(b, 1.04, 0.024, '#5c3322', GOLD, { big: 0 }); belt(b, 0.985, 0.013, '#5c3322', GOLD, { tilt: -0.045, o: 0.024, big: 0 }); b.add('metal', new THREE.CylinderGeometry(0.029, 0.033, 0.014, 20).rotateX(Math.PI / 2).translate(...trunk(0, 1.036, 0.02)), GOLD, 'hp', 0.2); b.add('ice', gem(0.014, 0.014, 0.012).translate(...trunk(0, 1.036, 0.03)), '#ff5a2a', 'hp', 0); pouch(b, 1.25, 0.97, 0.028, 0.034, '#5c3322', GOLD, 0.042); pouch(b, -1.25, 0.97, 0.028, 0.034, '#5c3322', GOLD, 0.042);
    for (const s of SIDES) { tail(b, 0.95 * s, 2.55 * s, 0.36, { col: '#5e1511', trim: GOLD, tip: 0.13, n: 2, t: 0.04, tv: 0.035 }); tail(b, 0.32 * s, 1.35 * s, 0.38, { col: BLOOD, back: '#5e1511', trim: GOLD, tip: 0.12, o: 0.012, slant: 0.24, flare: 0.6, t: 0.045, tv: 0.035 }); }
    tail(b, -0.06, 0.44, 0.46, { col: CREAM, trim: GOLD, tip: 0.13, o: 0.008, slant: 0.1, flare: 0.4, t: 0.06 }); tail(b, -0.42, 0.0, 0.34, { col: ROSE, trim: GOLD, tip: 0.1, o: 0.004, flare: 0.4, t: 0.07 });
    const C = cloak(b, { col: BLOOD, back: '#5e1511', trim: GOLD, pts: [0.24, 0.16, 0.08, 0.16, 0.24], len: 0.84, w1: 0.4, tv: 0.035, t: 0.022 }); for (const u of [0.12, 0.3, 0.7, 0.88]) sprig(b, C, u, 0.87, Math.PI, 1, GOLD);
    const D = cloak(b, { col: ROSE, trim: GOLD, w0: 0.155, w1: 0.16, len: 0.6, pts: [0.16], z: -0.146, wrapF: 0.05, fold: 0.006, tv: 0.035, t: 0.03 }); falcon(b, D, 0.5, 0.36, 1.15, GOLD); sprig(b, D, 0.5, 0.92, Math.PI, 1.1, GOLD);
    for (const s of SIDES) { spaulder(b, s, [BLOOD, ROSE, BLOOD], GOLD, { k: 1.12, tip: 0.03 }); wingPin(b, 0.255 * s, 1.47, 0.02, s, 0.8, GOLD, side(s, 'a'), 0.6 * s); }
    mantle(b, { col: ROSE, back: '#5e1511', trim: GOLD, n: 7, len: 0.74, tip: 0.055, tv: 0.05, seed: 4, fold: 0.01, puff: 0.004 }); cowl(b, BLOOD, { r: 0.106, t: 0.033, y: 1.545, dip: 0.035, seed: 2 }); jewel(b, 0, 1.485, 0.17, 0.011, 0.015, '#ff5a2a', GOLD, 'ch'); b.raw = false; },
  (b) => { hands(b, '#241813'); b.raw = true; for (const s of SIDES) { bracer(b, s, { base: COAL, ring: '#4a2a20', plate: '#6e1813', trim: GOLD, n: 4, spike: 0.06 }); wingPin(b, ...armS(s)((s * Math.PI) / 2, 1.1, 0.034), s, 0.7, GOLD, side(s, 'f'), (s * Math.PI) / 2); } b.raw = false; },
  (b) => { b.raw = true; for (const s of SIDES) boot(b, s, { leather: '#38231c', sole: '#160e0b', ring: '#5c3322', buckle: GOLD, plate: '#4a2a20', trim: GOLD, knee: ['#4a2a20', GOLD, 0.1], toe: GOLD, n: 4 }); b.raw = false; },
  (b) => longbow(b, 12),
];

/** Bagian per set, urutan sama dengan PARTS: tudung, rompi, sarung, sepatu, busur. */
export const RANGER = { 0: classic, 9: ranger, 10: silver, 11: shadow, 12: crimson };
/** Warna lengan dan kaki, lalu badan, per rompi. */
export const UNDER = { 0: ['#3a312a', '#3f362e'], 9: ['#2f251d', '#2f251d'], 10: ['#1a213c', '#1a213c'], 11: ['#211a2a', '#211a2a'], 12: ['#2b1d19', '#2b1d19'] };

export { SHAWL, SIDES, SKIN, TAU, TORSO, armS, belt, boot, bracer, cap3, compass, corset, cowl, cowlHood, edged, gem, hoop, jewel, mantle, mix, poly, pouch, sheet, side, step, stick, trunk, V, wire, wrap };
