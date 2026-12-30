// 3v3: simulasi ronde dengan bot, lalu party asli lewat WebSocket.
import assert from 'node:assert/strict';
import { LOADING } from '../src/proto.js';
process.env.MATCH_SECONDS ??= '30'; // lama satu ronde
const { server } = await import('./server.mjs'), { Net, NetGame } = await import('../src/net.js'), { Game, WINS } = await import('../src/game.js'), { CASH } = await import('../src/gear.js'), { CLASS_IDS } = await import('../src/classes.js'), { PIT, PIT_MAP, STAGE, spot } = await import('../src/pit.js');
setTimeout(() => { console.error('tes melewati 60 detik'); process.exit(1); }, 60000).unref();

const row = (i, o = {}) => ({ name: `p${i}`, cls: CLASS_IDS[i % 4], gear: Array(5).fill(1), team: i < 3 ? 0 : 1, slot: i % 3, ...o }), run = (g, s) => { for (let i = 0; i < Math.round(s * 60); i++) g.update(1 / 60); };

// peta: semua titik jalan tersambung, dua sisi simetris, tangga bisa dinaiki
assert.ok(PIT_MAP.dist.every((d) => d < Infinity), 'semua titik bot tersambung');
for (let i = 0; i < 4000; i++) { const x = (Math.random() - 0.5) * 44, z = (Math.random() - 0.5) * 46, y = Math.random() * 3; assert.equal(PIT_MAP.blocked(x, y, z), PIT_MAP.blocked(-x, y, -z), 'adil untuk dua tim'); }

// match penuh dengan bot
for (const difficulty of [0, 1, 2]) {
  const ev = { won: 0, round: 0, end: 0 }; let ally = 0, held = true; const g = new Game([0, 1, 2, 3, 4, 5].map((i) => row(i)), { mode: 'team', difficulty, emit: (k, a, b) => { if (k in ev) ev[k]++; if (k === 'hit' && a.team === b.team) ally++; } });
  for (let i = 0; g.phase !== 'end' && i < 60 * 800; i++) { g.update(1 / 60); for (const f of g.f) { assert.ok(Math.hypot(f.x, f.z) < 25.2 && Math.abs(f.z) <= PIT.back, 'di dalam arena'); if (g.phase === 'ready') held &&= Math.hypot(f.x, Math.abs(f.z) - STAGE.d) < STAGE.r; } }
  assert.equal(ev.end, 1); assert.equal(ev.won, g.round); assert.equal(ev.round, g.round - 1); assert.equal(Math.max(...g.score), WINS); assert.equal(g.win, g.score[0] > g.score[1] ? 0 : 1); assert.equal(ally, 0, 'teman tidak saling melukai'); assert.ok(held, 'menunggu di panggung sebelum mulai');
}

