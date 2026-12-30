import * as THREE from 'three';
import { ball, box, horn, leaf, plain, shard } from './shapes.js';
import { SHAWL, SIDES, SKIN, TAU, TORSO, armS, belt, boot, bracer, cap3, compass, corset, cowl, cowlHood, edged, face, fistsOn, gem, GRIP_Y, hands, hoop, jewel, mantle, mix, poly, pouch, sheet, side, step, stick, tresses, trunk, V, wire, wrap } from './ranger.js';

// Mage: tangan, rok berlipit untuk semua set, set Basic (jubah musafir polos), dan set tokonya: 13 Arcane Scholar, 14 Celestial Priestess, 15 Frost Sorceress, 16 Void Enchantress. Badan, wajah, dan rambutnya memakai pahatan yang sama dengan Archer.
const ROBE = '#57504a', ROBE2 = '#4a443f', LINING = '#2f2a28', EDGE = '#7b6c56', HIDE = '#3a3029', IRON = '#7d7a76', LINEN = '#8b7f6c';

/** Panel depan dan belakang: tengah ikut juntai, bagian yang bertumpuk dengan panel sisi ikut paha sepenuhnya supaya lipitnya tidak saling tembus. */
const FLOW = (x, y, z) => { const w = step(0.2, 0.54, Math.abs(x) / (Math.hypot(x, z) || 1)); return [[z > 0 ? 'fF' : 'fB', 1 - w], [x > 0 ? 'tL' : 'tR', w]]; };

/** Potongan badan dan lengan yang arah mukanya ke dalam dibalik keluar; kalau tidak, ia tertutup bayangannya sendiri dan jadi hitam. */
function lit(b, fn) {
  const add = b.add;
  b.add = function (mat, g, col, bind, sh) {
    if (g.index && (bind === TORSO || typeof bind === 'string')) {
      const p = g.attributes.position, n = g.attributes.normal; g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()), mid = bind === TORSO || bind === 'hp' || bind === 'ch'; let s = 0; for (let i = 0; i < p.count; i++) s += n.getX(i) * (p.getX(i) - (mid ? 0 : c.x)) + n.getZ(i) * (p.getZ(i) - (mid ? 0 : c.z));
      if (s < 0) { const k = g.index.array; for (let i = 0; i < k.length; i += 3) [k[i], k[i + 1]] = [k[i + 1], k[i]]; for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; }
    }
    return add.call(this, mat, g, col, bind, sh);
  };
  try { fn(b); } finally { delete b.add; }
}
/** Tangan kanan menggenggam tongkat, tangan kiri terbuka untuk merapal. */
export function mageHands(b, col) { hands(b, col, 'L'); b.raw = true; fistsOn(b, 0.232, col, [-1], 1); b.raw = false; }

