import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { CLASSES } from '../src/classes.js';
import { SETS, SLOTS, itemOf } from '../src/gear.js';

const COOKIE = 'da_session', AGE = 30 * 24 * 3600, BODY = 4096;
const loop = (a) => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
/** Satu rumah IPv6 punya jutaan alamat, jadi yang dihitung hanya awalan /64-nya. */
export function home(a) { a = a.trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/, '').slice(0, 45); if (!a.includes(':')) return a; const [h, t] = a.split('::'), H = h ? h.split(':') : [], n = t === undefined ? 0 : 8 - H.length - (t ? t.split(':').length : 0); return [...H, ...Array(Math.max(0, n)).fill('0'), ...(t ? t.split(':') : [])].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':'); }
// IP_HEADER: header alamat asli yang ditulis proxy milik hosting. Tanpa itu, header hanya dipercaya dari proxy di komputer ini (misalnya cloudflared).
const HEAD = process.env.IP_HEADER?.trim().toLowerCase(); let warned = false;
/** Alamat pengunjung untuk semua pembatas. */
export function ipOf(q) {
  const a = q.socket.remoteAddress ?? '', last = (h) => q.headers[h]?.split(',').at(-1).trim(); if (HEAD) return home(last(HEAD) || a); if (loop(a)) return home(last('cf-connecting-ip') || last('x-forwarded-for') || a);
  if (!warned && q.headers['x-forwarded-for']) { warned = true; console.warn('This server is behind a proxy but IP_HEADER is not set: all players may share one rate limit. See Online in README.md.'); } return home(a);
}
export const tokenOf = (q) => /(?:^|;\s*)da_session=([\w-]{43})(?:;|$)/.exec(q.headers.cookie ?? '')?.[1] ?? null;
/** Browser selalu mengirim Origin untuk POST dan WebSocket; harus sama dengan alamat server ini. */
export function sameOrigin(q) { const o = q.headers.origin; if (!o) return true; try { return [q.headers.host, q.headers['x-forwarded-host']].includes(new URL(o).host); } catch { return false; } }

/** Paling banyak max kejadian per kunci dalam ms. */
export class Limit {
  constructor(max, ms) { this.max = max; this.ms = ms; this.m = new Map(); }
  full(k) { const e = this.m.get(k); return !!e && e.t > Date.now() && e.n >= this.max; }
  undo(k) { const e = this.m.get(k); if (e && e.n > 0) e.n--; }
  hit(k) { const now = Date.now(); let e = this.m.get(k); if (!e || e.t <= now) { if (this.m.size > 5000) for (const [q, v] of this.m) if (v.t <= now) this.m.delete(q); this.m.set(k, (e = { n: 0, t: now + this.ms })); } return ++e.n <= this.max; }
}

class Bad extends Error { constructor(code, msg) { super(msg); this.code = code; } }
async function body(q) {
  if (!/^application\/json\b/.test(q.headers['content-type'] ?? '')) throw new Bad(415, 'Send JSON.'); let s = ''; q.setEncoding('utf8');
  for await (const c of q) if ((s += c).length > BODY) throw new Bad(413, 'Too much data.'); try { const m = JSON.parse(s); if (m && typeof m === 'object' && !Array.isArray(m)) return m; } catch { /* di bawah */ } throw new Bad(400, 'Send JSON.');
}

const MATCH = { dm: 'Deathmatch', raid: 'Boss Raid', team: '3v3 Arena' };
/** Catatan ledger dalam kalimat untuk halaman admin. */
function label(why) {
  const b = /^(buy|sell) (\w+) (\d+)$/.exec(why), m = /^(dm|raid|team) (\w+): (\d+%)$/.exec(why); if (m) return `${MATCH[m[1]]}, room ${m[2]}, ${m[3]} share`;
  if (b) { const [slot, set] = itemOf(+b[3]); return `${b[1] === 'buy' ? 'Bought' : 'Sold'} ${SETS[set].name} ${SLOTS[slot].name} (${CLASSES[b[2]].name})`; } return { start: 'Starting gold', 'moved from browser account': 'Moved from old browser account', 'balance edited': 'Balance edited', gift: 'Gift sent with news' }[why] ?? why;
}

