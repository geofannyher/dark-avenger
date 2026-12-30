import * as THREE from 'three';

/** Smooth tube through elliptical rings [y, rx, rz, cx, cz]. */
export function loft(rings, seg = 12, v0 = 6) {
  const pos = [], uv = [], idx = [], n = rings.length;
  rings.forEach(([y, rx, rz, cx = 0, cz = 0]) => {
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; pos.push(cx + Math.sin(a) * rx, y, cz + Math.cos(a) * rz); uv.push((i / seg) * 5, y * v0 * 1.5); }
  });
  const w = seg + 1, up = rings[1][0] > rings[0][0];
  for (let r = 0; r < n - 1; r++) for (let i = 0; i < seg; i++) {
    const a = r * w + i, b = a + 1, c = a + w, d = c + 1;
    up ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d);
  }
  for (const r of [0, n - 1]) {
    const [y, , , cx = 0, cz = 0] = rings[r], k = pos.length / 3, top = (r === 0) !== up;
    pos.push(cx, y, cz); uv.push(0.5, y);
    for (let i = 0; i < seg; i++) top ? idx.push(k, r * w + i, r * w + i + 1) : idx.push(k, r * w + i + 1, r * w + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal, v = new THREE.Vector3();
  for (let r = 0; r < n; r++) {
    const a = r * w, b = a + seg; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

export const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, d = 10) => new THREE.SphereGeometry(r, d + 4, d).scale(sx, sy, sz).translate(x, y, z);
export const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); return g.translate(x, y, z); };
export const plain = (g) => { g.attributes.uv.array.fill(0.5); return g; }; // kulit polos, tanpa tekstur kain
export const cone = (r, h, x, y, z, rx = 0, rz = 0, s = 6) => new THREE.ConeGeometry(r, h, s).rotateX(rx).rotateZ(rz).translate(x, y, z);

export function flap(w, len, y, z, tip, bend = 0.03) {
  const g = new THREE.PlaneGeometry(1, 1, 6, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = 0.5 - p.getY(i);
    const hw = w * (1 + v * 0.35), l = len * v + (v > 0.999 ? 0 : 0) + tip * v * (1 - Math.abs(u));
    p.setXYZ(i, u * hw, y - l, z - Math.abs(u) * Math.abs(u) * bend * Math.sign(z) + Math.sign(z) * v * 0.05);
  }
  g.computeVertexNormals();
  return g;
}

/** Jahitan mengikuti permukaan loft pada sudut a, dari cincin i0 sampai i1. */
export function seam(rings, a, i0, i1, r) {
  const p = rings.slice(i0, i1 + 1).map(([y, rx, rz, cx = 0, cz = 0]) => new THREE.Vector3(cx + Math.sin(a) * rx, y, cz + Math.cos(a) * rz));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 18, r, 5);
}

/** Perhalus cincin loft jadi n cincin lewat kurva. */
export function dense(rings, n) {
  const c = [0, 1, 2, 3, 4].map((k) => new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(r[k] ?? 0, 0, 0))));
  return Array.from({ length: n }, (_, i) => c.map((q) => q.getPoint(i / (n - 1)).x));
}
/** Titik di permukaan depan cincin padat pada (x, y). */
export function front(rings, x, y, o = 0) {
  let i = 0; while (i < rings.length - 2 && rings[i + 1][0] < y) i++;
  const a = rings[i], c = rings[i + 1], t = (y - a[0]) / (c[0] - a[0]), m = (k) => a[k] + (c[k] - a[k]) * t;
  return new THREE.Vector3(x, y, m(4) + m(2) * Math.sqrt(Math.max(0, 1 - (x / m(1)) ** 2)) + o);
}

const turn = (g, x, y, z, rx, ry, rz) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))).translate(x, y, z);
/** Bentuk datar yang ditebalkan, di bidang xy dan berpusat di z = 0. */
export function slab(draw, d = 0.012, bv = 0.006, seg = 8) {
  const q = new THREE.Shape(); draw(q);
  return new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: 1, curveSegments: seg }).translate(0, 0, -d / 2);
}
/** Daun atau bulu runcing, tumbuh ke atas dari (x, y, z). */
export const leaf = (l, w, x, y, z, rx = 0, ry = 0, rz = 0) => turn(slab((q) => { q.moveTo(-w * 0.3, 0); q.quadraticCurveTo(-w, l * 0.4, 0, l); q.quadraticCurveTo(w, l * 0.4, w * 0.3, 0); }, 0.006, 0.005, 6), x, y, z, rx, ry, rz);
/** Tanduk meruncing mengikuti titik-titik. */
export function horn(pts, r, seg = 14, rs = 7) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, seg, r, rs), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), k = Math.pow(1 - i / seg, 0.75); for (let j = 0; j <= rs; j++) { const n = i * (rs + 1) + j; v.fromBufferAttribute(p, n).sub(o).multiplyScalar(k).add(o); p.setXYZ(n, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
/** Kristal bersegi, tumbuh ke atas dari (x, y, z). */
export function shard(r, h, x, y, z, rx = 0, rz = 0) {
  const g = new THREE.LatheGeometry([[0, -h * 0.2], [r, h * 0.08], [r * 0.8, h * 0.55], [0, h * 0.85]].map((p) => new THREE.Vector2(...p)), 5).toNonIndexed(); g.computeVertexNormals(); return turn(g, x, y, z, rx, 0, rz);
}
/** Jubah dari bahu. hem: kedalaman ujung compang-camping, n: jumlah lancip. */
export function cape(w0, w1, len, y, z, hem = 0, n = 5) {
  const g = new THREE.PlaneGeometry(1, 1, n * 4, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = 0.5 - p.getY(i), tri = 1 - Math.abs((((u + 1) / 2) * n % 1) * 2 - 1);
    p.setXYZ(i, u * (w0 + (w1 - w0) * v), y - v * len - hem * v * v * tri, z - v * 0.09 + u * u * 0.075 * (1 - v * 0.4) + Math.sin(u * 8) * 0.014 * v);
  }
  g.computeVertexNormals(); return g;
}

/** Tabung kain dengan lipatan: gelombang miring yang paling dalam di tengah ruas, hilang di kedua ujung. */
export function folds(rings, n, k, amp, turns, seed, seg = 28) {
  const c = dense(rings, n), g = loft(c, seg), p = g.attributes.position, N = g.attributes.normal, w = seg + 1, y0 = c[0][0], y1 = c[n - 1][0];
  for (let i = 0; i < n * w; i++) { const q = c[(i / w) | 0], a = ((i % w) / seg) * Math.PI * 2, u = (q[0] - y0) / (y1 - y0), e = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.6, f = u * k + Math.sin(a + seed) * turns, v = 1 + e * amp * (1 - 2 * Math.abs(Math.sin(f * 0.5 + 0.35 * Math.sin(a * 3 + seed))) + 0.5 * Math.sin(u * k * 1.7 + a * 2 + seed * 3)); p.setX(i, q[3] + (p.getX(i) - q[3]) * v); p.setZ(i, q[4] + (p.getZ(i) - q[4]) * v); }
  g.computeVertexNormals(); const t = new THREE.Vector3(); for (let r = 0; r < n; r++) { const a = r * w, b = a + seg; t.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, t.x, t.y, t.z); N.setXYZ(b, t.x, t.y, t.z); } return g;
}
