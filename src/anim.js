import { BONE_NAMES } from './model.js';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { CLASSES } from './classes.js';
import { DEAD, DOWN, DRAG, Ground, HITS, REBOUND, limp } from './fall.js';

// Pose = {tulang:[x,y,z]}. x: ayun depan(-)/belakang(+), z: buka ke samping, y: putar.
// ekstra: py = tinggi pinggul (null = kaki otomatis menapak), spin = putaran badan.
const N = BONE_NAMES.length, IDX = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i * 3]));
const PY = N * 3, SPIN = N * 3 + 1, LIFT = N * 3 + 2, SIZE = N * 3 + 3;
const L1 = 0.44, L2 = 0.43;

const STANCE = {
  hp: [0.06, 0.4, 0], sp: [0.14, -0.15, 0], ch: [0.1, -0.2, 0], hd: [-0.16, -0.05, 0],
  aL: [0.12, -0.1, 0.52], fL: [-0.62, 0, 0], hL: [0.35, 0.35, 0.1], aR: [0.22, 0.1, -0.55], fR: [-0.55, 0, 0], hR: [0.4, -0.35, -0.1],
  tL: [-0.5, 0, 0.16], kL: [0.62, 0, 0], tR: [0.12, 0, -0.18], kR: [0.5, 0, 0], fF: [0, 0, 0], fB: [0, 0, 0],
};
const SWAP = { L: 'R', R: 'L' };
export const mir = (p) => {
  const o = {};
  for (const [k, v] of Object.entries(p)) {
    if (Array.isArray(v)) { const n = SWAP[k[1]] ? k[0] + SWAP[k[1]] : k; o[n] = [v[0], -v[1], -v[2]]; } else o[k] = k === 'spin' ? -v : v;
  }
  return o;
};
const P = (p, base = STANCE) => {
  const a = new Float32Array(SIZE); a[PY] = NaN;
  for (const s of [base, p]) for (const [k, v] of Object.entries(s)) {
    if (k === 'py') a[PY] = v; else if (k === 'spin') a[SPIN] = v; else if (k === 'lift') a[LIFT] = v; else a.set(v, IDX[k]);
  }
  return a;
};
const T = Math.PI * 2;
// [waktu, pose]. Antar pose dihubungkan kurva Hermite monoton: laju bersambung di tiap pose dan tidak pernah kelewatan.
const clip = (keys, base, loop) => {
  const K = keys.map(([t, p]) => ({ t, p: P(p, base) })), n = K.length, mixed = K.some((k) => k.p[PY] === k.p[PY]);
  for (const k of K) { k.auto = k.p[PY] !== k.p[PY]; if (k.auto && mixed) k.p[PY] = plant(k.p); k.m = new Float32Array(SIZE); }
  for (let q = 0; q < SIZE; q++) for (let i = 1; i < n - 1; i++) {
    const a = K[i - 1], b = K[i], c = K[i + 1], h0 = b.t - a.t, h1 = c.t - b.t, d0 = (b.p[q] - a.p[q]) / h0, d1 = (c.p[q] - b.p[q]) / h1;
    if (d0 * d1 > 0) { const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0; b.m[q] = (w0 + w1) / (w0 / d0 + w1 / d1); }
  }
  return { keys: K, loop, end: K[n - 1].t };
};
function plant(p) {
  const l = (t, k) => Math.cos(p[t] + p[0] * 0.6) * L1 + Math.cos(p[t] + p[k] + p[0] * 0.6) * L2;
  return Math.max(l(IDX.tL, IDX.kL), l(IDX.tR, IDX.kR)) - (L1 + L2);
}

const S1W = { hp: [0.05, -0.25, 0], sp: [0.12, -0.3, 0], ch: [0, -0.65, -0.1], hd: [-0.1, 0.8, 0], aR: [-0.5, -0.9, -1.75], fR: [-1.0, 0, 0], hR: [0.7, 0, 0], aL: [-0.6, 0.2, 0.55], tL: [-0.35, 0, 0.12], tR: [0.2, 0, -0.2] };
const S1H = { hp: [0.18, 0.5, 0], sp: [0.25, 0.35, 0], ch: [0.18, 0.7, 0], hd: [-0.2, -0.85, 0], aR: [0.1, 1.45, -1.15], fR: [-0.12, 0, 0], hR: [1.25, 0, 0], aL: [0.7, 0, 0.7], tL: [0.5, 0, 0.14], kL: [0.35, 0, 0], tR: [-0.75, 0, -0.1], kR: [0.75, 0, 0] };
const CROSSW = { hp: [-0.1, 0, 0], ch: [-0.25, 0, 0], aR: [-0.4, -0.6, -2.1], aL: [-0.4, 0.6, 2.1], fR: [-0.8, 0, 0], fL: [-0.8, 0, 0], hL: [0.9, 0, 0], hR: [0.9, 0, 0], tL: [-0.9, 0, 0.1], kL: [1.3, 0, 0] };
const CROSSH = { hp: [0.25, 0, 0], sp: [0.3, 0, 0], ch: [0.2, 0, 0], hd: [-0.35, 0, 0], aR: [-0.15, 1.35, -1.25], aL: [-0.15, -1.35, 1.25], fR: [-0.3, 0, 0], fL: [-0.3, 0, 0], hL: [1.25, 0, 0], hR: [1.25, 0, 0], tL: [-0.8, 0, 0.14], kL: [0.85, 0, 0], tR: [0.55, 0, -0.14], kR: [0.4, 0, 0] };
const UP2 = { hp: [-0.15, 0, 0], ch: [-0.35, 0, 0], hd: [0.2, 0, 0], aL: [-2.9, 0, 0.35], aR: [-2.9, 0, -0.35], fL: [-0.6, 0, 0], fR: [-0.6, 0, 0], hL: [0.7, 0, 0], hR: [0.7, 0, 0], tL: [-1.1, 0, 0.12], kL: [1.7, 0, 0], tR: [0.3, 0, -0.12], kR: [1.2, 0, 0] };
const SLAM = { hp: [0.55, 0, 0], sp: [0.35, 0, 0], ch: [0.25, 0, 0], hd: [-0.6, 0, 0], aL: [-0.75, 0, 0.18], aR: [-0.75, 0, -0.18], fL: [-0.15, 0, 0], fR: [-0.15, 0, 0], hL: [0.75, 0, 0], hR: [0.75, 0, 0], tL: [-1.7, 0, 0.2], kL: [1.75, 0, 0], tR: [-0.35, 0, -0.2], kR: [1.55, 0, 0] };
const TUCK = { sp: [0.7, 0, 0], ch: [0.6, 0, 0], hd: [0.6, 0, 0], aL: [-0.9, 0, 0.5], aR: [-0.9, 0, -0.5], fL: [-1.3, 0, 0], fR: [-1.3, 0, 0], tL: [-2.1, 0, 0.1], tR: [-1.9, 0, -0.1], kL: [2.3, 0, 0], kR: [2.2, 0, 0] };
const LIE = { hp: [-1.5, 0, 0], sp: [0.05, 0, 0], ch: [0.05, 0.1, 0], hd: [0.1, 0.5, 0], aL: [-0.1, 0, 1.2], aR: [0.1, 0, -1.4], fL: [-0.3, 0, 0], fR: [-0.2, 0, 0], tL: [-0.35, 0, 0.2], kL: [0.7, 0, 0], tR: [0, 0, -0.25], kR: [0.15, 0, 0], py: -0.86 };

// ayunan lanjut sesudah tebasan, supaya tangan tidak berhenti mendadak
const S1F = { ...S1H, ch: [0.2, 0.86, 0], hp: [0.18, 0.58, 0], aR: [0.2, 1.8, -0.95], hR: [1.35, 0, 0], aL: [0.85, 0, 0.62] };
// tebasan silang: dua bilah mulai menyilang rendah, lalu naik ke atas-luar dan membentuk X di depan dada
const XR = (y, z, x = 0) => [x, y, z];
const XW = { hp: [-0.06, 0, 0], sp: [-0.1, 0, 0], ch: [-0.34, 0, 0], hd: [0.16, 0, 0], aR: XR(-0.2, -2.3, -0.2), aL: XR(0.2, 2.3, -0.2), fR: [-0.4, 0, 0], fL: [-0.4, 0, 0], hR: [0.75, 0, 0], hL: [0.75, 0, 0], tL: [-0.75, 0, 0.14], kL: [1.0, 0, 0], tR: [0.3, 0, -0.14], kR: [0.45, 0, 0] };
const XH = { hp: [0.26, 0, 0], sp: [0.28, 0, 0], ch: [0.24, 0, 0], hd: [-0.46, 0, 0], aR: XR(2.0, -0.95, -0.16), aL: XR(-2.0, 0.95, 0.04), fR: [-0.12, 0, 0], fL: [-0.12, 0, 0], hR: [1.35, 0, 0], hL: [1.35, 0, 0], tL: [-0.95, 0, 0.15], kL: [1.0, 0, 0], tR: [0.62, 0, -0.15], kR: [0.4, 0, 0] };
const XF = { ...XH, sp: [0.32, 0, 0], ch: [0.3, 0, 0], aR: XR(2.35, -0.7, -0.05), aL: XR(-2.35, 0.7, 0.15) };
const XU = { ...XW, sp: [-0.14, 0, 0], ch: [-0.4, 0, 0], aR: XR(-0.35, -2.5, -0.3), aL: XR(0.35, 2.5, -0.3) };

// boss: ayunan berat satu pedang, ancang-ancang panjang supaya terbaca
const BW = { ...S1W, ch: [-0.05, -0.85, -0.1], hp: [0.02, -0.4, 0], aR: [-0.5, -1.0, -1.9], tR: [0.3, 0, -0.28], tL: [-0.45, 0, 0.24], kL: [0.5, 0, 0] }, BO = { hp: [-0.12, 0, 0], sp: [-0.18, 0, 0], ch: [-0.3, 0, 0], hd: [-0.35, 0, 0], aL: [-0.2, 0.3, 1.25], aR: [-0.2, -0.3, -1.25], fL: [-0.7, 0, 0], fR: [-0.6, 0, 0], hR: [0.8, 0, 0], tL: [-0.4, 0, 0.32], kL: [0.55, 0, 0], tR: [-0.2, 0, -0.32], kR: [0.45, 0, 0] };
const BC = { hp: [0.4, 0, 0], sp: [0.35, 0, 0], ch: [0.35, 0, 0], hd: [0.1, 0, 0], aL: [-0.9, -0.7, 0.25], aR: [-0.9, 0.7, -0.25], fL: [-1.5, 0, 0], fR: [-1.3, 0, 0], hR: [1.2, 0, 0], tL: [-1.5, 0, 0.3], kL: [1.6, 0, 0], tR: [-0.6, 0, -0.3], kR: [1.5, 0, 0] }, BU = { hp: [0, 0.2, 0], ch: [-0.2, 0.25, 0], hd: [-0.35, -0.2, 0], aR: [-2.9, 0, -0.25], fR: [-0.15, 0, 0], hR: [1.45, 0, 0], aL: [-0.3, 0.2, 0.95], fL: [-1.0, 0, 0], tL: [-0.4, 0, 0.26], kL: [0.45, 0, 0], tR: [0.05, 0, -0.26], kR: [0.25, 0, 0] };
const BD = { ...SLAM, aL: [-0.95, -0.35, 0.05], aR: [-0.95, 0.2, -0.1], hR: [0.95, 0, 0] }, BH = { ...UP2, aL: [-2.7, -0.4, 0.1], aR: [-2.8, 0.2, -0.2], tL: [-0.7, 0, 0.24], kL: [0.9, 0, 0], tR: [0.2, 0, -0.24], kR: [0.5, 0, 0] };

/** Pose di antara dua pose, untuk titik lewat (mis. lutut terangkat saat melangkah). */
const mid = (a, b, k, more) => { const o = {}; for (const n of Object.keys(a)) o[n] = Array.isArray(a[n]) ? a[n].map((v, i) => v + ((b[n] ?? STANCE[n])[i] - v) * k) : a[n]; return { ...o, ...more }; };

