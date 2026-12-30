import './style.css';
import { Meter } from './meter.js';
import './lobby.css';
import * as THREE from 'three';
import { GFX, Mirror, Post } from './post.js';
import { BAKES, G, bakeNoise } from './shade.js';
import { buildArena, DIRS } from './arena.js';
import { buildIce } from './icearena.js';
import { buildPit } from './pitarena.js';
import { Chase } from './chase.js';
import { makeBoss } from './boss.js';
import { BOSS, CASTS } from './raid.js';
import { MODES, cleanMode } from './proto.js';
import { buildDungeon } from './dungeon.js';
import { makeModel, ready } from './model.js';
import { Inventory } from './inventory.js';
import { SLOTS, botSet, cleanGears } from './gear.js';
import { Animator } from './anim.js';
import { GLOW } from './bow.js';
import { STRIKE, landed, loosed, weight } from './feel.js';
import { Game, ORBS, angDiff } from './game.js';
import { CLASSES, CLASS_ACT, CLASS_IDS, cleanClass, fillClasses, skillAt } from './classes.js';
import { Fx, Trail, DASHC, GOLD } from './fx.js';
import { css, Hud, $ } from './hud.js';
import { ACTS, norm, actOf, bound, keyOf, rebind, resetKeys, dumpKeys, loadKeys } from './keys.js';
import { Net, NetGame, Account } from './net.js';
import { initAudio, sfx, startMusic, stopMusic, toggleMute, suspend, warm, listen, setPlace, setHeat, audioState, probe, setVolume, VOL } from './audio.js';

const cv = $('#gl'), // kanvas padat tanpa kedalaman: semua adegan digambar ke sasaran sendiri, jadi browser tinggal menempel hasilnya tanpa mencampur
  gl2 = cv.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance' }), rd = new THREE.WebGLRenderer({ canvas: cv, context: gl2 ?? undefined, antialias: false, powerPreference: 'high-performance' }); bakeNoise(rd);
rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFShadowMap; rd.toneMapping = THREE.ACESFilmicToneMapping; rd.toneMappingExposure = 1.24;
const cam = new THREE.PerspectiveCamera(38, 1, 0.5, 170);
const world = new THREE.Scene(), arena = buildArena(world), ice = buildIce(world, arena.lights), fx = new Fx(world), dun = buildDungeon(rd), chase = new Chase(cam); let pit = null; // arena 3v3 dibuat saat pertama dimainkan, supaya halaman awal tetap cepat

// lingkungan pantulan untuk logam: hangat di atas, ungu di samping
{
  const s = new THREE.Scene(); s.background = new THREE.Color('#15121c');
  const b = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  b('#ffd9a0', 5, 5, 3, 1, 6, 3); b('#7a6cd0', 1.5, 3, 5, -6, 1, -2); b('#ff8a3a', 3, 2, 3, 6, 1, 2); b('#a8b4d8', 1.8, 7, 2, 0, 2, -7); b('#4a3a30', 1, 12, 12, 0, -5, 0);
  const env = () => { const pm = new THREE.PMREMGenerator(rd); world.environment = dun.scene.environment = pm.fromScene(s, 0.03).texture; pm.dispose(); }; env(); world.environmentIntensity = 0.55; dun.scene.environmentIntensity = 0.6; BAKES.push(() => bakeNoise(rd), env);
}

const post = new Post(rd), mirror = new Mirror(rd, arena), mirrorD = new Mirror(rd, dun, -0.096), mirrorC = new Mirror(rd, { water: { uniforms: fx.cracks.reflect }, pools: [fx.cracks.pool], lights: { root: { visible: true } }, noMirror: [] }), view = { sun: arena.sun, tint: new THREE.Color(), vol: 1, warm: 1 }; let scene = world;
let W = 1, H = 1, q = 1, draws = 3; // draws: sisa gambar yang masih harus dibuat saat jeda
let home = 0.88; // lobby digambar sedikit lebih kecil daripada arena: tulisannya HTML, jadi tetap tajam
function resize() {
  W = innerWidth; H = innerHeight; cam.aspect = W / H; cam.updateProjectionMatrix(); const pr = Math.min(devicePixelRatio, post.g.pr) * q * home;
  rd.setPixelRatio(pr); rd.setSize(W, H, false); post.setSize(Math.round(W * pr), Math.round(H * pr));
  sparkSize(); draws = 3;
}
/** Ukuran percikan mengikuti sudut pandang kamera. */
function sparkSize() { fx.pts.material.uniforms.px.value = (H * Math.min(devicePixelRatio, post.g.pr) * q) / (2 * Math.tan((cam.fov * Math.PI) / 360)); }
addEventListener('resize', resize); resize();
// browser me-reset kartu grafis (driver macet, laptop bangun dari tidur): tekstur yang digambar sekali dibuat lagi, sisanya dipulihkan three
cv.addEventListener('webglcontextrestored', () => { for (const f of BAKES) f(); dun.refresh(); post.fresh = true; meter.renew(); draws = 3; });

const save = { get(k, d) { try { return localStorage.getItem('eg_' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('eg_' + k, v); } catch { /* penyimpanan diblokir: abaikan */ } } };

/** Kualitas grafis: resolusi, bayangan, dan efek layar. Tersimpan di browser ini. */
function setGfx(n, keep = true) { if (!GFX[n]) n = 'high'; if (keep) save.set('gfx', n); post.set(n); const s = arena.sun.shadow; s.mapSize.set(GFX[n].shadow, GFX[n].shadow); s.map?.dispose(); s.map = null; q = 1; resize(); document.querySelectorAll('.gfx button[data-g]').forEach((b) => (b.ariaPressed = b.dataset.g === n)); }
document.querySelectorAll('.gfx:not(.shakeO)').forEach((e) => { e.innerHTML = `<span>Quality</span>${Object.entries(GFX).map(([k, v]) => `<button type="button" data-g="${k}">${v.name}</button>`).join('')}`; e.onclick = (v) => { const b = v.target.closest('button'); if (b) setGfx(b.dataset.g); }; }); setGfx(save.get('gfx', 'high'), false);
/** Penghitung FPS: dinyalakan dari Settings atau menu jeda, tersimpan di browser ini. */
const meter = new Meter(rd.getContext());
function setFps(on, keep = true) { if (keep) save.set('fps', on ? '1' : '0'); meter.set(on); document.querySelectorAll('.fpsO button').forEach((b) => (b.ariaPressed = (b.dataset.f === '1') === on)); }
document.querySelectorAll('.gfx:not(.shakeO)').forEach((e) => { const o = document.createElement('div'); o.className = 'gfx fpsO'; o.role = 'group'; o.ariaLabel = 'FPS counter'; o.innerHTML = '<span>Show FPS</span><button type="button" data-f="0">Off</button><button type="button" data-f="1">On</button>'; o.onclick = (v) => { const b = v.target.closest('button'); if (b) setFps(b.dataset.f === '1'); }; e.after(o); }); setFps(save.get('fps', '0') === '1', false);
/** Guncangan kamera: mati, pelan, atau penuh. Bawaannya mengikuti setelan kurangi gerak di perangkat. */
const SHAKE = { 0: 'Off', 0.4: 'Low', 1: 'Full' }; let quake = 1;
function setShake(v, keep = true) { quake = SHAKE[v] ? +v : 1; if (keep) save.set('shake', String(v)); document.querySelectorAll('.shakeO button').forEach((b) => (b.ariaPressed = +b.dataset.k === quake)); }
document.querySelectorAll('.shakeO').forEach((o) => { o.innerHTML = `<span>Screen shake</span>${['0', '0.4', '1'].map((k) => `<button type="button" data-k="${k}">${SHAKE[k]}</button>`).join('')}`; o.onclick = (v) => { const b = v.target.closest('button'); if (b) setShake(b.dataset.k); }; });
setShake(save.get('shake', matchMedia('(prefers-reduced-motion: reduce)').matches ? '0' : '1'), false);
/** Geseran kamera saat ini. Dua gelombang per sumbu, jadi terasa terhantam lalu mereda, bukan bergetar acak tiap frame. */
const jolt = (k) => { const s = fx.shake * fx.shake * k * quake * 0.5; return [0, 2.1, 4.4].map((o) => s && s * (Math.sin(T * 47 + o) * 0.62 + Math.sin(T * 79 + o * 2.7) * 0.38)); };

// ---------- tombol keyboard ----------
loadKeys(save.get('keys', '')); let asking = null; // aksi yang sedang menunggu tombol baru
/** Daftar tombol di Settings, dengan nama skill kelas yang dipilih. */
function drawKeys(msg = '') {
  $('#binds').replaceChildren(...Object.entries(ACTS).map(([a, [n]]) => { const d = document.createElement('div'), s = document.createElement('span'), b = document.createElement('button'), k = /^s\d$/.test(a) ? CLASSES[cls].skills[+a[1]].name : ''; s.textContent = k ? `${n}: ${k}` : n; b.type = 'button'; b.dataset.a = a; b.textContent = asking === a ? 'Press a key' : keyOf(a); b.ariaLabel = `${s.textContent}, key ${keyOf(a)}`; b.classList.toggle('ask', asking === a); d.append(s, b); return d; }));
  $('#bMsg').textContent = msg || (asking ? 'Press the new key, or Esc to cancel.' : 'Click a key to change it. The left mouse button always attacks, and Esc opens the menu.');
}
const askKey = (a, msg) => { const was = a ?? asking; asking = a; drawKeys(msg); if (was) $(`#binds [data-a="${was}"]`).focus(); };
$('#binds').onclick = (e) => { const b = e.target.closest('button'); if (b) askKey(asking === b.dataset.a ? null : b.dataset.a); };
$('#bReset').onclick = () => { asking = null; resetKeys(); save.set('keys', ''); hud.labels(); drawKeys('Keys are back to default.'); };
addEventListener('keydown', (e) => {
  if (!asking || $('#settings').hidden) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (e.code === 'Escape') { askKey(null); return; }
  const a = asking, had = keyOf(a), code = norm(e.code), other = bound(code) && actOf(code) !== a ? actOf(code) : null; if (!rebind(a, code)) { $('#bMsg').textContent = 'That key cannot be used. Try another one.'; return; }
  save.set('keys', dumpKeys()); hud.labels(); askKey(null, other ? `${ACTS[other][0]} moved to ${had}.` : 'Saved.');
}, true);
addEventListener('keyup', (e) => { if (!$('#settings').hidden && e.target.closest?.('#binds') && e.code === 'Space') e.preventDefault(); }, true); // Spasi yang baru dipasang tidak ikut menekan tombolnya

// ---------- menu ----------
const readGears = () => { try { return cleanGears(JSON.parse(save.get('gear3', '') || save.get('gear2', 'null'))); } catch { return cleanGears(); } };
let state = 'menu', show = null, cls = cleanClass(save.get('cls', 'assassin')), gears = readGears(); const gear = [...gears[cls]]; // gear = milik kelas yang dipilih, isinya diganti di tempat
$('#nm').value = save.get('name', '');
function pickChar(look = gear) {
  if (show) dun.scene.remove(show.m.root);
  const m = makeModel(look, cls), t = show?.an.time; show = { m, an: new Animator(m.bones, cls) }; if (t) show.an.time = t; show.an.play('show', 0.001); dun.scene.add(m.root);
  $('#cName').textContent = CLASSES[cls].name; $('#cDesc').textContent = `${CLASSES[cls].desc}.`; drawKeys(); document.querySelectorAll('.cls button').forEach((b) => (b.ariaPressed = b.dataset.c === cls));
}
/** Ganti kelas dari home atau lobby. Berlaku mulai pertandingan berikutnya. */
const loadGear = () => gears[cls].forEach((s, i) => (gear[i] = s)), keepGear = () => { gears[cls] = [...gear]; save.set('gear3', JSON.stringify(gears)); };
function setClass(c) { cls = c; save.set('cls', c); loadGear(); pickChar(); if (lob) net.send({ t: 'cls', cls }); }
document.querySelectorAll('.cls').forEach((e) => { e.innerHTML = CLASS_IDS.map((c) => `<button type="button" data-c="${c}"><svg aria-hidden="true"><use href="#i-${c}"/></svg><b>${CLASSES[c].name}</b><small>${CLASSES[c].role}</small></button>`).join(''); e.onclick = (v) => { const b = v.target.closest('button'); if (b) setClass(b.dataset.c); }; });
/** Potret sesuatu di ruang menu menjadi gambar. objs menggantikan karakter yang sedang tampil. */
function snap(w, h, pos, look, fov, objs, dim = 1.35) {
  if (objs) { show.m.root.visible = false; dun.scene.add(...objs); dun.scene.updateMatrixWorld(true); }
  const t = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace }), c = new THREE.PerspectiveCamera(fov, w / h, 0.1, 40); c.position.set(...pos); c.lookAt(...look);
  dun.refresh(); rd.setRenderTarget(t); rd.render(dun.scene, c); const b = new Uint8Array(w * h * 4); rd.readRenderTargetPixels(t, 0, 0, w, h, b); rd.setRenderTarget(null); t.dispose(); if (objs) { show.m.root.visible = true; dun.scene.remove(...objs); }
  const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'), im = x.createImageData(w, h), g = (v) => 255 * Math.pow(v / 255, dim);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const s = ((h - 1 - y) * w + i) * 4, d = (y * w + i) * 4; im.data[d] = g(b[s]); im.data[d + 1] = g(b[s + 1]); im.data[d + 2] = g(b[s + 2]); im.data[d + 3] = 255; }
  x.putImageData(im, 0, 0); return k.toDataURL();
}
function portrait() { show.m.root.rotation.y = 0.05; show.m.root.updateMatrixWorld(true); const C = CLASSES[cls], s = C.size, y = s * (C.tall ?? 1), z = C.tall ? 0.42 : 0; return snap(176, 176, [0.55, 2.02 * y, 2.25 * s + z], [0, 1.93 * y, z], 24); }
/** Gambar kartu mode: petarung untuk Deathmatch, boss untuk Boss Raid. */
function modeArt() {
  const pose = (m, x, z, ry, s = 1) => { const a = new Animator(m.bones, m.cls); for (let i = 0; i < 20; i++) a.update(0.05, 'idle'); m.root.position.set(x, 0, z); m.root.rotation.y = ry; m.root.scale.setScalar(s); return m.root; };
  $('#artDm').src = snap(300, 190, [0, 1.75, 3.9], [0, 1.5, 0], 24, [pose(makeModel([4, 4, 4, 4, 4], 'tank'), -0.72, 0, 0.75), pose(makeModel([3, 3, 3, 3, 3]), 0.66, 0, -0.75)], 1.1);
  $('#artTeam').src = snap(300, 190, [0, 1.7, 4.4], [0, 1.42, 0], 26, [pose(makeModel([2, 2, 2, 2, 2], 'archer'), -1.02, -0.5, 0.35), pose(makeModel([1, 1, 1, 1, 1]), 0, 0.25, 0), pose(makeModel([5, 5, 5, 5, 5], 'mage'), 1.02, -0.5, -0.35)], 1.1);
  $('#artRaid').src = snap(300, 190, [0.5, 1.7, 3.6], [0, 1.62, 0], 24, [pose(makeBoss(), 0, 0, 0.2, 0.42)], 1.05);
}

