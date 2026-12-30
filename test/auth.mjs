// Daftar, login, sesi, halaman admin, dan blokir akun, termasuk upaya menembusnya.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { Net, NetGame } from '../src/net.js';
import { Limit } from '../server/api.js';
import { server, socket } from './server.mjs';

setTimeout(() => { console.error('tes melewati 60 detik'); process.exit(1); }, 60000).unref();
const S = await server(), { store, base, url, rooms } = S, wait = (ms) => new Promise((r) => setTimeout(r, ms)), PASS = 'kata-sandi-uji';
let ip = 0; const from = () => ({ 'cf-connecting-ip': `10.0.${ip >> 8}.${ip++ & 255}` }); // tiap permintaan dari alamat berbeda, kecuali saat batasnya diuji
const call = async (path, m, headers = {}) => { const r = await fetch(`${base}/api/${path}`, { method: m ? 'POST' : 'GET', headers: { ...from(), ...(m && { 'content-type': 'application/json' }), ...headers }, body: m && JSON.stringify(m) }); return { code: r.status, set: r.headers.get('set-cookie'), ...(await r.json()) }; };
const jar = (r) => ({ cookie: r.set.split(';')[0] }), reg = (name, pass = PASS, h) => call('register', { name, pass }, h), log = (name, pass = PASS, h) => call('login', { name, pass }, h);

// daftar
const ayu = await reg('Ayu_1'); assert.deepEqual([ayu.code, ayu.name, ayu.role, ayu.cash], [200, 'Ayu_1', 'player', 500]); assert.ok(!('pass' in ayu)); assert.match(ayu.set, /^da_session=[\w-]{43}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=\d+$/); const A = jar(ayu);
assert.match((await reg('budi', PASS, { 'x-forwarded-proto': 'https' })).set, /; Secure$/);
for (const n of ['Ayu_1', 'ayu_1', 'AYU_1']) assert.deepEqual([(await reg(n)).err], ['That username is taken.'], 'username unik tanpa membedakan huruf besar');
{ const two = await Promise.all(['Kembar', 'kembar', 'KEMBAR'].map((n) => reg(n))); assert.equal(two.filter((r) => r.code === 200).length, 1, 'pendaftaran bersamaan tetap satu pemenang'); }
for (const n of ['ab', 'a'.repeat(13), 'a b', '<b>x', 'ayu-1', 'ａｙｕ', '', null, 5, ['Ayu'], { a: 1 }]) assert.match((await reg(n)).err, /3 to 12 letters/); for (const n of ['xotiss', 'XOTISS', 'Admin']) assert.match((await reg(n)).err, /taken/, 'nama admin tidak bisa didaftarkan');
for (const p of ['pendek', '', null, 12345678]) assert.match((await reg('Citra', p)).err, /at least 8/); assert.match((await reg('Citra', 'x'.repeat(129))).err, /too long/); assert.match((await reg('Citra_abc', 'citra_ABC')).err, /cannot be your username/);
assert.equal((await call('register', { name: 'Citra', pass: PASS, role: 'admin', cash: 1e9 })).role, 'player'); { const [r] = await store.q("SELECT pass, role, cash FROM account WHERE username = 'Citra'"); assert.match(r.pass, /^scrypt\$32768\$8\$3\$/); assert.deepEqual([r.role, r.cash], ['player', 500]); }