// ---------- kelas lain: kuda-kuda sendiri, gerakan dimulai dan berakhir di sana ----------
const TS = { ...STANCE, hp: [0.24, 0.26, 0], sp: [0.28, -0.1, 0], ch: [0.2, -0.12, 0], hd: [-0.66, -0.04, 0], aL: [-1.12, -0.1, 0.44], fL: [-0.62, 0.15, 0], hL: [0, 0, 0], aR: [-0.62, 0.1, -0.56], fR: [-0.75, -0.15, 0], hR: [0, 0, 0], tL: [-1.1, 0.1, 0.24], kL: [1.05, 0, 0], tR: [-0.55, -0.3, -0.36], kR: [1.15, 0, 0], py: -0.2 };
const AS = { ...STANCE, hp: [0.05, -0.6, 0], sp: [0.07, -0.06, 0], ch: [0.03, -0.1, 0], hd: [-0.1, 0.7, 0], aL: [-0.42, 0, 0.5], fL: [-0.42, 0, 0], hL: [-0.18, 0, 0], aR: [0.12, 0, -0.42], fR: [-0.85, 0.25, 0], hR: [0, 0, 0.1], tL: [-0.42, 0, 0.2], kL: [0.45, 0, 0], tR: [0.1, 0, -0.22], kR: [0.42, 0, 0], py: -0.085 };
const MS = { ...STANCE, hp: [0.03, 0.25, 0], sp: [0.05, -0.1, 0], ch: [0.02, -0.12, 0], hd: [-0.08, 0, 0], aL: [-0.15, 0, 0.35], fL: [-0.75, 0, 0], hL: [0.1, 0, 0], aR: [-0.5, 0, -0.38], fR: [-0.55, 0, 0], hR: [-0.45, 0, 0], tL: [-0.25, 0, 0.1], kL: [0.3, 0, 0], tR: [0.12, 0, -0.12], kR: [0.2, 0, 0] };
// Berserker: badan selalu condong, pukulan ditarik dari punggung. Hook kanan, hook kiri, hantaman dua tinju, seruduk bahu.
const TKS = { ...TS, hp: [0.2, 0.16, 0], sp: [0.26, -0.06, 0], ch: [0.18, -0.08, 0], hd: [-0.56, -0.02, 0], aL: [-0.86, -0.08, 0.46], fL: [-0.36, 0.15, 0], aR: [-0.62, 0.08, -0.52], fR: [-0.5, -0.15, 0] };
const BZ = (p) => ({ ...TS, py: NaN, ...p });
const T1 = BZ({ hp: [0.16, -0.42, 0.04], sp: [0.24, -0.32, 0.05], ch: [0.12, -0.52, -0.05], hd: [-0.45, 1.0, 0], aR: [0.35, -0.1, -1.15], fR: [-1.45, 0, 0], aL: [-1.0, -0.2, 0.45], fL: [-1.2, 0.3, 0], tL: [-0.9, 0, 0.24], kL: [0.95, 0, 0], tR: [0.1, 0, -0.28], kR: [0.75, 0, 0] });
const T2 = BZ({ hp: [0.32, 0.5, -0.04], sp: [0.32, 0.32, -0.04], ch: [0.2, 0.52, 0], hd: [-0.6, -1.05, 0], aR: [-1.55, 0.4, -0.25], fR: [-0.25, 0, 0], aL: [0.15, 0, 0.85], fL: [-1.3, 0, 0], tL: [0.2, 0, 0.24], kL: [0.75, 0, 0], tR: [-1.15, 0, -0.22], kR: [1.1, 0, 0] });
const T3 = BZ({ ...T2, ch: [0.22, 0.82, 0.03], hd: [-0.6, -1.25, 0], aR: [-1.3, 0.85, -0.12], fR: [-0.5, 0, 0], aL: [0.3, 0, 0.8] }), TE = BZ({ ...T3, hp: [0.28, 0.4, 0], ch: [0.2, 0.5, 0], hd: [-0.58, -0.8, 0], aR: [-1.0, 0.5, -0.35], fR: [-0.8, 0, 0], aL: [0.2, 0, 0.95], fL: [-1.4, 0, 0] });
const T1M = mid(T1, T2, 0.4, { tR: [-0.7, 0, -0.25], kR: [1.5, 0, 0] });
const TU = BZ({ ...UP2, sp: [-0.05, 0, 0], ch: [-0.3, 0, 0], hd: [-0.05, 0, 0], aL: [-2.75, 0, 0.3], aR: [-2.75, 0, -0.3], fL: [-0.7, 0.3, 0], fR: [-0.7, -0.3, 0], hL: [0, 0, 0], hR: [0, 0, 0], tL: [-0.45, 0, 0.24], kL: [0.55, 0, 0], tR: [-0.05, 0, -0.26], kR: [0.4, 0, 0] });
const TD = BZ({ ...SLAM, hp: [0.6, 0, 0], sp: [0.42, 0, 0], ch: [0.28, 0, 0], hd: [-0.95, 0, 0], aL: [-1.15, -0.2, 0.18], aR: [-1.15, 0.2, -0.18], fL: [-0.1, 0, 0], fR: [-0.1, 0, 0], hL: [0, 0, 0], hR: [0, 0, 0], tL: [-1.75, 0, 0.3], kL: [1.85, 0, 0], tR: [-1.05, 0, -0.32], kR: [1.75, 0, 0] });
const TD2 = BZ({ ...TD, hp: [0.52, 0, 0], sp: [0.38, 0, 0], aL: [-1.05, -0.15, 0.26], aR: [-1.05, 0.15, -0.26], fL: [-0.25, 0, 0], fR: [-0.25, 0, 0] });
const TB = BZ({ hp: [0.6, -0.45, 0], sp: [0.3, -0.2, 0], ch: [0.2, -0.3, 0], hd: [-0.85, 0.8, 0], aL: [-0.75, -0.5, 0.55], fL: [-1.8, 0.2, 0], aR: [0.55, 0, -0.55], fR: [-1.2, 0, 0], tL: [-1.5, 0, 0.16], kL: [1.3, 0, 0], tR: [0.45, 0, -0.16], kR: [0.6, 0, 0], py: -0.18 }), TB2 = { ...TB, tL: [-0.2, 0, 0.16], kL: [0.9, 0, 0], tR: [-1.2, 0, -0.16], kR: [1.4, 0, 0] };
// lompat hantam: merunduk dalam, melenting di udara dengan dua tinju di atas kepala, lalu turun seberat badannya
const TC = BZ({ hp: [0.5, 0, 0], sp: [0.42, 0, 0], ch: [0.25, 0, 0], hd: [-0.9, 0, 0], aL: [0.5, 0, 0.6], aR: [0.5, 0, -0.6], fL: [-0.6, 0, 0], fR: [-0.6, 0, 0], tL: [-1.65, 0, 0.32], kL: [2.0, 0, 0], tR: [-1.35, 0, -0.34], kR: [2.0, 0, 0] });
const TA = BZ({ ...TU, hp: [-0.12, 0, 0], ch: [-0.42, 0, 0], hd: [0.1, 0, 0], aL: [-2.95, -0.15, 0.2], aR: [-2.95, 0.15, -0.2], fL: [-0.95, 0.35, 0], fR: [-0.95, -0.35, 0], tL: [-1.2, 0, 0.26], kL: [1.75, 0, 0], tR: [-0.5, 0, -0.28], kR: [1.85, 0, 0], py: 0 });
const TF = BZ({ ...TA, hp: [0.35, 0, 0], sp: [0.2, 0, 0], ch: [0.05, 0, 0], hd: [-0.6, 0, 0], aL: [-2.3, -0.2, 0.18], aR: [-2.3, 0.2, -0.18], fL: [-0.35, 0, 0], fR: [-0.35, 0, 0], tL: [-1.4, 0, 0.28], kL: [1.3, 0, 0], tR: [-0.9, 0, -0.3], kR: [1.3, 0, 0], py: 0 });
// Archer: badan menyamping, tangan kiri lurus memegang busur, tangan kanan menarik tali ke pipi
// ---------- serangan Archer ----------
// Pose hanya mengatur badan dan kaki. Lengan busur dan tangan penarik diarahkan dengan IK (lihat DRAW dan Animator.shoot), jadi jari, tali, dan panah selalu bertemu.
const Q = (p) => ({ ...STANCE, py: NaN, ...p }), AIM = { aL: [-1.45, 0, 1.15], fL: [-0.05, 0, 0], hL: [0, 0, 0], aR: [-1.3, 0, -1.5], fR: [-2.2, 0, 0], hR: [0, 0, 0] }, FLY = { ...AIM, aR: [-0.55, 0.3, -1.4], fR: [-1.95, 0, 0], hR: [-0.3, 0, 0] };
const BWS = { ...AS, hp: [0, 0.14, 0.03], sp: [0.02, 0, -0.03], ch: [-0.05, -0.06, -0.01], hd: [0.05, -0.06, 0.02], aL: [-0.16, 0, 0.5], fL: [-0.3, 0, 0], hL: [-0.95, 0, 0], aR: [0.06, 0, -0.46], fR: [-0.34, 0.1, 0], hR: [0, 0, 0.12], tL: [-0.12, 0, 0.13], kL: [0.14, 0, 0], tR: [0.04, 0, -0.16], kR: [0.08, 0, 0], py: -0.03 };
const AD = Q({ ...AIM, hp: [0.05, -0.92, 0.02], sp: [0.05, -0.16, 0.02], ch: [-0.05, -0.2, 0.02], hd: [-0.06, 1.2, 0], tL: [-0.3, 0, 0.4], kL: [0.42, 0, 0], tR: [0.08, 0, -0.42], kR: [0.4, 0, 0] });
const AR = Q({ ...AD, ...FLY, hp: [0.02, -1.0, 0.05], ch: [-0.14, -0.34, 0.03], hd: [-0.03, 1.36, 0], tL: [-0.18, 0, 0.42], kL: [0.26, 0, 0], tR: [0.12, 0, -0.38], kR: [0.5, 0, 0] });
const AD2 = Q({ ...AD, hp: [0.1, -0.86, -0.03], sp: [0.09, -0.14, 0], ch: [-0.02, -0.16, 0], tL: [-0.55, 0, 0.42], kL: [0.8, 0, 0], tR: [0.15, 0, -0.5], kR: [0.62, 0, 0] }), AR2 = Q({ ...AD2, ...FLY, ch: [-0.12, -0.32, 0], hd: [-0.05, 1.3, 0], tL: [-0.4, 0, 0.42], kL: [0.55, 0, 0] });
// tembakan berat: turun setengah berlutut, tahan, lalu terdorong mundur
const AK = Q({ ...AD, hp: [0.12, -1.0, 0], sp: [0.06, -0.14, 0], ch: [-0.1, -0.2, 0], hd: [-0.08, 1.28, 0], tL: [-1.05, 0, 0.34], kL: [1.25, 0, 0], tR: [0.32, 0, -0.42], kR: [1.25, 0, 0] }), AKR = Q({ ...AK, ...FLY, hp: [0.02, -1.08, 0.07], sp: [-0.02, -0.18, 0.05], ch: [-0.2, -0.36, 0.04], hd: [-0.02, 1.46, -0.1], tL: [-0.8, 0, 0.38], kL: [0.95, 0, 0] });
const AF = Q({ ...AK, hp: [0.2, -0.75, 0.02], ch: [-0.06, -0.3, 0], hd: [-0.16, 1.05, 0] }), AFR = Q({ ...AKR, hp: [0.1, -0.85, 0.06] });
// lompat mundur: tolakan, lutut terlipat di udara sambil menarik, mendarat rendah dan terseret
const VC = Q({ ...AIM, hp: [0.42, -0.45, 0], sp: [0.2, -0.1, 0], hd: [-0.5, 0.55, 0], tL: [-1.4, 0, 0.16], kL: [1.5, 0, 0], tR: [-0.4, 0, -0.2], kR: [1.4, 0, 0] }), VA = Q({ ...AD, hp: [-0.22, -0.85, -0.06], sp: [0.12, -0.14, 0], ch: [0.02, -0.18, 0], hd: [0.06, 1.12, 0], tL: [-1.35, 0, 0.22], kL: [1.75, 0, 0], tR: [-0.75, 0, -0.3], kR: [1.7, 0, 0], lift: 0.62, py: 0 }), VB = { ...VA, hp: [-0.1, -0.9, 0], tL: [-0.85, 0, 0.32], kL: [0.7, 0, 0], tR: [-0.05, 0, -0.42], kR: [0.75, 0, 0], lift: 0.42 };
const VL = Q({ ...AKR, hp: [0.3, -0.95, 0], sp: [0.14, -0.16, 0], hd: [-0.3, 1.2, 0], tL: [-0.75, 0, 0.6], kL: [0.62, 0, 0], tR: [-0.75, 0, -0.5], kR: [1.85, 0, 0] });
// hujan panah: badan melenting, busur ke langit
const AUp = Q({ ...AIM, hp: [-0.1, -0.85, 0.12], sp: [-0.06, -0.14, 0.12], ch: [-0.16, -0.18, 0.2], hd: [-0.42, 0.95, -0.12], tL: [-0.42, 0, 0.46], kL: [0.5, 0, 0], tR: [0.05, 0, -0.52], kR: [0.95, 0, 0] }), AUr = Q({ ...AUp, ...FLY, hp: [-0.02, -0.92, 0.08], ch: [-0.24, -0.32, 0.18], tR: [0.05, 0, -0.46], kR: [0.65, 0, 0] }), AUc = Q({ ...AIM, hp: [0.25, -0.7, 0], sp: [0.18, -0.1, 0], hd: [-0.3, 0.8, 0], tL: [-0.9, 0, 0.32], kL: [1.2, 0, 0], tR: [-0.1, 0, -0.36], kR: [1.1, 0, 0] });
/** Tarikan busur per gerakan: a = jari di tali, b = tarikan penuh, c = lepas, n = panah, p = arah naik, roll = busur direbahkan. */
const DRAW = { ar1: { a: 0.05, b: 0.17, c: 0.2, n: 1 }, ar2: { a: 0.05, b: 0.17, c: 0.2, n: 1 }, ar3: { a: 0.08, b: 0.28, c: 0.34, n: 1 }, volley: { a: 0.06, b: 0.23, c: 0.28, n: 5, roll: 1.3 }, vault: { a: 0.08, b: 0.28, c: 0.34, n: 3, p: -0.14, roll: 0.75 }, rain: { a: 0.09, b: 0.34, c: 0.42, n: 3, p: 0.98 } };
// Mage: tongkat diayun ke depan, tangan kiri melepas mantra
const M1 = { hp: [-0.04, -0.3, 0], ch: [-0.12, -0.35, 0], hd: [-0.05, 0.5, 0], aR: [-0.9, -0.5, -1.0], fR: [-1.2, 0, 0], hR: [0.1, 0, 0], aL: [-0.6, 0.2, 0.5], fL: [-1.0, 0, 0] }, M2 = { hp: [0.12, 0.35, 0], sp: [0.12, 0.2, 0], ch: [0.1, 0.3, 0], hd: [-0.2, -0.6, 0], aR: [-1.35, 0.3, -0.12], fR: [-0.12, 0, 0], hR: [0.95, 0, 0], aL: [0.4, 0, 0.6], tL: [-0.1, 0, 0.12], tR: [-0.4, 0, -0.1], kR: [0.5, 0, 0] };
const M3 = { hp: [0, 0.35, 0], ch: [-0.1, 0.3, 0], hd: [-0.05, -0.4, 0], aL: [-0.6, 0, 0.7], fL: [-1.4, 0, 0] }, M4 = { hp: [0.1, -0.35, 0], sp: [0.1, -0.2, 0], ch: [0.08, -0.35, 0], hd: [-0.15, 0.7, 0], aL: [-1.5, -0.2, 0.05], fL: [-0.1, 0, 0], hL: [-0.9, 0, 0], tL: [-0.6, 0, 0.12], kL: [0.6, 0, 0] };
const MU = { hp: [-0.06, 0, 0], sp: [-0.06, 0, 0], ch: [-0.24, 0, 0], hd: [-0.3, 0, 0], aR: [-2.7, 0, -0.35], fR: [-0.25, 0, 0], hR: [1.3, 0, 0], aL: [-2.4, 0, 0.6], fL: [-0.4, 0, 0], lift: 0.14 }, MD = { hp: [0.3, 0, 0], sp: [0.22, 0, 0], ch: [0.15, 0, 0], hd: [-0.45, 0, 0], aR: [-0.75, 0, -0.35], fR: [-0.5, 0, 0], hR: [-0.35, 0, 0], aL: [-0.3, 0, 1.1], fL: [-0.2, 0, 0], tL: [-0.8, 0, 0.12], kL: [1.0, 0, 0], tR: [0.1, 0, -0.12], kR: [0.8, 0, 0] };
const MW = { ...MU, lift: 0, aL: [-0.4, 0, 1.5], aR: [-0.7, 0, -1.3], tL: [-1.2, 0, 0.1], kL: [1.6, 0, 0], tR: [-0.6, 0, -0.1], kR: [1.5, 0, 0] };

