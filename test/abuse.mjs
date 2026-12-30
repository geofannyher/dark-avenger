// Pemain iseng: menebak sandi serentak, spam akun, banjir koneksi, menebak kode room, dan pesan rusak.
import assert from 'node:assert/strict';
import { home } from '../server/api.js';
import { posing } from '../server/store.js';
import { server, socket } from './server.mjs';

setTimeout(() => { console.error('tes melewati 60 detik'); process.exit(1); }, 60000).unref();
const S = await server(), { base, url, rooms, user } = S, wait = (ms) => new Promise((r) => setTimeout(r, ms)), many = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
const call = async (path, m, ip) => { const r = await fetch(`${base}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify(m) }); await r.text(); return r.status; }, n = (l, c) => l.filter((x) => x === c).length;

// batas berlaku juga untuk permintaan serentak
await S.store.register({ name: 'Korban', pass: 'kata-sandi-uji' }); assert.equal(n(await many(25, (i) => call('login', { name: 'Korban', pass: `salah-${i}` }, '10.1.0.1')), 400), 8);
assert.equal(n(await many(20, (i) => call('register', { name: `spam${i}`, pass: 'kata-sandi-uji' }, '10.1.0.2')), 200), 10);
for (const x of ['x0tiss', 'xotiss_', 'X_otiss1', 'Admin_7', 'adm1n', 'theadmin', 'GM', 'Support1']) assert.ok(posing(x), x); for (const x of ['Ayu_1', 'badminton', 'Devina', 'Gema', 'Modesta', 'Raka99', 'Ownerless']) assert.ok(!posing(x), x);
assert.equal(home('2001:DB8:1:2:3::9'), home('2001:db8:1:2::1')); assert.notEqual(home('2001:db8:1:2::1'), home('2001:db8:1:3::1')); assert.equal(home('::ffff:10.0.0.1'), '10.0.0.1'); assert.equal(home('::1'), '0:0:0:0');

// koneksi per akun dan tebakan kode
const a = await user('Iseng'), open = () => new Promise((ok) => { const w = new a.Socket(url); w.got = []; w.onmessage = (e) => w.got.push(JSON.parse(e.data)); w.onopen = () => ok(w); w.onerror = () => ok(null); }), W = (await many(20, open)).filter(Boolean); assert.equal(W.length, 6); for (const w of W.slice(1)) w.close();
const w = W[0]; for (let i = 0; i < 60; i++) { w.send('{"t":"join","room":"AAAA"}'); if (i % 15 === 14) await wait(1050); } await wait(100); assert.equal(w.got.filter((m) => /not found/.test(m.msg)).length, 15); assert.match(w.got.at(-1).msg, /Too many wrong codes/); await wait(1000);

// pesan rusak dan kesalahan di satu room tidak menjatuhkan server
w.send('{"t":"create","mode":{"a":1},"cls":["x"]}'); w.send('{"t":"bots","on":1}'); w.send('{"t":"start"}'); await wait(300); const st = w.got.find((m) => m.t === 'start'); assert.ok(st);
for (const m of [{ s: 2 ** 53 - 2, a: [[1, 1, 1]] }, { s: 1, a: [[1e308, -1e308, 2 ** 31, 1e300], [null, 1, 1]], v: 1e308 }, { s: -5, a: { length: 3 } }]) w.send(JSON.stringify({ t: 'i', e: st.epoch, ...m })); for (const m of ['[]', 'null', '{"t":{}}', '{"t":"i","s":0,"a":null}', '{"t":"cls","cls":"__proto__"}', '{']) w.send(m); await wait(200);
assert.ok(w.got.at(-1).t === 's' && w.got.at(-1).f.every((f) => Number.isFinite(f[0]) && Number.isFinite(f[1])));
const err = console.error; let log = 0; console.error = () => log++; const [r] = rooms.values(); r.g.update = () => { throw new Error('uji'); }; await wait(100); console.error = err; assert.equal(log, 1); assert.equal(rooms.size, 0); assert.equal(w.got.at(-1).t, 'gone'); w.send('{"t":"create"}'); await wait(100); assert.equal(rooms.size, 1);
console.log('tahan orang iseng: ok'); process.exit(0);
