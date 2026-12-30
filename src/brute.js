import * as THREE from 'three';
import { ball, box, cape, cone, dense, folds, horn, leaf, loft, plain, shard, slab } from './shapes.js';
import { at, hood as cowl } from './skins.js';
import { handFlesh, lames } from './flesh.js';

// Set khusus Berserker: 6 Knight of the Order, 7 Frost Warden, 8 Flame Berserker.
// Lengan dan tungkai dilebarkan hanya pada x dan z oleh bentuk badan kelas (lihat Builder.morph), jadi ukuran di sini sengaja ramping.
const SIDES = [1, -1], TAU = Math.PI * 2, TORSO = ['ch', 1.3, 0.08, 'sp', 1.08, 0.07, 'hp'], CAPE = ['ch', 1.22, 0.16, 'fB'];
const side = (s, n) => n + (s > 0 ? 'L' : 'R'), noise = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
const HANDX = 0.262, HANDY = 0.855, HANDZ = 0.02;
/** Warna lengan di balik zirah per set, dari rompi. */
export const SLEEVE = { 6: '#8f8a82', 7: '#434d7a', 8: '#231817' };

const lay = (y, o) => { const [x, z] = at(y); return [y, x + o, z + o]; };
const armX = (y, s) => (0.215 + (1.5 - y) * 0.075) * s;
/** Permukaan tabung loft: sudut a, tinggi y, jarak keluar o. */
function skinOf(rings) {
  const R = dense(rings, 48), lo = R[0][0], hi = R[47][0];
  return (a, y, o) => { let i = 0; while (i < 46 && R[i + 1][0] < y) i++; const p = R[i], q = R[i + 1], t = Math.min(1, Math.max(0, (Math.min(hi, Math.max(lo, y)) - p[0]) / (q[0] - p[0] || 1))), m = (k) => p[k] + (q[k] - p[k]) * t; return [m(3) + Math.sin(a) * (m(1) + o), y, m(4) + Math.cos(a) * (m(2) + o)]; };
}
/** Lempeng melengkung di atas permukaan f, tepinya menekuk masuk. skew = kemiringan tepi bawah. */
function plate(f, a0, a1, y0, y1, o = 0.012, skew = 0, n = 6, edge = -0.004) {
  const p = [], uv = [], ix = [], w = n + 1;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const e = i === 0 || j === 0 || i === n || j === n, u = i / n, v = j / n; p.push(...f(a0 + (a1 - a0) * u, y0 + (y1 - y0) * v + skew * (u - 0.5), e ? edge : o)); uv.push(u * 2, v * 2); if (i && j) { const k = j * w + i; ix.push(k - w - 1, k - w, k - 1, k - 1, k - w, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Inti menyala dibungkus pecahan batu hangus: celah antar pecahan jadi retakan lava. */
function cracked(b, rings, rows, cols, seed, bind, gap = 0.022, o = 0.012) {
  b.add('glow', loft(dense(rings, 16), 18), '#f0400a', bind);
  const f = skinOf(rings), lo = rings[0][0], hi = rings.at(-1)[0], h = (hi - lo) / rows;
  for (let r = 0; r < rows; r++) { const off = noise(seed + r * 3.3) * 3; let a = off; for (let c = 0; c < cols; c++) { const w = (TAU / cols) * (c === cols - 1 ? 1 : 0.75 + noise(seed + r * 7 + c) * 0.5), a1 = c === cols - 1 ? off + TAU : a + w, d = (noise(seed + r * 5 + c * 2) - 0.5) * h * 0.5; b.add('cloth', plain(plate(f, a + gap, a1 - gap, lo + r * h + 0.0012, lo + (r + 1) * h - 0.0012, o * (0.7 + noise(seed + c + r) * 0.8), d, 5, 0.003)), noise(seed + c * 9 + r) > 0.5 ? '#4a3c39' : '#362b29', bind, 0.25); a = a1; } }
}
/** Lidah api yang selalu tegak dan menghadap kamera. Lebar, tinggi, dan benihnya dititipkan di normal. */
export function fire(b, x, y, z, w, h, col, bind) {
  const g = new THREE.PlaneGeometry(1, 1), p = g.attributes.position, n = g.attributes.normal, seed = noise(x * 91 + y * 57 + z * 33); for (let i = 0; i < p.count; i++) { p.setXYZ(i, x, y, z); n.setXYZ(i, w, h, seed); } b.add('fire', g, col, bind);
}
/** Kerah bulu: deretan jumbai runcing menunduk keluar. */
function fur(b, y, rx, rz, cz, rows, n, len, bind, a0 = 0, a1 = TAU, cx = 0, drop = 0.03, col = ['#d9dde8', '#f3f4f8', '#b9c0d0'], taper = 0.2) {
  n = Math.round(n * 2.1); len *= 0.85; const base = [y - 0.012, y + rows * drop * 0.5, y + rows * drop + 0.012]; if (a1 - a0 > 6) b.add('cloth', plain(loft([[base[0], rx * 0.9, rz * 0.9, cx, cz], [base[1], rx * (0.96 - taper * 0.5), rz * (0.96 - taper * 0.5), cx, cz], [base[2], rx * (0.93 - taper), rz * (0.93 - taper), cx, cz]], 20)), col[2], bind, 0.3);
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const e = noise(r * 53 + i * 7 + y * 31), a = a0 + ((i + (r % 2) * 0.5 + e * 0.4) / n) * (a1 - a0), k = 1 - (r / rows) * taper, l = len * (0.75 + e * 0.6); d.set(Math.sin(a), -0.75 + r * 0.28 + (e - 0.5) * 0.5, Math.cos(a)).normalize(); q.setFromUnitVectors(up, d); b.add('cloth', plain(new THREE.ConeGeometry(len * 0.3, l, 5).translate(0, l * 0.35, 0).applyQuaternion(q).translate(cx + Math.sin(a) * rx * k, y + r * drop, cz + Math.cos(a) * rz * k)), col[(i * 5 + r) % 3], bind, 0.3); }
}
/** Rantai mengikuti titik-titik, mata rantai berselang tegak dan rebah. */
function chain(b, pts, bind, n, r = 0.017, col = '#6b6260') {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion();
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n); q.setFromUnitVectors(X, c.getTangentAt(i / n)); b.add('metal', new THREE.TorusGeometry(r, r * 0.3, 5, 10).scale(1.35, 0.85, 1).rotateX(i % 2 ? 1.45 : 0.15).applyQuaternion(q).translate(p.x, p.y, p.z), col, bind, 0.15); }
}
/** Rok kain melingkari pinggul di arah a. hem = dalamnya robekan, n = jumlah ujung. */
function skirt(b, a, w, len, hem, n, o, bind, col, { y = 1.0, flare = 0.4, seed = 1, shade = 0.45, mat = 'cloth', tip = 0 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, n * 4, 10), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = 0.5 - p.getY(i), k = ((u + 1) / 2) * n, tri = (1 - Math.abs((k % 1) * 2 - 1)) * (0.55 + noise(seed + Math.min(n - 1, Math.floor(k))) * 0.8), t = a + u * w * (1 + v * 0.12), f = 1 + v * flare; p.setXYZ(i, Math.sin(t) * (0.165 + o) * f, y - v * len - v * v * (hem * tri + tip * (1 - Math.abs(u))), Math.cos(t) * (0.145 + o) * f + Math.sin(u * 7 + seed) * 0.012 * v); }
  g.computeVertexNormals(); b.add(mat, g, col, bind, shade);
}
/** Kain bertepi: lapis tepi di belakang, lapis isi di depan. */
const lined = (b, a, w, len, tip, o, bind, col, trim, opt = {}) => { skirt(b, a, w, len, 0, 1, o, bind, trim, { shade: 0.15, tip, ...opt }); skirt(b, a, w * 0.84, len - 0.018, 0, 1, o + 0.006, bind, col, { shade: 0.3, tip: tip - 0.012, ...opt }); };
const band = (b, y, k, kz, t, col, bind, cx = 0, cz = 0, h = 0.1, mat = 'metal') => b.add(mat, new THREE.TorusGeometry(1, t, 6, 26).rotateX(Math.PI / 2).scale(k, h, kz).translate(cx, y, cz), col, bind, 0);
/** Kain panjang di punggung dengan tepi: kedua lapis memakai lengkung yang sama, jadi tepinya rata kiri dan kanan. backZ = kedalaman kain di tinggi y. */
const backZ = (y, z = -0.158, top = 1.5) => z - (top - y) * 0.12;
function drape(b, w, len, z, col, trim, top = 1.5) { for (const [k, o, c, l] of [[w, 0, trim, len], [w * 0.86, 0.007, col, len]]) { const g = new THREE.PlaneGeometry(1, 1, 10, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = 0.5 - p.getY(i), x = p.getX(i) * 2 * k * (1 + v * 0.12), y = top - v * l; p.setXYZ(i, x, y, backZ(y, z, top) + x * x * 1.7 - o); } g.computeVertexNormals(); b.add('cloth', g, c, CAPE, 0.25); } }
/** Lambang bintang delapan. sx memampatkan lebar supaya bulat lagi setelah badan dilebarkan. */
const star = (b, x, y, z, r, col, bind, tilt = 0, sx = 0.66) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.add('metal', leaf(i % 2 ? r * 0.62 : r, r * 0.2, 0, 0, 0, 0, 0, -a).scale(sx, 1, 1).rotateX(tilt).translate(x, y, z), col, bind, 0); } b.add('metal', ball(r * 0.24, x, y, z, sx, 1, 0.5, 8), col, bind, 0); };
const flake = (b, x, y, z, r, col, bind, sx = 0.66) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, m = (g) => b.add('metal', g.rotateZ(a).scale(sx, 1, 1).translate(x, y, z), col, bind, 0); m(box(r * 0.11, r, 0.006, 0, r * 0.5, 0)); for (const s of SIDES) m(box(r * 0.09, r * 0.36, 0.006, r * 0.13 * s, r * 0.68, 0, 0, 0, -0.8 * s)); } };
const diamond = (b, x, y, z, w, h, bind, col = '#4fb4f2', rim = '#c3cad8', ry = 0) => { const q = (k) => slab((p) => { p.moveTo(0, h * k); p.lineTo(w * k, 0); p.lineTo(0, -h * k); p.lineTo(-w * k, 0); }, 0.01, 0.004); b.add('metal', q(1).rotateY(ry).translate(x, y, z), rim, bind, 0.2); b.add('ice', q(0.62).rotateY(ry).translate(x + Math.sin(ry) * 0.01, y, z + Math.cos(ry) * 0.01), col, bind, 0.1); };