const HELP = { ...SLAM, hp: [0.35, 0, 0], sp: [0.4, 0, 0], hd: [0.1, 0, 0], aL: [-1.0, -0.2, 0.1], aR: [-1.0, 0.2, -0.1], fL: [-0.45, 0, 0], fR: [-0.45, 0, 0], hL: [0, 0, 0], hR: [0, 0, 0] };

const LEAP = { hp: [0.12, 0, 0], sp: [0.12, 0, 0], ch: [-0.08, 0, 0], hd: [-0.05, 0, 0], aL: [-0.5, 0, 1.1], aR: [-0.5, 0, -1.1], fL: [-0.7, 0, 0], fR: [-0.7, 0, 0], hL: [0.8, 0, 0], hR: [0.8, 0, 0], tL: [-1.25, 0, 0.1], kL: [1.45, 0, 0], tR: [0.35, 0, -0.1], kR: [1.1, 0, 0], py: 0 };
const FALL = { ...LEAP, hp: [0.2, 0, 0], hd: [0.12, 0, 0], aL: [-0.7, 0, 1.55], aR: [-0.7, 0, -1.55], fL: [-0.4, 0, 0], fR: [-0.4, 0, 0], tL: [-0.95, 0, 0.12], kL: [0.95, 0, 0], tR: [-0.35, 0, -0.12], kR: [0.8, 0, 0], py: 0 };
const CROUCH = { hp: [0.42, 0, 0], sp: [0.3, 0, 0], ch: [0.15, 0, 0], hd: [-0.55, 0, 0], aL: [-0.2, 0, 0.95], aR: [0.5, 0, -0.85], fL: [-0.5, 0, 0], fR: [-0.4, 0, 0], hL: [0.6, 0, 0], hR: [0.8, 0, 0], tL: [-1.75, 0, 0.2], kL: [1.9, 0, 0], tR: [-0.75, 0, -0.2], kR: [1.85, 0, 0] };