// login dan sesi
for (const [n, p] of [['Ayu_1', 'salah-salah'], ['TidakAda', PASS], ["' OR 1=1 --", PASS], [null, null], ['Ayu_1', { a: 1 }]]) { const r = await log(n, p); assert.deepEqual([r.code, r.err, r.set], [400, 'Wrong username or password.', null]); }
const lagi = await log('ayu_1'); assert.equal(lagi.name, 'Ayu_1'); assert.equal((await call('me', null, jar(lagi))).name, 'Ayu_1'); assert.notEqual(lagi.set, ayu.set);
for (const c of [{}, { cookie: 'da_session=' }, { cookie: `da_session=${'a'.repeat(43)}` }, { cookie: "da_session=' OR 1=1" }]) assert.equal((await call('me', null, c)).code, 401);
{ const [r] = await store.q("SELECT count(*)::int AS n FROM session WHERE token = $1", [A.cookie.split('=')[1]]); assert.equal(r.n, 0, 'token sesi hanya disimpan sebagai hash'); }
const out = await call('logout', {}, jar(lagi)); assert.match(out.set, /Max-Age=0/); assert.equal((await call('me', null, jar(lagi))).code, 401); assert.equal((await call('ping', {}, jar(lagi))).code, 401); assert.ok(!S.live.who().has(ayu.id), 'log out langsung tidak online'); assert.equal((await call('me', null, A)).code, 200, 'sesi lain tetap hidup');
await store.q("UPDATE session SET expires_at = now() - interval '1 second' WHERE account = (SELECT id FROM account WHERE username = 'Citra')"); { const c = jar(await log('Citra')); assert.equal((await call('me', null, c)).code, 200); const [r] = await store.q("SELECT count(*)::int AS n FROM session s JOIN account a ON a.id = s.account WHERE a.username = 'Citra'"); assert.equal(r.n, 1, 'sesi basi dibuang'); }

// situs lain, isi rusak, dan batas percobaan
assert.equal((await call('buy', { cls: 'tank', items: [25] }, { ...A, origin: 'https://jahat.example' })).code, 403); assert.equal((await call('buy', { cls: 'tank', items: [25] }, { ...A, 'content-type': 'text/plain' })).code, 415); assert.equal((await call('me', null, A)).cash, 500);
assert.equal((await fetch(`${base}/api/login`, { method: 'POST', headers: { ...from(), 'content-type': 'application/json' }, body: '[1' })).status, 400); assert.equal((await call('login', { name: 'x'.repeat(5000) })).code, 413); for (const p of ['constructor', 'admin/__proto__', 'me/']) assert.equal((await call(p, null, A)).code, 404);
{ const h = { 'cf-connecting-ip': '9.9.9.9' }; for (let i = 0; i < 8; i++) assert.equal((await log('budi', 'salah-salah', h)).code, 400); assert.equal((await log('budi', PASS, h)).code, 429, 'password benar pun ditahan setelah 8 kali salah'); assert.equal((await log('budi')).code, 200, 'dari alamat lain tetap bisa'); }
{ const l = new Limit(2, 30); assert.deepEqual([l.hit('a'), l.hit('a'), l.hit('a'), l.hit('b')], [true, true, false, true]); await wait(40); assert.equal(l.hit('a'), true); }