/** Ujung lancip sepanjang u: satu lancip = ujung meruncing, banyak = compang-camping dengan panjang tidak rata. */
const fang = (u, n, seed) => { const k = u * n, i = Math.min(n - 1, Math.floor(k)), h = Math.sin(i * 12.9 + seed * 7.3) * 0.5 + 0.5; return Math.max(0, 1 - Math.abs((k - i) * 2 - 1)) ** 0.9 * (n > 1 ? 0.45 + 0.75 * h : 1); };
/** Panel rok dengan lipit kain yang makin dalam ke bawah. Panel bertumpuk di sisinya supaya tidak ada celah saat melangkah. */
export function pleats(b, a0, a1, y1, bind, col, { back, trim, o = 0, n = 5, seed = 0, y0 = 1.035, flare = 0.17, slit = 0, wave = 1, tips = 0, tip = 0, t = 0.03, tv = 0.035, mat = 'cloth' } = {}) {
  // 0.026: rok menggembung di pinggul supaya paha atas tidak menembus kain
  const f = (u, v, d = 0, k0 = 1) => {
    const a = mix(a0, a1, u), e = Math.sin(Math.PI * u), k = v ** 0.8, R = 0.142 + flare * k + 0.026 * Math.sin(Math.PI * Math.min(1, v / 0.55)) + o + d, w = k0 * wave * (0.004 + 0.016 * v) * (Math.sin(u * Math.PI * 2 * n + seed) + 0.35 * Math.sin(u * 31 + seed * 3)) * (0.4 + 0.6 * e), y = y0 - v * (y0 - y1) + slit * v * v * (1 - e) - (tips ? fang(u, tips, seed) * tip * v ** 3 : 0);
    return [Math.sin(a) * (R + w) * 1.04, y - 0.012 * v * Math.sin(u * 9 + seed), Math.cos(a) * (R - 0.02 + w)];
  };
  edged(b, f, Math.max(n * 6, tips * 4, 8), 11, col, trim, bind, { t, tv, back, mat, shade: 0.45 }); f.flat = (u, v, d = 0) => f(u, v, d + wave * (0.004 + 0.016 * v) * 0.9, 0); return f;
}
/** f.flat = permukaan tanpa lipit, tempat lambang dan rantai menempel supaya tidak miring atau tenggelam. */
const flat = (f) => f.flat ?? f;
/** Rok panjang empat panel: tengah depan dan belakang ikut juntai, tepinya dan panel sisi ikut paha supaya tidak terbuka. */
export function skirt(b, main, light, trim) {
  b.raw = true; const q = Math.PI / 4, o = { trim };
  for (const s of SIDES) pleats(b, q * 0.72 * s, (Math.PI - q * 0.72) * s, 0.2, side(s, 't'), light, { n: 6, seed: s, o: -0.006 });
  pleats(b, -q * 1.12, q * 1.12, 0.17, FLOW, main, { ...o, o: 0.014, seed: 2 }); pleats(b, Math.PI - q * 1.2, Math.PI + q * 1.2, 0.15, FLOW, main, { ...o, o: 0.014, seed: 4, n: 6 }); b.raw = false;
}
/** Lengan jubah melebar ke pergelangan, bagian bawahnya menggantung ke belakang. wide = lebar mulut, drop = panjang juntai. */
function sleeve(b, s, col, back, trim, { wide = 0.018, drop = 0.07, tv = 0.09, mat = 'cloth' } = {}) {
  const F = armS(s), f = (u, v, d = 0) => { const a = u * TAU, y = mix(1.225, 0.965, v), w = 0.007 + 0.021 * step(0, 0.3, v) + wide * v ** 1.8 + d, p = F(a, y, w), h = Math.max(0, -Math.cos(a)) * v * v; return [p[0] + 0.004 * Math.sin(a * 5) * v, p[1] - h * drop, p[2] - h * drop * 0.5]; };
  edged(b, f, 32, 12, col, trim, side(s, 'f'), { L: 0, R: 0, tv, back, shade: 0.45, mat });
  const U = (u, v) => { const a = u * TAU, y = mix(1.5, 1.19, v); return F(a, y, 0.009 + 0.003 * Math.sin(a * 4 + v * 9)); }; b.add('cloth', sheet(U, 28, 12, 4, 4), col, [side(s, 'a'), 1.21, 0.05, side(s, 'f')], 0.35);
}
/** Jari-jari rok di tinggi y, supaya jubah selalu jatuh di luar rok. */
const hipR = (y) => { const v = Math.min(1, Math.max(0, (1.035 - y) / 0.88)); return 0.142 + 0.17 * v ** 0.8 + 0.026 * Math.sin(Math.PI * Math.min(1, v / 0.55)); };
const BACK = (x, y, z) => { const w = step(1.0, 1.36, y), k = step(0.45, 0.95, Math.abs(x) / (Math.hypot(x, z) || 1)) * step(1.05, 0.8, y); return [['ch', w], ['fB', (1 - w) * (1 - k)], [x > 0 ? 'tL' : 'tR', (1 - w) * k]]; };
/** Jubah punggung yang mengikuti lengkung badan dan rok. a0 a1 = lebar sudut di bahu dan di ujung, off = geser ke samping. */
function drape(b, { col, back, trim, len = 1.2, a0 = 1.05, a1 = 1.15, off = 0, tips = 0, tip = 0, slant = 0, o = 0, fold = 0.012, folds = 5, t = 0.03, tv = 0.025, seed = 0, y = 1.53, mat = 'cloth' }) {
  const f = (u, v, d = 0, k0 = 1) => { const q = u * 2 - 1, a = off + q * mix(a0, a1, v), yy = y - v * len, s = step(1.3, 0.92, yy), R = hipR(yy) + 0.044, w = o + d + k0 * fold * (0.2 + v) * Math.sin(q * folds * Math.PI + seed); return [-Math.sin(a) * (mix(0.2, R * 1.04, s) + w), yy - (tips ? fang(u, tips, seed) * tip * v ** 3 : 0) - slant * q * v * v, -Math.cos(a) * (mix(0.142, R, s) + w)]; };
  edged(b, f, Math.max(folds * 5, tips * 4), 13, col, trim, BACK, { t, tv, back, mat, shade: 0.45 }); f.flat = (u, v, d = 0) => f(u, v, d + fold * (0.2 + v), 0); return f;
}
/** Warna lain merambat dari ujung kain ke atas dengan tepi bergerigi. */
const rise = (b, f, n, top, amp, col, bind, { mat = 'cloth', o = 0.005, seed = 0 } = {}) => b.add(mat, sheet((u, v) => f(u, mix(top - amp * fang(u, n, seed), 1, v), o), n * 4, 3, 4, 2), col, bind, 0.25);
/** Lidah api pipih di tengah kain dari v0 (runcing) ke v1. */
const flame = (b, f, u0, w, v0, v1, col, bind, { o = 0.012, seed = 0, mat = 'glow' } = {}) => b.add(mat, sheet((u, v) => { const k = Math.sin(Math.PI * Math.min(1, v * 0.62)) ** 1.3 * (1 + 0.2 * Math.sin(v * 21 + seed * 2 + (u > 0.5 ? 2 : 0)) * Math.abs(u * 2 - 1)); return flat(f)(u0 + (u - 0.5) * w * 2 * k + 0.025 * Math.sin(v * 9 + seed) * (1 - v), mix(v0, v1, v) + 0.05 * v * Math.sin(u * 17 + seed), o); }, 8, 20, 2, 2), col, bind, 0);
/** Rantai mata kecil mengikuti titik-titik, boleh berbandul kristal. */
function chain(b, pts, col, bind, drop, dcol) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n = Math.max(4, Math.round(c.getLength() / 0.02)), q = new THREE.Quaternion(), X = V(1, 0, 0);
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n); q.setFromUnitVectors(X, c.getTangentAt(i / n)); b.add('metal', new THREE.TorusGeometry(0.007, 0.0021, 3, 5).scale(1.6, 1, 1).rotateX(i % 2 ? 1.2 : 0).applyQuaternion(q).translate(p.x, p.y, p.z), col, bind, 0); }
  if (drop) { const p = pts[pts.length - 1]; b.add(dcol[0] === '!' ? 'glow' : 'ice', gem(drop * 0.42, drop, drop * 0.3).translate(p[0], p[1] - drop, p[2]), dcol.replace('!', ''), bind, 0); }
}
/** Bulu: helai-helai kecil di titik [u, v] permukaan f, jatuh ke bawah dan sedikit keluar. */
function fur(b, f, spots, l, bind, cols = ['#e9edf4', '#cfd8e6', '#f7f9fc']) { spots.forEach(([u, v, k = 1], i) => { const h = Math.sin(i * 91.7) * 0.5 + 0.5, L = l * k * (0.75 + h * 0.5); b.add('cloth', plain(stick(f, u, v, new THREE.ConeGeometry(L * 0.24, L, 4, 1, true).translate(0, L * 0.42, 0).rotateX(Math.PI - 0.42 - h * 0.25).rotateZ((h - 0.5) * 0.9), 0.004)), cols[i % 3], bind, 0.12); }); }
/** Kitab mantra bersampul kulit di pinggul kiri. */
export function tome(b, cover, page, pin) {
  b.raw = true; const m = (g) => g.rotateZ(0.1).rotateY(1.35).translate(...trunk(1.35, 0.93, 0.075)), B = 'tL';
  for (const z of [-0.019, 0.019]) b.add('cloth', m(box(0.105, 0.145, 0.006, 0, 0, z)), cover, B, 0.25); b.add('cloth', m(box(0.007, 0.145, 0.042, -0.052, 0, 0)), cover, B, 0.2); b.add('cloth', m(box(0.096, 0.134, 0.032, 0.002, 0, 0)), page, B, 0);
  for (const y of [-0.055, 0.055]) b.add('metal', m(box(0.109, 0.01, 0.047, 0, y, 0)), pin, B, 0); b.add('metal', m(ball(0.013, 0, 0, 0.024, 1, 1, 0.4, 10)), pin, B, 0);
  b.add('cloth', wire([trunk(1.2, 1.03, 0.02), trunk(1.28, 1.0, 0.07), trunk(1.35, 0.995, 0.078)], 0.005, 10), cover, B, 0); b.raw = false;
}

