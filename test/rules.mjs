// Aturan dua lantai, buronan, menit akhir, dan menolong teman, langsung di simulasi dan lewat raid online.
import assert from 'node:assert/strict';
import { Game, REVIVE } from '../src/game.js';
import { CLASSES, CLASS_IDS } from '../src/classes.js';
import { DIAG, H2 } from '../src/map.js';
import { packInput, unpackInput, LOADING } from '../src/proto.js';
const { server } = await import('./server.mjs'), { Net, NetGame } = await import('../src/net.js');
setTimeout(() => { console.error('tes melewati 60 detik'); process.exit(1); }, 60000).unref();

const make = (cls, mode, emit) => { const g = new Game(cls.map((c, i) => ({ name: `p${i}`, cls: c, gear: Array(5).fill(0), player: true, road: i % 4, slot: i >> 2 })), { mode, emit }); for (const f of g.f) { f.ai = null; f.c = { ...f.c, dodge: 0, crit: 0 }; } return g; };
const run = (g, s) => { for (let i = 0; i < Math.round(s * 60); i++) g.update(1 / 60); };
const duel = (cls, emit) => { const g = make([cls, 'tank'], 'dm', emit); g.phase = 'fight'; g.gates.fill(false); for (const f of g.f) f.inside = true; const [a, b] = g.f; a.x = 0; a.z = 5; b.x = 0; b.z = CLASSES[cls].far ? 10 : 7; a.yaw = 0; return [g, a, b]; };

for (const h of [true, false]) for (let skill = -1; skill <= 2; skill++) assert.deepEqual(unpackInput(packInput({ mx: 0, mz: 1, atk: true, roll: false, skill, help: h })), { mx: 0, mz: 1, atk: true, roll: false, skill, help: h, lock: -1 });
{ const I = { mx: 0, mz: 1, atk: true, roll: false, skill: -1, help: false }; assert.equal(unpackInput(packInput({ ...I, lock: 0 })).lock, 0); assert.equal(unpackInput(packInput({ ...I, lock: 7 })).lock, 7); assert.equal(unpackInput([0, 0, 1, 'x']), null); assert.equal(unpackInput([0, 0, 1, 2, 3]), null); }

// kunci Archer dan Mage: tembakan mengejar musuh yang dikunci walau badan lari ke arah lain; kunci yang tidak sah diabaikan
{ const kena = (cls, lock, ubah = () => {}) => { let n = 0; const [g, a, b] = duel(cls, (k, f) => { if (k === 'hit' && f.id === 0) n++; }); a.x = b.x = 16; b.z = 2; a.y = b.y = 0; ubah(a, b, g); for (let i = 0; i < 180; i++) { a.x = 16; a.z = -4; a.hp = a.c.hp; b.hp = b.c.hp; a.inp = { mx: 0, mz: -1, atk: true, roll: false, skill: -1, lock }; g.update(1 / 60); } return n; };
  for (const c of ['archer', 'mage']) { assert.ok(kena(c, 1) >= 4, `${c} mundur sambil menembak tetap kena`); assert.equal(kena(c, -1), 0, 'tanpa kunci mengikuti arah lari'); }
  for (const bad of [0, 99, -5, 0.5, NaN, null]) assert.equal(kena('archer', bad), 0, `kunci ${bad}`); assert.equal(kena('archer', 1, (a, b) => { b.x = 0; b.z = 14; b.y = 0; }), 0, 'di luar jangkauan'); assert.equal(kena('assassin', 1), 0, 'kelas lain tidak mengunci'); }

