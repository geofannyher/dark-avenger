import * as THREE from 'three';
import { mageHands } from './mage.js';
import { face, fistsOn, GRIP_Y, hands } from './ranger.js';
import { loft, ball, box, plain, cone, flap, seam, dense, front, slab, leaf, horn, shard, cape, folds } from './shapes.js';

// Bentuk tiap item per set: 0 Basic, 1 Duskfang, 2 Jadewind, 3 Infernal, 4 Templar, 5 Crystal. Set 6 sampai 8 khusus Berserker (brute.js), 9 sampai 12 khusus Archer (ranger.js).
export const PALETTES = [
  { main: '#5b5249', dark: '#37322e', boot: '#241c17', light: '#6f5e4b', hood: '#6d6153', trim: '#54493d', blade: '#7b7f88', edge: '#c3c7ce', glow: '#ffffff', plate: '#7d7a76' },
  { main: '#4a4f60', dark: '#2a2833', boot: '#1c1411', light: '#a8643a', hood: '#c79f6e', trim: '#dd8234', blade: '#e4dccb', edge: '#fffaf0', glow: '#ff4a2a', plate: '#d9a441' },
  { main: '#1f5a50', dark: '#12302f', boot: '#0f2624', light: '#2f9a80', hood: '#23806c', trim: '#c9a24a', blade: '#2fa58c', edge: '#c8ffe9', glow: '#4affc0', plate: '#b98a3c' },
  { main: '#5a1f1c', dark: '#241213', boot: '#1d1011', light: '#8c2a1e', hood: '#7a1f1a', trim: '#3a3336', blade: '#7d3f2c', edge: '#e6cdb8', glow: '#ff6a1a', plate: '#6b6468' },
  { main: '#d9d2c2', dark: '#4a4348', boot: '#3b3336', light: '#efe8d8', hood: '#e2ddd2', trim: '#d9a632', blade: '#eceae6', edge: '#ffffff', glow: '#ffd76a', plate: '#e0b040' },
  { main: '#2e3f7a', dark: '#1a2244', boot: '#161c38', light: '#5b7fd0', hood: '#3a55a6', trim: '#c9d6f2', blade: '#a9d8ff', edge: '#f2fbff', glow: '#7ad4ff', plate: '#cfd9ee' },
  { main: '#ece6d8', dark: '#4a4340', boot: '#3a3330', light: '#efe8d8', hood: '#cfcac0', trim: '#d59a2e', blade: '#ece6d8', edge: '#ffffff', glow: '#ffcf5a', plate: '#d59a2e' },
  { main: '#4b588c', dark: '#3a4268', boot: '#262a38', light: '#a595e6', hood: '#a3b8e4', trim: '#b3bccd', blade: '#8fd0ff', edge: '#e6f6ff', glow: '#a98bff', plate: '#596079' },
  { main: '#a02018', dark: '#241a18', boot: '#2b2221', light: '#a02018', hood: '#a02018', trim: '#55423c', blade: '#55423c', edge: '#ff8a3a', glow: '#ff5a12', plate: '#3b302e' },
  { main: '#4c5a24', dark: '#33271d', boot: '#3f3024', light: '#64742e', hood: '#4c5a24', trim: '#a59a55', blade: '#4a3420', edge: '#d8d6b0', glow: '#c6e070', plate: '#a08a5a' },
  { main: '#1c2748', dark: '#1a213c', boot: '#20294a', light: '#d2d5dd', hood: '#d2d5dd', trim: '#c0c7d6', blade: '#aeb6c6', edge: '#ffffff', glow: '#8fd4ff', plate: '#c0c7d6' },
  { main: '#241d2d', dark: '#211a2a', boot: '#231c2c', light: '#54308a', hood: '#241d2d', trim: '#7f7692', blade: '#2a2233', edge: '#d8c2ff', glow: '#b06bff', plate: '#7f7692' },
  { main: '#8c1c16', dark: '#2b1d19', boot: '#38231c', light: '#a3281e', hood: '#8c1c16', trim: '#d39d3e', blade: '#4a2418', edge: '#ffe2a0', glow: '#ff9a3a', plate: '#d39d3e' },
  { main: '#1d2a55', dark: '#141c3a', boot: '#2b221f', light: '#d9d0bd', hood: '#1d2a55', trim: '#c99a45', blade: '#c99a45', edge: '#ffffff', glow: '#57b8ff', plate: '#c99a45' },
  { main: '#e4dccb', dark: '#3a2c26', boot: '#4a382f', light: '#e4dccb', hood: '#e4dccb', trim: '#d6a544', blade: '#d6a544', edge: '#ffffff', glow: '#ffd98a', plate: '#d6a544' },
  { main: '#1f2c5e', dark: '#151d40', boot: '#232e58', light: '#8cc4f0', hood: '#1f2c5e', trim: '#b8c4dc', blade: '#b8c4dc', edge: '#ffffff', glow: '#6fc4ff', plate: '#b8c4dc' },
  { main: '#1f1a26', dark: '#17131d', boot: '#1d1824', light: '#3a2350', hood: '#1f1a26', trim: '#6d6480', blade: '#6d6480', edge: '#ffffff', glow: '#a45cff', plate: '#6d6480' },
];
const TORSO = ['ch', 1.3, 0.08, 'sp', 1.08, 0.07, 'hp'], CAPE = ['ch', 1.22, 0.16, 'fB'], WRAP = '#4a352b';
const side = (s, n) => n + (s > 0 ? 'L' : 'R'), SIDES = [1, -1];

