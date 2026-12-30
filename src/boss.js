import * as THREE from 'three';
import { Builder, BONES, TORSO, arm, leg, rig } from './model.js';
import { loft, ball, plain, flap, slab, leaf, horn, shard, seam } from './shapes.js';
import { BOSS } from './raid.js';

// Rangka sama dengan petarung, bahu dan pinggul lebih lebar supaya badannya besar.
const X = { aL: 0.35, fL: 0.41, hL: 0.44, tL: 0.15, kL: 0.165, nL: 0.17 };
const RIG = BONES.map(([n, p, x, y, z]) => { const k = n.replace('R', 'L'); return [n, p, X[k] ? X[k] * Math.sign(x) : x, y, z]; });
const SKIN = '#c98f6a', SKIN2 = '#b57b58', ICE = '#7fd0f0', ICE2 = '#4a9fd8', FROST = '#d8f4ff', STEEL = '#b9c3d0', GOLD = '#d9a441', NAVY = '#3f68b8', DARK = '#3a465c', CORE = '#8ff4ff';
const path = (p) => (q) => { p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); };

function build() {
  const b = new Builder(), add = (...a) => b.add(...a);
  const chest = [[1.06, 0.17, 0.13], [1.14, 0.165, 0.125], [1.24, 0.2, 0.14], [1.34, 0.255, 0.17, 0, 0.01], [1.44, 0.3, 0.185, 0, 0.01], [1.52, 0.27, 0.16], [1.58, 0.16, 0.12], [1.62, 0.1, 0.09]];
  add('cloth', plain(loft([[0.9, 0.17, 0.14], [0.98, 0.2, 0.15], ...chest], 20)), SKIN, TORSO);
  for (const s of [1, -1]) { add('cloth', plain(ball(0.105, 0.108 * s, 1.43, 0.125, 1.15, 0.8, 0.62)), SKIN, 'ch', 0.5); for (let i = 0; i < 3; i++) add('cloth', plain(ball(0.05, 0.052 * s, 1.27 - i * 0.075, 0.125 - i * 0.006, 1, 0.72, 0.5)), SKIN, i ? 'sp' : 'ch', 0.5); }
  // kepala: rahang tegas, alis berat, rambut kristal ke belakang
  add('cloth', plain(loft([[1.5, 0.095, 0.095], [1.66, 0.075, 0.08]])), SKIN2, 'hd');
  add('cloth', plain(loft([[1.62, 0.045, 0.05, 0, 0.035], [1.655, 0.075, 0.085, 0, 0.02], [1.72, 0.09, 0.105, 0, 0.008], [1.79, 0.096, 0.112], [1.86, 0.082, 0.1, 0, -0.008], [1.9, 0.035, 0.05, 0, -0.012]], 16)), SKIN, 'hd');
  add('cloth', plain(ball(0.018, 0, 1.735, 0.115, 0.8, 1.3, 1.1)), SKIN, 'hd'); add('cloth', plain(ball(0.032, 0, 1.675, 0.092, 1.3, 0.45, 0.6)), '#4a2a22', 'hd');
  for (const s of [1, -1]) { add('cloth', plain(ball(0.03, 0.038 * s, 1.782, 0.098, 1.3, 0.45, 0.7)), SKIN2, 'hd'); add('glow', ball(0.013, 0.038 * s, 1.762, 0.106, 1.4, 0.6, 0.6), CORE, 'hd'); add('ice', leaf(0.07, 0.02, 0.012 * s, 1.795, 0.105, 0.2, 0, -1.25 * s), ICE, 'hd'); add('cloth', plain(ball(0.024, 0.098 * s, 1.755, 0, 0.4, 1.2, 0.8)), SKIN2, 'hd'); }
  for (const [x, z, h, rx, rz, r] of [[0, 0.075, 0.2, 0.15, 0, 0.034], [0.045, 0.06, 0.2, 0.05, -0.35, 0.032], [-0.045, 0.06, 0.2, 0.05, 0.35, 0.032], [0, 0.02, 0.27, -0.35, 0, 0.04], [0.06, 0.01, 0.25, -0.35, -0.5, 0.036], [-0.06, 0.01, 0.25, -0.35, 0.5, 0.036], [0.03, -0.05, 0.28, -0.85, -0.25, 0.04], [-0.03, -0.05, 0.28, -0.85, 0.25, 0.04], [0.075, -0.045, 0.23, -0.8, -0.8, 0.034], [-0.075, -0.045, 0.23, -0.8, 0.8, 0.034], [0, -0.09, 0.26, -1.4, 0, 0.038], [0.055, -0.085, 0.22, -1.5, -0.4, 0.034], [-0.055, -0.085, 0.22, -1.5, 0.4, 0.034]]) add('ice', shard(r, h, x, 1.86, z, rx, rz), h > 0.24 ? ICE2 : ICE, 'hd');
  // zirah dada: tali baja menyilang, inti es di tengah
  const at = (a, y0, y1) => chest.filter((r) => r[0] >= y0 && r[0] <= y1).map(([y, x, z, cx = 0, cz = 0]) => new THREE.Vector3(cx + Math.sin(a + (y - 1.34) * 2.4) * x * 1.03, y, cz + Math.cos(a + (y - 1.34) * 2.4) * z * 1.05));
  for (const s of [1, -1]) { const p = at(0, 1.1, 1.55).map((v) => new THREE.Vector3(v.x * s, v.y, v.z)); add('metal', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 20, 0.024, 6), STEEL, TORSO); }
  add('metal', loft([[1.5, 0.285, 0.18, 0, 0.005], [1.55, 0.25, 0.165], [1.6, 0.15, 0.13], [1.63, 0.125, 0.12]], 18), STEEL, 'ch'); add('metal', new THREE.TorusGeometry(1, 0.06, 6, 28).rotateX(Math.PI / 2).scale(0.287, 0.2, 0.184).translate(0, 1.505, 0.005), GOLD, 'ch', 0);
  add('metal', new THREE.TorusGeometry(0.058, 0.014, 6, 16).translate(0, 1.36, 0.2), GOLD, 'ch', 0); add('glow', ball(0.044, 0, 1.36, 0.198, 1, 1, 0.6), CORE, 'ch');
  // sabuk, kain, pelindung paha
  add('metal', loft([[0.99, 0.212, 0.162], [1.0, 0.225, 0.175], [1.07, 0.205, 0.16], [1.08, 0.19, 0.15]], 20), GOLD, 'hp'); add('metal', slab(path([[0, -0.075], [0.08, 0], [0, 0.075], [-0.08, 0]]), 0.03, 0.012).translate(0, 1.035, 0.185), STEEL, 'hp'); add('glow', ball(0.03, 0, 1.035, 0.212, 1, 1.3, 0.5), CORE, 'hp');
  add('cloth', flap(0.12, 0.56, 1.0, 0.18, 0.12), NAVY, 'fF', 0.5); add('cloth', flap(0.15, 0.62, 1.0, -0.17, 0.14), NAVY, 'fB', 0.5); add('metal', flap(0.135, 0.58, 1.0, 0.172, 0.13), GOLD, 'fF', 0.4);
  for (const s of [1, -1]) {
    const A = arm(s), L = leg(s), S = s > 0 ? 'L' : 'R', x = (v) => v * s, fat = (a) => a.map(([y, r, c]) => [y, r, r * 1.04, x(c)]);
    add('cloth', plain(loft(fat([[1.6, 0.05, 0.3], [1.56, 0.105, 0.335], [1.48, 0.125, 0.355], [1.4, 0.108, 0.37], [1.31, 0.1, 0.385], [1.21, 0.074, 0.41], [1.14, 0.088, 0.418], [1.05, 0.078, 0.428], [0.95, 0.054, 0.438]]), 14)), SKIN, A);
    add('cloth', plain(ball(0.068, x(0.44), 0.865, 0.01, 0.85, 1.15, 1.1)), SKIN2, 'h' + S);
    // pauldron baja dengan bongkah kristal
    add('metal', loft([[1.7, 0.05, 0.05, x(0.33)], [1.68, 0.12, 0.13, x(0.35)], [1.6, 0.178, 0.18, x(0.375)], [1.5, 0.185, 0.185, x(0.395)], [1.45, 0.165, 0.17, x(0.4)]], 16), STEEL, 'a' + S); add('metal', new THREE.TorusGeometry(0.182, 0.016, 6, 24).rotateX(Math.PI / 2).translate(x(0.397), 1.475, 0), GOLD, 'a' + S, 0);
    for (const [px, y, z, h, rx, rz, r] of [[0.36, 1.66, 0, 0.42, 0, -0.35, 0.075], [0.44, 1.62, 0.05, 0.34, 0.35, -0.75, 0.065], [0.44, 1.62, -0.07, 0.36, -0.45, -0.7, 0.065], [0.31, 1.68, -0.07, 0.32, -0.4, 0.02, 0.055], [0.31, 1.68, 0.07, 0.26, 0.4, 0, 0.05], [0.5, 1.55, 0, 0.28, 0, -1.25, 0.055]]) add('ice', shard(r, h, x(px), y, z, rx, rz * s), h > 0.33 ? ICE : ICE2, 'a' + S);
    // sarung lengan
    add('metal', loft([[1.15, 0.1, 0.105, x(0.418)], [1.1, 0.108, 0.112, x(0.422)], [0.96, 0.076, 0.08, x(0.437)], [0.93, 0.082, 0.086, x(0.44)]], 14), STEEL, 'f' + S); for (const [y, r, c] of [[1.12, 0.11, 0.42], [0.945, 0.084, 0.439]]) add('metal', new THREE.TorusGeometry(r, 0.012, 6, 20).rotateX(Math.PI / 2).translate(x(c), y, 0), GOLD, 'f' + S, 0);
    for (const [y, h] of [[1.08, 0.26], [1.0, 0.18]]) add('ice', shard(0.036, h, x(0.5), y, -0.02, -0.5, -0.9 * s), ICE, 'f' + S);
    // kaki
    add('cloth', loft([[1.0, 0.11, 0.13, x(0.12)], [0.9, 0.128, 0.14, x(0.15)], [0.78, 0.118, 0.13, x(0.155)], [0.64, 0.094, 0.104, x(0.162)], [0.52, 0.082, 0.09, x(0.165)], [0.4, 0.09, 0.1, x(0.167), -0.014], [0.25, 0.068, 0.076, x(0.169)], [0.09, 0.055, 0.062, x(0.17)]], 14), DARK, L);
    add('metal', loft([[0.47, 0.1, 0.11, x(0.166)], [0.42, 0.108, 0.12, x(0.167), 0], [0.26, 0.086, 0.094, x(0.169)], [0.12, 0.078, 0.086, x(0.17)], [0.1, 0.085, 0.094, x(0.17)]], 14), STEEL, 'k' + S); add('metal', new THREE.TorusGeometry(0.11, 0.013, 6, 20).rotateX(Math.PI / 2).translate(x(0.166), 0.455, 0), GOLD, 'k' + S, 0);
    add('metal', ball(0.075, x(0.165), 0.53, 0.06, 1, 1, 0.7), STEEL, 'k' + S); add('ice', shard(0.042, 0.24, x(0.165), 0.55, 0.1, 0.55, 0), ICE, 'k' + S); add('ice', shard(0.034, 0.18, x(0.235), 0.4, 0.01, 0.1, -0.7 * s), ICE2, 'k' + S);
    add('metal', ball(0.092, x(0.17), 0.055, 0.055, 0.88, 0.62, 1.65), STEEL, 'n' + S); for (const q of [-1, 0, 1]) add('ice', shard(0.024, 0.1, x(0.17) + q * 0.045, 0.04, 0.17, 1.45, 0), ICE2, 'n' + S);
    add('metal', leaf(0.3, 0.1, x(0.2), 1.0, 0.05, Math.PI, 0, 0.18 * s), STEEL, 't' + S); add('metal', leaf(0.2, 0.05, x(0.2), 0.99, 0.066, Math.PI, 0, 0.18 * s), GOLD, 't' + S);
  }
  // pedang raksasa dari es, di tangan kanan: x = panjang bilah, y = lebar
  const put = (g) => g.rotateY(-Math.PI / 2).translate(-0.44, 0.86, 0), sw = (m, p, d, bv, col, sh = 0.1) => add(m, put(slab(path(p), d, bv, 4)), col, 'hR', sh);
  add('cloth', put(new THREE.CylinderGeometry(0.024, 0.026, 0.42, 8).rotateZ(Math.PI / 2).translate(-0.04, 0, 0)), '#2a1c14', 'hR'); add('metal', put(ball(0.045, -0.26, 0, 0)), GOLD, 'hR');
  sw('metal', [[0.13, -0.2], [0.24, -0.09], [0.24, 0.09], [0.13, 0.2], [0.18, 0.05], [0.18, -0.05]], 0.06, 0.012, GOLD);
  sw('ice', [[0.2, -0.09], [0.36, -0.2], [0.44, -0.14], [0.8, -0.19], [0.88, -0.14], [1.2, -0.18], [1.62, 0.02], [1.3, 0.13], [1.02, 0.12], [0.94, 0.19], [0.62, 0.13], [0.54, 0.2], [0.36, 0.17], [0.2, 0.09]], 0.045, 0.035, ICE2, 0.25);
  sw('ice', [[0.24, -0.05], [0.4, -0.1], [1.15, -0.1], [1.5, 0.015], [1.15, 0.06], [0.4, 0.09], [0.24, 0.05]], 0.12, 0.014, FROST, 0.25); sw('glow', [[0.3, -0.012], [1.36, -0.006], [1.36, 0.008], [0.3, 0.014]], 0.158, 0.002, CORE);
  for (const [u, v, rz] of [[0.3, 0.12, 0.6], [0.3, -0.12, Math.PI - 0.6], [0.22, 0.1, 0.9], [0.22, -0.1, Math.PI - 0.9]]) add('ice', put(shard(0.04, 0.24, u, v, 0, 0, rz)), ICE, 'hR');
  return b;
}

let made;
export function makeBoss() {
  made ??= build(); const m = rig(RIG, made.geo(), 1.13 * BOSS.scale);
  m.edge = { R: [new THREE.Vector3(0, -0.04, 0.4), new THREE.Vector3(0, -0.03, 1.58)], L: [new THREE.Vector3(), new THREE.Vector3()] }; return m;
}
