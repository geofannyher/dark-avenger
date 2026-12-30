import * as THREE from 'three';
import { rnd, rr, pick, slabs, roughStone, tuftTex, flowTex } from './textures.js';
import { Batch, flameMat } from './arena.js';
import { shard } from './shapes.js';
import { NOISE, G, weather } from './shade.js';
import { PIT, STAGE, STAIRS, TOWERS, ENDS, FIRES } from './pit.js';

const V2 = THREE.Vector2, V3 = THREE.Vector3, TAU = Math.PI * 2, LAVA = -17;
const PALE = ['#c2ccd4', '#b0bbc5', '#ced6db', '#a2aeb9', '#bac2c6'], DARK = '#3a434d', INK = '#262d36';
const at = (t, d) => [Math.sin(t) * d, Math.cos(t) * d];

/** Balok dengan semua rusuk dipotong miring: 44 segitiga, sisi rata, tanpa sambungan. */
function chamfer(w, h, d, b) {
  const P = [], N = [], H = [w / 2, h / 2, d / 2], I = H.map((v) => v - b), v = new V3(), q = new V3(), e1 = new V3(), e2 = new V3();
  const face = (n, pts) => { v.fromArray(n).normalize(); e1.subVectors(pts[1], pts[0]); e2.subVectors(pts[2], pts[0]); if (q.crossVectors(e1, e2).dot(v) < 0) pts.reverse(); for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { P.push(p.x, p.y, p.z); N.push(v.x, v.y, v.z); } }, at3 = (a, x, y, z) => { const o = new V3(); o.setComponent(a, x); o.setComponent((a + 1) % 3, y); o.setComponent((a + 2) % 3, z); return o; };
  for (let a = 0; a < 3; a++) { const A = (a + 1) % 3, B = (a + 2) % 3; for (const s of [-1, 1]) { const n = [0, 0, 0]; n[a] = s; face(n, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => at3(a, s * H[a], x * I[A], y * I[B]))); for (const t of [-1, 1]) { const m = [0, 0, 0]; m[a] = s; m[A] = t; face(m, [at3(a, s * H[a], t * I[A], -I[B]), at3(a, s * H[a], t * I[A], I[B]), at3(a, s * I[a], t * H[A], I[B]), at3(a, s * I[a], t * H[A], -I[B])]); } } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face([x, y, z], [new V3(x * H[0], y * I[1], z * I[2]), new V3(x * I[0], y * H[1], z * I[2]), new V3(x * I[0], y * I[1], z * H[2])]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); return g;
}
/** Balok batu dengan sudut terpotong. Tekstur dipetakan menurut ukuran asli, jadi balok besar dan kecil sama kasarnya. */
function block(B, w, h, d, col, x, y, z, ry = 0, b = 0.045, rx = 0, rz = 0) {
  const g = chamfer(w, h, d, Math.min(b * 0.7, w / 4, h / 4, d / 4)), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, ox = rnd(), oy = rnd(), s = 0.28;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay > ax && ay > az) uv.setXY(i, p.getX(i) * s + ox, p.getZ(i) * s + oy); else if (ax > az) uv.setXY(i, p.getZ(i) * s + ox, p.getY(i) * s + oy); else uv.setXY(i, p.getX(i) * s + ox, p.getY(i) * s + oy); }
  if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); B.add(g, col, x, y, z, ry);
}
/** Satu lapis batu persegi: balok mengelilingi inti, sambungannya bergeser tiap lapis. */
function course(B, hw, y, h, n, { gap = 0.02, th = 0.55, odd = 0, col = PALE, wob = 0.03 } = {}) {
  for (let k = 0; k < 4; k++) { const L = hw * 2 - th, w = L / n; for (let i = 0; i < n; i++) { const u = -hw + (odd ? th : 0) + w * (i + 0.5), o = hw - th / 2 + rr(-wob, wob), c = Math.cos((k * Math.PI) / 2), s = Math.sin((k * Math.PI) / 2); block(B, w - gap, h - 0.015, th, pick(col), u * c + o * s, y + h / 2, -u * s + o * c, (k * Math.PI) / 2, 0.04); } }
}