// admin
const boss = await store.register({ name: 'xotiss', pass: PASS }, { force: true, role: 'admin' }), X = jar(await log('xotiss')); assert.equal((await call('me', null, X)).role, 'admin');
const id = Object.fromEntries((await store.q('SELECT id, username FROM account')).map((r) => [r.username, r.id]));
for (const [p, m] of [['admin/stats'], ['admin/players'], [`admin/history?id=${id.budi}`], ['admin/cash', { id: id.Ayu_1, cash: 1e6 }], ['admin/ban', { id: id.budi }], ['admin/unban', { id: id.budi }]]) { assert.equal((await call(p, m, A)).code, 404, 'pemain biasa'); assert.equal((await call(p, m)).code, 401, 'tanpa login'); }
{ const r = await call('admin/stats', null, X); assert.deepEqual([r.total, r.fresh, r.banned, r.playing], [5, 5, 0, 0]); assert.ok(r.online >= 2); }
{ const r = await call('admin/players?find=AYU', null, X); assert.deepEqual([r.total, r.rows[0].name, r.rows[0].status, r.rows[0].cash], [1, 'Ayu_1', 'home', 500]); assert.ok(!JSON.stringify(r).includes('scrypt')); assert.equal((await call('admin/players?find=_1', null, X)).total, 1); assert.equal((await call('admin/players?sort=cash&page=9', null, X)).rows.length, 0); }
{ const r = await call('admin/cash', { id: id.Ayu_1, cash: 9000 }, X); assert.equal(r.cash, 9000); assert.equal((await call('me', null, A)).cash, 9000); const h = await call(`admin/history?id=${id.Ayu_1}`, null, X); assert.deepEqual([h.rows[0].delta, h.rows[0].why, h.rows[0].admin], [8500, 'Balance edited', 'xotiss']); assert.equal((await call('buy', { cls: 'tank', items: [25] }, A)).cash, 8600); assert.match((await call(`admin/history?id=${id.Ayu_1}`, null, X)).rows[0].why, /^Bought \w+ .+ \(Berserker\)$/); }
for (const cash of [-1, 1.5, '10', null, 2e9, NaN]) assert.match((await call('admin/cash', { id: id.Ayu_1, cash }, X)).err, /whole number/); assert.equal((await call('admin/cash', { id: 9999, cash: 1 }, X)).err, 'Player not found.'); assert.equal((await call('admin/cash', { id: 'x', cash: 1 }, X)).code, 400);
assert.match((await call('admin/ban', { id: boss.id, reason: 'x' }, X)).err, /cannot be banned/);

// WebSocket hanya untuk yang login; pemain yang diblokir langsung keluar dari pertandingan dan tidak dibayar
const refused = (h) => new Promise((ok) => { const w = new WebSocket(url, { headers: h }); w.onopen = () => { w.close(); ok(false); }; w.onerror = () => ok(true); });
assert.ok(await refused({})); assert.ok(await refused({ cookie: `da_session=${'b'.repeat(43)}` })); assert.ok(await refused({ ...A, origin: 'https://jahat.example' })); assert.equal(await refused({ ...A, origin: base }), false);
const play = (h) => { const p = {}; p.net = new Net(url, { joined: (m) => (p.room = m.room), lobby: (m) => (p.lobby = m), err: (m) => (p.err = m.msg), gone() {}, lost: () => (p.lost = true), banned: (r) => (p.banned = r), pay: (m) => (p.pay = m), s: (m) => p.g?.snap(m), start: (m) => { p.g = new NetGame(m, p.net, () => {}); p.g.boot(); } }, socket(h.cookie)); return p; };
const a = play(A), b = play(jar(await log('budi'))); a.net.open({ t: 'create', mode: 'raid' }); await wait(200); b.net.open({ t: 'join', room: a.room }); await wait(200); assert.deepEqual(a.lobby.players.map((p) => p.name), ['Ayu_1', 'budi']); a.net.send({ t: 'start' }); await wait(300); assert.ok(a.g && b.g);
{ const r = await call('admin/players?show=online', null, X), s = Object.fromEntries(r.rows.map((q) => [q.name, q.status])); assert.deepEqual([s.Ayu_1, s.budi], ['match', 'match']); assert.equal((await call('admin/stats', null, X)).playing, 2); }
const B2 = jar(await log('budi')); assert.equal((await call('admin/ban', { id: id.budi, reason: '  speed   hack ' }, X)).reason, 'speed hack'); await wait(300); assert.equal(b.banned, 'speed hack'); assert.equal(b.lost, undefined); assert.equal((await call('me', null, B2)).code, 401, 'semua sesi mati'); assert.ok(await refused(B2)); assert.equal((await call('ping', {}, B2)).code, 401);
{ const r = rooms.get(a.room); assert.equal(r.seats.length, 1); assert.ok(r.g.f[1].gone); assert.equal(a.net.ws.readyState, 1, 'pemain lain tidak terganggu'); r.g.finish(true); await wait(300); assert.ok(a.pay); assert.equal(b.pay, undefined); }
{ const r = await log('budi'); assert.deepEqual([r.code, r.err, r.set], [403, 'This account is banned. Reason: speed hack', null]); assert.equal((await log('budi', 'salah-salah')).err, 'Wrong username or password.', 'status blokir hanya terlihat dengan password benar'); assert.equal((await call('admin/players?show=banned', null, X)).rows[0].reason, 'speed hack'); }
await call('admin/unban', { id: id.budi }, X); assert.equal((await log('budi')).code, 200);