const basic = [
  (b) => { face(b); tresses(b, { hood: true, thick: 0.03, end: 1.2 }); b.raw = true; cowlHood(b, ROBE, EDGE, LINING, { peak: 0.018 }); cowl(b, ROBE2, { r: 0.098, t: 0.03, dip: 0.03, seed: 2 }); b.raw = false; },
  (b) => {
    b.raw = true; corset(b, { cup: '#3f3833', belly: '#352f2b', sidec: '#2e2723', seam: '#2a2320', lace: EDGE });
    belt(b, 1.035, 0.026, HIDE, IRON, { big: 1 }); belt(b, 0.99, 0.012, HIDE, IRON, { tilt: -0.04, o: 0.03, at: 0.6 }); pouch(b, -1.2, 0.965, 0.027, 0.034, HIDE, IRON, 0.055);
    b.raw = false; skirt(b, ROBE, ROBE2, EDGE); b.raw = true;
    drape(b, { col: '#443d39', back: LINING, trim: '#5d5243', len: 1.2, t: 0.02, tv: 0.02 });
    b.add('cloth', wire([[-0.13, 1.5, 0.1], [-0.05, 1.462, 0.135], [0.05, 1.462, 0.135], [0.13, 1.5, 0.1]], 0.005, 16), EDGE, 'ch', 0); for (const s of SIDES) b.add('metal', ball(0.013, 0.13 * s, 1.5, 0.1, 1, 1, 0.6, 10), IRON, 'ch', 0);
    for (const s of SIDES) sleeve(b, s, ROBE, LINING, EDGE); b.raw = false;
  },
  (b) => { mageHands(b, '#40352d'); b.raw = true; for (const s of SIDES) { const F = armS(s), B = side(s, 'f'); b.add('cloth', wrap(F, 0.925, 1.06, 0.004, 0, 18, 6), HIDE, B, 0.3); for (let i = 0; i < 4; i++) b.add('cloth', wrap(F, 0.93 + i * 0.03, 0.952 + i * 0.03, 0.0075, i % 2 ? 0.005 : -0.005, 22, 3), LINEN, B, 0.25); } b.raw = false; },
  (b) => { b.raw = true; for (const s of SIDES) boot(b, s, { leather: HIDE, sole: '#1d1713', ring: '#4d4035', buckle: IRON, n: 3 }); b.raw = false; },
];

// ---------- tongkat toko ----------
const SX = -0.232, FOOT = -1.0, TOP = 0.86;
/** Batang dengan gagang berbalut dan ujung bawah. Kepala tongkat dibuat tegak (y ke atas, z ke depan) lewat put(). */
function pole(b, { wood, grip, ring, mat = 'cloth', rings = [0.18, 0.46, 0.74] }) {
  b.raw = true; const B = 'hR', put = (m, g, c, sh = 0.15) => b.add(m, g.rotateX(Math.PI / 2).translate(SX, GRIP_Y, 0), c, B, sh), rod = (r0, r1, y0, y1) => new THREE.CylinderGeometry(r1, r0, y1 - y0, 12).translate(0, (y0 + y1) / 2, 0);
  put(mat, rod(0.0125, 0.0165, FOOT + 0.05, TOP), wood); put('cloth', rod(0.0165, 0.0165, -0.1, 0.13), grip, 0); put('metal', rod(0.004, 0.02, FOOT - 0.03, FOOT + 0.07), ring);
  for (const y of rings) { put('metal', new THREE.TorusGeometry(0.02, 0.006, 6, 16).rotateX(Math.PI / 2).translate(0, y, 0), ring); put('metal', new THREE.CylinderGeometry(0.02, 0.0145, 0.03, 10).translate(0, y - 0.02, 0), ring); }
  return (m, g, c, sh) => put(m, g.translate(0, TOP, 0), c, sh);
}
const hoopY = (r, t, y, a0 = 0, a = TAU, n = 44) => new THREE.TorusGeometry(r, t, 7, n, a).rotateZ(a0).translate(0, y, 0);
/** Bentuk g (tumbuh ke +y) dipasang di lingkaran jari-jari r pada sudut a (0 = atas). */
const ray = (g, a, r, y) => g.translate(0, r, 0).rotateZ(-a).translate(0, y, 0);

