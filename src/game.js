import { DIRS, MAP, R, END, PLAT } from './map.js';
import { STEP } from './solid.js';
import { PIT_MAP, spot } from './pit.js';
import { think } from './bot.js';
import { statsOf } from './gear.js';
import { CLASSES, CLASS_ACT, skillAt } from './classes.js';
import { angDiff, BOSS_ACT, RAID_MAP, RAID_TIME, bossRow, home, inside, thinkAlly, thinkBoss } from './raid.js';
export { angDiff };

export const MATCH = 10 * 60, ENTER_LIMIT = 25;
export const ORBS = {
  power: { name: 'Power Orb', color: '#ff5a2a', note: 'attack +40%' }, armor: { name: 'Armor Orb', color: '#ffd24a', note: 'damage taken -40%' },
  speed: { name: 'Speed Orb', color: '#4ab8ff', note: 'speed +30%' }, warlord: { name: 'Warlord Orb', color: '#b45aff', note: 'all bonuses' }, heal: { name: 'Health Orb', color: '#5aff7a', note: 'heals 45%' },
};
export const BUFFS = ORBS;
const BUFF_T = 12, OUT = 9999;
// Lantai dua: gravitasi, dorongan kecil saat melompat turun, laju mendatar minimum, dan beda tinggi yang masih kena pukul.
const GRAV = 24, HOP = 4.4, HOP_V = 4.6, REACH_Y = 1.7;
export const KILL_WORTH = 1500; // satu kill setara luka sebanyak ini
// Deathmatch: menit akhir tiap kill bernilai dua poin; pemimpin dengan sedikitnya MARK_MIN poin menjadi buronan.
export const RUSH = 120, MARK_MIN = 3;
// Raid: lama menolong teman yang gugur, jaraknya, dan darah saat bangun. Tiap orang hanya bisa ditolong sekali.
export const REVIVE = { t: 4, r: 2.3, hp: 0.4 };
// 3v3: menang ronde yang dibutuhkan, lama satu ronde, batas ronde kalau terus seri, jeda antar ronde.
export const WINS = 3, ROUND_TIME = 3 * 60, ROUNDS_MAX = 7, BREAK = 4.2, SOFT = 0.75; // SOFT: pengali luka, supaya dikeroyok tiga orang tidak langsung gugur
// saat bergerak begini badan menembus petarung lain
export const GHOST = new Set(['dash', 'roll', 'charge', 'vault', 'warp']);
// benda jatuh dari langit: jumlah, jarak sebar, jeda, jeda antar benda, lama terlihat, radius, pengali, efek
export const FALLS = { ice: { n: 9, sp: 1, t: 0.32, gap: 0.09, lead: 0.3, r: 1, mul: 0.85, fx: 'ice' }, arrow: { n: 14, sp: 1, t: 0.3, gap: 0.07, lead: 0.26, r: 0.95, mul: 0.6, fx: 'ice' }, meteor: { n: 1, sp: 0, t: 0.85, gap: 0, lead: 0.85, r: 3.2, mul: 4, fx: 'down' } };

// hits: [waktu, jarak, setengah sudut, pengali, efek]
const ACT = {
  a1: { dur: 0.46, free: 0.29, hits: [[0.21, 2.4, 1.4, 1]], lunge: [0.08, 0.2, 7] },
  a2: { dur: 0.46, free: 0.28, hits: [[0.21, 2.4, 1.4, 1.05]], lunge: [0.07, 0.19, 7] },
  a3: { dur: 0.8, free: 0.58, hits: [[0.31, 2.9, 1.7, 2.1, 'down']], lunge: [0.12, 0.36, 8.5], cross: 0.31 },
  whirl: { dur: 1.6, free: 1.45, move: 0.72, armor: true, hits: [0.16, 0.4, 0.64, 0.88, 1.12, 1.36].map((t, i) => [t, 3.5, 3.2, i === 5 ? 1.3 : 0.72, i === 5 ? 'down' : 'drag']) },
  dash: { dur: 0.7, free: 0.56, armor: true, lunge: [0.13, 0.42, 27], inv: [0.1, 0.45], path: [0.13, 0.46, 1.7, 2.3], hits: [] },
  ice: { dur: 0.85, free: 0.7, hits: [], ice: 0.5 },
  roll: { dur: 0.56, free: 0.5, inv: [0, 0.44], lunge: [0, 0.46, 11.5], hits: [] },
  hit: { dur: 0.3, free: 0.24, hits: [] }, down: { dur: 1.3, free: 1.2, inv: [0.3, 1.3], hits: [] },
};
Object.assign(ACT, CLASS_ACT, BOSS_ACT);
const HELPLESS = new Set(['hit', 'down']);

