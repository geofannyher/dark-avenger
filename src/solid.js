// Mesin tabrakan dan peta jalan bot, dipakai semua arena bertingkat. Client dan server memakainya, jadi tanpa three.js.
export const STEP = 0.6, TALL = 1.7; // undakan yang masih bisa dilangkahi, dan tinggi badan untuk menabrak
/** Titik di sudut t sejauh d dari tengah, digeser s ke samping. */
export const at = (t, d, s = 0) => ({ x: Math.sin(t) * d + Math.cos(t) * s, z: Math.cos(t) * d - Math.sin(t) * s });
/** Kotak padat: pusat, putaran, setengah lebar hw, setengah panjang hd, alas lo, tinggi atas a di ujung -z sampai b di ujung +z. */
export const boxAt = (p, ry, hw, hd, lo, a, b = a) => ({ x: p.x, z: p.z, sin: Math.sin(ry), cos: Math.cos(ry), ry, hw, hd, lo, a, b });
export const box = (t, d, s, ry, hw, hd, lo, a, b = a) => boxAt(at(t, d, s), ry, hw, hd, lo, a, b);
export const cyl = (p, r, lo, a) => ({ x: p.x, z: p.z, r, lo, a, b: a });
export const ring = (n, r, y, o = 0) => Array.from({ length: n }, (_, i) => ({ ...at(o + (i / n) * Math.PI * 2, r), y }));
const topAt = (o, w) => o.a + ((o.b - o.a) * (w + o.hd)) / (2 * o.hd), SHUT = [false, false, false, false];

/**
 * Susun peta dari benda padat. bound(p, r, gates) menahan p di dalam batas arena; hasil true berarti benda tidak perlu diperiksa lagi.
 * nodes = titik jalan bot, link = jarak terjauh dua titik yang boleh disambung langsung, r = jarak tepi arena dari tengah.
 */
