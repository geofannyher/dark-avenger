// Server lengkap dengan database sekali pakai di memori, untuk semua tes online.
import { createServer } from 'node:http';
import pg from 'pg';
import { openDb, pgConfig } from '../server/db.js';
import { Store } from '../server/store.js';
import { attach } from '../server/ws.js';
import { cleanGears } from '../src/gear.js';

export async function server({ start, old, db } = {}) {
  const store = new Store(db ?? (await openDb('memory:')), { start, old }); await store.ready(); let handle; const http = createServer(async (q, r) => { if (!(await handle(q, r))) r.writeHead(404).end(); }), hub = attach(http, store); handle = hub.handle;
  await new Promise((ok) => http.listen(0, ok)); const port = http.address().port, base = `http://localhost:${port}`, url = `ws://localhost:${port}/ws`;
  /** Akun jadi tanpa hitungan password, langsung dengan sesi. */
  async function user(name, cash) {
    const [a] = await store.q('INSERT INTO account (username, pass, cash, gear) VALUES ($1, $2, $3, $4) RETURNING id', [name, 'x', cash ?? store.start, JSON.stringify(cleanGears())]); await store.q("INSERT INTO ledger (account, delta, why) VALUES ($1, $2, 'start')", [a.id, cash ?? store.start]);
    const cookie = `da_session=${await store.open(a.id)}`; return { id: a.id, cookie, headers: { cookie }, Socket: socket(cookie) };
  }
  return { ...hub, store, http, base, url, user };
}
/** Database asli dari .env, tetapi semuanya di dalam satu transaksi yang tidak pernah disimpan. */
export async function realDb() {
  const c = new pg.Client(pgConfig(process.env.DATABASE_URL)); await c.connect(); await c.query('BEGIN'); let line = Promise.resolve(), n = 0; const rows = async (s, p) => (await c.query(s, p)).rows, queue = (f) => { const r = line.then(f); line = r.catch(() => {}); return r; };
  return { query: (s, p) => queue(() => rows(s, p)), exec: (s) => queue(() => c.query(s)), close: () => c.end(), tx: (f) => queue(async () => { const k = `s${++n}`; await c.query(`SAVEPOINT ${k}`); try { const r = await f(rows); await c.query(`RELEASE ${k}`); return r; } catch (e) { await c.query(`ROLLBACK TO ${k}`); throw e; } }) };
}
/** WebSocket yang membawa cookie, seperti browser yang sudah login. */
export const socket = (cookie) => class extends WebSocket { constructor(u) { super(u, { headers: { cookie } }); } };
