// Mesin suara. Bunyinya dihitung synth.js di pekerja latar, lagunya berkas mp3 di public/music; berkas ini hanya memutar, menempatkan, dan mencampur.
import { JOBS, SR, make } from './synth.js';
import Work from './synthwork.js?worker&inline';

// Rekaman per kelas (berkas wav kiriman user): Assassin, lalu b = Berserker, m = Mage, sisanya panah Archer. ALT = bunyi buatan yang dipakai kalau rekamannya belum siap.
const WAV = import.meta.glob('./assets/sfx/*.wav', { query: '?url', import: 'default', eager: true });
const CLIPS = { combo1: 'combo_swing_1', combo2: 'combo_swing_2', combo3: 'combo_swing_3', damage1: 'damage1', damage2: 'damage2', damage3: 'damage3', stepL: 'footstep_left', stepR: 'footstep_right', skillDash: 'skill_dash',
  bCombo1: 'berserker_combo1', bCombo2: 'berserker_combo2', bCombo3: 'berserker_combo3', bVoice1: 'berserker_attack_voice1', bVoice2: 'berserker_attack_voice2', bVoice3: 'berserker_attack_voice3',
  mCast: 'sorceress_fx_attack12', mCast3: 'sorceress_fx_attack3', mVoice1: 'sorceress_voice_attack1', mVoice2: 'sorceress_voice_attack2', mVoice3: 'sorceress_voice_attack3',
  arrowFire1: 'archer_arrowfire1', arrowFire2: 'archer_arrowfire2', arrowHit: 'archer_arrow_impact2', bowString: 'trishot_bowstring', triFire: 'trishot_fire', triHit: 'trishot_hit' };
const ALT = { combo1: 'swing', combo2: 'swing', combo3: 'swing', damage1: 'hit', damage2: 'hit', damage3: 'hit', stepL: 'foot', stepR: 'foot', skillDash: 'dash', bCombo1: 'heavy', bCombo2: 'heavy', bCombo3: 'heavy', mCast: 'zap', mCast3: 'zap', arrowFire1: 'bow', arrowFire2: 'bow', triFire: 'bow', arrowHit: 'hit', triHit: 'hit' };
/** Baca wav PCM 16-bit satu kanal tanpa AudioContext, supaya bisa disiapkan sebelum pemain menekan apa pun. */
async function clip(name, file) {
  const d = new DataView(await (await fetch(WAV[`./assets/sfx/${file}.wav`])).arrayBuffer()); let p = 12, rate = 44100;
  while (p + 8 <= d.byteLength) { const id = d.getUint32(p), n = d.getUint32(p + 4, true); p += 8; if (id === 0x666d7420) rate = d.getUint32(p + 4, true); if (id === 0x64617461) { const x = new Float32Array(n >> 1); for (let i = 0; i < x.length; i++) x[i] = d.getInt16(p + i * 2, true) / 32768; const b = new AudioBuffer({ length: x.length, sampleRate: rate, numberOfChannels: 1 }); b.copyToChannel(x, 0); bank.sfx[name] = [{ b, last: -1 }]; return; } p += n + (n & 1); }
}

