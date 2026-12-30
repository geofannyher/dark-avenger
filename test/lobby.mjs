// Room publik: daftar, Public/Private, host yang mulai, dan mengeluarkan pemain.
import assert from 'node:assert/strict';
import { Net } from '../src/net.js';
import { server } from './server.mjs';

setTimeout(() => { console.error('tes melewati 60 detik'); process.exit(1); }, 60000).unref();
const S = await server(), { rooms, base, url, user } = S, wait = (ms) => new Promise((r) => setTimeout(r, ms));
class P { constructor(u) { this.u = u; this.errs = []; this.said = []; this.net = new Net(url, { lobby: (m) => (this.l = m), start: () => (this.on = true), chat: (m) => this.said.push(m.text), err: (m) => this.errs.push(m.msg), lost() {} }, u.Socket); } async go(m) { this.l = null; this.net.open(m); await wait(150); return this; } async say(m) { this.net.send(m); await wait(80); } get room() { return rooms.get(this.l.room); } }
const [a, b, c, d] = await Promise.all(['Ayu', 'Budi', 'Citra', 'Dodi'].map(async (n) => new P(await user(n)))), list = async (h = a.u.headers) => { const r = await fetch(`${base}/api/rooms`, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: '{}' }); return r.status === 200 ? (await r.json()).rooms : r.status; };
assert.equal(await list({}), 401); assert.deepEqual(await list(), []);

// private tidak terlihat; host saja yang bisa membukanya
await a.go({ t: 'create', mode: 'dm' }); assert.deepEqual([a.l.open, a.l.made], [false, true]); assert.deepEqual(await list(), []); await b.go({ t: 'join', room: a.l.room }); await b.say({ t: 'open', on: true }); assert.equal(a.l.open, false);
await a.say({ t: 'open', on: true }); assert.deepEqual(await list(), [{ room: a.l.room, mode: 'dm', host: 'Ayu', n: 2, max: 8, playing: false, left: 0 }]); await a.say({ t: 'open', on: false }); assert.deepEqual(await list(), []); await a.say({ t: 'open', on: true });
// Find match masuk ke room yang sama
await wait(300); await c.go({ t: 'quick', mode: 'dm' }); assert.equal(c.l.room, a.l.room);
// satu akun satu room publik
const a2 = new P(a.u); await a2.go({ t: 'create', mode: 'raid', open: true }); assert.match(a2.errs[0], /already have/); await a2.go({ t: 'create', mode: 'raid' }); await a2.say({ t: 'open', on: true }); assert.equal(a2.l.open, false); assert.match(a2.said[0], /already have/); a2.net.leave();
// mengeluarkan pemain: hanya host, bukan diri sendiri, dan tidak bisa masuk lagi
await b.say({ t: 'kick', name: 'Citra' }); await a.say({ t: 'kick', name: 'Ayu' }); assert.equal(a.l.players.length, 3); await a.say({ t: 'kick', name: 'Citra' }); assert.deepEqual(a.l.players.map((p) => p.name), ['Ayu', 'Budi']); assert.match(c.errs[0], /removed you/); const code = a.l.room;
await c.go({ t: 'join', room: code }); assert.match(c.errs[1], /removed you/); await c.go({ t: 'quick', mode: 'dm' }); assert.notEqual(c.l.room, code); c.net.leave();
// tidak ada hitung mundur: room menunggu sampai host menekan Start
const R = a.room; await wait(400); await b.say({ t: 'start' }); assert.equal(a.on, undefined); assert.equal(R.g, null); assert.ok(!('auto' in a.l)); await a.say({ t: 'start' }); await wait(100); assert.ok(a.on && b.on);
assert.equal(R.g.f.length, 8, 'slot kosong diisi bot');
const [row] = await list(); assert.ok(row.playing && row.left > 0); await d.go({ t: 'join', room: code }); assert.equal(d.l.playing, true); assert.equal(d.on, undefined);
// host pergi: room pindah ke pemain berikutnya, kosong berarti hilang dari daftar
R.finish(); await wait(80); a.net.leave(); await wait(120); assert.equal((await list())[0].host, 'Budi'); b.net.leave(); d.net.leave(); await wait(150); assert.deepEqual(await list(), []); assert.equal(rooms.size, 0);
// 3v3 publik: tim dibagi rata, host mulai dengan bot
await a.go({ t: 'create', mode: 'team', open: true }); await b.go({ t: 'join', room: a.l.room }); assert.deepEqual(a.l.players.map((p) => p.team).sort(), [0, 1]); a.on = false; await b.say({ t: 'start' }); assert.equal(a.on, false); await a.say({ t: 'start' }); assert.equal(a.on, true);
console.log('room publik: ok'); process.exit(0);