/** Simulasi murni: tidak menyentuh three.js atau DOM, semua efek keluar lewat emit(). */
export class Game {
  /** mode 'dm': bebas saling serang. 'raid': satu tim melawan boss, yang selalu jadi petarung terakhir. 'team': dua tim (roster.team 0 atau 1) berebut ronde. */
  constructor(roster, { mode = 'dm', difficulty = 1, bots = difficulty, match, emit = () => {} } = {}) {
    const raid = (this.raid = mode === 'raid'), teams = (this.teams = mode === 'team'); this.mode = mode; match ??= raid ? RAID_TIME : teams ? ROUND_TIME : MATCH; this.map = raid ? RAID_MAP : teams ? PIT_MAP : MAP; this.length = match; this.round = 0; this.score = [0, 0]; this.zones = []; this.win = false; this.mark = null; this.rush = false; this.rushAt = Math.min(RUSH, match * 0.2); if (raid) roster = [...roster, bossRow(difficulty)];
    this.emit = emit; this.diff = bots; /* kepintaran bot; difficulty menentukan kekuatan boss */ this.phase = 'enter'; this.t = 0; this.left = match; this.enterLeft = ENTER_LIMIT; this.ready = 0;
    this.gates = [true, true, true, true]; this.orbs = []; this.orbId = 0; this.orbT = 6; this.ice = []; this.shots = []; this.first = true;
    this.f = roster.map((r, i) => {
      const cls = CLASSES[r.cls] ? r.cls : 'assassin', K = CLASSES[cls], c = r.c ?? statsOf(r.gear, cls), road = r.road ?? 0, [dx, dz] = DIRS[road], s = (r.slot ? 1 : -1) * 1.9, d = (PLAT + END) / 2 + 0.6;
      return { r: K.r, ...r, id: i, c, cls, x: dx * d + dz * s, z: dz * d - dx * s, y: 0, vy: 0, air: 0, yaw: Math.atan2(-dx, -dz), vx: 0, vz: 0, kx: 0, kz: 0,
        hp: c.hp, mp: c.mp, act: null, at: 0, hi: 0, combo: 0, comboT: 0, cds: [0, 0, 0], rollCd: 0, buffs: {}, slow: 0, inv: 0, poise: 0, poiseT: 0, dead: 0,
        pts: 0, rev: 0, revived: false, kills: 0, deaths: 0, assists: 0, streak: 0, best: 0, dmg: 0, taken: 0, hurtBy: new Map(), lastHurt: 99, moving: 0, inside: false, inp: { mx: 0, mz: 0, atk: false, skill: -1, roll: false, help: false }, ai: r.player ? null : {} };
    });
    if (raid) {
      this.phase = 'ready'; this.ready = 4.6; this.enterLeft = 0; this.gates = [false, false, false, false]; this.first = false; this.boss = this.f.at(-1); this.boss.cds = [6, 15, 10];
      this.f.forEach((f, i) => { f.inside = true; f.x = f.boss ? 0 : (i - 1.5) * 3.2; f.z = f.boss ? -6 : 9.5; f.yaw = f.boss ? 0 : Math.PI; });
    }
    if (teams) { this.first = false; this.enterLeft = 0; for (const f of this.f) f.inside = true; this.nextRound(true); }
    this.player = this.f.find((f) => f.player);
  }
  foe(f, e) { return e !== f && e.id !== f.id && (this.teams ? e.team !== f.team : !this.raid || !e.boss !== !f.boss); }
  rank() { if (this.teams) return [...this.f].sort((a, b) => this.worth(b) - this.worth(a)); if (this.raid) return this.f.filter((f) => !f.boss).sort((a, b) => this.worth(b) - this.worth(a)); return [...this.f].sort((a, b) => b.pts - a.pts || b.kills - a.kills || a.deaths - b.deaths || b.dmg - a.dmg); }
  /** Besar sumbangan seorang petarung, dasar pembagian cash. Raid ikut menghitung luka yang ditahan, supaya Berserker tidak rugi. */
  worth(f) { return this.raid ? f.dmg + f.taken * 2 : f.dmg + f.kills * KILL_WORTH; }
  share(f) { const all = this.f.reduce((n, q) => n + (q.boss ? 0 : this.worth(q)), 0); return all ? this.worth(f) / all : 0; }
  hasBuff(f, k) { return f.buffs[k] > 0 || f.buffs.warlord > 0; }