// keras, kiriman gema, dan jeda minimum antar bunyi yang sama (detik)
const LV = {
  swing: [0.46, 0.12], heavy: [0.62, 0.2], hit: [0.95, 0.16, 0.035], crit: [0.85, 0.28, 0.05], slam: [0.85, 0.3, 0.06], boom: [1, 0.4, 0.07], whirl: [0.55, 0.2], dash: [0.6, 0.2], ice: [0.5, 0.45], icehit: [0.8, 0.3, 0.045], bow: [0.8, 0.15, 0.03], zap: [0.55, 0.25, 0.03], warp: [0.6, 0.35], roll: [0.42, 0.1],
  combo1: [0.42, 0.12], combo2: [0.5, 0.12], combo3: [0.6, 0.18], damage1: [1.5, 0.16, 0.035], damage2: [0.95, 0.16, 0.035], damage3: [1.3, 0.2, 0.035], stepL: [0.3, 0.06, 0.05], stepR: [0.3, 0.06, 0.05], skillDash: [0.45, 0.2],
  bCombo1: [0.7, 0.14, 0.05], bCombo2: [0.65, 0.14, 0.05], bCombo3: [0.85, 0.24, 0.05], bVoice1: [0.42, 0.14, 0.08], bVoice2: [0.45, 0.14, 0.08], bVoice3: [0.5, 0.18, 0.08], fist: [0.95, 0.16, 0.035],
  mCast: [0.5, 0.25, 0.05], mCast3: [0.5, 0.3, 0.05], mVoice1: [0.44, 0.14, 0.08], mVoice2: [0.4, 0.14, 0.08], mVoice3: [0.42, 0.18, 0.08], orbHit: [0.8, 0.28, 0.035],
  arrowFire1: [0.6, 0.12, 0.03], arrowFire2: [0.6, 0.12, 0.03], arrowHit: [0.85, 0.14, 0.035], bowString: [0.28, 0.08, 0.05], triFire: [0.7, 0.18, 0.05], triHit: [0.75, 0.18, 0.045],
  kill: [0.85, 0.4], dead: [0.8, 0.45], orb: [0.5, 0.45], revive: [0.7, 0.5], roar: [1, 0.5, 0.3], step: [0.75, 0.25, 0.08], foot: [0.24, 0.06, 0.05], gate: [0.95, 0.5], count: [0.75, 0.4], gong: [0.75, 0.45], horn: [0.7, 0.5], win: [0.85, 0.4], lose: [0.8, 0.45], cheer: [0.4, 0.4], tick: [0.18, 0.04, 0.03], press: [0.5, 0.1], buy: [0.55, 0.25], equip: [0.7, 0.2],
};
const DUCK = { boom: 0.5, kill: 0.55, dead: 0.4, roar: 0.5, gong: 0.6, horn: 0.55, win: 0.15, lose: 0.15, gate: 0.6, crit: 0.8 };
const PLACE = { menu: ['torch', 0.34], dm: ['desert', 0.2], team: ['pit', 0.26], raid: ['ice', 0.24] };
// lagu tiap tempat; 3v3 dan Boss Raid berbagi lagu yang sama
const SONGS = { menu: 'lobby', dm: 'deathmatch', team: 'pvp', raid: 'pvp' };
const bank = { sfx: {}, loop: {}, room: {} };
let E = null, made = false, muted = false, paused = false, song = null, place = null, heat = 0, want = null;
/** Keras tiap jenis suara menurut pemain, 0..100. 70 = campuran asli, 100 = sekitar 1,8 kali lebih keras. */
export const VOL = { all: 70, music: 70, fight: 70, amb: 70, ui: 70 };
const UI = new Set(['count', 'gong', 'horn', 'win', 'lose', 'cheer', 'tick', 'press', 'buy', 'equip']), vol = (k) => (VOL[k] / 70) ** 1.6, top = () => (muted ? 0 : 0.8 * vol('all'));
let peek = 0; // menu jeda: suara dibuka sebentar supaya geseran volumenya terdengar
const ear = { x: 0, z: 0, rx: 1, rz: 0 };

const toBuffer = ({ data, loop }) => { const b = new AudioBuffer({ length: data.length, sampleRate: SR, numberOfChannels: 1 }); b.copyToChannel(data, 0); return { b, loop, last: -1 }; };
function store(kind, name, list) { bank[kind][name] = list.map(toBuffer); if (kind === 'room' && E) reverb(E); if (kind === 'loop' && place) setPlace(place, true); }
/** Mulai menghitung semua bunyi. Aman dipanggil berkali-kali; tanpa pekerja latar, dicicil satu per satu. */
export function warm() {
  if (made || typeof AudioBuffer === 'undefined') return; made = true; for (const n in CLIPS) clip(n, CLIPS[n]).catch(() => {});
  const slow = () => { let i = 0; const next = () => { if (i >= JOBS.length) return; const [k, n] = JOBS[i++]; if (!bank[k][n]) store(k, n, make(k, n)); setTimeout(next, 60); }; next(); };
  try { const w = new Work(); w.onmessage = ({ data: m }) => { if (!m.done) store(m.kind, m.name, m.list); }; w.onerror = (e) => { e.preventDefault?.(); w.terminate(); slow(); }; } catch { slow(); }
}

function reverb(e) { const [l, r] = bank.room.room; if (!l) return; const R = e.ac.sampleRate, k = SR / R, b = new AudioBuffer({ length: Math.floor(l.b.length / k), sampleRate: R, numberOfChannels: 2 }); // ConvolverNode menolak laju yang beda dari perangkat (mis. 48 kHz)
  [l, r].forEach((q, c) => { const x = q.b.getChannelData(0), o = b.getChannelData(c); for (let i = 0; i < o.length; i++) { const p = i * k, j = p | 0; o[i] = x[j] + ((x[j + 1] ?? 0) - x[j]) * (p - j); } }); e.conv.buffer = b; }
