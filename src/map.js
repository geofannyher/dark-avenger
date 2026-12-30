// Bentuk arena gurun dua lantai. Dipakai client dan server, jadi tanpa three.js.
import { at, box, cyl, makeMap, ring } from './solid.js';
export const R = 26, ROAD_W = 3, PLAT = 38, PLAT_W = 5.2, END = 46, GATE = R + 0.7;
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // utara, timur, selatan, barat
export const H2 = 3; // tinggi lantai dua
export const DRUM = 6.2, POOL = { d: 17, w: 2.6, l: 2.1 }, PORCH = { d: 16.5, h: 3.4 }, BRIDGE_W = 1.3, STAIR = { from: 6.05, to: 11.2, w: 1.7 }, RAMP = { from: 3.3, to: 8.6, w: 1.3, d: 17.3 };
/** Sudut empat pelataran lantai dua, di antara jalan. */
export const DIAG = [0, 1, 2, 3].map((i) => Math.PI / 4 + (i * Math.PI) / 2);
export const PILLARS = DIAG.map((t) => ({ ...at(t - 0.42, 17.6), r: 0.8 }));
export const COLUMNS = Array.from({ length: 8 }, (_, i) => ({ ...at(Math.PI / 8 + (i * Math.PI) / 4, 5.3), r: 0.42 }));
export const PADS = [...DIRS.map(([x, z]) => ({ x: x * 21.5, z: z * 21.5, y: 0 })), ...DIAG.map((t) => ({ ...at(t, PORCH.d), y: H2 }))];

export const BOXES = {
  stairs: [0, 1, 2, 3].map((i) => box((i * Math.PI) / 2, (STAIR.from + STAIR.to) / 2, 0, (i * Math.PI) / 2, STAIR.w, (STAIR.to - STAIR.from) / 2, 0, H2, 0)),
  porch: DIAG.map((t) => box(t, PORCH.d, 0, t, PORCH.h, PORCH.h, 0, H2)),
  bridge: DIAG.map((t) => box(t, 9.6, 0, t, BRIDGE_W, 3.65, H2 - 0.42, H2)),
  ramp: DIAG.map((t) => box(t, RAMP.d, (RAMP.from + RAMP.to) / 2, t + Math.PI / 2, RAMP.w, (RAMP.to - RAMP.from) / 2, 0, H2, 0)),
  rail: DIAG.flatMap((t) => [box(t, PORCH.d + PORCH.h - 0.12, 0, t, PORCH.h, 0.12, H2, H2 + 0.95), box(t, PORCH.d, -PORCH.h + 0.12, t + Math.PI / 2, PORCH.h, 0.12, H2, H2 + 0.95)]),
};
export const POSTS = DIAG.flatMap((t) => [-2.5, 2.5].map((s) => ({ ...at(t, PORCH.d + PORCH.h + 0.55, s), r: 0.4 }))); // tiang atap kecil di belakang pelataran
const SOLID = [...POSTS.map((p) => cyl(p, p.r, 0, 6.4)), cyl({ x: 0, z: 0 }, DRUM, 0, H2), cyl({ x: 0, z: 0 }, 0.95, H2, H2 + 1.1), ...COLUMNS.map((p) => cyl(p, p.r, H2, H2 + 4.6)), ...PILLARS.map((p) => cyl(p, p.r, 0, 5)), ...Object.values(BOXES).flat()];

/** Batas arena: lingkaran, ditambah empat jalan selama gerbangnya terbuka. */
function bound(p, r, gates) {
  let k = 0, best = -1e9; DIRS.forEach(([dx, dz], i) => { const v = p.x * dx + p.z * dz; if (v > best) { best = v; k = i; } });
  const d = Math.hypot(p.x, p.z), [dx, dz] = DIRS[k]; let side = p.x * dz - p.z * dx, along = best; if (d <= R - r) return false;
  if (gates[k] && (Math.abs(side) < ROAD_W - r + 0.45 || along > R)) {
    const lim = (w) => { side = Math.max(-w, Math.min(w, side)); };
    if (along > PLAT) { if (Math.abs(side) > ROAD_W - r) along = Math.max(along, PLAT + r); lim(PLAT_W - r); along = Math.min(along, END - r); } else lim(ROAD_W - r);
    p.x = dx * along + dz * side; p.z = dz * along - dx * side;
  } else { p.x *= (R - r) / d; p.z *= (R - r) / d; }
  return true;
}
const NODES = [...ring(24, 22.6, 0), ...ring(4, 12.6, 0), ...ring(4, 17, 0), ...ring(8, 8.4, 0, Math.PI / 8), ...ring(8, 3.3, H2), ...ring(4, 5.6, H2), ...ring(4, 9.6, H2, Math.PI / 4), ...ring(4, 12.2, 0, Math.PI / 4), ...ring(4, PORCH.d, H2, Math.PI / 4),
  ...DIAG.flatMap((t) => [{ ...at(t, RAMP.d, RAMP.to + 0.9), y: 0 }, { ...at(t, RAMP.d, 2.4), y: H2 }, { ...at(t, 12.6, 5), y: 0 }, { ...at(t, 12.6, -5), y: 0 }, { ...at(t, 18, -4.6), y: 0 }])];
export const MAP = makeMap({ solid: SOLID, bound, nodes: NODES, pads: PADS, r: R });