// dua lantai: turun dari pinggir lantai atas = lompat, dan pukulan tidak menembus lantai
const pt = (d, s) => [Math.sin(DIAG[0]) * d + Math.cos(DIAG[0]) * s, Math.cos(DIAG[0]) * d - Math.sin(DIAG[0]) * s];
for (const [x, z, mx, mz] of [[...pt(9.7, 0), 0.707, -0.707], [...pt(16.5, 2.4), -0.707, -0.707]]) { // dari samping jembatan, dari tepi dalam pelataran
  const [g, a, b] = duel('assassin'); b.x = -20; b.z = -5; a.x = x; a.z = z; a.y = H2; let air = 0, top = H2; for (let i = 0; i < 150; i++) { a.inp.mx = mx; a.inp.mz = mz; g.update(1 / 60); if (a.air) { air++; top = Math.max(top, a.y); a.inp.atk = true; assert.equal(a.act, null, 'tidak menyerang di udara'); } a.inp.atk = false; if (a.y < 0.01 && !a.air) break; }
  assert.ok(air > 10 && air < 60, 'melayang sebentar: ' + air); assert.ok(top > H2 + 0.05, 'melompat dulu sebelum turun'); assert.ok(a.y < 0.01, 'sampai di lantai satu');
}
{ const hit = (y) => { const [g, a, b] = duel('assassin'), t = DIAG[0], q = 9.7; a.x = Math.sin(t) * q; a.z = Math.cos(t) * q; b.x = Math.sin(t) * (q + 1.4); b.z = Math.cos(t) * (q + 1.4); a.y = 0; b.y = y; a.yaw = t; const h = b.hp; for (let i = 0; i < 50; i++) { a.inp.atk = true; b.kx = b.kz = 0; g.update(1 / 60); } return b.hp < h; }; assert.ok(hit(0), 'sama lantai: kena'); assert.ok(!hit(H2), 'di atas jembatan: tidak kena'); }
{ const [g, a] = duel('mage'); a.x = 0; a.z = 13; let up = false; for (let i = 0; i < 240; i++) { a.inp.mz = -1; g.update(1 / 60); up ||= a.y > H2 - 0.05 && !a.air; } assert.ok(up, 'tangga bisa dinaiki'); }
for (const c of CLASS_IDS) assert.equal(CLASSES[c].skills.length, 3, 'tepat tiga skill');

// Berserker: Skybreaker jatuh di depan sasaran jauh, lebih sakit dari Earthshatter, dan di raid menarik boss
{ const use = (i, d) => { const [g, a, b] = duel('tank'); a.x = b.x = -14; a.z = 2; b.z = a.z + d; const h = b.hp, z = a.z; a.inp.skill = i; g.update(1 / 60); a.inp.skill = -1; let far = 0; for (let k = 0; k < 75; k++) { g.update(1 / 60); far = Math.max(far, a.z - z); } return [h - b.hp, far]; };
  assert.deepEqual(CLASSES.tank.skills.map((k) => k.id), ['smash', 'charge', 'quake'], 'Q lompat, R hentakan'); const [q] = use(2, 2), [s, near] = use(0, 2), [f, far] = use(0, 6); console.log('quake', q, 'smash', s, 'jauh', f, 'maju', near.toFixed(2), far.toFixed(2));
  assert.ok(q > 0 && s > q * 1.2, 'lompatan lebih sakit dari hentakan'); assert.ok(f > 0, 'sasaran 6 m kena'); assert.ok(far > 3.5 && far < 6, 'lompat sampai depan sasaran'); assert.ok(near < 1.6, 'tidak melewati sasaran dekat'); }
{ const g = make(['mage', 'tank'], 'raid'); run(g, 5); const [m, t] = g.f; g.boss.ai = { tgt: m, t: 9 }; t.x = g.boss.x; t.z = g.boss.z + 4; t.inp.skill = 0; g.update(1 / 60); t.inp.skill = -1; run(g, 0.85); assert.equal(g.boss.ai.tgt, t, 'boss mengejar Berserker'); }

// buronan dan menit akhir
{ const ev = [], g = make(['assassin', 'tank', 'mage'], 'dm', (k, a, b, i) => { if (k === 'bounty') ev.push(a.id); if (k === 'kill') ev.push(i.bounty ? 'B' : 'k'); if (k === 'rush') ev.push('rush'); }); g.phase = 'fight'; g.gates.fill(false); for (const f of g.f) f.inside = true; const [a, b, c] = g.f, k = (x, y) => { y.dead = 0; g.kill(x, y); };
  k(a, b); k(a, b); assert.equal(g.mark, null); k(a, b); assert.equal(g.mark, a); k(c, a); assert.deepEqual(ev, ['k', 'k', 'k', 0, 'B']); k(b, c); k(b, c); k(b, c); assert.equal(g.mark, a, 'seri: tanda tidak pindah'); g.left = 120.01; run(g, 0.1); assert.ok(g.rush); k(b, a); assert.equal(b.pts, 5); assert.equal(b.kills, 4); assert.equal(g.mark, b); assert.equal(g.rank()[0], b); g.drop(b); assert.equal(g.mark, a, 'pemimpin keluar: tanda pindah'); }