  update(dt) {
    this.t += dt;
    if (this.phase === 'enter') this.entering(dt);
    else if (this.phase === 'ready') {
      const b = Math.ceil(this.ready); this.ready -= dt; const a = Math.ceil(this.ready);
      if (a !== b && a > 0) this.emit('count', a);
      if (this.ready <= 0) { this.phase = 'fight'; if (this.teams) this.gates = [false, false, false, false]; this.emit('fight'); }
    } else if (this.phase === 'fight') {
      const b = Math.ceil(this.left); this.left -= dt; const a = Math.ceil(this.left);
      if (a !== b && (a === 60 || (a <= 10 && a > 0))) this.emit('timewarn', a);
      if (this.mode === 'dm' && !this.rush && this.left <= this.rushAt) { this.rush = true; this.emit('rush'); }
      if (this.left <= 0) { if (this.teams) this.endRound(this.ahead()); else this.finish(false); }
      if (this.phase === 'fight') { this.stepOrbs(dt); this.stepZones(dt); }
    } else if (this.phase === 'break' && (this.ready -= dt) <= 0) this.nextRound();
    for (const f of this.f) { if (this.phase === 'end') f.inp = { mx: 0, mz: 0, atk: false, skill: -1, roll: false }; else if (f.ai) (f.boss ? thinkBoss : this.raid ? thinkAlly : think)(f, dt, this); this.step(f, dt); }
    this.stepShots(dt); this.stepIce(dt); this.separate(); if (this.raid) this.stepRevive(dt);
    if (this.raid && this.phase === 'fight' && this.f.every((f) => f.boss || f.dead)) this.finish(false);
    if (this.teams && this.phase === 'fight') { const up = [0, 1].map((t) => this.f.some((f) => f.team === t && !f.dead)); if (!up[0] || !up[1]) this.endRound(up[0] ? 0 : up[1] ? 1 : -1); }
  }

  // ---------- ronde 3v3 ----------
  /** Semua kembali ke panggung timnya dengan darah penuh. quiet = ronde pertama, sebelum tampilan siap menerima event. */
  nextRound(quiet = false) {
    this.round++; this.phase = 'ready'; this.ready = quiet ? 5.6 : 4.2; this.left = this.length; this.gates = [true, true, true, true]; this.orbs = []; this.ice = []; this.shots = []; this.orbT = 14; if (!quiet) this.emit('round', this.round);
    for (const f of this.f) { if (f.gone) { f.keep = f.c.hp; continue; } this.place(f); if (!quiet) this.emit('spawn', f); }
  }
  place(f) { Object.assign(f, spot(f.team, f.slot), { vx: 0, vz: 0, kx: 0, kz: 0, vy: 0, air: 0, hp: f.c.hp, mp: f.c.mp, act: null, combo: 0, comboT: 0, cds: [0, 0, 0], rollCd: 0, buffs: {}, slow: 0, inv: 0, poise: 0, dead: 0, lastHurt: 99, streak: 0 }); f.hurtBy.clear(); if (f.ai) f.ai = {}; }
  /** Tim yang unggul saat waktu habis: yang berdiri lebih banyak, lalu sisa darahnya. -1 = persis sama. */
  ahead() { const [a, b] = [0, 1].map((t) => this.f.reduce((n, f) => n + (f.team === t && !f.dead ? 10 + f.hp / f.c.hp : 0), 0)); return Math.abs(a - b) < 1e-6 ? -1 : a > b ? 0 : 1; }
  endRound(t) {
    if (this.phase !== 'fight') return; if (t >= 0) this.score[t]++; this.shots = []; this.ice = []; this.emit('won', t, ...this.score); const [a, b] = this.score;
    if (Math.max(a, b) >= WINS || this.round >= ROUNDS_MAX) this.finish(a === b ? -1 : a > b ? 0 : 1); else { this.phase = 'break'; this.ready = BREAK; }
  }
  finish(win) { if (this.phase === 'end') return; if (this.left < 0) this.left = 0; this.phase = 'end'; this.win = win; this.zones = []; this.emit('end', this.rank(), win); }