// ---------- pertandingan ----------
let lead = 0 /* waktu yang lewat selama layar muat: api dan air tetap bergerak */, hot = 0, intro = 0, g = null, views = [], player = null, paused = false, over = false, shout = 0, stop = 0, slow = 0, endT = 0; const focus = new THREE.Vector3();
const near = (f) => Math.max(0, 1 - Math.hypot(f.x - focus.x, f.z - focus.z) / 17), ON = {
  act(f, n) { const v = views[f.id]; if (!v) return; if (f.boss) { if (!n) return; v.an.play(n, 0.14); if (n === 'b1' || n === 'b2') setTimeout(() => f.act === n && sfx('heavy', near(f), f), 520); else { const c = CASTS[n]; hud.note(`${c.name}: ${c.tip.toLowerCase()}`, true); sfx(n === 'spikes' ? 'heavy' : n === 'sphere' ? 'ice' : 'roar', 1, f); if (n === 'roar') { fx.shake = 0.9; fx.addRing(f.x, f.z, 9, 0, '#6cd0ff', 0.9); fx.burst(f.x, 3, f.z, 60, '#bfeaff', 12, 0.3, 1, 2); } if (n === 'storm') fx.addRing(f.x, f.z, 3.4, 2, '#6cd0ff', 2.4); } return; } if (n) { v.an.play(n === 'ice' ? 'cast' : n, n[0] === 'a' ? 0.07 : 0.08); if (STRIKE[n]) strike(f, n); } if (n?.[0] === 'a') { if (f.cls === 'assassin') { const go = () => { if (f.act === n) sfx(`combo${n[1]}`, near(f), f); }; n === 'a3' ? later(f, 110 / f.c.aspd, go) : go(); } } else if (n && CLASS_ACT[n] && n !== 'help') { if (SOUND[n]) sfx(SOUND[n], near(f), f); if (n === 'warp') fx.addRing(f.x, f.z, 1.5, 2, '#8fb4ff', 0.6);
    if (n === 'vault') { fx.y0 = f.y; fx.burst(f.x, 0.1, f.z, 14, '#c9a87a', 3.5, 0.28, 0.5, 2); fx.addRing(f.x, f.z, 1.6, 1, '#c9a87a', 0.45); fx.y0 = 0; later(f, 450, () => { if (f.dead) return; fx.y0 = f.y; fx.burst(f.x, 0.1, f.z, 12, '#c9a87a', 3, 0.28, 0.5, 2); fx.y0 = 0; }); }
    if (n === 'rain') { const col = (fx.rainC = GLOW[f.gear?.[4]] ?? GLOW[0]); later(f, 420, () => { if (f.act === n) { fx.skyward(f, col); sfx('triFire', near(f), f); } }); } if (n === 'smash') { fx.burst(f.x, 0.2, f.z, 16, '#c9a87a', 4, 0.3, 0.6, 3); later(f, 750, () => { if (f.act !== n) return; fx.smash(f.x, f.z); sfx('slam', near(f), f); sfx('boom', near(f) * 0.7, f); fx.shake = Math.max(fx.shake, 1.05 * near(f)); if (g.raid) hud.feed(`${hud.nm(f)} draws the boss`); }); } if (n === 'nova') later(f, 290, () => { if (f.act !== n) return; fx.addRing(f.x, f.z, 4.6, 0, '#8adcff', 0.55); fx.burst(f.x, 0.7, f.z, 46, '#bfeaff', 10, 0.24, 0.6, 4); sfx('icehit', near(f), f); }); if (n === 'quake') later(f, 510, () => { if (f.act !== n) return; fx.addRing(f.x, f.z, 4.9, 0, '#ffb45a', 0.6); fx.addRing(f.x, f.z, 3.4, 1, '#c98a30', 0.5); fx.burst(f.x, 0.3, f.z, 50, '#c9a87a', 10, 0.34, 0.8, 9); sfx('slam', near(f), f); fx.crack(f.x, f.z, 4.7, '#ff7a2a', { long: 3.4, deep: 0.3, heat: 0.55, slabs: 22, bits: 12 }); fx.shake = Math.max(fx.shake, 0.7 * near(f)); }); } else if (n === 'roll') sfx('roll', near(f), f); else if (['whirl', 'dash', 'ice'].includes(n)) { sfx(n === 'dash' ? 'skillDash' : n, near(f), f); if (n === 'whirl') { fx.feathers(f.x, 1.1, f.z, 8, 6); fx.addRing(f.x, f.z, 3.6, 0, '#c98a30', 0.6); } if (n === 'ice') fx.addRing(f.x + Math.sin(f.yaw), f.z + Math.cos(f.yaw), 1.6, 0, '#4aa8ff', 0.6); } },
  cross(f) { const x = f.x + Math.sin(f.yaw) * 1.3, z = f.z + Math.cos(f.yaw) * 1.3; fx.burst(x, 1.15, z, 16, '#ffd08a', 6, 0.16, 0.4, 3); sfx('slam', near(f) * 0.3, f); if (near(f) > 0.6) fx.shake = Math.max(fx.shake, 0.3); },
  shot(f, s) { fx.shot(s); if (s.kind !== 'orb') fx.loose(s, GLOW[f.gear?.[4]] ?? GLOW[0]); if (s.kind !== 'orb') sfx(loosed(f.act, s.kind), near(f), f); else if (!STRIKE[f.act]?.fx) sfx('zap', near(f) * 0.8, f); if (f === player && (s.kind === 'heavy' || f.act === 'volley' || f.act === 'am3')) jar(0.28); },
  iceDrop(s) { s.kind === 'meteor' ? fx.meteor(s) : s.kind === 'arrow' ? fx.arrowDrop(s) : fx.iceDrop(s); }, iceHit(s) { if (s.kind === 'meteor') { fx.meteorHit(s); sfx('boom', near(s), s); fx.shake = Math.max(fx.shake, 0.6 * near(s)); return; } if (s.kind === 'arrow') { fx.burst(s.x, 0.2, s.z, 4, '#d9c29a', 3, 0.14, 0.3); sfx('arrowHit', near(s) * 0.35, s); return; } fx.burst(s.x, 0.3, s.z, 12, '#9fdcff', 6, 0.17, 0.45); sfx('icehit', near(s), s); },
  warn(z) { fx.warn(z); }, erupt(z) { fx.erupt(z); const k = Math.max(0.25, 1 - Math.hypot(z.x - focus.x, z.z - focus.z) / 20); sfx(z.kind === 'drop' ? 'icehit' : 'boom', k, z); fx.shake = Math.max(fx.shake, (z.kind === 'drop' ? 0.25 : 0.85) * k); },
  dodge(f) { hud.pop(f, 'Dodge', '#efe7ff', 21); },
  hit(f, e, dm, crit, k) {
    const v = views[e.id], b = e; if (e.boss) { const a = Math.atan2(f.x - e.x, f.z - e.z); e = { x: b.x + Math.sin(a) * 1.3, z: b.z + Math.cos(a) * 1.3 }; } v.flash = b.boss ? 0.12 : 1; fx.burst(e.x, 1.25, e.z, crit ? 20 : 10, k === 'ice' ? '#8fd0ff' : '#ff8a3a', crit ? 8 : 5.5, 0.17, 0.42); fx.burst(e.x, 1.25, e.z, 6, b.boss ? '#bfeaff' : '#c8101a', 4, 0.2, 0.5);
    const mine = f === player || e === player || b === player; if (mine) hot = 5; if (mine) hud.pop(e, dm.toLocaleString('en-US'), e === player ? '#ff3a2e' : crit ? '#ff4a2a' : '#ffeeb0', crit ? 38 : 25, crit); else if (near(e) > 0.35) hud.pop(e, String(dm), '#d9d0be', 16);
    const loud = near(e) * (mine ? 1 : 0.4); // basic attack Assassin: bunyi kena mengikuti nomor pukulan 1-3; skill memakai bunyi biasa
    if (f.cls === 'assassin' && !f.boss && k !== 'ice' && /^a[123]$/.test(f.act)) { sfx(`damage${f.act[1]}`, loud, e); if (crit) sfx('crit', loud * 0.6, e); } else { const own = f.boss ? null : landed(f.cls, k); if (own) { sfx(own, loud, e); if (crit) sfx('crit', loud * 0.5, e); } else sfx(crit ? 'crit' : 'hit', loud, e); }
    if (f.boss || f.cls === 'assassin') return;
    // percikan khas kelas, searah pukulan; yang kena panah atau bola sihir ikut tersentak
    fx.impact(f.cls, f, e, f.cls === 'archer' ? GLOW[f.gear?.[4]] ?? GLOW[0] : null, crit || k !== 'bolt' && f.act !== 'at1' && f.act !== 'at2'); if (k === 'bolt' && !b.boss && !b.dead) v.lean += Math.random() < 0.5 ? 0.15 : -0.15;
    if (f === player) { const w = weight(f.cls, f.act, k, crit); jar(w.shake); freeze(w.stop); }
  },
  kill(f, e, { first, ended, as, bounty }) {
    const v = views[e.id]; v.an.play('dead', 0.06); if (e.boss) { fx.burst(e.x, 2.5, e.z, 160, '#a8e4ff', 16, 0.36, 1.4, 5); fx.addRing(e.x, e.z, 11, 0, '#d8f6ff', 1); fx.shake = 1.2; sfx('roar'); sfx('boom'); hud.feed(`${hud.nm(f)} slew ${hud.nm(e)}`); return; } fx.burst(e.x, 1.1, e.z, 40, '#d01822', 7, 0.27, 0.9); fx.feathers(e.x, 1.2, e.z, 7, 4); sfx(e === player ? 'dead' : 'kill', e === player || f === player ? 1 : near(e) * 0.6, e); if (f === player && g.teams) sfx('cheer', 0.6);
    hud.feed(`${hud.nm(f)} killed ${hud.nm(e)}${f.streak > 1 ? ` <em>(${f.streak} streak)</em>` : ''}${ended > 2 ? ' <em>(streak ended)</em>' : ''}${bounty ? ' <em>(bounty)</em>' : ''}${g.rush ? ' <em>x2</em>' : ''}`);
    if (f === player && !g.raid) { if (first) hud.spree('First blood!'); else if (bounty) hud.spree('Bounty claimed!'); else if (f.streak > 1) hud.spree(`${f.streak} kill streak!`); fx.shake = 0.6; stop = 0.1; } else if (!g.raid && as.includes(player)) hud.note('Assist'); if (e === player) v.by = f;
  },
  bounty(f) { hud.feed(`${hud.nm(f)} leads and has a <em>bounty</em>`); if (f === player) { hud.note('You lead the match. Everyone can see your bounty'); sfx('count', 0.8); } },
  rush() { hud.note('Final minutes: every kill counts double', true); sfx('horn'); },
  revive(f, e) { const v = views[e.id]; v.an.play('idle', 0.35); fx.addRing(e.x, e.z, 2.4, 2, '#7dff9a', 1.2); fx.burst(e.x, 0.8, e.z, 40, '#7dff9a', 5, 0.22, 0.9, -1); sfx('revive', e === player || f === player ? 1 : near(e), e); hud.feed(`${hud.nm(f)} revived ${hud.nm(e)}`); if (e === player) hud.note('You are back up. No more revives for you'); else if (f === player) hud.note(`You revived ${e.name}`); },
  left(f) { hud.feed(`${hud.nm(f)} left`); }, back(f) { hud.feed(`${hud.nm(f)} is back`); },
  spawn(f) { const v = views[f.id]; v.an.play('idle', 0.01); if (g.teams) return; fx.addRing(f.x, f.z, 1.9, 2, f === player ? '#6dff5a' : '#ff8a5a', 1.3); fx.burst(f.x, 1, f.z, 18, '#fff0c0', 4, 0.18, 0.7, 0); if (f === player) { hud.center(''); focus.set(f.x, f.y, f.z); chase.reset(f); post.fresh = true; } },
  blink(f) { fx.addRing(f.x, f.z, 1.9, 2, '#d9a0ff', 1); }, orb(o) { fx.addOrb(o); hud.feed(`${ORBS[o.type].name} appeared`); }, take(f, o) { fx.removeOrb(o); sfx('orb', f === player ? 1 : near(f) * 0.4, f); hud.feed(`${hud.nm(f)} took ${ORBS[o.type].name}`); if (f === player) hud.note(`${ORBS[o.type].name}: ${ORBS[o.type].note}`); },
  /** Ronde baru: bersihkan sisa ronde lama, semua sudah kembali ke panggung. */
  round(n) { for (const o of [...fx.orbs.keys()]) fx.removeOrb(o); watch = null; fallen = 0; shout = 0; post.fresh = true; chase.reset(player); focus.set(player.x, player.y, player.z); roundText(n); },
  won(t, ...s) { const m = player.team; pit.cheer.value = 1; sfx(t === m ? 'horn' : 'gong', 0.8); sfx('cheer'); watch = player.dead ? watch : null; hud.tip = null; hud.center(t < 0 ? 'Round drawn' : t === m ? 'Round won' : 'Round lost', t < 0 ? 'No point for either team' : `${s[m]} to ${s[1 - m]}`); },
  gate(i) { arena.gates[i].open = false; }, ready() { hud.center('Gates closed', 'No way out'); }, count(n) { if (g.mode !== 'dm' && n > 3) return; hud.center(String(n), 'Get ready'); sfx('count'); },
  fight() { hud.center('Fight!'); sfx('gong'); if (!g.teams || g.round === 1) { sfx('horn'); hot = 0; startMusic(g.mode); } fx.shake = 0.5; shout = 1.1; }, timewarn(n) { if (n === 60) { hud.note('One minute left'); sfx('gong', 0.7); } else { hud.note(String(n)); sfx('count', 0.6); } },
  end(r, win) {
    if (g.teams) { ON.endTeam(win); return; } if (!g.raid) { ON.endDm(r); return; }
    stopMusic(); sfx(win ? 'win' : 'lose'); endT = 0; slow = 1; hud.center(win ? 'Victory' : g.left > 0 ? 'Defeated' : 'Time is up', win ? `${BOSS.name} has fallen` : `${BOSS.name} still stands`); css($('#low'), 'opacity', '0');
    for (const f of g.f) { const v = views[f.id]; if (f.boss) { if (!win) { f.act = null; v.an.play('roar', 0.2); v.win = true; } } else if (win && !f.gone && !f.dead) { f.act = null; v.an.play('win', 0.4); v.win = true; } }
  },
  endTeam(win) {
    const m = player.team; stopMusic(); sfx(win === m ? 'win' : 'lose'); if (win === m) sfx('cheer'); endT = 0; slow = 1; hud.center(win < 0 ? 'Draw' : win === m ? 'Victory' : 'Defeat', `${g.score[m]} to ${g.score[1 - m]} in rounds`); $('#spree').className = ''; css($('#low'), 'opacity', '0');
    for (const f of g.f) if (f.team === win && !f.dead && !f.gone) { f.act = null; views[f.id].an.play('win', 0.4); views[f.id].win = true; }
  },
  endDm(r) { stopMusic(); sfx(r.indexOf(player) < 3 ? 'win' : 'lose'); endT = 0; slow = 1; hud.center('Time is up'); $('#spree').className = ''; css($('#low'), 'opacity', '0'); for (const f of g.f) { if (f.dead) { f.dead = 0; f.hp = 1; } f.act = null; views[f.id].an.play(f === r[0] ? 'win' : 'idle', 0.4); } views[r[0].id].win = true; },
};
// efek dibuat setinggi lantai pelakunya
const emit = (k, ...a) => { if (!views.length || (load && load.game !== g)) return; const s = k === 'hit' || k === 'kill' || k === 'revive' ? a[1] : k === 'shot' ? null : a[0]; fx.y0 = s?.y ?? 0; ON[k]?.(...a); fx.y0 = 0; };
/** Guncangan minimal k; tidak ditumpuk supaya kamera tidak liar saat banyak yang kena. */
const jar = (k) => { fx.shake = Math.max(fx.shake, k); };
/** Beku sejenak saat pukulan masuk. Beberapa musuh kena di frame yang sama dihitung satu; sesudahnya ada jeda supaya serangan beruntun tidak tersendat. */
let froze = -1; const freeze = (s) => { if (s && (T === froze || T - froze > 0.2 || T < froze)) { froze = T; stop = Math.max(stop, s); } };
/** Suara orangnya di awal gerakan, lalu bunyi serangan yang puncaknya jatuh tepat saat serangan lepas atau kena. */
function strike(f, n) {
  const s = STRIKE[n], sp = n[0] === 'a' ? f.c.aspd : 1, mine = f === player ? 1 : 0.55; if (s.voice) sfx(s.voice, near(f) * mine, f);
  if (s.fx) later(f, Math.max(0, s.at / sp - s.lead) * 1000, () => { if (f.act === n) sfx(s.fx, near(f), f); });
}
const later = (f, ms, fn) => setTimeout(() => { fx.y0 = f.y; fn(); fx.y0 = 0; }, ms);
const held = {}, tap = { skill: -1, roll: 0 };
const press = (id, on) => { if (id === 'atk') { held.btn = on; if (on) tap.atk = 0.12; } else if (id === 'help') held.help = on; else if (on) id === 'roll' ? (tap.roll = 0.2) : ((tap.skill = +id[1]), (tap.st = 0.3)); };
const hud = new Hud(press);
const BOTS = ['Raka', 'NyiBlorong', 'Mbah_Darmo', 'SultanJkt', 'KeboIreng', 'xBayux', 'Gatot77'];

