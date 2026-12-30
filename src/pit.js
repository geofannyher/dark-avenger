// Bentuk arena 3v3: pelataran batu bundar di atas lahar, dua menara batu sebagai tempat berlindung, dan panggung tiap tim di dua ujung.
// Dipakai client dan server, jadi tanpa three.js. Tata letaknya simetris kalau diputar setengah lingkaran, supaya adil.
import { boxAt, cyl, makeMap, ring } from './solid.js';

export const PIT = { r: 22, back: 24.2, grass: 4.3, cobble: 9.6 };
export const STAGE = { d: 19.5, r: 6.2, h: 1.2, steps: 6, run: 2.2 };
/** Tangga tiap panggung: sudut dari arah tengah arena, dan setengah lebarnya. */
export const STAIRS = [[0, 2.6], [1.08, 1.5], [-1.08, 1.5]];
export const TOWERS = [{ x: 11, z: -3.4, ry: 0.32 }, { x: -11, z: 3.4, ry: 0.32 + Math.PI }], TOWER = 2.35;
/** Dua ujung arena: sisi tim 0 di selatan (+z), tim 1 di utara. */
export const ENDS = [1, -1];
const from = (s, t, d) => { const f = (s > 0 ? Math.PI : 0) + t; return { x: Math.sin(f) * d, z: s * STAGE.d + Math.cos(f) * d, f }; };
export const stairs = ENDS.flatMap((s) => STAIRS.map(([t, w]) => { const p = from(s, t, STAGE.r + STAGE.run / 2 - 0.15); return boxAt(p, p.f, w, STAGE.run / 2 + 0.15, 0, STAGE.h, 0); }));
/** Tungku api di bibir panggung, di kiri kanan tangga depan. */
export const FIRES = ENDS.flatMap((s) => [0.58, -0.58].map((t) => ({ ...from(s, t, STAGE.r - 0.55), y: STAGE.h, r: 0.42 })));

const solid = [...ENDS.map((s) => cyl({ x: 0, z: s * STAGE.d }, STAGE.r, 0, STAGE.h)), ...stairs, ...TOWERS.map((p) => boxAt(p, p.ry, TOWER, TOWER, 0, 12)), ...FIRES.map((p) => cyl(p, p.r, 0, STAGE.h + 1.5)), ...ENDS.map((s) => boxAt({ x: 0, z: s * (PIT.back + 1.5) }, 0, 11, 1.5, 0, 16))];

/** Batas: lingkaran pelataran digabung lingkaran panggung. gates[0] = tirai cahaya masih menahan tim di panggungnya. */
function bound(p, r, gates) {
  const s = p.z < 0 ? -1 : 1, d = Math.hypot(p.x, p.z), q = Math.hypot(p.x, p.z - s * STAGE.d) || 1e-4, m = STAGE.r - r, on = () => { p.x *= m / q; p.z = s * STAGE.d + ((p.z - s * STAGE.d) * m) / q; };
  if (gates[0]) { if (q > m) on(); } else if (d > PIT.r - r && q > m) { const k = (PIT.r - r) / d; if (d - (PIT.r - r) < q - m) { p.x *= k; p.z *= k; } else on(); }
  if (Math.abs(p.z) > PIT.back - r) p.z = s * (PIT.back - r); return false;
}
const nodes = [...ring(20, 19.7, 0, 0.157), ...ring(12, 15.4, 0), ...ring(12, 8, 0), ...ring(6, 4, 0), ...TOWERS.flatMap((p) => ring(8, 3.9, 0, p.ry).map((n) => ({ x: n.x + p.x, z: n.z + p.z, y: 0 }))),
  ...ENDS.flatMap((s) => [{ x: 0, z: s * STAGE.d, y: STAGE.h }, ...ring(8, 4.2, STAGE.h).map((n) => ({ x: n.x, z: n.z + s * STAGE.d, y: STAGE.h })), ...STAIRS.flatMap(([t]) => [{ ...from(s, t, STAGE.r - 0.9), y: STAGE.h }, { ...from(s, t, STAGE.r + STAGE.run + 0.8), y: 0 }])])];
export const PIT_MAP = makeMap({ solid, bound, nodes, r: PIT.r, link: 12, pads: [[0, 0], [12, 9.5], [-12, -9.5]].map(([x, z]) => ({ x, z, y: 0 })) });
/** Tempat mulai petarung nomor slot (0 sampai 2) di panggung timnya. */
export const spot = (team, slot) => { const s = ENDS[team]; return { x: (slot - 1) * 2.4 * s, z: s * (STAGE.d - (slot === 1 ? 1.4 : 0.6)), y: STAGE.h, yaw: s > 0 ? Math.PI : 0 }; };