// ---------- 13: Arcane Scholar ----------
const NAVY = '#2b4088', DEEP = '#1d2a5a', CREAM = '#d9d0bd', GOLD = '#c99a45', LEATHER = '#5a3823', AZURE = '#57b8ff';
const scholar = [
  (b) => { face(b); tresses(b, { hood: true, thick: 0.062, end: 1.28 }); b.raw = true; cowlHood(b, NAVY, GOLD, DEEP, { peak: 0.018 }); cowl(b, NAVY, { r: 0.1, t: 0.03, dip: 0.03, seed: 2 }); b.raw = false; },
  (b) => {
    b.raw = true; corset(b, { cup: NAVY, belly: '#2f4590', sidec: DEEP, seam: GOLD, back: NAVY }); for (let i = 0; i < 5; i++) for (const s of SIDES) b.add('metal', ball(0.006, ...trunk(0.13 * s, 1.11 + i * 0.036, 0.012), 1, 1, 0.6, 7), GOLD, TORSO, 0);
    belt(b, 1.04, 0.026, LEATHER, GOLD, { big: 0 }); belt(b, 0.985, 0.013, LEATHER, GOLD, { tilt: 0.05, o: 0.04, big: 0 }); b.add('metal', new THREE.TorusGeometry(0.03, 0.006, 6, 22).translate(...trunk(0, 1.04, 0.02)), GOLD, 'hp', 0); b.add('metal', new THREE.TorusGeometry(0.016, 0.004, 5, 16).translate(...trunk(0, 1.04, 0.022)), GOLD, 'hp', 0); for (const a of [1.15, -1.15, -1.6]) pouch(b, a, 0.965, 0.027, 0.034, LEATHER, GOLD, 0.06);
    b.raw = false; skirt(b, NAVY, DEEP, GOLD); b.raw = true;
    const T = pleats(b, -0.4, 0.4, 0.28, FLOW, CREAM, { trim: GOLD, back: '#b5ab96', o: 0.05, n: 1, wave: 0.3, tips: 1, tip: 0.13, t: 0.07, tv: 0.03 }); compass(b, flat(T), 0.5, 0.74, 0.62, GOLD, AZURE, FLOW); b.add('ice', stick(flat(T), 0.5, 0.74, gem(0.02, 0.05, 0.012), 0.014), AZURE, FLOW, 0); b.add('metal', stick(flat(T), 0.5, 0.94, leaf(0.09, 0.012, 0, 0, 0, 0, 0, Math.PI), 0.01), GOLD, FLOW, 0); b.add('metal', wire([0.06, 0.25, 0.45, 0.62].map((v) => T.flat(0.5, v, 0.006)), 0.0025, 20), GOLD, FLOW, 0);
    for (const s of SIDES) { const P = pleats(b, 0.42 * s, 1.5 * s, 0.42, FLOW, '#31489a', { trim: GOLD, back: '#3a5296', o: 0.045, n: 2, wave: 0.5, tips: 1, tip: 0.17, t: 0.045, tv: 0.04, seed: s }); b.add('metal', stick(flat(P), 0.5, 0.88, poly([[0, 0.05], [0.028, 0], [0, -0.05], [-0.028, 0]], 0.005, 0.003), 0.008), GOLD, FLOW, 0); b.add('ice', stick(flat(P), 0.5, 0.88, gem(0.013, 0.026, 0.008), 0.014), AZURE, FLOW, 0); chain(b, [P.flat(0.15, 0.08, 0.012), P.flat(0.35, 0.3, 0.016), P.flat(0.6, 0.34, 0.016), P.flat(0.85, 0.12, 0.014)], GOLD, FLOW); }
    const C = drape(b, { col: NAVY, back: '#3a5296', trim: GOLD, len: 1.12, slant: 0.1, a1: 1.2, tips: 3, tip: 0.1, t: 0.025, tv: 0.035, seed: 1 }); compass(b, flat(C), 0.5, 0.47, 1.35, GOLD, AZURE, BACK); b.add('metal', stick(flat(C), 0.5, 0.47, hoopY(0.05, 0.004, 0, 0, TAU, 26), 0.012), GOLD, BACK, 0);
    chain(b, [0.2, 0.32, 0.5, 0.68, 0.8].map((u, i) => C(u, [0.42, 0.58, 0.66, 0.58, 0.42][i], 0.016)), GOLD, BACK, 0.035, AZURE); for (const u of [0.17, 0.5, 0.83]) b.add('metal', stick(flat(C), u, 0.9, poly([[0, 0.08], [0.035, 0], [0.007, 0.018], [0, -0.05], [-0.007, 0.018], [-0.035, 0]], 0.005, 0.003), 0.009), GOLD, BACK, 0);
    const M = mantle(b, { col: '#31489a', back: DEEP, trim: GOLD, n: 7, tip: 0.07, tv: 0.07, seed: 3, fold: 0.008, puff: 0.016 }); for (const u of [0.07, 0.21, 0.79, 0.93, 0.36, 0.64]) b.add('metal', stick(M, u, 0.7, leaf(0.07, 0.012, 0, 0, 0, 0, 0, Math.PI), 0.007), GOLD, SHAWL, 0); jewel(b, 0, 1.49, 0.192, 0.015, 0.02, AZURE, GOLD, 'ch');
    for (const s of SIDES) sleeve(b, s, NAVY, '#3a5296', GOLD, { wide: 0.024, drop: 0.12 }); b.raw = false;
  },
  (b) => { mageHands(b, '#1c1b26'); b.raw = true; for (const s of SIDES) { const F = armS(s), B = side(s, 'f'); b.add('cloth', wrap(F, 0.925, 1.06, 0.005, 0, 18, 6), DEEP, B, 0.3); for (const y of [0.934, 0.96]) b.add('metal', hoop(F, y, 0.008, 0.0032), GOLD, B, 0); } b.raw = false; },
  (b) => { b.raw = true; for (const s of SIDES) boot(b, s, { leather: '#2b221f', sole: '#120e0d', ring: LEATHER, buckle: GOLD, n: 3 }); b.raw = false; },
  (b) => {
    const h = pole(b, { wood: '#4a3a34', grip: '#241a18', ring: GOLD }), Y = 0.23, R = 0.135; h('metal', hoopY(R, 0.0075, Y), GOLD); h('metal', hoopY(R * 0.93, 0.005, 0).rotateY(1.15).translate(0, Y, 0), GOLD); h('metal', hoopY(R * 1.18, 0.0045, 0).rotateX(1.32).rotateZ(0.12).translate(0, Y, 0), '#8f7ad0'); h('metal', new THREE.CylinderGeometry(0.0035, 0.0035, R * 2, 6).translate(0, Y, 0), GOLD);
    h('ice', gem(0.036, 0.062, 0.036).translate(0, Y, 0), AZURE); h('glow', ball(0.024, 0, Y, 0, 1, 1.5, 1, 12), '#8fd4ff'); for (const a of [0, Math.PI / 2, -Math.PI / 2]) h('metal', ray(leaf(a ? 0.06 : 0.1, 0.014, 0, 0, 0), a, R, Y), GOLD); for (const s of SIDES) { h('metal', horn([[0.012 * s, -0.02, 0], [0.055 * s, 0.03, 0], [0.05 * s, 0.085, 0], [0.095 * s, 0.13, 0]], 0.011), GOLD); h('glow', ball(0.009, R * 1.14 * s, Y + 0.02 * s, 0.03, 1, 1, 1, 8), AZURE); }
    h('metal', gem(0.026, 0.05, 0.026).translate(0, 0.03, 0), GOLD); h('ice', gem(0.012, 0.022, 0.03).translate(0, 0.03, 0), AZURE); b.raw = false; tome(b, NAVY, '#e6dcc4', GOLD);
  },
];