const roundText = (n) => { const m = player.team, [a, b] = [g.score[m], g.score[1 - m]]; hud.center(`Round ${n}`, n === 1 ? 'First team to win 3 rounds' : a === b ? `Tied at ${a}` : a > b ? `Your team leads ${a} to ${b}` : `Your team trails ${a} to ${b}`); };
function clearMatch() { for (const v of views) { world.remove(v.m.root); v.tr.R.dispose(); v.tr.L.dispose(); } views = []; fx.clear(); stopMusic(); }
/** Pantulan kolam, ditambah pantulan di pusat retakan selama masih menyala (hanya grafis High). */
function reflect() {
  const all = views.map((v) => v.m.root), s = post.g.mirror && fx.cracks.mirror(); mirror.render(world, cam, post.g.mirror, [fx.g], all);
  if (s) { mirrorC.y = s.y + 0.065; mirrorC.render(world, cam, 320, [fx.g], all); s.u.uRef.value = fx.cracks.reflect.uOn.value; }
}
const body = (f) => { const m = f.boss ? makeBoss() : makeModel(f.gear, f.cls); return { m, an: new Animator(m.bones, m.cls), flash: 0, yaw: f.yaw, lean: 0 }; };
/** Pasang pertandingan (bot atau online) ke layar. list = badan petarung yang sudah jadi. */
function enterArena(game, face, list = game.f.map(body)) {
  g = game; player = g.player; views = list; for (const v of views) { world.add(v.m.root); v.tr = { R: new Trail(world), L: new Trail(world) }; }
  arena.gates.forEach((q, i) => { const o = g.gates[i]; q.open = o; q.y = o ? 3.6 : 0; q.v = 0; q.bounced = !o; }); focus.set(player.x, player.y, player.z); post.fresh = true; ice.show(g.raid); fx.cracks.tone.set(g.raid ? '#6f8aa0' : g.teams ? '#5a564a' : '#7a5c3c'); if (g.teams) (pit ??= buildPit(world, arena.lights)).show(true); else pit?.show(false); world.environmentIntensity = g.teams ? 0.36 : 0.55; chase.reset(player); watch = null; fallen = 0; intro = g.raid && g.phase === 'ready' ? 2 : 0;
  hud.reset(player, face, g); if (!g.teams || g.round === 1) hud.note(`${keyOf('cam')}: change camera. Scroll: distance`); if (g.teams && g.phase === 'ready') roundText(g.round); else hud.center(...(intro ? [BOSS.name, 'Defeat it together before time runs out'] : [''])); $('#menu').hidden = $('#result').hidden = $('#pause').hidden = $('#settings').hidden = $('#lobby').hidden = true; inv.hide(); cam.clearViewOffset(); $('#hud').hidden = false; paused = over = false; lead = hot = slow = stop = shout = endT = 0; state = load ? 'load' : 'play'; home = 1; resize(); setPlace(g.mode); for (const k in held) held[k] = false; cv.focus();
}

// ---------- layar muat ----------
let load = null; const nap = () => new Promise((ok) => { const t = setTimeout(ok, 150); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); ok(); })); }), calm = matchMedia('(prefers-reduced-motion: reduce)');
// pandangan menyeluruh di balik layar muat: jarak, tinggi, sudut awal, tinggi titik yang dilihat, dan lengkung naik saat meluncur
const SHOT = { dm: [40, 23, 0.55, 2, 9], team: [27, 15, 0.5, 1, 2], raid: [15, 4.2, 0.6, 3.2, 0] };
/** Masuk arena lewat layar muat: pekerjaan berat dicicil di baliknya, lalu kamera meluncur ke pemain. ready dipanggil setelah arena terpasang. */
async function enter(game, face, ready) {
  const L = (load = { game, ready: false, go: false, skip: false, k: 0, a: 0, t0: performance.now() }), off = () => load !== L, step = async (k, text) => { showLoad.bar(k, text); await nap(); return off(); }, list = [];
  document.activeElement?.blur?.(); showLoad(game); stopMusic(); await new Promise((ok) => setTimeout(ok, 260)); if (off()) return;
  state = 'load'; clearMatch(); $('#menu').hidden = $('#lobby').hidden = $('#result').hidden = true;
  for (const f of game.f) { if (await step(0.06 + (0.44 * list.length) / game.f.length, f.boss ? `Waking the ${f.name}` : `Arming ${f.name}`)) return; list.push(body(f)); }
  if (game.teams && !pit) { if (await step(0.52, 'Raising the platform')) return; pit = buildPit(world, arena.lights); }
  if (await step(0.6, 'Lighting the arena')) return; enterArena(game, face, list); ready?.();
  playFrame(0, 0); if (!await preheat(off)) return;
  L.ready = true; if (await step(0.86, 'Opening the gates') || await step(0.94) || await step(1, 'Ready')) return; $('#load').classList.add('seen');
  // beri waktu membaca; online lebih singkat karena server sudah berjalan
  const hold = game.online ? 1500 : 3000; while (!L.skip && performance.now() - L.t0 < hold) { await nap(); if (off()) return; }
  L.go = true; state = 'play'; $('#load').classList.add('out'); document.body.classList.remove('entering'); cv.focus();
}
/**
 * Semua bahan arena dan efek skill disusun dan digambar sekali di balik layar muat, dengan cahaya dan sasaran gambar yang sama dengan permainan.
 * Tanpa ini tiap skill yang pertama kali keluar menghentikan game sejenak.
 */