// ---------- 6: Knight of the Order ----------
const STEEL = '#cfcac0', PALE = '#ece6d8', GOLD = '#d59a2e', TAN = '#5a3f2c';
const knight = [
  (b) => { // helm tertutup bercelah salib, mahkota bilah emas
    b.add('metal', loft(dense([[1.56, 0.088, 0.1, 0, 0.004], [1.63, 0.104, 0.124, 0, 0.006], [1.72, 0.112, 0.134, 0, 0.004], [1.8, 0.107, 0.128], [1.86, 0.082, 0.1, 0, -0.008], [1.9, 0.045, 0.058, 0, -0.014], [1.915, 0.008, 0.01, 0, -0.016]], 26), 30), STEEL, 'hd', 0.35);
    b.add('metal', loft([[1.6, 0.075, 0.05, 0, 0.076], [1.68, 0.088, 0.062, 0, 0.082], [1.77, 0.086, 0.052, 0, 0.082], [1.83, 0.06, 0.03, 0, 0.074]], 20), PALE, 'hd', 0.35);
    for (const [w, h, y] of [[0.128, 0.034, 1.752], [0.032, 0.15, 1.7]]) { b.add('metal', box(w + 0.018, h + 0.018, 0.02, 0, y, 0.13), GOLD, 'hd', 0); b.add('cloth', plain(box(w, h, 0.02, 0, y, 0.135)), '#0b0807', 'hd', 0); }
    b.add('metal', slab((q) => { q.moveTo(0.1, 1.83); q.quadraticCurveTo(0.03, 1.95, -0.1, 1.93); q.quadraticCurveTo(-0.2, 1.86, -0.17, 1.66); q.quadraticCurveTo(-0.14, 1.82, -0.08, 1.87); }, 0.012, 0.005).rotateY(-Math.PI / 2), GOLD, 'hd', 0.2);
    band(b, 1.605, 0.1, 0.115, 0.07, GOLD, 'hd', 0, 0.006); band(b, 1.822, 0.103, 0.124, 0.05, GOLD, 'hd');
    for (const s of SIDES) { b.add('metal', ball(0.024, 0.112 * s, 1.745, 0.012, 0.5, 1, 1, 10), GOLD, 'hd', 0.2); [[0.24, 0.05, 1.85, -0.02, 0.1], [0.29, 0.085, 1.82, -0.04, 0.42], [0.22, 0.1, 1.77, -0.045, 0.8]].forEach(([l, x, y, z, a], i) => { b.add('metal', leaf(l, 0.03, x * s, y, z, -0.22, 0, -a * s), i % 2 ? PALE : GOLD, 'hd', 0.3); b.add('metal', leaf(l * 0.7, 0.014, x * s, y + 0.004, z + 0.012, -0.22, 0, -a * s), i % 2 ? GOLD : PALE, 'hd', 0.2); }); }
    b.add('metal', loft([[1.47, 0.15, 0.13], [1.52, 0.13, 0.122, 0, 0.004], [1.58, 0.098, 0.106, 0, 0.004]], 22), STEEL, 'ch', 0.4); band(b, 1.578, 0.1, 0.108, 0.07, GOLD, 'ch', 0, 0.004);
  },
  (b) => {
    b.add('cloth', loft([lay(1.08, 0), lay(1.2, 0), lay(1.36, 0), lay(1.5, 0)], 18), '#3d3733', TORSO, 0.4);
    const T = skinOf([lay(1.08, 0.004), lay(1.16, 0.006), lay(1.26, 0.008), lay(1.36, 0.012), lay(1.45, 0.012), lay(1.51, 0.004)]);
    for (let i = 0; i < 3; i++) { const y = 1.075 + i * 0.05; for (const s of SIDES) b.add('metal', plate(T, s > 0 ? 0.02 : -1.5, s > 0 ? 1.5 : -0.02, y, y + 0.054, 0.012, 0.012 * s), i % 2 ? STEEL : PALE, TORSO, 0.35); b.add('metal', plate(T, 1.6, TAU - 1.6, y, y + 0.054, 0.01), STEEL, TORSO, 0.35); }
    for (const s of SIDES) b.add('metal', plate(T, s > 0 ? -0.01 : -1.62, s > 0 ? 1.62 : 0.01, 1.225, 1.51, 0.024, 0, 10), PALE, TORSO, 0.4); b.add('metal', plate(T, 1.6, TAU - 1.6, 1.225, 1.51, 0.016, 0, 10), STEEL, TORSO, 0.4);
    { const [x, z] = at(1.225); band(b, 1.226, x + 0.024, z + 0.026, 0.045, GOLD, TORSO, 0, 0, 0.13); } star(b, 0, 1.418, 0.174, 0.094, GOLD, 'ch', -0.12);
    // sabuk kulit, gesper emas, kantong
    b.add('cloth', loft([[0.98, 0.158, 0.13], [0.99, 0.166, 0.138], [1.06, 0.16, 0.134], [1.07, 0.15, 0.126]], 22), TAN, 'hp', 0.4); for (const y of [0.988, 1.06]) band(b, y, 0.165, 0.138, 0.04, GOLD, 'hp');
    b.add('metal', new THREE.CylinderGeometry(0.052, 0.058, 0.03, 6).rotateX(Math.PI / 2).translate(0, 1.025, 0.148), GOLD, 'hp', 0.3); b.add('glow', ball(0.022, 0, 1.025, 0.164, 1, 1, 0.5, 10), '#ffcf5a', 'hp'); for (const s of SIDES) { b.add('cloth', box(0.05, 0.07, 0.045, 0.128 * s, 0.985, 0.095, 0, 0.8 * s), TAN, 'hp', 0.4); b.add('metal', box(0.016, 0.018, 0.05, 0.13 * s, 0.985, 0.098, 0, 0.8 * s), GOLD, 'hp', 0); }
    // kain compang-camping di bawah, tabard putih bertepi emas di atasnya
    skirt(b, 0, 0.75, 0.3, 0.12, 5, 0.004, 'fF', '#57504c', { seed: 3 }); skirt(b, Math.PI, 1.0, 0.34, 0.16, 7, 0.004, 'fB', '#57504c', { seed: 5 });
    lined(b, 0, 0.44, 0.36, 0.13, 0.016, 'fF', PALE, GOLD); lined(b, Math.PI, 0.5, 0.36, 0.14, 0.016, 'fB', PALE, GOLD);
    for (const [q, z] of [['fF', 1], ['fB', -1]]) for (const [a, l] of [[0, 0.1], [0.55, 0.075], [-0.55, 0.075], [1.05, 0.05], [-1.05, 0.05]]) b.add('metal', leaf(l, 0.017, 0, 0, 0, 0, 0, -a).rotateX(-0.17 * z).translate(0, 0.66, 0.222 * z), GOLD, q, 0);
    for (const s of SIDES) { const t = side(s, 't'); skirt(b, 1.35 * s, 0.55, 0.27, 0.1, 4, 0.0, t, '#4d4743', { seed: 8 + s }); lined(b, 0.95 * s, 0.34, 0.2, 0.09, 0.012, t, PALE, GOLD); }
    // tabard punggung
    drape(b, 0.112, 0.5, -0.158, PALE, GOLD); star(b, 0, 1.36, backZ(1.36) - 0.02, 0.085, GOLD, 'ch', 0.1);
    for (const s of SIDES) { // bahu tiga lapis
      elbow(b, s, STEEL, GOLD);
      const A = side(s, 'a'); [[1.36, 0.108], [1.405, 0.116], [1.45, 0.122]].forEach(([y, k], i) => { const X = armX(y, s) + 0.012 * s; b.add('metal', loft(dense([[y, k, k * 1.1, X], [y + 0.04, k * 0.97, k * 1.07, X - 0.004 * s], [y + 0.088, k * 0.7, k * 0.8, X - 0.018 * s], [y + 0.118, k * 0.22, k * 0.28, X - 0.034 * s]], 10), 22), i === 1 ? STEEL : PALE, A, 0.45); band(b, y, k, k * 1.1, 0.05, GOLD, A, X, 0, 0.11); });
      b.add('metal', leaf(0.13, 0.026, 0.226 * s, 1.535, 0.03, 0.2, 0, -0.35 * s), GOLD, A, 0.2); b.add('metal', loft([[1.2, 0.06, 0.066, armX(1.2, s)], [1.27, 0.066, 0.072, armX(1.27, s)], [1.38, 0.074, 0.08, armX(1.38, s)]], 16), STEEL, A, 0.4); band(b, 1.265, 0.067, 0.073, 0.07, GOLD, A, armX(1.265, s));
    }
  },
  (b) => { for (const s of SIDES) { const F = side(s, 'f'); b.add('metal', loft(dense([[0.945, 0.05, 0.054, 0.257 * s], [1.04, 0.07, 0.074, 0.25 * s], [1.13, 0.08, 0.084, 0.244 * s], [1.21, 0.072, 0.078, 0.241 * s]], 12), 20), STEEL, F, 0.4);
    const S = skinOf([[0.945, 0.05, 0.054, 0.257 * s], [1.04, 0.07, 0.074, 0.25 * s], [1.13, 0.08, 0.084, 0.244 * s], [1.21, 0.072, 0.078, 0.241 * s]]); for (let i = 0; i < 3; i++) b.add('metal', plate(S, s > 0 ? 0.15 : -2.99, s > 0 ? 2.99 : -0.15, 0.96 + i * 0.072, 1.035 + i * 0.074, 0.01, 0, 8), PALE, F, 0.35);
    for (const [y, k] of [[0.95, 0.054], [1.03, 0.072], [1.105, 0.082], [1.21, 0.078]]) band(b, y, k, k * 1.06, 0.07, GOLD, F, armX(y, s)); b.add('metal', leaf(0.11, 0.03, 0.31 * s, 1.17, 0, 0, Math.PI / 2, -0.2 * s), GOLD, F, 0.2); } },
  (b) => { for (const s of SIDES) { const N = side(s, 'n'), K = side(s, 'k'), T = side(s, 't'), x = 0.11 * s, R = [[0.08, 0.046, 0.054, x], [0.2, 0.056, 0.066, x, -0.006], [0.34, 0.07, 0.08, x, -0.012], [0.47, 0.066, 0.072, x]];
    shoe(b, x, N, STEEL, '#3a3330'); for (let i = 0; i < 3; i++) b.add('metal', plate(skinOf([[-0.02, 0.05, 0.05], [0.24, 0.05, 0.05]]), -1.4, 1.4, 0.01 + i * 0.05, 0.068 + i * 0.05, 0.004).rotateX(Math.PI / 2).translate(x, 0.05 - i * 0.004, 0), i % 2 ? GOLD : PALE, N, 0.3);
    b.add('metal', loft(dense(R, 12), 18), STEEL, K, 0.4); const S = skinOf(R); for (const [y0, y1] of [[0.1, 0.24], [0.25, 0.42]]) for (const q of SIDES) b.add('metal', plate(S, q > 0 ? 0 : -1.5, q > 0 ? 1.5 : 0, y0, y1, 0.011), PALE, K, 0.35);
    for (const [y, k] of [[0.1, 0.05], [0.245, 0.066], [0.43, 0.076]]) band(b, y, k, k * 1.14, 0.07, GOLD, K, x, -0.004);
    b.add('metal', ball(0.066, x, 0.515, 0.026, 0.95, 1.05, 0.95, 12), PALE, K, 0.4); b.add('metal', leaf(0.13, 0.05, x, 0.455, 0.08, -0.04), GOLD, K, 0.25); band(b, 0.575, 0.066, 0.07, 0.08, GOLD, T, x, 0.004); b.add('metal', loft([[0.57, 0.066, 0.07, x], [0.7, 0.074, 0.082, 0.107 * s]], 14), STEEL, T, 0.4); } },
  (b) => fists(b, { palm: '#6a625a', finger: STEEL, back: PALE, thumb: STEEL }, (B, x, s) => {
    b.add('metal', slab((u) => { u.moveTo(-0.1, 0.065); u.quadraticCurveTo(0, 0.1, 0.1, 0.065); u.lineTo(0.104, -0.055); u.quadraticCurveTo(0, -0.085, -0.104, -0.055); }, 0.024, 0.01).rotateY((Math.PI / 2) * s).translate(x + 0.088 * s, 0.862, HANDZ), PALE, B, 0.35); star(b, x + 0.112 * s, 0.86, HANDZ, 0.001, GOLD, B);
    b.add('metal', leaf(0.12, 0.034, 0, -0.06, 0).rotateY((Math.PI / 2) * s).translate(x + 0.108 * s, 0.86, HANDZ), GOLD, B, 0.2); band(b, 0.935, 0.092, 0.098, 0.16, GOLD, B, x, 0.012, 0.16);
    for (let i = 0; i < 4; i++) b.add('metal', ball(0.022, x + 0.078 * s, 0.797, HANDZ + 0.084 - i * 0.056, 0.8, 0.9, 1, 8), GOLD, B, 0.2);
  }),
];

