import * as THREE from 'three';

let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
/** Jalankan fn dengan benih acak tertentu, lalu kembalikan urutan acaknya. Untuk menggambar benda yang sama dua kali. */
/** Setel urutan acak ke titik tertentu, supaya tekstur sesudahnya tetap sama. */
export const reseed = (s) => { seed = s; };
export const seeded = (s, fn) => { const k = seed; seed = s; fn(); seed = k; };
export const rr = (a, b) => a + (b - a) * rnd();
export const pick = (a) => a[(rnd() * a.length) | 0];

export function canvas(w, h, fill) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (fill) { x.fillStyle = fill; x.fillRect(0, 0, w, h); }
  return x;
}

// Tileable fbm, 0..1
export function noiseField(n, oct = 5) {
  const out = new Float32Array(n * n);
  let amp = 0.5, cells = 4;
  for (let o = 0; o < oct; o++) {
    const g = new Float32Array(cells * cells).map(rnd);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = (x / n) * cells, fy = (y / n) * cells;
      const x0 = fx | 0, y0 = fy | 0, x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
      let u = fx - x0, v = fy - y0;
      u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const a = g[y0 * cells + x0] * (1 - u) + g[y0 * cells + x1] * u;
      const b = g[y1 * cells + x0] * (1 - u) + g[y1 * cells + x1] * u;
      out[y * n + x] += (a * (1 - v) + b * v) * amp;
    }
    amp *= 0.55; cells *= 2;
  }
  return out;
}

let grainC;
export function grain() {
  if (grainC) return grainC;
  const n = 512, f = noiseField(n, 7), x = canvas(n, n), im = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = Math.max(0, Math.min(255, 128 + (f[i] - 0.52) * 330 + (rnd() - 0.5) * 26));
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return (grainC = x.canvas);
}

export function normalFrom(hx, strength) {
  const { width: w, height: h } = hx.canvas;
  const s = hx.getImageData(0, 0, w, h).data, o = hx.createImageData(w, h), d = o.data;
  for (let y = 0; y < h; y++) {
    const yu = ((y - 1 + h) % h) * w, yd = ((y + 1) % h) * w, yy = y * w;
    for (let x = 0; x < w; x++) {
      const l = s[(yy + ((x - 1 + w) % w)) * 4], r = s[(yy + ((x + 1) % w)) * 4];
      const u = s[(yu + x) * 4], b = s[(yd + x) * 4];
      const nx = ((l - r) / 255) * strength, ny = ((b - u) / 255) * strength;
      const k = 127.5 / Math.sqrt(nx * nx + ny * ny + 1), i = (yy + x) * 4;
      d[i] = nx * k + 127.5; d[i + 1] = ny * k + 127.5; d[i + 2] = k + 127.5; d[i + 3] = 255;
    }
  }
  const c = canvas(w, h);
  c.putImageData(o, 0, 0);
  return c.canvas;
}

export function tex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Paint albedo + height (+ emissive), then derive a normal map. */
export function surface(w, h, draw, { base = '#1d1a16', strength = 3, grainAmt = 0.75, emissive = false } = {}) {
  const a = canvas(w, h, base), ht = canvas(w, h, '#303030'), e = emissive ? canvas(w, h, '#000') : null;
  draw(a, ht, e);
  a.globalCompositeOperation = 'overlay'; a.globalAlpha = grainAmt;
  a.fillStyle = a.createPattern(grain(), 'repeat'); a.fillRect(0, 0, w, h);
  a.globalCompositeOperation = 'source-over'; a.globalAlpha = 1;
  ht.globalAlpha = 0.22; ht.fillStyle = ht.createPattern(grain(), 'repeat'); ht.fillRect(0, 0, w, h); ht.globalAlpha = 1;
  return { map: tex(a.canvas), normalMap: tex(normalFrom(ht, strength), false), emissiveMap: e ? tex(e.canvas) : null };
}