// ---------- 0: tudung ----------
const FACE = { y: 1.725, w: 0.08, h: 0.108 };
export function hood(b, P, set) {
  const metal = set === 4, H = metal ? 'metal' : 'cloth', nov = !set && b.cls === 'assassin'; if (nov) P = { ...P, hood: '#37302e' };
  const rings = nov ? [[1.55, 0.088, 0.092, 0, -0.006], [1.63, 0.104, 0.116, 0, -0.012], [1.71, 0.113, 0.134, 0, -0.016], [1.79, 0.106, 0.136, 0, -0.022], [1.85, 0.082, 0.12, 0, -0.03], [1.9, 0.046, 0.086, 0, -0.042], [1.932, 0.01, 0.028, 0, -0.07]] : [[1.54, 0.1, 0.1, 0, -0.012], [1.62, 0.12, 0.123, 0, -0.014], [1.71, 0.131, 0.14, 0, -0.018], [1.785, 0.126, 0.14, 0, -0.026], [1.845, 0.104, 0.124, 0, -0.04], [1.888, 0.066, 0.092, 0, -0.062], [1.908, 0.02, 0.04, 0, -0.098]];
  const E = nov ? 1.55 : 2, FY = nov ? 1.728 : FACE.y, FH = nov ? 0.135 : FACE.h, bow = (v) => Math.sign(v) * Math.abs(v) ** (2 / E); // E < 2: bukaan muka meruncing di atas
  const fine = dense(rings, 40), shell = loft(fine, 48), sp = shell.attributes.position, keep = [];
  for (let i = 0; i < shell.index.count; i += 3) {
    const v = [0, 1, 2].map((k) => shell.index.getX(i + k)), m = (f) => v.reduce((n, q) => n + sp[f](q), 0) / 3;
    if (m('getZ') < 0 || Math.abs(m('getX') / FACE.w) ** E + Math.abs((m('getY') - FY) / FH) ** E > 1) keep.push(...v);
  }
  shell.setIndex(keep); b.add(H, shell, P.hood, 'hd', 0.4);
  const rim = (k, o, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return front(fine, bow(Math.cos(a)) * FACE.w * k, FY + bow(Math.sin(a)) * FH * k, o); }), true), 56, r, 6, true);
  b.add(H, rim(1.02, 0.001, set || nov ? 0.0075 : 0.0055), set ? P.trim : nov ? LEATHER : P.hood, 'hd', 0.3); if (set) b.add('cloth', rim(0.93, -0.004, 0.005), P.light, 'hd', 0.2);
  if (!metal) for (const s of SIDES) { b.add('cloth', seam(rings, 0.3 * s, 4, 6, 0.005), WRAP, 'hd', 0); b.add('cloth', seam(rings, Math.PI - 0.3 * s, 1, 6, 0.005), WRAP, 'hd', 0); }
  // wajah
  if (b.fem) face(b); else b.add('cloth', plain(ball(0.1, 0, 1.728, 0.004, 0.98, 1.25, 0.84, 14)), '#120c0a', 'hd', 0); if (set > 5) return; // set khusus mengisi wajahnya sendiri
  if (!b.fem) {
  b.add('cloth', plain(ball(0.07, 0, 1.722, 0.036, 0.94, 1.4, 0.92, 16)), nov ? '#7a5342' : '#a4553c', 'hd', 0.3);
  b.add('cloth', plain(ball(0.07, 0, 1.75, 0.04, 0.95, 0.36, 0.92, 16)), set === 3 ? '#1a0c0a' : nov ? '#7a5342' : '#e9dfcf', 'hd', 0);
  if (nov) { b.add('cloth', plain(ball(0.076, 0, 1.69, 0.037, 0.97, 1.02, 0.98, 18)), '#1d1918', 'hd', 0.3); b.add('cloth', plain(ball(0.017, 0, 1.718, 0.0965, 0.8, 1.35, 0.85, 10)), '#1d1918', 'hd', 0.2); for (const s of SIDES) b.add('cloth', plain(ball(0.0085, 0.027 * s, 1.752, 0.103, 1.4, 0.7, 0.5, 8)), '#e8dccb', 'hd', 0); }
  if (!nov) b.add('cloth', plain(cone(0.013, 0.05, 0, 1.725, 0.102, 0.12, 0, 5)), '#a4553c', 'hd', 0);
  for (const s of SIDES) b.add(set === 3 || set === 5 ? 'glow' : 'cloth', box(0.032, 0.011, 0.012, 0.026 * s, 1.752, 0.1, 0, 0.35 * s, 0.22 * s), set === 3 || set === 5 ? P.glow : '#1a0f0c', 'hd', 0);
  }
  if (!b.fem) {
  const scarf = [[1.57, 0.06, 0.05, 0, 0.05], [1.61, 0.084, 0.07, 0, 0.056], [1.65, 0.082, 0.07, 0, 0.064], [1.668, 0.06, 0.055, 0, 0.062]];
  if (!nov) b.add(set >= 3 ? 'metal' : 'cloth', loft(scarf, 14), set === 3 ? P.plate : P.hood, 'hd', 0.5);
  }
  if (nov) b.add('cloth', folds([[1.415, 0.165, 0.13, 0, 0.006], [1.45, 0.178, 0.14, 0, 0.008], [1.495, 0.158, 0.132, 0, 0.008], [1.535, 0.118, 0.115, 0, 0.006], [1.58, 0.094, 0.102, 0, 0.002], [1.61, 0.09, 0.1]], 26, 20, 0.05, 2.2, 1, 40), P.hood, 'ch', 0.5);
  else b.add('cloth', loft([[1.46, 0.1, 0.125, 0, 0.012], [1.5, 0.152, 0.132, 0, 0.006], [1.54, 0.138, 0.124, 0, 0.002], [1.59, 0.1, 0.1]], 18), P.hood, 'ch', 0.55);

  if (set === 1) { // mahkota rantai emas dan taring di belakang
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.27; b.add('metal', ball(0.011, Math.sin(a) * 0.128, 1.838 - Math.cos(a) * 0.012, Math.cos(a) * 0.137 - 0.028, 1, 1, 1, 6), P.plate, 'hd', 0.2); }
    b.add('metal', leaf(0.085, 0.03, 0, 1.775 + 0.1, 0.1, Math.PI - 0.25), P.plate, 'hd', 0.2); b.add('glow', ball(0.013, 0, 1.838, 0.117, 1, 1.3, 0.6, 8), P.glow, 'hd');
    for (const s of SIDES) for (let i = 0; i < 2; i++) b.add('metal', horn([[0.1 * s, 1.84 - i * 0.07, -0.08], [0.15 * s, 1.87 - i * 0.07, -0.16], [0.15 * s, 1.95 - i * 0.07, -0.24 + i * 0.03]], 0.017 - i * 0.003), P.trim, 'hd', 0.3);
  } else if (set === 2) { // jambul bulu tersapu ke belakang, paruh di dahi
    for (const s of SIDES) for (let i = 0; i < 4; i++) b.add(i % 2 ? 'metal' : 'cloth', leaf(0.3 - i * 0.045, 0.034, (0.085 + i * 0.013) * s, 1.86 - i * 0.05, -0.04, -1.05 - i * 0.12, 0, -(0.2 + i * 0.2) * s), i % 2 ? P.trim : P.light, 'hd', 0.4);
    b.add('cloth', leaf(0.34, 0.04, 0, 1.885, -0.03, -0.95), P.light, 'hd', 0.4); b.add('metal', leaf(0.13, 0.045, 0, 1.885, 0.07, 1.95), P.trim, 'hd', 0.3); b.add('glow', ball(0.012, 0, 1.862, 0.115, 1, 1, 0.6, 8), P.glow, 'hd');
  } else if (set === 3) { // tanduk iblis dan rahang besi bertaring
    for (const s of SIDES) {
      b.add('metal', horn([[0.09 * s, 1.83, 0.0], [0.19 * s, 1.87, 0.02], [0.26 * s, 1.97, 0.03], [0.23 * s, 2.13, 0.05]], 0.036, 18, 8), '#c9b79c', 'hd', 0.6); b.add('metal', new THREE.TorusGeometry(0.036, 0.009, 5, 12).rotateY(Math.PI / 2).rotateZ(0.35 * s).translate(0.105 * s, 1.836, 0.001), P.plate, 'hd', 0);
      b.add('metal', horn([[0.1 * s, 1.72, -0.05], [0.17 * s, 1.72, -0.09], [0.22 * s, 1.78, -0.12]], 0.02), '#c9b79c', 'hd', 0.5);
    }
    if (!b.fem) for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.024; b.add('metal', cone(0.009, 0.045, x, 1.682, 0.128 - x * x * 4, 0.12, 0, 5), '#e9dcc4', 'hd', 0); }
  } else if (set === 4) { // helm bersayap dengan jambul emas
    b.add('metal', slab((q) => { q.moveTo(0.11, 1.86); q.quadraticCurveTo(0.08, 2.05, -0.1, 2.06); q.quadraticCurveTo(-0.29, 2.01, -0.27, 1.68); q.quadraticCurveTo(-0.21, 1.86, -0.1, 1.885); }, 0.014, 0.006).rotateY(-Math.PI / 2), P.trim, 'hd', 0.3);
    b.add('metal', box(0.19, 0.03, 0.03, 0, 1.808, 0.106), P.trim, 'hd', 0.2); b.add('metal', box(0.02, 0.12, 0.022, 0, 1.745, 0.122), P.trim, 'hd', 0.2); b.add('glow', ball(0.013, 0, 1.81, 0.124, 1, 1, 0.6, 8), P.glow, 'hd');
    for (const s of SIDES) { b.add('metal', box(0.052, 0.1, 0.014, 0.064 * s, 1.675, 0.1, 0, 0.7 * s, 0.12 * s), P.hood, 'hd', 0.3); for (let i = 0; i < 4; i++) b.add('metal', leaf(0.27 - i * 0.045, 0.03, 0.128 * s, 1.77 - i * 0.026, -0.01 - i * 0.012, -0.55 - i * 0.18, 0, -(0.3 + i * 0.26) * s), i % 2 ? P.trim : P.light, 'hd', 0.3); }
  } else if (set === 5) { // mahkota kristal
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36, h = 0.25 - Math.abs(i - 4) * 0.032; b.add(i % 2 ? 'glow' : 'metal', shard(0.022 - Math.abs(i - 4) * 0.002, h * (i % 2 ? 0.72 : 1), Math.sin(a) * 0.115, 1.8 + Math.cos(a) * 0.075, -0.05, -0.3, -a * 0.75), i % 2 ? '#3f9fe0' : P.blade, 'hd', 0.25); }
    b.add('metal', leaf(0.09, 0.03, 0, 1.88, 0.098, Math.PI - 0.25), P.plate, 'hd', 0.2); b.add('glow', shard(0.014, 0.05, 0, 1.83, 0.122, 0.1), P.glow, 'hd');
  }
}

