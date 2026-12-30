// Semua bunyi game dihitung di sini sebagai deretan angka: efek dan suasana. Tidak memakai Web Audio,
// jadi bisa jalan di worker (halaman tidak tersendat) dan bisa diperiksa dari Node (tools/sound).
export const SR = 44100;
const TAU = Math.PI * 2;
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, rr = (a, b) => a + (b - a) * rnd(), nz = () => rnd() * 2 - 1;
const buf = (s) => new Float32Array(Math.ceil(s * SR)), exp = Math.exp, bell = (k) => Math.sin(Math.PI * Math.min(1, Math.max(0, k))) ** 2;

// ---------- bahan dasar ----------
/** Noise lewat saringan yang bergerak. f dan g menerima k = 0..1 sepanjang bunyi. */
function air(o, t0, d, f, g, { q = 1, mode = 'bp', src } = {}) {
  let a = 0, b = 0, G = 0, R = 0, D = 0, v = 0; const n = Math.min(o.length, Math.ceil((t0 + d) * SR)), s = Math.floor(t0 * SR), L = d * SR;
  for (let i = Math.max(0, s); i < n; i++) {
    if (!((i - s) & 15)) { const k = (i - s) / L; G = Math.tan((Math.PI * Math.min(18000, Math.max(20, f(k)))) / SR); R = 1 / q; D = 1 / (1 + G * (G + R)); v = g(k); }
    const x = src ? src(i) : nz(), hp = (x - (R + G) * a - b) * D, bp = G * hp + a, lp = G * bp + b; a = G * hp + bp; b = G * bp + lp; o[i] += (mode === 'bp' ? bp * R : mode === 'lp' ? lp : hp) * v;
  }
  return o;
}
/** Benda yang dipukul: kumpulan ragam getar [nisbah, keras, lama]. */
function ring(o, t0, f0, list, g = 1) {
  const s = Math.floor(t0 * SR); for (const [r, a, d] of list) { const f = f0 * r; if (f > 17000) continue; const w = (TAU * f) / SR, R = exp(-1 / (d * SR)), c = 2 * R * Math.cos(w), R2 = R * R; let y1 = 0, y2 = -Math.sin(w) * a * g; const n = Math.min(o.length, s + Math.ceil(d * 7 * SR)); for (let i = s; i < n; i++) { const y = c * y1 - R2 * y2; y2 = y1; y1 = y; o[i] += y; } }
  return o;
}
/** Dentum: nada yang jatuh cepat dari f0 ke f1. */
function thud(o, t0, f0, f1, fall, d, g, drive = 1) { let p = 0; const s = Math.floor(t0 * SR), n = Math.min(o.length, s + Math.ceil(d * 6 * SR)); for (let i = s; i < n; i++) { const t = (i - s) / SR; p += (TAU * (f1 + (f0 - f1) * exp(-t / fall))) / SR; o[i] += (Math.tanh(Math.sin(p) * drive) / Math.tanh(drive)) * exp(-t / d) * Math.min(1, t * 900) * g; } return o; }
const click = (o, t, g, f = 5000) => air(o, t, 0.006, () => f, (k) => g * (1 - k), { q: 0.6 });
/** Banyak bunyi kecil acak: serpihan, kerikil, koin, rantai. */
const grains = (o, t0, d, n, fn, bias = 2) => { for (let i = 0; i < n; i++) { const k = rnd() ** bias; fn(t0 + k * d, 1 - k, i); } return o; };
const METAL = [[1, 1, 0.16], [1.47, 0.8, 0.13], [2.09, 0.7, 0.11], [2.56, 0.6, 0.09], [3.39, 0.5, 0.07], [4.08, 0.4, 0.05], [5.43, 0.3, 0.035], [6.71, 0.2, 0.03]];
const metal = (k = 1, w = 0.03) => METAL.map(([r, a, d]) => [r * rr(1 - w, 1 + w), a * rr(0.6, 1), d * k * rr(0.7, 1.3)]);
const glass = (o, t, f, g, d = 0.12) => ring(o, t, f, [[1, 1, d], [2.32, 0.6, d * 0.6], [4.25, 0.35, d * 0.35], [6.63, 0.2, d * 0.2]], g);
const sat = (o, k) => { for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * k); return o; };
const fade = (o, s = 0.02) => { const n = Math.min(o.length, s * SR) | 0; for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n; return o; };
function peak(o, p = 0.9) { let m = 0, a = 0; for (const x of o) a += x; a /= o.length; for (let i = 0; i < o.length; i++) { o[i] -= a; m = Math.max(m, Math.abs(o[i])); } if (m) for (let i = 0; i < o.length; i++) o[i] *= p / m; return o; }
/** Dawai dipetik (Karplus-Strong). bright 0..1 */
function pluck(o, t0, f, d, bright, g) { const L = SR / f, N = Math.floor(L) + 2, D = new Float32Array(N), s = Math.floor(t0 * SR); let lp = 0; for (let i = 0; i < N; i++) { lp += (nz() - lp) * (0.25 + bright * 0.7); D[i] = lp; } let w = 0, z = 0; const fb = Math.pow(0.001, 1 / (f * d)), n = Math.min(o.length, s + Math.ceil(d * SR)); for (let i = s; i < n; i++) { const r = w - L + 0.5 + N * 2, j = Math.floor(r), k = r - j, x = D[j % N] * (1 - k) + D[(j + 1) % N] * k; z += (x - z) * (0.35 + bright * 0.6); D[w % N] = z * fb; w = (w + 1) % N; o[i] += x * g; } return o; }
/** Gergaji tanpa bunyi palsu di nada tinggi. ph dalam 0..1 */
const saw = (p, dt) => { let y = 2 * p - 1; if (p < dt) { const t = p / dt; y -= t + t - t * t - 1; } else if (p > 1 - dt) { const t = (p - 1) / dt; y -= t * t + t + t + 1; } return y; };
/** Paduan gergaji yang agak sumbang satu sama lain dengan vibrato sendiri-sendiri: dasar gesek, tiup, dan paduan suara. */
function choirOf(n, f, { det = 0.006, vib = 0.004, rate = 5.2, scoop = 0 } = {}) { const V = Array.from({ length: n }, (_, i) => ({ p: rnd(), d: 1 + ((i - (n - 1) / 2) / Math.max(1, n - 1)) * det * 2 + nz() * det * 0.3, r: rate * rr(0.88, 1.12), a: rnd() * 9, w: rnd() * 9 })); return (i) => { const t = i / SR; let y = 0; for (const v of V) { const dt = (f * v.d * (1 + vib * Math.sin(TAU * v.r * t + v.a) * Math.min(1, t * 3) + 0.0014 * Math.sin(t * 2.3 + v.w) - scoop * exp(-t * 22))) / SR; v.p += dt; if (v.p >= 1) v.p -= 1; y += saw(v.p, dt); } return y / Math.sqrt(n); }; }
/** Bunyi panjang yang bisa diulang: ekornya dilebur ke awalnya. */
function loop(sec, fn, x = 0.7) { const o = fn(buf(sec + x)), n = Math.round(sec * SR), m = Math.round(x * SR), r = o.slice(0, n); for (let i = 0; i < m; i++) { const k = i / m; r[i] = o[i] * Math.sqrt(k) + (o[n + i] ?? 0) * Math.sqrt(1 - k); } return r; }

