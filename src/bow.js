import * as THREE from 'three';

// Tali busur dan anak panah yang sedang dipasang. Menempel di tulang tangan kiri; titik tariknya ditentukan animator tiap frame.
// Ruang tangan: y ke arah siku (tali ditarik ke +y), z sepanjang busur.
const GY = -0.065, GX = 0.004, GZ = 0.02, LEN = 0.72, N = 5;
let G; const paint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
function parts() {
  if (G) return G; const s = new THREE.CylinderGeometry(0.0026, 0.0026, 1, 5).translate(0, 0.5, 0), feather = new THREE.PlaneGeometry(0.03, 0.1).translate(0.016, -0.065, 0); // panah memanjang ke -y, pangkalnya di titik tarik
  return (G = { string: paint(s, '#d8cdb4'), shaft: paint(new THREE.CylinderGeometry(0.0055, 0.0055, LEN, 6).translate(0, -LEN / 2, 0), '#9a7852'), tip: paint(new THREE.ConeGeometry(0.014, 0.06, 6).rotateX(Math.PI).translate(0, -LEN - 0.02, 0), '#cfd3da'), fea: [0, 1, 2].map((i) => paint(feather.clone().rotateY(i * 2.09), i ? '#e6dcc4' : '#a3241b')) });
}
/** Warna cahaya panah per set senjata. */
export const GLOW = { 0: '#ffcf8a', 1: '#ff6a3a', 2: '#4affc0', 3: '#ff6a1a', 4: '#ffd76a', 5: '#7ad4ff', 9: '#b8e060', 10: '#8fd4ff', 11: '#b06bff', 12: '#ff8a3a' };
const UP = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
export class Bow {
  constructor(m, h, l, set) {
    const P = parts(), M = m.mats, q = (this.q = new THREE.Group()), mesh = (g, k) => { const o = new THREE.Mesh(g, M[k]); o.frustumCulled = false; return o; };
    this.h = GY + h; this.nock = [1, -1].map((s) => new THREE.Vector3(GX, this.h, GZ + l * s)); this.pull = new THREE.Vector3(GX, this.h, GZ); this.set = set; this.wob = 0; this.t = 0;
    this.str = this.nock.map((n) => { const o = mesh(P.string, 'cloth'); o.position.copy(n); q.add(o); return o; });
    this.arrows = Array.from({ length: N }, () => { const a = new THREE.Group(); a.add(mesh(P.shaft, 'cloth'), mesh(P.tip, 'metal'), ...P.fea.map((g) => mesh(g, 'cloth'))); a.visible = false; q.add(a); return a; });
    m.bones.hL.add(q); m.bones.hL.userData.bow = this;
  }
  /** Titik tarik di ruang tangan kiri untuk tarikan k (0 tali lurus, 1 penuh). */
  at(k, v) { return v.set(GX, this.h + 0.47 * k, GZ); }
  loose() { this.wob = 1; }
  /** k = tarikan, n = jumlah panah terpasang. */
  update(dt, k, n) {
    this.t += dt; this.wob *= Math.exp(-dt * 14); this.at(k, this.pull); if (k < 0.02) this.pull.y += this.wob * 0.035 * Math.sin(this.t * 190);
    for (let i = 0; i < 2; i++) { const o = this.str[i]; d.subVectors(this.pull, this.nock[i]); o.scale.y = d.length(); o.quaternion.setFromUnitVectors(UP, d.normalize()); }
    for (let i = 0; i < N; i++) { const a = this.arrows[i]; a.visible = i < n; if (a.visible) { a.position.copy(this.pull); a.rotation.x = n > 1 ? (i - (n - 1) / 2) * 0.13 : 0; } }
  }
}
