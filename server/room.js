import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { Game, KILL_WORTH } from '../src/game.js';
import { CASH, botSet, cleanGear, SLOTS } from '../src/gear.js';
import { CLASS_IDS, cleanClass, fillClasses } from '../src/classes.js';
import { TICK, SNAP_EVERY, MODES, LOADING, PHASES, packMe, packFighter, packEvent, unpackInput } from '../src/proto.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', BOTS = ['Raka', 'NyiBlorong', 'Mbah_Darmo', 'SultanJkt', 'KeboIreng', 'xBayux', 'Gatot77', 'Panji'];
const BOT_LEVEL = 2, BOSS_LEVEL = 1; // bot selalu Hard; boss tetap Normal, karena boss Hard hampir tidak bisa dikalahkan tim dengan set Basic
const HIST = 32, REWIND = 18, SIDE = 3, SOLO_END = 30, EMPTY_CLOSE = 30;
const duration = Number(process.env.MATCH_SECONDS) || undefined; // kosong = durasi bawaan tiap mode
const CASH_OF = { dm: [CASH.dm, CASH.dmBot], raid: [CASH.raid, CASH.raidBot], team: [CASH.team, CASH.teamBot] };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Game server: serangan pemain dinilai pada posisi musuh yang mereka lihat, bukan posisi terbaru. */
class ServerGame extends Game {
  constructor(...a) { super(...a); this.k = 0; this.hist = []; }
  pos(e, f) { return (f.view !== undefined && this.hist[f.view % HIST]?.k === f.view && this.hist[f.view % HIST].p[e.id]) || e; }
  update(dt) { super.update(dt); this.k++; this.hist[this.k % HIST] = { k: this.k, p: this.f.map((f) => ({ x: f.x, y: f.y, z: f.z })) }; }
}

