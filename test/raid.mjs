// Boss Raid: simulasi penuh dengan bot, lalu raid online asli lewat WebSocket.
import assert from 'node:assert/strict';
const { server } = await import('./server.mjs'), { Net, NetGame } = await import('../src/net.js'), { Game } = await import('../src/game.js');

for (const difficulty of [0, 1, 2]) {
  let ends = 0, hurtAlly = 0; const seen = new Set(), g = new Game(['assassin', 'tank', 'archer', 'mage'].map((cls, i) => ({ name: `b${i}`, cls, gear: Array(5).fill(i + 1) })), { mode: 'raid', difficulty, emit: (k, a, b) => { if (k === 'end') ends++; if (k === 'act' && a.boss && b) seen.add(b); if (k === 'hit' && !a.boss && !b.boss) hurtAlly++; } });
  for (let i = 0; g.phase !== 'end' && i < 20000; i++) { g.update(1 / 60); for (const f of g.f) assert.ok(Math.abs(f.x) <= 14 && Math.abs(f.z) <= 14, 'keluar arena'); }
  assert.equal(ends, 1); assert.ok(g.f.every((f) => f.boss || f.deaths <= 2), 'ditolong paling banyak sekali'); assert.equal(g.win, g.boss.hp <= 0); assert.equal(hurtAlly, 0, 'teman tidak saling melukai'); for (const s of ['b1', 'spikes', 'sphere', 'storm']) assert.ok(seen.has(s), `boss memakai ${s}`);
}

// tanpa ditolong, gugur itu permanen, juga setelah sambung ulang; kalah baru kalau semua gugur
{ const g = new Game([0, 1].map((i) => ({ name: `p${i}`, gear: Array(5).fill(0), player: true })), { mode: 'raid' }), run = (s) => { for (let i = 0; i < s * 60; i++) g.update(1 / 60); }; run(5); g.boss.ai = null; const [a, b] = g.f; a.c.dodge = b.c.dodge = 0; a.hp = 1; g.hurt(g.boss, a, 1); assert.ok(a.dead); run(20); assert.ok(a.dead && a.deaths === 1 && g.phase === 'fight', 'tidak hidup lagi, teman lanjut');
  g.drop(a); run(1); g.restore(a); run(3); assert.ok(a.dead, 'sambung ulang tidak menghidupkan'); b.hp = 900; b.lastHurt = 0; g.drop(b); }
{ const g = new Game([0, 1].map((i) => ({ name: `p${i}`, gear: Array(5).fill(0), player: true })), { mode: 'raid' }); for (let i = 0; i < 300; i++) g.update(1 / 60); g.boss.ai = null; const [a, b] = g.f; a.c.dodge = b.c.dodge = 0; a.hp = 900; g.drop(a); g.update(1 / 60); g.restore(a); for (let i = 0; i < 60; i++) g.update(1 / 60); assert.ok(!a.dead && a.hp < 1100, 'sambung ulang tidak mengisi darah'); for (const f of [a, b]) { f.inv = 0; f.hp = 1; g.hurt(g.boss, f, 1); } g.update(1 / 60); assert.equal(g.phase, 'end'); assert.equal(g.win, false); }

setTimeout(() => { console.error('tes melewati 60 detik'); process.exit(1); }, 60000).unref();
const { rooms, url, user } = await server(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function player(name) {
  const p = { errs: [], ev: {}, pays: [] }, me = await user(name);
  p.net = new Net(url, { joined: (m) => (p.room = m.room), lobby: (m) => (p.lobby = m), err: (m) => p.errs.push(m.msg), gone() {}, lost() {}, pay: (m) => p.pays.push(m), s: (m) => p.g?.snap(m), start: (m) => { p.g = new NetGame(m, p.net, (k, ...a) => { p.ev[k] = (p.ev[k] || 0) + 1; if (k === 'end') p.win = a[1]; }); } }, me.Socket);
  let last = performance.now(); p.t = setInterval(() => { const t = performance.now(), dt = (t - last) / 1000; last = t; p.g?.frame(dt, () => { const I = p.g.me.inp, b = p.g.boss, dx = b.x - p.g.me.x, dz = b.z - p.g.me.z, d = Math.hypot(dx, dz); I.mx = d > 3 ? dx / d : 0; I.mz = d > 3 ? dz / d : 0; I.atk = d < 4; }, () => {}); }, 16);
  p.open = (m) => p.net.open(m); return p;
}
const P = await Promise.all(['Ayu', 'Budi', 'Citra', 'Dodi', 'Eka'].map(player));
P[0].open({ t: 'create', mode: 'raid' }); await wait(150); assert.equal(P[0].lobby.mode, 'raid');
for (const p of P.slice(1)) { p.open({ t: 'join', room: P[0].room }); await wait(60); } await wait(100);
assert.equal(P[0].lobby.players.length, 4); assert.match(P[4].errs[0], /4 fighters max/);
P[2].net.leave(); P[3].net.leave(); await wait(100); P[0].net.send({ t: 'start' }); await wait(9000);
const g = rooms.get(P[0].room).g; assert.equal(g.f.length, 5); assert.ok(g.f[4].boss); assert.equal(g.f.filter((f) => f.ai && !f.boss).length, 2, 'dua bot mengisi'); assert.equal(g.phase, 'fight');
for (const p of P.slice(0, 2)) { assert.ok(p.g.raid && p.g.boss.boss); assert.ok(Math.hypot(p.g.boss.x - g.boss.x, p.g.boss.z - g.boss.z) < 1.5, 'posisi boss sama'); }
g.f[0].dmg = 40000; g.boss.cds = [0, 0, 0]; await wait(4500); assert.ok(P[0].ev.warn > 0 && P[0].ev.erupt > 0, 'tanda bahaya sampai ke client');
g.boss.ai = g.boss.act = null; g.zones = []; for (const f of g.f) f.taken = f.dmg = 0; g.f[0].dmg = 40000; // boss diam: luka yang ditahan ikut dihitung sebagai sumbangan, jadi pukulannya membuat hasil acak
 g.f[2].dmg = g.f[3].dmg = 20000; g.boss.hp = 1; for (let i = 0; i < 100 && !(P[0].win && P[1].win && P[0].pays.length && P[1].pays.length); i++) await wait(100); // bot butuh waktu berbeda-beda untuk memukul
assert.equal(P[0].win, true); assert.equal(P[1].win, true); assert.ok(Math.abs(P[0].pays[0].total - 150) < 12, `setengah dari hadiah 300, dapat ${P[0].pays[0].total}`); assert.ok(P[0].pays[0].raid); assert.ok(P[1].pays[0].total < 12, 'hampir tidak menyumbang, hampir tidak dibayar');
// cari cepat memisahkan mode, dan raid terbuka berjalan walau sendirian
P[2].open({ t: 'quick', mode: 'raid' }); P[3].open({ t: 'quick', mode: 'dm' }); await wait(300); assert.notEqual(P[2].room, P[3].room); assert.equal(P[2].lobby.mode, 'raid'); assert.equal(P[3].lobby.mode, 'dm');
P[4].open({ t: 'quick', mode: 'raid' }); await wait(300); assert.equal(P[4].room, P[2].room); assert.ok(rooms.get(P[2].room).auto > 0, 'hitung mundur jalan');
console.log('raid OK', JSON.stringify(P[0].ev)); process.exit(0);