// ---------- 7: Frost Warden ----------
const NAVY = '#4b588c', SLATE = '#6d7dad', STONE = '#8595c4', SILVER = '#c9d2e4', LILAC = '#a595e6', DEEP = '#363e62', ICE = '#8fd0ff', WISP = '#a070ff';
const frost = [
  (b, P) => { // kerudung biru pucat, wajah gelap bermata ungu
    cowl(b, P, 7); for (const s of SIDES) { b.add('glow', plain(box(0.04, 0.013, 0.012, 0.032 * s, 1.75, 0.092, 0, 0.35 * s, 0.24 * s)), '#a98bff', 'hd'); b.add('cloth', ball(0.05, 0.03 * s, 1.655, 0.056, 0.9, 1, 0.8, 10), '#3a3560', 'hd', 0.3); }
    b.add('cloth', plain(cone(0.022, 0.09, 0, 1.69, 0.1, 0.3, 0, 5)), '#4a4378', 'hd', 0.3); b.add('metal', leaf(0.11, 0.026, 0, 1.835, 0.112, Math.PI - 0.32), SILVER, 'hd', 0.2); b.add('ice', shard(0.013, 0.06, 0, 1.845, 0.118, -0.25), ICE, 'hd', 0.1);
    b.add('cloth', horn([[0, 1.87, -0.05], [0, 1.92, -0.1], [0, 1.9, -0.17], [0, 1.83, -0.21]], 0.06, 12, 8), P.hood, 'hd', 0.4);
  },
  (b) => {
    b.add('cloth', loft(dense([lay(1.08, 0.006), lay(1.18, 0.008), lay(1.3, 0.01), lay(1.42, 0.012), lay(1.52, 0.004)], 14), 22), NAVY, TORSO, 0.4); const T = skinOf([lay(1.08, 0.008), lay(1.26, 0.01), lay(1.36, 0.013), lay(1.45, 0.013), lay(1.51, 0.006)]);
    for (let i = 0; i < 4; i++) for (const s of SIDES) b.add('cloth', plate(T, s > 0 ? 0.03 : -1.25, s > 0 ? 1.25 : -0.03, 1.08 + i * 0.075, 1.15 + i * 0.075, 0.009, 0.03 * s), i % 2 ? '#5563a0' : NAVY, TORSO, 0.4);
    // selendang ungu dari bahu kiri dan dua tali kulit menyilang
    b.add('cloth', plate(T, 0.16, 0.62, 1.08, 1.5, 0.02, 0, 8), LILAC, TORSO, 0.5);
    for (const [r, k] of [[0.82, 1], [-0.75, 1.03]]) b.add('cloth', new THREE.TorusGeometry(1, 0.055, 5, 40).rotateX(Math.PI / 2).scale(0.222 * k, 0.42, 0.158 * k).rotateZ(r).translate(0, 1.3, 0), '#4c4346', TORSO, 0.25); diamond(b, 0.012, 1.335, 0.166, 0.03, 0.042, 'ch');
    fur(b, 1.43, 0.188, 0.158, 0.006, 5, 24, 0.085, 'ch', 0, TAU, 0, 0.028, undefined, 0.38);
    // bulu tebal menjuntai di punggung
    fur(b, 1.33, 0.12, 0.13, -0.03, 4, 15, 0.09, 'ch', Math.PI - 1.15, Math.PI + 1.15, 0, 0.035);
    // sabuk ganda, bulu pinggang
    fur(b, 1.075, 0.142, 0.118, 0, 2, 24, 0.05, 'hp', 0, TAU, 0, 0.012); for (const [y, h] of [[1.04, 0.02], [0.985, 0.017]]) b.add('cloth', loft([[y - h, 0.158, 0.132], [y - h * 0.7, 0.166, 0.14], [y + h * 0.7, 0.165, 0.139], [y + h, 0.156, 0.13]], 22), '#463c3f', 'hp', 0.35);
    diamond(b, 0, 1.03, 0.15, 0.036, 0.044, 'hp'); for (const s of SIDES) { b.add('metal', box(0.03, 0.035, 0.012, 0.085 * s, 0.988, 0.126, 0, 0.6 * s), SILVER, 'hp', 0.2); diamond(b, 0.122 * s, 1.035, 0.105, 0.016, 0.022, 'hp', ICE, SILVER, 0.85 * s); }
    skirt(b, 0, 0.8, 0.31, 0.13, 6, 0.004, 'fF', DEEP, { seed: 4 }); skirt(b, 0.1, 0.36, 0.34, 0.15, 3, 0.018, 'fF', LILAC, { seed: 9 }); skirt(b, Math.PI, 1.05, 0.36, 0.17, 8, 0.004, 'fB', '#4c5890', { seed: 2 });
    lined(b, Math.PI, 0.42, 0.36, 0.13, 0.018, 'fB', '#4a60ad', SILVER); diamond(b, 0, 0.66, -0.205, 0.03, 0.06, 'fB', '#7fb6ea');
    drape(b, 0.112, 0.48, -0.164, '#4a60ad', SILVER, 1.46); flake(b, 0, 1.17, backZ(1.17, -0.164, 1.46) - 0.016, 0.075, '#e4effd', CAPE);
    for (const s of SIDES) {
      elbow(b, s, SLATE, SILVER); const t = side(s, 't'), A = side(s, 'a'); skirt(b, 1.4 * s, 0.6, 0.29, 0.12, 5, 0.0, t, s > 0 ? '#4a4b78' : DEEP, { seed: 12 + s }); lined(b, 0.95 * s, 0.4, 0.19, 0.02, 0.014, t, SLATE, SILVER, { mat: 'metal' }); lined(b, 1.0 * s, 0.38, 0.09, 0.02, 0.026, t, '#6b7390', SILVER, { mat: 'metal' });
      // bahu baja kelabu, bulu di tepinya, kristal es tumbuh keluar
      [[1.375, 0.112], [1.43, 0.12]].forEach(([y, k], i) => { const X = armX(y, s) + 0.012 * s; b.add('metal', loft(dense([[y, k, k * 1.08, X], [y + 0.05, k * 0.97, k * 1.04, X - 0.004 * s], [y + 0.1, k * 0.68, k * 0.76, X - 0.02 * s], [y + 0.13, k * 0.2, k * 0.26, X - 0.036 * s]], 10), 20), i ? STONE : SLATE, A, 0.5); band(b, y, k, k * 1.08, 0.06, SILVER, A, X, 0, 0.12); });
      fur(b, 1.355, 0.092, 0.1, 0, 1, 16, 0.045, A, 0, TAU, armX(1.355, s) + 0.01 * s);
      for (const [x, y, z, h, a, r, w] of [[0.262, 1.52, 0.0, 0.2, 0.55, 0.026, 1], [0.29, 1.49, 0.045, 0.15, 0.85, 0.02, 0], [0.29, 1.49, -0.045, 0.17, 0.8, 0.022, 1], [0.236, 1.545, 0.045, 0.13, 0.25, 0.018, 0], [0.235, 1.545, -0.04, 0.15, 0.3, 0.02, 1], [0.315, 1.455, 0.0, 0.13, 1.15, 0.02, 0]]) b.add('ice', shard(r, h, x * s, y, z, z * 6, -a * s), w ? '#bfe6ff' : '#6fb6f0', A, 0.2);
      b.add('cloth', folds([[1.2, 0.056, 0.06, armX(1.2, s)], [1.28, 0.064, 0.07, armX(1.28, s)], [1.38, 0.072, 0.078, armX(1.38, s)], [1.42, 0.07, 0.076, armX(1.42, s)]], 20, 16, 0.05, 2, s, 24), NAVY, A, 0.4);
    }
  },
  (b) => { for (const s of SIDES) { const F = side(s, 'f'), R = [[0.945, 0.05, 0.054, 0.257 * s], [1.04, 0.066, 0.07, 0.25 * s], [1.13, 0.076, 0.08, 0.244 * s], [1.2, 0.07, 0.076, 0.241 * s]], S = skinOf(R); b.add('cloth', loft(dense(R, 12), 18), '#475075', F, 0.4);
    for (let i = 0; i < 3; i++) b.add('metal', plate(S, s > 0 ? 0.0 : -3.1, s > 0 ? 3.1 : 0.0, 0.965 + i * 0.066, 1.045 + i * 0.066, 0.013, 0.012, 8), i % 2 ? STONE : SLATE, F, 0.45); for (const y of [0.965, 1.032, 1.098]) band(b, y, S(Math.PI / 2, y, 0)[0] * s - armX(y, 1) + 0.004, S(0, y, 0)[2] + 0.004, 0.06, SILVER, F, armX(y, s));
    fur(b, 1.185, 0.066, 0.072, 0, 2, 15, 0.045, F, 0, TAU, armX(1.185, s), 0.018); for (const [y, h, a, w] of [[1.06, 0.13, 0.65, 1], [1.12, 0.1, 0.8, 0], [1.0, 0.09, 0.75, 0]]) b.add('ice', shard(0.015, h, 0.31 * s, y, 0, 0, -a * s), w ? '#bfe6ff' : '#6fb6f0', F, 0.2); } },
  (b) => { for (const s of SIDES) { const N = side(s, 'n'), K = side(s, 'k'), T = side(s, 't'), x = 0.11 * s, R = [[0.08, 0.046, 0.054, x], [0.2, 0.054, 0.063, x, -0.006], [0.34, 0.068, 0.077, x, -0.012], [0.47, 0.064, 0.07, x]], S = skinOf(R);
    shoe(b, x, N, '#6a7491', '#262a38'); b.add('metal', ball(0.056, x, 0.05, 0.165, 1, 0.75, 1.15, 10), STONE, N, 0.4); b.add('cloth', loft(dense(R, 12), 18), DEEP, K, 0.4); for (const [y0, y1, a] of [[0.1, 0.23, 1.0], [0.22, 0.42, 1.15]]) b.add('metal', plate(S, -a, a, y0, y1, 0.016, 0, 8), y0 > 0.2 ? STONE : SLATE, K, 0.45);
    for (const [y, k] of [[0.105, 0.052], [0.225, 0.062], [0.335, 0.074]]) b.add('cloth', new THREE.TorusGeometry(1, 0.1, 5, 22).rotateX(Math.PI / 2).scale(k, 0.09, k * 1.13).translate(x, y, -0.006), '#463c3f', K, 0);
    fur(b, 0.45, 0.066, 0.072, 0, 2, 16, 0.05, K, 0, TAU, x, 0.02); b.add('metal', ball(0.064, x, 0.525, 0.026, 0.95, 1.05, 0.95, 10), SLATE, K, 0.4); diamond(b, x, 0.52, 0.096, 0.036, 0.055, K); b.add('cloth', loft([[0.56, 0.064, 0.068, x], [0.74, 0.078, 0.086, 0.106 * s]], 14), NAVY, T, 0.4); } },
  (b) => fists(b, { palm: '#444a5e', finger: '#626a82', back: '#6f7890', thumb: '#5a6178', rock: 1 }, (B, x, s) => {
    b.add('metal', slab((u) => { u.moveTo(-0.096, 0.05); u.lineTo(-0.03, 0.09); u.lineTo(0.07, 0.075); u.lineTo(0.104, 0.0); u.lineTo(0.07, -0.06); u.lineTo(-0.08, -0.055); }, 0.03, 0.012).rotateY((Math.PI / 2) * s).translate(x + 0.086 * s, 0.862, HANDZ), '#7c86a4', B, 0.4); fur(b, 0.925, 0.082, 0.092, 0.012, 2, 18, 0.05, B, 0, TAU, x, 0.016);
    for (let i = 0; i < 3; i++) b.add('ice', shard(0.019, 0.12 - i * 0.015, x + 0.105 * s, 0.875 + (i % 2) * 0.02, HANDZ + 0.055 - i * 0.055, 0, -0.75 * s), i % 2 ? '#bfe6ff' : '#6fb6f0', B, 0.2);
    for (let i = 0; i < 5; i++) fire(b, x + (0.09 + noise(i) * 0.05) * s, 0.8 + (i % 2) * 0.09, HANDZ + 0.09 - i * 0.045, 0.27, 0.62 + noise(i + 5) * 0.3, WISP, B);
  }),
];