// ---------- serangan Assassins ----------
// Mulai dan pulang ke kuda-kuda siaga yang sama dengan pose diamnya (sudut kaki = hasil IK pose itu). Ekor klip sengaja lebih panjang
// dari durasi aksinya: saat sambung ke pukulan berikutnya badan masih bergerak, bukan berhenti dulu.
const RD = { ...STANCE, hp: [0.1, 0.42, 0], sp: [0.12, -0.12, 0], ch: [0.04, -0.14, 0], hd: [-0.1, -0.16, 0], aL: [-0.06, 0, 0.44], fL: [-0.42, 0, 0], hL: [0.5, 0.25, -0.1], aR: [0.24, 0, -0.5], fR: [-0.42, 0, 0], hR: [0.38, -0.75, 0.1], tL: [-0.9, -0.14, -0.23], kL: [0.76, 0, 0], tR: [-0.33, -0.66, -0.48], kR: [0.88, 0, 0], py: -0.136 };
const Z = (p) => ({ ...STANCE, py: NaN, ...p });
// tebasan 1: pinggul memutar dulu, kaki kanan melangkah, bilah kanan menyapu dan terus terbawa ke kiri
const C1W = Z({ ...S1W, hp: [0.08, -0.38, 0.03], sp: [0.14, -0.3, 0.04], ch: [0.02, -0.6, -0.06], hd: [-0.16, 1.0, 0], aL: [-0.75, 0.1, 0.5], fL: [-0.95, 0, 0], tL: [-0.55, 0, 0.14], kL: [0.75, 0, 0], tR: [0.32, 0, -0.18], kR: [0.62, 0, 0] });
const C1H = Z({ ...S1H, hp: [0.2, 0.52, -0.04], sp: [0.26, 0.34, -0.05], hd: [-0.28, -0.95, 0], aL: [0.55, 0, 0.78], fL: [-0.85, 0, 0], tL: [0.42, 0, 0.14], kL: [0.55, 0, 0], tR: [-0.9, 0, -0.12], kR: [0.95, 0, 0] });
const C1F = Z({ ...C1H, ch: [0.2, 0.9, 0.03], hp: [0.19, 0.6, -0.05], hd: [-0.28, -1.1, 0], aR: [0.22, 1.75, -0.95], fR: [-0.3, 0, 0], hR: [1.4, 0, 0], aL: [0.8, 0, 0.7], fL: [-0.7, 0, 0] });
const C1E = Z({ ...C1F, hp: [0.13, 0.5, -0.02], sp: [0.18, 0.22, 0], ch: [0.1, 0.62, 0], hd: [-0.22, -0.85, 0], aR: [0.02, 1.25, -0.7], fR: [-0.75, 0, 0], hR: [1.0, 0, 0], aL: [0.45, 0.2, 0.95], fL: [-0.9, 0, 0], tL: [0.25, 0, 0.14], kL: [0.7, 0, 0], tR: [-0.8, 0, -0.12], kR: [0.95, 0, 0] });
const C1M = mid(C1W, C1H, 0.4, { tR: [-0.55, 0, -0.14], kR: [1.25, 0, 0] });
// tebasan 3: menekuk rendah dulu, lalu dua bilah naik menyilang dengan dorongan dari kaki
const C3W = Z({ ...XF, hp: [0.32, 0, 0], sp: [0.36, 0, 0], hd: [-0.6, 0, 0], tL: [-1.3, 0, 0.17], kL: [1.45, 0, 0], tR: [0.25, 0, -0.17], kR: [1.05, 0, 0] }), C3H = Z({ ...XW, hp: [-0.08, 0, 0], tL: [-0.62, 0, 0.15], kL: [0.72, 0, 0], tR: [0.42, 0, -0.15], kR: [0.2, 0, 0] });
const C3U = Z({ ...XU, hp: [-0.1, 0, 0], hd: [0.12, 0, 0], fR: [-0.2, 0, 0], fL: [-0.2, 0, 0], hR: [0.95, 0, 0], hL: [0.95, 0, 0], tL: [-0.55, 0, 0.15], kL: [0.6, 0, 0], tR: [0.4, 0, -0.15], kR: [0.18, 0, 0] });
// putaran: satu kaki jadi poros, lutut lain terangkat, dan bilah bergantian tinggi-rendah tiap putaran
const WA = Z({ hp: [0.08, 0, 0.09], sp: [0.12, 0.1, 0.08], ch: [0.06, 0.14, 0.12], hd: [-0.14, 0.42, -0.16], aR: [0.05, -0.38, -1.12], fR: [-0.42, 0, 0], hR: [1.2, 0, 0], aL: [-0.05, -0.38, 1.72], fL: [-0.32, 0, 0], hL: [1.25, 0, 0], tL: [-0.3, 0, 0.1], kL: [0.5, 0, 0], tR: [-0.72, 0, -0.32], kR: [1.4, 0, 0] });
const WB = Z({ ...WA, hp: [0.08, 0, -0.09], sp: [0.12, 0.1, -0.08], ch: [0.06, 0.14, -0.12], hd: [-0.14, 0.42, 0.16], aR: [-0.05, -0.38, -1.72], aL: [0.05, -0.38, 1.12], tL: [-0.72, 0, 0.32], kL: [1.4, 0, 0], tR: [-0.3, 0, -0.1], kR: [0.5, 0, 0] });
const WM = mid(WA, WB, 0.5, { tL: [-0.42, 0, 0.24], kL: [0.78, 0, 0], tR: [-0.42, 0, -0.24], kR: [0.78, 0, 0] });
const WC = Z({ ...C1W, hp: [0.2, -0.3, 0], hd: [-0.25, 0.8, 0], aL: [-0.35, -0.75, 1.0], tL: [-0.8, 0, 0.24], kL: [1.05, 0, 0], tR: [-0.35, 0, -0.26], kR: [1.05, 0, 0] });
const WF = Z({ hp: [0.3, 0.35, 0], sp: [0.24, 0.22, 0], ch: [0.14, 0.4, 0], hd: [-0.5, -0.75, 0], aR: [0.1, 1.1, -1.05], fR: [-0.25, 0, 0], hR: [1.3, 0, 0], aL: [0.3, 0.55, 1.25], fL: [-0.25, 0, 0], hL: [1.25, 0, 0], tL: [-1.3, 0, 0.24], kL: [1.45, 0, 0], tR: [0.35, 0, -0.3], kR: [0.8, 0, 0] });
const WT = (q) => 0.6 + ((T * 5 - 1.0) * q) / 10, WIND = Array.from({ length: 10 }, (_, i) => [0.13 + i * 0.128, { ...[WM, WA, WM, WB][i % 4], spin: WT(i) }]);
// terjangan: merunduk, melesat rendah dengan bilah terseret, lalu menggunting di ujungnya
const DC = Z({ ...SLAM, hp: [0.38, 0, 0], aL: [0.75, 0.2, 0.62], aR: [0.75, -0.2, -0.62], fL: [-0.6, 0, 0], fR: [-0.6, 0, 0], tL: [-1.5, 0, 0.16], kL: [1.75, 0, 0], tR: [-0.2, 0, -0.18], kR: [1.5, 0, 0] });
const DS = Z({ hp: [0.72, 0, 0], sp: [0.2, 0, 0], ch: [0.1, 0, 0], hd: [-0.85, 0, 0], aL: [0.85, 0.2, 0.62], aR: [0.85, -0.2, -0.62], fL: [-0.28, 0, 0], fR: [-0.28, 0, 0], hL: [1.0, 0, 0], hR: [1.0, 0, 0], tL: [-1.55, 0, 0.08], kL: [1.3, 0, 0], tR: [0.35, 0, -0.08], kR: [0.55, 0, 0], py: -0.2 });
const DE = { ...DS, hp: [0.6, 0, 0], aL: [0.6, 0.25, 1.0], aR: [0.6, -0.25, -1.0], fL: [-0.45, 0, 0], fR: [-0.45, 0, 0], tL: [-0.35, 0, 0.1], kL: [0.95, 0, 0], tR: [-1.15, 0, -0.1], kR: [1.35, 0, 0] };
const DX = Z({ ...CROSSH, tL: [0.4, 0, 0.14], kL: [0.55, 0, 0], tR: [-1.05, 0, -0.14], kR: [1.05, 0, 0] }), DF = Z({ ...DX, sp: [0.36, 0, 0], ch: [0.26, 0, 0], hd: [-0.45, 0, 0], aR: [0.02, 1.6, -1.05], aL: [0.02, -1.6, 1.05], fR: [-0.5, 0, 0], fL: [-0.5, 0, 0] });
// hujan es: bilah diangkat sambil badan melenting, melayang sebentar, lalu ditusukkan ke arah sasaran
const IC = Z({ hp: [0.12, -0.2, 0], sp: [0.16, -0.12, 0], ch: [0.1, -0.2, 0], hd: [-0.1, 0.35, 0], aR: [-0.5, -0.2, -0.85], fR: [-1.35, 0, 0], hR: [0.9, 0, 0], aL: [-0.75, -0.25, 0.4], fL: [-1.1, 0, 0], tL: [-0.8, 0, 0.16], kL: [1.05, 0, 0], tR: [-0.1, 0, -0.2], kR: [0.95, 0, 0] });
const IU = Z({ ...CROSSW, hp: [-0.1, -0.12, 0], sp: [-0.06, -0.06, 0], ch: [-0.28, -0.12, 0], hd: [-0.12, 0.2, 0], aR: [-2.85, 0, -0.26], fR: [-0.22, 0, 0], hR: [1.35, 0, 0], aL: [0.15, 0.1, 1.0], fL: [-0.45, 0, 0], tL: [-0.85, 0, 0.12], kL: [1.25, 0, 0], tR: [0.18, 0, -0.14], kR: [0.35, 0, 0] });
const IT = { ...IU, ch: [-0.34, -0.2, 0], aR: [-3.02, 0, -0.2], fR: [-0.35, 0, 0], hR: [1.15, 0, 0], aL: [-0.05, 0.1, 1.15], lift: 0.1 };
const IP = Z({ ...S1H, hp: [0.24, 0.42, 0], hd: [-0.3, -0.75, 0], aR: [-1.35, 0.1, -0.12], fR: [-0.06, 0, 0], hR: [1.35, 0, 0], aL: [0.6, 0, 0.85], fL: [-0.6, 0, 0], tL: [0.4, 0, 0.14], kL: [0.5, 0, 0], tR: [-1.0, 0, -0.12], kR: [1.05, 0, 0] }), IF = Z({ ...IP, ch: [0.24, 0.78, 0], aR: [-1.05, 0.2, -0.16], fR: [-0.22, 0, 0], aL: [0.72, 0, 0.75] });
/** Selisih waktu tiap tulang: pinggul dan kepala mendahului, lengan mengikuti, pergelangan paling akhir. */
const LATE = { hp: -0.026, tL: -0.026, kL: -0.026, tR: -0.026, kR: -0.026, sp: -0.016, ch: -0.008, hd: -0.03, fL: 0.008, fR: 0.008, hL: 0.018, hR: 0.018 }, LAG = new Float32Array(SIZE);
for (const [n, v] of Object.entries(LATE)) LAG.fill(v, IDX[n], IDX[n] + 3); LAG[PY] = LAG[LIFT] = -0.026;
const FLOW = new Set(['a1', 'a2', 'a3', 'whirl', 'dash', 'cast', 'at1', 'at2', 'at3', 'quake', 'charge', 'smash', 'ar1', 'ar2', 'ar3', 'volley', 'vault', 'rain']);

/** Mage berdiri: siku kanan menekuk ke depan, jadi tongkat tegak lurus lengan bawah dan pergelangannya lurus. Tangan kiri terbuka. */
const MGS = { ...MS, hp: [0, 0.12, -0.04], sp: [0.02, 0, 0.04], ch: [-0.02, -0.05, 0], hd: [0.02, 0.02, -0.04], aL: [0.02, 0, 0.24], fL: [-0.5, 0.2, 0], hL: [-0.1, 0, 0], aR: [0.1, 0, -0.3], fR: [-1.28, -0.35, 0], hR: [-0.36, 0, 0.12], tL: [-0.12, 0, 0.1], kL: [0.2, 0, 0], tR: [0.02, 0, -0.09], kR: [0.03, 0, 0] };
/** Kuda-kuda diam, diam di menu, dan lengan saat lari (sw = besar ayunan lengan) per kelas. */
const ARMS = ['aL', 'fL', 'hL', 'aR', 'fR', 'hR'].flatMap((n) => [IDX[n], IDX[n] + 1, IDX[n] + 2]);
export const STYLE = {
  tank: { idle: P(TS), show: P(TKS), run: P({ ...TS, aL: [-0.75, 0, 0.5], fL: [-0.85, 0.2, 0], aR: [-0.75, 0, -0.5], fR: [-0.85, -0.2, 0] }), sw: 0.75, bend: [0.18, 0.14, -0.3] },
  archer: { idle: P(AS), show: P(BWS), run: P({ ...AS, aL: [0.1, 0, 0.42], fL: [-0.7, 0, 0], hL: [0, 0, 0], aR: [0.3, 0, -0.42], fR: [-1.1, 0, 0] }), sw: 0.75 },
  mage: { idle: P(MS), show: P(MGS), run: P({ ...MS, aL: [0.25, 0, 0.5], fL: [-0.7, 0, 0], aR: [-0.15, 0, -0.45], fR: [-0.75, 0, 0], hR: [0.25, 0, 0] }), sw: 0.5 },
};

