// Aturan Boss Raid: arena es, boss, serangannya, dan otak boss serta teman bot. Dipakai client dan server, jadi tanpa three.js.
import { CLASSES } from './classes.js';
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
/** Tembakan terkunci membelok ke sasaran q yang bergerak secepat e. Beloknya terbatas, jadi menghindar tetap berguna. */
export const home = (yaw, x, z, v, q, e, dt) => { const t = Math.hypot(q.x - x, q.z - z) / v, m = 3.2 * dt; return yaw + Math.max(-m, Math.min(m, angDiff(Math.atan2(q.x + e.vx * t - x, q.z + e.vz * t - z), yaw))); };

export const RAID_TIME = 5 * 60, TEAM = 4, SIDE = 14;
export const BOSS = { name: 'Frost Titan', r: 1.5, scale: 2.5, c: { hp: 300000, mp: 1, atk: 1150, armor: 0, aspd: 1, speed: 3.3, crit: 0, cdmg: 1, dodge: 0, def: 1 } };
const HP = [0.75, 0.96, 1.38], ATK = [0.7, 0.92, 1.05], CD = [9, 17, 13];
/** Skill boss dan peringatan singkat untuk pemain. */
export const CASTS = {
  spikes: { name: 'Glacier Spikes', tip: 'Step out of the line' }, sphere: { name: 'Frozen Sphere', tip: 'Get away from the boss' }, storm: { name: 'Icicle Storm', tip: 'Keep moving' }, roar: { name: 'Enraged', tip: 'Faster and stronger skills' },
};
export const BOSS_ACT = {
  b1: { dur: 1.45, free: 1.45, hits: [[0.72, 4, 1.25, 1, 'down']] }, b2: { dur: 1.45, free: 1.45, hits: [[0.72, 4, 1.25, 1, 'down']] },
  spikes: { dur: 1.9, free: 1.9, hits: [] }, sphere: { dur: 3.1, free: 3.1, hits: [] }, storm: { dur: 3.2, free: 3.2, hits: [] }, roar: { dur: 1.8, free: 1.8, hits: [] },
};
const BLAST = 2.3, rand = (a, b) => a + (b - a) * Math.random();

export const RAID_MAP = {
  floor: () => 0, blocked: () => false, pads: [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => ({ x: x * 9, z: z * 9, y: 0 })),
  collide(p, r) { const m = SIDE - r; p.x = Math.max(-m, Math.min(m, p.x)); p.z = Math.max(-m, Math.min(m, p.z)); },
};
export const bossRow = (diff) => ({ name: BOSS.name, gear: [3, 3, 3, 3, 3], boss: true, r: BOSS.r, c: { ...BOSS.c, hp: BOSS.c.hp * HP[diff], atk: BOSS.c.atk * ATK[diff] } });

/** Titik p di dalam zona bahaya z, dilebarkan sejauh pad. */
export function inside(z, p, pad = 0) {
  const dx = p.x - z.x, dz = p.z - z.z; if (z.kind !== 'line') return Math.hypot(dx, dz) < z.r + pad;
  const s = Math.sin(z.yaw), c = Math.cos(z.yaw), along = dx * s + dz * c; return along > -pad && along < z.len + pad && Math.abs(dx * c - dz * s) < z.r + pad;
}

function cast(g, f, name) {
  const zone = (o) => g.addZone({ yaw: 0, len: 0, slow: 0, by: f, ...o }); f.wave = 0; f.cds[{ spikes: 0, sphere: 1, storm: 2 }[name]] = CD[{ spikes: 0, sphere: 1, storm: 2 }[name]] * (f.rage ? 0.7 : 1); g.start(f, name);
  if (name === 'spikes') for (const a of f.rage ? [-0.5, 0, 0.5] : [0]) zone({ kind: 'line', x: f.x + Math.sin(f.yaw + a) * 1.2, z: f.z + Math.cos(f.yaw + a) * 1.2, yaw: f.yaw + a, r: 1.7, len: 15, t: 1.02, mul: 1.7, fx: 'down' });
  if (name === 'sphere') zone({ kind: 'blast', x: f.x, z: f.z, r: 7, t: BLAST, mul: 2.4, fx: 'down', slow: 3 });
}