  /** Teman gugur yang bisa ditolong f dari tempatnya berdiri. */
  fallen(f) {
    if (!this.raid || this.phase !== 'fight' || f.dead) return null; let best = null, bd = REVIVE.r;
    for (const e of this.f) if (e.id !== f.id && !e.boss && e.dead && !e.gone && !e.revived) { const d = Math.hypot(e.x - f.x, e.z - f.z); if (d < bd) { bd = d; best = e; } } return best;
  }
  /** Dua penolong dua kali lebih cepat. Kalau ditinggal, kemajuannya surut. */
  stepRevive(dt) {
    if (this.phase !== 'fight') return; const by = new Map();
    for (const f of this.f) if (f.act === 'help') { const e = this.fallen(f); if (e) by.set(e, [...(by.get(e) ?? []), f]); }
    for (const e of this.f) {
      if (!e.dead || e.boss) continue; const h = by.get(e); e.rev = Math.max(0, e.rev + (h ? (dt * h.length) / REVIVE.t : -dt * 0.15)); if (e.rev < 1) continue;
      e.rev = 0; e.revived = true; e.dead = 0; e.hp = e.c.hp * REVIVE.hp; e.mp = Math.max(e.mp, e.c.mp * 0.5); e.inv = 2.2; e.act = null; e.kx = e.kz = e.vx = e.vz = 0; e.lastHurt = 0; if (e.ai) e.ai = {}; this.emit('revive', h[0], e);
    }
  }
  /** Buronan: pemimpin poin. Kalau seri, yang lama tetap ditandai. */
  remark() {
    if (this.mode !== 'dm') return; const r = this.rank().filter((f) => !f.gone), top = r[0]; let m = top && top.pts >= MARK_MIN ? top : null; if (m && this.mark && !this.mark.gone && this.mark.pts === m.pts) m = this.mark;
    if (m !== this.mark) { this.mark = m; if (m) this.emit('bounty', m); }
  }

  /** Zona bahaya: terlihat di lantai selama t detik, lalu melukai siapa pun di dalamnya. */
  addZone(z) { z.dur = z.t; this.zones.push(z); this.emit('warn', z); }
  stepZones(dt) {
    for (const z of [...this.zones]) if ((z.t -= dt) <= 0) { this.zones.splice(this.zones.indexOf(z), 1); this.emit('erupt', z); for (const e of this.f) if (!e.dead && this.foe(z.by, e) && inside(z, e, 0.25)) { const ok = !(e.inv > 0); this.hurt(z.by, e, z.mul, z.fx); if (ok && !e.dead && z.slow) e.slow = z.slow; } }
  }

  entering(dt) {
    this.enterLeft -= dt;
    const force = this.enterLeft <= 0;
    for (const f of this.f) {
      const d = Math.hypot(f.x, f.z);
      if (!f.inside && (d < R - 2.2 || force)) {
        if (force && d >= R - 2.2) { const [dx, dz] = DIRS[f.road]; f.x = dx * (R - 3) + dz * (f.slot ? 1 : -1); f.z = dz * (R - 3) - dx * (f.slot ? 1 : -1); f.act = null; this.emit('blink', f); }
        f.inside = true;
      }
      // yang sudah masuk tidak boleh balik ke jalan
      this.fence(f);
    }
    for (let i = 0; i < 4; i++) if (this.gates[i] && this.f.every((f) => f.road !== i || f.inside)) { this.gates[i] = false; this.emit('gate', i); }
    if (this.gates.every((g) => !g)) { this.phase = 'ready'; this.ready = 3.6; this.emit('ready'); }
  }

  fence(f) { const d = Math.hypot(f.x, f.z); if (f.inside && d > R - 1.4) { f.x *= (R - 1.4) / d; f.z *= (R - 1.4) / d; } }

  /** Posisi e dari sudut pandang f. Server menimpanya untuk kompensasi lag. */
  pos(e) { return e; }

  /** Pemain terputus: badannya hilang dari arena, kill jatuh ke penyerang terakhir. */
  drop(f) {
    if (f.gone) return;
    if (this.phase === 'fight' && !f.dead) { let by = null, t0 = this.t - 6; for (const [q, t] of f.hurtBy) if (t > t0 && !q.gone) { t0 = t; by = q; } if (by) this.kill(by, f); }
    f.keep = f.dead ? 0 : f.hp; f.gone = true; f.dead = Infinity; f.act = null; f.buffs = {}; f.inside = true; this.emit('left', f); if (this.phase === 'fight') this.remark();
  }
  /** Di raid dan 3v3, menyambung ulang tidak menghidupkan yang sudah gugur dan tidak mengisi darah. */
  restore(f) { if (!f.gone) return; f.gone = false; f.dead = (this.raid || this.teams) && !f.keep ? OUT : 0.4; this.emit('back', f); }

  /** Naik turun mengikuti lantai. Lewat tepi berarti melompat turun, dan selama di udara tidak bisa menyerang. */
  fall(f, dt) {
    let h = this.map.floor(f.x, f.z, f.y);
    if (!f.air) { if (f.y - h <= STEP) { f.y = h; return; } f.air = 1; f.vy = f.act || f.dead ? 0 : HOP; const v = Math.hypot(f.vx, f.vz); if (!f.act && !f.dead && v > 0.4 && v < HOP_V) { f.vx *= HOP_V / v; f.vz *= HOP_V / v; } }
    f.vy -= GRAV * dt; f.y += f.vy * dt; h = this.map.floor(f.x, f.z, f.y); if (f.y <= h && f.vy <= 0) { f.y = h; f.air = 0; f.vy = 0; f.vx *= 0.55; f.vz *= 0.55; }
  }