export const CLIPS = {
  at1: clip([[0, {}], [0.17, T1], [0.235, T1M], [0.32, T2], [0.43, T3], [0.62, TE], [0.95, {}]], TS), at2: clip([[0, TE], [0.17, mir(T1)], [0.235, mir(T1M)], [0.32, mir(T2)], [0.43, mir(T3)], [0.62, mir(TE)], [0.95, {}]], TS), at3: clip([[0, mir(TE)], [0.27, TU], [0.47, TD], [0.66, TD2], [1.12, {}]], TS),
  quake: clip([[0, {}], [0.12, TC], [0.32, TU], [0.53, TD], [0.8, TD2], [1.3, {}]], TS), charge: clip([[0, {}], [0.13, { ...TB, hp: [0.35, -0.5, 0], tL: [-1.5, 0, 0.2], kL: [1.7, 0, 0], tR: [-0.3, 0, -0.2], kR: [1.5, 0, 0], py: NaN }], [0.28, TB], [0.42, TB2], [0.57, TB], [1.05, {}]], TS),
  smash: clip([[0, {}], [0.17, TC], [0.3, { ...TA, lift: 0.75 }], [0.48, { ...TA, lift: 1.5 }], [0.6, { ...TA, ch: [-0.5, 0, 0], lift: 1.42 }], [0.71, { ...TF, lift: 0.62 }], [0.775, { ...TD, lift: 0 }], [1.0, TD2], [1.6, {}]], TS),
  ar1: clip([[0, {}], [0.15, AD], [0.2, AD], [0.28, AR], [0.42, { ...AR, ch: [-0.1, -0.28, 0] }], [0.85, {}]], AS), ar2: clip([[0, AR], [0.15, AD2], [0.2, AD2], [0.28, AR2], [0.42, AR2], [0.85, {}]], AS), ar3: clip([[0, AR2], [0.2, AK], [0.34, { ...AK, ch: [-0.13, -0.24, 0] }], [0.43, AKR], [0.62, { ...AKR, hp: [0.06, -1.02, 0.03] }], [1.1, {}]], AS),
  volley: clip([[0, {}], [0.17, AF], [0.28, { ...AF, hp: [0.24, -0.72, 0] }], [0.37, AFR], [0.52, AFR], [1.02, {}]], AS), vault: clip([[0, {}], [0.07, VC], [0.2, VA], [0.33, VB], [0.45, { ...VL, lift: 0 }], [0.6, VL], [1.05, {}]], AS), rain: clip([[0, {}], [0.13, AUc], [0.34, { ...AUp, lift: 0.03 }], [0.42, { ...AUp, lift: 0.03 }], [0.52, AUr], [0.66, AUr], [1.15, {}]], AS),
  am1: clip([[0, {}], [0.12, M1], [0.25, M2], [0.36, M2], [0.56, {}]], MS), am2: clip([[0, {}], [0.12, M3], [0.25, M4], [0.36, M4], [0.56, {}]], MS), am3: clip([[0, {}], [0.22, { ...MU, lift: 0.05 }], [0.38, { ...M2, hp: [0.2, 0.2, 0] }], [0.52, M2], [0.85, {}]], MS),
  nova: clip([[0, {}], [0.2, { ...MU, lift: 0.2 }], [0.32, MD], [0.5, MD], [0.8, {}]], MS), warp: clip([[0, {}], [0.08, MW], [0.2, MW], [0.5, {}]], MS), meteor: clip([[0, {}], [0.26, MU], [0.6, { ...MU, lift: 0.18 }], [0.95, {}]], MS),
  // lompat turun dari lantai dua, lalu mendarat dengan lutut menekuk
  leap: clip([[0, {}], [0.16, LEAP], [0.42, FALL], [0.75, { ...FALL, aL: [-0.9, 0, 1.75], aR: [-0.9, 0, -1.75] }]]), land: clip([[0, FALL], [0.09, CROUCH], [0.17, CROUCH], [0.42, {}]]),
  help: clip([[0, {}], [0.3, HELP], [1.1, { ...HELP, sp: [0.5, 0, 0], fL: [-0.7, 0, 0], fR: [-0.7, 0, 0] }], [1.9, HELP]]),
  b1: clip([[0, {}], [0.45, BW], [0.6, BW], [0.8, S1H], [0.95, S1F], [1.45, {}]]), b2: clip([[0, {}], [0.42, S1F], [0.58, S1F], [0.82, { ...S1W, aR: [-0.2, -1.1, -1.5], fR: [-0.4, 0, 0], hR: [1.2, 0, 0] }], [1.0, BW], [1.45, {}]]),
  spikes: clip([[0, {}], [0.55, BH], [0.86, BH], [1.02, BD], [1.45, BD], [1.9, {}]]), sphere: clip([[0, {}], [0.4, BC], [2.1, { ...BC, sp: [0.45, 0, 0] }], [2.32, BO], [2.65, BO], [3.1, {}]]),
  storm: clip([[0, {}], [0.45, BU], [2.7, { ...BU, ch: [-0.28, 0.25, 0] }], [3.2, {}]]), roar: clip([[0, {}], [0.3, BC], [0.6, BO], [1.35, { ...BO, hd: [-0.5, 0.15, 0] }], [1.8, {}]]),
  a1: clip([[0, {}], [0.115, C1W], [0.17, C1M], [0.245, C1H], [0.34, C1F], [0.48, C1E], [0.8, {}]], RD),
  a2: clip([[0, C1E], [0.115, mir(C1W)], [0.17, mir(C1M)], [0.245, mir(C1H)], [0.34, mir(C1F)], [0.48, mir(C1E)], [0.8, {}]], RD),
  a3: clip([[0, mir(C1E)], [0.19, C3W], [0.38, C3H], [0.5, C3U], [0.94, {}]], RD),
  whirl: clip([[0, {}], [0.075, { ...WC, spin: -0.12 }], ...WIND, [1.42, { ...WF, spin: T * 5 - 0.75 }], [1.56, { ...WF, ch: [0.18, 0.55, 0], aR: [0.15, 1.35, -0.9], spin: T * 5 - 0.12 }], [1.92, { spin: T * 5 }]], RD),
  dash: clip([[0, {}], [0.12, DC], [0.22, DS], [0.4, DE], [0.51, DX], [0.61, DF], [0.98, {}]], RD),
  cast: clip([[0, {}], [0.1, IC], [0.27, IU], [0.42, IT], [0.55, IP], [0.63, IF], [1.02, {}]], RD),
  roll: clip([[0, {}], [0.1, { ...TUCK, hp: [0.7, 0, 0], py: -0.42 }, 'out'], [0.42, { ...TUCK, hp: [T - 0.3, 0, 0], py: -0.5 }, 'lin'], [0.56, { ...SLAM, hp: [T + 0.25, 0, 0], py: -0.3 }, 'out']]),
  hit: clip([[0, { hp: [-0.1, 0, 0], sp: [-0.2, 0.2, 0], ch: [-0.4, 0.35, 0], hd: [-0.35, 0.3, 0], aL: [-0.4, 0, 0.9], aR: [-0.2, 0, -1], tL: [-0.3, 0, 0.15], tR: [0.45, 0, -0.15] }], [0.3, {}]]),
  dead: /* hanya boss, petarung memakai TUMBLE */ clip([[0, { ch: [-0.4, 0.3, 0] }], [0.28, { ...LIE, hp: [-0.7, 0.4, 0.2], py: -0.1 }, 'out'], [0.6, { ...LIE, hp: [-1.52, 0.5, 0] }, 'in'], [9, LIE]]),
  win: clip([[0, {}], [0.5, { ch: [-0.2, 0, 0], hd: [-0.3, -0.2, 0], aR: [-2.8, 0, -0.35], fR: [-0.1, 0, 0], hR: [1.5, 0, 0], aL: [0.1, 0, 0.5], tL: [-0.15, 0, 0.2], kL: [0.1, 0, 0], tR: [0.05, 0, -0.2], kR: [0.05, 0, 0] }, 'out'], [2.2, { ch: [-0.15, 0, 0], hd: [-0.25, -0.3, 0], aR: [-2.9, 0, -0.45], fR: [-0.05, 0, 0], hR: [1.5, 0, 0], aL: [0.15, 0, 0.55], tL: [-0.15, 0, 0.2], kL: [0.1, 0, 0], tR: [0.05, 0, -0.2], kR: [0.05, 0, 0] }], [4, { ch: [-0.2, 0, 0], hd: [-0.3, -0.2, 0], aR: [-2.8, 0, -0.35], fR: [-0.1, 0, 0], hR: [1.5, 0, 0], aL: [0.1, 0, 0.5], tL: [-0.15, 0, 0.2], kL: [0.1, 0, 0], tR: [0.05, 0, -0.2], kR: [0.05, 0, 0] }]]),
};
// jatuh per kelas, berangkat dari pose siaganya; dua sisi supaya tidak selalu sama
const both = (k, S) => [clip(k, S), clip(k.map(([t, p]) => [t, Object.keys(p).length ? mir(p) : p]), S)], fall = (S) => ({ down: both(DOWN, S), dead: both(DEAD, S) });
const TUMBLE = { assassin: fall(RD), tank: fall(TS), archer: fall(AS), mage: fall(MS) }, SAG = new Float32Array(SIZE), RISE = new Float32Array(SIZE); for (const [n, v] of Object.entries(DRAG)) SAG.fill(v, IDX[n], IDX[n] + 3);
const idleA = P({}), idleB = P({ sp: [0.2, -0.15, 0], ch: [0.04, -0.2, 0], aL: [0.18, -0.1, 0.6], aR: [0.28, 0.1, -0.62], tL: [-0.54, 0, 0.16], kL: [0.7, 0, 0], kR: [0.58, 0, 0] });
const showA = P({ hp: [0, 0.12, 0], sp: [0.02, -0.05, 0], ch: [0, -0.05, 0], hd: [0.04, 0, 0], aL: [0.05, -0.1, 0.3], fL: [-0.28, 0, 0], hL: [0.95, 0.95, 0], aR: [0.05, 0.1, -0.3], fR: [-0.32, 0, 0], hR: [0.5, -1.05, 0], tL: [-0.12, 0, 0.13], kL: [0.14, 0, 0], tR: [0.04, 0, -0.16], kR: [0.08, 0, 0] });
const showB = P({ hp: [0, 0.12, 0], sp: [0.05, -0.05, 0], ch: [0.04, -0.05, 0], hd: [-0.02, 0.1, 0], aL: [0.05, -0.1, 0.34], fL: [-0.33, 0, 0], hL: [0.95, 0.95, 0], aR: [0.05, 0.1, -0.34], fR: [-0.36, 0, 0], hR: [0.5, -1.05, 0], tL: [-0.14, 0, 0.13], kL: [0.18, 0, 0], tR: [0.03, 0, -0.16], kR: [0.12, 0, 0] });

// Langkah lari: telapak yang napak mundur persis secepat badan maju, jadi terkunci di lantai. Paha dan lutut dihitung dari posisi telapak.
// Satu putaran = dua langkah. Tiap kaki napak selama DUTY, sisanya melayang, jadi ada saat kedua kaki di udara seperti lari sungguhan.
const CADENCE = 11.2, STRIDE = (5.8 * T) / CADENCE / 1.13, /* 1.13 = skala model */ DUTY = 0.27, REACH = 0.33, OFF = 0.8, HIP = 0.96, ANKLE = 0.09, BALL = 0.13, HIT = 1.9 /* fase kaki kiri mendarat */;
const foot = { z: 0, y: 0, p: 0 }, ease = (w) => w * w * (3 - 2 * w);
/** Posisi telapak pada bagian u dari putaran. A = panjang langkah dibanding lari penuh. */
function step(u, A) {
  const S = STRIDE * A, front = REACH * (0.35 + 0.65 * A), back = front - S * DUTY, off = OFF * (0.4 + 0.6 * A);
  if (u < DUTY) { const w = u / DUTY, e = Math.max(0, (w - 0.42) / 0.58), h = Math.max(0, 1 - w / 0.22); foot.p = off * e * e - 0.16 * A * h * h; foot.z = front - S * u + BALL * (1 - Math.cos(Math.max(0, foot.p))); foot.y = ANKLE + BALL * Math.sin(Math.max(0, foot.p)); return; }
  const w = (u - DUTY) / (1 - DUTY), w2 = w * w, w3 = w2 * w, m = -S * (1 - DUTY) * 0.8, h = 3 * w2 - 2 * w3, y0 = ANKLE + BALL * Math.sin(off), up = Math.sin(Math.PI * Math.pow(w, 0.74));
  foot.z = (back + BALL * (1 - Math.cos(off))) * (1 - h) + front * h + m * (w3 - 2 * w2 + w + w3 - w2);
  // tumit naik ke belakang dulu, lalu lutut membawa telapak ke depan dan ujung kaki terangkat sebelum mendarat
  foot.y = y0 + (ANKLE - y0) * ease(w) + (0.1 + 0.36 * A) * up; foot.p = off * (1 - ease(Math.min(1, w * 1.25))) + 0.75 * A * Math.sin(Math.PI * Math.min(1, w * 1.5)) * (w < 0.667 ? 1 : 0) - 0.16 * A * ease(w);
}
function runPose(o, ph, ft, v, dip) {
  // A = panjang langkah, G = besar gerak badan. Saat baru mulai atau hampir berhenti keduanya mengecil bersama lajunya.
  const A = v / (0.55 + 0.45 * v), G = Math.min(1.1, 0.3 + 0.7 * v), w = ph - HIT, c = Math.cos(w + 0.12), cl = Math.cos(w - 0.14), ca = Math.cos(w - 0.04), cf = Math.cos(w - 0.42), mid = w - Math.PI * DUTY, sway = Math.cos(mid), sl = Math.cos(mid - 0.3), b2 = Math.cos(2 * mid);
  o.set(idleA); const put = (n, a, b, d) => { const i = IDX[n]; o[i] = a; o[i + 1] = b; o[i + 2] = d; };
  // panggul maju bersama kaki depan dan terangkat di sisi yang menapak; dada memutar balik, kepala tetap tenang
  const hy = -0.17 * c * G, sy = 0.1 * c * G, cy = 0.33 * cl * G, hz = 0.05 * sway * G;
  put('hp', 0.19 * G + 0.02 * b2, hy, hz); put('sp', 0.11 * G + 0.02 * b2, sy, -0.055 * sl * G); put('ch', 0.12 * G + 0.025 * Math.cos(2 * mid - 0.5), cy, -0.02 * sl * G); put('hd', -0.35 * G - 0.03 * b2, -(hy + sy + cy) * 0.92, 0.025 * sl * G);
  const py = (o[PY] = -0.082 - 0.043 * b2 * G - dip);
  for (let q = 0; q < 2; q++) {
    const u = w / T + q * 0.5; step(u - Math.floor(u), A); const y = foot.y - (HIP + py), d = Math.min(L1 + L2 - 0.004, Math.hypot(foot.z, y)), k = Math.acos((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2));
    put(q ? 'tR' : 'tL', Math.atan2(-foot.z, -y) - Math.atan2(L2 * Math.sin(k), L1 + L2 * Math.cos(k)) - o[0], -hy * 0.8, (q ? 0.02 : -0.02) - hz); put(q ? 'kR' : 'kL', k, 0, 0); ft[q] = foot.p;
  }
  // lengan berlawanan dengan kaki; siku tertekuk dan menutup saat tangan maju
  put('aL', 0.2 + 0.72 * ca * G, 0.18 - 0.2 * ca, 0.3 + 0.05 * sway); put('fL', -1.18 + 0.34 * cf * G, 0.12, 0); put('hL', 0.86 - 0.16 * cf, 0.25, 0.05);
  put('aR', 0.2 - 0.72 * ca * G, -0.18 - 0.2 * ca, -0.3 + 0.05 * sway); put('fR', -1.18 - 0.34 * cf * G, -0.12, 0); put('hR', 0.86 + 0.16 * cf, -0.25, -0.05);
}