// ---------- 14: Celestial Priestess ----------
const IVORY = '#e4dccb', SAND = '#b9ab91', UMBER = '#3a2c26', SUN = '#d6a544', RAY = '#ffd98a';
/** Lambang matahari: bintang delapan dengan sulur ke atas dan ke bawah. */
const sunSign = (b, f, u, v, k, bind) => { compass(b, f, u, v, k, SUN, '#ffe6ad', bind); const m = (g) => b.add('metal', stick(f, u, v, g, 0.007, k), SUN, bind, 0); m(hoopY(0.046, 0.0035, 0, 0, TAU, 24)); for (const s of SIDES) for (const q of [1, -1]) m(wire([[0, 0.17 * q, 0], [0.03 * s, 0.12 * q, 0], [0.065 * s, 0.13 * q, 0], [0.06 * s, 0.085 * q, 0], [0.03 * s, 0.07 * q, 0]], 0.0034, 18)); };
const priestess = [
  (b) => {
    face(b); tresses(b, { thick: 0.07, end: 1.26 }); b.raw = true; const c = (a, o) => cap3(a, 1.16 + 0.16 * Math.cos(a) * -1, o).toArray(); b.add('metal', wire(Array.from({ length: 32 }, (_, i) => c((i / 32) * TAU, 0.022)), 0.0048, 80, true), SUN, 'hd', 0);
    for (let i = -4; i <= 4; i++) { const a = i * 0.27, p = c(a, 0.023); b.add('metal', leaf(i ? 0.055 - Math.abs(i) * 0.005 : 0.105, 0.0095, 0, 0, 0, -0.12).rotateY(a).translate(...p), SUN, 'hd', 0.1); } const p = c(0, 0.03); b.add('glow', gem(0.007, 0.011, 0.006).translate(...p), RAY, 'hd', 0); cowl(b, IVORY, { r: 0.09, t: 0.022, dip: 0.012, seed: 3 }); b.raw = false;
  },
  (b) => {
    b.raw = true; corset(b, { cup: IVORY, belly: IVORY, sidec: SAND, seam: SUN, back: IVORY }); b.add('metal', wire([1.12, 1.2, 1.28, 1.35, 1.41].map((y) => trunk(0, y, 0.013)), 0.004, 24), SUN, TORSO, 0); for (const s of SIDES) b.add('metal', wire([[0.05, 1.38], [0.3, 1.33], [0.42, 1.25], [0.25, 1.18], [0.1, 1.12]].map(([a, y]) => trunk(a * s, y, 0.013)), 0.0032, 24), SUN, TORSO, 0);
    belt(b, 1.045, 0.02, '#8c6a35', SUN, { big: 0 }); b.add('metal', poly([[0, 0.05], [0.055, 0.012], [0.09, 0], [0.055, -0.012], [0, -0.05], [-0.055, -0.012], [-0.09, 0], [-0.055, 0.012]], 0.01, 0.004).translate(...trunk(0, 1.045, 0.026)), SUN, 'hp', 0.2); b.add('glow', gem(0.011, 0.018, 0.008).translate(...trunk(0, 1.045, 0.036)), RAY, 'hp', 0);
    b.raw = false; skirt(b, UMBER, '#2e231e', '#6b5236'); b.raw = true;
    const T = pleats(b, -0.52, 0.52, 0.27, FLOW, IVORY, { trim: SUN, back: SAND, o: 0.05, n: 2, wave: 0.35, tips: 1, tip: 0.13, t: 0.05, tv: 0.03 }); sunSign(b, flat(T), 0.5, 0.42, 0.62, FLOW); sunSign(b, flat(T), 0.5, 0.86, 0.8, FLOW); b.add('metal', wire([0.55, 0.62, 0.7].map((v) => T.flat(0.5, v, 0.007)), 0.003, 12), SUN, FLOW, 0);
    for (const s of SIDES) { pleats(b, 0.66 * s, 1.75 * s, 0.4, FLOW, IVORY, { trim: SUN, back: SAND, o: 0.04, n: 3, wave: 0.6, tips: 1, tip: 0.2, t: 0.035, tv: 0.035, seed: s }); drape(b, { col: IVORY, back: SAND, trim: SUN, len: 1.12, o: 0.02, off: 0.98 * s, a0: 0.3, a1: 0.4, tips: 1, tip: 0.18, t: 0.05, tv: 0.025, seed: s, folds: 2 }); }
    drape(b, { col: '#4a382f', back: UMBER, trim: '#6b5236', len: 1.14, o: -0.016, a0: 0.8, a1: 0.95, seed: 2 }); const C = drape(b, { col: IVORY, back: SAND, trim: SUN, len: 1.16, a0: 0.5, a1: 0.46, o: 0.028, tips: 1, tip: 0.15, folds: 2, fold: 0.007, t: 0.05, tv: 0.022, seed: 1 }); sunSign(b, flat(C), 0.5, 0.63, 1.15, BACK); b.add('metal', wire([0.74, 0.82, 0.9, 0.97].map((v) => C.flat(0.5, v, 0.007)), 0.0035, 20), SUN, BACK, 0); chain(b, [C.flat(0.05, 0.42, 0.012), C.flat(0.25, 0.49, 0.016), C.flat(0.5, 0.52, 0.016), C.flat(0.75, 0.49, 0.016), C.flat(0.95, 0.42, 0.012)], SUN, BACK);
    const M = mantle(b, { col: IVORY, back: SAND, trim: SUN, n: 5, tip: 0.1, tv: 0.06, seed: 1, fold: 0.008, puff: 0.016 }); for (let i = 0; i < 5; i++) { const u = (i + 0.5) / 5; b.add('metal', stick(M, u, 0.74, poly([[0, 0.055], [0.016, 0], [0, -0.075], [-0.016, 0]], 0.005, 0.003), 0.008), SUN, SHAWL, 0); for (const s of SIDES) b.add('metal', stick(M, u, 0.7, leaf(0.06, 0.01, 0, 0, 0, 0, 0, -1.1 * s), 0.008), SUN, SHAWL, 0); } mantle(b, { col: IVORY, trim: SUN, n: 6, len: 0.66, tip: 0.05, tv: 0.07, seed: 5, puff: 0.028 }); jewel(b, 0, 1.49, 0.204, 0.012, 0.02, RAY, SUN, 'ch');
    for (const s of SIDES) { sleeve(b, s, IVORY, '#6e5a48', SUN, { wide: 0.036, drop: 0.24, tv: 0.06 }); b.add('metal', hoop(armS(s), 1.24, 0.013, 0.004), SUN, side(s, 'a'), 0); } b.raw = false;
  },
  (b) => { mageHands(b, '#5a4334'); b.raw = true; for (const s of SIDES) { const F = armS(s), B = side(s, 'f'); b.add('cloth', wrap(F, 0.925, 1.06, 0.005, 0, 18, 6), IVORY, B, 0.3); for (const y of [0.932, 0.985]) b.add('metal', hoop(F, y, 0.008, 0.004), SUN, B, 0); b.add('metal', leaf(0.05, 0.014, 0, 0, 0, 0, Math.PI / 2).translate(...F((s * Math.PI) / 2, 0.935, 0.012)), SUN, B, 0); } b.raw = false; },
  (b) => { b.raw = true; for (const s of SIDES) boot(b, s, { leather: '#4a382f', sole: '#1c1512', ring: '#6b5236', buckle: SUN, toe: SUN, n: 3 }); b.raw = false; },
  (b) => {
    const h = pole(b, { wood: '#5c4a3a', grip: '#33261e', ring: SUN, rings: [0.18, 0.4, 0.62, 0.8] }), Y = 0.22, R = 0.105; h('metal', hoopY(R, 0.011, Y), SUN); h('metal', hoopY(R * 0.72, 0.005, Y), SUN); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; if (i !== 8) h('metal', ray(leaf(i === 0 ? 0.17 : i % 4 === 0 ? 0.1 : i % 2 ? 0.05 : 0.075, i === 0 ? 0.022 : 0.014, 0, 0, 0), a, R + 0.004, Y), SUN); }
    h('glow', ball(0.046, 0, Y, 0, 1, 1, 1, 16), '#ffe2a6'); for (const s of SIDES) { h('metal', horn([[0.01 * s, -0.02, 0], [0.05 * s, 0.02, 0], [0.06 * s, 0.08, 0], [0.03 * s, 0.12, 0]], 0.011), SUN); h('metal', leaf(0.09, 0.016, 0.012 * s, 0, 0, 0, 0, -1.0 * s), SUN); } h('metal', gem(0.022, 0.05, 0.022).translate(0, 0.06, 0), SUN); b.raw = false; tome(b, '#a08a62', '#efe6d0', SUN);
  },
];

