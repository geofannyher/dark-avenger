import { R } from './map.js';
import { angDiff, pickSkill } from './raid.js';
import { CLASSES } from './classes.js';

const SKILL_P = [0.35, 0.6, 0.85], DODGE_P = [0.12, 0.3, 0.5], PAUSE = [[0.6, 1.5], [0.25, 0.9], [0.05, 0.45]];
const BIG = new Set(['whirl', 'dash', 'a3', 'at3', 'quake', 'smash', 'charge', 'nova']);
const rand = (a, b) => a + (b - a) * Math.random();

/** Jalan ke titik. y = tinggi lantai tujuan; kalau diisi, bot memutar lewat tangga atau turun dari tepi. */
function go(f, x, z, k = 1, y, way) {
  const a = f.ai; let tx = x, tz = z;
  if (y !== undefined) { if (!f.air && (!a.nav || a.nt <= 0 || Math.hypot(a.nav.x - f.x, a.nav.z - f.z) < 0.5)) { a.nav = way(f, { x, y, z }); a.nt = rand(0.25, 0.4); } if (a.nav) ({ x: tx, z: tz } = a.nav); }
  const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz) || 1; f.inp.mx = (dx / d) * k; f.inp.mz = (dz / d) * k; return d;
}

export function think(f, dt, g) {
  const a = f.ai, I = f.inp, D = g.diff, K = CLASSES[f.cls]; I.mx = I.mz = 0; I.atk = false; I.skill = -1; I.roll = false;
  const E = g.map.r, to = (x, z, k, y) => go(f, x, z, k, y, g.map.way);
  if (f.dead || g.phase === 'break' || (g.teams && g.phase === 'ready')) return;
  a.t = (a.t ?? rand(0, 0.3)) - dt; a.wait = (a.wait ?? rand(0, 0.4)) - dt; a.str = (a.str ?? 0) - dt; a.nt = (a.nt ?? 0) - dt;
  if (a.str <= 0) { a.str = rand(0.7, 1.8); a.dir = Math.random() < 0.5 ? -1 : 1; }
  if (g.phase === 'enter' || g.phase === 'ready') {
    if (a.hx === undefined) { const t = Math.atan2(f.x, f.z) + (f.slot ? 0.32 : -0.32), r = rand(R - 6.5, R - 3); a.hx = Math.sin(t) * r; a.hz = Math.cos(t) * r; a.lag = rand(0.6, 2.6); }
    if ((a.lag -= dt) > 0) return;
    // lewati gerbang lurus dulu, baru menyebar
    const out = Math.hypot(f.x, f.z) > R - 1.5, w = Math.abs(f.x) > Math.abs(f.z);
    if (out) go(f, w ? Math.sign(f.x) * (R - 4) : f.x * 0.75, w ? f.z * 0.75 : Math.sign(f.z) * (R - 4)); else if (Math.hypot(a.hx - f.x, a.hz - f.z) > 0.6) go(f, a.hx, a.hz);
    return;
  }

  if (a.t <= 0 || !a.tgt || a.tgt.dead) {
    a.t = rand(0.5, 1.1); let bs = 1e9; const old = a.tgt; a.tgt = null;
    for (const e of g.f) {
      if (!g.foe(f, e) || e.dead) continue;
      const crowd = g.f.reduce((n, o) => n + (o !== f && o.ai?.tgt === e ? 1 : 0), 0);
      const s = Math.hypot(e.x - f.x, e.z - f.z) + Math.abs(e.y - f.y) * 1.5 + crowd * (g.teams ? 1 : 3.2) - (1 - e.hp / e.c.hp) * 4 + (e.inv > 0 ? 5 : 0) - (e === old ? 2 : 0) - Math.min(3, e.streak * 0.5) - (e === g.mark ? 2 : 0) + rand(0, 1.5);
      if (s < bs) { bs = s; a.tgt = e; }
    }
    // orb terdekat menggoda, terutama orb darah saat sekarat
    a.orb = null; let bo = f.hp < f.c.hp * 0.4 ? 20 : 9; a.see = !a.tgt || g.map.clear(f.x, f.y + 1.35, f.z, a.tgt.x, a.tgt.y + 1.1, a.tgt.z);
    for (const o of g.orbs) { const d = Math.hypot(o.x - f.x, o.z - f.z) + Math.abs(o.y - f.y) * 1.5 - (o.type === 'heal' && f.hp < f.c.hp * 0.5 ? 6 : 0) + (o.type === 'heal' && f.hp > f.c.hp * 0.8 ? 9 : 0); if (d < bo) { bo = d; a.orb = o; } }
  }
  const e = a.tgt; if (!e) return;
  const dx = e.x - f.x, dz = e.z - f.z, up = Math.abs(e.y - f.y), d = Math.hypot(dx, dz) || 0.01, off = up > 1.5;

  // menghindar: satu kesempatan per aksi musuh
  for (const o of g.f) {
    if (!g.foe(f, o) || o.dead || !o.act || o.at > 0.3 || a.seen === o.act + o.id + o.hi || f.rollCd > 0) continue;
    const q = Math.hypot(o.x - f.x, o.z - f.z), big = BIG.has(o.act);
    if (o.act === 'hit' || o.act === 'down' || o.act === 'roll' || q > 3.6 || Math.abs(o.y - f.y) > 1.7) continue;
    a.seen = o.act + o.id + o.hi;
    if ((big || Math.abs(angDiff(Math.atan2(f.x - o.x, f.z - o.z), o.yaw)) < 1) && Math.random() < DODGE_P[D] * (big ? 1.4 : 0.35)) {
      const s = a.dir; I.mx = (f.x - o.x) / q + ((f.z - o.z) / q) * s; I.mz = (f.z - o.z) / q - ((f.x - o.x) / q) * s; I.roll = true; return;
    }
  }
  if (a.orb && g.orbs.includes(a.orb) && (d > 3 || f.hp < f.c.hp * 0.4)) { to(a.orb.x, a.orb.z, 1, a.orb.y); return; }
  if (f.hp < f.c.hp * 0.22 && a.flee === undefined) a.flee = Math.random() < 0.45 ? 2.5 : 0;
  if (a.flee > 0) { a.flee -= dt; const t = Math.atan2(f.x - e.x, f.z - e.z) + a.dir * 0.6; const r = Math.hypot(f.x, f.z); if (d < 8) { to(f.x + Math.sin(t) * 4 - (r > E - 4 ? f.x * 0.5 : 0), f.z + Math.cos(t) * 4 - (r > E - 4 ? f.z * 0.5 : 0)); return; } }
  if (f.hp > f.c.hp * 0.5) a.flee = undefined;

  if ((off || !a.see) && (!K.far || !a.see)) { to(e.x, e.z, 1, e.y); return; }
  if (a.wait <= 0 && !f.act) {
    a.sk = (a.sk ?? rand(0.5, 2)) - dt;
    if (a.sk <= 0) {
      a.sk = rand(0.5, 1.6);
      I.skill = pickSkill(f, d, SKILL_P[D]);
      if (I.skill >= 0) { if (K.skills[I.skill]?.away) { I.mx = -dx / d; I.mz = -dz / d; } f.yaw = Math.atan2(dx, dz); a.wait = rand(...PAUSE[D]); return; }
    }
  }
  if (K.far && (d > 3.4 || f.act)) { // penembak: jaga jarak dan bergeser, tembak saat siap
    const r = Math.hypot(f.x, f.z), t = Math.atan2(f.x - e.x, f.z - e.z) + a.dir * (d < 6 ? 0.7 : 1.5); if (d > K.near) { to(e.x, e.z, 1, e.y); return; }
    to(f.x + Math.sin(t) * 3 - (r > E - 4 ? f.x * 0.4 : 0), f.z + Math.cos(t) * 3 - (r > E - 4 ? f.z * 0.4 : 0), 0.7);
    if (a.wait <= 0) { I.atk = true; I.mx *= 0.1; I.mz *= 0.1; if (f.act === K.combo[2]) a.wait = rand(...PAUSE[D]); } return;
  }
  if (d > K.near && !K.far) to(e.x, e.z, 1, e.y);
  else if (a.wait <= 0) {
    I.atk = true; I.mx = (dx / d) * 0.12; I.mz = (dz / d) * 0.12;
    if (f.act === K.combo[2] || (f.act?.[0] === 'a' && Math.random() < 0.006)) { a.wait = rand(...PAUSE[D]); }
  } else { to(f.x - (dz / d) * a.dir * 3 - dx * (d < 1.9 ? 0.8 : 0), f.z + (dx / d) * a.dir * 3 - dz * (d < 1.9 ? 0.8 : 0), 0.55); }
}