const path = (c, p) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };

export function stone(a, h, pts, col, px = 1) {
  const c = new THREE.Color(col);
  c.offsetHSL(rr(-0.012, 0.012), rr(-0.05, 0.05), rr(-0.045, 0.045));
  path(a, pts); a.fillStyle = '#' + c.getHexString(); a.fill();
  a.save(); a.clip();
  for (let i = 0; i < 3; i++) {
    const [x, y] = pick(pts), r = rr(14, 60) * px, g = a.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rnd() < 0.7 ? 'rgba(12,9,6,.4)' : 'rgba(210,190,150,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = g; a.fillRect(x - r, y - r, r * 2, r * 2);
  }
  if (rnd() < 0.22) {
    let [x, y] = pick(pts); a.beginPath(); a.moveTo(x, y); h.beginPath(); h.moveTo(x, y);
    let an = rr(0, 6.28);
    for (let i = 0; i < 7; i++) { an += rr(-0.7, 0.7); x += Math.cos(an) * 13 * px; y += Math.sin(an) * 13 * px; a.lineTo(x, y); h.lineTo(x, y); }
    a.strokeStyle = 'rgba(10,8,6,.65)'; a.lineWidth = 1.6 * px; a.stroke();
  }
  a.lineWidth = 7 * px; a.strokeStyle = 'rgba(8,6,4,.3)'; path(a, pts); a.stroke();
  a.lineWidth = 3 * px; a.strokeStyle = 'rgba(235,215,170,.13)'; a.translate(1.6 * px, 1.6 * px); path(a, pts); a.stroke();
  a.restore();
  const v = rr(150, 215) | 0;
  path(h, pts); h.fillStyle = `rgb(${v},${v},${v})`; h.fill();
  h.save(); h.clip();
  for (const [lw, al] of [[10, 0.18], [6, 0.25], [3, 0.35]]) { h.lineWidth = lw * px; h.strokeStyle = `rgba(40,40,40,${al})`; path(h, pts); h.stroke(); }
  h.restore();
}

export const rect = (x, y, w, h, g = 2) => [[x + g, y + g], [x + w - g, y + g], [x + w - g, y + h - g], [x + g, y + h - g]];

export function rosette(a, h, x, y, r, col) {
  for (const [c, st, k] of [[a, col, 1], [h, '#e8e8e8', 1]]) {
    if (!c) continue;
    c.save(); c.translate(x, y); c.strokeStyle = st; c.lineWidth = r * 0.035 * k;
    for (const q of [1, 0.93, 0.62, 0.3]) { c.beginPath(); c.arc(0, 0, r * q, 0, 7); c.stroke(); }
    for (let i = 0; i < 16; i++) {
      c.save(); c.rotate((i / 16) * Math.PI * 2);
      c.beginPath(); c.ellipse(r * 0.46, 0, r * 0.45, r * 0.15, 0, 0, 7); c.stroke();
      c.beginPath(); c.arc(r * 0.78, 0, r * 0.09, 0, 7); c.stroke();
      c.restore();
    }
    c.restore();
  }
}

export function wallSurface(cols = ['#5d5648', '#544e43', '#665d4c', '#4b463e']) {
  return surface(512, 512, (a, h) => {
    for (let r = 0; r < 8; r++) {
      let x = r % 2 ? -40 : 0; const y = r * 64, x0 = x;
      while (x < 512 + x0 - 20) {
        const w = Math.min(rr(70, 130), 512 + x0 - x); const ww = 512 + x0 - x - w < 45 ? 512 + x0 - x : w;
        const s = pick(cols), b = seed;
        stone(a, h, rect(x, y, ww, 64), s);
        if (x < 0) { seed = b; stone(a, h, rect(x + 512, y, ww, 64), s); }
        x += ww;
      }
    }
  }, { strength: 4 });
}