// ---------- 1: rompi ----------
const VEST = [[1.08, 0.136, 0.104], [1.16, 0.134, 0.104], [1.26, 0.152, 0.113], [1.36, 0.184, 0.128], [1.45, 0.2, 0.13], [1.52, 0.17, 0.108]];
export const at = (y) => { let i = 0; while (i < VEST.length - 2 && VEST[i + 1][0] < y) i++; const [a, c] = [VEST[i], VEST[i + 1]], t = (y - a[0]) / (c[0] - a[0]); return [a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t]; };
const PAD = [[1.37, 0.112, 0.128, 0.268], [1.41, 0.112, 0.13, 0.26], [1.48, 0.1, 0.116, 0.242], [1.545, 0.072, 0.084, 0.212], [1.585, 0.025, 0.035, 0.18]];
function pad(b, s, mat, col, trim, k = 1, dy = 0) {
  const A = side(s, 'a'), R = PAD.map(([y, x, z, c]) => [y + dy, x * k, z * k, (c + (k - 1) * 0.05) * s]);
  b.add(mat, loft(R, 16), col, A, 0.55); b.add(mat, new THREE.TorusGeometry(1, 0.075, 6, 24).rotateX(Math.PI / 2).scale(0.114 * k, 0.114, 0.13 * k).translate((0.267 + (k - 1) * 0.05) * s, 1.376 + dy, 0), trim, A, 0); return R;
}
const LEATHER = '#4b3528', HIDE = '#2f2824', IRON = '#8a8078', NOVICE = '#332b29';
/** Sabuk melingkar miring dengan gesper. tilt = miring kiri-kanan. */
function strap(b, y, tilt, x, z, h, bind, buckle, col = LEATHER) {
  const g = loft([[y - h, x - 0.004, z - 0.004], [y - h * 0.8, x + 0.004, z + 0.004], [y + h * 0.8, x + 0.004, z + 0.004], [y + h, x - 0.004, z - 0.004]], 28), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getX(i) * tilt); g.computeVertexNormals(); b.add('cloth', g, col, bind, 0.35);
  if (buckle !== undefined) { const a = buckle, X = Math.sin(a) * (x + 0.008), Z = Math.cos(a) * (z + 0.008), m = (q) => q.rotateY(a).translate(X, y + X * tilt, Z); b.add('metal', m(new THREE.TorusGeometry(h * 1.25, 0.0055, 4, 4).rotateZ(Math.PI / 4)), IRON, bind, 0); b.add('metal', m(box(0.006, h * 1.9, 0.008, 0, 0, 0.003, 0, 0, 1.45)), IRON, bind, 0); }
}
/** Panel rok kulit: melengkung mengikuti pinggul, tepinya dijahit, ujungnya miring. */
function panel(b, a, w, len, slant, bind, col, y = 1.0) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 10), p = g.attributes.position, e = new THREE.PlaneGeometry(1, 1, 8, 10), q = e.attributes.position;
  for (const [P, o, k] of [[p, 0.006, 0.93], [q, 0, 1]]) for (let i = 0; i < P.count; i++) { const u = P.getX(i) * 2 * k, v = 0.5 - P.getY(i), t = a + u * w * (1 + v * 0.12), f = 1 + v * 0.42, L = len * (k < 1 ? 0.965 : 1) + slant * u; P.setXYZ(i, Math.sin(t) * (0.15 + o) * f, y - v * L, Math.cos(t) * (0.122 + o) * f + 0.012 * Math.sin(u * 5 + a * 3) * v); }
  g.computeVertexNormals(); e.computeVertexNormals(); b.add('cloth', e, LEATHER, bind, 0.2); b.add('cloth', g, col, bind, 0.4);
}
function novice(b, P) {
  const lay = (y, o) => { const [x, z] = at(y); return [y, x + o, z + o]; };
  b.add('cloth', loft(dense(VEST, 20), 28), NOVICE, TORSO, 0.4); // rompi kulit: dada terpisah dari perut oleh jahitan
  b.add('cloth', loft([lay(1.27, 0.002), lay(1.285, 0.011), lay(1.37, 0.013), lay(1.45, 0.011), lay(1.51, 0.002)], 28), HIDE, TORSO, 0.45);
  for (const a of [0, 0.62, -0.62, Math.PI]) b.add('cloth', seam(VEST.map(([y, x, z]) => [y, x + 0.007, z + 0.007]), a, 0, 3, 0.0042), LEATHER, TORSO, 0);
  for (let i = 0; i < 4; i++) b.add('metal', ball(0.0075, 0.03, 1.13 + i * 0.038, at(1.13 + i * 0.038)[1] + 0.006, 1, 1, 0.6, 6), IRON, TORSO, 0);
  // selempang dada menyilang dan tali kedua yang mendatar
  const sash = new THREE.TorusGeometry(1, 0.045, 5, 44).rotateX(Math.PI / 2).scale(0.224, 0.52, 0.158).rotateZ(0.82).translate(0.004, 1.315, 0); b.add('cloth', sash, LEATHER, TORSO, 0.25);
  b.add('metal', new THREE.TorusGeometry(0.026, 0.0055, 4, 4).rotateY(0.3).translate(0.074, 1.392, 0.146), IRON, 'ch', 0); strap(b, 1.425, 0.05, 0.212, 0.143, 0.013, 'ch');
  // dua sabuk: satu lurus, satu menggantung miring di pinggul
  strap(b, 1.055, 0, 0.142, 0.112, 0.024, 'hp', 0.12); strap(b, 0.985, -0.22, 0.158, 0.126, 0.018, 'hp', -0.55);
  b.add('metal', slab((q) => { q.moveTo(0, 0.036); q.lineTo(0.027, 0); q.lineTo(0, -0.036); q.lineTo(-0.027, 0); }, 0.008, 0.004).translate(0, 1.055, 0.126), IRON, 'hp', 0.4);
  b.add('cloth', box(0.06, 0.075, 0.04, -0.15, 0.965, 0.045, 0, -1.1, 0.1), LEATHER, 'hp', 0.4); // kantong kecil
  // rok kulit berlapis: depan, belakang, dan dua sisi yang ikut paha
  panel(b, 0, 0.5, 0.36, 0.045, 'fF', NOVICE); panel(b, Math.PI, 0.62, 0.38, 0.03, 'fB', NOVICE); for (const s of SIDES) { panel(b, 0.98 * s, 0.42, s > 0 ? 0.34 : 0.27, 0.035 * s, side(s, 't'), HIDE, 1.005); panel(b, 1.95 * s, 0.5, 0.3, -0.03 * s, side(s, 't'), NOVICE, 1.0); }
  // jubah panjang polos dengan ujung robek
  const fine = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 4, u.getY(i) * 7); return g; };
  b.add('cloth', fine(cape(0.165, 0.31, 1.0, 1.51, -0.15, 0.2, 5)), LEATHER, CAPE, 0.2); b.add('cloth', fine(cape(0.155, 0.296, 0.97, 1.51, -0.159, 0.195, 5)), '#262122', CAPE, 0.5);
  for (const s of SIDES) { // pelindung bahu kulit dua lapis
    // tiga lempeng tipis menumpuk ke bawah, mengikuti lengkung bahu
    const A = side(s, 'a'); [[1.352, 0.078, NOVICE], [1.396, 0.084, HIDE], [1.44, 0.087, NOVICE]].forEach(([y, k, c]) => { const X = (0.215 + (1.5 - y) * 0.075) * s; b.add('cloth', loft(dense([[y, k, k * 1.12, X + 0.006 * s], [y + 0.035, k * 0.99, k * 1.1, X + 0.003 * s], [y + 0.085, k * 0.72, k * 0.86, X - 0.012 * s], [y + 0.112, k * 0.3, k * 0.4, X - 0.028 * s]], 10), 20), c, A, 0.6); b.add('cloth', new THREE.TorusGeometry(1, 0.045, 5, 28).rotateX(Math.PI / 2).scale(k, k, k * 1.12).translate(X + 0.006 * s, y, 0), LEATHER, A, 0); });
    b.add('metal', ball(0.009, 0.226 * s, 1.468, 0.092, 1, 1, 0.6, 7), IRON, A, 0);
  }
}
function vest(b, P, set) {
  if (!set && b.cls === 'assassin') { novice(b, P); return; }
  b.add('cloth', loft(VEST, 18), P.main, TORSO, 0.4);
  for (let i = 0; i < 7; i++) {
    const y = 1.085 + i * 0.041, r = (d, o) => { const [x, z] = at(y + d); return [y + d, x + o, z + o]; }, g = loft([r(0, 0), r(0.004, 0.005), r(0.034, 0.005), r(0.041, 0.001)], 18), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + p.getX(k) * (i % 2 ? 0.07 : -0.05)); g.computeVertexNormals(); b.add('cloth', g, i % 2 ? P.main : P.dark, TORSO, 0.3);
  }
  const shellAt = (y, o) => { const [x, z] = at(y); return [y, x + o, z + o]; };
  if (set < 3 || set === 5) {
    b.add('cloth', seam(VEST.map(([y, x, z]) => [y, x + 0.012, z + 0.012]), 0, 0, 4, 0.008), WRAP, TORSO, 0);
    for (let i = 0; i < 7; i++) { const y = 1.12 + i * 0.045; b.add(set ? 'metal' : 'cloth', box(0.045, 0.007, 0.01, 0, y, at(y)[1] + 0.018, 0, 0, i % 2 ? 0.3 : -0.3), set ? P.trim : WRAP, TORSO, 0); }
  }
  // sabuk
  b.add(set ? 'metal' : 'cloth', loft([[0.985, 0.155, 0.122], [0.995, 0.162, 0.129], [1.065, 0.156, 0.125], [1.075, 0.148, 0.117]], 20), set ? P.plate : WRAP, 'hp', 0.5);
  if (set) for (let i = 0; i < 14; i++) { const a = 0.55 + (i / 13) * (Math.PI * 2 - 1.1); b.add('metal', box(0.008, 0.074, 0.01, Math.sin(a) * 0.16, 1.03, Math.cos(a) * 0.128, 0, a), '#3c3f48', 'hp', 0); }
  b.add('metal', box(set ? 0.11 : 0.07, set ? 0.092 : 0.06, 0.026, 0, 1.03, 0.13), P.plate, 'hp', 0.5);
  if (set) b.add(set === 1 ? 'metal' : 'glow', ball(0.03, 0, 1.03, 0.142, 1, 1, 0.4, 10), set === 1 ? '#fff0c8' : P.glow, 'hp', 0.4);
  // Basic: jubah kain pendek yang polos
  if (!set) { b.add('cloth', cape(0.17, 0.36, 0.92, 1.5, -0.165, 0.16, 5), '#6b4c38', CAPE, 0.2); b.add('cloth', cape(0.16, 0.34, 0.89, 1.5, -0.174, 0.15, 5), '#8a6a50', CAPE, 0.45); }
  // juntai depan dan belakang
  for (const [B, z, w, l, t] of set ? [['fF', 0.128, 0.09, 0.3, 0.27], ['fB', -0.128, 0.13, 0.36, 0.17]] : [['fF', 0.128, 0.085, 0.3, 0.02], ['fB', -0.128, 0.12, 0.32, 0.02]]) {
    const q = Math.sign(z); b.add('cloth', flap(w + 0.012, l + 0.02, 1.0, z - q * 0.004, t + 0.015), P.trim, B, 0.2); b.add('cloth', flap(w - 0.014, l - 0.022, 1.0, z + q * 0.004, t - 0.025), P.main, B, 0.45);
  }
  if (set) for (const [x, y, r] of [[-0.022, 0.72, 0.5], [0.018, 0.7, -0.45], [-0.006, 0.64, 0.4], [0.03, 0.76, 0.5]]) b.add('metal', box(0.009, 0.075, 0.006, x, y, 0.128 + (1 - y) * 0.135, -0.1, 0, r), P.trim, 'fF', 0);

  if (set === 0) { // tali kulit menyilang
    b.add('cloth', new THREE.TorusGeometry(1, 0.07, 5, 30).rotateX(Math.PI / 2).scale(0.215, 0.24, 0.152).rotateZ(0.8).translate(0, 1.3, 0), P.light, TORSO, 0.2);
  } else if (set === 1) {
    for (const s of SIDES) { b.add('metal', new THREE.TorusGeometry(0.027, 0.007, 5, 14, 5).rotateZ(s > 0 ? 0.6 : 3).rotateY(0.3 * s).translate(0.05 * s, 1.405, 0.143), P.plate, 'ch', 0); b.add('metal', box(0.055, 0.009, 0.01, 0.1 * s, 1.425, 0.126, 0, 0.5 * s, 0.4 * s), P.plate, 'ch', 0); }
    b.add('cloth', cape(0.15, 0.27, 0.62, 1.5, -0.128, 0.24, 5), P.trim, CAPE, 0.3); b.add('cloth', cape(0.14, 0.25, 0.58, 1.5, -0.136, 0.24, 5), P.dark, CAPE, 0.4);
  } else if (set === 2) { // dada bersisik daun dan pita panjang di punggung
    for (let r = 0; r < 3; r++) for (let i = -2 + (r % 2) * 0.5; i <= 2; i++) { const y = 1.47 - r * 0.055, a = i * 0.33, [x, z] = at(Math.min(1.5, y)); b.add('metal', leaf(0.085, 0.034, Math.sin(a) * (x + 0.012), y, Math.cos(a) * (z + 0.014), Math.PI + 0.12, 0, 0), r % 2 ? P.trim : P.light, 'ch', 0.4); }
    for (const s of SIDES) { const m = (g) => g.translate(0.085 * s, 0, 0); b.add('cloth', m(cape(0.05, 0.075, 0.95, 1.46, -0.13, 0.16, 1)), P.trim, CAPE, 0.3); b.add('cloth', m(cape(0.04, 0.062, 0.93, 1.46, -0.138, 0.15, 1)), P.light, CAPE, 0.4); }
  } else if (set === 3) { // pelat besi retak menyala, duri di punggung
    b.add('metal', loft([shellAt(1.27, 0.006), shellAt(1.29, 0.02), shellAt(1.4, 0.022), shellAt(1.49, 0.014)], 20), P.trim, 'ch', 0.5);
    for (const [x, y, l, r] of [[-0.06, 1.42, 0.09, 0.6], [-0.02, 1.37, 0.08, -0.5], [0.04, 1.4, 0.1, 0.35], [0.08, 1.35, 0.07, -0.7], [0.0, 1.32, 0.06, 1.2]]) b.add('glow', box(0.007, l, 0.008, x, y, at(y)[1] + 0.024 - x * x * 1.6, 0, x * 1.5, r), P.glow, 'ch');
    for (let i = 0; i < 4; i++) { const y = 1.48 - i * 0.1; b.add('metal', horn([[0, y, -0.12], [0, y + 0.03, -0.2], [0, y + 0.11, -0.25 + i * 0.012]], 0.028 - i * 0.003), '#c9b79c', y > 1.25 ? 'ch' : 'sp', 0.5); }
  } else if (set === 4) { // zirah dada berlambang matahari, jubah penuh
    b.add('metal', loft([shellAt(1.2, 0.006), shellAt(1.22, 0.018), shellAt(1.36, 0.024), shellAt(1.45, 0.022), shellAt(1.51, 0.012)], 22), P.hood, TORSO, 0.45);
    for (const y of [1.215, 1.5]) { const [x, z] = at(y); b.add('metal', new THREE.TorusGeometry(1, 0.06, 6, 30).rotateX(Math.PI / 2).scale(x + 0.018, 0.13, z + 0.018).translate(0, y, 0), P.trim, TORSO, 0); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.add('metal', leaf(i % 2 ? 0.055 : 0.085, 0.015, Math.sin(a) * 0.022, 1.385 + Math.cos(a) * 0.022, 0.157, 0, 0, -a), P.trim, 'ch', 0); } b.add('glow', ball(0.02, 0, 1.385, 0.162, 1, 1, 0.5, 10), P.glow, 'ch');
    b.add('cloth', cape(0.19, 0.33, 0.98, 1.53, -0.168, 0.05, 1), P.trim, CAPE, 0.2); b.add('cloth', cape(0.175, 0.305, 0.94, 1.53, -0.177, 0.05, 1), '#8f2430', CAPE, 0.45);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.add('metal', leaf(i % 2 ? 0.05 : 0.085, 0.016, Math.sin(a) * 0.02, 1.1 + Math.cos(a) * 0.02, -0.228, 0.09, 0, -a), P.trim, CAPE, 0); }
  } else if (set === 5) { // permata dada, jubah pendek berujung runcing
    b.add('metal', loft([shellAt(1.4, 0.004), shellAt(1.41, 0.016), shellAt(1.49, 0.014)], 20), P.plate, 'ch', 0.4);
    b.add('glow', shard(0.032, 0.13, 0, 1.36, 0.145, 0.1), P.glow, 'ch'); for (const s of SIDES) { b.add('metal', leaf(0.12, 0.026, 0.02 * s, 1.41, 0.15, 0, 0.2 * s, -1.25 * s), P.plate, 'ch', 0.2); b.add('metal', shard(0.018, 0.08, 0.07 * s, 1.35, 0.135, 0.1, -0.5 * s), P.blade, 'ch', 0.2); }
    b.add('cloth', cape(0.165, 0.3, 0.7, 1.52, -0.16, 0.2, 3), P.trim, CAPE, 0.2); b.add('cloth', cape(0.155, 0.28, 0.67, 1.52, -0.169, 0.19, 3), P.hood, CAPE, 0.5);
  }
  for (const s of SIDES) {
    const L = s > 0, T = side(s, 't'), A = side(s, 'a'), len = set ? (L ? 0.31 : 0.25) : 0.22;
    const hip = (o, l, t) => flap(0.088 + o, l, 1.0, 0.125, t).rotateY((Math.PI / 2) * s * 0.78).translate(0.035 * s, 0, 0);
    b.add('cloth', hip(0.012, len + 0.018, set ? 0.13 : 0.02), P.trim, T, 0.2); b.add('cloth', hip(-0.01, len - 0.018, set ? 0.105 : 0.01).translate(0.006 * s, 0, 0.004), P.main, T, 0.45);
    const cap = () => b.cls !== 'tank' && b.add('cloth', loft([[1.4, 0.08, 0.086, 0.232], [1.47, 0.084, 0.09, 0.228], [1.53, 0.066, 0.074, 0.208], [1.565, 0.025, 0.03, 0.18]].map(([y, x, z, c]) => [y, x, z, c * s]), 12), P.main, A, 0.5);
    if (set === 0) cap();
    else if (set === 1) { // pelindung hanya di satu bahu, bertaring emas
      if (!L) { cap(); continue; } const R = pad(b, s, 'cloth', P.hood, P.trim, 1.06); for (const a of [0.6, 1.57, 2.54]) b.add('cloth', seam(R, a, 0, 4, 0.006), P.light, A, 0);
      for (let i = 0; i < 3; i++) b.add('metal', horn([[(0.22 + i * 0.05) * s, 1.57 - i * 0.05, 0], [(0.28 + i * 0.06) * s, 1.64 - i * 0.05, 0], [(0.29 + i * 0.085) * s, 1.74 - i * 0.07, 0]], 0.022), P.plate, A, 0.3);
    } else if (set === 2) { cap(); for (let i = 0; i < 5; i++) b.add(i % 2 ? 'metal' : 'cloth', leaf(0.27 - i * 0.022, 0.062, (0.17 + i * 0.022) * s, 1.565 - i * 0.026, (i - 2) * 0.03, 0, 0, -(1.25 + i * 0.26) * s), i % 2 ? P.trim : P.light, A, 0.4);
    } else if (set === 3) {
      pad(b, s, 'metal', P.hood, P.plate, 1.22, 0.005); for (let i = 0; i < 3; i++) b.add('metal', horn([[(0.22 + i * 0.055) * s, 1.59 - i * 0.045, (i - 1) * 0.03], [(0.31 + i * 0.065) * s, 1.68 - i * 0.05, (i - 1) * 0.05], [(0.33 + i * 0.1) * s, 1.85 - i * 0.09, (i - 1) * 0.07]], 0.032), '#c9b79c', A, 0.5);
      b.add('glow', new THREE.TorusGeometry(1, 0.03, 4, 24).rotateX(Math.PI / 2).scale(0.137, 0.1, 0.155).translate(0.268 * s, 1.43, 0), P.glow, A);
    } else if (set === 4) { pad(b, s, 'metal', P.hood, P.trim, 0.98, -0.1); pad(b, s, 'metal', P.hood, P.trim, 1.1, -0.045); pad(b, s, 'metal', P.hood, P.trim, 1.2, 0.015); for (let i = 0; i < 3; i++) b.add('metal', leaf(0.2 - i * 0.03, 0.03, 0.2 * s, 1.59, (i - 1) * 0.05, (i - 1) * 0.3, 0, -(0.5 + i * 0.2) * s), P.trim, A, 0.2);
    } else { pad(b, s, 'metal', P.plate, P.trim, 0.94); for (const [x, y, z, h, a, g] of [[0.23, 1.55, 0, 0.3, 0.45, 0], [0.28, 1.51, 0.05, 0.2, 0.85, 1], [0.28, 1.51, -0.05, 0.22, 0.8, 0], [0.32, 1.45, 0.0, 0.18, 1.25, 1], [0.19, 1.57, 0.05, 0.16, 0.15, 0]]) b.add(g ? 'glow' : 'metal', shard(0.03, h, x * s, y, z, z * 5, -a * s), g ? '#3f9fe0' : P.blade, A, 0.2); }
  }
}