/** Jalan berat untuk boss: lengan hampir diam, badan berayun ke kaki yang menapak. */
function walkPose(o, ph) {
  const s = Math.sin(ph), c = Math.cos(ph); o.set(idleA); const put = (n, a, b, d) => { const i = IDX[n]; o[i] = a; o[i + 1] = b; o[i + 2] = d; };
  put('hp', 0.08, s * -0.16, c * 0.05); put('sp', 0.1, s * 0.12, c * -0.05); put('ch', 0.08, s * 0.2, 0); put('hd', -0.2, s * -0.16, 0);
  put('tL', -0.12 + s * 0.42, 0, 0.14); put('kL', 0.22 + Math.max(0, -c) * 0.75, 0, 0); put('tR', -0.12 - s * 0.42, 0, -0.14); put('kR', 0.22 + Math.max(0, c) * 0.75, 0, 0);
  put('aL', 0.1 - s * 0.3, 0, 0.5); put('fL', -0.55, 0, 0); put('aR', 0.15 + s * 0.18, 0, -0.45); put('fR', -0.45, 0, 0); put('hR', 0.55, -0.3, 0); o[PY] = NaN;
}

const wrap = (a) => a - T * Math.round(a / T);

// ---------- gestur di lobby. Tiap klip mulai dan berakhir di pose berdiri, ditambahkan di atas napas ----------
// Pergelangan hampir lurus: gagang tegak lurus lengan bawah, bilah mengarah ke depan dan turun sedikit (referensi user 2026-12-29).
const SHOW = { hp: [0.02, 0.2, 0], sp: [0.05, -0.05, 0], ch: [-0.07, 0.02, 0], hd: [0.1, -0.2, 0], aL: [0.1, -0.1, 0.32], fL: [-0.22, 0, 0.06], hL: [0.5, 0.5, -0.12], aR: [0.06, 0.1, -0.33], fR: [-0.24, 0, -0.06], hR: [0.54, -0.8, 0.12], tL: [-0.12, 0, 0.13], kL: [0.14, 0, 0], tR: [0.04, 0, -0.16], kR: [0.08, 0, 0] };
const G1 = { sp: [0.03, -0.14, 0], ch: [0.02, -0.16, 0.02], hd: [0.2, -0.26, -0.05], aR: [-0.62, 0.3, -0.3], fR: [-1.42, 0.35, 0], hR: [0.3, -0.15, -0.5], aL: [0.12, -0.1, 0.34] };
const G2 = { ...G1, hd: [0.02, -0.34, -0.1], aR: [-0.74, 0.35, -0.32], fR: [-1.5, 0.4, 0], hR: [0.05, -0.1, 0.55] }, G3 = { ...G1, hd: [0.1, -0.2, 0.05], hR: [0.55, -0.35, 1.5] };
const F1 = { sp: [0.03, -0.1, 0], ch: [0, -0.2, 0], hd: [0.12, -0.3, 0], aR: [-0.42, 0, -0.5], fR: [-0.95, 0, 0], hR: [0.3, -0.35, 0] };
const F1L = { sp: [0.03, 0.08, 0], ch: [0, 0.18, 0], hd: [0.12, 0.3, 0], aL: [-0.42, 0, 0.5], fL: [-0.95, 0, 0], hL: [0.3, 0.35, 0] };
const LK = { hp: [0, 0.24, 0], sp: [0.02, 0.08, 0], ch: [0, 0.2, 0], hd: [-0.02, 0.4, 0.05] }, LK2 = { hp: [0, 0, 0], sp: [0.02, -0.16, 0], ch: [0, -0.24, 0], hd: [0.02, -0.42, -0.05] };
const NK = { hd: [0.16, 0.1, 0.28], aR: [0.05, 0.1, -0.42], aL: [0.05, -0.1, 0.42], ch: [-0.05, -0.05, 0] }, NK2 = { hd: [0.1, -0.1, -0.26], ch: [-0.08, -0.05, 0], aR: [-0.06, 0.1, -0.46], aL: [-0.06, -0.1, 0.46] };
const add3 = (p, k, v) => ({ ...p, [k]: p[k].map((q, i) => q + v[i]) });
const look = clip([[0, {}], [0.7, LK], [1.7, LK], [2.6, LK2], [3.5, LK2], [4.3, {}]], SHOW), neck = clip([[0, {}], [0.6, NK], [1.1, NK], [1.8, NK2], [2.3, NK2], [3.0, {}]], SHOW);
/** Klip untuk pose berdiri kelas lain: hanya tulang badan dan kepala yang dipakai bersama. */
const on = (S, keys) => clip(keys, S);
const FX = { sp: [-0.04, 0, 0], ch: [-0.16, 0, 0], hd: [0.1, -0.35, 0], aL: [-0.2, 0, 1.35], fL: [-2.0, 0, 0], aR: [-0.2, 0, -1.35], fR: [-2.0, 0, 0] }, KN = { sp: [0.12, 0, 0], ch: [0.1, 0, 0], hd: [0.16, 0, 0], aL: [-0.75, -0.5, 0.35], fL: [-1.35, -0.35, 0], aR: [-0.75, 0.5, -0.35], fR: [-1.35, 0.35, 0] }, KO = { ...KN, aL: [-0.7, -0.05, 0.5], aR: [-0.7, 0.05, -0.5] };
const BL = { ch: [0.02, 0.12, 0], hd: [0.2, 0.32, 0.06], aL: [-0.85, -0.2, 0.3], fL: [-0.95, 0, 0], hL: [-0.3, 0, 0.35] }, BA = { hp: [0, -0.4, 0], sp: [0, -0.2, 0], ch: [0, -0.35, 0], hd: [0, 0.85, 0], aL: [-1.3, 0, 0.75], fL: [-0.12, 0, 0], hL: [-0.12, 0, 0], aR: [-1.05, 0.3, -1.0], fR: [-2.05, 0, 0] };
const MP = { ch: [0.02, 0.1, 0], hd: [0.22, 0.34, 0.05], aL: [-0.7, -0.15, 0.4], fL: [-1.35, 0.1, 0], hL: [-0.15, 0, -0.5] }, MP2 = { ...MP, hd: [0.12, 0.3, -0.02], aL: [-0.85, -0.05, 0.45], hL: [-0.3, 0, 0.4] }, MR = { ch: [-0.08, -0.12, 0], hd: [-0.22, -0.25, 0], aR: [-1.05, 0, -0.42], fR: [-0.75, 0, 0], hR: [0.2, 0, 0] };
const heads = (S) => [on(S, [[0, {}], [0.7, { ch: LK.ch, hd: LK.hd }], [1.6, { ch: LK.ch, hd: LK.hd }], [2.5, { ch: LK2.ch, hd: LK2.hd }], [3.4, { ch: LK2.ch, hd: LK2.hd }], [4.2, {}]])];
const GEST = {
  assassin: { base: P(SHOW), list: [
    clip([[0, {}], [0.75, G1], [1.5, G2], [2.5, G2], [3.3, G3], [4.0, G3], [4.7, G1], [5.5, {}]], SHOW), look,
    clip([[0, {}], [0.4, F1], [0.75, add3(F1, 'hR', [T * 0.5, 0, 0])], [1.05, add3(F1, 'hR', [T, 0, 0])], [1.4, add3(F1, 'hR', [T * 1.5, 0, 0])], [1.75, add3(F1, 'hR', [T * 2, 0, 0])], [2.4, add3(SHOW, 'hR', [T * 2, 0, 0])]], SHOW), neck,
    clip([[0, {}], [0.4, F1L], [0.8, add3(F1L, 'hL', [T * 0.5, 0, 0])], [1.15, add3(F1L, 'hL', [T, 0, 0])], [1.9, add3(SHOW, 'hL', [T, 0, 0])]], SHOW)] },
  tank: { base: P(TKS), list: [on(TKS, [[0, {}], [0.5, KO], [0.7, KN], [0.9, KO], [1.12, KN], [1.3, KN], [2.0, {}]]), ...heads(TKS), on(TKS, [[0, {}], [0.7, FX], [1.0, { ...FX, fL: [-2.2, 0, 0], fR: [-2.2, 0, 0] }], [1.9, { ...FX, hd: [0.1, 0.35, 0] }], [2.7, {}]])] },
  archer: { base: P(BWS), list: [on(BWS, [[0, {}], [0.8, BL], [1.7, { ...BL, hL: [-0.45, 0, -0.35] }], [2.8, BL], [3.6, {}]]), ...heads(BWS), on(BWS, [[0, {}], [0.8, BA], [2.0, BA], [2.8, {}]])] },
  mage: { base: P(MGS), list: [on(MGS, [[0, {}], [0.8, MP], [1.9, MP2], [3.0, MP], [3.8, {}]]), ...heads(MGS), on(MGS, [[0, {}], [0.7, MR], [1.8, MR], [2.6, {}]])] },
};
const tmp = new Float32Array(SIZE), K = { m: new Matrix4(), i: new Quaternion(), q: new Quaternion(), r: new Quaternion(), c: new Quaternion() }; for (const n of 'fxyzuvat') K[n] = new Vector3();
// ---------- berdiri Assassins: telapak terkunci di lantai, badan bergerak di atasnya, kaki dihitung balik (IK) ----------
const READY = { hp: [0.1, 0.42, 0], sp: [0.12, -0.12, 0], ch: [0.04, -0.14, 0], hd: [-0.1, -0.16, 0], aL: [-0.06, 0, 0.44], fL: [-0.42, 0, 0], hL: [0.5, 0.25, -0.1], aR: [0.24, 0, -0.5], fR: [-0.42, 0, 0], hR: [0.38, -0.75, 0.1] };
/** p = pose badan, drop = pinggul turun, f = telapak [x, z, arah] kiri lalu kanan. */
const STAND = { assassin: { show: { p: P(SHOW), drop: 0.062, f: [[0.27, 0.13, 0.42], [-0.25, -0.09, -0.5]] }, idle: { p: P(READY), drop: 0.13, f: [[0.17, 0.27, 0.12], [-0.21, -0.23, -0.75]] } },
  tank: { show: { p: P(TKS), drop: 0.17, f: [[0.36, 0.17, 0.5], [-0.36, -0.1, -0.55]] }, idle: { p: P(TS), drop: 0.25, f: [[0.33, 0.24, 0.35], [-0.34, -0.12, -0.65]] } },
  mage: { show: { p: P(MGS), drop: 0.022, f: [[0.13, 0.08, 0.25], [-0.13, -0.05, -0.32]] }, idle: { p: P(MS), drop: 0.07, f: [[0.12, 0.2, 0.15], [-0.14, -0.19, -0.7]] } },
  archer: { show: { p: P(BWS), drop: 0.022, f: [[0.17, 0.09, 0.3], [-0.16, -0.05, -0.34]] }, idle: { p: P(AS), drop: 0.085, f: [[0.09, 0.26, 0.05], [-0.13, -0.24, -0.95]] } } };
const LEGS = [['tL', 'kL', 'nL', 1], ['tR', 'kR', 'nR', -1]], clamp = (v, a) => Math.max(-a, Math.min(a, v));
function sample(o, c, t) {
  const K = c.keys; let i = 1; while (i < K.length - 1 && t > K[i].t) i++;
  const A = K[i - 1], B = K[i], h = B.t - A.t, u = Math.min(1, Math.max(0, (t - A.t) / h)), u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = (u3 - 2 * u2 + u) * h, h2 = 3 * u2 - 2 * u3, h3 = (u3 - u2) * h;
  for (let q = 0; q < SIZE; q++) o[q] = A.p[q] * h0 + A.m[q] * h1 + B.p[q] * h2 + B.m[q] * h3;
  return A.auto && B.auto;
}