// ---------- 15: Frost Sorceress ----------
const FROST = '#2a4192', NIGHT = '#1d2b62', SILVER = '#b8c4dc', RIME = '#8cc4f0', GLACIER = '#6fc4ff', FUR = ['#e9edf4', '#cfd8e6', '#f7f9fc'];
const scatter = (n, v0, v1, seed = 0) => Array.from({ length: n }, (_, i) => [(i * 0.7549 + seed) % 1, v0 + (v1 - v0) * ((i * 0.5698 + seed * 0.7) % 1)]);
const frost = [
  (b) => {
    face(b); tresses(b, { thick: 0.075, end: 1.26 }); b.raw = true; const c = (a, o) => cap3(a, 1.16 - 0.16 * Math.cos(a), o).toArray(); b.add('metal', wire(Array.from({ length: 32 }, (_, i) => c((i / 32) * TAU, 0.022)), 0.0042, 80, true), SILVER, 'hd', 0);
    for (let i = -4; i <= 4; i++) { const a = i * 0.24; b.add('ice', shard(0.0095, i ? 0.075 - Math.abs(i) * 0.008 : 0.11, 0, 0, 0, -0.15, -i * 0.12).rotateY(a).translate(...c(a, 0.022)), i % 2 ? RIME : GLACIER, 'hd', 0.1); } jewel(b, ...c(0, 0.028), 0.007, 0.011, GLACIER, SILVER, 'hd'); cowl(b, FROST, { r: 0.092, t: 0.024, dip: 0.014, seed: 3 }); b.raw = false;
  },
  (b) => {
    b.raw = true; corset(b, { cup: FROST, belly: '#2f479c', sidec: NIGHT, seam: SILVER, back: FROST, lace: SILVER }); belt(b, 1.045, 0.02, NIGHT, SILVER, { big: 0 }); b.add('metal', poly([[0, 0.045], [0.04, 0.01], [0.085, 0.02], [0.05, -0.012], [0, -0.05], [-0.05, -0.012], [-0.085, 0.02], [-0.04, 0.01]], 0.01, 0.004).translate(...trunk(0, 1.045, 0.026)), SILVER, 'hp', 0.2); b.add('ice', gem(0.014, 0.022, 0.012).translate(...trunk(0, 1.045, 0.036)), GLACIER, 'hp', 0);
    b.raw = false; skirt(b, FROST, NIGHT, null); b.raw = true;
    const T = pleats(b, -0.5, 0.5, 0.24, FLOW, '#30489c', { trim: SILVER, back: NIGHT, o: 0.05, n: 2, wave: 0.4, tips: 3, tip: 0.08, t: 0.03, tv: 0.015 }); rise(b, T, 7, 0.8, 0.12, RIME, FLOW, { o: 0.007 }); rise(b, T, 9, 0.91, 0.09, '#d4ecff', FLOW, { o: 0.01, seed: 2 });
    for (const [a, k] of [[0, 1.2], [Math.PI, 1.5], [Math.PI / 2, 0.8], [-Math.PI / 2, 0.8]]) b.add('ice', stick(flat(T), 0.5, 0.52, gem(0.013 * k, 0.034 * k, 0.01).translate(0, 0.045 * k, 0).rotateZ(a), 0.014), GLACIER, FLOW, 0); b.add('metal', stick(flat(T), 0.5, 0.52, hoopY(0.032, 0.003, 0, 0, TAU, 20), 0.01), SILVER, FLOW, 0);
    const icy = (f, n, v, bind, seed) => { for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, h = Math.sin(i * 5.1 + seed) * 0.5 + 0.5; b.add('ice', stick(f, u, v - h * 0.05, shard(0.014 + h * 0.008, 0.12 + h * 0.09, 0, 0, 0, Math.PI - 0.25, (h - 0.5) * 0.5), 0.01), h > 0.5 ? RIME : GLACIER, bind, 0.2); } };
    for (const s of SIDES) { const P = pleats(b, 0.5 * s, 1.75 * s, 0.3, FLOW, FROST, { trim: null, back: '#3f5aa8', o: 0.042, n: 3, wave: 0.6, tips: 4, tip: 0.12, seed: s }); rise(b, P, 8, 0.78, 0.13, RIME, FLOW, { o: 0.006, seed: s }); icy(P, 6, 0.95, FLOW, s * 3); const S = Array.from({ length: 40 }, (_, i) => [0.03 + (i % 3) * 0.045, 0.03 + (i * 0.03 * 22) / 40]); fur(b, P, S, 0.075, FLOW); chain(b, [P.flat(0.3, 0.06, 0.02), P.flat(0.32, 0.28, 0.02), P.flat(0.34, 0.48, 0.02)], SILVER, FLOW, 0.026, GLACIER); chain(b, [P.flat(0.5, 0.05, 0.02), P.flat(0.5, 0.2, 0.02), P.flat(0.5, 0.33, 0.02)], SILVER, FLOW, 0.02, GLACIER); }
    const C = drape(b, { col: FROST, back: '#3f5aa8', trim: null, len: 1.18, a1: 1.25, tips: 7, tip: 0.13, seed: 3 }); rise(b, C, 11, 0.86, 0.12, RIME, BACK, { o: 0.006, seed: 1 }); rise(b, C, 13, 0.95, 0.07, '#d4ecff', BACK, { o: 0.009, seed: 4 }); icy(C, 9, 0.96, BACK, 2);
    for (const [u, v, d] of [[0.5, 0.6, 0.045], [0.4, 0.5, 0.026], [0.6, 0.5, 0.026], [0.3, 0.42, 0.02], [0.7, 0.42, 0.02]]) chain(b, [C.flat(mix(0.5, u, 0.4), 0.2, 0.014), C.flat(mix(0.5, u, 0.8), mix(0.2, v, 0.5), 0.016), C.flat(u, v, 0.016)], SILVER, BACK, d, GLACIER); for (let i = 0; i < 6; i++) b.add('ice', stick(flat(C), 0.5, 0.67, gem(0.011, 0.036, 0.008).translate(0, 0.038, 0).rotateZ((i / 6) * TAU), 0.012), i % 2 ? RIME : GLACIER, BACK, 0);
    const M = mantle(b, { col: '#dfe5ee', back: '#c3cddd', n: 7, tip: 0.03, seed: 2, fold: 0.01, puff: 0.018 }); fur(b, M, scatter(300, 0.3, 1.0), 0.08, SHAWL, FUR);
    for (const s of SIDES) { [[0.235, 1.53, 0, 0.17, 0.75], [0.26, 1.49, 0.06, 0.13, 1.05], [0.26, 1.49, -0.07, 0.14, 1.0], [0.285, 1.44, 0.0, 0.12, 1.35]].forEach(([x, y, z, h, a], i) => b.add('ice', shard(0.02, h, x * s, y, z, z * 4, -a * s), i % 2 ? RIME : GLACIER, side(s, 'a'), 0.2)); sleeve(b, s, FROST, NIGHT, null, { wide: 0.02, drop: 0.06 }); const F = armS(s), E = (u, v) => F(u * TAU, mix(1.05, 0.94, v), 0.045); fur(b, E, scatter(46, 0.1, 0.7), 0.05, side(s, 'f'), FUR); }
    jewel(b, 0, 1.49, 0.205, 0.014, 0.022, GLACIER, SILVER, 'ch'); b.raw = false;
  },
  (b) => { mageHands(b, '#2a4a86'); b.raw = true; for (const s of SIDES) { const F = armS(s), B = side(s, 'f'); b.add('cloth', wrap(F, 0.925, 1.06, 0.005, 0, 18, 6), FROST, B, 0.3); b.add('metal', hoop(F, 0.932, 0.008, 0.0038), SILVER, B, 0); for (let i = 0; i < 3; i++) b.add('ice', shard(0.009, 0.06 - i * 0.012, 0, 0, 0, 0, -0.5 * s).translate(...F(s * (1.1 + i * 0.45), 0.935 + i * 0.012, 0.01)), i % 2 ? RIME : GLACIER, B, 0.1); } b.raw = false; },
  (b) => { b.raw = true; for (const s of SIDES) boot(b, s, { leather: '#232e58', sole: '#0e1226', ring: '#38487c', buckle: SILVER, plate: '#4a63a8', trim: SILVER, n: 3 }); b.raw = false; },
  (b) => {
    const h = pole(b, { wood: '#39415f', grip: '#1a2040', ring: SILVER, rings: [0.18, 0.44, 0.7] }), S = (r, l, x, y, a, z = 0, c = GLACIER) => h('ice', shard(r, l, 0, 0, 0, z, -a).translate(x, y, 0), c, 0.2); S(0.05, 0.42, 0, 0.1, 0); S(0.036, 0.3, 0.05, 0.08, 0.42, 0, RIME); S(0.036, 0.3, -0.05, 0.08, -0.42, 0, RIME); S(0.026, 0.2, 0.075, 0.03, 0.85); S(0.026, 0.2, -0.075, 0.03, -0.85); S(0.028, 0.24, 0, 0.09, 0.12, 0.4, RIME); S(0.028, 0.24, 0, 0.09, -0.12, -0.4, RIME); h('glow', shard(0.016, 0.26, 0, 0.12, 0.034), '#a8dcff');
    for (const s of SIDES) { h('metal', horn([[0.01 * s, -0.05, 0], [0.05 * s, -0.01, 0], [0.085 * s, 0.05, 0], [0.12 * s, 0.13, 0]], 0.014), SILVER); h('metal', horn([[0.01 * s, -0.07, 0], [0.05 * s, -0.08, 0], [0.075 * s, -0.12, 0]], 0.01), SILVER); } h('metal', gem(0.032, 0.06, 0.032).translate(0, 0, 0), SILVER); h('ice', gem(0.014, 0.026, 0.038), GLACIER); for (const [y, a] of [[-0.3, 0.6], [-0.36, -0.7], [-1.45, 0.5], [-1.5, -0.6], [-1.6, 0.4]]) S(0.013, 0.09, 0.008 * Math.sign(a), y, a); b.raw = false; tome(b, FROST, '#dfe7f2', SILVER);
  },
];