// teman: harus diterima dulu, statistik hanya untuk teman; match raid di atas sudah tercatat
{ const B = jar(await log('budi')), st = (h, i) => call('friends/stats', { id: i }, h), add = (h, name) => call('friends/add', { name }, h);
  assert.match((await add(A, 'tidak_ada')).err, /No player/); assert.match((await add(A, 'ayu_1')).err, /own/); assert.equal((await add(A, 'BUDI')).sent[0].name, 'budi'); await add(A, 'budi'); await call('friends/accept', { id: id.budi }, A);
  assert.equal((await st(B, id.Ayu_1)).code, 404, 'belum diterima'); const r = await call('friends/accept', { id: id.Ayu_1 }, B); assert.deepEqual(r.friends.map((f) => f.name), ['Ayu_1']);
  const s = await st(B, id.Ayu_1); assert.deepEqual([s.rows.length, s.rows[0].mode, s.rows[0].games], [1, 'raid', 1]); assert.equal((await st(A)).rows[0].games, 1); assert.equal((await st(A, boss.id)).code, 404);
  await call('friends/remove', { id: id.budi }, A); assert.equal((await st(B, id.Ayu_1)).code, 404); await add(A, 'budi'); assert.equal((await add(B, 'Ayu_1')).friends.length, 1, 'saling ajak langsung berteman'); }

// undang teman ke room: hanya dari dalam room, hanya ke teman yang online
{ const B = jar(await log('budi')), c = play(A), inv = (h, i) => call('friends/invite', { id: i }, h), got = async () => (await call('ping', {}, B)).invites; await call('me', null, B); await call('friends/add', { name: 'budi' }, A);
  await wait(100); a.net.leave(); await wait(100); assert.match((await inv(A, id.budi)).err, /room first/); c.net.open({ t: 'create', mode: 'team' }); await wait(300); assert.match((await inv(A, id.budi)).msg, /sent to budi/); assert.equal((await inv(A, boss.id)).code, 404);
  const [i] = await got(); assert.deepEqual([i.name, i.room, i.mode], ['Ayu_1', c.room, 'team']); c.net.leave(); await wait(150); assert.deepEqual(await got(), [], 'undangan hilang saat room bubar'); }

