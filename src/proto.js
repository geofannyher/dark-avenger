// Format pesan yang dipahami client dan server.
export const TICK = 1 / 60, SNAP_EVERY = 2, MAX = 8;
export const MODES = { dm: { name: 'Deathmatch', max: MAX }, raid: { name: 'Boss Raid', max: 4 }, team: { name: '3v3 Arena', max: 6 } };
export const cleanMode = (m) => (Object.hasOwn(MODES, m) ? m : 'dm');
export const LOADING = 1.8; // detik tambahan sebelum pertarungan online pertama, supaya layar muat tidak memakan hitung mundur
export const PHASES = ['enter', 'ready', 'fight', 'end', 'break'];
const r3 = (v) => Math.round(v * 1000) / 1000;

// Status lengkap milik penerima, dipakai untuk memutar ulang input yang belum diakui server.
const ME = ['x', 'z', 'y', 'vy', 'air', 'yaw', 'vx', 'vz', 'kx', 'kz', 'hp', 'mp', 'act', 'at', 'hi', 'combo', 'comboT', 'cds', 'rollCd', 'buffs', 'slow', 'inv', 'poise', 'poiseT', 'dead', 'inside', 'fired', 'lastHurt', 'leap'];
export const packMe = (f) => Object.fromEntries(ME.map((k) => [k, f[k] === Infinity ? 99 : f[k]]));

export function packFighter(f) {
  const b = {}; for (const k in f.buffs) if (f.buffs[k] > 0) b[k] = r3(f.buffs[k]);
  return [r3(f.x), r3(f.z), r3(f.yaw), Math.round(f.hp), f.gone ? 99 : r3(f.dead), f.act, r3(f.at), f.inv > 0 ? 1 : 0, r3(f.moving), f.slow > 0 ? 1 : 0, b, f.kills, f.deaths, f.assists, f.streak, f.best, f.dmg, f.gone ? 1 : 0, f.taken, r3(f.y), f.pts, r3(f.rev), f.revived ? 1 : 0, f.air];
}
export function unpackFighter(f, a, stats = false) {
  if (!stats) { f.hp = a[3]; f.dead = a[4]; f.act = a[5]; f.at = a[6]; f.inv = a[7]; f.moving = a[8]; f.slow = a[9]; f.buffs = a[10]; f.y = a[19]; f.air = a[23]; }
  f.kills = a[11]; f.deaths = a[12]; f.assists = a[13]; f.streak = a[14]; f.best = a[15]; f.dmg = a[16]; f.gone = !!a[17]; f.taken = a[18]; f.pts = a[20]; f.rev = a[21]; f.revived = !!a[22];
}

// Event simulasi -> array angka/teks. Yang tidak terdaftar atau null tidak dikirim.
const id = (f) => [f.id], at = (s) => [r3(s.x), r3(s.z)], none = () => [];
const PACK = {
  act: (f, n) => (n ? [f.id, n] : null), cross: id, dodge: id, spawn: id, blink: id, left: id, back: id, iceDrop: (s) => [...at(s), s.kind, r3(s.y)], iceHit: (s) => [...at(s), s.kind, r3(s.y)], shot: (f, s) => [f.id, s.kind, r3(s.x), r3(s.z), r3(s.yaw), s.v, s.life, r3(s.y), r3(s.vy), s.to?.id ?? -1],
  hit: (f, e, dm, crit, fx) => [f.id, e.id, dm, crit ? 1 : 0, fx || 0], kill: (f, e, i) => [f.id, e.id, i.first ? 1 : 0, i.ended, i.as.map((q) => q.id), f.streak, i.bounty ? 1 : 0], bounty: id, rush: none, revive: (f, e) => [f.id, e.id],
  orb: (o) => [o.id, o.type, o.x, o.z, o.y], take: (f, o) => [f.id, o.id], gate: (i) => [i], ready: none, count: (n) => [n], fight: none, timewarn: (n) => [n], end: (r, win) => [+win], round: (n) => [n], won: (t, a, b) => [t, a, b],
  warn: (z) => [z.kind, r3(z.x), r3(z.z), r3(z.yaw), z.r, z.len, r3(z.t)], erupt: (z) => [z.kind, r3(z.x), r3(z.z), r3(z.yaw), z.r, z.len],
};
export const packEvent = (k, a) => { const v = PACK[k]?.(...a); return v ? [k, ...v] : null; };

export const packInput = (I) => [Math.round(I.mx * 100) / 100, Math.round(I.mz * 100) / 100, (I.atk ? 1 : 0) | (I.roll ? 2 : 0) | ((I.skill + 1) << 2) | (I.help ? 32 : 0), ...(I.lock >= 0 ? [I.lock] : [])];
export function unpackInput(a) {
  if (!Array.isArray(a) || (a.length !== 3 && a.length !== 4) || !a.every(Number.isFinite)) return null;
  const c = (v) => Math.max(-1, Math.min(1, v)), k = ((a[2] >> 2) & 7) - 1;
  return { mx: c(a[0]), mz: c(a[1]), atk: !!(a[2] & 1), roll: !!(a[2] & 2), skill: k > 2 ? -1 : k, help: !!(a[2] & 32), lock: a[3] ?? -1 };
}