/** Rangkaian pencampur. ac boleh konteks biasa atau OfflineAudioContext (untuk diperiksa). */
function rig(ac, dest = ac.destination) {
  const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, e = { ac, voices: 0, seen: {}, deck: {} };
  // pembatas lembut paling akhir: seramai apa pun, tidak pecah
  const clip = ac.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); } clip.curve = curve; clip.connect(dest);
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 3.2; comp.attack.value = 0.004; comp.release.value = 0.18; comp.connect(clip);
  e.master = G(top(), comp); e.sfx = G(0.9, e.master); e.duck = G(1, e.master); e.music = G(0.62 * vol('music'), e.duck); e.amb = G(vol('amb'), e.master); e.conv = ac.createConvolver(); e.conv.connect(G(0.5, e.master)); e.wet = G(1, e.conv);
  if (bank.room.room) reverb(e);
  return e;
}
function start() {
  if (E) return true; try { E = rig(new (window.AudioContext || window.webkitAudioContext)()); } catch { return false; }
  document.addEventListener('visibilitychange', flow); setInterval(tick, 60); return true;
}
/** Tab disembunyikan atau game dijeda: seluruh suara ikut berhenti. */
const quiet = () => (paused && !peek) || document.hidden;
const flow = () => { if (E && quiet()) Object.values(E.deck).forEach((d) => d.el.pause()); if (E) (quiet() ? E.ac.suspend() : E.ac.resume()).catch?.(() => {}); };
export function initAudio() { warm(); if (start()) flow(); }
export function toggleMute() { muted = !muted; if (E) E.master.gain.setTargetAtTime(top(), E.ac.currentTime, 0.03); return muted; }
/** Atur keras satu jenis suara. sample = bunyikan contohnya (saat geseran dilepas). */
export function setVolume(k, v, sample) {
  VOL[k] = Math.max(0, Math.min(100, Math.round(v) || 0)); if (!E) return; const t = E.ac.currentTime, to = (g, x) => g.gain.setTargetAtTime(x, t, 0.03); to(E.master, top()); to(E.music, 0.62 * vol('music')); to(E.amb, vol('amb'));
  if (paused) { clearTimeout(peek); peek = setTimeout(() => { peek = 0; flow(); }, 2200); flow(); } if (sample && (k === 'fight' || k === 'ui' || k === 'all')) setTimeout(() => sfx(k === 'ui' ? 'equip' : 'slam'), paused ? 90 : 0);
}
export const suspend = (p) => { paused = !!p; clearTimeout(peek); peek = 0; flow(); };

/** Telinga di titik yang dilihat kamera; (rx, rz) arah kanan layar. */
export function listen(x, z, rx, rz) { ear.x = x; ear.z = z; ear.rx = rx; ear.rz = rz; }
const pan = (p) => (p ? Math.max(-0.75, Math.min(0.75, ((p.x - ear.x) * ear.rx + (p.z - ear.z) * ear.rz) / 13)) : 0);
/** Bunyikan efek n. v = keras 0..1, p = tempatnya di dunia (boleh kosong). */
export function sfx(n, v = 1, p = null) { if (E && E.ac.state === 'running' && !muted) play(E, n, v, p, E.ac.currentTime); }
function play(e, n, v, p, t) {
  const real = CLIPS[n]; if (real && !bank.sfx[n]) n = ALT[n];
  const L = bank.sfx[n], [g, send, gap = 0.02] = LV[n] ?? [0.5, 0.2], my = vol(UI.has(n) ? 'ui' : 'fight'); if (!L || !my || !(v > 0.03) || e.voices > 44 || t - (e.seen[n] ?? -9) < gap) return; e.seen[n] = t;
  let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === L[0].last) i = (i + 1) % L.length; L[0].last = i;
  const ac = e.ac, s = ac.createBufferSource(), a = ac.createGain(), q = ac.createStereoPanner(), w = ac.createGain(), far = Math.max(0, 1 - v); s.buffer = L[i].b; s.playbackRate.value = L.length > 1 || real || n === 'whirl' || n === 'dash' ? 0.94 + Math.random() * 0.12 : 1; a.gain.value = g * v * my; q.pan.value = pan(p); w.gain.value = send * (1 + far * 1.5);
  // yang jauh terdengar lebih redup dan lebih bergema
  if (far > 0.25) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400 + 15000 * (1 - far) ** 2; s.connect(f).connect(a); } else s.connect(a);
  a.connect(q); q.connect(e.sfx); q.connect(w).connect(e.wet); e.voices++; s.onended = () => { e.voices--; q.disconnect(); w.disconnect(); }; s.start(t);
  const d = DUCK[n]; if (d && v > 0.5 && my > 0.3) { const k = e.duck.gain; k.cancelScheduledValues(t); k.setTargetAtTime(d, t, 0.015); k.setTargetAtTime(1, t + (n === 'win' || n === 'lose' ? 4 : 0.22), n === 'win' || n === 'lose' ? 0.8 : 0.35); }
}

