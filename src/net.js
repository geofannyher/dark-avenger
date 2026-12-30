import { Game, GHOST, angDiff } from './game.js';
import { TICK, PHASES, packInput, unpackFighter } from './proto.js';

const now = () => performance.now() / 1000;
// event yang tetap harus dijalankan walau tab lama tersembunyi
const STRUCT = new Set(['orb', 'take', 'end', 'round']);
const PRED = new Set(['act', 'cross', 'shot']);

/** Akun di server: login, cash, item, dan perlengkapan. Permintaan dikirim satu per satu supaya urutannya tetap. headers hanya dipakai tes. */
export class Account {
  constructor(base = '', headers = {}) { this.base = base; this.headers = headers; this.last = Promise.resolve(); }
  /** { t: nama alamat API, ...isi }. Hasilnya jawaban server ditambah code (status HTTP), atau null kalau server atau databasenya tidak menjawab. */
  ask(m) { return (this.last = this.last.then(() => this.once(m))); }
  async once({ t, ...m }) {
    const get = t === 'me';
    try {
      const r = await fetch(`${this.base}/api/${t}`, { method: get ? 'GET' : 'POST', headers: { ...(!get && { 'content-type': 'application/json' }), ...this.headers }, body: get ? undefined : JSON.stringify(m), signal: AbortSignal.timeout(15000) });
      const d = await r.json(); return r.status >= 500 ? null : { ...d, code: r.status };
    } catch { return null; }
  }
}

/** Koneksi ke server, sambung ulang otomatis selama pertandingan. */
export class Net {
  constructor(url, on, Socket = WebSocket) { this.url = url; this.on = on; this.Socket = Socket; this.seat = null; this.playing = false; this.tries = 0; }
  open(first) {
    this.drop(); const w = (this.ws = new this.Socket(this.url));
    w.onopen = () => w.send(JSON.stringify(first));
    w.onmessage = (e) => { if (w !== this.ws) return; const m = JSON.parse(e.data); if (m.t === 'joined') { this.seat = { room: m.room, token: m.token }; this.tries = 0; } if (m.t === 'start') this.playing = true; this.on[m.t]?.(m); };
    w.onclose = (e) => { if (w !== this.ws) return; this.ws = null; if (e?.code === 4003) { this.playing = false; this.seat = null; this.on.banned?.(e.reason); return; } if (this.playing && this.seat && this.tries < 20) { this.tries++; this.on.retry?.(this.tries); this.rt = setTimeout(() => this.open({ t: 'rejoin', ...this.seat }), this.tries === 1 ? 200 : 1500); } else { this.seat = null; this.on.lost?.(); } };
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  drop() { clearTimeout(this.rt); const w = this.ws; this.ws = null; w?.close(); }
  leave() { this.send({ t: 'leave' }); this.playing = false; this.seat = null; this.tries = 0; this.drop(); }
}

/**
 * Antarmuka sama dengan Game, isinya dari server.
 * Pemain sendiri (me) diprediksi lokal lalu dikoreksi; petarung lain ditampilkan sedikit di belakang dan diinterpolasi.
 */
export class NetGame extends Game {
  constructor(m, net, emit) {
    const quiet = { v: false }, raw = {};
    super(m.roster.map((r, i) => ({ ...r, player: i === m.you })), { mode: m.mode, difficulty: m.diff, emit: (k, ...a) => { if (quiet.v || k === 'act') return; emit(k, ...a.map((x) => (x === raw.me ? raw.p : x))); } });
    this.online = true; this.net = net; this.epoch = m.epoch; this.out = emit; this.quiet = quiet; for (const f of this.f) f.ai = null;
    const p = this.player; this.me = raw.me = { ...p, cds: [...p.cds], buffs: {}, hurtBy: new Map(), inp: { ...p.inp } }; raw.p = p;
    this.phase = PHASES[m.phase] === 'end' ? 'fight' : PHASES[m.phase]; this.gates = [...m.gates]; this.left = m.left; this.orbs = [...m.orbs]; /* berubah juga selama layar muat */ if (m.score) { this.round = m.round; this.score = m.score; }
    this.buf = []; this.sam = []; this.off = null; this.delay = 0.1; this.acc = 0; this.seq = 0; this.pend = []; this.box = []; this.err = { x: 0, y: 0, z: 0 }; this.prev = { x: p.x, y: 0, z: p.z }; this.shown = null; this.shownAt = 0; this.stats = { fix: 0, fixMax: 0, n: 0 };
  }
  /** Pasang orb yang sudah ada saat baru (kembali) masuk. */
  boot() { for (const o of this.orbs) this.out('orb', o); }
  hurt() {} // luka hanya dihitung server
  respawn(f) { f.dead = 0.001; }
  finish() {} // akhir pertandingan juga dari server