async function preheat(off) {
  const back = [], arenas = [arena.lights.root, ice.root, pit?.root];
  const open = (o) => { if (o.isLight || (arenas.includes(o) && !o.visible)) return; if (!o.visible) { o.visible = true; back.push(() => (o.visible = false)); } if (o.frustumCulled) { o.frustumCulled = false; back.push(() => (o.frustumCulled = true)); } o.children.forEach(open); }, close = () => { for (const f of back.splice(0)) f(); };
  world.children.forEach(open); rd.setRenderTarget(post.main); const c = rd.compileAsync({ traverse: (f) => world.traverseVisible(f), traverseVisible() {} }, cam, world); rd.setRenderTarget(null); close(); await Promise.race([c, new Promise((ok) => setTimeout(ok, 8000))]); if (off()) return false;
  world.children.forEach(open); rd.setRenderTarget(post.main); rd.render(world, cam); rd.setRenderTarget(null); close(); return true; // gambar pertama: kartu grafis menyusun jalur gambarnya dan menerima tekstur serta bentuknya
}
function endLoad() { load = null; $('#load').hidden = true; document.body.classList.remove('entering'); }
const TIPS = {
  dm: ['Kills in the last 2 minutes count double.', 'The leader carries a bounty after 3 kills. Everyone can see it.', 'Orbs last 12 seconds. The violet one gives every bonus at once.', 'Jump off the upper floor to escape, or to land on a fight below.', '{roll} rolls straight through hits. Save it for the big ones.'],
  team: ['First team to win 3 rounds takes the match.', 'The fallen wait until the round ends, so stay close to your team.', 'Press {cam} to change the camera and scroll to change its distance.', 'Break line of sight behind the towers when you are outnumbered.', '{roll} rolls straight through hits. Save it for the big ones.'],
  raid: ['Hold {help} beside a fallen teammate for 4 seconds to revive them.', 'Each fighter can be revived only once.', 'Marks on the ice show where the Titan will strike. Move before they burst.', 'Below half health the Titan is enraged. Keep your roll ready.'],
}, GOAL = { dm: 'Most kills in 10 minutes wins', team: 'First to win 3 rounds', raid: 'Bring the Titan down in 5 minutes' };
function showLoad(q) {
  const el = $('#load'), tips = TIPS[q.mode].map((t) => t.replace(/\{(\w+)\}/, (m, k) => keyOf(k))), last = +save.get('tip', 0), me = q.player, groups = q.teams ? [['Your team', q.f.filter((f) => f.team === me.team), 'us'], ['Opponents', q.f.filter((f) => f.team !== me.team), 'them']] : q.raid ? [['Your party', q.f.filter((f) => !f.boss), 'us'], ['Against', q.f.filter((f) => f.boss), 'them']] : [['Fighters', q.f, '']]; save.set('tip', last + 1);
  $('#loT').textContent = MODES[q.mode].name; $('#loG').textContent = GOAL[q.mode]; $('#loTip').textContent = tips[last % tips.length];
  $('#loR').replaceChildren(...groups.map(([name, list, c]) => { const d = document.createElement('div'), h = document.createElement('h3'), ol = document.createElement('ol'); d.className = c; h.textContent = name; ol.append(...list.map((f) => { const li = document.createElement('li'), b = document.createElement('b'), i = document.createElement('span'); b.textContent = f.name; i.textContent = f.boss ? 'Boss' : CLASSES[f.cls].name; li.classList.toggle('you', f === me); li.append(b, i); return li; })); d.append(h, ol); return d; }));
  el.classList.remove('seen', 'out'); el.dataset.mode = q.mode; $('#loB').style.transition = 'none'; showLoad.bar(0, 'Entering'); el.hidden = false; void el.offsetWidth; $('#loB').style.transition = ''; document.body.classList.add('entering');
}
showLoad.bar = (k, text) => { $('#loB').style.transform = `scaleX(${k})`; $('#loB').parentNode.setAttribute('aria-valuenow', Math.round(k * 100)); if (text) $('#loS').textContent = text; };
const lP = new THREE.Vector3(), lA = new THREE.Vector3(), lF = new THREE.Vector3();
/** Selama memuat kamera berputar pelan di atas arena; setelah siap ia turun ke kamera permainan sambil tetap memandang arena. */
function fly(dt) {
  const [d, h, a0, y, up] = SHOT[g.mode], b = g.boss; load.a += dt; if (load.go) load.k = calm.matches ? 1 : Math.min(1, load.k + dt / 1.35); const a = a0 + load.a * 0.06 + (g.mode === 'dm' ? Math.atan2(player.x, player.z) : 0), k = load.k * load.k * load.k * (load.k * (load.k * 6 - 15) + 10), cx = b ? b.x : 0, cz = b ? b.z : 0;
  if (k < 0.7) G.uEye.value.y = 99; if (k >= 1) { /* kamera permainan apa adanya */ } else {
    // titik yang dipandang kamera permainan, sejauh jaraknya ke pemain
    lF.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(Math.hypot(cam.position.x - player.x, cam.position.y - player.y - 1.2, cam.position.z - player.z)).add(cam.position);
    lA.set(cx, y, cz).lerp(lF, k); lP.set(cx + Math.sin(a) * d, h, cz + Math.cos(a) * d); cam.position.lerpVectors(lP, cam.position, k); cam.position.y += Math.sin(k * Math.PI) * up; cam.lookAt(lA);
  }
  if (load.k >= 1) { load = null; $('#load').hidden = true; }
}
function start() {
  if (load) return;
  $('#rCash').textContent = shop ? 'Playing with bots only does not pay gold.' : ''; initAudio(); const face = portrait(), road = (Math.random() * 4) | 0, name = me?.name ?? ($('#nm').value.trim() || 'You'); if (!me) save.set('name', $('#nm').value.trim());
  const mode = gameMode(), difficulty = +document.querySelector('[name=d]:checked').value;
  if (mode === 'raid') { const names = [...BOTS].sort(() => Math.random() - 0.5), sets = [1, 2, 3, 4, 5].sort(() => Math.random() - 0.5); const mates = fillClasses([cls], 3); enter(new Game([{ name, gear, cls, player: true }, ...[0, 1, 2].map((i) => ({ name: names[i], cls: mates[i], gear: SLOTS.map(() => sets[i]) }))], { mode, difficulty, emit }), face); return; }
  if (mode === 'team') {
    const names = [...BOTS].sort(() => Math.random() - 0.5), kinds = [...fillClasses([cls], 2), ...fillClasses([], 3)], me = { name, gear, cls, player: true, team: 0, slot: 1 };
    enter(new Game([me, ...kinds.map((c, i) => ({ name: names[i], cls: c, gear: Array(SLOTS.length).fill(botSet(c, i)), team: i < 2 ? 0 : 1, slot: i < 2 ? i * 2 : i - 2 }))], { mode, difficulty, emit }), face); return;
  }
  const roster = [{ name, gear, cls, road, slot: 0, player: true }], slots = []; for (let i = 0; i < 8; i++) if (i !== road * 2) slots.push([i >> 1, i & 1]);
  const names = [...BOTS].sort(() => Math.random() - 0.5);
  const kinds = fillClasses([cls], 7); slots.forEach(([r, s], i) => roster.push({ name: names[i], cls: kinds[i], gear: Array(SLOTS.length).fill(botSet(kinds[i], i, true)), road: r, slot: s }));
  enter(new Game(roster, { difficulty, emit }), face);
}
/** Lagu dan suasana di luar pertandingan. */
function homeSound() { setPlace('menu'); startMusic('menu'); }
// browser baru boleh bersuara setelah klik atau tombol pertama; bunyinya sudah dihitung lebih dulu di belakang
const wake = () => { removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); initAudio(); if (state === 'menu') homeSound(); }; addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); setTimeout(warm, 1200);
const knob = (e) => { const b = e.target.closest?.('button, label'); return b && !b.disabled ? b : null; }; let over1 = null;
addEventListener('click', (e) => { if (e.target.closest?.('button') && knob(e)) sfx('press'); }, true); addEventListener('change', (e) => { if (e.target.type === 'radio') sfx('press'); }, true);
addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const b = knob(e); if (b && b !== over1) sfx('tick'); over1 = b; });
/** Panasnya laga menentukan ramainya lagu: 0 sepi, 1 ada musuh, 2 sedang bertukar pukulan, 3 genting. */
function heatUp(dt) {
  hot = Math.max(0, hot - dt); const low = player.hp < player.c.hp * 0.3 && !player.dead, close = g.f.some((f) => f !== player && !f.dead && !f.gone && g.foe(player, f) && Math.hypot(f.x - player.x, f.z - player.z) < 10);
  const peak = g.raid ? g.boss.hp < g.boss.c.hp * 0.5 : g.teams ? Math.max(...g.score) >= 2 : g.rush; setHeat(hot ? (peak || low ? 3 : 2) : peak ? 2 : close || g.raid ? 1 : 0);
}
const unlock = () => { if (document.pointerLockElement) document.exitPointerLock(); }, lockMouse = () => { if (behind() && state === 'play' && !over && cv.requestPointerLock) Promise.resolve(cv.requestPointerLock()).catch(() => {}); };
function toMenu(msg) { toInvite = null; $('#friends').hidden = true; chatClose(); $('#chatL').replaceChildren(); endLoad(); unlock(); net?.leave(); lob = null; over = false; $('#err').textContent = typeof msg === 'string' ? msg : ''; clearMatch(); g = null; state = 'menu'; inv.hide(); $('#lobby').hidden = $('#hud').hidden = $('#result').hidden = $('#pause').hidden = true; $('#menu').hidden = false; css($('#low'), 'opacity', '0'); hud.x.clearRect(0, 0, 9999, 9999); suspend(false); homeSound(); pickChar(); }
/** Kamera 3v3 pilihan pemain: di belakang bahu, atau dari atas seperti Deathmatch. Jarak (meter) disimpan sendiri untuk tiap pilihan. */
const POV = { back: { name: 'Behind', min: 3.5, max: 10, def: 5.9 }, top: { name: 'From above', min: 10, max: 24, def: 15.7 } }, pov = { kind: save.get('pov', 'back') === 'top' ? 'top' : 'back' }, behind = () => !!g && pov.kind === 'back';
const reach = (k, v) => Math.round(Math.max(POV[k].min, Math.min(POV[k].max, v || POV[k].def)) * 10) / 10; for (const k in POV) pov[k] = reach(k, +save.get('pov_' + k, 0)); chase.dist = pov.back;
function setPov(k, d = pov[k], say = false) {
  const swap = k !== pov.kind; pov.kind = k; pov[k] = reach(k, d); chase.dist = pov.back; save.set('pov', k); save.set('pov_' + k, pov[k]); drawPov();
  if (!g) return; if (swap) { if (k === 'top') unlock(); chase.reset(watch ?? player); post.fresh = true; } if (say) hud.note(swap ? `Camera: ${POV[k].name.toLowerCase()}` : `Camera distance ${pov[k].toFixed(1)} m`);
  if (paused) { chase.snap = true; g.f.forEach((f, i) => (views[i].m.root.visible = !f.gone)); camera(0); hud.update(0, g, project, W, H, Math.min(devicePixelRatio, 2)); } // terlihat langsung di balik menu jeda
}
document.querySelectorAll('.pov').forEach((e) => { e.innerHTML = `<span>Camera</span>${Object.entries(POV).map(([k, v]) => `<button type="button" data-k="${k}">${v.name}</button>`).join('')}<label><span>Distance</span><input type="range" step="0.1"><output></output></label>`; e.onclick = (v) => { const b = v.target.closest('button'); if (b) setPov(b.dataset.k); }; e.querySelector('input').oninput = (v) => setPov(pov.kind, +v.target.value); });
function drawPov() { document.querySelectorAll('.pov').forEach((e) => { e.querySelectorAll('button').forEach((b) => (b.ariaPressed = b.dataset.k === pov.kind)); const r = e.querySelector('input'), p = POV[pov.kind]; r.min = p.min; r.max = p.max; r.value = pov[pov.kind]; e.querySelector('output').textContent = `${pov[pov.kind].toFixed(1)} m`; }); }
drawPov();
function mute() { const off = toggleMute(); $('#mute').checked = !off; hud.note(off ? 'Sound off' : 'Sound on'); } $('#mute').onchange = mute;
/** Geseran volume per jenis suara, sama isinya di Settings dan di menu jeda. */
const SND = { all: 'Overall', music: 'Music', fight: 'Combat', amb: 'Ambience', ui: 'Menus and alerts' }; for (const k in SND) setVolume(k, +save.get('vol_' + k, VOL[k]));
const drawVol = () => document.querySelectorAll('.vol input').forEach((e) => { e.value = VOL[e.name]; e.nextElementSibling.textContent = `${VOL[e.name]}%`; });
document.querySelectorAll('.vol').forEach((e) => { e.innerHTML = `${Object.entries(SND).map(([k, n]) => `<label><span>${n}</span><input type="range" name="${k}" min="0" max="100" step="5"><output></output></label>`).join('')}<button type="button">Reset volume</button>`;
  const put = (k, v, done) => { setVolume(k, v, done); save.set('vol_' + k, VOL[k]); }; e.oninput = (v) => { put(v.target.name, +v.target.value); drawVol(); }; e.onchange = (v) => put(v.target.name, +v.target.value, true); e.querySelector('button').onclick = () => { for (const k in SND) put(k, 70, k === 'all'); drawVol(); }; }); drawVol();
