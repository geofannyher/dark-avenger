import * as THREE from 'three';

// Jatuh terlentang setelah kena pukulan berat. Badan melipat di titik kena, terlempar, lalu mendarat berurutan:
// pantat, punggung, kepala, lengan, tungkai. Mantul sedikit, lemas, dan bangun lewat duduk bertumpu satu tangan.
/** Lemas penuh sesaat sesudah benturan, sampai mulai bangun (yang gugur tetap lemas). */
export const limp = (t, dead) => { const s = (a, b) => { const w = Math.max(0, Math.min(1, (t - a) / (b - a))); return w * w * (3 - 2 * w); }; return s(0.38, 0.58) * (dead ? 1 : 1 - s(0.77, 0.93)); };
export const HITS = 0.36, REBOUND = 0.56; // detik saat punggung membentur, dan benturan kedua sesudah mantul
const FOLD = { hp: [0.1, 0.05, 0], sp: [0.55, 0.12, 0], ch: [0.5, 0.18, 0], hd: [0.3, 0.1, 0], aL: [-1.15, 0, 0.4], fL: [-0.35, 0, 0], hL: [0.3, 0, 0], aR: [-1.35, 0, -0.3], fR: [-0.3, 0, 0], hR: [0.3, 0, 0], tL: [-0.55, 0, 0.14], kL: [0.45, 0, 0], tR: [-0.25, 0, -0.18], kR: [0.6, 0, 0] };
const FLY = { hp: [-0.72, 0.1, 0.08], sp: [0.36, 0.05, 0], ch: [0.34, 0.1, 0], hd: [0.45, 0, 0], aL: [-1.55, 0, 0.6], fL: [-0.45, 0, 0], hL: [0.2, 0, 0], aR: [-1.2, 0, -0.8], fR: [-0.75, 0, 0], hR: [0.2, 0, 0], tL: [-0.95, 0, 0.2], kL: [0.6, 0, 0], tR: [-0.5, 0, -0.22], kR: [1.0, 0, 0], lift: 0.32 };
const BUTT = { ...FLY, hp: [-1.24, 0.1, 0.09], sp: [0.32, 0, 0], ch: [0.24, 0.05, 0], hd: [0.42, 0, 0], aL: [-1.25, 0, 0.95], aR: [-0.9, 0, -1.1], tL: [-1.1, 0, 0.24], kL: [0.95, 0, 0], tR: [-0.72, 0, -0.26], kR: [0.75, 0, 0], lift: 0 };
const SLAP = { hp: [-1.58, 0.08, 0.06], sp: [-0.04, 0, 0], ch: [-0.1, 0.05, 0], hd: [-0.18, 0.1, 0], aL: [-0.2, 0, 1.3], fL: [-0.3, 0, 0], hL: [-0.1, 0, 0], aR: [0, 0, -1.45], fR: [-0.4, 0, 0], hR: [-0.1, 0, 0], tL: [-0.95, 0, 0.27], kL: [1.05, 0, 0], tR: [-0.5, 0, -0.26], kR: [0.4, 0, 0], lift: 0 };
const BOUNCE = { ...SLAP, hp: [-1.46, 0.08, 0.1], sp: [0.12, 0, 0.03], ch: [0.1, 0.08, 0], hd: [0.3, 0.25, 0], aL: [-0.42, 0, 1.2], fL: [-0.6, 0, 0], aR: [-0.3, 0, -1.4], fR: [-0.8, 0, 0], tL: [-0.55, 0, 0.32], kL: [0.95, 0, 0], tR: [-0.06, 0, -0.24], kR: [0.12, 0, 0], lift: 0.075 };
const LIMP = { hp: [-1.53, 0.06, 0.12], sp: [0.02, 0.03, 0.07], ch: [0, 0.12, 0.06], hd: [0.04, 0.62, 0.05], aL: [-0.05, 0, 1.1], fL: [-0.6, 0, 0], hL: [0.25, 0, 0], aR: [0, 0, -1.6], fR: [-1.0, 0, 0], hR: [0.3, 0, 0], tL: [-0.62, 0, 0.42], kL: [1.2, 0, 0], tR: [0, 0, -0.22], kR: [0.12, 0, 0], lift: 0 };
const REST = { ...LIMP, hd: [0.02, 0.72, 0.06], tL: [-0.55, 0, 0.55], kL: [1.12, 0, 0], fR: [-1.08, 0, 0] };
const SIT = { hp: [-0.72, -0.4, -0.16], sp: [0.5, -0.1, 0], ch: [0.42, -0.16, 0], hd: [0.05, 0.3, 0], aL: [-0.75, 0, 0.3], fL: [-0.7, 0, 0], hL: [0.2, 0, 0], aR: [0.72, 0, -0.5], fR: [-0.15, 0, 0], hR: [-0.3, 0, 0], tL: [-1.6, 0, 0.26], kL: [2.1, 0, 0], tR: [-1.0, 0, -0.34], kR: [1.7, 0, 0], lift: 0 };
const SQUAT = { hp: [-0.05, -0.36, -0.06], sp: [0.55, -0.08, 0], ch: [0.38, -0.12, 0], hd: [-0.3, 0.25, 0], aL: [-0.85, 0, 0.28], fL: [-0.6, 0, 0], hL: [0.25, 0, 0], aR: [0.15, 0, -0.42], fR: [-0.2, 0, 0], hR: [0.1, 0, 0], tL: [-1.9, 0, 0.24], kL: [2.1, 0, 0], tR: [-1.3, 0, -0.28], kR: [2.3, 0, 0], lift: 0 };
const KNEEL = { hp: [0.42, -0.3, 0], sp: [0.42, -0.05, 0], ch: [0.26, -0.1, 0], hd: [-0.55, 0.2, 0], aL: [-0.7, 0, 0.26], fL: [-0.5, 0, 0], hL: [0.3, 0, 0], aR: [-0.35, 0, -0.3], fR: [-0.25, 0, 0], hR: [0.3, 0, 0], tL: [-1.7, 0, 0.2], kL: [1.75, 0, 0], tR: [-0.55, 0, -0.2], kR: [1.95, 0, 0], lift: 0 };
export const DOWN = [[0, {}], [0.07, FOLD], [0.2, FLY], [0.34, BUTT], [0.41, SLAP], [0.49, BOUNCE], [0.6, LIMP], [0.77, REST], [0.91, SIT], [1.06, SQUAT], [1.15, KNEEL], [1.34, {}]];
export const DEAD = [[0, {}], [0.07, FOLD], [0.2, { ...FLY, lift: 0.4 }], [0.34, BUTT], [0.41, SLAP], [0.49, BOUNCE], [0.62, LIMP], [1.0, REST], [9, REST]];
/** Keterlambatan tiap tulang: ujung badan menyusul pinggul, jadi tangan dan kaki terbanting belakangan. */
export const DRAG = { sp: 0.012, ch: 0.022, hd: 0.04, aL: 0.03, aR: 0.02, fL: 0.055, fR: 0.045, hL: 0.075, hR: 0.065, tL: 0.03, tR: 0.015, kL: 0.05, kR: 0.04 };