/** Penangan HTTP untuk /api/* dan /xotiss-admin. Mengembalikan false kalau alamatnya bukan miliknya. */
export function createApi(store, live) {
  const every = new Limit(150, 10000), wrong = new Limit(8, 600000), wrongIp = new Limit(40, 600000), signups = new Limit(10, 3600000), tries = new Limit(40, 600000), pings = new Map(), asks = new Limit(30, 600000), sends = new Limit(20, 60000), invites = new Map(); // invites: penerima -> Map(pengirim -> undangan), hidup 2 menit
  const invited = (to) => { const m = invites.get(to), now = Date.now(); if (!m) return []; for (const [from, i] of m) if (now - i.at > 120000 || !live.open(i.room)) m.delete(from); if (!m.size) invites.delete(to); return [...m.values()]; };
  // penanda kabar baru, hanya di memori: ping membandingkannya tanpa menyentuh database, lalu browser mengambil isinya kalau berubah
  const boot = randomBytes(3).toString('hex'), bell = { all: 0, one: new Map() }, ring = (to) => { if (to === null) bell.all++; else bell.one.set(to, (bell.one.get(to) ?? 0) + 1); }, mark = (me) => `${boot}.${bell.all}.${bell.one.get(me) ?? 0}`;
  const cookie = (q, v, age) => `${COOKIE}=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${q.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`;
  const enter = async (q, r) => { const token = await store.open(r.id), me = await store.who(token); if (!me) throw new Bad(401, 'Please log in.'); await store.seen(r.id); live.touch(r.id); return [{ ...me, moved: r.moved ?? undefined }, cookie(q, token, AGE)]; };
  const id = (v) => { const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > 2 ** 31 - 1) throw new Bad(400, 'Unknown player.'); return n; };

  /** Id pemilik sesi untuk permintaan yang sering diulang, tanpa membangunkan database tiap kali. */
  const soon = async (q) => { const t = tokenOf(q), now = Date.now(); let p = pings.get(t); if (!p || p.until < now) { const me = await store.who(t); if (!me) throw new Bad(401, 'Please log in.'); if (pings.size > 5000) pings.clear(); pings.set(t, (p = { id: me.id, until: now + 900000 })); } live.touch(p.id); return p.id; };
  const open = { // tanpa sesi
    'POST register': async (q, m, ip) => {
      if (signups.full(ip) || !tries.hit(ip)) throw new Bad(429, 'Too many new accounts from this network. Try again later.');
      signups.hit(ip); let r; try { r = await store.register(m); } finally { if (!r || r.err) signups.undo(ip); } if (r.err) throw new Bad(400, r.err); return enter(q, r); // dihitung sebelum menunggu, supaya permintaan serentak tidak lolos
    },
    'POST login': async (q, m, ip) => {
      const k = `${ip}|${String(m.name).toLowerCase().slice(0, 20)}`; if (wrong.full(k) || wrongIp.full(ip)) throw new Bad(429, 'Too many wrong passwords. Wait 10 minutes and try again.');
      wrong.hit(k); wrongIp.hit(ip); let r; try { r = await store.login(m); } finally { if (!r || !r.err || r.banned) { wrong.undo(k); wrongIp.undo(ip); } } if (r.banned) throw new Bad(403, r.err); if (r.err) throw new Bad(400, r.err); return enter(q, r);
    },
    'POST logout': async (q) => { const t = tokenOf(q), me = await store.who(t); pings.delete(t); await store.leave(t); if (me) live.away(me.id); return [{}, cookie(q, '', 0)]; },
    // kabar bahwa halaman masih terbuka; sesi diingat sebentar supaya database tidak ikut terbangun tiap kali
    'POST ping': async (q) => { const me = await soon(q); return [{ invites: invited(me), v: mark(me), online: live.who().size, rooms: live.list().length }]; },
    'POST rooms': async (q) => { await soon(q); return [{ rooms: live.list(), online: live.who().size }]; },
  };
  const mine = { // perlu login
    'GET me': async (q, m, me) => { await store.seen(me.id); return me; },
    'POST buy': async (q, m, me) => { const err = await store.buy(me.id, m.cls, m.items); return { ...(await store.get(me.id)), err: err ?? undefined }; },
    'POST sell': async (q, m, me) => { const err = await store.sell(me.id, m.cls, m.item), now = await store.get(me.id); if (!err) live.dress(me.id, now.gear); return { ...now, err: err ?? undefined }; },
    'POST news': async (q, m, me) => { const v = mark(me.id), news = await store.news(me.id); return { v, news, cash: (await store.get(me.id)).cash }; },
    'POST news/read': async (q, m, me) => { await store.readNews(me.id, id(m.id)); return {}; },
    'POST wear': async (q, m, me) => { const err = await store.wear(me.id, m.cls, m.gear), now = await store.get(me.id); live.dress(me.id, now.gear); return { ...now, err: err ?? undefined }; },
  };
  const list = async (me, more) => { const w = live.who(), all = (await store.friends(me.id)).map((f) => ({ ...f, status: f.ok ? w.get(f.id) ?? 'offline' : undefined })); return { ...more, friends: all.filter((f) => f.ok), incoming: all.filter((f) => !f.ok && !f.mine), sent: all.filter((f) => !f.ok && f.mine) }; };
  Object.assign(mine, {
    'POST friends': async (q, m, me) => list(me),
    'POST friends/add': async (q, m, me) => { if (!asks.hit(me.id)) throw new Bad(429, 'Too many friend requests. Try again later.'); const { to, ...r } = await store.befriend(me.id, m.name); if (to) ring(to); return list(me, r); },
    'POST friends/accept': async (q, m, me) => { await store.accept(me.id, id(m.id)); return list(me); },
    'POST friends/remove': async (q, m, me) => { await store.unfriend(me.id, id(m.id)); return list(me); },
    'POST friends/invite': async (q, m, me) => {
      const to = id(m.id), r = live.room(me.id); if (!r) throw new Bad(400, 'Join a room first.'); if (!sends.hit(me.id)) throw new Bad(429, 'Too many invites. Wait a minute.'); if (r.seats.length >= r.max) throw new Bad(400, 'Your room is full.');
      const f = (await store.friends(me.id)).find((x) => x.ok && x.id === to); if (!f) throw new Bad(404, 'You can only invite friends.'); if (!live.who().has(to)) throw new Bad(400, `${f.name} is offline.`);
      if (!invites.has(to)) invites.set(to, new Map()); invites.get(to).set(me.id, { name: me.name, room: r.code, mode: r.mode, at: Date.now() }); return { msg: `Invite sent to ${f.name}.` };
    },
    'POST friends/stats': async (q, m, me) => { const rows = await store.record(me.id, m.id === undefined ? me.id : id(m.id)); if (!rows) throw new Bad(404, 'You can only see the stats of friends.'); return { rows }; },
  });
  const boss = { // perlu admin
    'GET admin/stats': async () => { const w = [...live.who().values()]; return { ...(await store.stats()), online: w.length, playing: w.filter((s) => s === 'match').length }; },
    'GET admin/players': async (q, m) => {
      const p = new URL(q.url, 'http://x').searchParams, w = live.who(), show = p.get('show'), page = Math.max(0, Math.min(1e6, Math.trunc(+p.get('page')) || 0));
      const r = await store.players({ find: (p.get('find') ?? '').slice(0, 20), sort: p.get('sort') ?? 'new', page, only: show === 'online' ? [...w.keys()] : show === 'banned' ? 'banned' : null }); for (const a of r.rows) a.status = w.get(a.id) ?? 'offline'; return r;
    },
    'GET admin/history': async (q) => ({ rows: (await store.history(id(new URL(q.url, 'http://x').searchParams.get('id')))).map((r) => ({ ...r, why: label(r.why) })) }),
    'POST admin/cash': async (q, m, me) => { const r = await store.setCash(me.id, id(m.id), m.cash); if (r.err) throw new Bad(400, r.err); ring(id(m.id)); return r; },
    'GET admin/news': async () => ({ rows: await store.allNews() }),
    'POST admin/news': async (q, m, me) => { const r = await store.post(me.id, m); if (r.err) throw new Bad(400, r.err); ring(r.to); return r; },
    'POST admin/news/delete': async (q, m) => { const n = await store.dropNews(id(m.id)); if (n) ring(n.account); return {}; },
    'POST admin/ban': async (q, m, me) => { const n = id(m.id), r = await store.ban(me.id, n, m.reason); if (r.err) throw new Bad(400, r.err); for (const [t, p] of pings) if (p.id === n) pings.delete(t); live.kick(n, r.reason); return r; },
    'POST admin/unban': async (q, m) => store.unban(id(m.id)),
  };

  return async (q, r) => {
    const path = q.url.split('?')[0], safe = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin', 'cache-control': 'no-store' };
    if (path === '/xotiss-admin' || path === '/xotiss-admin/') { // halamannya sendiri tidak berisi data; semua data lewat API di atas
      const nonce = randomBytes(16).toString('base64'), page = (await readFile(new URL('./admin.html', import.meta.url), 'utf8')).replaceAll('NONCE', nonce);
      r.writeHead(200, { ...safe, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': `default-src 'none'; img-src data:; connect-src 'self'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` }).end(page); return true;
    }
    if (!path.startsWith('/api/')) return false;
    const say = (code, m, set) => r.writeHead(code, { ...safe, 'content-type': 'application/json; charset=utf-8', ...(set && { 'set-cookie': set }) }).end(JSON.stringify(m));
    try {
      const ip = ipOf(q), key = `${q.method} ${path.slice(5)}`, has = (o) => Object.hasOwn(o, key); if (!every.hit(ip)) throw new Bad(429, 'Slow down a little.');
      if (!has(open) && !has(mine) && !has(boss)) throw new Bad(404, 'Not found.'); if (q.method === 'POST' && !sameOrigin(q)) throw new Bad(403, 'Wrong site.'); const m = q.method === 'POST' ? await body(q) : null;
      if (has(open)) { say(200, ...(await open[key](q, m, ip))); return true; }
      const me = await store.who(tokenOf(q)); if (!me && key === 'GET me') await store.q('SELECT 1'); // pengunjung baru: 503 kalau database mati, supaya game membuka mode bot; sekaligus membangunkan Neon sebelum login
      if (!me) throw new Bad(401, 'Please log in.'); live.touch(me.id);
      if (has(boss) && me.role !== 'admin') throw new Bad(404, 'Not found.'); say(200, await (mine[key] ?? boss[key])(q, m, me));
    } catch (e) { if (e instanceof Bad) say(e.code, { err: e.message }); else if (q.destroyed && !q.complete) r.destroy(); else { console.error('akun:', e.message); say(503, { err: 'Accounts are unavailable right now. Try again in a moment.' }); } }
    return true;
  };
}