  snap(s) {
    if (this.done) return; const T = s.k * TICK; s.T = T;
    this.sam.push(T - now()); if (this.sam.length > 90) this.sam.shift(); const mx = Math.max(...this.sam), sorted = this.sam.map((v) => mx - v).sort((a, b) => a - b);
    const want = Math.min(0.3, 0.055 + sorted[(sorted.length * 0.95) | 0] * 1.15); this.delay += (want - this.delay) * 0.05; this.max = mx;
    if (PHASES[s.p] !== 'end') this.phase = PHASES[s.p]; this.left = s.l; this.rush = !!s.r; this.mark = this.f[s.b] ?? null; this.enterLeft = s.e; if (s.w) { this.round = s.n; this.score = s.w; } for (let i = 0; i < 4; i++) this.gates[i] = !!(s.g & (1 << i));
    const id = this.me.id; this.f.forEach((f, i) => unpackFighter(f, s.f[i], true));
    s.v = s.v.filter((e) => { if (e[1] === id && PRED.has(e[0])) return false; if ((e[0] === 'hit' && (e[1] === id || e[2] === id)) || (e[0] === 'kill' && e[2] === id) || ((e[0] === 'spawn' || e[0] === 'dodge') && e[1] === id)) { this.fire(e); return false; } return true; });
    this.reconcile(s.m, s.a); this.buf.push(s);
    while (this.buf.length > 60) { const o = this.buf.shift(); for (const e of o.v) if (STRUCT.has(e[0])) this.fire(e); }
  }
  reconcile(m, ack) {
    const me = this.me, x = me.x, z = me.z, y = me.y; Object.assign(me, m); this.pend = this.pend.filter((q) => q.n > ack);
    this.quiet.v = true; for (const q of this.pend) this.sim(q.I); this.quiet.v = false;
    const dx = me.x - x, dz = me.z - z, d = Math.hypot(dx, dz); this.prev.x += dx; this.prev.z += dz; this.err.x -= dx; this.err.z -= dz; this.prev.y += me.y - y; this.err.y -= me.y - y; if (Math.hypot(this.err.x, this.err.z) > 2.5) this.err.x = this.err.y = this.err.z = 0;
    if (d < 3) { this.stats.n++; this.stats.fix += d; this.stats.fixMax = Math.max(this.stats.fixMax, d); } // di atas itu berarti teleport
  }
  sim(I) {
    const me = this.me; me.inp = { ...I }; this.step(me, TICK); if (this.phase === 'enter') this.fence(me); this.ice.length = this.shots.length = 0;
    if (me.dead || GHOST.has(me.act)) return;
    for (const e of this.f) { if (e.id === me.id || e.dead || Math.abs(e.y - me.y) > 1.5 || GHOST.has(e.act)) continue; const dx = me.x - e.x, dz = me.z - e.z, d = Math.hypot(dx, dz) || 0.01; if (d < me.r + e.r + 0.05) { const q = ((me.r + e.r + 0.05 - d) / d) * (e.boss ? 1 : 0.5); me.x += dx * q; me.z += dz * q; } }
  }
  fire([k, ...a]) {
    const F = this.f, out = this.out;
    if (k === 'hit') out(k, F[a[0]], F[a[1]], a[2], !!a[3], a[4] || undefined);
    else if (k === 'kill') { F[a[0]].streak = a[5]; out(k, F[a[0]], F[a[1]], { first: !!a[2], ended: a[3], as: a[4].map((i) => F[i]), bounty: !!a[6] }); }
    else if (k === 'orb') { const o = { id: a[0], type: a[1], x: a[2], z: a[3], y: a[4] }; if (!this.orbs.some((q) => q.id === o.id)) { this.orbs.push(o); out(k, o); } }
    else if (k === 'take') { const i = this.orbs.findIndex((q) => q.id === a[1]); if (i >= 0) out(k, F[a[0]], this.orbs.splice(i, 1)[0]); }
    else if (k === 'warn' || k === 'erupt') out(k, { kind: a[0], x: a[1], z: a[2], yaw: a[3], r: a[4], len: a[5], t: a[6] });
    else if (k === 'iceDrop' || k === 'iceHit') out(k, { x: a[0], z: a[1], kind: a[2], y: a[3] });
    else if (k === 'shot') out(k, F[a[0]], { by: F[a[0]], kind: a[1], x: a[2], z: a[3], yaw: a[4], v: a[5], life: a[6], y: a[7], vy: a[8], to: F[a[9]] });
    else if (k === 'act') out(k, F[a[0]], a[1]);
    else if (k === 'end') { this.done = true; this.phase = 'end'; this.left = 0; this.net.playing = false; this.win = this.teams ? a[0] : !!a[0]; out(k, this.rank(), this.win); }
    else if (k === 'round') { this.orbs = []; out(k, a[0]); } else if (k === 'won') out(k, ...a);
    else if (k === 'count' || k === 'timewarn' || k === 'gate') out(k, a[0]); else if (k === 'ready' || k === 'fight' || k === 'rush') out(k); else if (k === 'revive') out(k, F[a[0]], F[a[1]]); else out(k, F[a[0]]);
  }

