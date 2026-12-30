import { ORBS, BUFFS } from './game.js';
import { CLASSES } from './classes.js';
import { SIDE } from './raid.js';
import { PIT, STAGE, TOWERS, TOWER, ENDS, stairs } from './pit.js';
import { DIRS, R, ROAD_W, PLAT, PLAT_W, END, PILLARS, POOL, DRUM, BOXES } from './map.js';

export const $ = (s) => document.querySelector(s);
/** Tulis ke halaman hanya kalau isinya berubah: menulis isi yang sama tetap membuat browser menata ulang. */
const put = (s, v) => { const e = $(s); v = String(v); if (e.textContent !== v) e.textContent = v; }, fill = (s, v) => { const e = $(s); if (e._h !== v) e.innerHTML = e._h = v; };
export const css = (e, k, v) => { const c = (e._c ??= {}); if (c[k] !== v) { c[k] = v; e.style.setProperty(k, v); } };
const svg = (d) => `<svg viewBox="0 0 48 48" fill="none" stroke="#fff6e0" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  atk: svg('<path fill="#fff6e0" stroke="none" d="M8 40c8-3 13-9 17-16S35 10 42 6c-1 9-5 18-12 24-6 5-13 8-22 10z"/><path d="M8 40l7-9M12 28l9 9"/>'),
  fist: svg('<path fill="#fff6e0" d="M9 18c0-6 6-8 9-4 1-5 8-5 9 0 2-4 8-3 9 1 4-1 6 2 6 6v8c0 8-6 13-15 13S9 37 9 28z"/><path stroke="#8a1c0c" stroke-width="2.4" d="M18 15v10M27 15v10M36 16v9M9 27h17c4 0 4 6 0 6h-6"/>'),
  whirl: svg('<path d="M24 8a16 16 0 1 1-15 11M24 16a8 8 0 1 1-8 9"/><path fill="#fff6e0" d="M24 3l8 5-8 5z"/>'), dash: svg('<path d="M4 16h16M2 25h20M8 34h12"/><path fill="#fff6e0" stroke="none" d="M22 10c12 2 19 7 24 15-5 8-12 12-24 14 5-5 8-9 8-14s-3-10-8-15z"/>'),
  ice: svg('<path fill="#fff6e0" stroke="none" d="M21 14h6v22l-3 8-3-8zM9 8h4v16l-2 6-2-6zM35 8h4v16l-2 6-2-6z"/><path d="M17 14h14M24 14V6M6 8h10M32 8h10"/>'),
  quake: svg('<path fill="#fff6e0" d="M14 5h20v9l-3 6H17l-3-6z"/><path stroke="#8a4a08" stroke-width="2" d="M19 14v5M24 14v5M29 14v5"/><path d="M6 40l8-10 6 7 5-9 6 9 5-7 7 10"/>'), charge: svg('<path fill="#fff6e0" d="M15 20h18l-3 14-6 7-6-7z"/><path d="M15 21C5 20 4 11 8 5c1 6 5 9 11 9M33 21c10-1 11-10 7-16-1 6-5 9-11 9"/>'), smash: svg('<path fill="#fff6e0" d="M15 12h18v8l-3 6H18l-3-6z"/><path stroke="#8a1c0c" stroke-width="2" d="M20 20v5M24 20v5M28 20v5"/><path d="M24 30v5M8 14l3-7M40 14l-3-7M24 8V3M4 43l8-7 5 5 7-7 7 7 5-5 8 7"/>'),
  volley: svg('<path d="M24 42V8M24 42L9 13M24 42l15-29"/><path fill="#fff6e0" d="M20 11l4-8 4 8zM5 17l2-9 7 5zM43 17l-2-9-7 5z"/>'), vault: svg('<path d="M42 14c-12-8-26-4-32 10"/><path fill="#fff6e0" d="M4 18l5 13 9-9z"/><path d="M24 40h18M36 34l6 6-6 6"/>'), rain: svg('<path d="M12 4v26M24 10v28M36 4v26"/><path fill="#fff6e0" d="M7 27h10l-5 10zM19 34h10l-5 10zM31 27h10l-5 10z"/>'),
  nova: svg('<path d="M24 4v40M7 14l34 20M41 14L7 34M18 7l6 6 6-6M18 41l6-6 6 6"/>'), warp: svg('<path d="M24 6c12 0 17 9 17 18S35 42 24 42 8 34 8 25s6-13 14-13 12 6 12 12-5 9-10 9-7-4-7-8"/>'), meteor: svg('<path d="M42 4L26 20M44 16L32 27M30 4L20 14"/><circle cx="17" cy="31" r="12" fill="#fff6e0"/>'),
  help: svg('<path fill="#fff6e0" d="M24 42C10 32 5 25 5 17 5 7 18 4 24 14 30 4 43 7 43 17c0 8-5 15-19 25z"/><path stroke="#0f6b34" stroke-width="4" d="M24 17v14M17 24h14"/>'),
  roll: svg('<path d="M10 30a15 15 0 1 1 9 8"/><path fill="#fff6e0" d="M4 26l6 9 6-9z"/>'),
};
const POS = { s0: [100, 148, '#ffcf5a', '#8a4a08', 'Q'], s1: [162, 78, '#5affdc', '#0a5a58', 'E'], s2: [158, -4, '#8ad4ff', '#123f8a', 'R'], help: [254, 112, '#9dffb0', '#0f6b34', 'G'], roll: [252, 24, '#b9b2c4', '#3a3444', 'Shift'] };
const keys = (S) => [['W A S D', 'Move (or arrow keys)'], ['J / click', 'Attack, hold for combo'], ['Q', S[0].name], ['E', S[1].name], ['R', S[2].name], ['G', 'Hold to revive in raid'], ['U', 'Chat in online matches'], ['Shift', 'Roll, dodges hits'], ['\u2190 \u2192 / mouse', 'Turn camera (Behind)'], ['V / scroll', 'Camera, distance'], ['Esc / M', 'Pause / sound']];
/** Daftar tombol di menu dan jeda, dengan nama skill kelas yang dipilih. */
export const showKeys = (cls) => document.querySelectorAll('.keys').forEach((e) => (e.innerHTML = keys(CLASSES[cls].skills).map(([k, v]) => `<kbd>${k}</kbd><span>${v}</span>`).join('')));
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export class Hud {
  constructor(press) {
    const el = $('#skills'); this.sk = {};
    const mk = (id, cls, st, k, label) => { const b = document.createElement('button'); b.className = `sk ${cls}`; b.style.cssText = st; b.tabIndex = -1; b.setAttribute('aria-label', label); b.innerHTML = `${ICON[id] ?? '<svg></svg>'}<i></i><b></b><kbd>${k}</kbd>`; b.onpointerdown = (e) => { e.preventDefault(); press(id, true); }; b.onpointerup = b.onpointerleave = () => press(id, false); el.append(b); this.sk[id] = { b, t: b.querySelector('b') }; };
    mk('atk', 'atk', '--c1:#ff9a4a;--c2:#8a1c0c', 'J', 'Attack');
    for (const [id, [r, bt, a, c, k]] of Object.entries(POS)) mk(id, id === 'roll' ? 'roll' : '', `right:${r - 20}px;bottom:${bt + 16}px;--c1:${a};--c2:${c}`, k, id === 'roll' ? 'Roll' : id === 'help' ? 'Revive' : ''); this.sk.help.b.hidden = true;
    const c = $('#over'); this.c = c; this.x = c.getContext('2d'); this.m = $('#map').getContext('2d'); this.num = []; this.feedL = []; this.bt = 0;
  }
  reset(p, face, g) {
    this.sk.atk.b.querySelector('svg').outerHTML = p.cls === 'tank' ? ICON.fist : ICON.atk;
    CLASSES[p.cls].skills.forEach((s, i) => { const b = this.sk['s' + i].b; b.querySelector('svg').outerHTML = ICON[s.id]; b.setAttribute('aria-label', s.name); }); showKeys(p.cls); this.S = CLASSES[p.cls].skills; $('#rush').hidden = true;
    const n = g.f.length; this.g = g; $('#hud').classList.toggle('raid', g.raid); $('#hud').classList.toggle('team', g.teams); $('#sMeN').textContent = g.teams ? 'Your team' : 'Your points'; this.turn = Math.PI; this.seen = new Set(); this.st = 0; $('#boss').hidden = !g.raid; if (g.raid) $('#bName').textContent = g.boss.name; this.num = []; this.feedL = []; $('#feed').innerHTML = ''; $('#face').src = face; $('#center').innerHTML = ''; $('#spree').className = ''; this.p = p; this.bt = 0; this.ct = ''; $('#of').textContent = g.teams ? 'Round' : `of ${n}`; }
  /** Teman sendiri: anggota raid, atau satu tim di 3v3. */
  ally(f) { return this.g.teams ? f.team === this.p.team : this.g.raid && !f.boss; }
  nm(f) { return `<span class="${f === this.p ? 'g' : this.ally(f) ? 'a' : 'r'}">${esc(f.name)}</span>`; }
  feed(h) { this.feedL.push({ h, t: 6 }); if (this.feedL.length > 4) this.feedL.shift(); this.drawFeed(); }
  drawFeed() { $('#feed').innerHTML = this.feedL.map((l) => `<div>${l.h}</div>`).join(''); }
  note(t, cast = false) { const n = $('#note'); n.textContent = t; n.classList.toggle('cast', cast); n.classList.add('on'); clearTimeout(this.nt); this.nt = setTimeout(() => n.classList.remove('on'), 2200); }
  spree(t) { const n = $('#spree'); n.textContent = t; n.className = ''; void n.offsetWidth; n.className = 'on'; }
  center(t, s = '', small = false) { $('#center').classList.toggle('sm', small); $('#center').innerHTML = t ? `${t}<small>${s}</small>` : ''; }
  pop(f, txt, col, size, big) { this.num.push({ x: f.x + (Math.random() - 0.5) * 0.7, y: 2.2 + (f.y ?? 0), z: f.z, txt, col, size, big, t: 0 }); if (this.num.length > 60) this.num.shift(); }

  update(dt, g, project, W, H, dpr) {
    const p = this.p, x = this.x, c = this.c;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.lineJoin = 'round';
    const k = Math.max(0.75, H / 900);
    for (const f of g.f) { // raid: teman yang gugur dan masih bisa ditolong
      if (!g.raid || !f.dead || f.boss || f.gone || f.revived || f === p || g.phase !== 'fight') continue; const s = project(f.x, 1.1, f.z); if (!s) continue; const r = 17 * k;
      x.beginPath(); x.arc(s.x, s.y, r, 0, 7); x.fillStyle = '#0b2a16e0'; x.fill(); x.lineWidth = 5 * k; x.strokeStyle = '#1f5a34'; x.stroke(); x.beginPath(); x.arc(s.x, s.y, r, -Math.PI / 2, -Math.PI / 2 + f.rev * Math.PI * 2); x.strokeStyle = '#7dff9a'; x.stroke(); x.fillStyle = '#7dff9a'; x.fillRect(s.x - 2.5 * k, s.y - 8 * k, 5 * k, 16 * k); x.fillRect(s.x - 8 * k, s.y - 2.5 * k, 16 * k, 5 * k);
      x.font = `700 ${15 * k}px Alegreya, sans-serif`; x.lineWidth = 3; x.strokeStyle = '#000c'; x.strokeText(f.name, s.x, s.y - 26 * k); x.fillStyle = '#b8ffc8'; x.fillText(f.name, s.x, s.y - 26 * k);
    }
    // 3v3: lawan di balik menara tidak ditandai, kecuali ada teman yang melihatnya
    if (g.teams && (this.st -= dt) <= 0) { this.st = 0.15; this.seen.clear(); const mine = g.f.filter((f) => this.ally(f) && !f.dead); for (const e of g.f) if (!this.ally(e) && !e.dead && mine.some((f) => g.map.clear(f.x, f.y + 1.5, f.z, e.x, e.y + 1.5, e.z))) this.seen.add(e); }
    for (const f of g.f) {
      if (f.dead || f.boss || (g.teams && !this.ally(f) && !this.seen.has(f))) continue; const s = project(f.x, f.y + 2.55 * CLASSES[f.cls].size * (CLASSES[f.cls].tall ?? 1), f.z); if (!s) continue; const me = f === p;
      x.font = `700 ${15 * k}px Alegreya, sans-serif`; x.lineWidth = 3; x.strokeStyle = '#000c'; x.strokeText(f.name, s.x, s.y); x.fillStyle = me ? '#6dff5a' : this.ally(f) ? '#8fd3ff' : '#ff6157'; x.fillText(f.name, s.x, s.y);
      const w = 62 * k, h = 6 * k; x.fillStyle = '#000b'; x.fillRect(s.x - w / 2 - 1, s.y + 5, w + 2, h + 2); x.fillStyle = me ? '#46d83a' : this.ally(f) ? '#3f9fe0' : '#e0242c'; x.fillRect(s.x - w / 2, s.y + 6, (w * Math.max(0, f.hp)) / f.c.hp, h);
      if (f === g.mark) { const y = s.y - (f.streak >= 3 ? 34 : 18) * k; x.font = `800 ${16 * k}px Alegreya, sans-serif`; x.lineWidth = 4; x.strokeText('BOUNTY', s.x, y); x.fillStyle = '#ff9a3a'; x.fillText('BOUNTY', s.x, y); this.crown(x, s.x, y - 17 * k, k); }
      if (f.streak >= 3) { x.font = `800 ${14 * k}px Alegreya, sans-serif`; x.strokeText(`${f.streak} streak`, s.x, s.y - 16 * k); x.fillStyle = '#ffd84a'; x.fillText(`${f.streak} streak`, s.x, s.y - 16 * k); }
    }
    const L = this.lock; if (L && !L.dead && !L.gone && !p.dead && g.phase === 'fight') { // Archer dan Mage: siku penanda di musuh yang terkunci
      const h = L.boss ? 2.4 : 1.1, s = project(L.x, L.y + h, L.z), q = s && project(L.x, L.y + h * 2, L.z);
      if (q) { const r = Math.max(20 * k, Math.min(120 * k, (s.y - q.y) * 0.85)), c = r * 0.38; for (const [lw, col] of [[5, '#1a0503c0'], [2.5, '#ffd84a']]) { x.lineWidth = lw * k; x.strokeStyle = col; x.beginPath(); for (const a of [-1, 1]) for (const b of [-1, 1]) { x.moveTo(s.x + a * (r - c), s.y + b * r); x.lineTo(s.x + a * r, s.y + b * r); x.lineTo(s.x + a * r, s.y + b * (r - c)); } x.stroke(); } }
    }
    for (const n of this.num) {
      n.t += dt; const s = project(n.x, n.y + n.t * 1.5, n.z); if (!s) continue; const q = n.t < 0.1 ? 1 + (0.1 - n.t) * (n.big ? 14 : 7) : 1;
      x.globalAlpha = Math.min(1, (0.95 - n.t) * 3); if (x.globalAlpha <= 0 || n.t > 0.95) continue; x.font = `800 ${n.size * k * q}px Alegreya, sans-serif`; x.lineWidth = 5; x.strokeStyle = '#1a0503d0'; x.strokeText(n.txt, s.x, s.y); x.fillStyle = n.col; x.fillText(n.txt, s.x, s.y);
    }
    x.globalAlpha = 1; this.num = this.num.filter((n) => n.t < 0.95);

    if (g.raid) { const b = g.boss, k = Math.max(0, b.hp / b.c.hp), sec = Math.ceil(g.left); for (const e of ['#bHp', '#bG']) css($(e), 'transform', `scaleX(${k})`); put('#bT', `${Math.ceil(k * 100)}%`); $('#boss').classList.toggle('rage', k < 0.5); put('#bClock', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`); $('#bClock').classList.toggle('hot', sec <= 60); }
    const hp = Math.max(0, p.hp / p.c.hp); for (const e of ['#hp', '#hpG']) css($(e), 'transform', `scaleX(${hp})`); put('#hpT', Math.max(0, Math.round(p.hp))); css($('#mp'), 'transform', `scaleX(${p.mp / p.c.mp})`);
    css($('#low'), 'opacity', String(p.dead ? (g.mode === 'dm' ? 0.85 : 0.3) : hp < 0.32 ? (0.32 - hp) * 2.4 + 0.18 + Math.sin(g.t * 7) * 0.1 : 0));
    this.S.forEach((s, i) => { const { b, t } = this.sk['s' + i], cd = p.cds[i]; css(b, '--p', `${(cd / s.cd) * 100}%`); const v = cd > 0 ? String(Math.ceil(cd)) : ''; if (t.textContent !== v) t.textContent = v; b.classList.toggle('nomp', p.mp < s.mp); });
    const e = (g.me ?? p) && g.fallen(g.me ?? p); this.sk.help.b.hidden = !e; if (e) css(this.sk.help.b, '--p', `${(1 - e.rev) * 100}%`); const tip = e ? `Hold G to revive ${e.name}` : ''; if (this.tip !== tip) { this.tip = tip; put('#tip', tip); }
    css(this.sk.roll.b, '--p', `${(p.rollCd / 1.1) * 100}%`);
    this.drawMap(g);
    let ch = false; for (const l of this.feedL) l.t -= dt; const n0 = this.feedL.length; this.feedL = this.feedL.filter((l) => l.t > 0); ch = n0 !== this.feedL.length; if (ch) this.drawFeed();
    if ((this.bt -= dt) > 0) return; this.bt = 0.2;
    if (g.teams) { this.teamTop(g); return; }
    const r = g.rank(), sec = Math.ceil(g.left), l = r[0] === p ? r[1] ?? p : r[0];
    put('#sMe', p.pts); put('#sLead', l.pts); $('#rush').hidden = !g.rush; put('#leadN', l.name); put('#rank', r.indexOf(p) + 1); put('#clock', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`); $('#clock').classList.toggle('hot', g.rush || sec <= 60);
    fill('#board', r.map((f, i) => `<li class="${f === p ? 'me2' : ''} ${f.dead ? 'x' : ''} ${f === g.mark ? 'mk' : ''}"><span>${i + 1}</span><span>${esc(f.name)}</span><b>${g.raid ? `${Math.round(g.share(f) * 100)}%` : f.pts}</b></li>`).join(''));
    fill('#buffs', Object.entries(p.buffs).filter(([, v]) => v > 0).map(([q, v]) => `<span style="--c:${BUFFS[q].color}">${BUFFS[q].note} ${Math.ceil(v)}</span>`).join(''));
  }
  /** Papan atas 3v3: ronde yang dimenangkan tiap tim, nomor ronde, sisa waktu, dan darah keenam petarung. */
  teamTop(g) {
    const p = this.p, m = p.team, sec = Math.ceil(Math.max(0, g.left)), hot = sec <= 15 && g.phase === 'fight'; put('#sMe', g.score[m]); put('#sLead', g.score[1 - m]); put('#leadN', 'Enemy team'); put('#rank', g.round);
    put('#clock', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`); $('#clock').classList.toggle('hot', hot);
    fill('#board', [m, 1 - m].map((t) => g.f.filter((f) => f.team === t).map((f) => `<li class="${t === m ? 'ally' : 'enemy'} ${f === p ? 'me2' : ''} ${f.dead ? 'x' : ''}"><i style="width:${f.dead ? 0 : Math.max(0, Math.min(100, (f.hp / f.c.hp) * 100))}%"></i><span>${esc(f.name)}</span><b>${f.gone ? 'Left' : f.dead ? 'Down' : `${Math.ceil((f.hp / f.c.hp) * 100)}%`}</b></li>`).join('')).join(''));
    fill('#buffs', Object.entries(p.buffs).filter(([, v]) => v > 0).map(([q, v]) => `<span style="--c:${BUFFS[q].color}">${BUFFS[q].note} ${Math.ceil(v)}</span>`).join(''));
  }
  /** Semua peta ikut berputar supaya arah depan kamera selalu di atas. */
  drawPit(g) {
    const x = this.m, z = 146 / 25; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 300, 300); x.translate(150, 150); x.rotate(this.turn - Math.PI);
    const disc = (cx, cz, r, c, s) => { x.beginPath(); x.arc(cx * z, cz * z, r * z, 0, 7); if (c) { x.fillStyle = c; x.fill(); } if (s) { x.strokeStyle = s; x.stroke(); } }, bx = (o, c) => { x.save(); x.translate(o.x * z, o.z * z); x.rotate(-o.ry); x.fillStyle = c; x.fillRect(-o.hw * z, -o.hd * z, o.hw * 2 * z, o.hd * 2 * z); x.restore(); };
    x.lineWidth = 3; disc(0, 0, PIT.r, '#0f1a26d8', '#7c93a8'); disc(0, 0, PIT.cobble, '#2a3642', '#b08a44'); disc(0, 0, PIT.grass, '#2f4a3a'); for (const o of stairs) bx(o, '#465666'); ENDS.forEach((s, t) => disc(0, s * STAGE.d, STAGE.r, t === this.p.team ? '#2a628f' : '#8a2f2c')); for (const o of TOWERS) bx({ ...o, hw: TOWER, hd: TOWER }, '#a4b0ba');
    for (const o of g.orbs) { x.lineWidth = 2; disc(o.x, o.z, 1.1, ORBS[o.type].color, '#fff'); } for (const f of g.f) if (f !== this.p && !f.dead && (this.ally(f) || this.seen.has(f))) disc(f.x, f.z, 1.2, this.ally(f) ? '#8fd3ff' : '#ff5146'); this.arrow(z);
  }
  crown(x, cx, y, k) { x.beginPath(); for (const [a, b] of [[-11, 4], [-12, -7], [-5, -1], [0, -10], [5, -1], [12, -7], [11, 4]]) x.lineTo(cx + a * k, y + b * k); x.closePath(); x.lineWidth = 3; x.strokeStyle = '#1a0503'; x.stroke(); x.fillStyle = '#ffd23a'; x.fill(); }
  drawIce(g) {
    const x = this.m, tilt = this.turn - Math.PI, z = (tilt ? 104 : 142) / (SIDE + 0.5), S = SIDE * z; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 300, 300); x.translate(150, 150); x.rotate(tilt); // miring: diperkecil supaya sudutnya tidak terpotong
    x.fillStyle = '#0c1a2cd0'; x.strokeStyle = '#7fc4ec'; x.lineWidth = 4; x.fillRect(-S, -S, S * 2, S * 2); x.strokeRect(-S, -S, S * 2, S * 2);
    const dot = (f, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(f.x * z, f.z * z, r, 0, 7); x.fill(); }; for (const o of g.orbs) dot(o, 7, ORBS[o.type].color); if (!g.boss.dead) dot(g.boss, 18, '#ff5146'); for (const f of g.f) if (f !== this.p && !f.boss && !f.dead) dot(f, 7, '#8fd3ff'); for (const f of g.f) if (f.dead && !f.boss && !f.gone && !f.revived) { x.fillStyle = '#7dff9a'; x.fillRect(f.x * z - 3, f.z * z - 9, 6, 18); x.fillRect(f.x * z - 9, f.z * z - 3, 18, 6); } this.arrow(z);
  }
  arrow(z) { const x = this.m, p = this.p; if (p.dead) return; x.save(); x.translate(p.x * z, p.z * z); x.rotate(-p.yaw); x.fillStyle = '#6dff5a'; x.beginPath(); x.moveTo(0, 13); x.lineTo(9, -8); x.lineTo(-9, -8); x.fill(); x.restore(); }
  drawMap(g) {
    if (g.raid) { this.drawIce(g); return; } if (g.teams) { this.drawPit(g); return; }
    const x = this.m, s = 150 / (END + 1); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 300, 300); x.translate(150, 150); x.rotate(this.turn - Math.PI); x.fillStyle = '#0c0a12c0'; x.strokeStyle = '#c79a4a'; x.lineWidth = 3;
    const inA = g.phase !== 'enter', z = inA ? 150 / (R + 2.4) : s;
    if (!inA) for (const [dx, dz] of DIRS) { const q = (a, b, w) => { x.save(); x.rotate(Math.atan2(dz, dx)); x.fillRect(a * z, -w * z, (b - a) * z, w * 2 * z); x.strokeRect(a * z, -w * z, (b - a) * z, w * 2 * z); x.restore(); }; q(R, PLAT, ROAD_W); q(PLAT, END, PLAT_W); }
    x.beginPath(); x.arc(0, 0, R * z, 0, 7); x.fill(); x.stroke();
    DIRS.forEach(([dx, dz], i) => { x.strokeStyle = g.gates[i] ? '#6dff5a' : '#ff5146'; x.lineWidth = 8; const a = Math.atan2(dz, dx); x.beginPath(); x.arc(0, 0, R * z, a - 0.18, a + 0.18); x.stroke(); });
    // kolam, lalu lantai dua beserta tangga dan jembatannya
    const bx = (o, c) => { x.save(); x.translate(o.x * z, o.z * z); x.rotate(-o.ry); x.fillStyle = c; x.fillRect(-o.hw * z, -o.hd * z, o.hw * 2 * z, o.hd * 2 * z); x.restore(); };
    for (const [dx, dz] of DIRS) bx({ x: dx * POOL.d, z: dz * POOL.d, ry: Math.atan2(dx, dz), hw: POOL.w, hd: POOL.l }, '#2f5f6c'); for (const o of [...BOXES.stairs, ...BOXES.ramp]) bx(o, '#7d6238'); for (const o of [...BOXES.porch, ...BOXES.bridge]) bx(o, '#b08d52'); x.fillStyle = '#b08d52'; x.beginPath(); x.arc(0, 0, DRUM * z, 0, 7); x.fill();
    x.fillStyle = '#8b8378'; for (const p of PILLARS) x.fillRect(p.x * z - 4, p.z * z - 4, 8, 8);
    for (const o of g.orbs) { x.fillStyle = ORBS[o.type].color; x.beginPath(); x.arc(o.x * z, o.z * z, 7, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); }
    for (const f of g.f) if (f !== this.p && !f.dead) { x.fillStyle = '#ff5146'; x.beginPath(); x.arc(f.x * z, f.z * z, 6.5, 0, 7); x.fill(); if (f.y > 1.5) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); } if (f === g.mark) { x.save(); x.translate(f.x * z, f.z * z); x.rotate(Math.PI - this.turn); this.crown(x, 0, -14, 1.1); x.restore(); } }
    this.arrow(z);
  }
  results(r, p, g) {
    const head = (l) => ($('#rHead').innerHTML = `<tr>${l.map((t) => `<th>${t}</th>`).join('')}</tr>`);
    if (g.raid) {
      const left = Math.ceil((Math.max(0, g.boss.hp) / g.boss.c.hp) * 100), sec = Math.round(g.left); $('#rTitle').textContent = g.win ? 'Victory' : 'Defeat'; $('#rSub').textContent = g.win ? `${g.boss.name} fell with ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} left on the clock.` : `${g.boss.name} had ${left}% health left.`;
      head(['#', 'Fighter', 'Class', 'Damage', 'Damage taken', 'Contribution', 'Survived']); $('#rBody').innerHTML = r.map((f, k) => `<tr class="${f === p ? 'me2' : ''}"><td>${k + 1}</td><td>${esc(f.name)}</td><td>${CLASSES[f.cls].name}</td><td>${f.dmg.toLocaleString('en-US')}</td><td>${f.taken.toLocaleString('en-US')}</td><td>${Math.round(g.share(f) * 100)}%</td><td>${f.dead ? 'No' : f.revived ? 'Yes, revived' : 'Yes'}</td></tr>`).join(''); return;
    }
    if (g.teams) {
      const m = p.team; $('#rTitle').textContent = g.win < 0 ? 'Draw' : g.win === m ? 'Victory' : 'Defeat'; $('#rSub').textContent = `${g.score[m]} to ${g.score[1 - m]} in rounds.`; head(['#', 'Fighter', 'Class', 'Kills', 'Deaths', 'Assists', 'Damage', 'Contribution']);
      $('#rBody').innerHTML = [m, 1 - m].map((t) => `<tr class="grp ${t === m ? 'ally' : 'enemy'}"><td colspan="8">${t === m ? 'Your team' : 'Enemy team'}</td></tr>${r.filter((f) => f.team === t).map((f) => `<tr class="${f === p ? 'me2' : ''}"><td>${r.indexOf(f) + 1}</td><td>${esc(f.name)}</td><td>${CLASSES[f.cls].name}</td><td>${f.kills}</td><td>${f.deaths}</td><td>${f.assists}</td><td>${f.dmg.toLocaleString('en-US')}</td><td>${Math.round(g.share(f) * 100)}%</td></tr>`).join('')}`).join(''); return;
    }
    head(['#', 'Fighter', 'Class', 'Points', 'Kills', 'Deaths', 'Assists', 'Damage', 'Contribution']);
    const i = r.indexOf(p); $('#rTitle').textContent = i === 0 ? 'You win' : `${r[0].name} wins`; $('#rSub').textContent = i === 0 ? `${p.pts} ${p.pts === 1 ? 'point' : 'points'} from ${p.kills} ${p.kills === 1 ? 'kill' : 'kills'}.` : `You placed #${i + 1} with ${p.pts} ${p.pts === 1 ? 'point' : 'points'}, ${r[0].pts - p.pts} behind the winner.`;
    $('#rBody').innerHTML = r.map((f, k) => `<tr class="${f === p ? 'me2' : ''}"><td>${k + 1}</td><td>${esc(f.name)}</td><td>${CLASSES[f.cls].name}</td><td>${f.pts}</td><td>${f.kills}</td><td>${f.deaths}</td><td>${f.assists}</td><td>${f.dmg.toLocaleString('en-US')}</td><td>${Math.round(g.share(f) * 100)}%</td></tr>`).join('');
  }
}
