import { WebSocketServer } from 'ws';
import { Room } from './room.js';
import { cleanMode } from '../src/proto.js';
import { Limit, createApi, ipOf, sameOrigin, tokenOf } from './api.js';

const MAX_ROOMS = 200, MAX_CONN = 1000, RATE = 90, HERE = 100000, PER_ACC = 6, PER_IP = +process.env.PER_IP || 40, CHAT = 20; // PER_*: koneksi bersamaan per akun dan per alamat; CHAT: pesan selain gerakan per detik; pesan per detik per koneksi; pemain dianggap online selama kabar terakhirnya belum setua HERE

/** Pasang endpoint /ws ke server HTTP mana pun (Vite dev atau server/index.js). handle(req, res) melayani /api dan /admin. */
export function attach(http, store) {
  const rooms = new Map(), wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false }), last = new Map();
  const opens = new Limit(60, 10000), guess = new Limit(15, 60000), made = new Limit(20, 60000), count = (k, v) => { let n = 0; for (const ws of wss.clients) if (ws.readyState < 2 && (k === 'ip' ? ws.ip : ws.me.id) === v) n++; return n; };
  /** Hal yang perlu diketahui atau diubah API tentang pemain yang sedang terhubung. */
  const live = {
    touch(id) { last.set(id, Date.now()); },
    away(id) { last.delete(id); },
    /** Room tempat akun ini sedang duduk. */
    room(id) { return [...rooms.values()].find((r) => r.online.some((s) => s.acc === id)) ?? null; },
    /** Room publik untuk daftar: yang masih menunggu dan paling ramai di atas. */
    list() { return [...rooms.values()].filter((r) => r.open && r.online.length).map((r) => r.card).sort((a, b) => a.playing - b.playing || b.n - a.n).slice(0, 60); },
    open(code) { const r = rooms.get(code); return !!r && r.seats.length < r.max; },
    /** id -> 'match' | 'lobby' | 'home' */
    who() { const m = new Map(), t = Date.now(); for (const [id, at] of last) if (t - at < HERE) m.set(id, 'home'); else last.delete(id); for (const r of rooms.values()) for (const s of r.online) if (m.get(s.acc) !== 'match') m.set(s.acc, r.g && s.id !== null ? 'match' : 'lobby'); return m; },
    dress(id, gear) { for (const ws of wss.clients) if (ws.me.id === id) ws.me.gear = gear; for (const r of rooms.values()) for (const s of r.seats) if (s.acc === id) s.gears = gear; },
    kick(id, reason) {
      last.delete(id); for (const r of [...rooms.values()]) for (const s of [...r.seats]) if (s.acc === id) { if (s.ws) s.ws.seat = null; const ws = s.ws; r.leave(s, false); ws?.close(4003, Buffer.byteLength(reason) < 120 ? reason : ''); }
      for (const ws of wss.clients) if (ws.me.id === id && ws.readyState === 1) ws.close(4003, Buffer.byteLength(reason) < 120 ? reason : '');
    },
  };
  // hanya pemain yang sudah login yang boleh tersambung; akunnya ditentukan cookie sesi, bukan isi pesan
  http.on('upgrade', async (req, sock, head) => {
    if (req.url.split('?')[0] !== '/ws') return; const gone = () => sock.destroy(), refuse = (s) => { sock.end(`HTTP/1.1 ${s}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); }; sock.on('error', gone);
    if (wss.clients.size >= MAX_CONN) { refuse('503 Service Unavailable'); return; } if (!sameOrigin(req)) { refuse('403 Forbidden'); return; } const ip = ipOf(req); if (!opens.hit(ip) || count('ip', ip) >= PER_IP) { refuse('429 Too Many Requests'); return; }
    let me; try { me = await store.who(tokenOf(req)); } catch (e) { console.error('akun:', e.message); refuse('503 Service Unavailable'); return; } if (!me) { refuse('401 Unauthorized'); return; }
    if (wss.clients.size >= MAX_CONN || count('ip', ip) >= PER_IP || count('acc', me.id) >= PER_ACC) { refuse('429 Too Many Requests'); return; }
    sock.off('error', gone); wss.handleUpgrade(req, sock, head, (ws) => { ws.me = me; ws.ip = ip; wss.emit('connection', ws, req); });
  });
  const fail = (ws, msg) => ws.send(JSON.stringify({ t: 'err', msg }));
  /** Satu akun hanya boleh menjadi host satu room publik, supaya daftarnya tidak dibanjiri. */
  const taken = (acc) => [...rooms.values()].some((r) => r.open && r.host?.acc === acc);
  const create = (open, m) => { if (rooms.size >= MAX_ROOMS) return null; let c; do c = Room.code(); while (rooms.has(c)); const r = new Room(c, open, cleanMode(m.mode), store, () => rooms.delete(c), (me) => [...rooms.values()].find((q) => q !== me && q.teams && q.open && !q.g && q.online.length && q.side(me.online.length) >= 0 && !me.online.some((s) => q.out.has(s.acc))), taken); r.setOpen(open); rooms.set(c, r); return r; };
  /** Room baru untuk pemain ini, kecuali server penuh atau ia terlalu sering membuat. */
  const fresh = (ws, open, m) => { const r = made.hit(ws.me.id) ? create(open, m) : null; r ? enter(ws, r, m) : fail(ws, 'Server is full. Try again in a moment.'); };
  const enter = (ws, r, m) => { ws.room = r; ws.seat = r.join(ws, m); };

  wss.on('connection', (ws) => {
    ws.live = true; ws.n = ws.c = 0; ws.t0 = Date.now(); live.touch(ws.me.id); ws.on('pong', () => { ws.live = true; live.touch(ws.me.id); }); ws.on('error', () => {});
    ws.on('close', () => { if (ws.seat) ws.room.leave(ws.seat, true); ws.seat = null; });
    ws.on('message', (raw) => {
      const now = Date.now(); if (now - ws.t0 > 1000) { ws.t0 = now; ws.n = ws.c = 0; } if (++ws.n > RATE) { ws.close(1008, 'too many messages'); return; }
      if (ws.readyState !== 1) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object' || (m.t !== 'i' && ++ws.c > CHAT)) return;
      try { serve(ws, m); } catch (e) { console.error('pesan:', e); } // satu pesan rusak tidak boleh mematikan server
    });
  });
  function serve(ws, m) {
    if (m.t === 'leave') { if (ws.seat) ws.room.leave(ws.seat, false); ws.seat = null; return; }
    if (ws.seat) { ws.room.message(ws.seat, m); return; }
    if (m.t === 'create') { if (m.open && taken(ws.me.id)) fail(ws, 'You already have a public room.'); else fresh(ws, !!m.open, m); }
    else if (m.t === 'quick') { const r = [...rooms.values()].filter((q) => q.open && !q.g && q.mode === cleanMode(m.mode) && q.online.length && q.online.length < q.max && !q.out.has(ws.me.id)).sort((a, b) => b.online.length - a.online.length)[0]; r ? enter(ws, r, m) : fresh(ws, true, m); }
    else if (m.t === 'join') {
      if (guess.full(ws.me.id)) { fail(ws, 'Too many wrong codes. Wait a minute.'); return; } const r = rooms.get(typeof m.room === 'string' ? m.room.trim().toUpperCase() : ''); if (!r) { guess.hit(ws.me.id); fail(ws, 'Room not found. Check the code.'); }
      else if (r.out.has(ws.me.id)) fail(ws, 'The host removed you from this room.');
      else if (r.seats.length >= r.max) fail(ws, `Room is full, ${r.max} fighters max.`); else enter(ws, r, m);
    } else if (m.t === 'rejoin') { const r = rooms.get(m.room), s = r?.rejoin(ws, m.token); if (s) { ws.room = r; ws.seat = s; } else ws.send('{"t":"gone"}'); }
  }
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.live) { ws.terminate(); continue; } ws.live = false; ws.ping(); } }, 4000);
  http.on('close', () => { clearInterval(beat); for (const r of rooms.values()) r.close(); store.close(); });
  return { rooms, wss, store, live, handle: createApi(store, live) };
}