export function thinkBoss(f, dt, g) {
  const a = f.ai, I = f.inp; I.mx = I.mz = 0; if (f.dead || g.phase !== 'fight') return;
  const foes = g.f.filter((e) => !e.boss && !e.dead); if (!foes.length) return;
  if (f.act === 'storm') {
    if (f.wave < (f.rage ? 4 : 3) && f.at > 0.6 + f.wave * 0.6) { f.wave++; const at = foes.map((e) => [e.x + e.vx * 0.25, e.z + e.vz * 0.25]); for (let i = f.rage ? 3 : 2; i--;) at.push([rand(-12, 12), rand(-12, 12)]); for (const [x, z] of at) g.addZone({ kind: 'drop', x, z, yaw: 0, len: 0, r: 2, t: 1, mul: 1, fx: 'down', slow: 2, by: f }); }
    return;
  }
  if (f.act) return;
  if (!f.rage && f.hp < f.c.hp * 0.5) { f.rage = true; g.start(f, 'roar'); f.cds[0] = 1; f.cds[2] = 4; return; }
  a.wait = (a.wait ?? 1) - dt; a.t = (a.t ?? 0) - dt;
  if (a.t <= 0 || !a.tgt || a.tgt.dead) { a.t = rand(3, 6); let bs = 1e9; for (const e of foes) { const s = Math.hypot(e.x - f.x, e.z - f.z) - (e === a.tgt ? -4 : 0) + rand(0, 6); if (s < bs) { bs = s; a.tgt = e; } } }
  const e = a.tgt, dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz) - f.r, turn = angDiff(Math.atan2(dx, dz), f.yaw); f.yaw += Math.max(-dt * 3, Math.min(dt * 3, turn));
  if (a.wait <= 0 && Math.abs(turn) < 0.35) {
    const near = foes.filter((q) => Math.hypot(q.x - f.x, q.z - f.z) < 6).length; let n = null;
    if (f.cds[1] <= 0 && near) n = 'sphere'; else if (f.cds[2] <= 0) n = 'storm'; else if (f.cds[0] <= 0 && d < 12) n = 'spikes';
    if (n) cast(g, f, n); else if (d < 3.2) { a.side = !a.side; g.start(f, a.side ? 'b1' : 'b2'); }
    if (f.act) { a.wait = f.rage ? rand(0.25, 0.6) : rand(0.6, 1.2); return; }
  }
  if (d > 2 && Math.abs(turn) < 1) { const k = Math.hypot(dx, dz); I.mx = dx / k; I.mz = dz / k; }
}

/** Nomor skill yang cocok untuk jarak d, atau -1. p = peluang memakainya. */
export function pickSkill(f, d, p) {
  return CLASSES[f.cls].skills.findIndex((s, i) => d >= s.ai[0] && d < s.ai[1] && f.cds[i] <= 0 && f.mp >= s.mp && Math.random() < p);
}