/** Kotak dialog di atas menu: Esc atau Close menutupnya, fokus kembali ke tombol pembukanya. */
function dialog(box, opener, closer, onOpen) { const b = $(box); let from = $(opener); const shut = () => { b.hidden = true; from.focus(); }; document.querySelectorAll(opener).forEach((o) => (o.onclick = () => { from = o; b.hidden = false; $(closer).focus(); onOpen?.(); })); $(closer).onclick = shut; b.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') shut(); }; }
const setTab = (t) => { asking = null; drawKeys(); document.querySelectorAll('#stN button').forEach((b) => (b.ariaPressed = b.dataset.t === t)); document.querySelectorAll('#settings [data-p]').forEach((p) => (p.hidden = p.dataset.p !== t)); }; setTab('graphics');
$('#stN').onclick = (e) => { const b = e.target.closest('button'); if (b) setTab(b.dataset.t); }; dialog('#settings', '#setBtn, #pSet', '#stX', () => { asking = null; drawKeys(); });
// layar penuh; Esc dititipkan ke game (kalau browser bisa) supaya membuka jeda tanpa keluar dari layar penuh
{
  const b = $('#fullBtn'), on = () => !!document.fullscreenElement; b.hidden = !document.fullscreenEnabled;
  b.onclick = async () => { try { if (on()) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await navigator.keyboard?.lock?.(['Escape']); } } catch { /* ditolak browser: tetap di jendela */ } };
  document.addEventListener('fullscreenchange', () => { b.title = b.ariaLabel = on() ? 'Exit full screen' : 'Full screen'; b.querySelector('use').setAttribute('href', on() ? '#i-unfull' : '#i-full'); if (!on()) navigator.keyboard?.unlock?.(); });
}
// ---------- teman ----------
const FR = { match: 'In a match', lobby: 'In a lobby', home: 'Online', offline: 'Offline' }, MODE_ROWS = [['dm', 'Deathmatch'], ['team', '3v3 Arena'], ['raid', 'Boss Raid']];
function drawFriends(r) {
  asked = r.incoming; drawNotes(); $('#frBtn').textContent = r.incoming.length ? `Friends (${r.incoming.length} new)` : 'Friends';
  const row = (f, status, acts) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small'); b.textContent = f.name; s.textContent = status; if (f.ok && f.status !== 'offline') s.className = 'on'; li.append(b, s, ...acts.map(([t, fn]) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = t; x.ariaLabel = `${t} ${f.name}`; x.onclick = () => fn(x); return x; })); return li; };
  const send = (t, f) => () => friends(t, { id: f.id }), remove = (f) => (x) => { if (x.textContent === 'Remove') x.textContent = 'Sure?'; else friends('friends/remove', { id: f.id }); };
  $('#frL').replaceChildren(...r.incoming.map((f) => row(f, 'Wants to be friends', [['Accept', send('friends/accept', f)], ['Decline', send('friends/remove', f)]])), ...r.friends.map((f) => row(f, FR[f.status], [...(f.status === 'home' || f.status === 'lobby' ? [['Invite', () => invite(f)]] : []), ['Stats', () => stats(f)], ['Remove', remove(f)]])), ...r.sent.map((f) => row(f, 'Request sent', [['Cancel', send('friends/remove', f)]])));
  if (!$('#frL').children.length) { const li = document.createElement('li'); li.textContent = 'No friends yet. Add someone by username.'; $('#frL').append(li); }
}
async function friends(t = 'friends', m = {}) {
  const who = me?.name, r = await akun.ask({ t, ...m }); if (!who || me?.name !== who) return; if (r?.friends) drawFriends(r);
  $('#frMsg').textContent = !r ? 'The account server is not answering. Try again in a moment.' : r.err ?? r.msg ?? ''; $('#frMsg').className = !r || r.err ? 'bad' : ''; return !!r && !r.err;
}
let toInvite = null; const ivSeen = new Set();
/** Undang teman ke room sekarang; kalau belum punya room, buat dulu dan undangannya menyusul begitu lobby siap. */
async function invite(f) {
  if ($('#lobby').hidden) { toInvite = f; $('#frMsg').className = ''; $('#frMsg').textContent = 'Creating a room.'; connect({ t: 'create' }); return; }
  await friends('friends/invite', { id: f.id });
}
/** Tampilkan undangan terbaru yang belum dijawab, hanya saat di menu. */
function showInvite(list = invites) {
  if (list !== invites) { invites = list; drawNotes(); }
  const i = pageBusy() ? null : list.filter((q) => !ivSeen.has(`${q.name}${q.at}`)).at(-1); $('#ivGo').textContent = 'Join'; if (!i && !pageBusy() && $('#notes').hidden) { const n = news.find((q) => q.fresh && !ivSeen.has(`n${q.id}`)); if (n) { const hide = () => { for (const q of news) ivSeen.add(`n${q.id}`); $('#invite').hidden = true; }; $('#invite').hidden = false; $('#ivT').textContent = n.cash ? `${n.title}: +${n.cash.toLocaleString('en-US')} gold` : n.title; $('#ivGo').textContent = 'Read'; $('#ivNo').onclick = hide; $('#ivGo').onclick = () => { hide(); if (inv.isOpen) inv.close(); $('#friends').hidden = $('#settings').hidden = $('#rooms').hidden = true; $('#bell').click(); }; return; } }
  $('#invite').hidden = !i; if (!i) return; const done = () => { ivSeen.add(`${i.name}${i.at}`); $('#invite').hidden = true; };
  $('#ivT').textContent = `${i.name} invites you to ${MODE_ROWS.find((r) => r[0] === i.mode)?.[1] ?? 'a match'}, room ${i.room}.`; $('#ivNo').onclick = done; $('#ivGo').onclick = () => { done(); if (inv.isOpen) inv.close(); $('#friends').hidden = $('#settings').hidden = $('#notes').hidden = $('#rooms').hidden = true; connect({ t: 'join', room: i.room }); };
}
// ---------- notifikasi: undangan, permintaan teman, dan berita dari developer ----------
let invites = [], asked = [], news = [], newsV = '';
/** Ambil berita dan cash terbaru. Dipanggil saat menu dibuka dan saat penanda di ping berubah. */
async function getNews() {
  const who = me?.name, r = await akun.ask({ t: 'news' }); if (!who || me?.name !== who || !r?.news) return; news = r.news; newsV = r.v; if (shop && !waiting) { const up = r.cash > shop.cash; shop.cash = r.cash; showCash(); if (inv.isOpen) inv.draw(true); if (up && state === 'menu') sfx('buy'); }
  drawNotes(); showInvite(); if (!$('#notes').hidden) readNews();
}
function readNews() { if (news.some((n) => n.fresh)) akun.ask({ t: 'news/read', id: news[0].id }); }
const since = (t) => { const s = (Date.now() - new Date(t)) / 1000; return s < 90 ? 'Just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} hours ago` : `${Math.round(s / 86400)} days ago`; };
function drawNotes() {
  const n = invites.length + asked.length + news.filter((q) => q.fresh).length; $('#bellN').hidden = !n; $('#bellN').textContent = n > 9 ? '9+' : n; $('#bell').ariaLabel = n ? `Notifications, ${n} new` : 'Notifications';
  const el = (t, text, c) => { const e = document.createElement(t); e.textContent = text; if (c) e.className = c; return e; }, row = (title, body, small, isNew, acts = []) => { const li = el('li', '', isNew ? 'new' : ''), d = document.createElement('div'); d.append(el('b', title)); if (body) d.append(el('p', body)); if (small) d.append(el('small', small)); li.append(d, ...acts.map(([t, f]) => { const b = el('button', t); b.type = 'button'; b.onclick = f; return b; })); return li; };
  $('#ntL').replaceChildren(
    ...invites.map((i) => row(`${i.name} invites you`, `${MODE_ROWS.find((r) => r[0] === i.mode)?.[1] ?? 'Match'}, room ${i.room}`, '', true, [['Join', () => { $('#notes').hidden = true; connect({ t: 'join', room: i.room }); }]])),
    ...asked.map((f) => row(`${f.name} wants to be friends`, '', '', true, [['Accept', () => friends('friends/accept', { id: f.id })], ['Decline', () => friends('friends/remove', { id: f.id })]])),
    ...news.map((q) => { const li = row(q.title, q.body, since(q.at), q.fresh); if (q.cash) li.firstChild.append(el('span', `+${q.cash.toLocaleString('en-US')}`, 'cash')); return li; }));
  if (!$('#ntL').children.length) $('#ntL').append(row('Nothing new', 'Invites, friend requests and news from the developer show up here.', '', false));
}
dialog('#notes', '#bell', '#ntX', () => { $('#invite').hidden = true; readNews(); });
{ const shut = $('#ntX').onclick, done = () => { for (const n of news) n.fresh = false; drawNotes(); }; $('#ntX').onclick = () => { shut(); done(); }; $('#notes').addEventListener('keydown', (e) => { if (e.key === 'Escape') done(); }); }
// ---------- daftar room publik ----------
let rmList = null, rmTick = 0;
/** Jumlah room di menu utama, ikut ping. */
function showOnline(r) { const n = r?.rooms?.length ?? r?.rooms; if (n !== undefined) $('#rmBtn').textContent = n ? `Browse rooms (${n})` : 'Browse rooms'; }
function drawRooms() {
  // mode yang sedang dipilih di menu tampil lebih dulu
  const l = [...(rmList ?? [])].sort((a, b) => (b.mode === gameMode()) - (a.mode === gameMode())), was = document.activeElement?.dataset.r;
  $('#rmL').replaceChildren(...l.map((r) => {
    const li = document.createElement('li'), a = document.createElement('b'), s = document.createElement('small'), n = document.createElement('span'), b = document.createElement('button'), full = r.n >= r.max;
    a.textContent = MODES[r.mode].name; s.textContent = `${r.host}${r.playing ? `, in match, ${Math.max(1, Math.ceil(r.left / 60))} min left` : ''}`; n.textContent = `${r.n}/${r.max}`; n.className = r.playing ? '' : 'on';
    b.type = 'button'; b.dataset.r = r.room; b.textContent = full ? 'Full' : r.playing ? 'Wait' : 'Join'; b.disabled = full; b.ariaLabel = `${b.textContent}: ${a.textContent}, ${s.textContent}, ${r.n} of ${r.max}`; b.onclick = () => connect({ t: 'join', room: r.room }); li.append(a, s, n, b); return li;
  })); if (was) document.querySelector(`#rmL [data-r="${was}"]`)?.focus();
  $('#rmMsg').textContent = !rmList ? 'Loading rooms.' : l.length ? '' : 'No rooms yet. Create the first one.'; $('#rmNew').textContent = `Create ${MODES[gameMode()].name} room`;
}
async function getRooms() { const r = await akun.ask({ t: 'rooms' }); if ($('#rooms').hidden) return; if (!r?.rooms) { $('#rmMsg').textContent = 'The room list is not answering. Trying again.'; return; } rmList = r.rooms; showOnline(r); drawRooms(); }
dialog('#rooms', '#rmBtn', '#rmX', () => { rmList = null; $('#code').value = ''; drawRooms(); getRooms(); clearInterval(rmTick); rmTick = setInterval(() => { if ($('#rooms').hidden) clearInterval(rmTick); else if (!document.hidden) getRooms(); }, 3000); });
$('#rmNew').onclick = () => connect({ t: 'create', open: true });
async function ping() { if (!me || document.hidden) return; const r = await akun.ask({ t: 'ping' }); if (r?.code === 401 && !pageBusy()) gate('Your session has ended. Please log in again.'); else if (me && r) { showOnline(r); showInvite(r.invites ?? []); if (r.v !== newsV && state === 'menu') { newsV = r.v; getNews(); if ($('#friends').hidden) friends(); } } }
async function stats(f) {
  const r = await akun.ask({ t: 'friends/stats', id: f?.id }); if (!r?.rows) { $('#frMsg').textContent = r?.err ?? 'The account server is not answering. Try again in a moment.'; $('#frMsg').className = 'bad'; return; }
  const by = Object.fromEntries(r.rows.map((q) => [q.mode, q])), sum = { games: 0, wins: 0, kills: 0, deaths: 0 }; for (const q of r.rows) for (const k in sum) sum[k] += q[k];
  $('#frSN').textContent = f ? `${f.name}'s stats` : 'My stats'; $('#frS').hidden = false; $('#frMsg').textContent = '';
  $('#frR').replaceChildren(...[...MODE_ROWS.map(([k, n]) => [n, by[k]]), ['Total', sum]].map(([n, q = { games: 0, wins: 0, kills: 0, deaths: 0 }]) => { const tr = document.createElement('tr'); tr.append(...[n, q.games, q.wins, q.games ? `${Math.round((q.wins / q.games) * 100)}%` : '-', q.kills, q.deaths, q.games ? (q.kills / Math.max(1, q.deaths)).toFixed(2) : '-'].map((v) => { const td = document.createElement('td'); td.textContent = v; return td; })); return tr; }));
}
$('#frBtn').onclick = $('#lFr').onclick = () => { $('#friends').hidden = false; $('#frS').hidden = true; $('#frName').focus(); friends(); }; $('#frMe').onclick = () => stats();
const frClose = () => { $('#friends').hidden = true; ($('#lobby').hidden ? $('#frBtn') : $('#lFr')).focus(); }; $('#frX').onclick = frClose; $('#friends').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') frClose(); };
$('#frAdd').onsubmit = async (e) => { e.preventDefault(); if (await friends('friends/add', { name: $('#frName').value.trim() })) $('#frName').value = ''; };
// ---------- chat ----------
$('#lChatF').onsubmit = (e) => { e.preventDefault(); const text = $('#lChatI').value.trim(); if (text) net?.send({ t: 'chat', text }); $('#lChatI').value = ''; };
function chatClose() { $('#chatF').hidden = true; $('#chatI').value = ''; $('#chatI').blur(); }
function chatOpen() { if (!g.online) { hud.note('Chat works in online matches'); return; } for (const k in held) held[k] = false; $('#chatF').hidden = false; $('#chatI').focus(); }
/** Pesan dari server; tanpa name berarti pemberitahuan. Selalu textContent, jadi isi pesan tidak pernah dibaca sebagai HTML. */
function chatAdd(m) {
  const li = document.createElement('li'), b = document.createElement('b'), l = $('#chatL'); if (m.name) { b.textContent = m.name; if (g?.teams) b.className = m.team === player.team ? 'ally' : 'enemy'; li.append(b, ' '); }
  li.append(m.text); const c = li.cloneNode(true), L = $('#lChatL'), end = L.scrollHeight - L.scrollTop - L.clientHeight < 30; c.firstChild.className = ''; L.append(c); while (L.children.length > 60) L.firstChild.remove(); if (end) L.scrollTop = L.scrollHeight; if (state !== 'play') { if (m.name && m.name !== lob?.players[lob.me]?.name) sfx('equip', 0.5); return; }
  l.append(li); while (l.children.length > 6) l.firstChild.remove(); setTimeout(() => li.classList.add('old'), 9000);
}
$('#chatF').onsubmit = (e) => { e.preventDefault(); const text = $('#chatI').value.trim(); if (text) net?.send({ t: 'chat', text }); chatClose(); };
$('#chatI').onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); chatClose(); } }; $('#chatI').onblur = () => { if (!$('#chatF').hidden) chatClose(); };
function setPause(p) { chatClose(); if (state !== 'play' || g.phase === 'end') return; over = p; paused = p && !g.online; $('#pTitle').textContent = g.online ? 'Menu' : 'Paused'; $('#pSub').textContent = g.online ? 'The online match keeps running. If you leave now, you lose the gold from this match.' : ''; $('#pause').hidden = !p; if (!p) $('#settings').hidden = true; suspend(paused); if (p) { unlock(); $('#resume').focus(); } else { cv.focus(); lockMouse(); for (const k in held) held[k] = false; } }

