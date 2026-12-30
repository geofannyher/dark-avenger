import * as THREE from 'three';

// Tingkat detail model. Titik kembar disatukan dulu (tanpa mengubah gambar), lalu dibuat dua versi kasar yang memakai titik yang sama.
// Ketiganya disimpan berurutan di satu index, dan bagian yang digambar dipilih tepat sebelum tiap gambar: dekat = penuh, jauh = kasar.
const CELLS = [0.012, 0.028], NEAR = 0.2, FAR = 0.085; // NEAR dan FAR dalam tinggi layar per meter (setengah layar = 1)

/** Satukan titik yang semua datanya sama persis. */
function weld(g) {
  const A = Object.entries(g.attributes), n = g.attributes.position.count, W = A.map(([, a]) => { const w = a.itemSize * a.array.BYTES_PER_ELEMENT; return w % 4 ? null : [new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.byteLength >> 2), w >> 2]; });
  if (W.includes(null)) return g;
  let size = 1; while (size < n * 2) size *= 2; const slot = new Int32Array(size).fill(-1), src = new Uint32Array(n), id = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (const [a, k] of W) for (let j = i * k, e = j + k; j < e; j++) h = Math.imul(h ^ a[j], 16777619) ^ (h >>> 15); h = (h ^ (h >>> 13)) & (size - 1);
    for (;;) { const q = slot[h]; if (q < 0) { slot[h] = m; src[m] = i; id[i] = m++; break; } const p = src[q]; let same = true; for (const [a, k] of W) for (let j = 0; j < k; j++) if (a[p * k + j] !== a[i * k + j]) { same = false; break; } if (same) { id[i] = q; break; } h = (h + 1) & (size - 1); }
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of A) { const k = a.itemSize, b = new a.array.constructor(m * k); for (let i = 0; i < m; i++) for (let j = 0, p = src[i] * k; j < k; j++) b[i * k + j] = a.array[p + j]; out.setAttribute(name, new THREE.BufferAttribute(b, k, a.normalized)); }
  const X = g.index?.array; out.setIndex(new THREE.BufferAttribute(X ? Uint32Array.from(X, (i) => id[i]) : id, 1)); return out;
}

/** Versi kasar: titik dalam kotak dan arah hadap yang sama diwakili satu titik; segitiga yang jadi garis dibuang. */
function coarse(g, X, cell) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, rep = new Uint32Array(n), box = new Map(), out = [], seen = new Set();
  for (let i = 0; i < n; i++) {
    const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), side = ax > ay && ax > az ? (x > 0 ? 0 : 1) : ay > az ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5;
    const k = ((Math.round(P[i * 3] / cell) + 512) * 1024 + Math.round(P[i * 3 + 1] / cell) + 512) * 1024 * 6 + (Math.round(P[i * 3 + 2] / cell) + 512) * 6 + side, q = box.get(k); if (q === undefined) box.set(k, (rep[i] = i)); else rep[i] = q;
  }
  for (let i = 0; i < X.length; i += 3) { const a = rep[X[i]], b = rep[X[i + 1]], c = rep[X[i + 2]]; if (a === b || b === c || a === c) continue; const lo = Math.min(a, b, c), hi = Math.max(a, b, c), k = (lo * n + (a + b + c - lo - hi)) * n + hi; if (n < 200000 && seen.has(k)) continue; seen.add(k); out.push(a, b, c); }
  return out;
}

export function pack(g) {
  if (g.userData.lod || !g.attributes.skinIndex) return g;
  const q = weld(g); if (!q.index) return g; const X = q.index.array, L = [X, ...CELLS.map((c) => (X.length < 9000 ? [] : coarse(q, X, c)))], all = new Uint32Array(L.reduce((n, a) => n + a.length, 0)), at = []; let o = 0;
  for (const a of L) { if (!a.length) { at.push(at[0]); continue; } all.set(a, o); at.push([o, a.length]); o += a.length; } // bagian kecil (api, cahaya, kristal) selalu utuh
  q.setIndex(new THREE.BufferAttribute(all, 1)); q.userData.lod = at; q.setDrawRange(...at[0]); g.dispose(); return q;
}

const use = (g, i) => { const [s, n] = g.userData.lod[i]; g.drawRange.start = s; g.drawRange.count = n; }, v = new THREE.Vector3();
/** Pasang pemilih detail pada mesh. Bayangan memakai versi kasar pertama, pantulan air versi kedua. */
export function auto(m) {
  if (!m.geometry.userData.lod) return m;
  m.onBeforeRender = (r, s, cam, g) => { if (cam.userData.low) return use(g, 2); const k = cam.projectionMatrix.elements[5] / v.setFromMatrixPosition(m.matrixWorld).distanceTo(cam.position); use(g, k > NEAR ? 0 : k > FAR ? 1 : 2); };
  m.onBeforeShadow = (r, o, cam, sc, g) => use(g, 1); return m;
}