/** Seperti sample, tapi tiap tulang membaca klip di waktunya sendiri (LAG), jadi gerak mengalir dari pinggul ke ujung bilah. */
function flow(o, c, t, L = LAG) {
  const K = c.keys; let g = NaN, i = 1, A, B, h0, h1, h2, h3;
  for (let q = 0; q < SIZE; q++) {
    if (L[q] !== g) { g = L[q]; const x = Math.min(c.end, Math.max(0, t - g)); i = 1; while (i < K.length - 1 && x > K[i].t) i++; A = K[i - 1]; B = K[i]; const h = B.t - A.t, u = (x - A.t) / h, u2 = u * u, u3 = u2 * u; h0 = 2 * u3 - 3 * u2 + 1; h1 = (u3 - 2 * u2 + u) * h; h2 = 3 * u2 - 2 * u3; h3 = (u3 - u2) * h; }
    o[q] = A.p[q] * h0 + A.m[q] * h1 + B.p[q] * h2 + B.m[q] * h3;
  }
}

export class Animator {
  constructor(bones, cls) {
    this.stands = STAND[cls]; this.feet = !!this.stands; const C = CLASSES[cls]; this.k = C?.leg ?? 1; this.high = 1 - 0.96 * (1 - this.k); /* k = skala kaki, high = tinggi tulang pinggul */ this.fw = 0; this.lean = 0; if (this.feet) { this.q0 = bones.hp.quaternion.clone(); this.q1 = this.q0.clone(); this.v1 = bones.hp.position.clone(); this.off = new Float32Array(SIZE); this.vel = new Float32Array(SIZE); this.was = new Float32Array(SIZE); }
    this.st = STYLE[cls]; this.gs = GEST[cls] ?? GEST.assassin; this.gi = -1; this.gt = 0; this.gap = 1.1; this.sx = 0;
    this.falls = TUMBLE[cls]; this.gr = this.falls && new Ground(bones, cls); this.gw = 0; this.hitG = 0;
    this.bow = bones.hL?.userData.bow; this.aw = this.dw = this.mw = 0; if (this.bow) this.drawn = -1;
    this.b = bones; this.cur = new Float32Array(SIZE); this.from = new Float32Array(SIZE); this.tgt = new Float32Array(SIZE);
    this.cur.set(this.st?.idle ?? idleA); this.cur[PY] = 0; this.name = 'idle'; this.t = 0; this.bl = 1; this.blend = 0.1; this.ph = 0; this.v = 0.3; this.dip = 0; this.wob = 0; this.time = Math.random() * 9; this.ft = [0, 0]; this.fp = [0, 0];
  }
  play(name, blend = 0.08) {
    if (name === 'run' && this.name !== 'run') { this.v = 0.3; if (Math.cos(this.ph - HIT) < 0) this.ph = HIT + Math.PI * 0.9; else this.ph = HIT - Math.PI * 0.1; }
    if (this.falls?.[name]) { this.fallen = this.falls[name][Math.random() < 0.5 ? 0 : 1]; if (this.gw > 0.5 && this.cur[0] < -1.1) { this.t = 0.6; this.name = name; this.fallen = this.falls[name][this.side ?? 0]; return; } this.side = this.falls[name].indexOf(this.fallen); }
    this.name = name; this.t = 0; this.bl = 0; this.blend = blend;
    for (let i = 0; i < SIZE; i++) this.from[i] = i < PY || i === SPIN ? wrap(this.cur[i]) : this.cur[i];
    this.cur.set(this.from); if (this.feet) { this.was.set(this.from); this.fresh = true; }
  }
  /** loco: 'idle' | 'run' | 'show' saat tidak ada aksi. */
  update(dt, loco, speed = 1, rate = 1) {
    const o = this.tgt; this.time += dt; this.dip *= Math.exp(-dt * 7); this.t += dt * rate; this.bl = Math.min(1, this.bl + dt / this.blend);
    if (loco && this.name !== loco) this.play(loco, loco === 'run' ? 0.18 : loco === 'leap' ? 0.1 : 0.26);
    const S = this.st;
    if (this.name === 'run') { this.v += (Math.max(0.12, speed) - this.v) * (1 - Math.exp(-dt * 14)); this.ph += dt * CADENCE * (0.55 + 0.45 * this.v); runPose(o, this.ph, this.ft, this.v, this.dip); if (S) { const s = Math.cos(this.ph - HIT - 0.04) * S.sw * 0.75 * Math.min(1, 0.3 + this.v * 0.7); for (const i of ARMS) o[i] = S.run[i]; o[IDX.aL] += s; o[IDX.aR] -= s; if (S.bend) { o[IDX.sp] += S.bend[0]; o[IDX.ch] += S.bend[1]; o[IDX.hd] += S.bend[2]; } } }
    else if (this.name === 'walk') { this.ph += dt * speed; walkPose(o, this.ph); }
    else if (this.name === 'idle' || this.name === 'show') {
      if (this.feet) { o.set(this.stands[this.name].p); this.alive(o); if (this.name === 'show') this.lobby(o, dt, 0); this.stand(o); } else {
      const [a, b] = this.name === 'idle' ? [idleA, idleB] : [showA, showB], k = 0.5 + 0.5 * Math.sin(this.time * (this.name === 'idle' ? 2.6 : 1.7));
      for (let i = 0; i < SIZE; i++) o[i] = (S ? S[this.name][i] : a[i]) + (b[i] - a[i]) * k * (S ? 0.7 : 1);
      if (this.name === 'show') this.lobby(o, dt, k); }
    } else {
      const F = this.falls?.[this.name], c = F ? this.fallen : CLIPS[this.name], t = c.loop ? this.t % c.end : Math.min(this.t, c.end);
      if (F) { flow(o, c, t, t < 0.7 ? SAG : RISE); /* bangun: badan bergerak sadar, tidak lagi terseret */ this.hitG = this.t0 < HITS && t >= HITS ? 1 : this.t0 < REBOUND && t >= REBOUND ? 0.45 : 0; this.t0 = t; o[PY] = o[0] < -0.6 ? -0.8 : plant(o); }
      else if (this.feet && FLOW.has(this.name)) flow(o, c, t); else if (sample(o, c, t)) o[PY] = NaN;
    }
    if (this.bow) this.stroll(o, dt, speed);
    if (o[PY] !== o[PY]) o[PY] = plant(o);
    const h = this.bl * this.bl * (3 - 2 * this.bl), c = this.cur;
    if (this.feet) this.glide(o, dt, loco);
    // saringan pendek menghapus sentakan antar gerakan; saat menyerang dibuat ketat supaya pukulan tetap tepat waktu
    const fl0 = 1 - Math.exp(-dt * (this.name === 'run' ? 24 + 600 * h ** 4 : loco && !this.feet ? 24 : 55)); for (let i = 0; i < SIZE; i++) c[i] += ((this.feet ? o[i] : this.from[i] + (o[i] - this.from[i]) * h) - c[i]) * fl0;
    if (this.feet) { const V = this.vel, W = this.was; for (let i = 0; i < SIZE; i++) { V[i] = (c[i] - W[i]) / dt; W[i] = c[i]; } }
    // juntai kain mengikuti kaki dan laju
    const tl = c[IDX.tL], tr = c[IDX.tR], mv = this.name === 'run' ? 1 : 0; this.wob += ((mv ? 0.55 : 0) - this.wob) * Math.min(1, dt * 6);
    const fl = Math.sin(this.time * 11) * 0.09 * this.wob;
    c[IDX.fF] = Math.min(0.1, Math.min(tl, tr) * 0.75) - c[0] * 0.4 + fl; c[IDX.fB] = Math.max(0, Math.max(tl, tr) * 0.7) + this.wob * 0.9 + fl * 2 - Math.min(0, c[0]) * 0.2;
    if (this.name === 'show') { const g = 0.16 + 0.1 * Math.sin(this.time * 0.9) + 0.05 * Math.sin(this.time * 2.3 + 1); c[IDX.fB] += g; c[IDX.fF] -= g * 0.35; }
    const b = this.b;
    for (let i = 0; i < N; i++) b[BONE_NAMES[i]].rotation.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]);
    for (let q = 0; q < 2; q++) { const w = this.name === 'run'; this.fp[q] += ((w ? this.ft[q] * h : 0) - this.fp[q]) * (1 - Math.exp(-dt * (w ? 300 : 24))); b[q ? 'nR' : 'nL'].rotation.x = this.fp[q] - (q ? tr + c[IDX.kR] : tl + c[IDX.kL]) - c[0]; }
    if (b.fC) { const k = this.lag ??= { v: 0, a: 0 }, to = c[IDX.fB] * 0.55 + Math.sin(this.time * (mv ? 9 : 1.7) - 0.9) * (mv ? 0.16 : 0.035); k.v += ((to - k.a) * 90 - k.v * 11) * Math.min(dt, 0.033); k.a = Math.max(-0.3, Math.min(1.1, k.a + k.v * Math.min(dt, 0.033))); b.fC.rotation.x = k.a; } // ujung jubah menyusul dengan pegas
    if (!this.gr && c[PY] < -0.6) b.nL.rotation.x = b.nR.rotation.x = 0.5;
    const on = this.name === 'show' || (this.feet && this.name === 'idle'); this.sx += ((on ? this.lean : 0) - this.sx) * (1 - Math.exp(-dt * 10)); b.hp.position.x = this.sx; b.hp.position.y = this.high + c[PY] * this.k + c[LIFT];
    if (this.gr) { // jatuh: tinggi pinggul mengikuti lantai yang disentuh badan, ditambah lambungan
      const F = !!this.falls[this.name]; if (!F) this.hitG = 0; this.gw += ((F ? 1 : 0) - this.gw) * (1 - Math.exp(-dt * (F ? 45 : 13)));
      if (this.gw > 0.01) { const lie = Math.max(0, Math.min(1, (-c[0] - 0.35) / 0.7)), y = this.gr.hips(lie * this.gw, (this.limp = F ? limp(this.t, this.name === 'dead') : (this.limp ?? 0) * Math.exp(-dt * 12))) + c[LIFT]; this.gy = F && this.t > 0.7 && this.name === 'down' ? this.gy + (y - this.gy) * (1 - Math.exp(-dt * 22)) : y; b.hp.position.y += (this.gy - b.hp.position.y) * this.gw; for (const [T1, K1, N1] of LEGS) { const n = b[N1].rotation; n.x += (0.4 - n.x) * lie; } }
    }
    if (this.feet) { this.fw += ((on ? h : 0) - this.fw) * (1 - Math.exp(-dt * 24)); const act = FLOW.has(this.name); this.tr = act || (this.tr && on && this.fw < 0.98); this.tw = (this.tw ?? 0) + ((this.tr ? 1 : 0) - (this.tw ?? 0)) * (1 - Math.exp(-dt * 34)); if (this.tw > 0.01) this.tread(); if (this.fw > 0.01) this.sole(); }
    if (this.bow) this.shoot(dt);
  }
  /** Menembak sambil jalan: kaki melangkah, pinggul lebih menghadap arah jalan, dan pinggang memutar menggantikannya. */
  stroll(o, dt, speed) {
    const go = (this.name === 'ar1' || this.name === 'ar2') && speed > 0.12; this.mw += ((go ? 1 : 0) - this.mw) * (1 - Math.exp(-dt * 16)); if (this.mw < 0.01) return; if (go) { this.v = Math.max(0.3, speed); this.ph += dt * CADENCE * (0.55 + 0.45 * this.v); } else if (this.name === 'run') return;
    runPose(tmp, this.ph, this.ft, this.v, 0); const w = this.mw, y = o[1], n = y * 0.35; for (const q of ['tL', 'kL', 'tR', 'kR']) for (let i = IDX[q]; i < IDX[q] + 3; i++) o[i] += (tmp[i] - o[i]) * w;
    o[1] += (n - y) * w; o[IDX.sp + 1] += (y - n) * 0.5 * w; o[IDX.ch + 1] += (y - n) * 0.5 * w; const py = o[PY] === o[PY] ? o[PY] : plant(o); o[PY] = py + (tmp[PY] - py) * w;
  }
  /** Lengan kiri menunjuk sasaran, tangan kanan mengait tali. Semua dihitung di ruang dada. */
  shoot(dt) {
    const D = DRAW[this.name], t = this.t, b = this.b, e = (r) => 1 - Math.exp(-dt * r), hold = D && t < D.c + 0.2, pull = D && t < D.c;
    this.aw += ((hold ? 1 : 0) - this.aw) * e(hold ? 30 : 9); this.dw += ((pull ? 1 : 0) - this.dw) * e(pull ? 42 : 20);
    if (D) { this.roll = D.roll ?? 0.16; this.pitch = D.p ?? -0.03; if (this.wasT < D.c && t >= D.c) this.bow.loose(); this.wasT = t; } else this.wasT = 0;
    if (this.aw > 0.004) {
      const f = K.f.set(0, Math.sin(this.pitch), Math.cos(this.pitch)), z = K.z.set(-Math.sin(this.roll), Math.cos(this.roll), 0); z.addScaledVector(f, -z.dot(f)).normalize(); const y = K.y.copy(f).negate(), x = K.x.crossVectors(y, z);
      K.q.setFromRotationMatrix(K.m.makeBasis(x, y, z)); K.c.copy(b.hp.quaternion).multiply(b.sp.quaternion).multiply(b.ch.quaternion).invert(); K.q.premultiply(K.c);
      K.v.copy(b.fL.position).add(b.hL.position); K.v.x += 0.004; K.v.y -= 0.065; K.r.setFromUnitVectors(K.v.normalize(), K.u.set(0, -1, 0)); K.q.multiply(K.r); const w = this.aw * this.aw * (3 - 2 * this.aw); b.aL.quaternion.slerp(K.q, w); b.fL.quaternion.slerp(K.i, w); b.hL.quaternion.slerp(K.i, w);
    }
    const k = pull ? ease(Math.min(1, Math.max(0, (t - D.a) / (D.b - D.a)))) : 0; this.bow.update(dt, k, pull && t > D.a * 0.7 ? D.n : 0);
    if (this.dw > 0.004) { // titik jari di tali, lalu dua ruas lengan kanan ditekuk ke sana dengan siku ke belakang
      const T = K.t.copy(this.bow.at(k, K.u)).applyQuaternion(b.hL.quaternion).add(b.hL.position).applyQuaternion(b.fL.quaternion).add(b.fL.position).applyQuaternion(b.aL.quaternion).add(b.aL.position), S = b.aR.position, a1 = K.a.copy(b.fR.position), a2 = K.v.copy(b.hR.position); a2.x += 0.001; a2.y -= 0.118; a2.z += 0.012;
      const l1 = a1.length(), l2 = a2.length(), u = T.sub(S), d = Math.min(l1 + l2 - 0.003, Math.max(0.1, u.length())); u.normalize(); const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), 1), P = K.y.set(-1, 0.2, -0.25); P.addScaledVector(u, -P.dot(u)).normalize();
      const e1 = K.f.copy(u).multiplyScalar(c).addScaledVector(P, Math.sqrt(1 - c * c)), e2 = K.z.copy(u).multiplyScalar(d).addScaledVector(e1, -l1).normalize(), hx = K.x.crossVectors(e2, e1).normalize(), ny = K.y.copy(e1).negate(); K.q.setFromRotationMatrix(K.m.makeBasis(hx, ny, K.u.crossVectors(hx, ny)));
      a1.divideScalar(-l1); const x0 = K.x.set(1, 0, 0).addScaledVector(a1, -a1.x).normalize(); K.r.setFromRotationMatrix(K.m.makeBasis(x0, a1, K.u.crossVectors(x0, a1))).invert(); K.q.multiply(K.r); const w = this.dw * this.dw * (3 - 2 * this.dw);
      K.r.copy(K.q).invert(); K.c.setFromUnitVectors(a2.normalize(), e2.applyQuaternion(K.r)); b.aR.quaternion.slerp(K.q, w); b.fR.quaternion.slerp(K.c, w); b.hR.quaternion.slerp(K.i, w);
    }
  }
  /** Pindah gerakan tanpa berhenti: selisih pose lama dan lajunya dibawa masuk ke gerakan baru, lalu luruh seperti pegas. */
  glide(o, dt, loco) {
    const { off, vel, from } = this; if (this.fresh) { this.fresh = false; this.ot = 0; for (let i = 0; i < SIZE; i++) { off[i] = from[i] - o[i]; vel[i] = Math.max(-22, Math.min(22, vel[i])); } this.v0 = vel.slice(); }
    if (!this.v0 || this.ot > 1) return; this.ot += dt; const w = this.name === 'run' ? 24 : loco ? 15 : Math.max(26, 2.6 / this.blend), t = this.ot, e = Math.exp(-w * t); for (let i = 0; i < SIZE; i++) o[i] += (off[i] + (this.v0[i] + w * off[i]) * t) * e;
  }
  /** Saat menyerang: telapak yang dekat lantai dibuat rata, yang terangkat menjuntai. */
  tread() {
    const { b, q0, q1, v1 } = this; for (const [T1, K1, N1] of LEGS) {
      q0.copy(b.hp.quaternion).multiply(b[T1].quaternion); let y = b.hp.position.y + v1.set(0, -L1 * this.k, 0).applyQuaternion(q0).y; q0.multiply(b[K1].quaternion); y += v1.set(0, -L2 * this.k, 0).applyQuaternion(q0).y;
      const w = Math.max(0, Math.min(1, (0.34 - y / this.k) / 0.16)), a = (v1.set(1, 0, 0).applyQuaternion(q0), Math.atan2(-v1.z, v1.x)) / 2; q1.set(0, Math.sin(a), 0, Math.cos(a)); q0.invert().multiply(q1); q1.set(Math.sin(0.2), 0, 0, Math.cos(0.2)); b[N1].quaternion.slerp(q1.slerp(q0, w), this.tw);
    }
  }
  /** Lobby: berat badan pindah kaki pelan, kepala tidak pernah diam total, dan sesekali ada gestur (lihat pedang, putar bilah, menoleh). */
  lobby(o, dt, k) {
    const t = this.time, w = Math.sin(t * 0.52) * 0.8 + Math.sin(t * 0.23 + 2) * 0.35, hz = (this.feet ? 0.05 : 0.03) * w; this.lean = (this.feet ? 0.05 : 0.032) * w; if (this.feet) { o[IDX.hp + 1] += 0.05 * w; o[IDX.ch + 1] -= 0.04 * w; o[PY] -= 0.012 * w * w; }
    o[IDX.hp + 2] += hz; o[IDX.sp + 2] -= hz * 0.7; o[IDX.ch + 2] -= hz * 0.6; o[IDX.hd + 2] += hz * 0.4; for (const q of ['tL', 'tR']) o[IDX[q] + 2] -= hz + this.lean / 0.87;
    o[IDX.hd + 1] += 0.07 * Math.sin(t * 0.41 + 1) + 0.03 * Math.sin(t * 1.13); o[IDX.hd] += 0.025 * Math.sin(t * 0.67); o[IDX.ch] -= 0.035 * k; o[IDX.aL + 2] += 0.03 * k; o[IDX.aR + 2] -= 0.03 * k; o[IDX.hR] += 0.05 * Math.sin(t * 0.9 + 0.6); o[IDX.hL] += 0.05 * Math.sin(t * 0.77);
    if (this.gap > 0) { this.gap -= dt; if (this.gap <= 0) { this.gi = (this.gi + 1) % this.gs.list.length; this.gt = 0; } return; }
    const c = this.gs.list[this.gi], B = this.gs.base; this.gt += dt; sample(tmp, c, Math.min(this.gt, c.end)); for (let i = 0; i < PY; i++) o[i] += tmp[i] - B[i];
    if (this.gt >= c.end) { this.gap = 1.6 + Math.random() * 1.6; for (let i = 0; i < PY; i++) { const n = Math.round((tmp[i] - B[i]) / T) * T; if (n) { o[i] -= n; this.cur[i] -= n; } } }
  }
  /** Napas berlapis: dada dulu, lalu bahu, lengan, dan bilah menyusul. Tidak ada bagian yang berhenti bersamaan. */
  alive(o) {
    const t = this.time, f = this.name === 'idle', r = f ? 2.5 : 1.65, a = f ? 1.25 : 1, s = (d) => Math.sin(t * r - d), add = (n, i, v) => { o[IDX[n] + i] += v * a; };
    o[PY] = -this.stands[this.name].drop - (f ? 0.012 : 0.006) * (0.5 + 0.5 * s(0.2)); add('sp', 0, 0.016 * s(0.3)); add('ch', 0, -0.036 * s(0)); add('hd', 0, 0.024 * s(0.5));
    add('aL', 2, 0.03 * s(0.45)); add('aR', 2, -0.03 * s(0.6)); add('aL', 0, 0.025 * s(0.9)); add('aR', 0, 0.025 * s(1.2)); add('fL', 0, -0.05 * s(1.0)); add('fR', 0, -0.05 * s(1.3)); add('hL', 0, 0.06 * s(1.7)); add('hR', 0, 0.06 * s(2.0)); add('hL', 2, 0.04 * Math.sin(t * 0.7)); add('hR', 2, 0.04 * Math.sin(t * 0.83 + 1));
    if (f) { const w = Math.sin(t * 1.25); this.lean = 0.022 * w; o[IDX.hp + 2] += 0.02 * w; o[IDX.ch + 2] -= 0.025 * w; o[IDX.ch + 1] += 0.03 * Math.sin(t * 0.8); o[IDX.hd + 1] -= 0.03 * Math.sin(t * 0.8 - 0.3); }
  }
  /** Sudut paha dan lutut supaya mata kaki tepat di titik telapaknya. */
  stand(o) {
    const S = this.stands[this.name], hx = o[0], hy = o[1], hz = o[2], cx = Math.cos(hx), sx = Math.sin(hx), cy = Math.cos(hy), sy = Math.sin(hy), cz = Math.cos(hz), sz = Math.sin(hz);
    LEGS.forEach(([T1, K1], i) => {
      const B = this.b[T1].position, [fx, fz, yaw] = S.f[i], vx = fx - this.lean, K = this.k, l1 = L1 * K, l2 = L2 * K, vy = 0.09 * K - this.high - o[PY] * K, vz = fz;
      // telapak dilihat dari ruang pinggul: kebalikan putaran x, y, z
      const y1 = vy * cx + vz * sx, z1 = -vy * sx + vz * cx, x2 = vx * cy - z1 * sy, z2 = vx * sy + z1 * cy, dx = x2 * cz + y1 * sz - B.x, dy = -x2 * sz + y1 * cz - B.y, dz = z2 - B.z;
      const d = Math.min(0.868 * K, Math.hypot(dx, dy, dz)), k = Math.acos(clamp((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2), 1)), a = l1 + l2 * Math.cos(k), b = l2 * Math.sin(k), y = yaw * 0.6 - hy * 0.5;
      const z = Math.asin(clamp((dx + b * Math.sin(y)) / (a * Math.cos(y)), 0.9)), py = -a * Math.cos(z), pz = -a * Math.sin(z) * Math.sin(y) - b * Math.cos(y), n = IDX[T1];
      o[n] = wrap(Math.atan2(dz, dy) - Math.atan2(pz, py)); o[n + 1] = y; o[n + 2] = z; o[IDX[K1]] = k; o[IDX[K1] + 1] = o[IDX[K1] + 2] = 0;
    });
  }
  /** Telapak selalu rata di lantai dan menghadap arahnya sendiri. */
  sole() {
    const F = (this.stands[this.name] ?? this.stands.idle).f, { b, q0, q1 } = this; LEGS.forEach(([T1, K1, N1], i) => { q0.copy(b.hp.quaternion).multiply(b[T1].quaternion).multiply(b[K1].quaternion).invert(); const a = F[i][2] / 2; q1.set(0, Math.sin(a), 0, Math.cos(a)); b[N1].quaternion.slerp(q0.multiply(q1), Math.min(1, this.fw)); });
  }
  get spin() { return this.cur[SPIN]; }
}
