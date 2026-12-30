import * as THREE from 'three';
import { ball, box, cone, loft, plain, slab, leaf, horn, shard } from './shapes.js';
import { COMMON } from './gear.js';
import { GRIP_Y, tresses } from './ranger.js';
import { skirt, tome } from './mage.js';
import { armFlesh, handFlesh, lames, nail } from './flesh.js';

// Senjata Berserker, Archer, dan Mage per set (0 Basic, 1 Duskfang, 2 Jadewind, 3 Infernal, 4 Templar, 5 Crystal).
// Titik genggam tangan: x = ±0.262, y = 0.855, z = 0.02. Senjata memanjang ke +z dari kepalan.
const X = 0.262, Y = 0.855, Z = 0.02, SIDES = [1, -1], TAU = Math.PI * 2;
const rod = (r0, r1, z0, z1, x, y = Y, n = 10) => new THREE.CylinderGeometry(r1, r0, z1 - z0, n).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
const ring = (r, t, x, y, z) => new THREE.TorusGeometry(r, t, 6, 18).translate(x, y, z);
const tube = (pts, r, n = 30, k = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, k);
/** Putar bentuk mengelilingi gagang (sumbu z di tangan x). */
const around = (g, a, x) => g.rotateZ(a).translate(x, Y, 0);

/** Tinju raksasa di dua tangan. Tangan menggantung: buku jari di bawah (-y), punggung tangan di sisi luar, telunjuk di depan (+z). */
const SKIN = '#b5644a', FOOT = -1.0; // FOOT = ujung bawah tongkat dari genggaman
function fists(b, P, set) {
  for (const s of SIDES) {
    const B = s > 0 ? 'hL' : 'hR', x = X * s, bare = set === 0;
    b.add('cloth', handFlesh(s), bare ? SKIN : ['', '#3a2a26', '#4a3a28', '#2c211e', '#5a4636', '#2b3448'][set], B, 0.12);
    if (bare) b.add('cloth', nail(s), '#d9a184', B, 0.1); else b.add('metal', lames(s), set === 4 ? P.hood : P.plate, B, 0.2);
    if (bare) { for (const [y, k, a] of [[0.9, 0.088, 0.12], [0.872, 0.098, -0.14], [0.842, 0.104, 0.1], [0.812, 0.105, -0.1]]) b.add('cloth', new THREE.TorusGeometry(1, 0.17, 6, 20).rotateX(Math.PI / 2).scale(k * 0.94, 0.1, k * 1.12).rotateZ(a).translate(x, y, Z), a > 0 ? '#8d7a60' : P.light, B, 0.2); continue; }
    // pelat punggung tangan dan gelang pergelangan
    b.add('metal', slab((u) => { u.moveTo(-0.1, 0.07); u.quadraticCurveTo(0, 0.11, 0.1, 0.07); u.lineTo(0.105, -0.06); u.quadraticCurveTo(0, -0.1, -0.105, -0.06); }, 0.026, 0.012).rotateY((Math.PI / 2) * s).translate(x + 0.088 * s, 0.85, Z), set === 4 ? P.hood : P.plate, B, 0.35);
    b.add('metal', new THREE.TorusGeometry(0.088, 0.022, 8, 24).rotateX(Math.PI / 2).translate(x, 0.935, Z * 0.6), P.trim, B, 0.2);
    const out = x + 0.112 * s, knuckle = (f) => { for (let i = 0; i < 4; i++) f(x + 0.045 * s, 0.735, Z + 0.084 - i * 0.056, i); };
    if (set === 1) { knuckle((a, y, z) => b.add('metal', cone(0.022, 0.1, 0, 0, 0, Math.PI, 0.25 * s, 6).translate(a, y - 0.03, z), P.blade, B, 0.2)); b.add('glow', ball(0.028, out, 0.855, Z, 0.5, 1, 1, 10), P.glow, B); }
    else if (set === 2) { for (let i = 0; i < 4; i++) b.add('metal', leaf(0.24 - Math.abs(i - 1.5) * 0.03, 0.036, out - 0.012 * s, 0.86, Z + (i - 1.5) * 0.048, 0, 0, -(0.35 + (i % 2) * 0.2) * s), i % 2 ? P.trim : P.blade, B, 0.25); knuckle((a, y, z) => b.add('metal', ball(0.026, a, y, z, 1.1, 0.8, 0.9, 8), P.blade, B, 0.2)); b.add('glow', ball(0.024, out + 0.012 * s, 0.84, Z, 0.5, 1, 1, 10), P.glow, B); }
    else if (set === 3) { knuckle((a, y, z) => b.add('metal', horn([[a, y + 0.02, z], [a + 0.03 * s, y - 0.045, z], [a + 0.01 * s, y - 0.12, z + 0.02]], 0.026), '#c9b79c', B, 0.3)); for (const [y, r] of [[0.89, 0.5], [0.85, -0.5], [0.81, 0.5]]) b.add('glow', box(0.012, 0.012, 0.12, out, y, Z, r), P.glow, B); }
    else if (set === 4) { knuckle((a, y, z) => b.add('metal', box(0.07, 0.036, 0.046, a, y, z, 0, 0, 0.2 * s), P.trim, B, 0.2)); b.add('metal', box(0.014, 0.15, 0.03, out, 0.85, Z), P.trim, B, 0.1); b.add('metal', box(0.014, 0.03, 0.13, out, 0.87, Z), P.trim, B, 0.1); b.add('glow', ball(0.02, out + 0.008 * s, 0.87, Z, 0.6, 1, 1, 10), P.glow, B); }
    else { knuckle((a, y, z, i) => b.add(i % 2 ? 'glow' : 'metal', shard(0.027, 0.15, a, y, z, Math.PI, 0.2 * s), i % 2 ? '#3f9fe0' : P.blade, B, 0.2)); for (let i = 0; i < 3; i++) b.add(i === 1 ? 'glow' : 'metal', shard(0.03, 0.18 - Math.abs(i - 1) * 0.04, out - 0.01 * s, 0.86, Z + (i - 1) * 0.055, (i - 1) * 0.35, -0.75 * s), i === 1 ? '#3f9fe0' : P.blade, B, 0.2); }
  }
}
/** Lengan berotot tanpa lengan baju, ditambah otot leher dan punggung atas. */
export function muscles(b, s, bind, col = SKIN) {
  const m = (r, x, y, z, a, c, d, to) => b.add('cloth', plain(ball(r, x * s, y, z, a, c, d, 16)), col, to, 0.3);
  b.add('cloth', armFlesh(s, col === SKIN ? 1 : 0.92), col, bind, 0.12);
  m(0.075, 0.105, 1.545, -0.03, 1.5, 0.85, 1.05, 'ch'); m(0.07, 0.08, 1.45, -0.075, 1.25, 1.3, 0.8, 'ch'); // otot leher dan punggung atas
}