// ---------- 8: Flame Berserker ----------
const CHAR = '#3b302e', COAL = '#2b2221', RUST = '#55423c', RED = '#a02018', BLOOD = '#741410', LAVA = '#ff5a12', FLAME = '#ff5a14';
const flame = [
  (b) => { // helm besi hangus bertopeng, mata menyala, api di puncak
    b.add('metal', loft(dense([[1.57, 0.086, 0.098], [1.64, 0.102, 0.12], [1.73, 0.11, 0.13], [1.81, 0.103, 0.124, 0, -0.006], [1.87, 0.074, 0.092, 0, -0.014], [1.905, 0.02, 0.03, 0, -0.022]], 22), 26), CHAR, 'hd', 0.4);
    b.add('cloth', plain(box(0.15, 0.036, 0.03, 0, 1.752, 0.112)), '#0a0605', 'hd', 0); for (const s of SIDES) { b.add('glow', plain(box(0.042, 0.014, 0.012, 0.034 * s, 1.752, 0.13, 0, 0.32 * s, 0.26 * s)), '#ffa21e', 'hd');
      b.add('metal', slab((q) => { q.moveTo(0.006, 1.735); q.lineTo(0.082, 1.75); q.lineTo(0.08, 1.67); q.lineTo(0.036, 1.6); q.lineTo(0.006, 1.585); }, 0.016, 0.006).scale(s, 1, 1).rotateY(0.42 * s).translate(0, 0, 0.14), RUST, 'hd', 0.45); b.add('metal', slab((q) => { q.moveTo(0, 1.775); q.lineTo(0.09, 1.805); q.lineTo(0.086, 1.85); q.lineTo(0, 1.85); }, 0.014, 0.006).scale(s, 1, 1).rotateY(0.42 * s).translate(0, 0, 0.135), RUST, 'hd', 0.4);
      for (let i = 0; i < 3; i++) b.add('glow', box(0.005, 0.034, 0.008, (0.026 + i * 0.016) * s, 1.655 - i * 0.004, 0.142 - i * 0.008, 0, 0.42 * s, 0.1 * s), LAVA, 'hd');
      b.add('metal', horn([[0.09 * s, 1.8, 0.0], [0.15 * s, 1.84, -0.01], [0.17 * s, 1.95, -0.03]], 0.03, 12, 6), CHAR, 'hd', 0.5); b.add('metal', horn([[0.055 * s, 1.86, 0.03], [0.075 * s, 1.93, 0.02], [0.065 * s, 1.99, 0.0]], 0.022, 10, 6), CHAR, 'hd', 0.5); fire(b, 0.09 * s, 1.82, -0.04, 0.16, 0.34, FLAME, 'hd'); }
    b.add('metal', horn([[0, 1.84, 0.1], [0, 1.94, 0.09], [0, 2.02, 0.05]], 0.03, 12, 6), RUST, 'hd', 0.4); b.add('glow', ball(0.012, 0, 1.835, 0.134, 0.8, 1.7, 0.6, 8), LAVA, 'hd'); fire(b, 0, 1.87, -0.03, 0.22, 0.5, FLAME, 'hd'); fire(b, 0.03, 1.86, -0.08, 0.2, 0.38, FLAME, 'hd');
    // syal merah tebal
    b.add('cloth', folds([[1.42, 0.17, 0.142, 0, 0.012], [1.47, 0.186, 0.16, 0, 0.016], [1.53, 0.165, 0.152, 0, 0.012], [1.59, 0.122, 0.13, 0, 0.004], [1.62, 0.108, 0.118]], 26, 24, 0.07, 2.4, 2, 40), RED, 'ch', 0.55);
  },
  (b) => {
    b.add('cloth', loft([lay(1.08, 0), lay(1.2, 0), lay(1.36, 0), lay(1.5, 0)], 18), '#1c1514', TORSO, 0.4); const R = [lay(1.08, 0.004), lay(1.16, 0.006), lay(1.26, 0.008), lay(1.36, 0.012), lay(1.45, 0.012), lay(1.51, 0.004)], T = skinOf(R);
    b.add('glow', loft([lay(1.2, 0.0015), lay(1.3, 0.0065), lay(1.42, 0.0085)], 24), '#e23a08', TORSO); let q = 0; for (const [y0, y1] of [[1.08, 1.135], [1.14, 1.2], [1.206, 1.32], [1.327, 1.5]]) for (const [a0, a1] of [[0.012, 0.55], [0.575, 1.35], [1.37, 2.4], [2.42, 3.13]]) for (const s of SIDES) b.add('cloth', plain(plate(T, s > 0 ? a0 : -a1, s > 0 ? a1 : -a0, y0, y1, 0.012 + noise(q++) * 0.012, (noise(q) - 0.5) * 0.02)), q % 3 ? CHAR : RUST, TORSO, 0.4);
    // kain merah menyilang di dada, rantai di atasnya
    b.add('cloth', plate(T, 0.2, 1.0, 1.1, 1.5, 0.03, 0.05, 8), RED, TORSO, 0.55);
    chain(b, [[0.2, 1.47, 0.09], [0.1, 1.37, 0.17], [0, 1.27, 0.168], [-0.1, 1.17, 0.142], [-0.16, 1.09, 0.06]], TORSO, 17); chain(b, [[-0.2, 1.47, 0.09], [-0.1, 1.37, 0.17], [0.0, 1.265, 0.176], [0.1, 1.17, 0.142], [0.16, 1.09, 0.06]], TORSO, 17); b.add('metal', ball(0.032, 0, 1.268, 0.176, 0.8, 1, 0.5, 8), RUST, TORSO, 0.3);
    // sabuk berlapis, rantai pinggang
    for (const [y, h, c] of [[1.045, 0.024, COAL], [0.988, 0.022, '#3a2620']]) b.add('cloth', loft([[y - h, 0.158, 0.132], [y - h * 0.7, 0.167, 0.141], [y + h * 0.7, 0.166, 0.14], [y + h, 0.156, 0.13]], 22), c, 'hp', 0.35); b.add('metal', slab((p) => { p.moveTo(0, 0.05); p.lineTo(0.055, 0.015); p.lineTo(0.04, -0.04); p.lineTo(0, -0.06); p.lineTo(-0.04, -0.04); p.lineTo(-0.055, 0.015); }, 0.018, 0.006).translate(0, 1.02, 0.148), RUST, 'hp', 0.3); b.add('glow', ball(0.014, 0, 1.02, 0.164, 0.8, 1.6, 0.5, 8), LAVA, 'hp');
    chain(b, [[-0.165, 1.0, 0.03], [-0.1, 0.95, 0.125], [0, 0.925, 0.158], [0.1, 0.95, 0.125], [0.165, 1.0, 0.03]], 'hp', 15, 0.014);
    skirt(b, 0, 0.8, 0.3, 0.14, 6, 0.004, 'fF', BLOOD, { seed: 6 }); skirt(b, 0, 0.36, 0.34, 0.14, 3, 0.018, 'fF', RED, { seed: 2 }); skirt(b, 0, 0.3, 0.14, 0.05, 1, 0.026, 'fF', CHAR, { mat: 'metal', tip: 0.07 }); skirt(b, Math.PI, 1.1, 0.34, 0.2, 8, 0.004, 'fB', BLOOD, { seed: 7 });
    b.add('cloth', cape(0.165, 0.27, 0.8, 1.5, -0.155, 0.2, 6), BLOOD, CAPE, 0.3); b.add('cloth', cape(0.158, 0.258, 0.78, 1.5, -0.164, 0.2, 6), RED, CAPE, 0.5); b.add('cloth', folds([[1.36, 0.09, 0.03, 0, -0.165], [1.42, 0.14, 0.05, 0, -0.162], [1.49, 0.15, 0.06, 0, -0.14], [1.55, 0.11, 0.05, 0, -0.11]], 18, 18, 0.09, 2, 4, 28), RED, 'ch', 0.6);
    chain(b, [[0.18, 1.42, -0.17], [0.06, 1.32, -0.2], [-0.07, 1.2, -0.21], [-0.19, 1.08, -0.2]], CAPE, 17); chain(b, [[-0.18, 1.36, -0.17], [-0.05, 1.27, -0.205], [0.08, 1.14, -0.215], [0.2, 1.0, -0.215]], CAPE, 18);
    for (const s of SIDES) {
      elbow(b, s, COAL, RUST); const t = side(s, 't'), A = side(s, 'a'); skirt(b, 1.4 * s, 0.6, 0.3, 0.17, 5, 0.0, t, s > 0 ? RED : BLOOD, { seed: 14 + s }); skirt(b, 0.95 * s, 0.36, 0.13, 0.03, 1, 0.014, t, CHAR, { mat: 'metal', tip: 0.08 }); skirt(b, 1.6 * s, 0.34, 0.12, 0.03, 1, 0.016, t, COAL, { mat: 'metal', tip: 0.07 });
      // lengan atas retak menyala, bahu besi tajam
      cracked(b, [[1.19, 0.058, 0.063, armX(1.19, s)], [1.28, 0.066, 0.072, armX(1.28, s)], [1.4, 0.076, 0.082, armX(1.4, s)]], 3, 6, 3 + s, A);
      [[1.37, 0.106], [1.425, 0.118]].forEach(([y, k], i) => { const X = armX(y, s) + 0.014 * s, C = [[y, k, k * 1.08, X], [y + 0.05, k * 0.97, k * 1.04, X - 0.004 * s], [y + 0.1, k * 0.7, k * 0.78, X - 0.02 * s], [y + 0.132, k * 0.2, k * 0.26, X - 0.036 * s]]; if (i) cracked(b, C, 2, 6, 21 + s, A, 0.022, 0.014); else b.add('metal', loft(dense(C, 8), 18), COAL, A, 0.5); band(b, y, k + 0.004, k * 1.08 + 0.004, 0.07, RUST, A, X, 0, 0.13); });
      for (const [x, y, z, l] of [[0.26, 1.53, 0, 0.17], [0.3, 1.48, 0.05, 0.12], [0.3, 1.48, -0.05, 0.13], [0.225, 1.55, 0.05, 0.1]]) b.add('metal', horn([[x * s, y, z], [(x + 0.03) * s, y + l * 0.55, z * 1.2], [(x + 0.028) * s, y + l, z * 1.3]], 0.02, 10, 5), RUST, A, 0.5);
      for (const [x, y, z, w, h] of [[0.27, 1.5, 0.05, 0.2, 0.42], [0.3, 1.46, -0.04, 0.22, 0.5], [0.24, 1.54, -0.02, 0.18, 0.36]]) fire(b, x * s, y, z, w, h, FLAME, A);
    }
  },
  (b) => { for (const s of SIDES) { const F = side(s, 'f'); cracked(b, [[0.94, 0.05, 0.054, 0.257 * s], [1.04, 0.067, 0.071, 0.25 * s], [1.13, 0.077, 0.081, 0.244 * s], [1.205, 0.07, 0.076, 0.241 * s]], 4, 6, 9 + s, F, 0.022, 0.013); for (const [y, k] of [[1.2, 0.082], [1.06, 0.076]]) band(b, y, k, k * 1.05, 0.1, RUST, F, armX(y, s));
    for (let i = 0; i < 3; i++) b.add('metal', horn([[0.31 * s, 1.15 - i * 0.075, 0], [0.335 * s, 1.18 - i * 0.075, 0], [0.34 * s, 1.24 - i * 0.075, -0.01]], 0.015, 8, 5), CHAR, F, 0.4); for (const [y, z, h] of [[1.0, 0.04, 0.38], [1.1, -0.04, 0.42], [1.17, 0.03, 0.34]]) fire(b, 0.285 * s, y, z, 0.2, h, FLAME, F); } },
  (b) => { for (const s of SIDES) { const N = side(s, 'n'), K = side(s, 'k'), T = side(s, 't'), x = 0.11 * s; shoe(b, x, N, CHAR, '#c23a0c'); b.add('metal', ball(0.056, x, 0.052, 0.165, 1, 0.75, 1.15, 10), RUST, N, 0.4); cracked(b, [[0.08, 0.046, 0.054, x], [0.2, 0.055, 0.064, x, -0.006], [0.34, 0.069, 0.078, x, -0.012], [0.46, 0.065, 0.071, x]], 4, 5, 15 + s, K, 0.022, 0.012);
    for (const [y, k] of [[0.11, 0.054], [0.29, 0.074]]) band(b, y, k, k * 1.12, 0.1, RUST, K, x, -0.004); b.add('metal', ball(0.066, x, 0.51, 0.022, 0.95, 1, 0.95, 10), COAL, K, 0.4);
    b.add('metal', slab((q) => { q.moveTo(0, 0.12); q.lineTo(0.052, 0.03); q.lineTo(0.034, -0.06); q.lineTo(0, -0.09); q.lineTo(-0.034, -0.06); q.lineTo(-0.052, 0.03); }, 0.018, 0.007).rotateX(-0.12).translate(x, 0.515, 0.09), RUST, K, 0.4); b.add('metal', slab((q) => { q.moveTo(0, 0.07); q.lineTo(0.028, 0.015); q.lineTo(0, -0.05); q.lineTo(-0.028, 0.015); }, 0.014, 0.005).rotateX(-0.12).translate(x, 0.515, 0.106), CHAR, K, 0.3); b.add('cloth', loft([[0.56, 0.064, 0.068, x], [0.74, 0.078, 0.086, 0.106 * s]], 14), '#2a1f1c', T, 0.4); } },
  (b) => fists(b, { palm: '#f0400a', finger: CHAR, back: COAL, thumb: CHAR, rock: 1, glow: 1 }, (B, x, s) => {
    cracked(b, [[0.775, 0.06, 0.094, x, HANDZ], [0.812, 0.08, 0.107, x, HANDZ], [0.86, 0.085, 0.11, x, HANDZ], [0.905, 0.08, 0.1, x, HANDZ], [0.945, 0.062, 0.074, x, HANDZ * 0.6]], 4, 7, 31 + s, B, 0.03, 0.01);
    band(b, 0.938, 0.088, 0.096, 0.14, RUST, B, x, 0.012, 0.14); for (let i = 0; i < 7; i++) fire(b, x + (noise(i * 3) - 0.35) * 0.13 * s, 0.79 + noise(i + 2) * 0.11, HANDZ + 0.1 - i * 0.033, 0.2, 0.42 + noise(i + 9) * 0.26, FLAME, B);
  }),
];