// ---------- 16: Void Enchantress ----------
const COAL = '#281a3a', PITCH = '#1a1128', PLUM = '#3b1f5c', IRONV = '#6d6480', VOID = '#6f2ad0', HEXV = '#a45cff';
const voidm = [
  (b) => {
    face(b); tresses(b, { thick: 0.045, end: 1.26 }); b.raw = true; const c = (a, o) => cap3(a, 1.16 - 0.16 * Math.cos(a), o).toArray(); b.add('metal', wire(Array.from({ length: 32 }, (_, i) => c((i / 32) * TAU, 0.022)), 0.0045, 80, true), '#3b3348', 'hd', 0);
    for (const s of SIDES) for (let i = 0; i < 3; i++) { const p = c((0.28 + i * 0.34) * s, 0.022); b.add('metal', horn([p, [p[0] * 1.12 + 0.012 * s, p[1] + 0.035, p[2] * 1.02], [p[0] * 1.16 + 0.012 * s, p[1] + 0.085 - i * 0.016, p[2] * 0.9]], 0.007, 8, 6), '#3b3348', 'hd', 0.2); } const p = c(0, 0.026); b.add('metal', gem(0.011, 0.019, 0.007).translate(...p), IRONV, 'hd', 0); b.add('glow', gem(0.006, 0.012, 0.006).translate(p[0], p[1], p[2] + 0.005), HEXV, 'hd', 0);
    b.add('cloth', wrap((a, y, o) => [Math.sin(a) * (0.058 + o), y, Math.cos(a) * (0.058 + o) - 0.008], 1.555, 1.625, 0.004, 0, 24, 4), PITCH, 'hd', 0.2); b.add('metal', new THREE.TorusGeometry(0.013, 0.003, 5, 14).translate(0, 1.57, 0.062), IRONV, 'hd', 0); b.raw = false;
  },
  (b) => {
    b.raw = true; corset(b, { cup: COAL, belly: '#2a2233', sidec: PITCH, seam: IRONV, back: PITCH, lace: IRONV }); for (const s of SIDES) { b.add('cloth', plain(wrap(armS(s), 1.36, 1.505, 0.0035, 0, 24, 6)), SKIN, side(s, 'a'), 0.1); for (const a of [0.55, 0.85]) b.add('cloth', wire([trunk(a * s, 1.45, 0.012), trunk(a * s * 1.05, 1.5, 0.014), [0.085 * s * (1 + a * 0.2), 1.55, 0.03]], 0.0045, 12), PITCH, 'ch', 0); }
    for (const [y, o, t] of [[1.045, 0.012, 0], [0.99, 0.036, 0.04]]) belt(b, y, 0.018, PITCH, IRONV, { o, tilt: t, big: 0 }); b.add('metal', new THREE.TorusGeometry(0.036, 0.0065, 6, 22).translate(...trunk(0, 1.03, 0.03)), IRONV, 'hp', 0); for (const s of SIDES) b.add('metal', new THREE.TorusGeometry(0.02, 0.004, 5, 16).rotateY(0.95 * s).translate(...trunk(0.95 * s, 0.985, 0.055)), IRONV, 'hp', 0);
    // rok sobek berlapis; celah di kanan depan, lidah api ungu di tengah
    const rag = { back: PLUM, trim: null, wave: 0.9, tips: 5, tip: 0.24 }; for (const s of SIDES) pleats(b, 0.7 * s, (Math.PI - 0.55) * s, 0.4, FLOW, COAL, { ...rag, n: 6, seed: s + 2, o: 0.002 }); pleats(b, Math.PI - 0.9, Math.PI + 0.9, 0.38, FLOW, PITCH, { ...rag, n: 5, seed: 6, o: 0.008 }); const Q = pleats(b, -0.3, 0.95, 0.4, FLOW, '#241737', { ...rag, n: 3, seed: 5, o: 0.026 }); pleats(b, -1.0, -0.12, 0.66, FLOW, COAL, { ...rag, tips: 3, tip: 0.2, n: 3, seed: 8, o: 0.018 });
    flame(b, Q, 0.4, 0.13, 0.32, 0.95, '#1c0a45', FLOW, { o: 0.016 }); flame(b, Q, 0.4, 0.08, 0.46, 0.93, '#3c1690', FLOW, { o: 0.02, seed: 2 }); flame(b, Q, 0.41, 0.032, 0.62, 0.9, '#6a38c8', FLOW, { o: 0.024, seed: 4 }); b.add('metal', stick(flat(Q), 0.4, 0.68, gem(0.018, 0.05, 0.01), 0.026), PITCH, FLOW, 0);
    for (const s of SIDES) pleats(b, 0.8 * s, 1.75 * s, 0.6, FLOW, '#281a3b', { ...rag, tips: 4, tip: 0.26, n: 3, seed: 3 * s, o: 0.045 });
    for (const [a0, a1, d] of [[0.15, 1.05, 0.13], [0.35, 1.25, 0.2], [-0.15, -1.05, 0.12]]) { const P = (k, y) => { const a = mix(a0, a1, k), R = hipR(y) + 0.075; return [Math.sin(a) * R, y, Math.cos(a) * R - 0.02]; }; chain(b, [P(0, 1.0), P(0.3, 1.0 - d * 0.8), P(0.65, 1.0 - d), P(1, 0.97)], IRONV, FLOW); }
    const C = drape(b, { col: PITCH, back: PLUM, trim: null, len: 1.05, a1: 1.3, tips: 9, tip: 0.3, seed: 5, fold: 0.016 }), hole = (g, o) => stick(flat(C), 0.5, 0.63, g, o);
    flame(b, C, 0.5, 0.15, 0.3, 0.97, '#1c0a45', BACK, { o: 0.02 }); flame(b, C, 0.5, 0.115, 0.4, 0.93, '#38148a', BACK, { o: 0.024, seed: 3 }); b.add('glow', hole(new THREE.CylinderGeometry(0.082, 0.082, 0.004, 32).rotateX(Math.PI / 2), 0.036), VOID, BACK, 0); b.add('cloth', plain(hole(ball(0.074, 0, 0, 0, 1, 1, 0.22, 16), 0.038)), '#050308', BACK, 0); b.add('glow', hole(hoopY(0.079, 0.0035, 0, 0, TAU, 32), 0.042), HEXV, BACK, 0); for (let i = 0; i < 7; i++) b.add('glow', hole(ball(0.0025, Math.sin(i * 2.4) * 0.045, Math.cos(i * 3.7) * 0.045, 0.012, 1, 1, 0.5, 5), 0.044), '#c9a0ff', BACK, 0);
    chain(b, [C.flat(0.12, 0.1, 0.02), C.flat(0.3, 0.3, 0.022), C.flat(0.5, 0.36, 0.022), C.flat(0.72, 0.28, 0.022), C.flat(0.88, 0.1, 0.02)], IRONV, BACK, 0.03, '!' + HEXV); chain(b, [C.flat(0.3, 0.12, 0.02), C.flat(0.24, 0.3, 0.022), C.flat(0.22, 0.46, 0.022)], IRONV, BACK, 0.026, '!' + HEXV);
    // bulu gelap di lengan atas, kerah kain di punggung
    for (const s of SIDES) { const F = armS(s), A = side(s, 'a'); for (const [y0, r, l] of [[1.37, 0.012, 0.1], [1.33, 0.006, 0.085]]) { const G = (u, v) => F(u * TAU, y0 - v * 0.05, r + 0.022 * v); b.add('cloth', sheet(G, 24, 3, 3, 1), COAL, A, 0.3); for (let i = 0; i < 12; i++) b.add('cloth', stick(G, (i + 0.5) / 12, 0.6, leaf(l * (0.8 + 0.4 * ((i * 0.618) % 1)), 0.016, 0, 0, 0, Math.PI - 0.35), 0.003), i % 3 ? '#2a2136' : PLUM, A, 0.3); } }
    cowl(b, '#231c2c', { r: 0.122, t: 0.03, y: 1.51, dip: 0.055, seed: 4 }); b.raw = false;
  },
  (b) => { mageHands(b, '#19141f'); b.raw = true; for (const s of SIDES) { bracer(b, s, { base: PITCH, ring: '#2a2233', plate: '#2f2640', trim: IRONV, n: 4, spike: 0.05 }); const F = armS(s); for (const y of [0.97, 1.05]) b.add('metal', new THREE.TorusGeometry(0.012, 0.0028, 5, 12).rotateY(0.6 * s).translate(...F(0.6 * s, y, 0.024)), IRONV, side(s, 'f'), 0); } b.raw = false; },
  (b) => { b.raw = true; for (const s of SIDES) boot(b, s, { leather: '#1d1824', sole: '#0b090f', ring: '#332a3f', buckle: IRONV, plate: '#2a2236', trim: IRONV, knee: ['#2a2236', IRONV, 0.08], n: 4 }); b.raw = false; },
  (b) => {
    const h = pole(b, { wood: '#2f2735', grip: '#120e17', ring: '#4a4058', rings: [0.18, 0.4, 0.66] }), Y = 0.24, R = 0.13, D = '#4a3f5a'; h('metal', hoopY(R, 0.013, Y, -1.15, 5.4), D); h('metal', hoopY(R * 0.84, 0.005, Y, 0.4, 5.2), D); for (const [a, l] of [[0.35, 0.12], [1.0, 0.08], [1.65, 0.12], [2.3, 0.07], [-0.4, 0.08], [-1.05, 0.12], [-1.7, 0.08], [-2.35, 0.1]]) h('metal', ray(horn([[0, -0.01, 0], [0.012, l * 0.5, 0], [-0.006, l, 0]], 0.014, 8, 6), a, R, Y), D);
    h('cloth', plain(ball(0.062, 0, Y, 0, 1, 1, 1, 20)), '#07040c', 0); h('glow', hoopY(0.068, 0.0045, Y, 0, TAU, 32), VOID); h('glow', hoopY(0.082, 0.003, 0).rotateX(1.25).rotateZ(0.35).translate(0, Y, 0), HEXV); for (const [x, y, z] of [[0.02, 0.03, 0.053], [-0.03, 0.01, 0.054], [0.005, -0.03, 0.055]]) h('glow', ball(0.004, x, Y + y, z, 1, 1, 1, 6), '#d0a8ff');
    for (const s of SIDES) { h('metal', horn([[0.01 * s, -0.04, 0], [0.06 * s, 0.0, 0], [0.075 * s, 0.07, 0], [0.12 * s, 0.1, 0]], 0.014), D); h('metal', horn([[0.01 * s, -0.07, 0], [0.055 * s, -0.09, 0], [0.06 * s, -0.15, 0]], 0.011), D); } h('metal', gem(0.026, 0.06, 0.026), D); for (const [x, y, a, k] of [[0.2, 0.1, 0.5, 1], [0.17, -0.1, -0.4, 0.8], [-0.19, 0.02, -0.6, 0.7], [0.08, -0.28, 0.4, 0.8]]) h('glow', gem(0.012 * k, 0.03 * k, 0.008).rotateZ(a).translate(x, y, 0), '#7a3ae0'); b.raw = false; tome(b, PITCH, '#5d5270', IRONV);
  },
];
const shine = (set) => set.map((f, i) => (i === 4 ? f : (b) => lit(b, f)));
export const MAGE = { 0: shine(basic), 13: shine(scholar), 14: shine(priestess), 15: shine(frost), 16: shine(voidm) };