// ---------- lapisan yang dipakai berulang ----------
const whoosh = (o, t, d, lo, hi, g, q = 1.3) => { const m = rr(0.42, 0.56), c = (k) => bell(k < m ? k / m / 2 : 0.5 + (k - m) / (1 - m) / 2); air(o, t, d, (k) => lo + (hi - lo) * c(k), (k) => c(k) ** 1.5 * g, { q }); return air(o, t, d, (k) => hi * 1.6 + hi * 1.4 * c(k), (k) => c(k) ** 3 * g * 0.35, { q: 0.9 }); };
const stones = (o, t, d, n, g) => grains(o, t, d, n, (a, k) => { const f = rr(500, 2600); air(o, a, rr(0.012, 0.045), () => f, (q) => (1 - q) ** 2 * g * k * rr(0.4, 1), { q: 2.5 }); });
const shards = (o, t, d, n, g, lo = 1800, hi = 6800) => grains(o, t, d, n, (a, k) => glass(o, a, rr(lo, hi), g * k * rr(0.2, 1), rr(0.02, 0.09)));
const boomLow = (o, t, g, d = 0.4) => { thud(o, t, 130, 34, 0.05, d, g, 1.8); return air(o, t, d * 2.6, (k) => 700 * exp(-k * 3) + 70, (k) => (1 - k) ** 2 * g * 0.7, { mode: 'lp', q: 0.7 }); };
const brassTone = (o, t, d, f, g, { n = 3, open = 7, att = 0.05 } = {}) => { const s = choirOf(n, f, { det: 0.004, vib: 0.0025, scoop: 0.03 }), e = (k) => Math.min(1, (k * d) / att) * (k < 0.8 ? 1 - k * 0.25 : (1 - k) * 4); return air(o, t, d, (k) => f * (1.2 + open * e(k) ** 1.6), (k) => e(k) * g, { mode: 'lp', q: 0.9, src: s }); };
const VOW = { ah: [[720, 1, 7], [1180, 0.6, 9], [2700, 0.28, 12], [3500, 0.14, 12]], oh: [[430, 1, 6], [820, 0.55, 8], [2600, 0.12, 12]] };
const voice = (o, t, d, f, g, vow = 'ah', n = 6, e = () => 1) => { const x = buf(d), s = choirOf(n, f, { det: 0.009, vib: 0.007, rate: 5 }); for (let i = 0; i < x.length; i++) x[i] = s(i) + nz() * 0.16; for (const [F, a, q] of VOW[vow]) air(o, t, d, (k) => F * (1 + 0.015 * Math.sin(k * 19)), (k) => a * g * e(k), { q, src: (i) => x[i - Math.floor(t * SR)] ?? 0 }); return air(o, t, d, () => f * 1.6, (k) => g * 0.25 * e(k), { mode: 'lp', src: (i) => x[i - Math.floor(t * SR)] ?? 0 }); };
/** Raungan: tenggorokan besar yang bergetar kasar, dibentuk oleh rongga mulut yang membuka lalu menutup. */
function growl(o, t0, d, f0, g) { const n = Math.floor(d * SR), x = new Float32Array(n); let p = 0, p2 = 0, j = 0; for (let i = 0; i < n; i++) { const k = i / n, c = 0.7 + 0.75 * bell(k * 0.8 + 0.1) - k * 0.35; j += (nz() - j) * 0.004; const f = f0 * c * (1 + j * 5); p += f / SR; p2 += (f * 0.502) / SR; const r = 0.55 + 0.45 * Math.sin(TAU * p2 * 0.5 + j * 30) * Math.sin(TAU * 27 * (i / SR) + j * 60); x[i] = Math.tanh((saw(p % 1, f / SR) + saw(p2 % 1, f / SR / 2) * 0.9 + nz() * 0.55) * r * 1.9) * Math.min(1, k * 14) * (1 - k) ** 0.7; } const S = Math.floor(t0 * SR), src = (i) => x[i - S] ?? 0, op = (k) => bell(k * 0.9 + 0.05); for (const [a, b, q, v] of [[260, 420, 3, 1], [520, 420, 4, 0.9], [1150, 750, 5, 0.5], [2500, 500, 5, 0.25]]) air(o, t0, d, (k) => a + b * op(k), () => v * g, { q, src }); return air(o, t0, d, () => 170, () => g * 0.8, { mode: 'lp', q: 0.8, src }); }
/** Drum perang besar dimainkan beberapa orang: pukulannya tidak pernah persis bersamaan. */
const taiko = (o, t, f, d, g, n = 1) => { for (let i = 0; i < n; i++) { const a = t + (i ? rr(0, 0.016) : 0), F = f * rr(0.97, 1.03), v = g / Math.sqrt(n); thud(o, a, F * 2.1, F, 0.022, d, v, 1.5); ring(o, a, F, [[1.59, 0.42, d * 0.45], [2.14, 0.3, d * 0.33], [2.65, 0.2, d * 0.24], [3.16, 0.14, d * 0.18]], v); air(o, a, 0.05, (k) => 2600 - 1900 * k, (k) => (1 - k) ** 3 * v * 0.8, { q: 0.7 }); air(o, a, d * 1.2, () => f * 5, (k) => (1 - k) ** 4 * v * 0.3, { mode: 'lp' }); } return o; };
const gongRing = (o, t, f, g, d) => { const L = []; for (let i = 0; i < 46; i++) { const r = 1 + i * 0.47 + rr(-0.12, 0.12); L.push([r, (1 / (1 + i * 0.16)) * rr(0.4, 1), (d * rr(0.6, 1)) / (1 + i * 0.055)]); } const x = ring(buf(d * 3), 0, f, L, 1), s = Math.floor(t * SR); for (let i = 0; i < x.length && s + i < o.length; i++) { const q = i / SR; o[s + i] += x[i] * g * (0.25 + 0.75 * Math.min(1, q * 4)) * (1 + 0.18 * Math.sin(TAU * 1.7 * q)); } return o; };