const LIMBS = [['tL', 'kL', 'nL', 'hp'], ['tR', 'kR', 'nR', 'hp'], ['aL', 'fL', 'hL', 'ch'], ['aR', 'fR', 'hR', 'ch']], UP = new THREE.Vector3(0, 1, 0);
const THICK = { tank: [0.13, 0.17, 0.1, 0.1, 0.07], other: [0.1, 0.11, 0.09, 0.05, 0.06] }; // pinggul, dada, kepala, tangan, kaki
const at = (z) => new THREE.Vector3(0, -0.065, z), TIP = { assassin: { aL: at(0.55), aR: at(0.55) }, archer: { aL: at(0.65) }, mage: { aR: at(0.85) } }; // ujung senjata di ruang tangan
/** Lantai untuk badan yang jatuh: anggota gerak ditahan di permukaan, lalu mengembalikan tinggi pinggul supaya badan tepat menempel. */
export class Ground {
  constructor(bones, cls) { this.b = bones; this.r = THICK[cls] ?? THICK.other; this.tip = TIP[cls]; this.o = {}; for (const n of ['hp', 'sp', 'ch', 'hd', 'aL', 'fL', 'hL', 'aR', 'fR', 'hR', 'tL', 'kL', 'nL', 'tR', 'kR', 'nR']) this.o[n] = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 }; this.v = new THREE.Vector3(); this.a = new THREE.Vector3(); this.q = new THREE.Quaternion(); }
  /** Letak dan putaran tulang n terhadap pinggul. */
  put(n, par) { const o = this.o[n], P = this.o[par], b = this.b[n]; o.p.copy(b.position).multiplyScalar(P.s).applyQuaternion(P.q).add(P.p); o.q.copy(P.q).multiply(b.quaternion); o.s = P.s * b.scale.x; return o; }
  /** Putar tulang n supaya ujungnya (tulang end, atau titik lokal) tidak menembus lantai. limp = seberapa ikut jatuh sampai menyentuh lantai. */
  raise(n, end, par, floor, r, w, limp) {
    const o = this.o[n], v = this.v.copy(end.isVector3 ? end : this.b[end].position).multiplyScalar(o.s).applyQuaternion(o.q), need = floor + r - (o.p.y + v.y); if (need <= 0) { if (limp < 0.01) return; w *= limp; }
    const h = Math.max(0.03, Math.hypot(v.x, v.z)), t = Math.max(-1.9, Math.min(1.3, Math.atan2(v.y + need, h) - Math.atan2(v.y, h))) * w; this.a.crossVectors(v, UP).normalize(); this.q.setFromAxisAngle(this.a, t); o.q.premultiply(this.q); this.b[n].quaternion.copy(this.q.copy(this.o[par].q).invert().multiply(o.q));
  }
  /** lie = seberapa rebah badannya (0 tegak, 1 terlentang), limp = seberapa lemas. */
  hips(lie, limp) {
    const { o, r, b } = this, h = o.hp; h.p.set(0, 0, 0); h.q.copy(b.hp.quaternion); h.s = 1;
    let low = -r[0]; this.put('sp', 'hp'); const c = this.put('ch', 'sp'), d = this.put('hd', 'ch');
    low = Math.min(low, c.p.y + this.v.set(0, 0.08, 0).applyQuaternion(c.q).y - r[1], d.p.y + this.v.set(0, 0.1, 0).applyQuaternion(d.q).y - r[2]); let all = low;
    for (const [A, B, C, par] of LIMBS) { // tungkai dulu: lengan bersandar ke lantai yang sudah ditentukan badan dan kaki
      const arm = par === 'ch', k = arm ? r[3] : r[4], w = arm ? 1 : lie; if (arm) low = all; this.put(A, par);
      if (w > 0.01) this.raise(A, B, par, low, k, w, arm || b[B].rotation.x < 0.6 ? limp : 0); const e = this.put(B, A);
      if (w > 0.01) this.raise(B, C, A, low, k, w, limp); const t = this.put(C, B);
      if (arm) { const tip = this.tip?.[A]; if (tip) this.raise(C, tip, B, low, 0.03, w, limp); } else all = Math.min(all, e.p.y - k + lie, t.p.y - k - 0.02 + lie);
    }
    return -all;
  }
}