// berita dan hadiah: penanda di ping berubah, cash masuk sekali, yang tidak menerima hadiah tidak melihat beritanya
{ const B = jar(await log('budi')), box = (h) => call('news', {}, h), post = (m, h = X) => call('admin/news', m, h), v = async (h) => (await call('ping', {}, h)).v, cash = async (h) => (await call('me', null, h)).cash; assert.equal((await post({ title: 'x' }, A)).code, 404); assert.equal((await call('admin/news', null, A)).code, 404); assert.equal((await call('admin/news/delete', { id: 1 }, A)).code, 404);
  const old = await box(A); assert.deepEqual([old.news.length, old.news[0].cash, old.news[0].fresh], [1, 8500, true], 'cash dari admin dikabarkan'); assert.equal((await box(B)).news.length, 0); await call('news/read', { id: 2 ** 31 - 1 }, A); assert.equal((await box(A)).news[0].fresh, false);
  const v0 = [await v(A), await v(B)], c0 = [await cash(A), await cash(B)], r = await post({ title: ' Weekend\n event ', body: '<b>Hi</b>\n\n\n\nall\u0000', cash: 250 }); assert.equal(r.paid, (await store.q('SELECT count(*)::int AS n FROM account WHERE banned_at IS NULL'))[0].n); assert.deepEqual([await cash(A), await cash(B)], [c0[0] + 250, c0[1] + 250]); assert.notEqual(await v(A), v0[0]);
  const n = await box(A); assert.deepEqual([n.news[0].title, n.news[0].body, n.news[0].cash, n.news[0].fresh, n.cash], ['Weekend event', '<b>Hi</b>\n\nall', 250, true, c0[0] + 250]); assert.equal((await call(`admin/history?id=${id.budi}`, null, X)).rows[0].why, 'Gift sent with news');
  const b1 = await v(B), a1 = await v(A); await post({ title: 'Only you', cash: 10, to: 'AYU_1' }); assert.equal(await v(B), b1); assert.notEqual(await v(A), a1); assert.equal((await box(B)).news.length, 1); assert.equal((await box(A)).news[0].title, 'Only you'); assert.equal(await cash(B), c0[1] + 250);
  const N = jar(await reg('Baru_1')); assert.equal((await box(N)).news.length, 0, 'akun baru tidak menerima hadiah lama'); await post({ title: 'Patch notes' }); assert.equal((await box(N)).news[0].title, 'Patch notes');
  for (const m of [{ title: '' }, { title: 5 }, { title: 'x', cash: -1 }, { title: 'x', cash: 1.5 }, { title: 'x', cash: 2e6 }, { title: 'x', to: 'tidak_ada' }, { title: 'x', to: { a: 1 } }]) assert.equal((await post(m)).code, 400); const [last] = (await call('admin/news', null, X)).rows; assert.equal(last.title, 'Patch notes'); await call('admin/news/delete', { id: last.id }, X); assert.equal((await box(N)).news.length, 0); }

// chat di room sebelum pertandingan mulai
{ const B = jar(await log('budi')), p = play(A), q = play(B), got = []; q.net.on.chat = (m) => got.push(m); p.net.open({ t: 'create', mode: 'dm' }); await wait(250); q.net.open({ t: 'join', room: p.room }); await wait(250); p.net.send({ t: 'chat', text: ' halo\n semua ' }); await wait(150); assert.deepEqual(got.map((m) => [m.name, m.text]), [['Ayu_1', 'halo semua']]); p.net.leave(); q.net.leave(); await wait(100); }

// halaman admin: tanpa data, tidak bisa dibingkai situs lain
{ const r = await fetch(`${base}/xotiss-admin`), t = await r.text(), n = /script-src 'nonce-([^']+)'/.exec(r.headers.get('content-security-policy'))[1]; assert.equal(r.status, 200); assert.equal(r.headers.get('x-frame-options'), 'DENY'); assert.ok(t.includes(`nonce="${n}"`) && !t.includes('NONCE')); }
// database mati: jawabannya 503, server tetap hidup
{ const q = store.db.query; store.db.query = async () => { throw new Error('mati'); }; const e = console.error; console.error = () => {}; for (const h of [A, {}]) assert.equal((await call('me', null, h)).code, 503); assert.ok(await refused(A)); console.error = e; store.db.query = q; assert.equal((await call('me', null, A)).code, 200); }
// skrip admin: password salah ulang ditolak
{ const run = (input) => new Promise((ok) => { const c = spawn('node', ['server/admin.mjs', 'xotiss'], { env: { ...process.env, DATABASE_URL: 'memory:' } }); let o = ''; c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); c.on('close', (code) => ok([code, o])); c.stdin.end(input); }); const [x, y, z] = await Promise.all([run(`${PASS}\n${PASS}\n`), run(`${PASS}\nbeda-beda-1\n`), run('pendek\n')]); assert.equal(x[0], 0, x[1]); assert.ok(!x[1].includes(PASS)); assert.equal(y[0], 1); assert.match(y[1], /not the same/); assert.match(z[1], /at least 8/); }
console.log('semua cek login dan admin lolos'); process.exit(0);