// ---------- suasana tempat ----------
/** Ganti suasana: 'menu', 'dm', 'team', 'raid', atau null. */
export function setPlace(p, again) {
  if (p === place && !again) return; place = p; if (!E) return; const [n, g] = PLACE[p] ?? [], t = E.ac.currentTime; if (E.air?.n === n) return; const L = n && bank.loop[n]; if (E.air) { const o = E.air; o.g.gain.setTargetAtTime(0, t, 0.5); o.s.forEach((s) => s.stop(t + 3)); E.air = null; } if (!L) return;
  const G = E.ac.createGain(); G.gain.value = 0; G.gain.setTargetAtTime(g, t, 1.2); G.connect(E.amb); E.air = { n, g: G, s: L.map((x, i) => { const s = E.ac.createBufferSource(), q = E.ac.createStereoPanner(); s.buffer = x.b; s.loop = true; q.pan.value = i ? 0.8 : -0.8; s.connect(q).connect(G); s.start(t, i * 1.7); return s; }) };
}

// ---------- lagu ----------
/** Mainkan lagu tempat: 'menu', 'dm', 'team', 'raid'. */
export function startMusic(theme = 'dm') { want = SONGS[theme]; }
export function stopMusic() { want = null; if (song) { fadeSong(song, 0.5); song = null; } }
/** Panasnya pertarungan 0..3: lagu sedikit mengeras saat ramai. */
export const setHeat = (h) => { heat = h; };
export const audioState = () => ({ ready: Object.values(bank).reduce((a, k) => a + Object.keys(k).length, 0), of: JOBS.length, ctx: E?.ac.state, song: song?.file ?? null, at: song?.el.currentTime, playing: Object.values(E?.deck ?? {}).filter((d) => !d.el.paused).map((d) => d.file), heat, place: E?.air?.n ?? null, voices: E?.voices });
/** Redupkan dengan tetapan waktu k detik, lalu hentikan pemutarnya. */
function fadeSong(d, k) { const t = E.ac.currentTime; d.g.gain.cancelScheduledValues(t); d.g.gain.setTargetAtTime(0, t, k / 2); d.off = setTimeout(() => d.el.pause(), k * 3000); }
/** Satu pemutar per lagu, dipakai ulang: elemen audio hanya boleh disambungkan sekali. */
function openSong(e, file) {
  let d = e.deck[file]; if (!d) { const el = new Audio(`/music/${file}.mp3`), g = e.ac.createGain(); el.loop = true; e.ac.createMediaElementSource(el).connect(g).connect(e.music); d = e.deck[file] = { file, el, g }; }
  clearTimeout(d.off); d.el.currentTime = 0; d.wait = 0; d.lv = -1; d.g.gain.cancelScheduledValues(0); d.g.gain.value = 0; return d;
}
function tick() {
  if (!E || E.ac.state !== 'running' || quiet()) return; const t = E.ac.currentTime;
  if (want && song?.file !== want) { if (song) fadeSong(song, 0.8); song = openSong(E, want); }
  if (!song) return; if (song.lv !== heat) { song.lv = heat; song.g.gain.setTargetAtTime(0.82 + heat * 0.06, t, 0.6); }
  // gagal mengunduh atau ditolak browser: coba lagi tiap 3 detik
  if (song.el.paused && t >= song.wait) { song.wait = t + 3; if (song.el.error) song.el.load(); song.el.play().catch(() => {}); }
}

/** Rekam tanpa pengeras suara, untuk pemeriksaan: fn(alat) menjadwalkan, hasilnya puncak dan keras rata-rata tiap kanal. */
export async function probe(sec, fn) {
  const ac = new OfflineAudioContext(2, Math.ceil(sec * SR), SR), was = muted; muted = false; const e = rig(ac); muted = was; fn({ sfx: (n, v, t, p) => play(e, n, v, p, t) });
  const b = await ac.startRendering(); return { b, ch: [0, 1].map((c) => { const x = b.getChannelData(c); let p = 0, s = 0; for (const v of x) { p = Math.max(p, Math.abs(v)); s += v * v; } return { peak: +p.toFixed(3), rms: +(10 * Math.log10(s / x.length + 1e-12)).toFixed(1) }; }) };
}