// ---------- 2: sarung tangan ----------
function gloves(b, P, set) {
  for (const s of SIDES) {
    const F = side(s, 'f'), H = side(s, 'h'), heavy = set === 3 || set === 4;
    if (!set && b.cls === 'assassin') { // sarung tangan kulit dengan jari menggenggam, pelindung lengan berikat tiga
      if (s > 0) fistsOn(b, 0.262, HIDE);
      b.add('cloth', loft(dense([[0.955, 0.04, 0.043, 0.2565 * s], [1.05, 0.054, 0.058, 0.25 * s], [1.13, 0.066, 0.07, 0.245 * s], [1.175, 0.064, 0.07, 0.243 * s]], 12), 16), NOVICE, F, 0.4);
      b.add('cloth', loft([[0.975, 0.03, 0.03, 0.272 * s], [1.0, 0.036, 0.04, 0.274 * s], [1.1, 0.044, 0.052, 0.272 * s], [1.165, 0.03, 0.04, 0.268 * s], [1.195, 0.008, 0.014, 0.27 * s]], 12), LEATHER, F, 0.45);
      for (const [y, k] of [[0.99, 0.049], [1.06, 0.061], [1.135, 0.073]]) { b.add('cloth', new THREE.TorusGeometry(1, 0.11, 5, 20).rotateX(Math.PI / 2).scale(k, 0.085, k * 1.05).translate((0.262 - (y - 0.94) * 0.06) * s, y, 0), HIDE, F, 0); b.add('metal', box(0.02, 0.022, 0.006, 0.262 * s, y, k * 1.12), IRON, F, 0); }
      continue;
    }
    if (b.fem) { if (s > 0) (b.cls === 'mage' ? mageHands : hands)(b, P.dark); } else b.add('cloth', loft([[0.96, 0.03, 0.034, 0.258 * s], [0.9, 0.035, 0.046, 0.26 * s, 0.006], [0.84, 0.034, 0.045, 0.262 * s, 0.012], [0.805, 0.022, 0.03, 0.262 * s, 0.012]], 8), P.dark, H);
    b.add(heavy ? 'metal' : 'cloth', loft([[0.94, 0.042, 0.044, 0.257 * s], [1.05, 0.053, 0.056, 0.25 * s], [1.14, 0.061, 0.064, 0.244 * s], [1.185, 0.058, 0.062, 0.242 * s]], 12), heavy ? P.hood : P.dark, F, 0.4);
    if (!heavy) for (let i = 0; i < 6; i++) b.add('cloth', new THREE.TorusGeometry(0.062 - i * 0.0032, 0.0105, 5, 12).rotateX(Math.PI / 2 + (i % 2 ? 0.2 : -0.2)).translate((0.243 + i * 0.0025) * s, 1.17 - i * 0.037, 0), i % 2 ? P.light : set ? P.dark : WRAP, F, 0.2);
    const cuff = (y, k, col) => b.add('metal', new THREE.TorusGeometry(1, 0.16, 6, 18).rotateX(Math.PI / 2).scale(k, 0.07, k * 1.05).translate((0.258 - (y - 0.94) * 0.065) * s, y, 0), col, F, 0);
    if (set === 1) { b.add('metal', slab((q) => { q.moveTo(0, 0.14); q.quadraticCurveTo(0.06, 0.05, 0.1, -0.2); q.quadraticCurveTo(0.03, -0.08, 0, -0.1); }, 0.01, 0.005).scale(s, 1, 1).translate(0.29 * s, 1.06, 0), P.blade, F, 0.3); cuff(1.17, 0.062, P.plate); cuff(0.965, 0.045, P.plate); }
    else if (set === 2) { for (let i = 0; i < 3; i++) b.add('metal', leaf(0.17 - i * 0.02, 0.026, (0.285 - i * 0.002) * s, 1.0 + i * 0.055, 0, 0, 0, -(0.35 + i * 0.12) * s), i % 2 ? P.light : P.trim, F, 0.3); cuff(0.965, 0.045, P.trim); b.add('glow', ball(0.014, 0.275 * s, 1.0, 0.035, 1, 1, 1, 8), P.glow, F); }
    else if (set === 3) { cuff(1.175, 0.07, P.plate); cuff(0.96, 0.052, P.plate); for (let i = 0; i < 3; i++) b.add('metal', horn([[0.28 * s, 1.14 - i * 0.065, 0], [0.35 * s, 1.15 - i * 0.065, 0], [0.4 * s, 1.24 - i * 0.075, -0.01]], 0.02), '#c9b79c', F, 0.4); if (b.cls === 'mage' && s < 0) for (let i = 0; i < 3; i++) b.add('metal', horn([[-0.268, 0.872, (i - 1) * 0.02 + 0.014], [-0.292, 0.868, (i - 1) * 0.023 + 0.016], [-0.315, 0.882, (i - 1) * 0.027 + 0.016]], 0.008), '#e6cdb8', H, 0.2); // tangan tongkat: duri pendek di buku jari, tidak menembus gagang
      else for (let i = 0; i < 3; i++) b.add('metal', horn([[(0.285) * s, 0.87, (i - 1) * 0.026 + 0.01], [0.32 * s, 0.83, (i - 1) * 0.03 + 0.02], [0.32 * s, 0.74, (i - 1) * 0.034 + 0.04]], 0.011), '#e6cdb8', H, 0.2); }
    else if (set === 4) { b.add('metal', loft([[1.12, 0.062, 0.066, 0.246 * s], [1.21, 0.088, 0.092, 0.242 * s], [1.215, 0.07, 0.074, 0.242 * s]], 16), P.hood, F, 0.3); cuff(1.212, 0.09, P.trim); cuff(1.05, 0.058, P.trim); cuff(0.95, 0.047, P.trim); b.add('metal', leaf(0.2, 0.03, 0.305 * s, 1.04, 0, 0, Math.PI / 2, -0.12 * s), P.trim, F, 0.2); b.add('metal', box(0.03, 0.07, 0.075, 0.285 * s, 0.875, 0.008), P.hood, H, 0.3); }
    else if (set === 5) { cuff(1.175, 0.064, P.plate); cuff(0.96, 0.046, P.plate); for (let i = 0; i < 4; i++) b.add(i % 2 ? 'glow' : 'metal', shard(0.017, 0.17 - i * 0.025, 0.29 * s, 1.0 + i * 0.045, 0.02 - i * 0.012, 0, -(0.5 + i * 0.12) * s), i % 2 ? '#3f9fe0' : P.blade, F, 0.2); }
  }
}

