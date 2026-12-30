// Toko, perlengkapan, pindahan akun lama, dan pembagian cash, termasuk upaya curang lewat API.
// REAL_DB=1 node test/account.mjs menjalankannya di database dari .env, dalam transaksi yang dibatalkan di akhir.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { legacy } from '../server/legacy.js';
import { Room } from '../server/room.js';
import { Account } from '../src/net.js';
import { ITEM_COUNT, itemId, itemOf } from '../src/gear.js';
import { realDb, server } from './server.mjs';

setTimeout(() => { console.error('tes melewati 60 detik'); process.exit(1); }, 60000).unref();
// akun lama di SQLite: 5000 cash, dua item Assassins dan satu item Archer
const dir = mkdtempSync(join(tmpdir(), 'da-')), file = join(dir, 'lama.db'), KEY = '1'.repeat(32); { const d = new DatabaseSync(file);
  d.exec('CREATE TABLE player (id INTEGER PRIMARY KEY, key TEXT, cash INTEGER, gear TEXT); CREATE TABLE item (player INTEGER, item INTEGER)');
  d.prepare('INSERT INTO player VALUES (1, ?, 5000, ?)').run(createHash('sha256').update(KEY).digest('hex'), '[5,5,0,0,0]'); for (const i of [5, 11, 2025]) d.prepare('INSERT INTO item VALUES (1, ?)').run(i); d.close(); }
const uji = !!process.env.REAL_DB, tag = uji ? Date.now().toString(36).slice(-5) : '', S = await server({ start: 0, old: legacy(file), db: uji ? await realDb() : undefined }), { store } = S;
const sum = async () => (await store.q('SELECT count(*)::int AS n FROM account a WHERE cash <> (SELECT sum(delta) FROM ledger WHERE account = a.id)'))[0].n;
const SEMUA = (v) => Object.fromEntries(['assassin', 'tank', 'archer', 'mage'].map((c) => [c, v])), CURI = [2, 2, 2, 2, 2];
const u = await S.user(`Ayu${tag}`, 0), A = new Account(S.base, u.headers), id = u.id;

let r = await A.ask({ t: 'me' }); assert.deepEqual([r.code, r.cash, r.own, r.gear, r.role], [200, 0, SEMUA([]), SEMUA([0, 0, 0, 0, 0]), 'player']); assert.equal((await new Account(S.base).ask({ t: 'me' })).code, 401);
// beli dan pakai
assert.match((await A.ask({ t: 'buy', cls: 'assassin', items: [20] })).err, /Not enough/); await store.pay(id, 200, 'tes');
assert.match((await A.ask({ t: 'buy', cls: 'assassin', items: [27] })).err, /Not enough/); assert.match((await A.ask({ t: 'wear', cls: 'assassin', gear: CURI })).err, /do not own/);
r = await A.ask({ t: 'buy', cls: 'assassin', items: [20] }); assert.deepEqual([r.err, r.cash, r.own.assassin], [undefined, 50, [20]]);
r = await A.ask({ t: 'buy', cls: 'assassin', items: [20] }); assert.deepEqual([r.err, r.cash], [undefined, 50], 'tidak ditagih dua kali');
r = await A.ask({ t: 'wear', cls: 'assassin', gear: [0, 0, 0, 2, 0] }); assert.deepEqual(r.gear.assassin, [0, 0, 0, 2, 0]);
// pesan curang
for (const items of [[-1], [30], [1.5], ['13'], [], 'x', null, { length: 1 }, Array(ITEM_COUNT + 1).fill(1), [NaN]]) assert.match((await A.ask({ t: 'buy', cls: 'assassin', items })).err, /Unknown/);
r = await A.ask({ t: 'buy', cls: 'assassin', items: [27], id: 1, cash: 99999, role: 'admin' }); assert.deepEqual([r.cash, r.role], [50, 'player']);
for (const cls of [undefined, 'boss', '__proto__', 'constructor', ['tank'], 1]) { assert.match((await A.ask({ t: 'buy', cls, items: [6] })).err, /Unknown class/); assert.match((await A.ask({ t: 'wear', cls, gear: [0, 0, 0, 0, 0] })).err, /Unknown class/); }
// set: semua atau tidak sama sekali
r = await A.ask({ t: 'buy', cls: 'assassin', items: [4, 10, 16, 22, 28] }); assert.match(r.err, /Not enough/); assert.deepEqual([r.cash, r.own.assassin], [50, [20]]);
await store.pay(id, 1300, 'tes'); r = await A.ask({ t: 'buy', cls: 'assassin', items: [4, 10, 16, 22, 28, 28] }); assert.deepEqual([r.cash, r.own.assassin], [50, [4, 10, 16, 20, 22, 28]]);
// set khusus Berserker: nomor item lama tidak bergeser, kelas lain ditolak
for (let id = 0; id < ITEM_COUNT; id++) assert.equal(itemId(...itemOf(id)), id); assert.deepEqual([itemId(0, 5), itemId(4, 5), itemId(0, 6), itemId(4, 8), itemOf(29)], [5, 29, 30, 44, [4, 5]]);
{ const c = await S.user(`Cici${tag}`, 5000), C = new Account(S.base, c.headers), set = [45, 46, 47, 48, 49]; for (const cls of ['assassin', 'tank', 'mage']) assert.match((await C.ask({ t: 'buy', cls, items: [45] })).err, /Unknown item/); const q = await C.ask({ t: 'buy', cls: 'archer', items: set }); assert.deepEqual([q.err, q.own.archer], [undefined, set], 'set Archer hanya bisa dibeli kelas Archer'); assert.ok(q.cash < 5000); }
{ const d = await S.user(`Dewa${tag}`, 1300), D = new Account(S.base, d.headers), all = [40, 41, 42, 43, 44]; assert.match((await D.ask({ t: 'buy', cls: 'mage', items: [40] })).err, /Unknown item/); assert.match((await D.ask({ t: 'buy', cls: 'tank', items: [45] })).err, /Unknown item/);
  let q = await D.ask({ t: 'buy', cls: 'tank', items: all }); assert.deepEqual([q.err, q.cash, q.own.tank], [undefined, 0, all]); q = await D.ask({ t: 'wear', cls: 'tank', gear: [8, 8, 8, 8, 8] }); assert.deepEqual(q.gear.tank, [8, 8, 8, 8, 8]);
  q = await D.ask({ t: 'wear', cls: 'mage', gear: [8, 8, 8, 8, 8] }); assert.deepEqual(q.gear.mage ?? [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], 'kelas lain tidak bisa memakai'); assert.match((await D.ask({ t: 'wear', cls: 'tank', gear: [7, 8, 8, 8, 8] })).err, /do not own/); }