/** Busur di tangan kiri. Lengannya di sumbu z, punggung busur ke -y (depan saat tangan diluruskan). */
function bow(b, P, set) {
  const B = 'hL', x = X, L = [0.56, 0.62, 0.7, 0.66, 0.68, 0.64][set], mat = set ? 'metal' : 'cloth', col = [P.light, P.trim, P.blade, P.trim, P.trim, P.blade][set];
  b.add('cloth', rod(0.022, 0.022, -0.06, 0.1, x), '#2a1c14', B);
  for (const s of SIDES) {
    const z = (v) => Z + v * s, tip = [x, Y + 0.17, z(L)];
    b.add(mat, tube([[x, Y - 0.005, z(0.04)], [x, Y - 0.05, z(L * 0.3)], [x, Y - 0.01, z(L * 0.65)], [x, Y + 0.11, z(L * 0.9)], tip, [x, Y + 0.17, z(L * 1.12)]], set ? 0.018 : 0.016), col, B, 0.2);
    b.add('metal', ball(0.022, ...tip, 1, 1, 1, 8), P.plate, B);
    const fin = (l, w, v, y, a, c, m = 'metal') => b.add(m, leaf(l, w, 0, 0, 0, a * s).translate(x, y, z(v)), c, B, 0.2);
    if (set === 1) { fin(0.3, 0.05, L * 0.3, Y - 0.06, 2.2, P.blade); fin(0.2, 0.04, L * 0.6, Y - 0.03, 2.0, '#a3141c'); }
    if (set === 2) for (let i = 0; i < 4; i++) fin(0.3 - i * 0.05, 0.035, L * (0.2 + i * 0.2), Y - 0.05 + i * i * 0.012, 1.9 - i * 0.12, i % 2 ? P.light : P.plate);
    if (set === 3) { for (let i = 0; i < 3; i++) b.add('metal', horn([[x, Y - 0.04 + i * 0.01, z(0.14 + i * 0.15)], [x, Y - 0.12, z(0.18 + i * 0.16)], [x, Y - 0.16, z(0.27 + i * 0.17)]], 0.02), '#c9b79c', B); b.add('glow', tube([[x, Y - 0.032, z(0.08)], [x, Y - 0.072, z(0.24)], [x, Y - 0.03, z(0.42)]], 0.008), P.glow, B); }
    if (set === 4) { fin(0.34, 0.055, 0.1, Y - 0.03, 1.9, P.light); fin(0.26, 0.045, 0.22, Y - 0.045, 1.75, P.trim); fin(0.18, 0.04, 0.34, Y - 0.04, 1.6, P.light); }
    if (set === 5) for (let i = 0; i < 4; i++) b.add(i % 2 ? 'glow' : 'metal', shard(0.03, 0.24 - i * 0.03, x, Y - 0.05 + i * i * 0.014, z(L * (0.16 + i * 0.22)), (1.9 - i * 0.1) * s), i % 2 ? '#3f9fe0' : P.blade, B, 0.2);
  }
  if (b.only !== undefined) b.add('glow', rod(0.0035, 0.0035, Z - L, Z + L, x, Y + 0.17, 5), P.glow, B); /* di badan talinya bergerak, lihat bow.js */ if (set) b.add('glow', ball(0.026, x, Y - 0.04, Z, 1, 0.8, 1, 10), P.glow, B);
  // tabung anak panah menyilang di punggung
  const q = (g) => g.rotateZ(0.5).translate(-0.02, 1.36, -0.19); b.add('cloth', q(new THREE.CylinderGeometry(0.062, 0.05, 0.46, 12)), P.dark, 'ch', 0.3); for (const y of [0.2, -0.16]) b.add(set ? 'metal' : 'cloth', q(new THREE.TorusGeometry(0.063, 0.01, 6, 16).rotateX(Math.PI / 2).translate(0, y, 0)), P.trim, 'ch');
  for (let i = 0; i < 6; i++) { const a = i * 1.05, dx = Math.cos(a) * 0.033, dz = Math.sin(a) * 0.033; b.add('cloth', q(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 5).translate(dx, 0.3, dz)), '#8a6a48', 'ch', 0); for (const r of [0, Math.PI / 2]) b.add('cloth', q(new THREE.PlaneGeometry(0.042, 0.09).rotateY(r + a).translate(dx, 0.37, dz)), i % 2 ? P.light : P.trim, 'ch', 0.1); }
}