export function detailMaps() {
  const n = 256, c = canvas(n, n, '#d8d8d8'), h = canvas(n, n, '#808080');
  for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 4) {
    const v = (x / 4 + y / 4) % 2 ? 168 : 100; h.fillStyle = `rgb(${v},${v},${v})`; h.fillRect(x, y, 4, 4);
  }
  const tiled = (q) => { for (const sx of [1, -1]) for (const sy of [1, -1]) { c.save(); c.translate(sx < 0 ? n : 0, sy < 0 ? n : 0); c.scale(sx, sy); c.drawImage(grain(), 0, 0, q, q, 0, 0, n / 2, n / 2); c.restore(); } }; // dicerminkan supaya ubin kain tidak kelihatan sambungannya
  c.globalAlpha = 1; c.globalCompositeOperation = 'overlay'; tiled(150); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.5; tiled(45);
  c.globalAlpha = 0.16; c.fillStyle = '#000'; for (let i = 0; i < n; i += 8) { c.fillRect(i, 0, 2, n); c.fillRect(0, i, n, 2); }
  const m = canvas(n, n, '#e6e6e6'), mh = canvas(n, n, '#808080');
  m.globalAlpha = 1; m.globalCompositeOperation = 'overlay'; m.drawImage(grain(), 0, 0, 260, 260, 0, 0, n, n); m.globalCompositeOperation = 'multiply'; m.globalAlpha = 0.45; m.drawImage(grain(), 0, 0, 110, 110, 0, 0, n, n); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 160; i++) {
    const x = rr(0, n), y = rr(0, n), an = rr(0, 6.28), l = rr(6, 34);
    for (const [k, s] of [[m, rnd() < 0.5 ? 'rgba(30,30,30,.35)' : 'rgba(255,255,255,.4)'], [mh, 'rgba(50,50,50,.6)']]) {
      k.globalAlpha = 1; k.strokeStyle = s; k.lineWidth = 1; k.beginPath(); k.moveTo(x, y); k.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); k.stroke();
    }
  }
  return {
    cloth: { map: tex(c.canvas), normalMap: tex(normalFrom(h, 1.8), false) },
    metal: { map: tex(m.canvas), normalMap: tex(normalFrom(mh, 1), false) },
  };
}