// menolong teman
{ let n = 0; const g = make(['tank', 'mage', 'archer'], 'raid', (k) => { if (k === 'revive') n++; }); run(g, 5); g.boss.ai = null; g.boss.z = -10; const [a, b, c] = g.f, hold = (f, s) => { for (let i = 0; i < s * 60; i++) { f.inp.help = true; g.update(1 / 60); } f.inp.help = false; }; const down = () => { b.inv = 0; b.hp = 1; g.hurt(g.boss, b, 1); assert.ok(b.dead); };
  down(); a.x = b.x + 5; hold(a, 1); assert.equal(b.rev, 0, 'terlalu jauh'); a.x = b.x + 1; a.z = b.z; hold(a, 2); assert.ok(b.rev > 0.4 && b.rev < 0.6); g.hurt(g.boss, a, 0.1); a.inv = 0; a.kx = a.kz = 0; run(g, 0.5); assert.ok(b.rev < 0.5, 'lepas: surut'); a.act = null; a.x = b.x + 1; a.z = b.z;
  a.inp.help = true; g.update(1 / 60); assert.equal(a.act, 'help'); g.hurt(g.boss, a, 0.1); assert.notEqual(a.act, 'help', 'terpukul: batal'); run(g, 1); a.x = b.x + 1; a.z = b.z; hold(a, REVIVE.t); assert.ok(!b.dead && b.revived && n === 1); assert.ok(Math.abs(b.hp / b.c.hp - REVIVE.hp) < 0.02); down(); hold(a, 5); assert.ok(b.dead && n === 1, 'hanya sekali');
  b.revived = false; b.rev = 0; c.x = b.x - 1; c.z = b.z; for (let i = 0; i < REVIVE.t * 30 + 4; i++) { a.inp.help = c.inp.help = true; g.update(1 / 60); } assert.ok(!b.dead, 'berdua dua kali lebih cepat'); }

// online: pertolongan lewat jaringan
const { rooms, url, user } = await server(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), joined = async (p) => { for (let i = 0; !p.room && i < 100; i++) await wait(50); assert.ok(p.room, 'masuk room'); await wait(50); };
const player = async (name) => { const p = { ev: {}, I: {} }, me = await user(name); p.net = new Net(url, { joined: (m) => (p.room = m.room), lobby() {}, err() {}, gone() {}, lost() {}, pay() {}, s: (m) => p.g?.snap(m), start: (m) => { p.g = new NetGame(m, p.net, (k, a, b) => { (p.ev[k] ??= []).push(k === 'act' ? [a.id, b] : a?.id); }); p.g.boot(); } }, me.Socket); let last = performance.now(); setInterval(() => { const t = performance.now(), dt = (t - last) / 1000; last = t; p.g?.frame(dt, () => Object.assign(p.g.me.inp, { mx: 0, mz: 0, atk: false, roll: false, skill: -1, help: false }, p.I), () => {}); }, 16).unref(); return p; };
const A = await player('Ayu'), B = await player('Budi'); A.net.open({ t: 'create', mode: 'raid', cls: 'tank' }); await joined(A); B.net.open({ t: 'join', room: A.room, cls: 'mage' }); await joined(B); A.net.send({ t: 'start' }); await wait(5400 + LOADING * 1000);
const g = rooms.get(A.room).g, [a, b] = g.f; assert.equal(g.phase, 'fight'); for (const f of g.f) f.ai = null; g.f.forEach((f, i) => { f.x = i * 3 - 6; f.z = 10; f.act = null; f.inv = 0; f.c.dodge = 0; }); g.boss.act = null; g.boss.x = 0; g.boss.z = -10; g.zones = []; b.x = a.x + 1.2; b.hp = 1; g.hurt(g.boss, b, 1); assert.ok(b.dead);
A.I = { help: true }; await wait(2200); assert.ok(b.rev > 0.3, 'kemajuan di server'); assert.ok(B.g.player.rev > 0.2, 'yang gugur melihat kemajuannya'); assert.equal(A.g.player.act, 'help'); await wait(2700); A.I = {}; assert.ok(!b.dead && b.revived); await wait(300); assert.ok(!B.g.player.dead && !B.g.me.dead); assert.deepEqual(B.ev.revive, [0]);
console.log('semua cek aturan lolos'); process.exit(0);