// ---------- online ----------
const server = location.protocol.startsWith('http') ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws` : '';
let net = null, lob = null, shop = null, me = null, waiting = 0; const akun = new Account(), pageBusy = () => state !== 'menu' || !$('#lobby').hidden;
/** Samakan tampilan dengan akun di server. */
function wearAccount(r) {
  if (r) { shop = { cash: r.cash, own: r.own, gear: r.gear }; me = { name: r.name, role: r.role }; }
  if (shop && !waiting) { gears = cleanGears(shop.gear); if (gear.join() !== gears[cls].join()) { loadGear(); pickChar(); } keepGear(); }
  showCash(); if (inv.isOpen) { inv.draw(); inv.onLook(inv.look()); }
}
/** Kirim ke akun lalu samakan tampilan dengan jawabannya. Hasilnya pesan galat atau ''. */
async function sync(m) {
  waiting++; const r = await akun.ask(m); waiting--; if (r?.code === 401) { if (!pageBusy()) gate('Your session has ended. Please log in again.'); return 'Please log in again.'; }
  wearAccount(r?.own ? r : null); return !r ? 'Server unreachable. Your change was not saved.' : r.err ?? '';
}
// ---------- login ----------
let fresh = false; // sedang di tab buat akun
function authTab(n) { fresh = n; $('#aIn').ariaPressed = !n; $('#aNew').ariaPressed = n; $('#aGo').textContent = n ? 'Create account' : 'Log in'; $('#aHint').hidden = !n; $('#aPass').autocomplete = n ? 'new-password' : 'current-password'; $('#aErr').textContent = ''; }
/** Tutup menu dengan layar login. */
function gate(msg = '') { me = shop = null; $('#invite').hidden = $('#friends').hidden = $('#settings').hidden = $('#notes').hidden = $('#rooms').hidden = true; authTab(false); { const c = linked(); $('#aWhy').hidden = !c; $('#aWhy').textContent = `Log in to join room ${c}.`; } if (inv.isOpen) { inv.hide(); cam.clearViewOffset(); } $('#menu').hidden = $('#lobby').hidden = $('#aWait').hidden = true; $('#auth').hidden = $('#aForm').hidden = false; $('#aErr').textContent = msg; $('#aPass').value = ''; ($('#aName').value ? $('#aPass') : $('#aName')).focus(); }
/** Kode room dari link undangan di alamat halaman, atau ''. */
function linked() { const c = (new URLSearchParams(location.search).get('room') ?? '').trim().toUpperCase(); return /^[A-Z]{4}$/.test(c) ? c : ''; }
function openMenu() {
  const code = linked(); $('#auth').hidden = true; $('#menu').hidden = false; $('#who').hidden = !me; $('#nmL').hidden = !!me; showCash();
  $('#bell').hidden = !me; if (me) { friends(); getNews(); $('#whoN').textContent = me.name; $('#toAdmin').hidden = me.role !== 'admin'; ping(); $('#out').hidden = false; }
  setMode();
  // link undangan langsung membuka room; alamatnya dibersihkan supaya tidak masuk lagi setelah keluar
  if (me && code) { history.replaceState(null, '', location.pathname); connect({ t: 'join', room: code }); }
}
$('#aIn').onclick = () => authTab(false); $('#aNew').onclick = () => authTab(true);
$('#aShow').onclick = () => { const p = $('#aPass'), on = p.type === 'password'; p.type = on ? 'text' : 'password'; $('#aShow').textContent = on ? 'Hide' : 'Show'; $('#aShow').ariaPressed = on; p.focus(); };
$('#aForm').onsubmit = async (e) => {
  e.preventDefault(); if ($('#aGo').disabled) return; $('#aGo').disabled = true; $('#aGo').textContent = fresh ? 'Creating' : 'Logging in'; $('#aErr').textContent = '';
  // key: akun lama yang menempel di browser ini; cash dan itemnya dipindahkan server sekali saja
  const r = await akun.ask({ t: fresh ? 'register' : 'login', name: $('#aName').value.trim(), pass: $('#aPass').value, key: save.get('key', '') || undefined }); $('#aGo').disabled = false; $('#aGo').textContent = fresh ? 'Create account' : 'Log in';
  if (r?.code !== 200) { $('#aErr').textContent = r?.err ?? 'The account server is not answering. Try again in a moment, or reload to play against bots.'; $('#aPass').focus(); return; }
  $('#aPass').value = ''; wearAccount(r); openMenu(); $('#goBtn').focus(); $('#err').textContent = ''; if (r.moved) $('#mMoved').textContent = `Moved from this browser: ${r.moved.cash.toLocaleString('en-US')} gold and ${r.moved.items} items.`;
};
$('#out').onclick = async () => { net?.leave(); await akun.ask({ t: 'logout' }); save.set('gear3', ''); location.reload(); };
/** Akun diblokir admin saat sedang terhubung. */
function banned(why) { toMenu(); gate(`This account is banned.${why ? ` Reason: ${why}` : ''}`); }
function showCash() { $('#mCash').hidden = $('#shopBtn').hidden = !shop; if (shop) $('#mCash').textContent = `${shop.cash.toLocaleString('en-US')} gold`; }
/** Yang sudah login selalu main online; lawan bot di browser hanya cadangan saat server akun tidak menjawab. */
const isOnline = () => !!me;
function setMode() { const o = isOnline(); $('#online').hidden = !o; $('#diff').hidden = o; const raid = gameMode() === 'raid'; $('#goBtn').textContent = o ? 'Find match' : raid ? 'Face the boss' : 'Enter arena'; $('#diffT').textContent = raid ? 'Difficulty' : 'Bot level'; save.set('game', gameMode()); }
const gameMode = () => document.querySelector('[name=gm]:checked').value;
async function connect(m) {
  $('#invite').hidden = $('#settings').hidden = $('#notes').hidden = $('#rooms').hidden = true; initAudio(); await akun.last; $('#err').textContent = '';
  net ??= new Net(server, {
    chat: chatAdd,
    lobby(m) { if (lob?.room !== m.room) $('#lChatL').replaceChildren(); lob = m; if (state === 'menu') drawLobby(); if (toInvite) { const f = toInvite; toInvite = null; friends('friends/invite', { id: f.id }); } },
    start(m) {
      $('#friends').hidden = true;
      $('#rCash').textContent = ''; const q = new NetGame(m, net, emit), on = () => { q.boot(); if (q.phase === 'fight') startMusic(q.mode); };
      if (state === 'play') { endLoad(); clearMatch(); enterArena(q, net.face); on(); return; } // tersambung lagi di tengah laga: tanpa layar muat
      if (state === 'menu') net.face = portrait(); enter(q, net.face, on);
    },
    s(m) { const q = load?.game ?? g; if (q?.online) q.snap(m); }, retry() { if (state === 'play') hud.center('Disconnected', 'Reconnecting'); },
    pay(m) { if (shop) shop.cash = m.cash; showCash(); $('#rCash').textContent = m.total ? `+${m.total.toLocaleString('en-US')} gold for ${Math.round(m.share * 100)}% of the contribution${m.bounty ? `, ${m.bounty} of it from bounties` : ''}. Balance ${m.cash.toLocaleString('en-US')}.` : 'No gold this time: you did not contribute.'; },
    err(m) { toMenu(m.msg); }, gone() { toMenu('The match is over or the room was closed.'); }, lost() { toMenu('Lost connection to the server. Try joining again.'); sync({ t: 'me' }); }, banned,
  });
  net.open({ ...m, mode: gameMode(), cls });
}
function drawLobby() {
  const l = lob, host = l.me === 0, n = l.players.length, teams = l.mode === 'team', was = $('#lobby').hidden; $('#menu').hidden = true; $('#lobby').hidden = inv.isOpen;
  $('#lKind').textContent = MODES[l.mode].name; $('#lOpen').textContent = l.open ? 'Public room' : 'Private room'; $('#lCode').textContent = l.room; $('#lList').innerHTML = '';
  // 3v3: dua kolom, tim sendiri di kiri
  const my = l.players[l.me]?.team, side = [my, 1 - my].map((t) => l.players.map((p, i) => i).filter((i) => l.players[i].team === t)), order = teams ? [0, 1, 2].flatMap((k) => [side[0][k] ?? -1, side[1][k] ?? -1]) : l.players.map((p, i) => i); $('#lList').classList.toggle('teams', teams);
  if (teams) for (const t of ['Your team', 'Opponents']) { const h = document.createElement('li'); h.className = 'th'; h.textContent = t; $('#lList').append(h); }
  $('#lSide').hidden = !teams || l.playing || side[1]?.length > 2; $('#lSeek').hidden = !teams || !host || l.playing || l.open || n < 2 || side[1].length > 0;
  for (const i of order) { const p = l.players[i], li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('small'); li.className = !p ? 'no' : i === l.me ? 'me2' : ''; a.textContent = p ? p.name : 'Bot'; b.textContent = p ? `${CLASSES[p.cls].name}${i === 0 ? ', host' : ''}` : ''; li.append(a, b); if (p && host && i !== l.me && !l.playing) { const x = document.createElement('button'); x.type = 'button'; x.className = 'kick'; x.textContent = 'Remove'; x.ariaLabel = `Remove ${p.name}`; x.onclick = () => net.send({ t: 'kick', name: p.name }); li.append(x); } $('#lList').append(li); }
  if (!teams && n < MODES[l.mode].max) { const li = document.createElement('li'), k = MODES[l.mode].max - n; li.className = 'no'; li.textContent = `${k} ${k === 1 ? 'bot' : 'bots'}`; $('#lList').append(li); }
  $('#lVis').hidden = !host || !l.made || l.playing; document.querySelectorAll('#lVis button').forEach((b) => (b.ariaPressed = !!b.dataset.o === l.open));
  $('#lStart').hidden = !host || l.playing;
  $('#lMsg').textContent = l.playing ? `Match running, about ${Math.ceil(l.left / 60)} min left. You join the next one.` : !host ? 'Waiting for the host to start.' : l.open && n < MODES[l.mode].max ? 'Players can take the bot slots until you start.' : '';
  if (was) ($('#lStart').hidden ? $('#lFr') : $('#lStart')).focus();
}
function backToLobby() { clearMatch(); g = null; state = 'menu'; $('#hud').hidden = $('#result').hidden = true; if (lob && net?.seat) { homeSound(); drawLobby(); } else toMenu('Lost connection to the server. Try joining again.'); }
const inv = new Inventory({ rd, env: dun.scene.environment, gear, cls: () => cls, shop: () => shop && { cash: shop.cash, own: shop.own[cls] }, onLook: pickChar, buy: async (items) => { const c = shop?.cash, m = await sync({ t: 'buy', cls, items }); if (shop && shop.cash < c) sfx('buy'); return m; }, sell: async (item) => { const m = await sync({ t: 'sell', cls, item }); if (!m) sfx('buy'); return m; }, async onChange() { sfx('equip'); pickChar(); keepGear(); return shop ? sync({ t: 'wear', cls, gear: [...gear] }) : ''; }, onClose() { cam.clearViewOffset(); if (lob) drawLobby(); else { $('#menu').hidden = false; $('#invBtn').focus(); } } });
const openInv = (mode) => () => { $('#menu').hidden = $('#lobby').hidden = true; spin.y = spin.v = 0; inv.open(mode); if (shop) sync({ t: 'me' }); };
$('#invBtn').onclick = $('#lInv').onclick = openInv('bag'); $('#shopBtn').onclick = openInv('shop');
// putar karakter: geser dengan mouse atau jari, atau panah kiri dan kanan
const spin = { y: 0, v: 0, id: null, x: 0, used: false };
addEventListener('pointerdown', (e) => { if (state !== 'menu' || !$('#lobby').hidden || e.target.closest('button, form') || (inv.isOpen && !e.target.closest('#iDoll'))) return; spin.id = e.pointerId; spin.x = e.clientX; spin.v = 0; spin.used = true; document.body.classList.add('drag'); });
addEventListener('pointermove', (e) => { if (e.pointerId !== spin.id) return; const d = (e.clientX - spin.x) * 0.011; spin.x = e.clientX; spin.y += d; spin.v = spin.v * 0.5 + d * 30; });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { if (e.pointerId === spin.id) { spin.id = null; document.body.classList.remove('drag'); } });
document.querySelector(`[name=gm][value=${cleanMode(save.get('game', 'dm'))}]`).checked = true;
document.querySelectorAll('[name=gm]').forEach((r) => (r.onchange = setMode));
const joinCode = () => { const c = $('#code').value.trim().toUpperCase(); if (c.length === 4) connect({ t: 'join', room: c }); else { $('#rmMsg').textContent = 'Room codes have 4 letters.'; $('#code').focus(); } };
$('#join').onclick = joinCode; $('#code').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); joinCode(); } };
/** Salin teks. Di alamat http biasa (misalnya lewat IP WiFi) browser menutup clipboard, jadi dipakai cara lama. */
async function copy(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* cara lama di bawah */ }
  const e = document.createElement('textarea'), was = document.activeElement; e.value = t; e.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text'; document.body.append(e); e.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* tidak bisa */ } e.remove(); was?.focus(); return ok;
}
let copyT = 0; $('#lCopy').onclick = async () => { const u = `${location.origin}${location.pathname}?room=${lob.room}`, ok = await copy(u), b = $('#lCopy'); b.textContent = ok ? 'Copied' : 'Copy failed'; if (!ok) $('#lMsg').textContent = u; clearTimeout(copyT); copyT = setTimeout(() => (b.textContent = 'Copy link'), 2500); };
$('#lStart').onclick = async () => { await akun.last; net.send({ t: 'start' }); }; $('#lLeave').onclick = () => toMenu(); $('#lVis').onclick = (e) => { const b = e.target.closest('button'); if (b) net.send({ t: 'open', on: !!b.dataset.o }); }; $('#lSide').onclick = () => net.send({ t: 'side' }); $('#lSeek').onclick = () => net.send({ t: 'seek' });
setMode();
// sudah login di browser ini? kalau server atau databasenya tidak menjawab, game tetap bisa dipakai lawan bot
(server ? akun.ask({ t: 'me' }) : Promise.resolve(null)).then((r) => {
  if (r?.code === 200) { wearAccount(r); openMenu(); } else if (r) gate(); else { openMenu(); if (server) $('#err').textContent = 'Accounts are unavailable right now. You can still play against bots, or reload to try again.'; }
});
// kabari server bahwa halaman masih terbuka, dan ambil cash terbaru saat kembali ke tab ini
setInterval(ping, 8000);
document.addEventListener('visibilitychange', () => { if (me && !document.hidden && !pageBusy()) sync({ t: 'me' }).then(ping); });

$('#go').onsubmit = (e) => { e.preventDefault(); if (isOnline()) connect({ t: 'quick' }); else start(); }; $('#again').onclick = () => (g?.online ? backToLobby() : start()); $('#toMenu').onclick = $('#quit').onclick = () => toMenu(); $('#resume').onclick = () => setPause(false);

addEventListener('keydown', (e) => {
  const code = norm(e.code), a = actOf(code);
  if (e.target.tagName === 'INPUT' && !(e.target.type === 'range' && (e.code === 'Escape' || a === 'mute'))) return; if (a === 'mute' && !e.repeat && !e.metaKey && !e.ctrlKey) { mute(); return; }
  if (state === 'menu' && $('#lobby').hidden && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { e.preventDefault(); spin.used = true; spin.v += e.code === 'ArrowRight' ? 1.6 : -1.6; return; }
  if (inv.isOpen && e.code === 'Escape') { inv.close(); return; }
  if (load && !load.go) { if (e.metaKey || e.ctrlKey || e.altKey) return; if (load.ready && !e.repeat) load.skip = true; e.preventDefault(); return; }
  if (state !== 'play') return; if (e.code === 'Escape' && !e.repeat) { setPause(!over); return; } if (over) return;
  if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); if (e.metaKey || e.ctrlKey) return; if (a) e.preventDefault(); held[code] = true; if (e.repeat) return;
  if (a === 'chat') { held[code] = false; chatOpen(); return; }
  if (a === 'cam' && g.phase !== 'end') setPov(pov.kind === 'back' ? 'top' : 'back', undefined, true);
  if (a === 'roll') tap.roll = 0.2; if (a === 'atk') tap.atk = 0.12; if (/^s\d$/.test(a)) { tap.skill = +a[1]; tap.st = 0.3; }
});
addEventListener('keyup', (e) => { held[norm(e.code)] = false; });
addEventListener('blur', () => { for (const k in held) held[k] = false; if (state === 'play' && !g.online) setPause(true); });
$('#load').addEventListener('pointerdown', () => { if (load?.ready) load.skip = true; });
cv.addEventListener('pointerdown', () => state === 'play' && press('atk', true)); addEventListener('pointerup', () => press('atk', false));
// 3v3: klik pertama mengunci mouse untuk memutar kamera. Esc melepasnya sekaligus membuka jeda.
cv.addEventListener('click', () => { if (!document.pointerLockElement) lockMouse(); });
document.addEventListener('mousemove', (e) => { if (document.pointerLockElement === cv && behind()) chase.mouse(e.movementX, e.movementY); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && behind() && !over && g.phase !== 'end') setPause(true); });
addEventListener('wheel', (e) => { if (state === 'play' && g && !over && g.phase !== 'end') setPov(pov.kind, pov[pov.kind] * (1 + Math.max(-60, Math.min(60, e.deltaY)) * 0.0012), true); }, { passive: true });

function input(dt) {
  // di kamera belakang, panah kiri dan kanan memutar kamera kecuali pemain memakainya sendiri
  const I = (g.me ?? player).inp, turn = behind(), h = (a) => { for (const k in held) if (held[k] && actOf(k) === a && !(turn && (k === 'ArrowLeft' || k === 'ArrowRight') && !bound(k))) return true; return false; };
  I.mx = h('right') - h('left'); I.mz = h('down') - h('up'); chase.steer(I);
  I.atk = h('atk') || !!held.btn || tap.atk > 0; tap.atk -= dt; I.help = h('help') || !!held.help; I.roll = tap.roll > 0; I.skill = tap.st > 0 ? tap.skill : -1; tap.roll -= dt; tap.st -= dt;
  const R = CLASSES[player.cls].lock; hud.lock = R && !player.dead && g.phase === 'fight' ? chase.lockOn(g, player, R, hud.lock, behind() ? chase.yaw : null) : null; I.lock = hud.lock?.id ?? -1; if (hud.lock) chase.tgt = hud.lock;
}
function consume() { const p = g.me ?? player; if (p.act === 'roll') tap.roll = 0; if (tap.st > 0 && p.act === skillAt(p.cls, tap.skill)?.id && p.at < 0.1) tap.st = 0; }

const v3 = new THREE.Vector3(), project = (x, y, z) => { v3.set(x, y, z).project(cam); return v3.z > 1 || Math.abs(v3.x) > 1.15 || Math.abs(v3.y) > 1.15 ? null : { x: (v3.x * 0.5 + 0.5) * W, y: (0.5 - v3.y * 0.5) * H }; };
// kapan bilah meninggalkan jejak, dalam waktu animasi
const SOUND = { quake: 'heavy', charge: 'dash', smash: 'roll', vault: 'roll', nova: 'ice', warp: 'warp' };
const CUTS = { at1: [0.17, 0.42, 'R'], at2: [0.17, 0.42, 'L'], at3: [0.3, 0.5, 'RL'], quake: [0.34, 0.54, 'RL'], smash: [0.56, 0.8, 'RL'], a1: [0.1, 0.34, 'R'], a2: [0.1, 0.34, 'L'], a3: [0.245, 0.41, 'RL'], whirl: [0.08, 1.5, 'RL'], dash: [0.12, 0.6, 'RL'], b1: [0.58, 0.98, 'R'], b2: [0.58, 1.02, 'R'], spikes: [0.86, 1.08, 'R'] };
let zoom = 1; const pB = new THREE.Vector3(), pT = new THREE.Vector3();
/** Gerakkan model satu frame. Saat menebas, frame dipecah supaya lengkung jejak mengikuti bilah dengan rapat. */
function pose(v, f, dt) {
  const r = v.m.root, loco = f.dead || f.act || v.win || v.an.name === 'land' && v.an.t < 0.4 && f.moving < 0.3 ? null : f.air ? 'leap' : f.moving > 0.12 ? (f.boss ? 'walk' : 'run') : 'idle', C = CUTS[v.an.name], rate = f.act?.[0] === 'a' ? f.c.aspd : 1, y = f.y - (f.dead && f.dead < 0.8 && g.phase !== 'end' ? (0.8 - f.dead) * 0.9 : 0), y0 = r.position.y;
  if (v.air && !f.air && !f.dead) { const k = near(f); fx.burst(f.x, f.y + 0.12, f.z, 16, '#d8b784', 3.4, 0.34, 0.6, 1.5); fx.y0 = f.y; fx.addRing(f.x, f.z, 1.5, 0, '#c9a56a', 0.4); fx.y0 = 0; sfx('step', k * 0.6, f); v.an.dip = 0.16; if (!f.act && f.moving < 0.3) v.an.play('land', 0.05); } v.air = f.air;
  if (Math.hypot(f.x - r.position.x, f.z - r.position.z) > 3) r.position.set(f.x, y, f.z); const x0 = r.position.x, z0 = r.position.z;
  const n = C && !loco ? Math.min(8, Math.max(1, Math.ceil(dt * 240))) : 1, d = dt / n, turn = angDiff(f.yaw, v.yaw);
  v.lean += (Math.max(-0.16, Math.min(0.16, -turn * 0.35)) * (loco === 'run' ? 1 : 0) - v.lean) * (1 - Math.exp(-dt * 9));
  for (let i = 1; i <= n; i++) {
    v.an.update(d, loco, f.boss ? Math.max(0.4, f.moving) * 4.6 : f.moving * (f.c.speed / 5.8 / CLASSES[f.cls].size / (CLASSES[f.cls].leg ?? 1)), rate); v.yaw += angDiff(f.yaw, v.yaw) * (1 - Math.exp(-d * (f.boss ? 9 : 24)));
    r.position.set(x0 + ((f.x - x0) * i) / n, y0 + ((y - y0) * i) / n, z0 + ((f.z - z0) * i) / n); r.rotation.set(0, v.yaw + v.an.spin, v.lean);
    const on = C && !loco && v.an.t > C[0] && v.an.t < C[1]; if (on) r.updateMatrixWorld(true);
    for (const h of 'RL') { const t = v.tr[h]; if (!on || !C[2].includes(h)) { t.end(); continue; } t.begin(f.boss ? '#58c8ff' : f.act === 'dash' ? DASHC : f.buffs.power > 0 || f.buffs.warlord > 0 ? '#ff6a24' : GOLD); const M = v.m.bones['h' + h].matrixWorld; t.push(pB.copy(v.m.edge[h][0]).applyMatrix4(M), pT.copy(v.m.edge[h][1]).applyMatrix4(M), -d * i); }
  }
  v.tr.R.update(dt); v.tr.L.update(dt);
  if (f.boss) { fx.setDome(f, f.act === 'sphere' && f.at < 2.3 && !f.dead); const s = Math.floor(v.an.ph / Math.PI); if (loco === 'walk' && s !== v.foot) { fx.shake = Math.max(fx.shake, 0.28 * near(f)); sfx('step', near(f), f); fx.burst(f.x, 0.1, f.z, 6, '#cfeaff', 3, 0.24, 0.5); } v.foot = s; if (f.hp < f.c.hp * 0.5 && !f.dead && Math.random() < dt * 24) fx.spark(f.x + (Math.random() - 0.5) * 2.4, Math.random() * 4.4, f.z + (Math.random() - 0.5) * 2, 0, 1.6, 0, '#6fd8ff', 0.3, 0.8, 0); }
  else { const s = Math.floor((v.an.ph - 1.9) / Math.PI); if (loco === 'run' && v.an.name === 'run' && s !== v.foot && !f.air) sfx(f.cls === 'assassin' ? (s & 1 ? 'stepR' : 'stepL') : 'foot', f === player ? 1 : near(f) * 0.7 - 0.2, f); v.foot = s; }
  if (v.an.hitG) { const k = v.an.hitG * near(f), n = v.an.hitG; v.an.hitG = 0; fx.burst(f.x, f.y + 0.12, f.z, Math.round(20 * n), g.raid ? '#cfe2f2' : g.teams ? '#9a978c' : '#d8b784', 3.6 * n + 1, 0.36, 0.7, 1.2); sfx('step', k * 0.9, f); if (f === player && n === 1) fx.shake = Math.max(fx.shake, 0.35); } // badan membentur lantai
  if (f.act === 'whirl' && Math.random() < dt * 5) fx.feathers(f.x, 1.1, f.z, 3, 7);
}
/** Raid: yang gugur menunggu ditolong, sekali saja. 3v3: menunggu ronde selesai. Kamera pindah ke teman yang masih berdiri. */
let watch = null, fallen = 0;
function spectate(dt) {
  if (g.phase === 'break') return; const mine = (f) => !f.boss && !f.dead && (!g.teams || f.team === player.team);
  if (!player.dead || g.phase === 'end') { if (watch || fallen) hud.center(''); watch = null; fallen = 0; return; }
  const t = fallen; fallen += dt; if (t < 2.6 && fallen >= 2.6) hud.ct = ''; if (fallen < 2.6) { if (!t) hud.center('You have fallen', g.teams ? (views[player.id].by ? `Killed by ${views[player.id].by.name.replace(/[<&]/g, '')}` : '') : player.revived ? 'You were already revived once. Your team fights on' : 'A teammate can revive you once'); return; }
  if (!watch || watch.dead) watch = g.f.find(mine) ?? null; const n = g.f.filter(mine).length, s = !watch ? '' : g.teams ? `${n} of your team still standing. You return next round` : player.rev > 0 ? `Being revived: ${Math.floor(player.rev * 10) * 10}%` : `${n} of your team still standing${player.revived ? '' : '. A teammate can still revive you'}`; if (watch && hud.ct !== watch.id + s) { hud.ct = watch.id + s; hud.center(`Watching ${watch.name.replace(/[<&]/g, '')}`, s, true); }
}
const seen = new THREE.Frustum(), seenM = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 4);
function playFrame(dt, raw = dt) {
  if (g.online) { g.frame(raw, input, consume); if (!g) return; }
  if (stop > 0) { stop -= dt; dt *= 0.08; } if (slow) dt *= endT < 1.2 ? 0.35 : 1;
  if (!g.online && load) lead += dt; else if (!g.online) for (let left = dt; left > 1e-6; left -= 1 / 60) { const s = Math.min(left, 1 / 60); input(s); if (g.phase === 'end') player.inp = { mx: 0, mz: 0, atk: false, skill: -1, roll: false }; g.update(s); consume(); }
  if (intro > 0 && !load && ((intro -= dt) <= 0 || g.phase !== 'ready')) { intro = 0; hud.center(''); }
  if (g.phase === 'enter') { const w = player.inside ? ['Hold on', 'Other fighters are still entering'] : ['Enter the arena', `Gates close in ${Math.ceil(g.enterLeft)} seconds`]; if (hud.ct !== w[1]) { hud.ct = w[1]; hud.center(...w); } }
  if (shout > 0 && (shout -= dt) <= 0) hud.center('');
  if (g.raid || g.teams) spectate(dt); else if (player.dead && g.phase !== 'end') hud.center(`Respawn in ${Math.ceil(player.dead)}`, views[player.id].by ? `Killed by ${views[player.id].by.name.replace(/[<&]/g, '')}` : '');
  g.f.forEach((f, i) => {
    const v = views[i]; pose(v, f, dt);
    v.flash = Math.max(0, v.flash - dt * 5.5); const inv = f.inv > 0 && f.act !== 'roll' && f.act !== 'dash' && f.act !== 'down'; v.m.u.uHit.value = v.flash * 0.85; v.m.root.visible = !f.gone && !(inv && Math.sin(g.t * 34) > 0.35);
  });
  fx.update(dt, g.f); fx.shotUpdate(dt, g.f, (a, b) => g.foe(a, b), g.map);
  camera(dt); { const m = cam.matrixWorld.elements; listen(focus.x, focus.z, m[0], m[2]); } heatUp(dt);
  const slam = g.teams ? pit.update(g.t + lead, dt, focus, g.gates[0] && g.phase !== 'end') : (g.raid ? ice : arena).update(g.t + lead, dt, focus, g.f, behind()); post.track(g.f); G.uT.value = g.t + lead; G.uWind.value = 1; if (slam !== null) { const q = arena.gates[slam]; sfx('gate', 0.9); fx.shake = Math.max(fx.shake, 0.8); for (let i = -4; i <= 4; i++) { const a = DIRS[slam][0] ? [0, i * 0.7] : [i * 0.7, 0]; fx.burst(q.x + a[0], 0.2, q.z + a[1], 7, '#b09a78', 4, 0.3, 0.8, 4); } }
  view.blur = g.teams || behind() ? 0.45 : 1; view.vol = g.teams ? 0.3 : g.raid ? 0.45 : 0.42; view.warm = g.mode === 'dm' ? 1 : 0; view.tint.set(g.teams ? '#7fa8d0' : g.raid ? '#7fb8ff' : '#ffb566');
  if (state === 'play') hud.update(dt, g, project, W, H, Math.min(devicePixelRatio, 2));
}
/** Letak kamera, lalu petarung di luar layar tidak digambar. dt 0 = hanya menata ulang, dipakai saat jeda. */
function camera(dt) {
  const eye = watch ?? player, side = g.teams && player.team === 1 ? -1 : 1; let fx0 = eye.x, fz0 = eye.z, z = 1, star = null;
  if (g.phase === 'end') {
    endT += dt; const w = g.teams ? (g.win === player.team && !player.dead ? player : g.f.find((f) => f.team === g.win && !f.dead) ?? player) : !g.raid ? g.rank()[0] : g.win ? (player.dead ? g.f.find((f) => !f.boss && !f.dead) ?? player : player) : g.boss; star = w; fx0 = w.x; fz0 = w.z; z = Math.max(g.raid && !g.win ? 0.95 : 0.42, 1 - endT * 0.35); if (g.teams) watch = w; if (!behind()) w.yaw += angDiff(side > 0 ? 0 : Math.PI, w.yaw) * Math.min(1, dt * 3);
    if (endT > 3.6 && state === 'play') { state = 'result'; unlock(); hud.center(''); $('#hud').hidden = true; hud.x.clearRect(0, 0, 9999, 9999); hud.results(g.rank(), player, g); $('#result').hidden = false; $('#again').focus(); setTimeout(() => state === 'result' && startMusic('menu'), 2600); }
  }
  if (g.raid && g.phase !== 'end') { const b = g.boss, d = Math.hypot(b.x - eye.x, b.z - eye.z), w = intro > 0 ? 0.92 : Math.min(0.46, 5.2 / Math.max(d, 1)); fx0 += (b.x - eye.x) * w; fz0 += (b.z - eye.z) * w - (intro > 0 ? 5 : 2.4); zoom += (1.22 + Math.min(0.3, Math.max(0, d - 4) * 0.035) - zoom) * Math.min(1, dt * 2); } else zoom = 1; z *= zoom;
  if (behind()) { // kamera di belakang bahu, seperti rekaman acuannya
    const e = star ?? watch ?? player, r = jolt(0.3); focus.set(e.x, e.y, e.z); chase.update(dt, g, e, { turn: (held.ArrowRight && !bound('ArrowRight') ? 1 : 0) - (held.ArrowLeft && !bound('ArrowLeft') ? 1 : 0), orbit: g.phase === 'end', follow: e !== player }); cam.position.x += r[0]; cam.position.y += r[1]; cam.position.z += r[2]; cam.lookAt(chase.look); G.uEye.value.set(e.x, e.y + 1, e.z); hud.turn = chase.yaw; sparkSize();
    for (const [i, f] of g.f.entries()) { const v = views[i]; v.fade = (v.fade ?? 0) + (chase.block(f, e) - (v.fade ?? 0)) * Math.min(1, dt * 10); v.m.u.uFade.value = g.phase === 'end' ? v.fade * 1.25 : v.fade; }
  } else {
  { z *= pov.top / POV.top.def; hud.turn = chase.yaw = side > 0 ? Math.PI : 0; for (const v of views) v.m.u.uFade.value = v.fade = 0; } // dari atas; di 3v3 tim sendiri selalu di bawah layar
  const k = 1 - Math.exp(-dt * 7); focus.x += (fx0 + Math.sin(eye.yaw) * (eye.moving ? 0.8 : 0.3) - focus.x) * k; focus.z += (fz0 + Math.cos(eye.yaw) * (eye.moving ? 0.8 : 0.3) - focus.z) * k;
  focus.y += (eye.y - focus.y) * (1 - Math.exp(-dt * 5)); const r = jolt(0.55), y = focus.y; if (cam.fov !== (g.raid ? 38 : 42)) { cam.fov = g.raid ? 38 : 42; resize(); } cam.position.set(focus.x + r[0], y + (g.raid ? 7.6 : 9.4) * z + r[1], focus.z + (g.raid ? 15 : 12.6) * z * side); cam.lookAt(focus.x, y + (g.raid ? 1.9 : 1.2), focus.z); G.uEye.value.set(eye.x, g.raid ? 99 : eye.y + 1, eye.z); // raid: kamera lebih rendah supaya boss terlihat besar
  }
  G.uLow.value = behind() ? 1 : 0; // kamera belakang: lubang tembus pandang menyempit ke arah lensa
  if (load) fly(dt);
  if (g.teams) pit.see(cam);
  // karakter di luar layar (berikut bayangannya) tidak digambar
  cam.updateMatrixWorld(); seen.setFromProjectionMatrix(seenM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const [i, f] of g.f.entries()) if (!f.boss) { ball.center.set(f.x, f.y + 1.2, f.z); if (!seen.intersectsSphere(ball)) views[i].m.root.visible = false; }
}

/** Turunkan resolusi kalau frame berat. Kalau dua kali turun tidak membuatnya lebih cepat, yang membatasi bukan gambarnya (browser atau baterai menahan di 30 FPS): kembalikan ketajamannya. */
let trial = null, rest = 0;
function adapt(a, now) {
  if (a <= 0.0195) { trial = null; return; } if (now < rest) return;
  if (trial?.n === 2) { if (a > trial.a * 0.9) { q = trial.q; trial = null; rest = now + 60000; resize(); return; } trial = null; }
  if (q <= 0.55) return; trial ??= { a, q, n: 0 }; trial.n++; q = Math.max(0.55, q * 0.82); if (q < 0.6 && post.g === GFX.high && !save.get('gfx', '')) { trial = null; setGfx('medium', false); } else resize();
}
const DBG = import.meta.env.DEV; let last = 0, acc = 0, fr = 0, T = 0, still = false; // still: pantulan lobby digambar selang satu frame
function loop(now) {
  requestAnimationFrame(loop); meter.begin(now);
  try { frame(now); } finally { meter.end(now, state === 'menu' ? 'Lobby' : g?.raid ? 'Boss Raid' : g?.teams ? 'PvP 3v3' : 'Deathmatch', q, state !== 'load' || !!load?.ready); }
}
function frame(now) {
  const raw = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; const dt = Math.min(raw, 0.05); T += dt;
  if (state === 'menu') {
    if (cam.fov !== 38 || home === 1) { cam.fov = 38; home = 0.88; resize(); } dun.update(T); G.uT.value = T; G.uWind.value = 1.7; show.an.update(dt, 'show'); show.m.root.visible = $('#auth').hidden; /* layar login: pemandangan saja */ if (spin.id === null) { spin.y += spin.v * dt; spin.v *= Math.exp(-dt * 4); } else spin.v *= Math.exp(-dt * 12); show.m.root.rotation.y = spin.y - 0.12 + (spin.used ? 0 : Math.sin(T * 0.5) * 0.14); scene = dun.scene; const wide = W / H > 1.2; 
    if (inv.isOpen) { // geser proyeksi supaya karakter pas di jendela inventory
      const b = $('#iView').getBoundingClientRect(), d = Math.max(2.78 / b.height, (cls === 'tank' ? 3.7 : 2.3) / b.width) * H / (2 * Math.tan((cam.fov * Math.PI) / 360)); cam.position.set(0, 1.4, d); cam.lookAt(0, 1.2, 0); cam.setViewOffset(W, H, W / 2 - (b.left + b.width / 2), H / 2 - (b.top + b.height / 2), W, H);
    } else { cam.position.set(0, 1.5, wide ? 6.1 : 8.6); cam.lookAt(0, wide ? 1 : 0.8, 0); }
  } else if (state === 'load' && !load?.ready) { acc = fr = 0; return; // layar muat menutupi segalanya: gambar terakhir dibiarkan
  } else { scene = world; if (load) acc = fr = 0; if (paused && draws-- <= 0) { draws = 0; acc = fr = 0; return; } // jeda: gambarnya tidak berubah, kartu grafis istirahat
    if (!paused && !(DBG && window.__hold)) playFrame(dt, raw); if (DBG && window.__cam) { const c = window.__cam; cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]); cam.updateMatrixWorld(); } }
  if (state === 'menu') { cam.updateMatrixWorld(); dun.vista.reflect(cam, post.g); if (still = !still) mirrorD.render(scene, cam, post.g.mirror && 560, dun.noMirror); post.render(scene, cam, 0.4); } else { reflect(); post.render(scene, cam, g?.raid || g?.teams ? 0.55 : 0.42, view); }
  // turunkan resolusi otomatis kalau frame berat
  acc += raw; if (++fr === 90) { const a = acc / fr; fr = 0; acc = 0; if (!document.hidden && a < 0.09) adapt(a, now); }
}
await ready; pickChar(); requestAnimationFrame(loop); setTimeout(modeArt, 60);
if (import.meta.env.DEV) window.__eg = { get load() { return load; }, get state() { return state; }, SHOT, audioState, probe, sfx, startMusic, setHeat, get show() { return show; }, setClass, pickChar, dun, inv, makeModel, Animator, snap, shot(x, y, z, ty) { cam.position.set(x, y, z); cam.lookAt(0, ty, 0); cam.updateMatrixWorld(); dun.refresh(); mirrorD.render(dun.scene, cam, post.g.mirror && 560, dun.noMirror); post.render(dun.scene, cam, 0.4); }, lobby(t) { dun.update(t); cam.position.set(0, 1.75, 6.3); cam.lookAt(0, 0.8, 0); cam.updateMatrixWorld(); if (still = !still) mirrorD.render(dun.scene, cam, post.g.mirror && 560, dun.noMirror); post.render(dun.scene, cam, 0.4); }, get g() { return g; }, get net() { return net; }, get pit() { return pit; }, chase, get lob() { return lob; }, fx, start, ice, makeBoss, held, tap, views: () => views, cam, frame: playFrame, rd, q: () => q, comp: { render() { cam.updateMatrixWorld(); reflect(); post.render(world, cam, 0.42, view); } }, arena, setGfx, view, focus, G, post, world };