export function makeMap({ solid, bound, nodes, pads, r, link = 13 }) {
  /** Lantai tertinggi yang bisa dipijak di (x, z) oleh kaki setinggi y. */
  function floor(x, z, y) {
    let h = 0;
    for (const o of solid) {
      const dx = x - o.x, dz = z - o.z; let t;
      if (o.r) { if (dx * dx + dz * dz > o.r * o.r) continue; t = o.a; } else { const u = dx * o.cos - dz * o.sin, w = dx * o.sin + dz * o.cos; if (Math.abs(u) > o.hw || Math.abs(w) > o.hd) continue; t = topAt(o, w); }
      if (t > h && t <= y + STEP) h = t;
    }
    return h;
  }
  /** Titik di dalam benda padat. */
  function blocked(x, y, z) {
    for (const o of solid) {
      if (y < o.lo) continue; const dx = x - o.x, dz = z - o.z;
      if (o.r) { if (y < o.a && dx * dx + dz * dz < o.r * o.r) return true; continue; }
      const u = dx * o.cos - dz * o.sin, w = dx * o.sin + dz * o.cos; if (Math.abs(u) < o.hw && Math.abs(w) < o.hd && y < topAt(o, w)) return true;
    }
    return false;
  }
  /** Garis lurus antara dua titik tidak terhalang. */
  function clear(ax, ay, az, bx, by, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5); for (let i = 1; i < n; i++) { const k = i / n; if (blocked(ax + (bx - ax) * k, ay + (by - ay) * k, az + (bz - az) * k)) return false; } return true;
  }
  /** Keep a circle of radius r inside the playable area and out of solids. Mutates p. */
  function collide(p, r, gates) {
    const y = p.y ?? 0; if (bound(p, r, gates)) return;
    for (const o of solid) {
      if (o.lo >= y + TALL) continue; const ox = p.x - o.x, oz = p.z - o.z;
      if (o.r) { const m = o.r + r, q = Math.hypot(ox, oz) || 1e-4; if (q < m && o.a > y + STEP) { p.x = o.x + (ox / q) * m; p.z = o.z + (oz / q) * m; } continue; }
      let u = ox * o.cos - oz * o.sin, w = ox * o.sin + oz * o.cos; if (Math.abs(u) >= o.hw + r || Math.abs(w) >= o.hd + r) continue;
      const cu = Math.max(-o.hw, Math.min(o.hw, u)), cw = Math.max(-o.hd, Math.min(o.hd, w)); if (topAt(o, cw) <= y + STEP) continue;
      const eu = u - cu, ew = w - cw, q = Math.hypot(eu, ew);
      if (q > 1e-4) { if (q >= r) continue; u = cu + (eu / q) * r; w = cw + (ew / q) * r; } else if (o.hw - Math.abs(u) < o.hd - Math.abs(w)) u = Math.sign(u || 1) * (o.hw + r); else w = Math.sign(w || 1) * (o.hd + r);
      p.x = o.x + u * o.cos + w * o.sin; p.z = o.z - u * o.sin + w * o.cos;
    }
  }
  const probe = { x: 0, y: 0, z: 0 };
  /** Jalan lurus dari a ke b, termasuk turun dari tepi. Hasilnya biaya, atau Infinity kalau terhalang. */
  function walk(ax, ay, az, bx, by, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.35) || 1; let cost = d; probe.y = ay;
    for (let i = 1; i <= n; i++) { const x = (probe.x = ax + ((bx - ax) * i) / n), z = (probe.z = az + ((bz - az) * i) / n); collide(probe, 0.5, SHUT); if (Math.abs(probe.x - x) + Math.abs(probe.z - z) > 0.03) return Infinity; const h = floor(x, z, probe.y); if (probe.y - h > STEP) cost += 2; probe.y = h; }
    return Math.abs(probe.y - by) < 0.8 ? cost : Infinity;
  }
  // titik yang ternyata di dalam benda atau menempel dinding tidak dipakai
  nodes = nodes.filter((n) => { const p = { x: n.x, y: n.y, z: n.z }; collide(p, 0.5, SHUT); return Math.abs(p.x - n.x) + Math.abs(p.z - n.z) < 0.03 && Math.abs(floor(n.x, n.z, n.y) - n.y) < 0.05; });
  const N = nodes.length, D = new Float32Array(N * N).fill(Infinity);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = nodes[i], b = nodes[j]; D[i * N + j] = i === j ? 0 : Math.hypot(a.x - b.x, a.z - b.z) < link ? walk(a.x, a.y, a.z, b.x, b.y, b.z) : Infinity; }
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const v = D[i * N + k] + D[k * N + j]; if (v < D[i * N + j]) D[i * N + j] = v; }
  /** Titik yang harus dituju sekarang supaya sampai ke b, lewat tangga atau turun dari tepi. */
  function way(a, b) {
    if (walk(a.x, a.y, a.z, b.x, b.y, b.z) < Infinity) return b;
    let goal = -1, gd = Infinity; nodes.forEach((n, j) => { const d = Math.hypot(n.x - b.x, n.z - b.z) + Math.abs(n.y - b.y) * 6; if (d < gd) { gd = d; goal = j; } });
    const c = nodes.map((n, i) => [Math.hypot(n.x - a.x, n.z - a.z) + D[i * N + goal], n]).filter(([d, n]) => d < Infinity && Math.hypot(n.x - a.x, n.z - a.z) > 0.6).sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < Math.min(14, c.length); i++) { const n = c[i][1]; if (walk(a.x, a.y, a.z, n.x, n.y, n.z) < Infinity) return n; }
    // terjepit di sudut: mundur dulu ke titik terdekat di lantai yang sama
    const near = c.filter(([, n]) => Math.abs(n.y - a.y) < 1).sort((p, q) => Math.hypot(p[1].x - a.x, p[1].z - a.z) - Math.hypot(q[1].x - a.x, q[1].z - a.z))[0]; return near?.[1] ?? b;
  }
  return { r, pads, solid, nodes, dist: D, collide, floor, blocked, clear, walk, way };
}
