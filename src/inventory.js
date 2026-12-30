import * as THREE from 'three';
import { makeItem } from './model.js';
import { SLOTS, SETS, ITEMS, STATS, PRICE, setsOf, COMMON, itemId, owns, itemName, worth, fmt, pieces, statsOf } from './gear.js';
import { $ } from './hud.js';
import { CLASSES } from './classes.js';

const label = Object.fromEntries(STATS.map(([k, n]) => [k, n])), sign = (k, v) => `${v < 0 ? '-' : '+'}${fmt(k, Math.abs(v))}`;
const lines = (o) => Object.entries(o).map(([k, v]) => `${sign(k, v)} ${label[k].toLowerCase()}`);
const cash = (n) => `${n.toLocaleString('en-US')} gold`, ORDER = [4, 0, 1, 2, 3];
const LOCK = '<svg class="lk" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M4.5 10h15v11h-15z" fill="currentColor"/></svg>';
const VIEW = [[0.45, 0.12, 1], [0.35, 0.1, 1], [0.9, 0.15, 0.75], [0.8, 0.35, 0.9], [1, 0.08, 0.1]]; // arah kamera ikon per bagian

/** Foto item dari model 3D-nya sendiri, dibuat saat pertama dibutuhkan. */
class Studio {
  constructor(rd, env) {
    this.rd = rd; this.got = new Map(); this.w = 224; this.h = 336; const sc = (this.sc = new THREE.Scene()); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    this.a = new THREE.DirectionalLight('#fff1dc', 6.5); this.b = new THREE.DirectionalLight('#8fb4ff', 2.6); sc.environment = env; sc.environmentIntensity = 1.3; sc.add(this.a, this.a.target, this.b, this.b.target, new THREE.HemisphereLight('#cfd8ff', '#5a4a40', 2.4));
  }
  /** Senjata difoto tegak, sisanya persegi. */
  get(slot, set, cls) { const c = slot === 4 || (set && cls === 'assassin') || set >= COMMON || cls === 'archer' || cls === 'mage' ? cls : 'plain', k = `${slot}:${set}:${c}`; if (!this.got.has(k)) this.got.set(k, this.shoot(slot, set, c)); return this.got.get(k); }
  shoot(slot, set, cls) {
    const { rd, sc, cam, a, b, w } = this, h = slot === 4 ? this.h : w, c = new THREE.Vector3(), s = new THREE.Vector3(), dir = new THREE.Vector3(...(slot === 4 && cls === 'mage' ? [0.3, 0.06, 1] : VIEW[slot])).normalize(), m = makeItem(slot, set, cls);
    if (slot === 4 && cls !== 'tank') m.rotation.x = -1.3; const box = new THREE.Box3().setFromObject(m, true); box.getCenter(c); box.getSize(s);
    sc.add(m); const r = Math.max(s.y, (Math.hypot(s.x, s.z) * (slot === 4 ? 1 : 0.85) * h) / w) * 0.53; cam.top = r; cam.bottom = -r; cam.right = (r * w) / h; cam.left = -cam.right; cam.updateProjectionMatrix(); cam.position.copy(c).addScaledVector(dir, 5); cam.lookAt(c);
    a.position.copy(c).add(new THREE.Vector3(dir.x * 3 + dir.z * 2, 4, dir.z * 3 - dir.x * 2)); a.target.position.copy(c); b.position.copy(c).add(new THREE.Vector3(-dir.z * 4, 1, dir.x * 4)); b.target.position.copy(c);
    const t = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace }), buf = new Uint8Array(w * h * 4), clear = rd.getClearColor(new THREE.Color()).clone(), alpha = rd.getClearAlpha();
    rd.setClearColor(0x000000, 0); rd.setRenderTarget(t); rd.clear(); rd.render(sc, cam); rd.readRenderTargetPixels(t, 0, 0, w, h, buf); rd.setRenderTarget(null); rd.setClearColor(clear, alpha); t.dispose();
    sc.remove(m); m.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'), im = x.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(im, 0, 0); return k.toDataURL();
  }
}

/**
 * Layar Inventory dan Shop dalam satu tata letak. shop() = {cash, own} dari server, atau null saat tanpa server (semua item terbuka, Shop disembunyikan).
 * onLook(gear) menampilkan perlengkapan yang sedang dicoba. onChange dan buy mengembalikan pesan galat (atau ''), onClose dipanggil saat ditutup.
 */