/** Lantai: batu pecah, cincin batu bulat dengan dua garis emas, dan rumput di tengah. Dicampur di shader menurut jarak dari pusat. */
function floorMat() {
  const F = slabs(1024, 6, 0.43, ['#7a8792', '#66737f', '#8b969f', '#586572', '#73808b', '#7c8489'], { gap: 3.2, px: 1.25, chip: 0.55, strength: 3.6 }), C = slabs(1024, 15, 0.3, ['#7a8289', '#666f78', '#8a9094', '#59636d', '#747c80'], { gap: 4, px: 0.55, strength: 4.2, base: '#171b1b' });
  const dots = new THREE.DataTexture(new Uint8Array(256 * 256 * 4).map(() => rnd() * 256), 256, 256); dots.wrapS = dots.wrapT = THREE.RepeatWrapping; dots.magFilter = THREE.LinearFilter; dots.minFilter = THREE.LinearMipmapLinearFilter; dots.generateMipmaps = true; dots.needsUpdate = true; // noise siap pakai, jauh lebih murah dari hitungan sin per piksel
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, envMapIntensity: 0.8 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tF: { value: F.map }, tFn: { value: F.normalMap }, tC: { value: C.map }, tCn: { value: C.normalMap }, tN: { value: dots } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tF,tFn,tC,tCn; uniform sampler2D tN; float q(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture2D(tN,(i+f+.5)/256.).r; } float kC,kG,kM,kO; vec2 uF,uC;`)
      .replace('#include <map_fragment>', `vec2 P=vW.xz; float r=length(P),a0=q(P*.9),a1=q(P*2.7),a2=q(P*.31+4.),wv=(a0*.6+a1*.4-.5);
        uF=P*mat2(.955,.296,-.296,.955)/6.6; uC=P/3.3; kC=(1.-smoothstep(9.55,9.75,r+wv*.5)); kG=(1.-smoothstep(4.25,4.7,r+wv*1.1));
        vec3 cF=texture2D(tF,uF).rgb,cC=texture2D(tC,uC).rgb,c=mix(cF,cC,kC); float lum=dot(c,vec3(.33)); c=mix(vec3(lum),c,.55)*vec3(.9,1.,1.1)*(.5+.62*a2+.2*a0);
        float d0=q(P*31.),d1=q(P*83.),pit=smoothstep(.74,.9,q(P*19.+5.)); c*=.8+.24*d0+.16*d1-.35*pit*(1.-kC);
        kM=smoothstep(.5,.72,a2*.62+a0*.38+smoothstep(17.,22.,r)*.1)*(1.-.75*kC)*(1.-smoothstep(.12,.34,lum-a1*.12));
        float gn=q(P*17.)*.6+q(P*41.)*.4; vec3 gr=mix(vec3(.03,.06,.036),vec3(.12,.18,.085),gn)*(.65+.7*a1); kM=max(kM*.9,kG); c=mix(c,gr,kM);
        kO=((1.-smoothstep(.05,.075,abs(r-5.15)))+(1.-smoothstep(.055,.085,abs(r-9.05))))*smoothstep(.3,.42,q(P*3.3+9.))*step(vW.y,.5); c=mix(c,vec3(.62,.41,.15)*(.7+.6*a1),kO);
        diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.86-.42*smoothstep(.45,.75,a2*.5+a1*.5),.95,kM),.34,kO);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=kO*.9;')
      .replace('#include <normal_fragment_maps>', `{ vec3 a=texture2D(tFn,uF).xyz*2.-1.,b=texture2D(tCn,uC).xyz*2.-1.; a.xy=mat2(.955,.296,-.296,.955)*a.xy; vec3 w=mix(a,b,kC); vec2 e=vec2(q(P*17.+vec2(.3,0.)),q(P*17.+vec2(0.,.3)))-q(P*17.),e1=vec2(q(P*31.+vec2(.4,0.)),q(P*31.+vec2(0.,.4)))-d0; w.xy=mix(w.xy-e1*.55,-e*1.6,kM)*(1.-kO*.8); normal=normalize(mat3(viewMatrix)*normalize(vec3(w.x,max(w.z,.25),w.y))); }`);
  };
  m.customProgramCacheKey = () => 'pitfloor'; return m;
}
/** Batu gelap di luar arena: makin dekat lahar makin merah menyala. */
function rockMat(col, k = 1, flat = true) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, color: col, roughness: 0.92, flatShading: flat });
  m.onBeforeCompile = (s) => { s.uniforms.uT = G.uT; s.uniforms.tNz = G.tNz; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uT; ${NOISE}`).replace('#include <emissivemap_fragment>', `vec3 wn=inverseTransformDirection(normal,viewMatrix); float gl=(1.-smoothstep(${LAVA}.,3.,vW.y)); totalEmissiveRadiance+=vec3(1.,.13,.03)*gl*gl*(.35+.65*max(0.,.4-wn.y))*(.75+.35*n(vW.xz*.12+uT*.25))*${k.toFixed(2)};`); };
  m.customProgramCacheKey = () => 'pitrock' + k + flat; return m;
}
const SM = (fragmentShader, o = {}, uniforms = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { t: G.uT, ...uniforms }, vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `uniform float t; varying vec2 vU; varying vec3 vP; ${NOISE} ${fragmentShader}`, ...o });

/** Arena 3v3 di atas danau lahar. Lampu dipinjam dari arena utama supaya shader tidak dibuat ulang. */
export function buildPit(scene, { hemi, sun, rim, pts, root: stoneRoot }) {
  const root = new THREE.Group(); root.visible = false; scene.add(root); const add = (m, o) => (Object.assign(m, o), root.add(m), m);
  const rs = roughStone(), stoneM = weather(new THREE.MeshStandardMaterial({ map: rs.map, normalMap: rs.normalMap, normalScale: new V2(1.2, 1.2), vertexColors: true, roughness: 0.84 })), S = new Batch(), D = new Batch(), R = new Batch(), M = new Batch(), GR = new Batch(), W = new Batch();
  const fm = floorMat(), blue = flameMat(true), flames = [], flame = (x, y, z, s) => { const f = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blue), { renderOrder: 4 }); f.position.set(x, y, z); f.scale.setScalar(s); flames.push(f); };
  const lathe = (B, p, n, col, x, y, z, uv = [6, 1]) => B.add(new THREE.LatheGeometry(p.map((q) => new V2(...q)), n), col, x, y, z, 0, uv);
  /** Mangkuk api di atas tiang. */
  const bowl = (x, y, z, s) => { lathe(M, [[0.1, 0], [0.16, 0.05], [0.13, 0.12], [0.42, 0.3], [0.52, 0.46], [0.47, 0.47], [0.36, 0.34], [0, 0.3]].map(([a, b]) => [a * s, b * s]), 14, '#59636e', x, y, z); for (let i = 0; i < 4; i++) { const [a, b] = at((i / 4) * TAU + 0.78, 0.5 * s); M.add(new THREE.ConeGeometry(0.05 * s, 0.3 * s, 4), '#59636e', x + a, y + 0.58 * s, z + b); } flame(x, y + 0.34 * s, z, 1.05 * s); };

  // ---------- pelataran dan tebing ----------
  const fl = add(new THREE.Mesh(new THREE.CircleGeometry(PIT.r + 1.15, 96).rotateX(-Math.PI / 2), fm), { receiveShadow: true, renderOrder: 1 }); fl.position.y = 0.002;
  { const g = new THREE.CylinderGeometry(PIT.r + 1.15, PIT.r - 5, -LAVA + 1, 90, 12, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = (-LAVA + 1) / 2 - y, a = Math.atan2(p.getX(i), p.getZ(i)), q = 1 + (Math.sin(a * 9 + k) * 0.03 + Math.sin(a * 23 - k * 1.7) * 0.025 + Math.sin(a * 41 + k * 3) * 0.015) * Math.min(1, k / 1.5); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } g.computeVertexNormals(); R.add(g, '#5c6670', 0, (LAVA - 1) / 2, 0); }
  for (let i = 0; i < 46; i++) { const [x, z] = at((i / 46) * TAU + rr(-0.05, 0.05), PIT.r + 0.7); block(S, rr(1.8, 2.8), rr(0.5, 0.9), rr(1, 1.5), pick(PALE), x, -0.34 + rr(-0.12, 0), z, Math.atan2(x, z) + rr(-0.06, 0.06), 0.07); }
  // lempeng pecah yang terangkat sedikit, dan kerikil
  for (let i = 0; i < 34; i++) { const [x, z] = at(rnd() * TAU, rr(10.5, 21)); if (TOWERS.some((p) => Math.hypot(p.x - x, p.z - z) < 4) || Math.hypot(x, Math.abs(z) - STAGE.d) < STAGE.r + 2.6) continue; const s = rr(0.5, 1.15); block(S, s, 0.13, s * rr(0.6, 0.95), pick(PALE), x, rr(0, 0.05), z, rnd() * 6, 0.03, rr(-0.09, 0.09), rr(-0.09, 0.09)); for (let k = 0; k < 3; k++) { const q = rr(0.06, 0.17); block(S, q * 1.5, q, q * 1.2, pick(PALE), x + rr(-0.9, 0.9), q * 0.35, z + rr(-0.9, 0.9), rnd() * 6, 0.03, rr(-0.4, 0.4)); } }

  // ---------- menara batu ----------
  TOWERS.forEach((T, ti) => {
    const Q = new Batch(), hi = ti ? 9.4 : 10.8; course(Q, 2.55, 0, 0.72, 3, { th: 1, wob: 0.06 }); course(Q, 2.36, 0.72, 0.56, 2, { th: 1, odd: 1, wob: 0.05 }); course(Q, 2.46, 1.28, 0.42, 3, { th: 1 }); Q.box(3.9, 2.2, 3.9, INK, 0, 2.7, 0);
    course(Q, 2.18, 1.7, 1.55, 6, { th: 0.62, gap: 0.16, odd: 1 }); for (const [w, y, h] of [[2.72, 3.25, 0.5], [2.3, 3.75, 0.34], [1.86, 4.09, 0.3]]) course(Q, w, y, h, 2, { th: 1.1, odd: y > 3.5, wob: 0.04 });
    Q.box(2.5, hi - 4, 2.5, INK, 0, 4 + (hi - 4) / 2, 0); let y = 4.39, k = 0; while (y < hi - 0.2) { const h = rr(0.5, 0.72); course(Q, 1.5 + rr(-0.03, 0.03), y, h, k % 2 ? 2 : 3, { th: 0.42, odd: k % 2, wob: 0.045 }); y += h; k++; }
    course(Q, 1.84, y, 0.34, 2, { th: 0.9 }); course(Q, 1.62, y + 0.34, 0.5, 3, { th: 0.6, gap: 0.2 }); for (let i = 0; i < 5; i++) block(Q, rr(0.4, 0.9), rr(0.3, 0.8), rr(0.4, 0.8), pick(PALE), rr(-1.1, 1.1), y + 1.05, rr(-1.1, 1.1), rnd() * 6, 0.05, rr(-0.2, 0.2));
    for (let s = 0; s < 4; s++) { // jendela lengkung kecil di tiap sisi
      const c = Math.cos((s * Math.PI) / 2), n = Math.sin((s * Math.PI) / 2), put = (u, o, f) => f(u * c + o * n, -u * n + o * c, (s * Math.PI) / 2); put(0, 1.52, (x, z, ry) => { Q.box(0.62, 1.1, 0.12, '#07090c', x, 6.75, z, ry); Q.add(new THREE.CylinderGeometry(0.31, 0.31, 0.12, 14).rotateX(Math.PI / 2), '#07090c', x, 7.3, z, ry); });
      for (const u of [-0.42, 0.42]) put(u, 1.6, (x, z, ry) => block(Q, 0.2, 1.2, 0.26, PALE[2], x, 6.75, z, ry)); for (let i = 0; i < 5; i++) { const a = -1.25 + i * 0.625; put(Math.sin(a) * 0.43, 1.6, (x, z, ry) => block(Q, 0.24, 0.24, 0.26, PALE[2], x, 7.32 + Math.cos(a) * 0.43, z, ry, 0.03)); } put(0, 1.64, (x, z, ry) => block(Q, 1.15, 0.16, 0.4, PALE[0], x, 6.12, z, ry));
    }
    const m = new THREE.Matrix4().makeRotationY(T.ry).setPosition(T.x, 0, T.z); for (const g of Q.g) { g.applyMatrix4(m); S.g.push(g); }
    for (let i = 0; i < 12; i++) { const [x, z] = at(rnd() * TAU, rr(2.9, 4)), s = rr(0.15, 0.42); block(S, s * 1.5, s, s * 1.1, pick(PALE), T.x + x, s * 0.35, T.z + z, rnd() * 6, 0.04, rr(-0.35, 0.35), rr(-0.35, 0.35)); }
  });

  // ---------- pagar keliling: rel rendah berlubang persegi, tiang tebal, dan tungku tinggi ----------
  const E = 22.55, gapA = 0.345, seg = 9, tall = [];
  for (const side of [0, 1]) for (let i = 0; i <= seg; i++) {
    const t = side * Math.PI + gapA + ((Math.PI - gapA * 2) * i) / seg, [x, z] = at(t, E), hiP = i === 1 || i === 4 || i === 5 || i === 8, h = hiP ? 3.1 : 1.75;
    block(S, 1.1, 0.42, 1.1, PALE[1], x, 0.21, z, t, 0.05); { const g = new THREE.CylinderGeometry(hiP ? 0.4 : 0.48, 0.62, h, 4, 1).rotateY(Math.PI / 4), n = g.toNonIndexed(); n.computeVertexNormals(); const uv = n.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) * 0.9, uv.getY(q) * h * 0.28); S.add(n, pick(PALE), x, 0.42 + h / 2, z, t); }
    block(S, 0.96, 0.2, 0.96, PALE[2], x, 0.5 + h, z, t); if (hiP) { block(S, 0.72, 0.22, 0.72, PALE[0], x, 0.7 + h, z, t); bowl(x, 0.8 + h, z, 1.15); tall.push([x, z]); } else { block(S, 0.62, 0.18, 0.62, PALE[0], x, 0.68 + h, z, t); block(S, 0.36, 0.3, 0.36, PALE[1], x, 0.9 + h, z, t + 0.78, 0.09); }
    if (i === seg) continue; const t1 = t + (Math.PI - gapA * 2) / seg, [x1, z1] = at(t1, E), L = Math.hypot(x1 - x, z1 - z) - 0.8, mx = (x + x1) / 2, mz = (z + z1) / 2, a = Math.atan2(mx, mz), broken = (i * 5 + side * 3) % 7 === 2;
    block(S, L, 0.34, 0.62, pick(PALE), mx, 0.17, mz, a); if (!broken) for (const u of [-0.25, 0.25]) block(S, L / 2 - 0.02, 0.24, 0.58, pick(PALE), mx + Math.cos(a) * u * L, 1.12, mz - Math.sin(a) * u * L, a); else block(S, L * 0.42, 0.24, 0.58, pick(PALE), mx - Math.cos(a) * L * 0.29, 1.12, mz + Math.sin(a) * L * 0.29, a, 0.05, 0, 0.03);
    for (let k = 0; k < 6; k++) { const u = (-0.5 + (k + 0.5) / 6) * L; if (broken && k > 2) { if (k === 4) block(S, 0.26, 0.4, 0.34, pick(PALE), mx + Math.cos(a) * u, 0.5, mz - Math.sin(a) * u, a, 0.05, 0, 0.2); continue; } block(S, 0.26, 0.68, 0.34, pick(PALE), mx + Math.cos(a) * u, 0.67, mz - Math.sin(a) * u, a); }
  }

  // ---------- panggung tim, tangga, dan dinding gerbang ----------
  const walls = [];
  for (const s of ENDS) {
    const cz = s * STAGE.d, H = STAGE.h, f0 = s > 0 ? Math.PI : 0;
    lathe(S, [[STAGE.r + 0.22, 0], [STAGE.r + 0.22, 0.16], [STAGE.r + 0.04, 0.26], [STAGE.r - 0.05, 0.34], [STAGE.r - 0.05, 0.92], [STAGE.r + 0.1, 0.98], [STAGE.r + 0.14, 1.1], [STAGE.r + 0.05, H]], 72, PALE[0], 0, 0, cz, [14, 0.35]);
    const top = add(new THREE.Mesh(new THREE.CircleGeometry(STAGE.r - 0.5, 60).rotateX(-Math.PI / 2), fm), { receiveShadow: true, renderOrder: 1 }); top.position.set(0, H + 0.002, cz);
    for (let i = 0; i < 40; i++) { const t = ((i + 0.5) / 40) * TAU, w = 0.62, [x, z] = at(t, STAGE.r - w / 2 + 0.05); block(S, (TAU * (STAGE.r - 0.25)) / 40 - 0.02, 0.18, w, pick(PALE), x, H - 0.085, cz + z, t, 0.03); }
    for (const [t, w] of STAIRS) {
      const f = f0 + t, dx = Math.sin(f), dz = Math.cos(f), n = STAGE.steps, st = STAGE.run / n; for (let i = 0; i < n; i++) { const d = STAGE.r + st * (i + 0.5) - 0.02, h = H - (H / n) * (i + 0.35), cut = 2 + (i % 2); for (let k = 0; k < cut; k++) { const u = (-1 + (2 * k + 1) / cut) * w, dd = d - 0.35; block(S, (w * 2) / cut - 0.015, h, st + 0.7, pick(PALE), dx * dd + dz * u, h / 2, cz + dz * dd - dx * u, f, 0.03); } }
      for (const u of [-1, 1]) { const o = u * (w + 0.26), P = (d) => [dx * d + dz * o, cz + dz * d - dx * o]; for (const [d, h] of [[STAGE.r + 0.35, 1.32], [STAGE.r + 1.15, 0.92], [STAGE.r + 1.95, 0.52]]) { const [x, z] = P(d); block(S, 0.46, h, 0.82, pick(PALE), x, h / 2, z, f, 0.05); } }
    }
    // dinding gerbang: rusuk tegak gelap, pita mendatar, pintu ganda berukir
    const Q = new Batch(); walls.push([s, Q]); const z0 = s * (PIT.back + 0.35), F = s > 0 ? Math.PI : 0; Q.box(24, 19, 1.4, INK, 0, 8.5, z0 + s * 0.75);
    for (let i = -7; i <= 7; i++) { if (Math.abs(i) < 2) continue; const x = i * 1.56, big = i % 2 === 0; block(Q, big ? 0.62 : 0.34, 18, big ? 0.8 : 0.5, big ? '#4a545f' : DARK, x, 9, z0 - s * (big ? 0.1 : 0.02), F, 0.08); if (big) for (const y of [1.3, 6.2, 11.4, 16]) block(Q, 0.86, 0.5, 1, '#5a6570', x, y, z0 - s * 0.14, F, 0.07); }
    for (const [y, h] of [[0.4, 0.8], [5.3, 0.4], [10.7, 0.5], [15.4, 0.6]]) for (const q of [-1, 1]) block(Q, 9.2, h, 0.62, '#434d58', q * 7.4, y, z0 - s * 0.06, F, 0.06);
    for (const q of [-1, 1]) { block(Q, 0.9, 11.6, 1.2, '#59646f', q * 3.05, 5.8, z0 - s * 0.15, F, 0.09); block(Q, 2.55, 10.4, 0.5, '#2f3842', q * 1.31, 5.2, z0 + s * 0.02, F, 0.05); for (let k = 0; k < 4; k++) for (const u of [0.72, 1.9]) block(Q, 0.94, 1.9, 0.2, '#3f4a55', q * u, 1.5 + k * 2.42, z0 - s * 0.3, F, 0.06); }
    for (let i = 0; i < 9; i++) { const a = -1.2 + i * 0.3; block(Q, 0.95, 1.1, 1.2, '#59646f', Math.sin(a) * 3.1, 11.3 + Math.cos(a) * 1.9, z0 - s * 0.15, F, 0.08, 0, 0); }
    // lambang: cincin, mata, dan sinar
    const ey = 7.1, zz = z0 - s * 0.5; for (const [r, w] of [[1.75, 0.13], [1.42, 0.07], [0.62, 0.1]]) Q.add(new THREE.TorusGeometry(r, w, 6, 44), '#8b98a4', 0, ey, zz, F); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, l = i % 2 ? 0.55 : 0.95, g = new THREE.ConeGeometry(0.11, l, 4).translate(0, 1.85 + l / 2, 0).rotateZ(a); Q.add(g, '#8b98a4', 0, ey, zz, F); } for (const a of [0, 1, 2, 3]) Q.add(new THREE.OctahedronGeometry(0.34).scale(0.55, 1.5, 0.4).translate(0, 1.02, 0).rotateZ((a * Math.PI) / 2), '#9aa7b3', 0, ey, zz, F); Q.add(new THREE.OctahedronGeometry(0.36), '#b8d6ee', 0, ey, zz, F);
    // menara pengapit
    for (const q of [-1, 1]) { for (let k = 0; k < 8; k++) block(Q, 2.7 - k * 0.09, 2.5, 2.7 - k * 0.09, k % 2 ? '#48525d' : '#3f4954', q * 12.6, 1.2 + k * 2.48, z0 - s * 0.2, 0.05 * (k % 3), 0.12); Q.add(new THREE.ConeGeometry(1.7, 4.4, 4).rotateY(Math.PI / 4), '#333c46', q * 12.6, 22.8, z0 - s * 0.2); }
    for (let i = -5; i <= 5; i++) Q.add(new THREE.ConeGeometry(0.34, 2.6 - Math.abs(i) * 0.12, 4).rotateY(Math.PI / 4), '#333c46', i * 1.95, 19.2, z0 + s * 0.4);
  }
  for (const p of FIRES) { block(S, 0.86, 0.3, 0.86, PALE[1], p.x, p.y + 0.15, p.z, p.f); const g = new THREE.CylinderGeometry(0.3, 0.42, 0.75, 4).rotateY(Math.PI / 4).toNonIndexed(); g.computeVertexNormals(); S.add(g, PALE[0], p.x, p.y + 0.62, p.z, p.f); block(S, 0.78, 0.14, 0.78, PALE[2], p.x, p.y + 1.05, p.z, p.f); bowl(p.x, p.y + 1.1, p.z, 0.95); }

  // ---------- luar arena: tribun, patung menyala, pilar, batu tajam ----------
  const crowd = []; for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) { const r = 31 + k * 2, y = 0.6 + k * 1.25, n = 15; for (let i = 0; i < n; i++) { const t = s * Math.PI * 0.5 + (-0.5 + (i + 0.5) / n) * 1.9, [x, z] = at(t, r + 1); block(D, (r * 1.9) / n + 0.25, k ? 1.4 : 3.2, 2.1, k % 2 ? '#3b4550' : '#46515c', x, y - (k ? 0.7 : 1.6), z, t, 0.08); if (k === 0) { const [a, b] = at(t, r - 0.1); block(D, 0.4, 1, 0.4, '#5a6570', a, y + 0.5, b, t); block(D, (r * 1.9) / n + 0.1, 0.18, 0.5, '#66727d', a, y + 1.05, b, t); } } for (let i = 0; i < 30; i++) if (rnd() < 0.82) { const [x, z] = at(s * Math.PI * 0.5 + (-0.5 + (i + 0.5 + rr(-0.3, 0.3)) / 30) * 1.84, r + rr(0.8, 1.5)); crowd.push([x, y, z, rr(0.9, 1.15), rnd()]); } }
    for (let i = 0; i < 12; i++) { const t = s * Math.PI * 0.5 + (-0.5 + (i + 0.5) / 12) * 1.9, [x, z] = at(t, 33); block(R, 5.2, 18, 7, '#5c6670', x, -9.6, z, t, 0.3); } // penyangga tribun
    for (let i = 0; i < 6; i++) { const [x, z] = at(s * Math.PI * 0.5 + (-0.5 + i / 5) * 1.96, 40.5); D.add(new THREE.CylinderGeometry(1.35, 1.6, 34, 12), '#39434e', x, 8, z, 0, [3, 6]); block(D, 4, 1.2, 4, '#4a545f', x, 6.4, z, Math.atan2(x, z), 0.15); block(D, 4.4, 1.6, 4.4, '#4a545f', x, 24.5, z, Math.atan2(x, z), 0.2); }
  }
  const statue = []; for (const [t, d] of [[0.66, 30], [-0.66, 30], [Math.PI - 0.66, 30], [Math.PI + 0.66, 30]]) {
    const [x, z] = at(t, d), ry = Math.atan2(-x, -z), Q = new Batch(), q = (g, px, py, pz) => Q.add(g, '#fff', px, py, pz); lathe(D, [[3.6, -19], [3.2, -1.6], [3.5, -1.4], [3.5, -0.9], [3, -0.7], [3, 0], [2.4, 0.1], [2.4, 0.7], [0, 0.7]], 28, '#4b5661', x, 0, z, [6, 4]);
    q(new THREE.LatheGeometry([[1.3, 0], [1.18, 0.4], [0.86, 1.8], [0.72, 2.9], [0.9, 3.6], [0.98, 4.1], [0.6, 4.5], [0.26, 4.66]].map((p) => new V2(...p)), 14).scale(1, 1, 0.75), 0, 0, 0); q(new THREE.SphereGeometry(0.4, 12, 10).scale(0.9, 1.2, 1), 0, 5, 0.06); q(new THREE.ConeGeometry(0.56, 1.1, 10, 1, true), 0, 5.25, -0.06);
    for (const s of [-1, 1]) { q(new THREE.SphereGeometry(0.4, 10, 8).scale(1.15, 0.9, 1), s * 0.98, 4.05, 0); q(new THREE.CylinderGeometry(0.2, 0.26, 1.5, 8).rotateZ(s * 0.32).rotateX(-0.55), s * 0.86, 3.3, 0.42); } q(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 6), 0, 3, 0.95); q(new THREE.BoxGeometry(1, 0.13, 0.16), 0, 2.62, 0.95); q(new THREE.BoxGeometry(0.26, 2.6, 0.08), 0, 1.3, 0.95);
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0.7, z); for (const g of Q.g) { g.applyMatrix4(m); statue.push(g); }
  }
  const spike = (t, d, h, r, y) => { const [x, z] = at(t, d); R.add(shard(r, h, 0, 0, 0, rr(-0.22, 0.22), rr(-0.22, 0.22)), pick(['#4d5560', '#3f4650', '#59626d']), x, y, z); };
  for (let i = 0; i < 90; i++) spike(rnd() * TAU, rr(25.5, 30), rr(4, 11), rr(0.7, 1.8), LAVA - 0.5); for (let i = 0; i < 110; i++) spike(rnd() * TAU, rr(44, 84), rr(12, 34), rr(2, 5.5), LAVA - 1); for (let i = 0; i < 26; i++) { const [x, z] = at(rnd() * TAU, rr(40, 80)); R.add(shard(rr(2, 5), rr(12, 30), 0, 0, 0, Math.PI + rr(-0.1, 0.1), rr(-0.1, 0.1)), '#39414b', x, rr(34, 44), z); } // batu gantung
  { const g = new THREE.CylinderGeometry(92, 86, 74, 170, 32, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), q = 1 + Math.sin(a * 13 + Math.sin(y * 0.11) * 1.6) * 0.045 + Math.abs(Math.sin(a * 29 + Math.sin(y * 0.21 + a * 5))) * 0.045 + Math.sin(y * 0.42 + Math.sin(a * 11) * 2) * 0.02 + Math.abs(Math.sin(a * 61 + y * 0.09)) * 0.014; p.setXYZ(i, -x * q, y, z * q); } g.computeVertexNormals(); W.add(g, '#4a535e', 0, 18, 0); }

  // ---------- rumput dan tanaman ----------
  const blade = (s) => { const g = new THREE.PlaneGeometry(s * 1.25, s).translate(0, s * 0.47, 0), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; };
  const tuft = (x, z, s, y = 0) => { const r0 = rnd() * 3; for (let k = 0; k < 3; k++) GR.add(blade(s), pick(['#e8f5e0', '#cfe6cf', '#f2f2cc', '#b8d6bf']), x, y, z, r0 + k * 1.047); };
  for (let i = 0; i < 330; i++) { const [x, z] = at(rnd() * TAU, Math.sqrt(rnd()) * 4.35); tuft(x, z, rr(0.22, 0.5)); }
  for (let i = 0; i < 60; i++) { const [cx, cz] = at(rnd() * TAU, rr(10.2, 21.6)); if (Math.hypot(cx, Math.abs(cz) - STAGE.d) < STAGE.r + 2.4) continue; for (let k = 0; k < 7; k++) tuft(cx + rr(-0.9, 0.9), cz + rr(-0.9, 0.9), rr(0.18, 0.48)); }
  for (const T of TOWERS) for (let i = 0; i < 46; i++) { const [x, z] = at(rnd() * TAU, rr(2.8, 3.7)); tuft(T.x + x, T.z + z, rr(0.25, 0.6)); } for (let i = 0; i < 130; i++) { const [x, z] = at(rnd() * TAU, rr(21.3, 21.9)); if (Math.abs(z) < 19.5) tuft(x, z, rr(0.25, 0.65)); }

  const darkM = weather(new THREE.MeshStandardMaterial({ map: rs.map, normalMap: rs.normalMap, vertexColors: true, roughness: 0.78 }), { cut: false }), leafM = weather(new THREE.MeshStandardMaterial({ map: tuftTex(), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95 }), { sway: 0.12 }), leaf0 = leafM.onBeforeCompile; leafM.onBeforeCompile = (s, r) => { leaf0(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; { const k = leafM.customProgramCacheKey(); leafM.customProgramCacheKey = () => k + 'up'; }
  // yang jauh digambar belakangan, jadi piksel yang tertutup lantai dan menara tidak ikut dihitung
  add(S.mesh(stoneM)); add(D.mesh(darkM, false), { renderOrder: 1.2 }); for (const w of walls) w[1] = add(w[1].mesh(darkM, false), { renderOrder: 1.2 }); add(R.mesh(rockMat('#ffffff'), false), { renderOrder: 1.4 }); add(W.mesh(rockMat('#77818c', 0.55, false), false), { renderOrder: 1.6 }); add(M.mesh(weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide })))); add(GR.mesh(leafM, false));
  const SB = new Batch(); SB.g = statue; add(SB.mesh(SM('varying vec3 vN; void main(){ float k=n(vP.xz*1.3+vP.y*.8-t*.12); vec3 v=normalize(cameraPosition-vP); float f=pow(1.-abs(dot(normalize(vN),v)),1.6); gl_FragColor=vec4(vec3(.1,.34,.62)*(.35+.5*k)+vec3(.45,.95,1.35)*f*(.9+.3*sin(t*.9+vP.x)),1.); }', { transparent: false, depthWrite: true, vertexShader: 'varying vec2 vU; varying vec3 vP,vN; void main(){ vU=uv; vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }' }), false));

  // ---------- penonton: siluet yang bergoyang, lebih heboh saat ronde dimenangkan ----------
  const cheer = { value: 0 }, cg = new THREE.LatheGeometry([[0.36, 0], [0.3, 0.5], [0.27, 0.95], [0.34, 1.22], [0.3, 1.36], [0.12, 1.46], [0.11, 1.52], [0.17, 1.62], [0.17, 1.76], [0.09, 1.88], [0, 1.9]].map((p) => new V2(...p)), 9).scale(1.12, 1, 0.8), cm = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), cr = add(new THREE.InstancedMesh(cg, cm, crowd.length));
  { const o = new THREE.Object3D(); crowd.forEach(([x, y, z, s, k], i) => { o.rotation.set(0, Math.atan2(-x, -z), 0); o.position.set(x, y, z); o.scale.set(s, s, s); o.updateMatrix(); cr.setMatrixAt(i, o.matrix); cr.setColorAt(i, new THREE.Color().setRGB(0.012 + k * 0.01, 0.024 + k * 0.014, 0.042 + k * 0.022)); }); }
  cm.onBeforeCompile = (s) => { s.uniforms.uT = G.uT; s.uniforms.ch = cheer; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,ch;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w=instanceMatrix[3]; float q=fract(sin(dot(w.xz,vec2(12.98,78.23)))*437.5); mvPosition.y+=abs(sin(uT*(2.+q*2.+ch*5.)+q*40.))*(.05+.4*ch); mvPosition.x+=sin(uT*1.1+q*30.)*.05; gl_Position=projectionMatrix*mvPosition; }'); };

  // ---------- lahar ----------
  const flow = flowTex(); const lava = add(new THREE.Mesh(new THREE.PlaneGeometry(230, 230).rotateX(-Math.PI / 2), SM(`uniform sampler2D tFl; float cr(vec2 p){ float a=abs(n(p)*2.-1.),b=abs(n(p*2.3+7.)*2.-1.); return min(a*1.15,b*1.6); }
    void main(){ vec2 p=vP.xz*.085,f=(texture2D(tFl,vP.xz*.008+t*.002).rg-.5)*1.7; float a=fract(t*.045),b=fract(t*.045+.5),k=abs(a*2.-1.); float c=mix(cr(p+f*a),cr(p+f*b+3.),k),d=n(vP.xz*.035+t*.03);
      float h=(1.-smoothstep(.02,.34+.16*d,c)); vec3 col=vec3(.035,.012,.01)+vec3(1.5,.16,.015)*h+vec3(1.7,.85,.12)*smoothstep(.55,1.,h)*(.5+d); col+=vec3(.5,.05,.01)*smoothstep(.45,.85,d); float r=length(vP.xz-cameraPosition.xz); gl_FragColor=vec4(mix(col,vec3(.2,.03,.02),smoothstep(40.,110.,r)),1.); }`, { transparent: false, depthWrite: true }, { tFl: { value: flow } })), { renderOrder: 1.8 }); lava.position.y = LAVA;
  const fall = SM('void main(){ float e=smoothstep(0.,.22,vU.x)*(1.-smoothstep(.78,1.,vU.x)),y=vU.y*9.; float a=n(vec2(vU.x*7.,y*.8+t*1.5)),b=n(vec2(vU.x*16.,y*2.2+t*2.6)),s=smoothstep(.25,.8,a*.6+b*.4); vec3 c=vec3(1.6,.2,.02)*(.35+s)+vec3(1.6,.95,.2)*smoothstep(.6,.95,a*.55+b*.45); gl_FragColor=vec4(c,smoothstep(.12,.5,e+(a-.5)*.5)); }');
  for (const [t, d, w, h] of [[0.52, 60, 5, 46], [-0.95, 66, 7, 50], [2.5, 62, 6, 46], [-2.3, 58, 4.5, 44], [1.5, 72, 8, 52], [-1.62, 74, 5, 50], [3.0, 70, 5, 50], [-0.1, 72, 5, 50]]) { const [x, z] = at(t, d), m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), fall)); m.position.set(x, LAVA + h / 2, z); m.rotation.y = Math.atan2(-x, -z); m.renderOrder = 3; }
  const sky = add(new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), SM('void main(){ vec3 v=normalize(vP-cameraPosition); float y=v.y; vec3 c=mix(vec3(.012,.026,.042),vec3(.05,.115,.17),smoothstep(.15,.95,y)); c+=vec3(.12,.02,.01)*(1.-smoothstep(-.35,.1,y)); c+=vec3(.12,.2,.27)*pow(max(0.,dot(v,normalize(vec3(-.45,.82,.36)))),14.); gl_FragColor=vec4(c,1.); }', { side: THREE.BackSide, transparent: false })), { renderOrder: 2 });
  const glow = SM('void main(){ float y=clamp(vU.y,0.,1.),a=n(vec2(vU.x*70.,y*2.-t*.35)),b=n(vec2(vU.x*22.,t*.12)); gl_FragColor=vec4(vec3(1.25,.17,.03)*pow(1.-y,2.2)*(.35+.5*a+.5*b),1.); }', { side: THREE.BackSide, blending: THREE.AdditiveBlending });
  add(new THREE.Mesh(new THREE.CylinderGeometry(29.6, 28.4, 13, 80, 1, true), glow), { renderOrder: 3 }).position.y = -1.6;
  // kabut tipis di lantai dan asap lahar di balik pagar
  const mist = SM('uniform float k; uniform vec3 c0; void main(){ vec2 p=vP.xz*.11; float v=n(p+vec2(t*.05,-t*.03))*.55+n(p*2.3-t*.06)*.3+n(p*5.1+t*.08)*.15,r=length(vP.xz); gl_FragColor=vec4(c0,smoothstep(.45,.85,v)*k*smoothstep(2.,7.,length(vP-cameraPosition))*(k>.3?smoothstep(20.,26.,r)*(1.-smoothstep(50.,90.,r)):(1.-smoothstep(18.,22.5,r)))); }', {}, { k: { value: 0.24 }, c0: { value: new THREE.Color('#8fb4d4') } });
  for (const y of [0.35]) add(new THREE.Mesh(new THREE.PlaneGeometry(46, 46).rotateX(-Math.PI / 2), mist), { renderOrder: 5 }).position.y = y;
  const smoke = mist.clone(); smoke.uniforms.t = G.uT; smoke.uniforms.k.value = 0.5; smoke.uniforms.c0.value = new THREE.Color('#6a1a0c'); for (const y of [-6, -11]) add(new THREE.Mesh(new THREE.PlaneGeometry(190, 190).rotateX(-Math.PI / 2), smoke), { renderOrder: 3 }).position.y = y;
  // tirai cahaya yang menahan tim sebelum ronde mulai
  const wall = SM('uniform float o; void main(){ float y=clamp(vU.y,0.,1.),a=n(vec2(vU.x*46.,y*3.-t*.9)),b=n(vec2(vU.x*120.,y*7.-t*2.)); float s=pow(1.-y,2.)*(.2+.5*a+.3*a*b)+(1.-smoothstep(.0,.035,y))*.55; gl_FragColor=vec4(vec3(.35,.75,1.25)*s,s*.55)*o; }', { side: THREE.DoubleSide, blending: THREE.AdditiveBlending }, { o: { value: 0 } });
  const veils = ENDS.map((s) => { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(STAGE.r - 0.02, STAGE.r - 0.02, 2.6, 60, 1, true, (s > 0 ? Math.PI : 0) - 1.75, 3.5), wall), { renderOrder: 6 }); m.position.set(0, STAGE.h + 1.3, s * STAGE.d); return m; });
  // bara naik dari lahar, dan debu bulan di sekitar pemain
  const N = 420, eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).map(() => Math.random()), 3));
  const ember = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: G.uT, o: { value: new V3() } }, vertexShader: 'uniform float t; uniform vec3 o; varying float a,e; void main(){ e=step(.55,fract(position.x*7.3+position.z*3.1)); vec3 s=vec3(44.,15.,44.),p=position*s+vec3(t*.5+sin(t*.7+position.z*40.)*.8,t*(e>.5?1.1:-.1)+sin(t*.8+position.x*30.)*.4,t*.35); p=mod(p-o+s*.5,s)+o-s*.5; p.y=mod(p.y,15.)-1.; a=smoothstep(-1.,1.,p.y)*(1.-smoothstep(8.,14.,p.y)); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=(e>.5?44.:30.+position.y*24.)/-m.z*smoothstep(1.,4.,-m.z); }', fragmentShader: 'varying float a,e; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(.45,.7,1.),vec3(2.6,.7,.14),e),(1.-smoothstep(.1,1.,d))*a*mix(.25,.8,e)); }' }), motes = add(new THREE.Points(eg, ember), { frustumCulled: false, renderOrder: 8 });

  const SUN = new V3(-0.5, 0.78, 0.38).normalize(), FOG = new THREE.Color('#0b1622'), L = [...tall.filter((_, i) => [0, 3, 4, 7].includes(i)).map(([x, z]) => [x * 0.95, 4, z * 0.95]), ...FIRES.map((p) => [p.x, p.y + 2.1, p.z])];
  return {
    root, flames, cheer,
    /** Nyalakan arena ini. Dipanggil sesudah arena es, yang mengembalikan lampu ke keadaan awal. */
    show(on) {
      root.visible = on; if (!on) return; stoneRoot.visible = false; scene.fog.color.copy(FOG); scene.background.copy(FOG); scene.fog.density = 0.0085;
      hemi.color.set('#a9cbec'); hemi.groundColor.set('#4a2620'); hemi.intensity = 0.85; sun.color.set('#c3dcff'); sun.intensity = 2.7; sun.shadow.radius = 2.4; rim.color.set('#ff5a2c'); rim.intensity = 0.4; wall.uniforms.o.value = 0;
      pts.forEach((p, i) => { p.color.set('#6fb8ff'); p.position.set(...L[i]); p.distance = i < 4 ? 13 : 9; });
    },
    /** Kamera dari atas bisa berada di balik gerbang tim sendiri: gerbang itu disembunyikan. */
    see(cam) { for (const [s, m] of walls) m.visible = cam.position.z * s < PIT.back + 0.2; },
    update(t, dt, focus, shut) {
      blue.uniforms.t.value = t; ember.uniforms.o.value.set(focus.x, 0, focus.z); wall.uniforms.o.value += ((shut ? 1 : 0) - wall.uniforms.o.value) * Math.min(1, dt * (shut ? 6 : 3)); for (const v of veils) v.visible = wall.uniforms.o.value > 0.01; cheer.value = Math.max(0, cheer.value - dt * 0.28);
      pts.forEach((p, i) => { p.intensity = (i < 4 ? 26 : 13) * (0.86 + 0.14 * Math.sin(t * 8 + i * 2.1) * Math.sin(t * 5.1 + i)); }); G.uSun.value.copy(SUN); rim.position.set(focus.x + 12, -5, focus.z - 9);
      sun.position.set(focus.x + SUN.x * 40, SUN.y * 40, focus.z + SUN.z * 40); sun.target.position.set(focus.x, 0, focus.z); return null;
    },
  };
}
