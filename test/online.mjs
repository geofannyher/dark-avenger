// Pertandingan online asli lewat WebSocket: 4 client tanpa layar dengan ping dan jitter buatan.
import assert from 'node:assert/strict';
process.env.MATCH_SECONDS ??= '22';
const { server } = await import('./server.mjs'), { Account, Net, NetGame } = await import('../src/net.js');

setTimeout(() => { console.error('tes melewati 60 detik'); process.exit(1); }, 60000);
const { rooms, store, base, url, user } = await server(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const slow = (lag, Real) => class { // tunda dua arah, urutan tetap
  constructor(u) {
    this.l = lag; this.w = new Real(u); this.o = this.i = 0; const Q = { o: [], i: [] }; /* antrean: urutan paket tetap seperti WebSocket asli walau timernya dibulatkan */ const later = (k, f) => { const t = Math.max(this[k], performance.now() + this.l[0] / 2 + Math.random() * this.l[1]); this[k] = t; Q[k].push(f); setTimeout(() => Q[k].shift()(), t - performance.now()); }; this.later = later;
    this.w.onopen = (e) => this.onopen?.(e); this.w.onclose = (e) => later('i', () => this.onclose?.(e)); this.w.onerror = () => this.onerror?.(); this.w.onmessage = (e) => later('i', () => this.onmessage?.(e));
  }
  get readyState() { return this.w.readyState; } send(m) { this.later('o', () => this.w.readyState === 1 && this.w.send(m)); } close() { this.w.close(); }
};

class Player {
  constructor(name, l, me) {
    this.id = me.id; this.me = me; this.name = name; this.l = l; this.ev = {}; this.starts = 0; this.errs = [];
    this.net = new Net(url, { joined: (m) => (this.room = m.room), lobby: (m) => (this.lobby = m), err: (m) => this.errs.push(m.msg), gone: () => (this.gone = true), lost: () => (this.lost = true), pay: (m) => (this.pay = [...(this.pay || []), m]), s: (m) => this.g?.snap(m),
      start: (m) => { this.starts++; this.g = new NetGame(m, this.net, (k, ...a) => { this.ev[k] = (this.ev[k] || 0) + 1; if (k === 'end') this.rank = a[0].map((f) => `${f.name}:${f.kills}/${f.deaths}`); if (k === 'hit' && a[0] === this.g.player) this.dealt = (this.dealt || 0) + 1; }); this.g.boot(); } }, slow(l, me.Socket));
    let last = performance.now(), n = 0; this.max = 0;
    this.timer = setInterval(() => {
      const t = performance.now(), dt = (t - last) / 1000; last = t; const g = this.g; if (!g) return; const ox = g.player.x, oz = g.player.z;
      g.frame(dt, () => {
        const I = g.me.inp, e = g.f.filter((f) => f !== g.player && !f.dead).sort((a, b) => Math.hypot(a.x - g.me.x, a.z - g.me.z) - Math.hypot(b.x - g.me.x, b.z - g.me.z))[0]; I.mx = I.mz = 0; I.atk = false; I.skill = -1; I.roll = false; I.lock = g.me.cls === 'archer' || g.me.cls === 'mage' ? e?.id ?? -1 : -1; n++;
        const go = g.phase === 'enter' ? { x: 0, z: 0 } : e; if (!go) return; const dx = go.x - g.me.x, dz = go.z - g.me.z, d = Math.hypot(dx, dz) || 1; if (d > 2) { I.mx = dx / d; I.mz = dz / d; }
        if (g.phase === 'fight') { I.atk = d < (g.me.cls === 'archer' || g.me.cls === 'mage' ? 9 : 3); if (n % 90 === 0) I.skill = (n / 90) % 3; if (n % 230 === 0) I.roll = true; }
      }, () => {});
      if (!g.player.dead && !g.player.act) this.max = Math.max(this.max, Math.hypot(g.player.x - ox, g.player.z - oz) / Math.max(dt, 1 / 60));
    }, 1000 / 60);
  }
  stop() { clearInterval(this.timer); this.net.leave(); }
}

// akun: pemain dikenali dari cookie login; perlengkapan dibeli dan dipakai lewat database
const P = []; for (const [n, l] of [['Ayu', [10, 2]], ['Budi', [60, 10]], ['Citra', [120, 20]], ['Dodi', [200, 40]]]) P.push(new Player(n, l, await user(n)));
const own = async (p, cls, gear) => { const A = new Account(base, p.me.headers); await store.pay(p.id, 5000, 'tes'); assert.equal((await A.ask({ t: 'buy', cls, items: gear.map((s, i) => i * 6 + s) })).err, undefined); assert.equal((await A.ask({ t: 'wear', cls, gear })).err, undefined); };
await own(P[0], 'assassin', [3, 3, 3, 3, 3]); await own(P[1], 'tank', [1, 1, 1, 2, 2]); await own(P[3], 'assassin', [4, 4, 4, 4, 4]); // Dodi main Mage, jadi tetap Basic
P[0].net.open({ t: 'create', name: 'Palsu', gear: [2, 2, 2, 2, 2], cls: 'assassin' }); await wait(200); assert.match(P[0].room, /^[A-Z]{4}$/);
P[0].net.send({ t: 'start' }); await wait(100); assert.equal(P[0].starts, 0, 'tidak bisa mulai sendirian tanpa bot');
P[1].net.open({ t: 'join', room: 'zzzz', name: 'x' }); await wait(250); assert.equal(P[1].errs.length, 1, 'kode salah ditolak');
for (const p of P.slice(1)) { p.net.open({ t: 'join', room: P[0].room.toLowerCase(), name: 'Palsu', gear: [2, 2, 2, 2, 2], cls: { Budi: 'tank', Citra: 'archer' }[p.name] ?? 'bukan kelas' }); }
await wait(700); assert.deepEqual(P[0].lobby.players.map((p) => p.name).sort(), ['Ayu', 'Budi', 'Citra', 'Dodi'], 'nama dari akun, bukan dari pesan');
P[1].net.send({ t: 'start' }); await wait(200); assert.equal(P[0].starts, 0, 'hanya tuan rumah yang bisa mulai');
assert.equal(P[0].lobby.players.at(-1).cls, 'assassin', 'kelas ngawur ditolak'); P[3].net.send({ t: 'cls', cls: 'mage' }); await own(P[2], 'archer', [2, 2, 2, 2, 2]); P[3].net.send({ t: 'gear', gear: [3, 3, 3, 3, 3] }); const before = await Promise.all(P.map(async (p) => (await store.get(p.id)).cash)); await wait(200); P[0].net.send({ t: 'start' }); await wait(500); assert.ok(P.every((p) => p.starts === 1)); const room = rooms.get(P[0].room), G = room.g;
assert.deepEqual(P[3].g.f.map((f) => f.gear.join('')), P.map((p) => ({ Ayu: '33333', Budi: '11122', Citra: '22222' })[p.name] ?? '00000'), 'perlengkapan dari database, kiriman pemain diabaikan'); assert.deepEqual(P[1].g.f.map((f) => f.c), G.f.map((f) => f.c));

// putus di tengah pertandingan, lalu kembali
while (G.phase !== 'fight') await wait(50); await wait(5000); const c = P[2]; const kd = [G.f[c.g.me.id].kills, G.f[c.g.me.id].deaths]; c.net.ws.w.close(); for (let i = 0; !G.f[c.g.me.id].gone && i < 200; i++) await wait(5);
assert.ok(G.f[c.g.me.id].gone, 'badan hilang saat putus'); await wait(1500); assert.equal(c.starts, 2, 'sambung ulang otomatis'); assert.ok(!G.f[c.g.me.id].gone); assert.ok(G.f[c.g.me.id].kills >= kd[0] && G.f[c.g.me.id].deaths >= kd[1], 'skor tidak hilang');
while (room.g) await wait(100); await wait(900);

const truth = G.rank().map((f) => `${f.name}:${f.kills}/${f.deaths}`);
console.log('skor server ', truth.join('  '));
for (const p of P) { assert.deepEqual(p.rank, truth, `${p.name} skor akhir sama dengan server`); const s = p.g.stats; console.log(`${p.name.padEnd(8)} ping ${String(p.l[0]).padStart(3)}ms  koreksi rata2 ${(s.fix / s.n * 100).toFixed(1)}cm  maks ${s.fixMax.toFixed(2)}m  delay ${(p.g.delay * 1000).toFixed(0)}ms  pukulan kena ${p.dealt || 0}  event ${JSON.stringify(p.ev)}`); assert.ok(p.dealt > 0, `${p.name} bisa melukai`); assert.ok(s.fix / s.n < 0.08, 'prediksi mendekati server'); assert.equal(p.ev.end, 1); }
assert.equal(P[0].lobby.playing, false, 'kembali ke lobby');
assert.deepEqual(P.map((p) => p.g.player.cls), ['assassin', 'tank', 'archer', 'mage'], 'kelas pilihan sampai ke semua client'); assert.deepEqual(P[0].g.f.map((f) => f.cls), G.f.map((f) => f.cls));
assert.deepEqual(P[3].g.f.map((f) => [f.taken, f.pts]), G.f.map((f) => [f.taken, f.pts])); assert.equal(P[0].ev.rush, 1, 'menit akhir sampai ke client'); for (const p of P) assert.ok((p.ev.shot || 0) > 0, 'tembakan terlihat');
for (const [i, p] of P.entries()) {
  const f = G.f[p.g.player.id], bounty = p.pay[0].bounty, want = Math.round(480 * G.share(f)) + bounty; assert.ok(bounty >= 0 && bounty <= 100 && bounty % 25 === 0, 'hadiah buronan dibatasi');
  assert.equal(p.pay.length, 1, 'dibayar sekali'); assert.equal(p.pay[0].total, want, `${p.name} cash sesuai sumbangan`); assert.equal((await store.get(p.id)).cash, before[i] + want); assert.equal(p.pay[0].cash, before[i] + want);
} console.log('cash match  ', P.map((p) => `${p.name}:+${p.pay[0].total}`).join('  '));
// tuan rumah keluar: pindah ke pemain lain; semua keluar: room ditutup
P[0].stop(); await wait(300); assert.equal(P[1].lobby.me, 0); assert.equal(P[1].lobby.players.length, 3); for (const p of P.slice(1)) p.stop(); await wait(500); assert.equal(rooms.size, 0, 'room kosong dibuang');

// pesan rusak tidak menjatuhkan server
const w = new P[0].me.Socket(url); await new Promise((r) => (w.onopen = r)); w.send('bukan json'); w.send('null'); w.send('{"t":"join","room":{"toString":1}}'); w.send('{"t":"rejoin","room":{"toString":1}}'); w.send('{"t":"create","name":{"toString":1},"gear":{"length":5}}'); w.send('{"t":"bots","on":1}'); w.send('{"t":"start"}'); await wait(150); assert.equal(rooms.size, 1);
w.send('{"t":"i","e":1,"s":{"valueOf":1},"a":[]}'); for (const a of ['[[9,9,9e99]]', '[[null,1,1]]', '"x"', '[[1e9,-1e9,255]]', '[[1,2],[3]]']) w.send(`{"t":"i","e":1,"s":1,"v":1e99,"a":${a}}`); await wait(300); const bg = [...rooms.values()][0].g; assert.equal(bg.f.length, 8, 'bot mengisi slot kosong'); assert.ok(bg.f.every((f) => Number.isFinite(f.x) && Number.isFinite(f.z))); w.close();
console.log('semua cek online lolos'); process.exit(0);