  start(f, name) { f.act = name; f.at = 0; f.hi = 0; f.pathHit = null; f.fired = false; this.emit('act', f, name); }

  aim(f, range, arc = 2.2, tall = CLASSES[f.cls].far) {
    let best = null, bs = 1e9;
    for (const e of this.f) {
      if (!this.foe(f, e) || e.dead || e.inv > 0) continue;
      const q = this.pos(e, f), up = Math.abs(q.y - f.y); if (!tall && up > REACH_Y) continue; const d = Math.hypot(q.x - f.x, q.z - f.z) - e.r + 0.45 + up * 0.5, a = Math.abs(angDiff(Math.atan2(q.x - f.x, q.z - f.z), f.yaw)); if (d > range || a > arc) continue;
      const s = d + a * 1.3; if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  /** Musuh yang dikunci pemain (hanya kelas dengan lock). Layar memilihnya menurut arah kamera, di sini diperiksa lagi. */
  locked(f) {
    const R = CLASSES[f.cls].lock, e = R && Number.isInteger(f.inp.lock) ? this.f[f.inp.lock] : null; if (!e || !this.foe(f, e) || e.dead || e.gone) return null;
    const q = this.pos(e, f); return Math.hypot(q.x - f.x, q.z - f.z) - e.r <= R ? e : null;
  }

  face(f, e) { const q = this.pos(e, f); f.yaw = Math.atan2(q.x - f.x, q.z - f.z); }

  step(f, dt) {
    for (let i = 0; i < f.cds.length; i++) f.cds[i] = Math.max(0, f.cds[i] - dt);
    for (const k in f.buffs) f.buffs[k] = Math.max(0, f.buffs[k] - dt);
    f.rollCd = Math.max(0, f.rollCd - dt); f.slow = Math.max(0, f.slow - dt); f.inv = Math.max(0, f.inv - dt); f.comboT = Math.max(0, f.comboT - dt); f.lastHurt += dt;
    f.poiseT = Math.max(0, f.poiseT - dt); if (!f.poiseT) f.poise = 0;
    if (this.raid && this.phase === 'end') { f.moving = 0; return; }
    if (f.dead) { f.vx = f.vz = 0; if (f.dead > 0.8 && !f.gone) this.fall(f, dt); f.dead -= dt; if (f.dead <= 0) this.respawn(f); return; }
    f.mp = Math.min(f.c.mp, f.mp + 42 * dt); if (f.lastHurt > 6 && !f.boss) f.hp = Math.min(f.c.hp, f.hp + f.c.hp * 0.035 * dt);
    const I = f.inp, A = f.act && ACT[f.act]; let ml = Math.hypot(I.mx, I.mz); const mx = ml > 1 ? I.mx / ml : I.mx, mz = ml > 1 ? I.mz / ml : I.mz, K = CLASSES[f.cls]; ml = Math.min(1, ml);
    if (f.act === 'help' && (!I.help || !this.fallen(f))) { f.act = null; this.emit('act', f, null); }
    const can = !f.air && (!A || (f.at >= A.free && !HELPLESS.has(f.act))), fight = this.phase === 'fight';

    if (I.roll && f.rollCd <= 0 && !f.air && (can || f.act === 'hit' || (f.act?.[0] === 'a' && f.at > 0.05))) {
      if (ml > 0.1) f.yaw = Math.atan2(mx, mz); f.rollCd = 1.1; this.start(f, 'roll');
    } else if (can && fight && I.skill >= 0 && f.cds[I.skill] <= 0 && f.mp >= K.skills[I.skill].mp) {
      const s = skillAt(f.cls, I.skill); f.cds[I.skill] = s.cd; f.mp -= s.mp; f.inv = 0;
      if (ml > 0.1) f.yaw = Math.atan2(mx, mz);
      const e = s.aim ? this.locked(f) ?? this.aim(f, s.aim, ml > 0.1 && !s.wide ? 0.7 : 3.2, K.far || !!ACT[s.id].ice) : null; if (e) this.face(f, e);
      f.tgt = e; this.start(f, s.id);
      // lompatan jatuh tepat di depan sasaran; tanpa sasaran, sejauh 4,5 m
      const A2 = ACT[s.id]; if (A2.land) { const q = e && this.pos(e, f); f.leap = Math.min(A2.lunge[2], (q ? Math.max(0, Math.hypot(q.x - f.x, q.z - f.z) - A2.land) : 4.5) / (A2.lunge[1] - A2.lunge[0])); }
    } else if (can && I.atk) {
      if (ml > 0.1) f.yaw = Math.atan2(mx, mz);
      const e = this.locked(f) ?? this.aim(f, K.reach, ml > 0.1 ? 1.3 : 3.2); if (e) this.face(f, e);
      f.combo = f.comboT > 0 ? (f.combo % 3) + 1 : 1; this.start(f, K.combo[f.combo - 1]); f.comboT = ACT[f.act].dur + 0.35; f.inv = 0;
    } else if (!f.act && I.help && ml < 0.1 && this.fallen(f)) { const e = this.fallen(f); f.yaw = Math.atan2(e.x - f.x, e.z - f.z); this.start(f, 'help'); }
    I.roll = false; I.skill = -1;

    let sp = 0; const B = f.act && ACT[f.act];
    if (B) {
      const rate = f.act[0] === 'a' ? f.c.aspd : 1, t0 = f.at; f.at += dt * rate; const t = f.at;
      if (B.lunge && t > B.lunge[0] && t < B.lunge[1]) {
        let v = (B.land ? f.leap ?? 0 : B.lunge[2]) * rate;
        if (f.act[0] === 'a') { const e = this.aim(f, 2.0, 0.9); if (e) { const q = this.pos(e, f); if (Math.hypot(q.x - f.x, q.z - f.z) < 0.9 + e.r) v = 0.6; } }
        f.x += Math.sin(f.yaw) * v * dt; f.z += Math.cos(f.yaw) * v * dt;
      }
      if (B.move) { sp = f.c.speed * B.move; }
      if (B.inv && t0 <= B.inv[0] && t > B.inv[0]) f.inv = Math.max(f.inv, B.inv[1] - B.inv[0]);
      if (B.cross && t0 < B.cross && t >= B.cross) this.emit('cross', f);
      if (B.taunt && t0 < B.taunt && t >= B.taunt && this.raid && this.boss.ai && !this.boss.dead) { this.boss.ai.tgt = f; this.boss.ai.t = 6; }
      while (f.hi < B.hits.length && t >= B.hits[f.hi][0]) { const h = B.hits[f.hi++]; h[1] === 'shot' ? this.shoot(f, h) : this.strike(f, h); }
      if (B.path && t > B.path[0] && t < B.path[1]) {
        f.pathHit ??= new Set();
        for (const e of this.f) if (this.foe(f, e) && !e.dead && !f.pathHit.has(e) && Math.abs(this.pos(e, f).y - f.y) < REACH_Y && Math.hypot(this.pos(e, f).x - f.x, this.pos(e, f).z - f.z) < B.path[2] + e.r - 0.45) { f.pathHit.add(e); this.hurt(f, e, B.path[3], 'down'); }
      }
      if (B.ice && !f.fired && t >= B.ice) {
        f.fired = true; const e = f.tgt && !f.tgt.dead ? f.tgt : null, d = e ? 0 : 5.5;
        const cx = (e ? e.x : f.x) + Math.sin(f.yaw) * d, cz = (e ? e.z : f.z) + Math.cos(f.yaw) * d;
        const kind = B.kind ?? 'ice', F = FALLS[kind], cy = e ? e.y : f.y;
        for (let i = 0; i < F.n; i++) { const a = i * 2.4, q = i ? (0.9 + (i % 4) * 0.75) * F.sp : 0; const x = cx + Math.sin(a) * q, z = cz + Math.cos(a) * q; this.ice.push({ kind, x, z, y: this.map.floor(x, z, cy), t: F.t + i * F.gap, by: f, shown: false }); }
      }
      if (f.act && f.at >= ACT[f.act].dur) { f.act = null; this.emit('act', f, null); }
      else if (f.act && can && ml > 0.1 && f.at >= ACT[f.act].free && !HELPLESS.has(f.act)) { f.act = null; this.emit('act', f, null); }
    }
    if (!f.act) sp = f.c.speed;
    // kecepatan mengejar arah tombol, jadi mulai, berhenti, dan belok tidak patah
    let tx = 0, tz = 0;
    if (sp && ml > 0.08) {
      sp *= (this.hasBuff(f, 'speed') ? 1.3 : 1) * (f.slow > 0 ? 0.55 : 1) * ml; tx = mx * sp; tz = mz * sp;
      if (!f.act) f.yaw += angDiff(Math.atan2(mx, mz), f.yaw) * (1 - Math.exp(-dt * (f.boss ? 4 : this.teams ? 11 : 15)));
    }
    const ac = 1 - Math.exp(-dt * (f.air ? 1.6 : tx || tz ? 13 : 11)); f.vx += (tx - f.vx) * ac; f.vz += (tz - f.vz) * ac; f.x += f.vx * dt; f.z += f.vz * dt; f.moving = Math.hypot(f.vx, f.vz) / f.c.speed;
    f.x += f.kx * dt; f.z += f.kz * dt; const k = Math.exp(-7 * dt); f.kx *= k; f.kz *= k;
    this.map.collide(f, f.r, this.gates); this.fall(f, dt);
  }

  /** Lepaskan tembakan. Arah dibetulkan ke musuh terdekat di depan, mendahului gerakannya. */
  shoot(f, [, , n, spread, kind, v, life, mul, fx]) {
    let vy = 0; const to = this.locked(f), e = to ?? this.aim(f, CLASSES[f.cls].reach + 1, 0.6); if (e) { const q = this.pos(e, f), t = (Math.hypot(q.x - f.x, q.z - f.z) / v) * 0.85; f.yaw = Math.atan2(q.x + e.vx * t - f.x, q.z + e.vz * t - f.z); vy = (q.y - f.y - 0.25) / Math.max(0.06, t / 0.85); }
    for (let i = 0; i < n; i++) { const yaw = f.yaw + (i - (n - 1) / 2) * spread, s = { by: f, kind, x: f.x + Math.sin(yaw) * 0.7, z: f.z + Math.cos(yaw) * 0.7, y: f.y + 1.35, vy, yaw, v, life, mul, fx, to: i === (n - 1) / 2 ? to : null }; this.shots.push(s); this.emit('shot', f, s); }
  }
  stepShots(dt) {
    for (const s of this.shots) {
      if (s.to) { if (s.to.dead || s.missed?.has(s.to)) s.to = null; else s.yaw = home(s.yaw, s.x, s.z, s.v, this.pos(s.to, s.by), s.to, dt); }
      s.x += Math.sin(s.yaw) * s.v * dt; s.z += Math.cos(s.yaw) * s.v * dt; s.y += s.vy * dt; s.life -= dt; if (s.y < 0.05 || this.map.blocked(s.x, s.y, s.z)) s.life = 0;
      for (const e of this.f) {
        if (s.life <= 0) break; if (!this.foe(s.by, e) || e.dead || s.missed?.has(e)) continue; const q = this.pos(e, s.by); if (Math.hypot(q.x - s.x, q.z - s.z) > e.r + 0.35 || (!e.boss && Math.abs(s.y - q.y - 1.05) > 1.25)) continue;
        if (e.inv > 0) (s.missed ??= new Set()).add(e); else s.life = 0; this.hurt(s.by, e, s.mul, s.fx);
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  strike(f, [, range, half, mul, fx]) {
    for (const e of this.f) {
      if (!this.foe(f, e) || e.dead) continue;
      const q = this.pos(e, f); if (Math.abs(q.y - f.y) > REACH_Y) continue; const dx = q.x - f.x, dz = q.z - f.z, d = Math.hypot(dx, dz);
      if (d < range + e.r && (half > 3 || d < 0.8 || Math.abs(angDiff(Math.atan2(dx, dz), f.yaw)) < half)) this.hurt(f, e, mul, fx);
    }
  }

  hurt(f, e, mul, fx) {
    if (this.phase !== 'fight' || e.dead) return;
    if (e.inv > 0) { if (e.act === 'roll') this.emit('dodge', e); return; }
    if (Math.random() < e.c.dodge && (!fx || fx === 'bolt')) { this.emit('dodge', e); return; }
    const crit = Math.random() < f.c.crit, bot = e.boss && e.act === 'sphere' && e.at < 2.3 ? 0.3 : !this.raid && f.ai && e.player ? [0.6, 0.85, 1.1][this.diff] : 1;
    const dm = Math.round(f.c.atk * mul * (0.9 + Math.random() * 0.2) * (crit ? f.c.cdmg : 1) * e.c.def * bot * (this.teams ? SOFT : 1) * (this.hasBuff(f, 'power') ? 1.4 : 1) * (this.hasBuff(e, 'armor') ? 0.6 : 1));
    e.taken += Math.min(dm, e.hp); e.hp -= dm; f.dmg += dm; e.lastHurt = 0; e.hurtBy.set(f, this.t); f.mp = Math.min(f.c.mp, f.mp + 9);
    const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz) || 1;
    this.emit('hit', f, e, dm, crit, fx);
    if (e.hp <= 0) { this.kill(f, e); return; }
    if (e.boss) return;
    const armored = e.act && ACT[e.act].armor;
    const push = (v) => { e.kx = (dx / d) * v; e.kz = (dz / d) * v; };
    if (fx === 'bolt') return; if (fx === 'ice' || fx === 'nova') { e.slow = 2.4; if (fx === 'nova' && !armored) push(9); return; }
    if (armored || e.poise >= 5) return;
    if (fx === 'down') { push(9); if (e.act !== 'down') { e.yaw = Math.atan2(-dx, -dz); this.start(e, 'down'); } e.poise += 2; e.poiseT = 2.2; }
    else { push(fx === 'drag' ? -1.2 : 3); e.poise++; e.poiseT = 1.6; if (e.act !== 'down') this.start(e, 'hit'); }
  }

  kill(f, e) {
    const bounty = e === this.mark; e.hp = 0; e.deaths++; e.rev = 0; e.act = null; e.dead = this.mode === 'dm' ? 4 : OUT; e.slow = 0; e.buffs = {}; e.kx *= 2; e.kz *= 2;
    const ended = e.streak; e.streak = 0; f.kills++; f.pts += this.rush ? 2 : 1; f.streak++; f.best = Math.max(f.best, f.streak); if (this.mode === 'dm') f.hp = Math.min(f.c.hp, f.hp + f.c.hp * 0.2);
    const as = []; for (const [q, t] of e.hurtBy) if (q !== f && this.t - t < 8) { q.assists++; as.push(q); }
    e.hurtBy.clear(); this.emit('kill', f, e, { first: this.first, ended, as, bounty }); this.first = false; this.remark(); if (e.boss) this.finish(true);
  }

  respawn(f) {
    if (this.teams) { const hp = f.keep; this.place(f); f.hp = hp || f.c.hp; f.inv = 2.2; this.emit('spawn', f); return; }
    let best = null, bs = -1;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26, x = Math.sin(a) * (this.raid ? 11.5 : R - 3.4), z = Math.cos(a) * (this.raid ? 11.5 : R - 3.4); let m = 99;
      for (const e of this.f) if (this.foe(f, e) && !e.dead) m = Math.min(m, Math.hypot(e.x - x, e.z - z));
      m += Math.random() * 2; if (m > bs) { bs = m; best = [x, z]; }
    }
    [f.x, f.z] = best; f.y = f.vy = f.air = 0; f.yaw = Math.atan2(-f.x, -f.z); f.hp = (this.raid && f.keep) || f.c.hp; f.mp = f.c.mp; f.dead = 0; f.inv = 2.2; f.act = null; f.kx = f.kz = f.vx = f.vz = 0; f.lastHurt = 99; if (f.ai) f.ai = {};
    this.emit('spawn', f);
  }

  stepOrbs(dt) {
    this.orbT -= dt;
    if (this.orbT <= 0) {
      this.orbT = 9; const free = this.map.pads.filter((p) => !this.orbs.some((o) => o.x === p.x && o.z === p.z));
      if (free.length) {
        const p = free[(Math.random() * free.length) | 0], q = Math.random(), type = q < 0.12 ? 'warlord' : q < (this.raid ? 0.6 : 0.4) ? 'heal' : ['power', 'armor', 'speed'][(Math.random() * 3) | 0];
        const o = { ...p, type, id: this.orbId++ }; this.orbs.push(o); this.emit('orb', o);
      }
    }
    for (const o of [...this.orbs]) for (const f of this.f) if (!f.dead && !f.boss && Math.abs(f.y - o.y) < 1.2 && Math.hypot(f.x - o.x, f.z - o.z) < 1.1) {
      if (o.type === 'heal') f.hp = Math.min(f.c.hp, f.hp + f.c.hp * 0.45); else f.buffs[o.type] = BUFF_T;
      this.orbs.splice(this.orbs.indexOf(o), 1); this.emit('take', f, o); break;
    }
  }

  stepIce(dt) {
    for (const s of this.ice) {
      const F = FALLS[s.kind]; s.t -= dt; if (!s.shown && s.t < F.lead) { s.shown = true; this.emit('iceDrop', s); }
      if (s.t <= 0) { s.done = true; this.emit('iceHit', s); for (const e of this.f) if (this.foe(s.by, e) && !e.dead && Math.abs(e.y - s.y) < 1.8 && Math.hypot(e.x - s.x, e.z - s.z) < F.r + e.r) this.hurt(s.by, e, F.mul, F.fx); }
    }
    this.ice = this.ice.filter((s) => !s.done);
  }

  separate() {
    for (let i = 0; i < this.f.length; i++) for (let j = i + 1; j < this.f.length; j++) {
      const a = this.f[i], b = this.f[j]; if (a.dead || b.dead || Math.abs(a.y - b.y) > 1.5 || GHOST.has(a.act) || GHOST.has(b.act)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, m = a.r + b.r + 0.05; if (d >= m) continue;
      const q = (m - d) / d, w = b.boss ? 1 : 0.5; a.x -= dx * q * w; a.z -= dz * q * w; b.x += dx * q * (1 - w); b.z += dz * q * (1 - w); this.map.collide(a, a.r, this.gates); this.map.collide(b, b.r, this.gates);
    }
  }
}
export { ACT };