// ---------- efek: [jumlah variasi, lama, pembuat] ----------
export const SFX = {
  swing: [4, 0.36, (o) => { whoosh(o, 0, rr(0.22, 0.28), rr(320, 460), rr(1500, 2300), 1); ring(o, 0.05, rr(1900, 2500), metal(0.7), 0.012); }],
  heavy: [3, 0.62, (o) => { whoosh(o, 0, rr(0.42, 0.5), 110, rr(520, 760), 1.2, 1); thud(o, 0.14, 95, 48, 0.08, 0.1, 0.35); }],
  hit: [5, 0.5, (o) => { click(o, 0, 1.4, rr(3500, 6000)); ring(o, 0, rr(420, 640), metal(0.75), 0.2); air(o, 0, 0.1, (k) => 1500 * exp(-k * 3) + 180, (k) => (1 - k) ** 2 * 1.5, { mode: 'lp', q: 0.8 }); thud(o, 0, rr(170, 210), 58, 0.03, 0.07, 1.1, 2); grains(o, 0.02, 0.1, 5, (t, k) => air(o, t, 0.02, () => rr(900, 2600), (q) => (1 - q) * 0.4 * k, { q: 2 })); sat(o, 1.5); }],
  crit: [3, 1.1, (o) => { click(o, 0, 2, 7000); ring(o, 0, rr(560, 700), metal(3.2), 0.24); ring(o, 0.012, rr(980, 1240), metal(2.2), 0.13); boomLow(o, 0, 1.25, 0.2); air(o, 0, 0.16, (k) => 4200 * exp(-k * 3) + 300, (k) => (1 - k) ** 2 * 1.5, { q: 0.6 }); sat(o, 1.8); }],
  // tinju Berserker masuk ke badan: berat dan tumpul, tanpa denting logam
  fist: [4, 0.55, (o) => { thud(o, 0, rr(150, 185), 46, 0.035, 0.09, 1.3, 2.2); air(o, 0, 0.12, (k) => 1100 * exp(-k * 3.5) + 140, (k) => (1 - k) ** 2 * 1.7, { mode: 'lp', q: 0.8 }); click(o, 0, 1, rr(1600, 2400)); grains(o, 0.015, 0.14, 7, (t, k) => air(o, t, 0.022, () => rr(400, 1400), (q) => (1 - q) * 0.45 * k, { q: 2 })); sat(o, 1.6); }],
  // bola sihir pecah di badan musuh
  orbHit: [4, 0.6, (o) => { thud(o, 0, 240, 95, 0.03, 0.05, 0.8, 1.6); air(o, 0, 0.2, (k) => 5200 * exp(-k * 2.6) + 500, (k) => (1 - k) ** 2 * 1.2, { q: 1.4 }); glass(o, 0.004, rr(900, 1150), 0.24, 0.16); glass(o, 0.03, rr(1500, 1900), 0.13, 0.12); grains(o, 0.02, 0.26, 12, (t, k) => click(o, t, 0.5 * k, rr(3000, 7000))); sat(o, 1.2); }],
  slam: [2, 1.3, (o) => { boomLow(o, 0, 1.4, 0.3); click(o, 0, 1.4, 2500); stones(o, 0.03, 0.75, 46, 0.9); sat(o, 1.5); }],
  boom: [2, 2.1, (o) => { boomLow(o, 0, 1.6, 0.5); air(o, 0, 0.5, (k) => 5200 * exp(-k * 4) + 200, (k) => (1 - k) ** 2 * 1.3, { q: 0.5 }); stones(o, 0.05, 1.2, 60, 0.8); shards(o, 0.02, 0.6, 26, 0.06); sat(o, 1.9); }],
  whirl: [1, 1.6, (o) => { for (let i = 0; i < 6; i++) { whoosh(o, i * 0.235 - 0.02 * i, 0.3, 260 + i * 25, 1500 + i * 130, 0.9 + i * 0.05, 1.2); ring(o, 0.07 + i * 0.215, 1700 + i * 60, metal(1.1), 0.014); } }],
  dash: [2, 0.8, (o) => { air(o, 0, 0.42, (k) => 4200 * exp(-k * 3.4) + 260, (k) => Math.min(1, k * 14) * (1 - k) ** 1.6 * 1.3, { q: 1 }); ring(o, 0, rr(2300, 2700), metal(2.6, 0.01), 0.05); thud(o, 0, 160, 52, 0.06, 0.12, 0.6); }],
  ice: [1, 1.2, (o) => { for (let i = 0; i < 16; i++) glass(o, i * 0.028 + rr(0, 0.02), 900 * 2 ** ([0, 3, 7, 10, 12, 15, 19, 22][i % 8] / 12) * (i > 7 ? 2 : 1), 0.1, rr(0.1, 0.3)); air(o, 0, 0.9, (k) => 2600 + 4200 * k, (k) => bell(k) * 0.4, { q: 2.2 }); }],
  icehit: [4, 0.6, (o) => { click(o, 0, 1.6, 7500); shards(o, 0, 0.32, 26, 0.17); air(o, 0, 0.09, (k) => 3800 - 2600 * k, (k) => (1 - k) ** 2 * 1.1, { q: 0.8 }); thud(o, 0, 190, 80, 0.02, 0.04, 0.5); }],
  bow: [3, 0.55, (o) => { pluck(o, 0, rr(120, 145), 0.22, 0.75, 0.9); click(o, 0, 0.9, 1800); air(o, 0.01, 0.3, (k) => 3600 - 2300 * k, (k) => Math.min(1, k * 9) * (1 - k) ** 1.7 * 0.9, { q: 1.8 }); thud(o, 0, 220, 90, 0.02, 0.05, 0.5); }],
  zap: [3, 0.7, (o) => { let p = 0, m = 0; const f = rr(280, 340); for (let i = 0; i < o.length; i++) { const t = i / SR, F = f * (0.75 + 1.9 * exp(-t * 16)); p += (TAU * F) / SR; m += (TAU * F * 2.76) / SR; o[i] += Math.sin(p + Math.sin(m) * 3.4 * exp(-t * 11)) * exp(-t * 9) * Math.min(1, t * 500) * 0.8; } air(o, 0, 0.35, (k) => 1200 + 5200 * k, (k) => (1 - k) ** 2 * 0.6, { q: 2 }); grains(o, 0.02, 0.3, 14, (t, k) => click(o, t, 0.6 * k, rr(3000, 8000))); }],
  warp: [1, 0.95, (o) => { air(o, 0, 0.42, (k) => 300 + 5200 * k * k, (k) => k * k * (k > 0.93 ? (1 - k) * 14 : 1) * 1.2, { q: 2.4 }); boomLow(o, 0.4, 0.9, 0.12); for (const [i, n] of [0, 7, 12, 19].entries()) glass(o, 0.4 + i * 0.03, 660 * 2 ** (n / 12), 0.12, 0.2); }],
  roll: [3, 0.5, (o) => { air(o, 0, 0.38, (k) => 500 + 900 * bell(k), (k) => bell(k) * (0.5 + 0.5 * Math.sin(k * 40)) * 0.9, { q: 0.7 }); thud(o, 0.06, 130, 60, 0.03, 0.06, 0.8); thud(o, 0.24, 110, 55, 0.03, 0.05, 0.55); grains(o, 0.03, 0.34, 9, (t) => ring(o, t, rr(1500, 3200), metal(0.25), 0.02), 1); }],
  kill: [2, 1.8, (o) => { boomLow(o, 0, 1.3, 0.3); ring(o, 0, 610, metal(4), 0.17); whoosh(o, 0, 0.3, 500, 3000, 0.8); taiko(o, 0.02, 58, 0.3, 1.2, 3); for (const f of [73.4, 110, 146.8, 174.6]) brassTone(o, 0.03, 1.1, f, 0.2, { open: 9, att: 0.03 }); sat(o, 1.3); }],
  dead: [1, 2.8, (o) => { boomLow(o, 0, 1.3, 0.35); for (const [f, g] of [[73.4, 0.6], [103.8, 0.45], [146.8, 0.4], [174.6, 0.3]]) voice(o, 0.05, 2.5, f, g, 'oh', 5, (k) => Math.min(1, k * 7) * (1 - k) ** 1.4); thud(o, 0.62, 80, 42, 0.03, 0.12, 0.9); thud(o, 0.8, 74, 40, 0.03, 0.1, 0.6); thud(o, 1.6, 80, 42, 0.03, 0.12, 0.55); }],
  orb: [1, 1.4, (o) => { [0, 4, 7, 12, 16, 19].forEach((n, i) => glass(o, i * 0.055, 587 * 2 ** (n / 12), 0.3, 0.32)); air(o, 0, 0.7, (k) => 3000 + 5000 * k, (k) => bell(k) * 0.3, { q: 1.5 }); }],
  revive: [1, 2.4, (o) => { for (const f of [146.8, 220, 293.7, 370]) voice(o, 0, 2.2, f, 0.34, 'ah', 5, (k) => bell(k * 0.75 + 0.05)); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => glass(o, 0.35 + i * 0.09, 587 * 2 ** (n / 12), 0.22, 0.4)); air(o, 0, 0.7, (k) => 300 + 3500 * k * k, (k) => k * k * 0.8 * (k > 0.95 ? (1 - k) * 20 : 1), { q: 1.6 }); }],
  roar: [2, 2.3, (o) => { growl(o, 0, 1.95, rr(74, 88), 1.2); growl(o, 0.03, 1.8, rr(108, 122), 0.55); air(o, 0, 1.9, (k) => 500 + 900 * bell(k), (k) => bell(k) * 0.35, { q: 0.8 }); thud(o, 0, 70, 36, 0.2, 0.7, 0.6); sat(o, 1.5); }],
  step: [3, 0.6, (o) => { boomLow(o, 0, 1.2, 0.1); stones(o, 0.01, 0.22, 16, 0.7); }],
  foot: [6, 0.16, (o) => { air(o, 0, rr(0.05, 0.08), (k) => rr(900, 1100) - 500 * k, (k) => (1 - k) ** 2, { q: 1 }); thud(o, 0, rr(120, 150), 70, 0.015, 0.025, 0.8); grains(o, 0.01, 0.07, 4, (t, k) => air(o, t, 0.01, () => rr(2000, 4500), (q) => (1 - q) * 0.3 * k, { q: 2 })); }],
  gate: [1, 2.8, (o) => { grains(o, 0, 0.85, 26, (t) => ring(o, t, rr(900, 1900), metal(0.35), 0.05), 1); air(o, 0, 0.95, (k) => 150 + 120 * k, (k) => (0.5 + 0.5 * Math.sin(k * 90)) * k * 1.4, { q: 1.2 }); boomLow(o, 0.92, 1.7, 0.45); ring(o, 0.92, 168, metal(6), 0.34); ring(o, 0.93, 251, metal(4.5), 0.2); stones(o, 0.95, 0.9, 40, 0.6); sat(o, 1.5); }],
  count: [1, 1, (o) => { taiko(o, 0, 72, 0.22, 1.2, 3); ring(o, 0, 880, metal(0.7), 0.05); }],
  gong: [1, 5.5, (o) => { taiko(o, 0, 55, 0.4, 1.1, 3); gongRing(o, 0, 78, 0.2, 1.7); }],
  horn: [1, 3, (o) => { for (const [t, d, f] of [[0, 0.75, 110], [0.62, 2.1, 146.8]]) for (const [r, g] of [[1, 0.6], [1.005, 0.5], [0.5, 0.5], [1.5, 0.22]]) brassTone(o, t, d, f * r, g, { open: 6, att: 0.13 }); taiko(o, 0.62, 58, 0.35, 0.8, 3); }],
  win: [1, 5.4, (o) => { const B = 0.42; [[0, 1, [50, 57, 62, 66]], [1, 1, [50, 57, 62, 69]], [2, 1, [55, 59, 62, 71]], [3, 1.4, [57, 61, 64, 73]], [4.4, 6.5, [50, 57, 62, 66, 74]]].forEach(([b, d, ch]) => { ch.forEach((m) => brassTone(o, b * B, d * B * 1.15, 440 * 2 ** ((m - 69) / 12), 0.26, { open: 8, att: 0.035 })); taiko(o, b * B, 62, 0.3, 0.7, 3); }); for (const m of [62, 66, 69, 74]) voice(o, 4.4 * B, 3, 440 * 2 ** ((m - 69) / 12), 0.2, 'ah', 6, (k) => Math.min(1, k * 8) * (1 - k)); gongRing(o, 4.4 * B, 92, 0.09, 1.1); }],
  lose: [1, 4.6, (o) => { [[0, 1.5, [50, 57, 62, 65]], [1.35, 1.5, [46, 53, 58, 62]], [2.7, 1.9, [45, 52, 57, 60]]].forEach(([t, d, ch]) => { ch.forEach((m) => voice(o, t, d, 440 * 2 ** ((m - 69) / 12), 0.3, 'oh', 5, (k) => Math.min(1, k * 6) * (1 - k) ** 0.8)); taiko(o, t, 52, 0.4, 0.9, 3); }); }],
  cheer: [2, 3.2, (o) => { for (let v = 0; v < 26; v++) { const f = rr(500, 1500), t = rr(0, 0.5), d = rr(1.3, 2.6), w = rr(3, 9); air(o, t, d, (k) => f * (1 + 0.25 * bell(k) + 0.05 * Math.sin(k * w * 6)), (k) => bell(k ** 0.6) * rr(0.25, 0.3), { q: rr(4, 9) }); } air(o, 0, 3, () => 900, (k) => bell(k ** 0.55) * 0.35, { q: 0.6 }); }],
  tick: [2, 0.12, (o) => { ring(o, 0, rr(1500, 1700), [[1, 1, 0.014], [2.7, 0.5, 0.008]], 0.5); click(o, 0, 0.5, 3500); }],
  press: [2, 0.4, (o) => { thud(o, 0, 210, 95, 0.02, 0.05, 0.8); ring(o, 0, rr(760, 820), metal(0.6), 0.1); click(o, 0, 0.7, 4200); }],
  buy: [1, 1.1, (o) => { grains(o, 0, 0.45, 13, (t, k) => ring(o, t, rr(2600, 4400), [[1, 1, 0.06], [1.53, 0.7, 0.05], [2.41, 0.4, 0.03]], 0.22 * (0.4 + k)), 1.2); [0, 7, 12].forEach((n, i) => glass(o, 0.2 + i * 0.07, 784 * 2 ** (n / 12), 0.16, 0.24)); }],
  equip: [2, 0.6, (o) => { ring(o, 0.02, rr(620, 760), metal(1.1), 0.18); ring(o, 0.1, rr(1100, 1300), metal(0.7), 0.1); air(o, 0, 0.22, (k) => 900 + 700 * k, (k) => bell(k) * 0.7, { q: 0.8 }); thud(o, 0.02, 160, 75, 0.02, 0.05, 0.7); }],
};