/** Pelindung siku: menutup celah antara lengan atas dan bawah saat lengan ditekuk. */
const elbow = (b, s, col, trim) => { const J = s > 0 ? ['aL', 1.21, 0.05, 'fL'] : ['aR', 1.21, 0.05, 'fR'], x = armX(1.205, s); b.add('metal', ball(0.073, x, 1.205, -0.002, 1, 0.95, 1.06, 14), col, J, 0.35); if (trim) b.add('metal', ball(0.03, x + 0.02 * s, 1.2, -0.068, 1, 1.4, 0.6, 10), trim, J, 0.2); };
/** Sepatu berujung bulat dengan sol tebal. */
function shoe(b, x, N, col, sole) {
  b.add('metal', loft(dense([[-0.085, 0.026, 0.028], [-0.07, 0.044, 0.046], [0.02, 0.048, 0.052], [0.12, 0.054, 0.04, 0, 0.01], [0.19, 0.042, 0.03, 0, 0.018], [0.218, 0.014, 0.012, 0, 0.024]], 14), 14).rotateX(Math.PI / 2).scale(1.2, 1.15, 1.18).translate(x, 0.054, 0), col, N, 0.4);
  b.add('cloth', slab((q) => { q.moveTo(-0.05, -0.08); q.quadraticCurveTo(0, -0.11, 0.05, -0.08); q.quadraticCurveTo(0.07, 0.13, 0.044, 0.225); q.quadraticCurveTo(0, 0.262, -0.044, 0.225); q.quadraticCurveTo(-0.07, 0.13, -0.05, -0.08); }, 0.016, 0.004).rotateX(Math.PI / 2).translate(x, 0.012, 0), sole, N, 0);
}
/** Kepalan raksasa berjari sungguhan di balik ruas zirah. rock = ruas batu kusam, glow = celahnya menyala. more = hiasan per tangan. */
function fists(b, C, more) {
  for (const s of SIDES) { const B = side(s, 'h'), x = HANDX * s; b.add(C.glow ? 'glow' : 'cloth', handFlesh(s), C.palm, B, 0.15); b.add(C.rock ? 'cloth' : 'metal', lames(s), C.finger, B, 0.25); more(B, x, s); }
}
/** Bagian per set, urutan sama dengan PARTS: tudung, rompi, sarung, sepatu, tinju. */
export const BRUTE = { 6: knight, 7: frost, 8: flame };