// permintaan bersamaan dari dua tab
// jual: setengah harga, hanya sekali, yang dipakai kembali ke Basic, Basic tidak bisa dijual, dan tidak bisa dipasang sambil dijual
{ const e = await S.user(`Jual${tag}`, 1000), E = new Account(S.base, e.headers), sell = (item, cls = 'assassin') => E.ask({ t: 'sell', cls, item }); await E.ask({ t: 'buy', cls: 'assassin', items: [25, 1] }); await E.ask({ t: 'wear', cls: 'assassin', gear: [1, 0, 0, 0, 1] });
  assert.match((await sell(0)).err, /no value/); assert.match((await sell(24)).err, /no value/); for (const x of [-1, 1.5, '25', null, [25], 999]) assert.match((await sell(x)).err, /Unknown item/); assert.match((await sell(25, '__proto__')).err, /Unknown class/); assert.match((await sell(25, 'tank')).err, /do not own/); assert.match((await sell(2)).err, /do not own/);
  const two = await Promise.all([1, 2, 3].map(() => new Account(S.base, e.headers).ask({ t: 'sell', cls: 'assassin', item: 25 }))); assert.equal(two.filter((q) => !q.err).length, 1, 'tidak bisa dijual dua kali'); const q = await store.get(e.id); assert.deepEqual([q.cash, q.own.assassin, q.gear.assassin], [600, [1], [1, 0, 0, 0, 0]]);
  await Promise.all([new Account(S.base, e.headers).ask({ t: 'sell', cls: 'assassin', item: 1 }), new Account(S.base, e.headers).ask({ t: 'wear', cls: 'assassin', gear: [1, 0, 0, 0, 0] })]); const z = await store.get(e.id); assert.deepEqual([z.cash, z.own.assassin, z.gear.assassin], [700, [], [0, 0, 0, 0, 0]]); }
{ const b = await S.user(`Budi${tag}`, 200), two = await Promise.all([[1], [20], [1], [20]].map((items) => new Account(S.base, b.headers).ask({ t: 'buy', cls: 'assassin', items }))), now = await store.get(b.id); assert.equal(two.some((q) => q.err), true, 'cash 200 tidak bisa dipakai dua kali'); assert.ok(now.own.assassin.length === 1 && now.cash === (now.own.assassin[0] === 1 ? 0 : 50)); }
// tiap kelas punya item dan perlengkapan sendiri, cash satu
{ const c = await S.user(`Citra${tag}`, 900), C = new Account(S.base, c.headers); let q = await C.ask({ t: 'buy', cls: 'archer', items: [25] }); assert.deepEqual([q.cash, q.own], [500, { ...SEMUA([]), archer: [25] }]);
  assert.match((await C.ask({ t: 'wear', cls: 'mage', gear: [0, 0, 0, 0, 1] })).err, /do not own/, 'item Archer tidak bisa dipakai Mage');
  q = await C.ask({ t: 'wear', cls: 'archer', gear: [0, 0, 0, 0, 1] }); assert.deepEqual(q.gear, { ...SEMUA([0, 0, 0, 0, 0]), archer: [0, 0, 0, 0, 1] }); }