function staff(b, P, set) {
  const Y = GRIP_Y, around = (g, a, x) => g.rotateZ(a).translate(x, Y, 0), rod = (r0, r1, z0, z1, x) => new THREE.CylinderGeometry(r1, r0, z1 - z0, 12).rotateX(Math.PI / 2).translate(x, Y, (z0 + z1) / 2);
  const B = 'hR', x = -X, H = 0.86, m = set ? 'metal' : 'cloth', col = [P.light, P.plate, P.plate, P.trim, P.trim, P.plate][set], orb = (r, z = H + 0.13) => b.add('glow', ball(r, x, Y, z, 1, 1, 1, 16), set ? P.glow : '#a9d4ff', B);
  b.add(m, rod(0.0125, 0.017, FOOT + 0.04, H, x), col, B, 0.1); b.add('cloth', rod(0.0165, 0.0165, -0.1, 0.13, x), '#2a1c14', B); b.add('metal', cone(0.022, 0.12, 0, 0, 0, 0, 0, 8).rotateX(-Math.PI / 2).translate(x, Y, FOOT), P.plate, B);
  for (const z of [0.18, 0.5, 0.78]) b.add('metal', ring(0.021, 0.007, x, Y, z), P.trim, B);
  const arc = (a, pts, r, c, mt = 'metal') => b.add(mt, around(horn(pts, r, 18, 7), a, x), c, B, 0.2);
  if (set === 0) { for (let i = 0; i < 3; i++) arc((i / 3) * TAU, [[0, 0.01, H - 0.05], [0, 0.09, H + 0.06], [0, 0.085, H + 0.18], [0, 0.03, H + 0.26]], 0.018, P.light, 'cloth'); orb(0.055); }
  else if (set === 1) { for (const s of [0, Math.PI]) { arc(s, [[0, 0.01, H - 0.04], [0, 0.15, H + 0.04], [0, 0.18, H + 0.2], [0, 0.06, H + 0.36]], 0.03, P.trim); arc(s, [[0, 0.02, H - 0.1], [0, 0.12, H - 0.09], [0, 0.17, H - 0.17]], 0.02, P.blade); } orb(0.07, H + 0.16); }
  else if (set === 2) { for (let i = 0; i < 6; i++) b.add('metal', around(leaf(0.32 - (i % 2) * 0.08, 0.05, 0, 0.015, 0, 0.55 + (i % 2) * 0.35).rotateX(Math.PI / 2 - 0.5).translate(0, 0.02, H - 0.02), (i / 6) * TAU, x), i % 2 ? P.trim : P.light, B, 0.2); orb(0.06, H + 0.16); }
  else if (set === 3) { for (let i = 0; i < 4; i++) arc((i / 4) * TAU + 0.4, [[0, 0.02, H - 0.08], [0, 0.13, H], [0, 0.14, H + 0.14], [0, 0.07, H + 0.27]], 0.028, '#c9b79c'); orb(0.08, H + 0.12); b.add('metal', ball(0.045, x, Y, H - 0.04, 1, 1, 1, 8), P.plate, B); }
  else if (set === 4) { b.add('metal', new THREE.TorusGeometry(0.13, 0.016, 8, 30).rotateY(Math.PI / 2).translate(x, Y, H + 0.13), P.trim, B); for (const s of SIDES) for (let i = 0; i < 3; i++) b.add('metal', leaf(0.26 - i * 0.05, 0.034, 0, 0, 0, (0.75 + i * 0.4) * s).translate(x, Y + s * 0.12, H + 0.08 - i * 0.04), i % 2 ? P.trim : P.light, B, 0.2); for (let i = 0; i < 4; i++) b.add('metal', cone(0.014, 0.1, 0, 0.18, 0, 0, 0, 6).rotateX((i / 4) * TAU + Math.PI / 4).translate(x, Y, H + 0.13), P.trim, B); orb(0.06); }
  else { b.add('glow', shard(0.055, 0.34, x, Y, H + 0.03, Math.PI / 2), P.glow, B); for (let i = 0; i < 5; i++) b.add('metal', around(shard(0.032, 0.24, 0, 0.045, H + 0.02, Math.PI / 2 - 0.45), (i / 5) * TAU, x), P.blade, B, 0.2); }
  tome(b, set ? P.main : '#4d3526', '#d9ccae', set ? P.trim : '#7d7a76');
}
export const WEAPONS = { tank: fists, archer: bow, mage: staff };
/** Sisi belakang dan depan tinju relatif ke tulang tangan, untuk jejak pukulan. */
export const FIST_CUT = [[-0.13, -0.05], [0.17, -0.18]];