// ---------- 3: sepatu ----------
function boots(b, P, set) {
  for (const s of SIDES) {
    const N = side(s, 'n'), K = side(s, 'k'), x = 0.11 * s, heavy = set === 3 || set === 4;
    if (!set && b.cls === 'assassin') { // sepatu kulit tinggi: sol, ujung bulat, betis berbentuk, pelindung lutut, empat ikatan
      b.add('cloth', loft(dense([[-0.075, 0.03, 0.03, 0, -0.004], [-0.06, 0.044, 0.046, 0, -0.006], [0.0, 0.045, 0.054, 0, -0.012], [0.06, 0.046, 0.044, 0, -0.004], [0.13, 0.05, 0.034, 0, 0.008], [0.18, 0.043, 0.028, 0, 0.013], [0.212, 0.022, 0.016, 0, 0.02]], 18), 16).rotateX(Math.PI / 2).translate(x, 0.056, 0), HIDE, N, 0.4);
      const sole = slab((q) => { q.moveTo(-0.044, -0.07); q.quadraticCurveTo(0, -0.1, 0.044, -0.07); q.lineTo(0.044, 0); q.quadraticCurveTo(0.058, 0.13, 0.036, 0.195); q.quadraticCurveTo(0, 0.24, -0.036, 0.195); q.quadraticCurveTo(-0.058, 0.13, -0.044, 0); q.closePath(); }, 0.014, 0.004).rotateX(Math.PI / 2).translate(x, 0.013, 0); b.add('cloth', sole, '#1a1513', N, 0); b.add('cloth', box(0.082, 0.024, 0.07, x, 0.012, -0.045), '#1a1513', N, 0);
      b.add('cloth', loft(dense([[0.08, 0.047, 0.055, x, 0.002], [0.15, 0.049, 0.056, x, -0.002], [0.26, 0.059, 0.068, x, -0.012], [0.35, 0.068, 0.078, x, -0.016], [0.43, 0.071, 0.077, x, -0.008], [0.465, 0.075, 0.08, x, -0.004]], 18), 18), NOVICE, K, 0.4);
      b.add('cloth', loft(dense([[0.13, 0.026, 0.024, x, 0.036], [0.2, 0.034, 0.028, x, 0.04], [0.34, 0.046, 0.034, x, 0.05], [0.46, 0.054, 0.036, x, 0.062], [0.54, 0.044, 0.026, x, 0.07], [0.59, 0.01, 0.012, x, 0.076]], 14), 12), LEATHER, K, 0.45);
      for (const [y, k] of [[0.14, 0.055], [0.24, 0.064], [0.335, 0.075], [0.435, 0.08]]) { b.add('cloth', new THREE.TorusGeometry(1, 0.1, 5, 22).rotateX(Math.PI / 2).scale(k, 0.1, k * 1.13).translate(x, y, -0.004), HIDE, K, 0); b.add('metal', box(0.022, 0.024, 0.007, x + 0.028 * s, y, k * 1.13), IRON, K, 0); }
      for (const [y, z] of [[0.095, 0.075], [0.075, 0.115]]) b.add('cloth', new THREE.TorusGeometry(0.05, 0.007, 5, 16, Math.PI).rotateX(-0.5).translate(x, y - 0.036, z), LEATHER, N, 0);
      continue;
    }
    b.add('cloth', loft([[-0.09, 0.02, 0.025], [-0.075, 0.042, 0.046], [0.02, 0.046, 0.05], [0.12, 0.05, 0.036, 0, 0.012], [0.19, 0.036, 0.024, 0, 0.022], [0.215, 0.01, 0.01, 0, 0.026]], 10).rotateX(Math.PI / 2).scale(1.25, 1.15, 1.2).translate(x, 0.05, 0), P.boot, N);
    b.add('cloth', loft([[0.09, 0.044, 0.05, x], [0.25, 0.053, 0.058, x, -0.006], [0.38, 0.066, 0.074, x, -0.013], [0.46, 0.063, 0.069, x, -0.004]], 12), P.dark, K);
    if (heavy) b.add('metal', loft([[0.12, 0.054, 0.062, x], [0.25, 0.064, 0.074, x, -0.008], [0.38, 0.076, 0.088, x, -0.014], [0.46, 0.078, 0.086, x, -0.004], [0.47, 0.066, 0.072, x, -0.002]], 14), P.hood, K, 0.5);
    else for (let i = 0; i < 8; i++) b.add('cloth', new THREE.TorusGeometry(0.068 - Math.abs(i - 2) * 0.0034, 0.0095, 5, 12).rotateX(Math.PI / 2 + (i % 2 ? 0.26 : -0.26)).translate(x, 0.44 - i * 0.045, -0.009), i % 2 ? P.light : set ? P.dark : WRAP, K, 0.2);
    const ring = (y, k, col) => b.add('metal', new THREE.TorusGeometry(1, 0.13, 6, 20).rotateX(Math.PI / 2).scale(k, 0.08, k * 1.08).translate(x, y, 0), col, K, 0);
    const toe = (col) => b.add('metal', ball(0.062, x, 0.052, 0.165, 1, 0.75, 1.25, 10), col, N, 0.4);
    if (set === 1) { b.add('metal', leaf(0.3, 0.05, x, 0.46, 0.07, Math.PI - 0.1), P.plate, K, 0.3); b.add('metal', horn([[x, 0.45, 0.07], [x, 0.5, 0.12], [x, 0.58, 0.12]], 0.024), P.plate, K, 0.3); ring(0.45, 0.07, P.trim); }
    else if (set === 2) { for (let i = 0; i < 4; i++) b.add(i % 2 ? 'metal' : 'cloth', leaf(0.25 - i * 0.04, 0.032, x + 0.05 * s, 0.14 + i * 0.012, -0.035, -0.55 - i * 0.28, 0, -(0.35 + i * 0.1) * s), i % 2 ? P.trim : P.light, K, 0.3); ring(0.12, 0.052, P.trim); ring(0.455, 0.068, P.trim); b.add('metal', leaf(0.13, 0.04, x, 0.47, 0.066, -0.1), P.trim, K, 0.3); b.add('metal', horn([[x, 0.05, 0.22], [x, 0.06, 0.28], [x, 0.12, 0.3]], 0.024), P.trim, N, 0.2); }
    else if (set === 3) { toe(P.plate); ring(0.3, 0.071, P.plate); b.add('metal', horn([[x, 0.46, 0.06], [x, 0.52, 0.14], [x, 0.63, 0.16]], 0.034), '#c9b79c', K, 0.5); for (let i = 0; i < 2; i++) b.add('metal', horn([[x + 0.06 * s, 0.4 - i * 0.12, 0], [x + 0.11 * s, 0.43 - i * 0.12, 0], [x + 0.13 * s, 0.51 - i * 0.12, 0]], 0.02), '#c9b79c', K, 0.4); b.add('glow', box(0.008, 0.16, 0.01, x, 0.25, 0.072, 0.03, 0, 0.12), P.glow, K); for (const q of SIDES) b.add('metal', horn([[x + q * 0.03, 0.05, 0.21], [x + q * 0.035, 0.05, 0.26], [x + q * 0.035, 0.02, 0.3]], 0.014), '#e6cdb8', N, 0.2); }
    else if (set === 4) { toe(P.hood); ring(0.46, 0.077, P.trim); ring(0.3, 0.068, P.trim); ring(0.125, 0.055, P.trim); b.add('metal', ball(0.062, x, 0.5, 0.03, 0.95, 1, 0.85, 10), P.hood, K, 0.4); b.add('metal', leaf(0.17, 0.045, x, 0.46, 0.085, -0.05), P.trim, K, 0.2); b.add('metal', leaf(0.17, 0.025, x + 0.062 * s, 0.47, 0, -0.2, Math.PI / 2, -0.35 * s), P.trim, K, 0.2); }
    else if (set === 5) { ring(0.455, 0.068, P.plate); ring(0.115, 0.051, P.plate); for (const [y, h, a, g] of [[0.36, 0.26, -0.12, 0], [0.24, 0.18, 0.1, 1], [0.42, 0.2, 0.2, 0]]) b.add(g ? 'glow' : 'metal', shard(0.024, h, x + a * 0.12, y, 0.068, 0.1, -a), g ? '#3f9fe0' : P.blade, K, 0.2); b.add('metal', shard(0.018, 0.15, x + 0.06 * s, 0.38, -0.01, 0, -0.6 * s), P.blade, K, 0.2); }
  }
}