// ---------- alat musik: [nada dasar (MIDI), lama, pembuat, bisa diulang] ----------

// ---------- suasana tempat, semuanya berulang ----------
const gust = (o, d, lo, hi, g, q = 1.6) => { const a = rr(0, 9), b = rr(0, 9); return air(o, 0, d, (k) => lo + (hi - lo) * (0.5 + 0.28 * Math.sin(k * TAU * 2 + a) + 0.22 * Math.sin(k * TAU * 5 + b)), (k) => g * (0.45 + 0.35 * Math.sin(k * TAU * 2 + a) + 0.2 * Math.sin(k * TAU * 3 + b)), { q }); };
export const LOOPS = {
  torch: [9, (o, d) => { gust(o, d, 180, 520, 0.6, 0.8); gust(o, d, 240, 640, 0.3, 3); for (let i = 0; i < 90; i++) { const t = rnd() * (d - 0.1), g = rnd() ** 3; click(o, t, 0.25 + g * 1.4, rr(1500, 6500)); if (g > 0.4) air(o, t, 0.03, () => rr(900, 2200), (k) => (1 - k) ** 2 * g * 0.6, { q: 2 }); } sat(o, 3.4); }],
  desert: [10, (o, d) => { gust(o, d, 260, 900, 0.7, 1.4); gust(o, d, 900, 2200, 0.16, 4); }],
  pit: [10, (o, d) => { air(o, 0, d, () => 85, (k) => 0.9 + 0.2 * Math.sin(k * TAU * 3), { mode: 'lp', q: 0.9 }); for (let v = 0; v < 18; v++) { const f = rr(320, 900), a = rnd() * 9, w = Math.round(rr(4, 16)); air(o, 0, d, (k) => f * (1 + 0.09 * Math.sin(k * TAU * w + a)), (k) => 0.12 * (0.5 + 0.5 * Math.sin(k * TAU * w * 2 + a * 3)), { q: 7 }); } }],
  ice: [10, (o, d) => { gust(o, d, 420, 1500, 0.6, 2.6); gust(o, d, 1400, 3200, 0.14, 7); for (let i = 0; i < 8; i++) glass(o, rnd() * (d - 0.6), rr(1400, 3800), 0.05, 0.25); }],
};
/** Gema ruang batu: pantulan awal lalu ekor yang makin gelap. ch = kiri/kanan. */
export function room(sec, ch) { seed = 77 + ch * 991; const o = buf(sec); let lp = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, k = 0.12 + 0.6 * exp(-t * 2.6); lp += (nz() - lp) * k; o[i] = lp * exp((-t * 6.2) / sec) * Math.min(1, t * 60); } for (let i = 0; i < 14; i++) { const t = 0.009 + rnd() * 0.075; o[Math.floor(t * SR)] += nz() * 1.4 * (1 - t * 9); } return o; }

/** Daftar semua yang harus dibuat, yang paling cepat dibutuhkan di depan. */
export const JOBS = [...['tick', 'press'].map((n) => ['sfx', n]), ['loop', 'torch'], ...Object.keys(SFX).filter((n) => n !== 'tick' && n !== 'press').map((n) => ['sfx', n]), ...Object.keys(LOOPS).filter((n) => n !== 'torch').map((n) => ['loop', n]), ['room', 'room']];
/** Buat satu kelompok bunyi: larik [{data, loop}]. Hasilnya selalu sama untuk nama yang sama. */
export function make(kind, name) {
  seed = [...name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 2147483000, 7) + 1; for (let i = 0; i < 9; i++) rnd();
  if (kind === 'room') return [0, 1].map((c) => ({ data: room(2.4, c) }));
  if (kind === 'sfx') { const [n, d, f] = SFX[name]; return Array.from({ length: n }, () => { const o = buf(d); f(o); return { data: fade(peak(o)) }; }); }
  const [d, f] = LOOPS[name]; return [0, 1].map(() => ({ data: peak(loop(d, (o) => (f(o, d + 0.7), o)), 0.6), loop: true }));
}