/** Badan khas kelas: jubah Mage, rok pendek Archer, pelat lutut Berserker, dan rambut panjang untuk yang perempuan. */
export function extras(b, P, cls, gear) {
  if (cls === 'tank') {
    if (gear[3] < COMMON) for (const s of SIDES) { b.add('metal', loft([[0.44, 0.07, 0.075, 0.11 * s, 0.01], [0.52, 0.08, 0.09, 0.11 * s, 0.015], [0.6, 0.066, 0.07, 0.108 * s, 0.01]], 12), P.plate, s > 0 ? 'kL' : 'kR', 0.3); }
    if (gear[1] >= COMMON) return;
    b.add('metal', loft([[0.96, 0.17, 0.135], [1.0, 0.175, 0.138], [1.05, 0.165, 0.13]], 18), P.dark, 'hp', 0.2); b.add('metal', ball(0.06, 0, 1.0, 0.13, 1, 1, 0.5, 12), P.trim, 'hp', 0.2); return;
  }
  if (cls === 'archer') { const own = (q) => !q || q >= COMMON; if (!own(gear[0])) tresses(b, { hood: true, thick: own(gear[1]) ? 0.03 : 0.02 }); if (own(gear[1])) return; }
  if (cls === 'mage') {
    const own = (q) => !q || q >= COMMON; if (!own(gear[0])) tresses(b, { hood: true, thick: own(gear[1]) ? 0.045 : 0.02, end: 1.2 }); if (own(gear[1])) return; skirt(b, P.main, P.light, P.trim);
    b.add('metal', loft([[1.0, 0.152, 0.122], [1.025, 0.156, 0.126], [1.06, 0.146, 0.116]], 20), P.trim, 'hp', 0.2); return;
  }
  // rok: empat panel yang mengikuti paha
  const y1 = 0.66, n = 9, panel = (a0, a1, bind, c, o = 0) => {
    const rows = 5, p = [], uv = [], ix = []; for (let r = 0; r <= rows; r++) for (let i = 0; i < n; i++) { const v = r / rows, u = i / (n - 1), a = a0 + (a1 - a0) * u, R = 0.15 + 0.11 * Math.pow(v, 0.8) + o, dip = 0.09 * (1 - Math.abs(u * 2 - 1)); p.push(Math.sin(a) * R * 1.02, 1.03 - v * (1.03 - y1 + dip), Math.cos(a) * (R - 0.02)); uv.push(u * 2, v * 6); if (r && i) { const k = r * n + i; ix.push(k, k - n, k - 1, k - 1, k - n, k - n - 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); b.add('cloth', g, c, bind, 0.4);
  };
  const q = Math.PI / 4; panel(-q * 1.05, q * 1.05, 'fF', P.main, 0.012); panel(Math.PI - q * 1.1, Math.PI + q * 1.1, 'fB', P.main, 0.012); panel(q * 0.9, Math.PI - q * 0.9, 'tL', P.dark); panel(-Math.PI + q * 0.9, -q * 0.9, 'tR', P.dark);
  b.add('metal', loft([[1.0, 0.152, 0.122], [1.025, 0.156, 0.126], [1.06, 0.146, 0.116]], 20), P.trim, 'hp', 0.2);
}