// hadiah yang sama dikirim ulang, berurutan maupun bersamaan, hanya masuk sekali
assert.equal(await store.pay(id, 70, 'tes', `ref${tag}`), 120); assert.equal(await store.pay(id, 70, 'tes', `ref${tag}`), 120); assert.equal(await store.pay(id, 0, 'tes'), 120);
await Promise.all([1, 2, 3, 4].map(() => store.pay(id, 5, 'tes', `ref2${tag}`))); assert.equal((await store.get(id)).cash, 125);
// akun lama di browser pindah ke akun pertama yang login, sekali saja, dan ditambah ke cash yang sudah ada
{ const d = await S.user(`Dodi${tag}`, 30), e = await S.user(`Eka${tag}`, 0); assert.equal(await store.tx((t) => store.claim(t, d.id, 'x')), null); assert.deepEqual(await store.tx((t) => store.claim(t, d.id, KEY)), { cash: 5030, items: 3 });
  assert.deepEqual(await store.get(d.id), { id: d.id, name: `Dodi${tag}`, role: 'player', cash: 5030, own: { ...SEMUA([]), assassin: [5, 11], archer: [25] }, gear: { ...SEMUA([0, 0, 0, 0, 0]), assassin: [5, 5, 0, 0, 0] } });
  for (const q of [d, e]) assert.equal(await store.tx((t) => store.claim(t, q.id, KEY)), null, 'tidak bisa dipindahkan dua kali'); }
assert.equal(await sum(), 0, 'saldo selalu sama dengan jumlah riwayat');

// pembagian cash
const seat = (n, acc, o) => ({ id: n, acc: acc && +acc, ws: { readyState: 1, send(m) { this.m = JSON.parse(m); } }, own: 0, ...o });
const pay = async (seats, worth, { bots = [], raid, win, hp = 0, played = 1 } = {}) => {
  const room = Object.assign(Object.create(Room.prototype), { code: 'TEST', mode: raid ? 'raid' : 'dm', raid, store: { pay: async (id, n) => n }, seats, fought: played * 600, length: 600, roster: [...worth.map(() => ({ player: true })), ...bots.map(() => ({}))] }), f = [...worth, ...bots].map((w, i) => ({ id: i, w })), boss = { boss: true, hp, c: { hp: 1 } };
  room.g = { f: raid ? [...f, boss] : f, boss, win, worth: (q) => q.w }; await room.pay(); return seats.map((s) => s.ws?.m?.total ?? null);
};
assert.deepEqual(await pay([seat(0, '3'), seat(1, '4')], [300, 100]), [180, 60], 'hadiah 240 dibagi 75% dan 25%');
assert.deepEqual(await pay([seat(0, '3'), seat(1, '4'), seat(2, '5')], [500, 500, 0]), [180, 180, 0], 'sumbangan sama, cash sama; tanpa sumbangan, tanpa cash');
assert.deepEqual(await pay([seat(0, '3')], [100], { bots: [100, 100, 100] }), [75], 'porsi bot hangus');
assert.deepEqual(await pay([seat(0, '3'), seat(1, '4')], [300, 100], { played: 0.05 }), [9, 3], 'match yang bubar cepat hampir tidak membayar');
assert.deepEqual(await pay([seat(0, '3')], [100, 100]), [120], 'yang keluar kehilangan bagiannya');
assert.deepEqual(await pay([seat(0, '3', { own: 900 }), seat(1, '3')], [900, 0]), [0, null], 'dua tab satu akun');
assert.deepEqual(await pay([seat(0, '3', { own: 900 }), seat(1, '3'), seat(2, '4')], [1000, 0, 100]), [120, null, 120], 'menyerang akun sendiri tidak dihitung');
assert.deepEqual(await pay([seat(0, null), seat(1, '4')], [300, 100]), [null, 60], 'tanpa akun tidak dibayar');
assert.deepEqual(await pay([seat(0, '3'), seat(1, '4')], [600, 200], { raid: true, win: true, bots: [100, 100] }), [180, 60], 'raid menang');
assert.deepEqual(await pay([seat(0, '3'), seat(1, '4')], [600, 200], { raid: true, win: false, hp: 0.5, bots: [100, 100] }), [36, 12], 'raid kalah dibayar sesuai darah boss');
{ const s = [seat(0, '3'), seat(1, '3'), seat(2, '4')], room = Object.assign(Object.create(Room.prototype), { seats: s }); room.selfHit({ id: 0 }, { id: 1 }, 50); room.selfHit({ id: 0 }, { id: 2 }, 70); room.selfHit({ id: 0 }, { id: 3 }, 90); assert.equal(s[0].own, 50); }

rmSync(dir, { recursive: true }); console.log('semua cek toko dan cash lolos'); process.exit(0);