export class Room {
  /** find(room) mencari room 3v3 terbuka yang masih muat untuk seluruh party. */
  constructor(code, open, mode, store, onClose, find = () => null, taken = () => false) {
    this.mode = mode; this.raid = mode === 'raid'; this.teams = mode === 'team'; this.find = find; this.taken = taken; this.max = MODES[mode].max; this.code = code; this.open = open; this.made = false; this.out = new Set(); this.store = store; this.onClose = onClose; this.seats = []; this.bots = true; /* slot kosong selalu diisi bot; hanya tes yang mematikannya */ this.g = null; this.ev = []; this.solo = 0; this.empty = 0; this.last = performance.now(); this.acc = 0;
    this.timer = setInterval(() => { try { this.loop(); } catch (e) { this.crash(e); } }, 8);
  }
  static code() { return Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); }
  /** made: dibuat lewat Create room. open: tampil di daftar room dan bisa dimasuki siapa saja. */
  setOpen(on) { this.made = true; this.open = on; }
  /** Baris di daftar room. */
  get card() { return { room: this.code, mode: this.mode, host: this.host?.name ?? '', n: this.seats.length, max: this.max, playing: !!this.g, left: this.g ? Math.ceil(this.g.left) : 0 }; }
  get online() { return this.seats.filter((s) => s.ws); }
  get host() { return this.online[0]; }
  send(s, m) { if (s.ws?.readyState === 1) s.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }

  /** Nama yang belum dipakai di room ini. */
  unique(n) { const base = n.slice(0, 10); for (let i = 2; this.seats.some((s) => s.name === n); i++) n = base + i; return n; }
  /** Kursi kosong satu sisi (0 atau 1) di 3v3. */
  free(t) { return SIDE - this.seats.filter((s) => s.ws && s.team === t).length; }
  /** Sisi untuk n orang sekaligus, atau -1. Party tertutup mengisi tim pertama dulu, room terbuka mengisi yang lebih kosong. */
  side(n = 1) { const a = this.free(0), b = this.free(1); return a < n && b < n ? -1 : a >= n && (!this.open || a >= b) ? 0 : b >= n ? 1 : 0; }
  /** Pindahkan seluruh party ini ke room lain sebagai satu tim, lalu tutup. */
  moveTo(r) {
    const team = r.side(this.online.length); for (const s of this.online) { s.name = r.unique(s.name); s.team = team; s.ws.room = r; r.seats.push(s); r.send(s, { t: 'joined', room: r.code, token: s.token }); }
    this.seats = []; this.close(); r.lobby();
  }

  /** me: akun pemilik koneksi (dari sesi login), jadi nama dan perlengkapan tidak bisa dikarang pemain. */
  join(ws, { cls }) {
    const s = { ws, name: this.unique(ws.me.name), team: this.teams ? this.side() : 0, acc: ws.me.id, gears: ws.me.gear, cls: cleanClass(cls), own: 0, token: randomBytes(16).toString('hex'), id: null, q: [], ack: 0, dry: 0, fat: 0, last: null };
    this.seats.push(s); this.send(s, { t: 'joined', room: this.code, token: s.token }); this.lobby(); return s;
  }
  rejoin(ws, token) {
    const s = this.seats.find((q) => q.token === token && q.acc === ws.me.id); if (!s) return null;
    if (s.ws && s.ws !== ws) { s.ws.seat = null; s.ws.close(4001, 'opened somewhere else'); }
    s.ws = ws; Object.assign(s, { q: [], ack: 0, dry: 0, fat: 0, last: null }); this.send(s, { t: 'joined', room: this.code, token });
    if (this.g && s.id !== null) { this.g.restore(this.g.f[s.id]); this.sendStart(s); } this.lobby(); return s;
  }
  /** keep: koneksi putus tapi kursi disimpan selama pertandingan supaya bisa balik. */
  leave(s, keep) {
    s.ws = null; if (this.g && s.id !== null) this.g.drop(this.g.f[s.id]);
    if (!keep || !this.g || s.id === null) this.seats.splice(this.seats.indexOf(s), 1);
    this.lobby();
  }
  lobby() {
    const on = this.online, base = { t: 'lobby', mode: this.mode, room: this.code, open: this.open, made: this.made, playing: !!this.g, left: this.g ? Math.ceil(this.g.left) : 0, players: on.map((s) => ({ name: s.name, cls: s.cls, team: s.team })) };
    on.forEach((s, i) => this.send(s, { ...base, me: i }));
  }
  canStart() { return !this.g && this.online.length > 0; }

  start() {
    if (!this.canStart()) return;
    const slots = shuffle([0, 1, 2, 3]).flatMap((r) => [[r, 0]]).concat(shuffle([0, 1, 2, 3]).map((r) => [r, 1])), names = shuffle([...BOTS]), roster = [];
    this.seats = this.online; for (const s of this.seats) { s.id = roster.length; Object.assign(s, { own: 0, bounty: 0, q: [], ack: 0, dry: 0, fat: 0, last: null }); roster.push({ name: s.name, cls: s.cls, gear: this.gearOf(s), player: true }); }
    const extra = fillClasses(roster.map((r) => r.cls), this.max - roster.length);
    if (this.bots && !this.teams) while (roster.length < this.max) { const n = roster.length; const cls = extra.pop(), set = botSet(cls, n, !this.raid); roster.push({ name: names[n], cls, gear: SLOTS.map(() => set) }); }
    if (this.teams) for (const t of [0, 1]) { // tiap tim dilengkapi bot sampai tiga orang, kelasnya beragam
      const mine = this.seats.filter((s) => s.team === t).map((s) => roster[s.id]); mine.forEach((r, i) => Object.assign(r, { team: t, slot: [1, 0, 2][i] }));
      fillClasses(mine.map((r) => r.cls), SIDE - mine.length).forEach((cls, i) => { const n = roster.length, set = botSet(cls, n); roster.push({ name: names[n], cls, gear: SLOTS.map(() => set), team: t, slot: [1, 0, 2][mine.length + i] }); });
    } else roster.forEach((r, i) => ([r.road, r.slot] = slots[i]));
     this.roster = roster; this.ev = []; this.solo = this.fought = 0;
    this.g = new ServerGame(roster, { mode: this.mode, difficulty: BOSS_LEVEL, bots: BOT_LEVEL, match: duration, emit: (k, ...a) => { const e = packEvent(k, a); if (e) this.ev.push(e); if (k === 'hit') this.selfHit(a[0], a[1], a[2]); if (k === 'kill') { this.selfHit(a[0], a[1], KILL_WORTH); if (a[2].bounty) this.claim(a[0], a[1]); } if (k === 'end') this.ended = true; } }); this.ended = false; this.length = this.g.left; if (this.g.phase === 'ready') this.g.ready += LOADING;
    for (const s of this.seats) this.sendStart(s); this.lobby();
  }
  sendStart(s) { const g = this.g; s.epoch = (s.epoch || 0) + 1; this.send(s, { t: 'start', mode: this.mode, diff: BOSS_LEVEL, epoch: s.epoch, you: s.id, roster: this.roster.map(({ player, ...r }) => r), orbs: g.orbs, gates: g.gates, ...(this.teams && { round: g.round, score: g.score }), phase: PHASES.indexOf(g.phase), left: g.left, k: g.k }); }

  /** Chat ke semua orang di room; paling banyak 5 pesan per 5 detik per pemain. */
  chat(s, m) {
    const text = typeof m.text === 'string' ? m.text.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 120) : '', now = Date.now(); if (!text) return;
    s.said = (s.said ?? []).filter((t) => now - t < 5000); if (s.said.length >= 5) { this.send(s, { t: 'chat', text: 'You are sending messages too fast.' }); return; }
    s.said.push(now); for (const o of this.online) this.send(o, { t: 'chat', name: s.name, team: s.team, text });
  }
  /** Host mengeluarkan pemain dari lobby; akunnya tidak bisa masuk lagi ke room ini. */
  kick(s) { const ws = s.ws; this.out.add(s.acc); for (const q of this.seats.filter((q) => q.acc === s.acc)) { this.send(q, { t: 'err', msg: 'The host removed you from this room.' }); if (q.ws) q.ws.seat = null; this.leave(q, false); } return ws; }
  message(s, m) {
    if (m.t === 'chat') { this.chat(s, m); return; }
    // epoch menolak input dari sesi sebelum sambung ulang, yang nomor urutnya sudah tidak berlaku
    if (m.t === 'i' && this.g && m.e === s.epoch && Array.isArray(m.a) && m.a.length <= 16 && Number.isInteger(m.s)) {
      const f = this.g.f[s.id]; if (!f) return; let n = m.s;
      if (Number.isFinite(m.v)) f.view = Math.max(this.g.k - REWIND, Math.min(this.g.k, Math.round(m.v)));
      for (const a of m.a) { const I = unpackInput(a); if (I && n > (s.q.at(-1)?.n ?? s.ack)) s.q.push({ n, I }); n++; }
      while (s.q.length > 12) this.merge(s);
    } else if (m.t === 'side' && this.teams && !this.g) { if (this.free(1 - s.team) > 0) { s.team = 1 - s.team; this.lobby(); } } else if (m.t === 'seek' && s === this.host && this.teams && !this.g && !this.open) {
      // party mencari lawan: masuk ke room terbuka yang muat, atau membuka room ini untuk orang lain
      if (this.free(0) < SIDE && this.free(1) < SIDE) return; const r = this.find(this); if (r) this.moveTo(r); else { this.open = true; this.lobby(); }
    } else if (m.t === 'open' && s === this.host && this.made && !this.g) {
      if (m.on && !this.open && this.taken(s.acc)) this.send(s, { t: 'chat', text: 'You already have a public room.' }); else this.setOpen(!!m.on); this.lobby();
    } else if (m.t === 'kick' && s === this.host && !this.g) { const q = this.online.find((o) => o.name === m.name); if (q && q.acc !== s.acc) this.kick(q);
    } else if (m.t === 'cls' && CLASS_IDS.includes(m.cls)) { s.cls = m.cls; this.lobby(); } else if (m.t === 'start' && s === this.host) this.start();
  }
  // buang satu input tertua, tapi tombol sekali tekan tetap terbawa
  merge(s) { const a = s.q.shift(), b = s.q[0]; if (a.I.roll) b.I.roll = true; if (a.I.skill >= 0 && b.I.skill < 0) b.I.skill = a.I.skill; }
  feed(s) {
    const f = this.g.f[s.id]; s.fat = s.q.length > 4 ? s.fat + 1 : 0; if (s.fat > 45) { s.fat = 0; this.merge(s); }
    // antrean sempat kosong: tunggu 3 input dulu supaya jitter tidak terus memutus gerak
    if (s.dry && s.q.length < 3 && s.dry < 15) { s.dry++; f.inp = { ...(s.last ?? { mx: 0, mz: 0, atk: false }), roll: false, skill: -1 }; return; }
    const q = s.q.shift(); if (q) { s.ack = q.n; s.last = q.I; s.dry = 0; f.inp = { ...q.I }; return; }
    s.dry++; f.inp = s.last && s.dry < 15 ? { ...s.last, roll: false, skill: -1 } : { mx: 0, mz: 0, atk: false, skill: -1, roll: false };
  }

  loop() {
    const now = performance.now(), dt = Math.min(0.25, (now - this.last) / 1000); this.last = now;
    this.empty = this.online.length ? 0 : this.empty + dt; if (this.empty > (this.g ? EMPTY_CLOSE : 0)) { this.close(); return; }
    if (!this.g) return; // match hanya dimulai host
    this.acc += dt;
    while (this.acc >= TICK && this.g) {
      this.acc -= TICK; const g = this.g; for (const s of this.seats) if (s.id !== null && s.ws) this.feed(s); g.update(TICK); if (g.phase === 'fight') this.fought += TICK;
      const alive = g.f.filter((f) => !f.gone).length; this.solo = alive < 2 && !this.raid && !this.teams ? this.solo + TICK : 0; if (this.solo > SOLO_END && g.phase === 'fight') g.left = 0;
      if (g.k % SNAP_EVERY === 0 || this.ended) this.snap(); if (this.ended) this.finish();
    }
  }
  snap() {
    const g = this.g, b = { t: 's', k: g.k, p: PHASES.indexOf(g.phase), l: Math.round(g.left * 100) / 100, r: g.rush ? 1 : 0, b: g.mark?.id ?? -1, e: Math.max(0, Math.round(g.enterLeft * 10) / 10), g: g.gates.reduce((n, o, i) => n | (o ? 1 << i : 0), 0), ...(this.teams && { n: g.round, w: g.score }), f: g.f.map(packFighter), v: this.ev }, head = JSON.stringify(b).slice(0, -1); this.ev = [];
    for (const s of this.seats) if (s.ws && s.id !== null) { if (s.ws.bufferedAmount > 1e6) s.ws.terminate(); else this.send(s, `${head},"a":${s.ack},"m":${JSON.stringify(packMe(g.f[s.id]))}}`); }
  }
  // perlengkapan dari akun (ws.js memperbaruinya saat pemain ganti item), bukan dari pesan pemain
  gearOf(s) { return cleanGear(s.gears?.[s.cls], s.cls); }
  /** Menyerang karakter dari akun sendiri (tab kedua) tidak dihitung sebagai sumbangan. */
  selfHit(f, e, n) { if (!this.raid && this.twins(f, e)) this.seats.find((s) => s.id === f.id).own += n; }
  twins(f, e) { const a = this.seats.find((s) => s.id === f.id), b = this.seats.find((s) => s.id === e.id); return a?.acc && b && a.acc === b.acc; }
  /** Hadiah buronan, dibatasi per pertandingan supaya tidak bisa ditambang. */
  claim(f, e) { const s = this.seats.find((q) => q.id === f.id); if (s && !this.twins(f, e)) s.bounty = Math.min(CASH.bountyMax, s.bounty + 1); }
  /**
   * Bagi cash sesuai sumbangan. Hadiah terkumpul dari semua petarung, lalu tiap orang mendapat porsi sumbangannya; porsi bot hangus.
   * Deathmatch dikali lama bermain, supaya match yang bubar di awal tidak bisa dipakai menambang cash. Raid kalah dibayar sesuai darah boss yang habis. Di 3v3 tim yang kalah menerima sebagian dari porsinya.
   * Yang keluar sendiri sudah tidak punya kursi, jadi tidak dapat. Satu akun hanya dibayar sekali per pertandingan.
   */
  pay() {
    const g = this.g, P = CASH_OF[this.mode], humans = this.roster.filter((r) => r.player).length, twin = this.seats.length - new Set(this.seats.map((s) => s.acc ?? s)).size, paid = new Set();
    const part = this.raid ? (g.win ? 1 : CASH.raidLose * (1 - Math.max(0, g.boss.hp) / g.boss.c.hp)) : Math.min(1, this.fought / (this.teams ? CASH.teamFull : this.length)), pot = ((humans - twin) * P[0] + (this.roster.length - humans) * P[1]) * part * (this.roster.length - twin > 1 ? 1 : 0);
    const all = g.f.reduce((n, f) => n + (f.boss ? 0 : g.worth(f)), 0) - this.seats.reduce((n, s) => n + s.own, 0);
    const list = this.seats.filter((s) => s.id !== null && s.acc).map((s) => ({ s, share: all > 0 ? Math.max(0, g.worth(g.f[s.id]) - s.own) / all : 0 })).sort((a, b) => b.share - a.share), jobs = [];
    for (const { s, share } of list) {
      if (paid.has(s.acc)) continue; paid.add(s.acc); const bounty = Math.round((s.bounty ?? 0) * CASH.bounty * part), total = Math.round(pot * share * (this.teams && g.f[s.id].team !== g.win ? CASH.teamLose : 1)) + bounty;
      jobs.push(this.credit(s, total, `${this.mode} ${this.code}: ${Math.round(share * 100)}%`, { t: 'pay', raid: this.raid, win: this.teams ? g.f[s.id].team === g.win : g.win, share, bounty, total }));
    } return Promise.all(jobs);
  }
  /** Simpan hadiah lalu kabari pemain. Database yang sedang tersendat dicoba lagi; ref menjaga hadiahnya tidak masuk dua kali. */
  async credit(s, total, why, msg) {
    const ref = randomUUID();
    for (const pause of [500, 2000, 8000, 30000, 0]) try { const cash = await this.store.pay(s.acc, total, why, ref); this.send(s, { ...msg, cash }); return; } catch (e) { console.error(`cash untuk akun ${s.acc} belum tersimpan:`, e.message); await new Promise((ok) => setTimeout(ok, pause)); }
  }
  /** Simpan hasil match untuk statistik; yang keluar sendiri sudah tidak punya kursi, jadi tidak tercatat. */
  async record() {
    const g = this.g, top = g.rank()[0], seen = new Set(), rows = [];
    for (const s of this.seats) { const f = g.f[s.id]; if (s.id === null || !f || !s.acc || seen.has(s.acc)) continue; seen.add(s.acc); rows.push([randomUUID(), s.acc, { mode: this.mode, won: this.teams ? f.team === g.win : this.raid ? !!g.win : f === top, kills: f.kills, deaths: f.deaths, dmg: Math.round(f.dmg) }]); }
    for (const pause of [1000, 5000, 20000, 0]) try { for (const r of rows) await this.store.addPlayed(...r); return; } catch (e) { console.error('statistik belum tersimpan:', e.message); await new Promise((ok) => setTimeout(ok, pause)); }
  }
  finish() { this.record(); this.pay(); this.g = null; this.ended = false; this.acc = 0; this.seats = this.online; for (const s of this.seats) s.id = null; this.lobby(); }
  /** Kesalahan di satu pertandingan hanya menutup room ini, bukan server. */
  crash(e) { console.error(`room ${this.code} (${this.mode}) ditutup:`, e); for (const s of this.online) { this.send(s, { t: 'gone' }); s.ws.seat = null; } this.seats = []; this.close(); }
  close() { clearInterval(this.timer); this.onClose(this); }
}