// ---------- 4: bilah ----------
// Digambar di bidang (u, v): u dari genggaman ke ujung, v ke arah punggung bilah. l, w, d = skala panjang, lebar, tebal.
// cut = pangkal dan ujung mata bilah, dipakai jejak tebasan.
export const BLADES = [
  { l: 0.5, w: 0.5, d: 0.8, cut: [[0.41, 0], [1.21, 0]] },
  { l: 0.56, w: 0.6, d: 0.9, cut: [[0.4, -0.2], [1.07, 0.58]] },
  { l: 0.62, w: 0.52, d: 0.9, cut: [[0.34, -0.1], [1.2, 0.1]] },
  { l: 0.56, w: 0.62, d: 1.3, cut: [[0.34, -0.3], [1.12, -0.42]] },
  { l: 0.64, w: 0.5, d: 0.8, cut: [[0.34, -0.12], [1.2, 0.36]] },
  { l: 0.56, w: 0.56, d: 1, cut: [[0.34, 0], [1.22, 0]] },
];
const path = (p) => (q) => { p.forEach((c, i) => (i ? (c.length === 2 ? q.lineTo(...c) : q.quadraticCurveTo(...c)) : q.moveTo(...c))); };
/** Sulur menyala mengikuti kurva titik, melebar di tengah. */
const vein = (pts, r) => (q) => {
  const c = new THREE.CatmullRomCurve3(pts.map(([u, v]) => new THREE.Vector3(u, v, 0))), n = 22, P = c.getPoints(n), w = (i) => r * Math.sin(Math.PI * Math.min(1, i / n + 0.1)) + 0.002;
  P.forEach((p, i) => (i ? q.lineTo(p.x, p.y + w(i)) : q.moveTo(p.x, p.y + w(i)))); for (let i = n; i >= 0; i--) q.lineTo(P[i].x, P[i].y - w(i));
};
function blades(b, P, set) {
  const { l, w, d } = BLADES[set];
  for (const s of SIDES) {
    const B = side(s, 'h'), x = 0.262 * s, y = set ? 0.855 : GRIP_Y, z0 = set ? 0.02 : 0.055, put = (g) => g.scale(l, w, d).rotateY(-Math.PI / 2).translate(x, y, z0); // Basic: pelindung di depan kepalan
    const add = (mat, draw, dp, bv, col, sh = 0.05) => b.add(mat, put(slab(draw, dp, bv)), col, B, sh), gem = (u, v, r, col) => b.add('glow', ball(r, x, y + v * w, 0.02 + u * l, 0.75, 1, 1, 10), col, B);
    // gagang berlilit
    b.add('cloth', new THREE.CylinderGeometry(0.016, 0.018, 0.2, 8).rotateX(Math.PI / 2).translate(x, y, -0.005), '#2a1c14', B); for (let i = 0; i < 5; i++) b.add('cloth', new THREE.TorusGeometry(0.018, 0.0035, 4, 10).rotateY(0.25).translate(x, y, -0.09 + i * 0.03), set ? P.light : WRAP, B, 0);
    if (set === 0 && b.cls === 'assassin') {
      add('metal', path([[0.08, -0.05], [0.5, -0.1, 0.88, -0.05], [1.12, 0.0, 1.36, 0.16], [1.1, 0.08, 0.88, 0.035], [0.5, -0.01, 0.08, 0.045]]), 0.01, 0.011, P.blade); add('metal', path([[0.12, -0.008], [0.5, -0.062, 0.84, -0.012], [0.84, 0.004], [0.5, -0.042, 0.12, 0.012]]), 0.032, 0.002, P.plate);
      add('metal', path([[0.02, -0.17], [0.07, -0.2], [0.13, -0.07], [0.17, 0.0], [0.13, 0.07], [0.07, 0.2], [0.02, 0.17], [0.045, 0]]), 0.032, 0.008, P.plate); b.add('metal', ball(0.021, x, y, -0.112, 1, 1, 0.8, 8), P.plate, B);
    } else if (set === 0) {
      add('metal', path([[0.06, -0.08], [0.92, -0.075], [1.12, 0], [0.92, 0.075], [0.06, 0.08]]), 0.012, 0.012, P.blade); add('metal', path([[0.1, -0.012], [0.86, -0.01], [0.86, 0.01], [0.1, 0.012]]), 0.04, 0.002, P.plate);
      add('metal', path([[0.02, -0.2], [0.09, -0.2], [0.09, 0.2], [0.02, 0.2]]), 0.03, 0.01, P.plate); b.add('metal', ball(0.022, x, y, -0.11, 1, 1, 1, 8), P.plate, B);
    } else if (set === 1) { // sabit merah dengan sayap emas berduri
      add('metal', path([[0.1, 0.08], [0.46, 0.0, 0.7, 0.14], [0.94, 0.28, 1.07, 0.62], [1.24, 0.14, 0.96, -0.18], [0.68, -0.44, 0.28, -0.3], [0.34, -0.17], [0.1, -0.14]]), 0.014, 0.012, P.blade);
      add('metal', path([[0.32, 0.03], [0.52, 0.03, 0.7, 0.14], [0.94, 0.28, 1.05, 0.56], [1.06, 0.18, 0.86, -0.04], [0.64, -0.22, 0.4, -0.16]]), 0.036, 0.003, '#a3141c'); add('glow', vein([[0.42, -0.06], [0.62, -0.06], [0.82, 0.06], [0.98, 0.26]], 0.018), 0.048, 0, P.glow);
      for (const [u, v, a, e, c] of [[0.12, 0.05, -0.06, 0.5, 0.24], [0.22, 0.08, 0.18, 0.44, 0.34], [0.33, 0.06, 0.42, 0.34, 0.44]]) add('metal', path([[u - 0.05, v - 0.04], [u - 0.06, v + 0.2, a, e], [u + 0.04, v + 0.16, c, v - 0.03]]), 0.026, 0.008, P.plate);
      add('metal', path([[0.02, 0.1], [0.3, 0.08], [0.24, -0.08], [0.3, -0.24], [0.16, -0.4], [0.1, -0.2], [0.02, -0.12]]), 0.03, 0.01, P.plate); gem(0.15, -0.02, 0.022, '#38e0c0');
      b.add('metal', horn([[x, y, -0.1], [x, y - 0.02, -0.15], [x, y - 0.07, -0.17]], 0.018), P.plate, B);
    } else if (set === 2) { // duri giok bergerigi
      add('metal', path([[0.06, -0.1], [0.2, -0.13], [0.24, -0.38], [0.38, -0.15], [0.48, -0.1, 0.52, -0.2], [0.57, -0.42], [0.66, -0.2, 0.76, -0.15], [0.84, -0.14, 0.86, -0.24], [0.94, -0.1, 1.0, -0.06], [1.12, 0.0, 1.22, 0.12], [1.0, 0.12, 0.86, 0.14], [0.76, 0.38], [0.7, 0.16], [0.54, 0.08, 0.48, 0.16], [0.36, 0.46], [0.32, 0.15], [0.18, 0.12], [0.06, 0.1]]), 0.014, 0.014, P.blade);
      add('metal', path([[0.2, -0.06], [0.5, -0.04, 0.72, -0.04], [0.98, 0.0, 1.16, 0.1], [0.94, 0.07, 0.74, 0.06], [0.5, 0.04, 0.2, 0.06]]), 0.046, 0.003, P.edge); add('glow', vein([[0.18, 0], [0.4, 0.02], [0.6, -0.01], [0.8, 0.02], [1.04, 0.05]], 0.02), 0.06, 0, P.glow);
      add('metal', path([[0.0, -0.1], [0.12, -0.26], [0.13, -0.08], [0.13, 0.08], [0.12, 0.26], [0.0, 0.1]]), 0.036, 0.008, P.plate); b.add('metal', ball(0.02, x, y, -0.115, 1, 1, 1.3, 8), P.plate, B);
    } else if (set === 3) { // golok besar berkarat, retak membara
      const hole = (q) => { path([[0.14, 0.14], [1.06, 0.2], [1.12, 0.12], [1.05, 0.06], [1.13, 0.0], [1.12, -0.5], [0.94, -0.52], [0.9, -0.42], [0.83, -0.53], [0.56, -0.52], [0.53, -0.45], [0.47, -0.5], [0.28, -0.46], [0.24, -0.26], [0.12, -0.12]])(q); const h = new THREE.Path(); h.absarc(0.96, 0.06, 0.055, 0, Math.PI * 2, true); q.holes.push(h); };
      add('metal', hole, 0.02, 0.01, P.blade); add('metal', path([[0.28, -0.4], [1.12, -0.42], [1.12, -0.5], [0.94, -0.52], [0.9, -0.42], [0.83, -0.53], [0.56, -0.52], [0.53, -0.45], [0.47, -0.5], [0.28, -0.46]]), 0.026, 0.006, P.edge, 0);
      add('metal', path([[0.1, 0.17], [0.84, 0.215], [0.84, 0.12], [0.1, 0.06]]), 0.04, 0.008, P.plate); for (let i = 0; i < 4; i++) b.add('metal', ball(0.009, x, y + 0.14 * w, 0.02 + (0.22 + i * 0.17) * l, 3.4, 1, 1, 6), '#c9b79c', B);
      for (const v of [[[0.3, -0.12], [0.42, -0.22], [0.5, -0.12], [0.62, -0.26]], [[0.6, -0.02], [0.7, -0.14], [0.82, -0.08], [0.98, -0.26]], [[0.5, -0.12], [0.54, 0.0], [0.62, 0.04]], [[0.82, -0.08], [0.84, -0.24], [0.9, -0.32]]]) add('glow', vein(v, 0.014), 0.046, 0, P.glow);
      b.add('metal', box(0.05, 0.075, 0.03, x, y, 0.06), P.plate, B); for (const q of SIDES) b.add('metal', horn([[x, y + q * 0.03, 0.06], [x, y + q * 0.075, 0.07], [x, y + q * 0.1, 0.12]], 0.015), '#c9b79c', B); b.add('metal', new THREE.TorusGeometry(0.022, 0.006, 6, 14).rotateY(Math.PI / 2).translate(x, y, -0.125), P.plate, B);
    } else if (set === 4) { // pedang lengkung gading, pelindung bersayap
      add('metal', path([[0.08, -0.09], [0.5, -0.3, 0.86, -0.1], [1.1, 0.06, 1.22, 0.42], [1.02, 0.18, 0.86, 0.13], [0.8, 0.3], [0.7, 0.09], [0.56, 0.04, 0.5, 0.06], [0.43, 0.24], [0.33, 0.06], [0.08, 0.08]]), 0.012, 0.012, P.blade);
      add('metal', path([[0.2, 0.03], [0.5, -0.05, 0.78, 0.06], [1.02, 0.14, 1.17, 0.36], [1.0, 0.1, 0.78, -0.01], [0.5, -0.12, 0.2, -0.04]]), 0.032, 0.003, P.trim, 0); add('glow', vein([[0.26, -0.1], [0.5, -0.15], [0.74, -0.09], [0.94, 0.03]], 0.012), 0.038, 0, P.glow);
      for (const q of SIDES) for (let i = 0; i < 3; i++) add('metal', path([[0.02 + i * 0.03, 0.02 * q], [0.0 + i * 0.05, (0.2 - i * 0.02) * q, 0.12 + i * 0.09, (0.44 - i * 0.1) * q], [0.14 + i * 0.05, (0.2 - i * 0.04) * q, 0.12 + i * 0.03, 0.02 * q]]), 0.026 + i * 0.006, 0.006, i % 2 ? P.light : P.trim);
      gem(0.08, 0, 0.02, '#ff5a4a'); b.add('metal', new THREE.TorusGeometry(0.062, 0.007, 6, 16, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(x, y - 0.005, -0.03), P.trim, B); b.add('metal', ball(0.022, x, y, -0.115, 1, 1, 1, 10), P.trim, B);
    } else { // belati kristal simetris
      const half = [[0.12, 0.08], [0.26, 0.24], [0.4, 0.13], [0.62, 0.2], [0.74, 0.17], [1.22, 0]], sym = (h) => [...h, ...h.slice(0, -1).reverse().map(([u, v]) => [u, -v])];
      add('metal', path(sym(half)), 0.002, 0.026, P.blade, 0.1); add('glow', path(sym([[0.2, 0.03], [0.4, 0.05], [0.66, 0.075], [1.06, 0]])), 0.066, 0, P.glow); add('metal', path(sym([[0.3, 0.012], [1.14, 0]])), 0.08, 0.002, P.edge);
      for (const q of SIDES) { add('metal', path([[0.02, 0], [0.04, 0.26 * q, 0.3, 0.42 * q], [0.2, 0.24 * q, 0.2, 0.1 * q], [0.16, 0]]), 0.03, 0.008, P.plate); b.add('metal', shard(0.02, 0.17, x, y + 0.055 * q, 0.07, Math.PI / 2 - 0.45 * q), P.blade, B, 0.1); }
      gem(0.1, 0, 0.024, P.glow); b.add('metal', shard(0.02, 0.09, x, y, -0.11, -Math.PI / 2), P.blade, B, 0.1);
    }
  }
}

export const PARTS = [hood, vest, gloves, boots, blades];