// aturan ronde satu per satu
{ const make = () => { const g = new Game([0, 1, 2, 3, 4, 5].map((i) => row(i, { player: true })), { mode: 'team' }); for (const f of g.f) f.ai = null; run(g, 6); assert.equal(g.phase, 'fight'); return g; };
  let g = make(); const [a, b, c, d, e, f] = g.f; g.kill(d, a); run(g, 1); assert.ok(a.dead && g.phase === 'fight', 'gugur sampai ronde selesai'); run(g, 6); assert.ok(a.dead); g.kill(d, b); g.kill(e, c); run(g, 0.1); assert.deepEqual(g.score, [0, 1]); assert.equal(g.phase, 'break'); const hp = d.hp; g.hurt(a, d, 5); assert.equal(d.hp, hp, 'tidak ada luka di sela ronde');
  run(g, 4.3); assert.equal(g.round, 2); assert.equal(g.phase, 'ready'); for (const q of g.f) { const s = spot(q.team, q.slot); assert.ok(!q.dead && q.hp === q.c.hp && Math.hypot(q.x - s.x, q.z - s.z) < 0.1 && Math.abs(q.y - STAGE.h) < 0.01, 'kembali ke panggung dengan darah penuh'); }
  run(g, 4.5); g.kill(a, d); g.left = 0.01; run(g, 0.1); assert.deepEqual(g.score, [1, 1], 'waktu habis: yang berdiri lebih banyak menang'); run(g, 9); f.hp *= 0.5; g.left = 0.01; run(g, 0.1); assert.deepEqual(g.score, [2, 1], 'jumlah sama: sisa darah menentukan'); run(g, 9); g.left = 0.01; run(g, 0.1); assert.deepEqual(g.score, [2, 1], 'persis sama: tidak ada poin');
  run(g, 9); g.drop(d); g.drop(e); assert.ok(d.dead); g.restore(d); run(g, 1); assert.ok(d.dead === 0 || d.dead > 0); g.kill(a, f); if (!d.dead) g.kill(a, d); run(g, 0.1); assert.deepEqual(g.score, [3, 1]); assert.equal(g.phase, 'end'); assert.equal(g.win, 0);
  g = make(); const p = g.f[0]; p.inp.mz = -1; run(g, 0.2); let low = 9, up = 0; for (let i = 0; i < 90; i++) { p.inp.mz = -1; g.update(1 / 60); low = Math.min(low, p.y); } assert.ok(low < 0.01, 'turun lewat tangga'); p.x = 0; p.z = 9; p.inp.mx = 0; for (let i = 0; i < 150; i++) { p.inp.mz = 1; g.update(1 / 60); up = Math.max(up, p.air ? 0 : p.y); } assert.ok(up > STAGE.h - 0.02, 'naik lagi lewat tangga'); }