// ---------- tekstur prosedural arena gurun ----------
const GLYPH = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, q = i % 2 ? r * 0.62 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); c.beginPath(); c.arc(x, y, r * 0.4, 0, 7); };
/** Kain sobek dengan topeng alfa. Warnanya dari vertex color. */
export function bannerTex() {
  const w = 256, h = 768, a = canvas(w, h); a.fillStyle = '#e9e2d4'; a.beginPath(); a.moveTo(6, 0); a.lineTo(w - 6, 0);
  let y = h - 150; a.lineTo(w - 10, y); for (let x = w - 10; x > 6; x -= 10) a.lineTo(x, y + 60 * (1 - Math.abs(x / w - 0.5) * 2) + rr(-26, 60)); a.lineTo(8, y); a.closePath(); a.fill();
  a.globalCompositeOperation = 'source-atop'; a.fillStyle = '#d8a63c'; a.fillRect(0, 0, w, 16); a.fillRect(14, 0, 9, h); a.fillRect(w - 23, 0, 9, h); GLYPH(a, w / 2, 270, 74); a.fillStyle = '#7a5a1c'; a.fill();
  a.strokeStyle = '#d8a63c'; a.lineWidth = 10; for (const s of [-1, 1]) { a.beginPath(); a.moveTo(w / 2 - s * 62, 380); a.lineTo(w / 2 + s * 50, 520); a.stroke(); }
  for (let i = 0; i < 12; i++) { const x = rr(0, w), g = a.createLinearGradient(x - 16, 0, x + 16, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(20,8,4,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = g; a.fillRect(x - 16, 0, 32, h); }
  a.globalAlpha = 0.5; a.globalCompositeOperation = 'source-atop'; a.fillStyle = a.createPattern(grain(), 'repeat'); a.globalAlpha = 0.18; a.fillRect(0, 0, w, h); a.globalAlpha = 1;
  a.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 7; i++) { a.beginPath(); a.ellipse(rr(20, w - 20), rr(330, h - 160), rr(3, 10), rr(8, 32), rr(-0.4, 0.4), 0, 7); a.fill(); }
  return tex(a.canvas, true, false);
}
/** Pelepah palem: tulang daun melengkung dengan anak daun runcing. */
export function frondTex() {
  const a = canvas(512, 256); for (let i = 0; i < 74; i++) { const k = i / 74, x = 12 + k * 488, l = Math.sin(Math.PI * Math.pow(k, 0.6)) * 112 + 8; for (const s of [-1, 1]) { a.fillStyle = pick(['#8b8b3a', '#6f7a30', '#a59a4a', '#5e6a2a']); a.beginPath(); a.moveTo(x, 128); a.quadraticCurveTo(x + 22, 128 + s * l * 0.5, x + 34 + rr(-6, 6), 128 + s * l); a.quadraticCurveTo(x + 9, 128 + s * l * 0.5, x + 7, 128); a.fill(); } }
  a.strokeStyle = '#a8894a'; a.lineWidth = 6; a.beginPath(); a.moveTo(0, 128); a.lineTo(506, 128); a.stroke(); return tex(a.canvas, true, false);
}
/** Ranting kecil bercabang fraktal dengan daun, untuk semak dan ujung pohon. */
export function twigTex(green = true) {
  const a = canvas(256, 256), go = (x, y, an, l, d) => { const X = x + Math.cos(an) * l, Y = y + Math.sin(an) * l; a.strokeStyle = green ? '#6b5a34' : '#8a7148'; a.lineWidth = d * 1.1; a.beginPath(); a.moveTo(x, y); a.lineTo(X, Y); a.stroke(); if (green && d < 4) for (let i = 0; i < 3; i++) { const k = rnd(), b = an + rr(-1.2, 1.2); a.fillStyle = pick(['#7f8a3c', '#98953f', '#66722f', '#b0a552']); a.save(); a.translate(x + (X - x) * k, y + (Y - y) * k); a.rotate(b); a.beginPath(); a.ellipse(9, 0, 10, 3.6, 0, 0, 7); a.fill(); a.restore(); } if (d > 1) for (const s of [-1, 1]) go(X, Y, an + s * rr(0.22, 0.6), l * rr(0.68, 0.84), d - 1); };
  for (let i = 0; i < 5; i++) go(128, 254, -Math.PI / 2 + (i - 2) * 0.34, 54, 5); return tex(a.canvas, true, false);
}
export const plankSurface = () => surface(512, 512, (a, h) => { for (let i = 0; i < 8; i++) { const x = i * 64; let y = -rr(0, 200); while (y < 512) { const l = rr(200, 420), c = pick(['#6b4a2c', '#5a3d24', '#7a5735', '#4e3520']); stone(a, h, rect(x, y, 64, l, 2.5), c, 0.7); for (let q = 0; q < 9; q++) { const u = x + rr(6, 58); for (const [k, s] of [[a, 'rgba(25,14,6,.4)'], [h, 'rgba(60,60,60,.5)']]) { k.strokeStyle = s; k.lineWidth = rr(0.8, 2); k.beginPath(); k.moveTo(u, y + 6); k.bezierCurveTo(u + 5, y + l * 0.3, u - 5, y + l * 0.6, u + 2, y + l - 6); k.stroke(); } } y += l; } } }, { strength: 3.4 });
/** Lantai mosaik melingkar untuk paviliun tengah. */
export const mosaicSurface = () => surface(1024, 1024, (a, h) => {
  const C = 512, ringT = (r0, r1, n, cols) => { for (let i = 0; i < n; i++) { const t0 = (i / n) * 6.283 + 0.004, t1 = ((i + 1) / n) * 6.283 - 0.004, P = []; for (let q = 0; q <= 3; q++) P.push([C + Math.cos(t0 + ((t1 - t0) * q) / 3) * r1, C + Math.sin(t0 + ((t1 - t0) * q) / 3) * r1]); for (let q = 3; q >= 0; q--) P.push([C + Math.cos(t0 + ((t1 - t0) * q) / 3) * r0, C + Math.sin(t0 + ((t1 - t0) * q) / 3) * r0]); stone(a, h, P, typeof cols === 'function' ? cols(i) : pick(cols), 0.45); } };
  const ST = ['#c9b48c', '#b8a27a', '#d3c099', '#a8946e'], RD = '#8f3a26', BL = '#3a5a78', GD = '#c79a48';
  ringT(430, 508, 36, ST); ringT(404, 428, 120, (i) => (i % 2 ? RD : '#d8c8a4')); ringT(300, 402, 24, (i) => (i % 3 ? pick(ST) : RD)); ringT(276, 298, 88, (i) => (i % 2 ? BL : '#d8c8a4')); ringT(170, 274, 16, (i) => (i % 2 ? '#d3c099' : BL)); ringT(150, 168, 60, () => GD); ringT(20, 148, 12, (i) => (i % 2 ? RD : '#d8c8a4'));
}, { strength: 2.6, grainAmt: 0.6 });
/**
 * Lantai arena 2048 px untuk kotak [-half, half]: jalan batu, cincin mosaik, dan pasir yang menutupi sebagian.
 * mask = seberapa tebal pasir, dipakai shader untuk riak angin.
 */
export function desertFloor(half, drum) {
  const N = 2048, u = N / (half * 2), C = N / 2, ST = ['#bfa67c', '#ad956c', '#cdb58a', '#9c8560', '#b59d78'], f = noiseField(512, 6), mask = new Float32Array(512 * 512);
  const s = surface(N, N, (a, h) => {
    a.fillStyle = '#c99f68'; a.fillRect(0, 0, N, N); h.fillStyle = '#707070'; h.fillRect(0, 0, N, N);
    for (let q = 0; q < 4; q++) { a.save(); h.save(); for (const c of [a, h]) { c.translate(C, C); c.rotate((q * Math.PI) / 2); } for (let y = 9 * u; y < half * u; y += 1.05 * u) for (let x = -3; x < 3; x++) { const o = Math.round(y / u) % 2 ? 0.5 : 0; if (rnd() < 0.05) continue; stone(a, h, rect((x + o - 0.25) * u, y, u, 1.05 * u, 2.5), rnd() < 0.09 ? pick(['#8a4a34', '#4c6478']) : pick(ST), 0.8); } a.restore(); h.restore(); }
    for (let r = drum - 0.4, k = 0; r < 12.4; r += k === 3 ? 0.55 : 1.05, k++) { const w = k === 3 ? 0.55 : 1.05, n = Math.round((r * 6.283) / (k === 3 ? 0.5 : 1.3)); for (let i = 0; i < n; i++) { const t0 = (i / n) * 6.283, t1 = ((i + 1) / n) * 6.283, g = 0.05, P = [[t0, r + g], [t0, r + w - g], [(t0 + t1) / 2, r + w - g], [t1, r + w - g], [t1, r + g], [(t0 + t1) / 2, r + g]].map(([t, q]) => [C + Math.cos(t + (t === t0 ? g / r : t === t1 ? -g / r : 0)) * q * u, C + Math.sin(t + (t === t0 ? g / r : t === t1 ? -g / r : 0)) * q * u]); stone(a, h, P, k === 3 ? (i % 2 ? '#8f3a26' : '#3a5a78') : pick(ST), 0.8); } }
    for (let i = 0; i < 130; i++) { const t = rnd() * 6.283, r = rr(12, half - 2), x = C + Math.cos(t) * r * u, y = C + Math.sin(t) * r * u, q = rr(0.35, 0.95) * u; const P = []; for (let k = 0; k < 6; k++) P.push([x + Math.cos(k * 1.047 + rr(-0.2, 0.2)) * q, y + Math.sin(k * 1.047 + rr(-0.2, 0.2)) * q * 0.8]); stone(a, h, P, pick(ST), 0.8); }
    // pasir menutupi batu menurut noise; di dekat dinding lebih tebal
    const ov = canvas(512, 512), im = ov.createImageData(512, 512); for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const i = y * 512 + x, X = ((x + 0.5) / 512 - 0.5) * 2 * half, Y = ((y + 0.5) / 512 - 0.5) * 2 * half, r = Math.hypot(X, Y), ax = Math.min(Math.abs(X), Math.abs(Y)); let v = (f[i] - 0.5) * 3.6 + 0.52 + Math.max(0, r - 21) * 0.14 + (r > 12.6 && ax > 3 ? 0.55 : -0.1); v = Math.max(0, Math.min(1, v)); v = v * v * (3 - 2 * v); mask[i] = v; const n = 1 + (f[(i * 3) % f.length] - 0.5) * 0.35; im.data.set([206 * n, 164 * n, 108 * n, v * 250], i * 4); }
    ov.putImageData(im, 0, 0); a.imageSmoothingQuality = 'high'; a.drawImage(ov.canvas, 0, 0, N, N); for (let i = 0; i < 512 * 512; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 150; } ov.putImageData(im, 0, 0); h.drawImage(ov.canvas, 0, 0, N, N);
  }, { strength: 2.8, base: '#c99f68', grainAmt: 0.55 });
  const d = new Uint8Array(512 * 512 * 4); for (let i = 0; i < 512 * 512; i++) { d[i * 4] = mask[i] * 255; d[i * 4 + 3] = 255; } const m = new THREE.DataTexture(d, 512, 512); m.flipY = true; m.magFilter = m.minFilter = THREE.LinearFilter; m.needsUpdate = true;
  for (const t of [s.map, s.normalMap]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return { ...s, mask: m };
}
/** Peta aliran: arah arus tiap titik (RG), berpusar pelan dan bisa diulang. */
export function flowTex() {
  const n = 64, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n) * 6.283, v = (y / n) * 6.283, a = Math.sin(u) * 0.5 + Math.cos(v * 2 + Math.sin(u)) * 0.5, b = Math.cos(u * 2 - Math.sin(v)) * 0.5 - Math.sin(v) * 0.5; d.set([127 + a * 120, 127 + b * 120, 0, 255], (y * n + x) * 4); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// ---------- tekstur arena 3v3 ----------
/** Bidang Voronoi yang bisa diulang: n x n sel dalam kotak 0..1, masing-masing poligon batu tak beraturan. */
function cells(n, jit) {
  const P = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) P.push([x + 0.5 + rr(-jit, jit), y + 0.5 + rr(-jit, jit)]);
  return P.map(([px, py], i) => {
    let poly = [[px - 2, py - 2], [px + 2, py - 2], [px + 2, py + 2], [px - 2, py + 2]]; const cx = i % n, cy = (i / n) | 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dy) continue; const X = cx + dx, Y = cy + dy, q = P[((Y + n) % n) * n + ((X + n) % n)], qx = q[0] + Math.floor(X / n) * n, qy = q[1] + Math.floor(Y / n) * n, mx = (px + qx) / 2, my = (py + qy) / 2, nx = qx - px, ny = qy - py, side = ([a, b]) => (a - mx) * nx + (b - my) * ny, out = [];
      for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], sa = side(a), sb = side(b); if (sa <= 0) out.push(a); if (sa * sb < 0) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } poly = out;
    }
    return poly.map(([x, y]) => [x / n, y / n]);
  });
}
/** Hamparan batu tak beraturan yang bisa diulang. gap = lebar celah dalam piksel, chip = peluang batu pecah dua. */
export const slabs = (N, n, jit, cols, { gap = 4, px = 1, chip = 0, base = '#1a1f1c', strength = 3, grainAmt = 0.7 } = {}) => surface(N, N, (a, h) => {
  for (const c of cells(n, jit)) {
    let parts = [c]; if (rnd() < chip && c.length > 4) { const k = 1 + ((rnd() * (c.length - 3)) | 0); parts = [[c[0], ...c.slice(1, k + 2)], [c[0], ...c.slice(k + 1)]]; }
    for (const p of parts) {
      const mx = p.reduce((s, q) => s + q[0], 0) / p.length, my = p.reduce((s, q) => s + q[1], 0) / p.length, s = 1 + ((rnd() * 1e9) | 0), col = pick(cols), g = gap * rr(0.7, 1.6);
      const q = p.map(([x, y]) => { const dx = mx - x, dy = my - y, d = Math.hypot(dx, dy) * N || 1; return [x * N + (dx * N * g) / d, y * N + (dy * N * g) / d]; });
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const t = q.map(([x, y]) => [x + ox * N, y + oy * N]); if (t.some(([x]) => x > 0) && t.some(([x]) => x < N) && t.some(([, y]) => y > 0) && t.some(([, y]) => y < N)) seeded(s, () => stone(a, h, t, col, px)); }
    }
  }
}, { base, strength, grainAmt });
/** Batu pahat kasar tanpa sambungan: sambungannya dibuat dari balok sungguhan. */
export const roughStone = () => surface(1024, 1024, (a, h) => {
  a.fillStyle = '#838c94'; a.fillRect(0, 0, 1024, 1024); h.fillStyle = '#a0a0a0'; h.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 900; i++) { const x = rnd() * 1024, y = rnd() * 1024, r = rr(6, 60), v = rnd() < 0.5; for (const [c, dark, light] of [[a, 'rgba(38,46,54,.16)', 'rgba(188,200,210,.10)'], [h, 'rgba(40,40,40,.26)', 'rgba(255,255,255,.16)']]) { c.fillStyle = v ? dark : light; c.beginPath(); for (let k = 0; k < 7; k++) { const t = k * 0.9 + (i % 7), q = r * (0.5 + ((i * 7 + k * 13) % 10) / 16); c.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q * 0.7); } c.closePath(); c.fill(); } }
  for (let i = 0; i < 26; i++) { let x = rnd() * 1024, y = rnd() * 1024, an = rnd() * 6.28; a.beginPath(); h.beginPath(); a.moveTo(x, y); h.moveTo(x, y); for (let k = 0; k < 9; k++) { an += rr(-0.6, 0.6); x += Math.cos(an) * 16; y += Math.sin(an) * 16; a.lineTo(x, y); h.lineTo(x, y); } a.strokeStyle = 'rgba(16,20,24,.55)'; h.strokeStyle = 'rgba(20,20,20,.8)'; a.lineWidth = h.lineWidth = rr(1, 2.6); a.stroke(); h.stroke(); }
}, { strength: 2.6, grainAmt: 0.85 });
/** Rumpun rumput: helai melengkung dari satu titik di bawah. */
export function tuftTex() {
  const a = canvas(256, 256); for (let i = 0; i < 46; i++) { const x = 128 + rr(-58, 58), l = rr(80, 220), b = rr(-70, 70) + (x - 128) * 0.6, w = rr(3, 7); a.fillStyle = pick(['#4f6b45', '#3f5a3f', '#6a8052', '#34503c', '#7c8a5c']); a.beginPath(); a.moveTo(x - w, 256); a.quadraticCurveTo(x + b * 0.2, 256 - l * 0.6, x + b, 256 - l); a.quadraticCurveTo(x + b * 0.2 + w, 256 - l * 0.6, x + w, 256); a.fill(); }
  return tex(a.canvas, true, false);
}