  /** Satu frame layar. input mengisi me.inp, used dipanggil sesudah tiap tick. */
  frame(raw, input, used) {
    if (this.done) { this.t += raw; return; }
    this.acc = Math.min(this.acc + raw, 0.15);
    while (this.acc >= TICK) {
      this.acc -= TICK; input(TICK); const I = { ...this.me.inp }, a = packInput(I); I.mx = a[0]; I.mz = a[1]; this.seq++;
      this.prev.x = this.me.x; this.prev.y = this.me.y; this.prev.z = this.me.z; this.sim(I); this.pend.push({ n: this.seq, I }); if (this.pend.length > 150) this.pend.shift(); this.box.push(a); used();
    }
    if (this.max !== undefined) {
      const w = this.max - this.delay; if (this.off === null || Math.abs(w - this.off) > 0.5) this.off = w; else this.off += (w - this.off) * Math.min(1, raw * 3);
      this.t = now() + this.off; this.view();
    }
    if (this.box.length >= 2) { this.net.send({ t: 'i', e: this.epoch, s: this.seq - this.box.length + 1, v: Math.round(this.t / TICK), a: this.box }); this.box = []; }
    const me = this.me, p = this.player, k = this.acc / TICK, q = Math.exp(-10 * raw); this.err.x *= q; this.err.y *= q; this.err.z *= q;
    for (const n of ['hp', 'mp', 'act', 'at', 'cds', 'rollCd', 'buffs', 'slow', 'inv', 'dead', 'moving', 'inside', 'vx', 'vz', 'air']) p[n] = me[n];
    p.x = this.prev.x + (me.x - this.prev.x) * k + this.err.x; p.y = this.prev.y + (me.y - this.prev.y) * k + this.err.y; p.z = this.prev.z + (me.z - this.prev.z) * k + this.err.z; p.yaw += angDiff(me.yaw, p.yaw) * Math.min(1, raw * 30);
    if (me.act && (me.act !== this.shown || me.at < this.shownAt - 0.12)) this.out('act', p, me.act); this.shown = me.act; this.shownAt = me.at;
  }
  view() {
    const b = this.buf; while (b.length > 1 && b[1].T <= this.t) { this.play(b[0]); b.shift(); } if (!b.length || this.done) return;
    const A = b[0], B = b[1] ?? A; if (A.T <= this.t) this.play(A); if (this.done) return; const k = B === A ? 0 : Math.max(0, Math.min(1, (this.t - A.T) / (B.T - A.T)));
    this.f.forEach((f, i) => {
      if (f === this.player) return; const a = A.f[i], c = B.f[i]; unpackFighter(f, a); const j = Math.hypot(c[0] - a[0], c[1] - a[1]) > 3 ? 0 : k;
      f.x = a[0] + (c[0] - a[0]) * j; f.z = a[1] + (c[1] - a[1]) * j; f.y = a[19] + (c[19] - a[19]) * j; f.yaw = a[2] + angDiff(c[2], a[2]) * k; f.at = a[6] + (this.t - A.T); const h = B.T - A.T; f.vx = h && j ? (c[0] - a[0]) / h : 0; f.vz = h && j ? (c[1] - a[1]) / h : 0;
    });
  }
  play(s) { if (s.played) return; s.played = true; for (const e of s.v) { if (this.done) return; if (e[0] === 'act') this.f[e[1]].act = e[2]; this.fire(e); } }
}