export class Inventory {
  constructor({ rd, env, gear, cls, shop, buy, sell, onLook, onChange, onClose }) {
    Object.assign(this, { gear, cls, shop, buy, sellOne: sell, onLook, onChange, onClose, mode: 'bag', tab: null, sel: [4, gear[4]], isOpen: false, arm: false, armS: false, good: false, busy: '', msg: '' }); this.studio = new Studio(rd, env);
    SLOTS.forEach((s, i) => { const b = document.createElement('button'); b.className = `slot s${i}`; b.innerHTML = '<img alt="">'; b.onclick = () => { this.tab = i; this.pick(i, this.mode === 'shop' ? this.gear[i] || this.first : this.gear[i]); }; $('#iDoll').append(b); });
    $('#iBack').onclick = () => this.close(); $('#mBag').onclick = () => this.go('bag'); $('#mShop').onclick = () => this.go('shop');
    $('#iEquip').onclick = () => this.use(); $('#iSell').onclick = () => this.sell(); $('#iSet').onclick = () => { this.sel = [-1, this.sel[1]]; this.use(); };
    $('#iTabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; this.tab = b.dataset.i === '' ? null : +b.dataset.i; const t = this.tab; if (t === null) this.draw(); else this.pick(t, this.mode === 'shop' ? this.first : this.gear[t]); $('#iGrid').scrollTop = 0; $(`#iTabs [data-i="${b.dataset.i}"]`).focus(); };
    $('#iGrid').onclick = (e) => { if (e.target.closest('.more')) { this.go('shop'); return; } const c = e.target.closest('.item'); if (c) { this.pick(+c.dataset.slot, +c.dataset.set); $(`#iGrid [data-slot="${c.dataset.slot}"][data-set="${c.dataset.set}"]`)?.focus({ preventScroll: true }); } };
    $('#iGrid').ondblclick = (e) => { if (e.target.closest('.item') && !this.need().length) this.use(); };
  }
  open(mode = 'bag') { this.isOpen = true; $('#inv').hidden = false; this.go(mode); $('#iBack').focus(); }
  close() { if (!this.isOpen) return; this.hide(); this.onLook(this.gear); this.onClose(); }
  hide() { this.isOpen = false; $('#inv').hidden = true; }
  go(mode) { this.mode = this.shop() ? mode : 'bag'; this.tab = this.mode === 'shop' ? 4 : null; if (this.mode === 'shop') this.pick(4, this.first); else this.pick(4, this.gear[4]); $('#iGrid').scrollTop = 0; }
  pick(slot, set) { this.sel = [slot, set]; this.draw(); this.onLook(this.look()); }

  /** Set pertama yang dipajang di Shop: set khusus kelas dulu. */
  get first() { return setsOf(this.cls())[COMMON] ?? 1; }
  get slots() { return this.sel[0] < 0 ? SLOTS.map((_, i) => i) : [this.sel[0]]; }
  look() { return this.gear.map((s, i) => (this.slots.includes(i) ? this.sel[1] : s)); }
  locked(slot, set) { const s = this.shop(); return !!s && !owns(s.own, itemId(slot, set)); }
  need() { return this.slots.filter((i) => this.locked(i, this.sel[1])); }
  /** Pakai kalau sudah dimiliki; kalau belum, klik pertama minta kepastian dan klik kedua membeli. */
  async use() {
    if (this.busy) return; const need = this.need(), set = this.sel[1];
    if (!need.length) { for (const i of this.slots) this.gear[i] = set; const p = this.onChange(this.gear); this.draw(); this.say(await p); return; }
    if (!this.arm) { this.draw(); this.arm = true; this.draw(true); return; }
    this.busy = 'buy'; this.draw(true); const msg = await this.buy(need.map((i) => itemId(i, set))); this.busy = ''; this.draw(); this.say(msg);
  }
  /** Jual item yang dipilih: klik pertama minta kepastian, klik kedua menjual. */
  async sell() {
    const [slot, set] = this.sel; if (this.busy || slot < 0 || !set) return; if (!this.armS) { this.draw(); this.armS = true; this.draw(true); return; }
    const id = itemId(slot, set), name = itemName(slot, set, this.cls()); this.busy = 'sell'; this.draw(true); const msg = await this.sellOne(id); this.busy = '';
    if (msg) { this.draw(); this.say(msg); } else { this.pick(slot, this.gear[slot]); this.say(`Sold ${name} for ${cash(worth(id))}.`, true); } $('#iEquip').disabled ? $('#mBag').focus() : $('#iEquip').focus();
  }
  say(msg, good = false) { if (!msg) return; this.msg = msg; this.good = good; this.draw(true); }

  card(slot, set) {
    const lock = this.locked(slot, set), on = this.gear[slot] === set, store = this.mode === 'shop';
    const st = lines(ITEMS[slot][set]);
    return `<button class="item${on ? ' eq' : ''}" data-slot="${slot}" data-set="${set}" aria-pressed="${slot === this.sel[0] && set === this.sel[1]}"><strong>${itemName(slot, set, this.cls())}</strong><span class="ic"><img alt="" src="${this.studio.get(slot, set, this.cls())}">${on ? '<em>Equipped</em>' : ''}${store && lock ? LOCK : ''}</span><span class="st">${st.map((l) => `<span${l[0] === '-' ? ' class="dn"' : ''}>${l}</span>`).join('')}</span>${store ? `<span class="pr${lock ? ' cash' : ''}">${lock ? PRICE[slot].toLocaleString('en-US') : 'Owned'}</span>` : ''}</button>`;
  }
  draw(keep) {
    if (!keep) { this.arm = this.armS = this.good = false; this.msg = ''; }
    const { gear, sel: [slot, set], tab } = this, shop = this.shop(), store = this.mode === 'shop', look = this.look(), cls = this.cls(), now = statsOf(gear, cls), next = statsOf(look, cls), have = pieces(gear), main = have.findIndex((n) => n >= 3), S = SETS[set];
    $('#inv').classList.toggle('store', store); $('#mShop').hidden = !shop; $('#mBag').ariaPressed = !store; $('#mShop').ariaPressed = store; $('#iCash').hidden = !shop; if (shop) $('#iCash').textContent = cash(shop.cash);
    const sets = setsOf(cls), total = SLOTS.length * sets.length, own = SLOTS.flatMap((_, i) => sets.flatMap((s) => (this.locked(i, s) ? [] : [[i, s]]))); $('#iCount').textContent = `${own.length}/${total}`;
    $('#iTabs').innerHTML = [...(store ? [] : [['', 'All']]), ...ORDER.map((i) => [i, SLOTS[i].tab])].map(([i, n]) => `<button data-i="${i}" aria-pressed="${i === (tab ?? '')}">${n}</button>`).join('');
    document.querySelectorAll('#iDoll .slot').forEach((b, i) => { b.firstChild.src = this.studio.get(i, look[i], cls); b.setAttribute('aria-label', `${SLOTS[i].name}: ${itemName(i, look[i], cls)}`); b.classList.toggle('on', this.slots.includes(i)); });
    const tryOn = look.some((s, i) => s !== gear[i]); $('#iTry').hidden = !tryOn;
    $('#iCls').textContent = CLASSES[cls].name; $('#iWho').textContent = main < 0 ? 'Mixed gear' : `${SETS[main].name} set ${have[main]}/5`;
    $('#iStats').innerHTML = STATS.map(([k, n]) => { const d = Math.round((next[k] - now[k]) * 1000) / 1000; return `<div><dt>${n}</dt><dd>${fmt(k, now[k])}</dd><b class="${d > 0 ? 'up' : 'dn'}">${d ? sign(k, d) : ''}</b></div>`; }).join('');
    const top = $('#iGrid').scrollTop; $('#iGrid').innerHTML = store ? [...sets.slice(COMMON), ...sets.slice(1, COMMON)].map((s) => this.card(tab ?? 4, s)).join('') : ORDER.flatMap((i) => own.filter((q) => q[0] === i && (tab === null || tab === i))).map((q) => this.card(...q)).join('') + (shop && own.length < total ? '<button class="more"><b>Get more gear</b><span>Open the Shop</span></button>' : ''); $('#iGrid').scrollTop = top;
    const need = this.need(), cost = need.reduce((n, i) => n + PRICE[i], 0), b = (n, o) => (Object.keys(o).length ? `<span class="${have[set] >= n ? 'on' : ''}">${n} pieces: ${lines(o).join(', ')}</span>` : '');
    $('#iInfo').innerHTML = `<strong>${S.name} set, ${S.style.toLowerCase()}</strong><span>${S.desc}. ${have[set]}/5 equipped.${store ? ` For ${CLASSES[cls].name} only.` : ''}</span>${b(3, S.b3)}${b(5, S.b5)}${this.msg ? `<span class="${this.good ? 'on' : 'er'}">${this.msg}</span>` : store && cost > shop.cash ? `<span class="tip">Earn gold online in Deathmatch and Boss Raid. The more you contribute, the bigger your share.</span>` : ''}`;
    const one = $('#iEquip'), all = $('#iSet'), short = need.length ? cost - shop.cash : 0, worn = !tryOn && !need.length;
    one.disabled = !!this.busy || worn || short > 0; one.classList.toggle('buy', need.length > 0 && short <= 0); one.textContent = this.busy === 'buy' ? 'Buying' : short > 0 ? `Need ${cash(short)} more` : need.length ? `${this.arm ? 'Confirm' : 'Buy'} for ${cash(cost)}` : worn ? 'Equipped' : 'Equip';
    const sell = $('#iSell'), get = slot < 0 ? 0 : worth(itemId(slot, set)); sell.hidden = store || !shop || slot < 0; sell.disabled = !!this.busy || !set; sell.classList.toggle('sure', this.armS); sell.textContent = this.busy === 'sell' ? 'Selling' : `${this.armS ? 'Confirm sale' : 'Sell'} for ${cash(get)}`;
    all.hidden = store || slot < 0 || have[set] === 5 || SLOTS.some((_, i) => this.locked(i, set)); all.textContent = `Equip ${S.name} set`;
  }
}