// ---------- online ----------
const { rooms, url, user } = await server(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function player(name) {
  const p = { errs: [], ev: {}, pays: [], I: {} }, me = await user(name);
  p.net = new Net(url, { joined: (m) => (p.room = m.room), lobby: (m) => (p.lobby = m), err: (m) => p.errs.push(m.msg), gone() {}, lost() {}, pay: (m) => p.pays.push(m), s: (m) => p.g?.snap(m), start: (m) => { p.g = new NetGame(m, p.net, (k, ...a) => { p.ev[k] = (p.ev[k] || 0) + 1; if (k === 'end') p.win = a[1]; }); p.g.boot(); } }, me.Socket);
  let last = performance.now(); setInterval(() => { const t = performance.now(), dt = (t - last) / 1000; last = t; p.g?.frame(dt, () => Object.assign(p.g.me.inp, { mx: 0, mz: 0, atk: false, roll: false, skill: -1 }, p.I), () => {}); }, 16);
  p.open = (m) => p.net.open({ mode: 'team', cls: 'assassin', ...m }); return p;
}
const [A, B, C, D, E, F, G] = await Promise.all(['Ayu', 'Budi', 'Citra', 'Dodi', 'Eka', 'Fajar', 'Gita'].map(player)), teams = (p) => p.lobby.players.map((q) => q.team).join('');
// party: tiga teman pertama satu tim, sisanya jadi lawan, dan boleh pindah sisi selama masih muat
A.open({ t: 'create' }); await wait(120); assert.equal(A.lobby.mode, 'team'); for (const p of [B, C, D]) { p.open({ t: 'join', room: A.room }); await wait(60); } await wait(80); assert.equal(teams(A), '0001'); B.net.send({ t: 'side' }); await wait(80); assert.equal(teams(A), '0101'); A.net.send({ t: 'seek' }); await wait(80); assert.equal(A.lobby.open, false, 'party yang terbelah tidak bisa cari lawan');
C.net.send({ t: 'side' }); await wait(80); A.net.send({ t: 'side' }); await wait(80); assert.equal(teams(A), '0111', 'tim penuh: tidak pindah'); D.net.leave(); B.net.send({ t: 'side' }); C.net.send({ t: 'side' }); await wait(120); assert.equal(teams(A), '000');
// cari lawan: belum ada siapa-siapa, jadi room dibuka; party berdua masuk sebagai satu tim, lalu satu orang lewat cari cepat
A.net.send({ t: 'seek' }); await wait(120); assert.equal(A.lobby.open, true); assert.ok(A.lobby.auto > 0, 'hitung mundur jalan'); D.open({ t: 'create' }); await wait(80); E.open({ t: 'join', room: D.room }); await wait(80); const old = D.room; D.net.send({ t: 'seek' }); await wait(150);
assert.equal(D.room, A.room); assert.equal(E.room, A.room); assert.ok(!rooms.has(old), 'room lama ditutup'); assert.equal(teams(A), '00011'); F.open({ t: 'quick' }); await wait(120); assert.equal(F.room, A.room); assert.equal(teams(A), '000111'); G.open({ t: 'join', room: A.room }); await wait(80); assert.match(G.errs[0], /6 fighters max/); G.open({ t: 'quick', mode: 'toString' }); await wait(80); assert.equal(G.lobby.mode, 'dm', 'mode aneh ditolak'); G.net.leave();
F.net.leave(); C.net.leave(); await wait(80); A.net.send({ t: 'start' }); await wait(1200);
const R = rooms.get(A.room), g = R.g, me = g.f[R.seats[0].id]; assert.equal(g.f.length, 6); assert.deepEqual([0, 1].map((t) => g.f.filter((f) => f.team === t).length), [3, 3]); assert.deepEqual([0, 1].map((t) => g.f.filter((f) => f.team === t).map((f) => f.slot).sort().join('')), ['012', '012']); assert.equal(g.f.filter((f) => f.ai).length, 2);
A.I = { mz: -1 }; await wait(900); assert.ok(me.y > 1 && Math.hypot(me.x, me.z - STAGE.d) < STAGE.r, 'tirai menahan di server'); assert.ok(A.g.player.y > 1, 'dan di layar pemain'); for (const f of g.f) f.ai = null; assert.equal(g.phase, 'ready'); await wait(4200 + LOADING * 1000); assert.equal(g.phase, 'fight'); A.I = {}; assert.ok(me.z < STAGE.d - STAGE.r + 1, 'tirai terbuka');
// tiga ronde: semua lawan gugur; skor, posisi, dan hasil sampai ke layar
const foes = g.f.filter((f) => f.team === 1), wipe = () => { R.fought += 40; for (const f of foes) if (!f.dead) { f.inv = 0; f.hp = 1; f.c = { ...f.c, dodge: 0 }; g.hurt(me, f, 1); } };
wipe(); await wait(500); assert.deepEqual(A.g.score, [1, 0]); assert.equal(A.g.phase, 'break'); assert.ok(D.g.me.dead, 'yang gugur tahu dirinya gugur'); await wait(5000); assert.equal(D.g.round, 2); assert.ok(!D.g.me.dead && D.g.me.z < -STAGE.d + 3 && D.g.player.y > 1, 'kembali ke panggung utara'); E.net.ws.close(); await wait(2600); assert.ok(E.g && !E.g.done && E.g.score[0] === 1, 'sambung ulang membawa skor'); g.phase = 'fight'; g.gates.fill(false); wipe(); await wait(300); g.ready = 0.01; await wait(300); g.phase = 'fight'; wipe(); await wait(700);
assert.equal(A.win, 0); assert.equal(D.win, 0); assert.ok(A.ev.won >= 2); assert.ok(A.pays[0].win && !D.pays[0].win); const pot = 4 * CASH.team + 2 * CASH.teamBot; assert.ok(A.pays[0].total > pot * 0.6, `penyumbang terbesar: ${A.pays[0].total} dari ${pot}`); assert.ok(D.pays[0].total < 5, 'tidak menyumbang, tidak dibayar');
console.log('semua cek 3v3 lolos', JSON.stringify(A.ev)); process.exit(0);