/** Teman bot: keluar dari zona bahaya, berpencar mengepung boss, menyerang di sela serangannya. */
export function thinkAlly(f, dt, g) {
  const a = f.ai, I = f.inp, b = g.boss, K = CLASSES[f.cls]; I.mx = I.mz = 0; I.atk = false; I.skill = -1; I.roll = false; I.help = false; if (f.dead || g.phase !== 'fight' || b.dead) return;
  const to = (x, z, k = 1) => { const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz) || 1; I.mx = (dx / d) * k; I.mz = (dz / d) * k; };
  a.wait = (a.wait ?? rand(0, 0.8)) - dt; a.sk = (a.sk ?? rand(1, 3)) - dt;
  for (const z of g.zones) {
    const s = ((z.seen ??= {})[f.id] ??= { lag: rand(0.25, 0.7), miss: Math.random() < 0.14 }); if (s.miss || (s.lag -= dt) > 0 || !inside(z, f, 0.7)) continue;
    let ox, oz; if (z.kind === 'line') { const c = Math.cos(z.yaw), q = Math.sin(z.yaw), sd = (f.x - z.x) * c - (f.z - z.z) * q >= 0 ? 1 : -1; ox = c * sd; oz = -q * sd; } else { ox = f.x - z.x; oz = f.z - z.z; }
    const k = Math.hypot(ox, oz) || 1; I.mx = ox / k; I.mz = oz / k; if (z.t < 0.5 && f.rollCd <= 0) I.roll = true; return;
  }
  const dx = b.x - f.x, dz = b.z - f.z, k = Math.hypot(dx, dz) || 1, d = k - (b.r - 0.45);
  if ((b.act === 'b1' || b.act === 'b2') && b.at < 0.7 && d < 5 && Math.abs(angDiff(Math.atan2(-dx, -dz), b.yaw)) < 1.4) {
    if (a.sw !== b.act) { a.sw = b.act; a.ev = Math.random() < 0.55; } if (a.ev && b.at > 0.42) { I.mx = -dx / k; I.mz = -dz / k; if (f.rollCd <= 0) I.roll = true; return; }
  } else if (!b.act) a.sw = null;
  // tolong teman yang gugur: hanya bot terdekat yang datang, dan hanya kalau darahnya cukup
  if (f.hp > f.c.hp * 0.35) for (const e of g.f) {
    if (e.boss || !e.dead || e.gone || e.revived) continue; const far = (q) => Math.hypot(q.x - e.x, q.z - e.z); if (g.f.some((q) => q !== f && q.ai && !q.boss && !q.dead && far(q) < far(f))) continue;
    if (far(f) > 1.5) to(e.x, e.z); else I.help = true; return;
  }
  const low = f.hp < f.c.hp * 0.4, orb = g.orbs.map((o) => [Math.hypot(o.x - f.x, o.z - f.z) - (o.type === 'heal' && low ? 12 : 0) + (o.type === 'heal' && f.hp > f.c.hp * 0.7 ? 20 : 0), o]).sort((p, q) => p[0] - q[0])[0];
  if (orb && orb[0] < 5) { to(orb[1].x, orb[1].z); return; }
  if (f.hp < f.c.hp * 0.25 && d < 8) { to(f.x - dx - dz * 0.4, f.z - dz + dx * 0.4); return; }
  if (a.sk <= 0 && !f.act) {
    a.sk = rand(0.8, 2.2); I.skill = pickSkill(f, d, 0.6); if (I.skill >= 0) { if (K.skills[I.skill]?.away) { I.mx = -dx / k; I.mz = -dz / k; } return; }
  }
  if (K.far) { // penembak: jaga jarak, tembak sambil bergeser
    if (d < 5) to(f.x - dx - dz * 0.7, f.z - dz + dx * 0.7); else if (d > K.near) to(b.x, b.z); if (d < K.reach && a.wait <= 0 && (d > 3.4 || f.act)) { I.atk = true; I.mx *= 0.1; I.mz *= 0.1; if (f.act === K.combo[2]) a.wait = rand(0.3, 1); } return;
  }
  if (d > 2.2) { const t = b.yaw + Math.PI + (f.id - 1.5) * 0.9; to(b.x + Math.sin(t) * 2.4, b.z + Math.cos(t) * 2.4); if (d < 4) to(b.x, b.z); }
  else if (a.wait <= 0) { I.atk = true; I.mx = (dx / k) * 0.12; I.mz = (dz / k) * 0.12; if (f.act === K.combo[2]) a.wait = rand(0.3, 1.1); }
}
