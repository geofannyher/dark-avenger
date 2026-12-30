import * as THREE from 'three';
import { ORBS } from './game.js';
import { home } from './raid.js';
import { shard } from './shapes.js';
import { reseed } from './textures.js';
import { Cracks } from './crack.js';
import { GLOW } from './bow.js';
import { NOISE } from './shade.js';

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
const rand = (a, b) => a + (b - a) * Math.random();
const UP = new THREE.Vector3(0, 1, 0), GOLD = '#ffa51c', DASHC = '#46ffd8';

class Pool {
  constructor(n, make) { this.a = Array.from({ length: n }, make); this.i = 0; }
  next() { const o = this.a[(this.i = (this.i + 1) % this.a.length)]; return o; }
}

/** Pita cahaya yang ditarik dari posisi pangkal dan ujung bilah yang sebenarnya. */
const MAXS = 72, LIFE = 0.2;
export class Trail {
  constructor(scene) {
    this.s = []; this.on = false; const g = (this.geo = new THREE.BufferGeometry()), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXS * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAXS * 4), 2).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < MAXS - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, uniforms: { c: { value: new THREE.Color(GOLD) } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 c; varying vec2 u; ${NOISE}
        void main(){ float a=pow(1.-u.x,1.5), e=smoothstep(0.,.55,u.y), rim=smoothstep(.8,.97,u.y); float st=.55+.75*n(vec2(u.x*2.5,u.y*16.));
        float k=a*(e*st*.75+rim*1.1); vec3 q=mix(c*vec3(1.,.7,.45),c,e); gl_FragColor=vec4(mix(q,vec3(1.,.95,.78),rim*a*.7+a*a*a*.25)*k*1.5,k); }` }));
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 6; scene.add(this.m); this.scene = scene;
  }
  begin(col) { if (!this.on) { this.s.length = 0; this.on = true; } this.m.material.uniforms.c.value.set(col); }
  end() { this.on = false; }
  push(b, t, age) { this.s.unshift({ b: b.clone(), t: t.clone(), a: age }); if (this.s.length > MAXS) this.s.pop(); }
  update(dt) {
    const s = this.s; for (const q of s) q.a += dt; while (s.length && s[s.length - 1].a > LIFE) s.pop();
    this.m.visible = s.length > 1; if (!this.m.visible) return; const p = this.geo.attributes.position, u = this.geo.attributes.uv;
    s.forEach((q, i) => { p.setXYZ(i * 2, q.b.x, q.b.y, q.b.z); p.setXYZ(i * 2 + 1, q.t.x, q.t.y, q.t.z); const a = Math.max(0, q.a / LIFE); u.setXY(i * 2, a, 0); u.setXY(i * 2 + 1, a, 1); });
    p.needsUpdate = u.needsUpdate = true; this.geo.setDrawRange(0, (s.length - 1) * 6);
  }
  dispose() { this.scene.remove(this.m); this.geo.dispose(); this.m.material.dispose(); }
}

export class Fx {
  constructor(scene) {
    this.scene = scene; this.t = 0; this.shake = 0; this.y0 = 0; // y0 = tinggi lantai untuk efek yang sedang dibuat
    const g = new THREE.Group(); scene.add(g); this.g = g;

    // cincin di lantai: gelombang kutukan, hentakan, area es, titik muncul
    const pl = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.ring = new Pool(18, () => {
      const m = new THREE.Mesh(pl, new THREE.ShaderMaterial({ ...ADD, uniforms: { p: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Color() } },
        vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float p,k; uniform vec3 c; varying vec2 u; ${NOISE}
          void main(){ float r=length(u); if(r>1.)discard; float a=atan(u.y,u.x); float f=1.-smoothstep(.55,1.,p); float e=1.-pow(1.-p,3.); float v;
          if(k<.5){ float w=.08+.12*(1.-e); v=(1.-smoothstep(0.,w,abs(r-e*.92)))*(.7+.6*n(vec2(a*6.,r*5.))); v+=(1.-smoothstep(0.,e,r))*.12; }
          else if(k<1.5){ float q=r/max(e,.01); v=step(q,1.)*(pow(.5+.5*sin(q*24.-p*16.),5.)*.8+.22+smoothstep(.86,1.,q)*1.3)*(1.-smoothstep(.9,1.,r)); v*=.75+.5*n(vec2(a*4.+p*5.,r*8.)); }
          else { v=(1.-smoothstep(0.,.06,abs(r-.93)))+(1.-smoothstep(0.,.04,abs(r-.78)))*.6+.1*(1.-r); v*=.7+.3*sin(a*12.+p*30.); f=smoothstep(0.,.12,p)*(1.-smoothstep(.7,1.,p)); }
          gl_FragColor=vec4(c*v*f*(k>.5&&k<1.5?.85:1.),v*f); }` }));
      m.visible = false; m.position.y = 0.06; m.renderOrder = 5; g.add(m); return { m, life: 0, max: 1 };
    });

    this.cracks = new Cracks(g); reseed(1782893006);

    // partikel
    const N = (this.N = 1400);
    this.p = { i: 0, pos: new Float32Array(N * 3), vel: new Float32Array(N * 3), col: new Float32Array(N * 3), sz: new Float32Array(N), al: new Float32Array(N), life: new Float32Array(N), max: new Float32Array(N).fill(1), s0: new Float32Array(N), gr: new Float32Array(N), fl: new Float32Array(N) };
    const pg = new THREE.BufferGeometry();
    for (const [k, a, n] of [['position', 'pos', 3], ['color', 'col', 3], ['sz', 'sz', 1], ['al', 'al', 1]]) pg.setAttribute(k, new THREE.BufferAttribute(this.p[a], n).setUsage(THREE.DynamicDrawUsage));
    this.pts = new THREE.Points(pg, new THREE.ShaderMaterial({ ...ADD, uniforms: { px: { value: 900 } },
      vertexShader: 'attribute vec3 color; attribute float sz,al; uniform float px; varying vec4 c; void main(){ c=vec4(color,al); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=sz*px/-m.z; }',
      fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=(1.-smoothstep(0.,1.,d)); gl_FragColor=vec4(c.rgb*(a*a*1.7),a*a)*c.a; }' }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 7; g.add(this.pts);

    // bulu melayang
    const fg = new THREE.PlaneGeometry(0.16, 0.62, 2, 8), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) { const v = fp.getY(i) / 0.62 + 0.5; fp.setX(i, fp.getX(i) * Math.sin(Math.PI * Math.pow(Math.min(1, Math.max(0, v)), 0.75)) + v * v * 0.09); fp.setZ(i, Math.sin(v * 2.4) * 0.12); }
    this.fe = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.35, 0.95), side: THREE.DoubleSide, transparent: true, opacity: 0.92 }), 96);
    this.fe.frustumCulled = false; g.add(this.fe); this.fs = Array.from({ length: 96 }, () => ({ life: 0 })); this.fi = 0; this.o = new THREE.Object3D();
    for (let i = 0; i < 96; i++) this.hideInst(this.fe, i);

    // pedang es
    const sg = new THREE.CylinderGeometry(0.13, 0.015, 1.5, 4, 1).scale(1.15, 1, 0.42), im = new THREE.MeshStandardMaterial({ color: '#8fcdf5', emissive: '#2a7fe0', emissiveIntensity: 0.6, roughness: 0.12, metalness: 0.35, flatShading: true, transparent: true, opacity: 0.93 });
    const hg = new THREE.CylinderGeometry(0.05, 0.05, 0.56, 4).rotateZ(Math.PI / 2).scale(1, 0.8, 1), kg = new THREE.CylinderGeometry(0.045, 0.045, 0.36, 6), dark = new THREE.MeshStandardMaterial({ color: '#3d5f8c', emissive: '#1c4a90', emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.3 });
    this.ice = new Pool(40, () => { const q = new THREE.Group(), a = new THREE.Mesh(sg, im), b = new THREE.Mesh(hg, dark), c = new THREE.Mesh(kg, dark); a.position.y = 0.75; b.position.y = 1.52; c.position.y = 1.74; q.add(a, b, c); q.visible = false; q.scale.setScalar(1.25); g.add(q); return { q, life: 0 }; });

    // Boss Raid: tanda bahaya di lantai, duri es yang mencuat, es jatuh, dan bola pelindung
    this.warns = new Pool(26, () => {
      const m = new THREE.Mesh(pl, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { p: { value: 0 }, line: { value: 0 }, sz: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float p,line; uniform vec2 sz; varying vec2 u; void main(){ float d,f; if(line>.5){ vec2 q=(1.-abs(u))*sz; d=min(q.x,q.y); f=step((1.-u.y)*.5,p); } else { float r=length(u); if(r>1.)discard; d=(1.-r)*sz.x; f=step(r,p); }
          float e=(1.-smoothstep(.05,.16,d)), a=.2+.26*f+e*.8; a*=smoothstep(0.,.08,p); vec3 c=mix(vec3(.85,.05,.05),vec3(1.,.42,.2),e); gl_FragColor=vec4(c*(1.+e*.8),min(a,.95)); }` }));
      m.visible = false; m.position.y = 0.05; m.renderOrder = 4; g.add(m); return { m, life: 0, max: 1 };
    });
    const iceM = new THREE.MeshStandardMaterial({ color: '#9fe0ff', emissive: '#2a8fe0', emissiveIntensity: 0.6, roughness: 0.12, metalness: 0.2, flatShading: true });
    this.sp = new THREE.InstancedMesh(shard(0.34, 2, 0, 0, 0), iceM, 160); this.sp.frustumCulled = false; this.sp.castShadow = true; g.add(this.sp); this.spS = Array.from({ length: 160 }, () => ({ t: 9 })); this.spI = 0; for (let i = 0; i < 160; i++) this.hideInst(this.sp, i);
    this.fall = new Pool(24, () => { const m = new THREE.Mesh(shard(0.42, 2.6, 0, 2.2, 0, Math.PI), iceM); m.visible = false; g.add(m); return { m, t: 0, on: false }; });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({ ...ADD, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec3 vn,vv,vq; void main(){ vq=position; vec4 m=modelViewMatrix*vec4(position,1.); vn=normalize(normalMatrix*normal); vv=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
      fragmentShader: `uniform float t,k; varying vec3 vn,vv,vq; ${NOISE} void main(){ float f=pow(max(0.,1.-abs(dot(vn,vv))),2.4); float a=atan(vq.z,vq.x)*5.+t*.7, b=asin(clamp(vq.y,-1.,1.))*7.; float l=smoothstep(.93,1.,max(abs(sin(a+b)),abs(sin(a-b)))); float w=n(vq.xy*3.+vq.z*3.+t); gl_FragColor=vec4(vec3(.12,.45,.9)*(f*1.1+l*.4+.05+w*.08)*k,k); }` })); this.dome.visible = false; this.dome.renderOrder = 6; g.add(this.dome); this.domeT = 0;

    // panah, bola sihir, dan meteor: hanya tampilan, kena atau tidaknya dihitung simulasi
    const glow = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }), streak = new THREE.ConeGeometry(0.05, 1.5, 6, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.95), wood = new THREE.CylinderGeometry(0.018, 0.018, 0.9, 6).rotateX(Math.PI / 2), tip = new THREE.ConeGeometry(0.05, 0.2, 6).rotateX(Math.PI / 2).translate(0, 0, 0.52), ball = new THREE.SphereGeometry(0.17, 14, 10), rock = new THREE.IcosahedronGeometry(0.85, 1);
    const M = { wood: new THREE.MeshStandardMaterial({ color: '#8a6a48', roughness: 0.8 }), tip: glow('#ffe9b8', 1.6), heavy: glow('#7dffb4', 1.8), orb: glow('#a9ccff', 2.2), rock: glow('#ff7a26', 1.7) }, tail = (c, a) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: a, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), TL = { arrow: tail('#ffc56a', 0.5), heavy: tail('#4dffa0', 0.75), orb: tail('#5a90ff', 0.7) };
    this.shots = new Pool(72, () => { const q = new THREE.Group(), m = { wood: new THREE.Mesh(wood, M.wood), tip: new THREE.Mesh(tip, M.tip), ball: new THREE.Mesh(ball, M.orb), rock: new THREE.Mesh(rock, M.rock), tail: new THREE.Mesh(streak, TL.arrow) }; m.own = { tip: M.tip.clone(), tail: TL.arrow.clone() }; q.add(...Object.values(m).filter((o) => o.isMesh)); q.visible = false; g.add(q); return { q, m, on: false }; }); this.shotM = { M, TL };
    // panah yang menancap di tanah atau dinding, memudar dengan tenggelam
    this.stk = new THREE.InstancedMesh(wood, M.wood, 48); this.stk.frustumCulled = false; this.stk.castShadow = true; g.add(this.stk); this.stkS = Array.from({ length: 48 }, () => ({ life: 0 })); this.stkI = 0; for (let i = 0; i < 48; i++) this.hideInst(this.stk, i);

    this.orbs = new Map(); this.orbG = new THREE.IcosahedronGeometry(0.27, 2); { const [a, b] = this.orbMesh(new THREE.Color('#ffffff')); a.visible = b.visible = false; g.add(a, b); } // contoh tersembunyi: shader-nya tetap tersimpan, jadi orb baru tidak menyusunnya lagi
    this.petG = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.5), side: THREE.DoubleSide }), 8 * 4); this.petG.frustumCulled = false; g.add(this.petG);
  }
  hideInst(m, i) { this.o.position.set(0, -99, 0); this.o.scale.setScalar(0.0001); this.o.updateMatrix(); m.setMatrixAt(i, this.o.matrix); m.instanceMatrix.needsUpdate = true; }

  spark(x, y, z, vx, vy, vz, col, size, life, gr = 9) {
    const p = this.p, i = (p.i = (p.i + 1) % this.N), c = col.isColor ? col : (this.cc ??= {})[col] ?? (this.cc[col] = new THREE.Color(col));
    p.pos.set([x, y + this.y0, z], i * 3); p.fl[i] = this.y0 + 0.04; p.vel.set([vx, vy, vz], i * 3); p.col.set([c.r, c.g, c.b], i * 3); p.s0[i] = size; p.life[i] = p.max[i] = life; p.gr[i] = gr;
  }
  burst(x, y, z, n, col, sp, size = 0.16, life = 0.5, gr = 9) {
    for (let i = 0; i < n; i++) { const a = rand(0, 6.283), e = rand(-0.3, 1.2), v = sp * rand(0.35, 1); this.spark(x, y, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, col, size * rand(0.6, 1.4), life * rand(0.6, 1.2), gr); }
  }
  addRing(x, z, r, kind, col, life) { const s = this.ring.next(), u = s.m.material.uniforms; s.life = s.max = life; s.m.visible = true; s.m.position.set(x, this.y0 + 0.07 + kind * 0.01, z); s.m.scale.setScalar(r); u.k.value = kind; u.c.value.set(col); u.p.value = 0; }
  crack(x, z, r, col, o) { this.cracks.add(x, this.y0, z, r, col, o); }
  feathers(x, y, z, n, sp = 5) {
    for (let i = 0; i < n; i++) { const q = this.fs[(this.fi = (this.fi + 1) % 96)], a = (i / n) * 6.283 + rand(0, 0.6); Object.assign(q, { x, y: y + this.y0 + rand(-0.2, 0.4), fl: this.y0 + 0.1, z, vx: Math.cos(a) * sp * rand(0.6, 1), vy: rand(0.5, 2.6), vz: Math.sin(a) * sp * rand(0.6, 1), rx: rand(0, 6), ry: rand(0, 6), w: rand(-7, 7), life: 0.75, max: 0.75, s: rand(0.7, 1.3) }); }
  }
  iceDrop(s) { const o = this.ice.next(); o.life = 1.35; o.max = 1.35; o.q.visible = true; o.fl = s.y; o.q.position.set(s.x, 9 + s.y, s.z); o.q.rotation.set(rand(-0.16, 0.16), rand(0, 3), rand(-0.16, 0.16)); this.addRing(s.x, s.z, 1.35, 2, '#4aa8ff', 0.5); }

  putShot(kind, x, y, z, vx, vy, vz, life, by, col) {
    const s = this.shots.next(), { M, TL } = this.shotM, arrow = kind === 'arrow' || kind === 'heavy'; Object.assign(s, { on: true, kind, x, y, z, vx, vy, vz, life, by, to: null }); s.m.wood.visible = s.m.tip.visible = arrow; s.m.ball.visible = kind === 'orb'; s.m.rock.visible = kind === 'meteor'; s.m.tail.visible = kind !== 'meteor';
    s.col = col; s.stick = false; s.m.tail.material = TL[kind] ?? TL.arrow; s.m.tail.scale.setScalar(kind === 'arrow' ? 1 : 1.7);
    if (arrow) { const c = (s.col = col ?? (kind === 'heavy' ? '#7dffb4' : GLOW[0])), o = s.m.own; o.tip.color.set(c).multiplyScalar(kind === 'heavy' ? 2.4 : 1.7); o.tail.color.set(c); o.tail.opacity = kind === 'heavy' ? 0.85 : 0.55; s.m.tip.material = o.tip; s.m.tail.material = o.tail; s.m.tail.scale.set(kind === 'heavy' ? 1.6 : 0.9, kind === 'heavy' ? 1.6 : 0.9, kind === 'heavy' ? 2.2 : 1.7); } s.q.visible = true; s.q.scale.setScalar(kind === 'heavy' ? 1.25 : 1); s.q.position.set(x, y, z); s.q.lookAt(x + vx, y + vy, z + vz);
  }
  shot(s) { this.putShot(s.kind, s.x, s.y, s.z, Math.sin(s.yaw) * s.v, s.vy ?? 0, Math.cos(s.yaw) * s.v, s.life, s.by, GLOW[s.by?.gear?.[4]]); this.shots.a[this.shots.i].to = s.to; }
  /** Kilat saat tali lepas: percikan searah panah, ditambah cincin untuk tembakan berat. */
  loose(s, col) {
    const a = Math.sin(s.yaw), c = Math.cos(s.yaw), big = s.kind === 'heavy';
    for (let i = 0; i < (big ? 16 : 5); i++) { const v = rand(2, big ? 11 : 7), w = rand(-1, 1) * (big ? 2.4 : 1.2); this.spark(s.x, s.y, s.z, a * v + c * w, rand(-1, 1.4), c * v - a * w, i % 3 ? col : '#fff4d8', big ? 0.2 : 0.12, rand(0.16, 0.34), 2); }
    if (big) { this.y0 = s.y - 1.35; this.addRing(s.x - a * 0.7, s.z - c * 0.7, 1.7, 1, '#c9a87a', 0.45); this.burst(s.x - a, 0.12, s.z - c, 10, '#a8906c', 3, 0.26, 0.5, 2); this.y0 = 0; }
  }
  /** Percikan saat serangan masuk, terlempar searah pukulan. Berserker melebar dan berdebu, panah tembus lurus, sihir pecah melingkar. */
  impact(cls, f, e, col, big) {
    const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz) || 1, a = dx / d, c = dz / d, n = cls === 'tank' ? (big ? 22 : 12) : big ? 18 : 9;
    for (let i = 0; i < n; i++) {
      if (cls === 'mage') { const q = (i / n) * 6.283, v = big ? 6.5 : 4.5; this.spark(e.x, 1.25, e.z, c * Math.cos(q) * v - a * 1.5, Math.sin(q) * v, -a * Math.cos(q) * v - c * 1.5, i % 3 ? '#7fb0ff' : '#e6d8ff', big ? 0.22 : 0.17, rand(0.22, 0.38), 0); continue; }
      const t = cls === 'tank', v = rand(4, big ? 13 : 9), w = rand(-1, 1) * (t ? 4.5 : 1.5); this.spark(e.x, rand(1, 1.5), e.z, a * v + c * w, rand(-0.6, t ? 3.4 : 1.6), c * v - a * w, t ? (i % 3 ? '#ffb45a' : '#fff0c0') : i % 3 ? col : '#fff4d8', t ? 0.2 : 0.13, rand(0.18, 0.36), t ? 7 : 2);
    }
    if (cls === 'tank') { this.addRing(e.x, e.z, big ? 3.3 : 2.1, 0, '#ffb45a', big ? 0.4 : 0.28); this.burst(e.x, 0.15, e.z, big ? 12 : 5, '#c9a87a', 3.4, 0.32, 0.55, 2); } else if (big) this.addRing(e.x, e.z, 1.7, 0, cls === 'mage' ? '#7fb0ff' : col, 0.32);
  }
  /** Tiga panah dilepas ke langit sebelum hujannya turun. */
  skyward(f, col) { const a = Math.sin(f.yaw), c = Math.cos(f.yaw); for (let i = -1; i < 2; i++) this.putShot('arrow', f.x + a * 0.5, f.y + 2, f.z + c * 0.5, a * 11 + c * i * 4, 34, c * 11 - a * i * 4, 0.42, null, col); this.y0 = f.y; this.burst(f.x + a * 0.5, 2, f.z + c * 0.5, 14, col, 5, 0.17, 0.4, 2); this.addRing(f.x, f.z, 1.8, 0, col, 0.5); this.y0 = 0; }
  stab(s) { const i = (this.stkI = (this.stkI + 1) % 48); this.stkS[i] = { life: 2.6, x: s.x, y: s.y, z: s.z, q: s.q.quaternion.clone() }; }
  arrowDrop(s) { const col = this.rainC ?? GLOW[0]; for (let i = 0; i < 2; i++) { const x = s.x + rand(-0.6, 0.6) * i, z = s.z + rand(-0.6, 0.6) * i; this.putShot('arrow', x + 1.2, 9.5 + s.y, z - 1.2, -4.6, -36, 4.6, 0.26 + i * 0.002, null, col); this.shots.a[this.shots.i].stick = true; } this.addRing(s.x, s.z, 1.1, 2, col, 0.35); }
  meteor(s) { this.putShot('meteor', s.x + 5, 15 + s.y, s.z - 6, -5 / 0.85, -15 / 0.85, 6 / 0.85, 0.85, null); this.addRing(s.x, s.z, 3.3, 2, '#ff8a3a', 1.05); }
  /** Hantaman Skybreaker: satu retakan besar, retakan cabang di sekelilingnya, bongkahan batu terlempar, dan debu melebar. */
  smash(x, z) {
    this.crack(x, z, 6.4, '#ff5a1e', { long: 5, deep: 0.42, heat: 1, slabs: 40, bits: 24 });
    this.addRing(x, z, 5.8, 0, '#ffb45a', 0.65); this.addRing(x, z, 4.2, 1, '#c98a30', 0.6); this.addRing(x, z, 2.4, 0, '#fff0c0', 0.3);
    this.burst(x, 0.3, z, 70, '#8f7a5e', 11, 0.42, 1.1, 10); this.burst(x, 0.4, z, 34, '#ff8a3a', 9, 0.22, 0.8, 7);
    for (let i = 0; i < 14; i++) { const a = i * 0.449; this.burst(x + Math.sin(a) * 3, 0.15, z + Math.cos(a) * 3, 4, '#c9a87a', 4, 0.4, 0.9, 2); }
  }
  meteorHit(s) { this.addRing(s.x, s.z, 4, 0, '#ff8a3a', 0.6); this.addRing(s.x, s.z, 2.6, 0, '#fff0c0', 0.35); this.burst(s.x, 0.6, s.z, 70, '#ff7a26', 12, 0.34, 0.9, 7); this.burst(s.x, 0.6, s.z, 26, '#ffe2a0', 8, 0.22, 0.6, 4); this.crack(s.x, s.z, 3.8, '#ff6a1a', { long: 3, deep: 0.4, heat: 0.9, slabs: 14, bits: 8 }); }
  /** Majukan tembakan; berhenti saat menyentuh musuh atau bangunan yang terlihat di layar. */
  shotUpdate(dt, fighters, foe, map) {
    for (const s of this.shots.a) {
      if (!s.on) continue;
      if (s.to) { if (s.to.dead || s.to.inv > 0) s.to = null; else { const v = Math.hypot(s.vx, s.vz), a = Math.atan2(s.vx, s.vz), b = home(a, s.x, s.z, v, s.to, s.to, dt); s.vx = Math.sin(b) * v; s.vz = Math.cos(b) * v; s.q.rotateOnWorldAxis(UP, b - a); } }
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.q.position.set(s.x, s.y, s.z);
      if (s.kind === 'orb') this.spark(s.x + rand(-0.1, 0.1), s.y + rand(-0.1, 0.1), s.z + rand(-0.1, 0.1), rand(-0.6, 0.6), rand(-0.6, 0.6), rand(-0.6, 0.6), '#7fb0ff', 0.2, 0.3, 0); else if (s.kind === 'meteor') { s.q.rotation.x += dt * 7; for (let i = 0; i < 4; i++) this.spark(s.x + rand(-0.6, 0.6), s.y + rand(-0.4, 0.8), s.z + rand(-0.6, 0.6), rand(-1, 1), rand(1, 4), rand(-1, 1), i ? '#ff6a1a' : '#ffd27a', 0.5, 0.45, 0); }
      if (s.kind === 'heavy') { const a = this.t * 34, h = Math.hypot(s.vx, s.vz) || 1; for (let k = 0; k < 2; k++) { const b = a + k * Math.PI, r = 0.24; this.spark(s.x + (s.vz / h) * Math.cos(b) * r, s.y + Math.sin(b) * r, s.z - (s.vx / h) * Math.cos(b) * r, 0, 0, 0, s.col, 0.17, 0.34, 0); } } else if (s.kind === 'arrow' && Math.random() < dt * 40) this.spark(s.x, s.y, s.z, rand(-0.4, 0.4), rand(-0.4, 0.4), rand(-0.4, 0.4), s.col, 0.1, 0.3, 0);
      let wall = false; const hit = s.by && (fighters.some((e) => !e.dead && !(e.inv > 0) && foe(s.by, e) && Math.hypot(e.x - s.x, e.z - s.z) < e.r + 0.35 && (e.boss || Math.abs(s.y - e.y - 1.05) < 1.25)) || (wall = map.blocked(s.x, s.y, s.z)));
      if (hit || s.life <= 0) { s.on = s.q.visible = false; if (s.stick || (wall && s.kind !== 'orb')) this.stab(s); if (hit) { const big = s.kind === 'heavy'; this.burst(s.x, s.y, s.z, big ? 24 : 9, s.kind === 'orb' ? '#a9ccff' : s.col ?? '#ffe2a0', big ? 8 : 5, big ? 0.22 : 0.15, big ? 0.45 : 0.3); if (big) this.burst(s.x, s.y, s.z, 8, '#fff4d8', 4, 0.2, 0.22, 0); } }
    }
  }

  /** Tanda bahaya: merah di lantai, terisi penuh tepat saat serangan mendarat. */
  warn(z) {
    const s = this.warns.next(), u = s.m.material.uniforms, L = z.kind === 'line', d = L ? z.len / 2 : 0; s.life = s.max = z.t; s.m.visible = true; u.p.value = 0; u.line.value = L ? 1 : 0; u.sz.value.set(z.r, L ? z.len / 2 : z.r);
    s.m.position.set(z.x + Math.sin(z.yaw) * d, 0.05, z.z + Math.cos(z.yaw) * d); s.m.rotation.y = L ? z.yaw : 0; s.m.scale.set(z.r, 1, L ? z.len / 2 : z.r); s.drop = z.kind === 'drop' ? { x: z.x, z: z.z } : null;
  }
  spike(x, z, h, wait = 0, tilt = 0.25) { const q = this.spS[(this.spI = (this.spI + 1) % 160)]; Object.assign(q, { x, z, h, t: -wait, rx: rand(-tilt, tilt), rz: rand(-tilt, tilt), ry: rand(0, 6), on: true }); }
  erupt(z) {
    if (z.kind === 'line') for (let i = 0; i < 13; i++) { const d = 0.8 + (i / 12) * (z.len - 1.4), w = i * 0.014; for (const s of [-0.62, 0.05, 0.66]) { const o = (s + rand(-0.12, 0.12)) * z.r, x = z.x + Math.sin(z.yaw) * d + Math.cos(z.yaw) * o, y = z.z + Math.cos(z.yaw) * d - Math.sin(z.yaw) * o; this.spike(x, y, rand(0.8, 1.5) * (s === 0.05 ? 1.25 : 0.8), w); } this.burst(z.x + Math.sin(z.yaw) * d, 0.4, z.z + Math.cos(z.yaw) * d, 6, '#bfeaff', 6, 0.2, 0.6); }
    else if (z.kind === 'blast') { this.addRing(z.x, z.z, z.r * 1.15, 0, '#6cd0ff', 0.7); this.addRing(z.x, z.z, z.r, 0, '#d8f6ff', 0.45); this.burst(z.x, 1.6, z.z, 90, '#a8e4ff', 15, 0.3, 0.9, 5); for (let k = 0; k < 2; k++) for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283 + k * 0.14, q = z.r * (k ? 0.92 : 0.55); this.spike(z.x + Math.sin(a) * q, z.z + Math.cos(a) * q, k ? 1.3 : 0.85, k * 0.06, 0.35); } }
    else { this.burst(z.x, 0.5, z.z, 26, '#bfeaff', 8, 0.22, 0.6); this.addRing(z.x, z.z, z.r, 0, '#7fd4ff', 0.45); for (let i = 0; i < 5; i++) { const a = i * 1.257 + rand(0, 1); this.spike(z.x + Math.sin(a) * 0.8, z.z + Math.cos(a) * 0.8, rand(0.35, 0.65), 0, 0.6); } }
  }
  raidUpdate(dt) {
    for (const s of this.warns.a) if (s.life > 0) { s.life -= dt; if (s.life <= 0) s.m.visible = false; else s.m.material.uniforms.p.value = 1 - s.life / s.max; if (s.drop && s.life < 0.32) { const f = this.fall.next(); f.on = true; f.m.visible = true; f.m.position.set(s.drop.x, 10, s.drop.z); f.m.rotation.y = rand(0, 6); s.drop = null; } }
    for (const f of this.fall.a) if (f.on) { f.m.position.y -= 32 * dt; if (f.m.position.y < -0.6) { f.on = false; f.m.visible = false; } }
    this.spS.forEach((q, i) => { if (!q.on) return; q.t += dt; const k = q.t < 0 ? 0 : q.t < 0.1 ? q.t / 0.1 : q.t < 0.85 ? 1 : 1 - (q.t - 0.85) / 0.3; if (q.t > 1.15) { q.on = false; this.hideInst(this.sp, i); return; } this.o.position.set(q.x, 0, q.z); this.o.rotation.set(q.rx, q.ry, q.rz); this.o.scale.set(q.h * (0.4 + 0.6 * k), Math.max(0.001, q.h * k), q.h * (0.4 + 0.6 * k)); this.o.updateMatrix(); this.sp.setMatrixAt(i, this.o.matrix); this.sp.instanceMatrix.needsUpdate = true; });
    if (this.dome.visible) this.dome.material.uniforms.t.value = this.t;
  }
  /** Bola es di sekeliling boss selama mengumpulkan tenaga. */
  setDome(f, on) { const u = this.dome.material.uniforms.k, k = on ? Math.min(1, (f.at - 0.2) * 4) : 0; this.dome.visible = k > 0; u.value = k; if (k > 0) { this.dome.position.set(f.x, 0, f.z); this.dome.scale.setScalar(5.4 + Math.sin(this.t * 9) * 0.07); if (Math.random() < 0.7) { const a = rand(0, 6.283); this.spark(f.x + Math.sin(a) * 6.5, rand(0.2, 3), f.z + Math.cos(a) * 6.5, -Math.sin(a) * 9, 0, -Math.cos(a) * 9, '#8fdcff', 0.22, 0.6, 0); } } }

  addOrb(o) {
    const c = ORBS[o.type].color, k = new THREE.Color(c), q = new THREE.Group();
    const [a, b] = this.orbMesh(k);
    q.add(a, b); q.position.set(o.x, o.y, o.z); this.g.add(q); this.orbs.set(o, { q, a, b, c });
  }
  orbMesh(k) {
    const a = new THREE.Mesh(this.orbG, new THREE.MeshBasicMaterial({ color: k.clone().multiplyScalar(1.8) })); a.position.y = 1.0;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 3.2, 24, 1, true), new THREE.ShaderMaterial({ ...ADD, uniforms: { c: { value: k } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c; varying vec2 u; void main(){ float a=pow(max(0.,1.-u.y),2.2)*.5; gl_FragColor=vec4(c*a,a);}' })); b.position.y = 1.6; b.renderOrder = 5; return [a, b];
  }
  removeOrb(o) { const q = this.orbs.get(o); if (!q) return; this.y0 = o.y; this.g.remove(q.q); q.a.material.dispose(); q.b.material.dispose(); q.b.geometry.dispose(); this.orbs.delete(o); this.burst(o.x, 1, o.z, 34, q.c, 6, 0.2, 0.7, 2); this.addRing(o.x, o.z, 2.2, 0, q.c, 0.5); }
  clear() { this.cracks.clear(); this.stkS.forEach((q, i) => { q.life = 0; this.hideInst(this.stk, i); }); this.dome.visible = false; for (const s of this.shots.a) s.on = s.q.visible = false; for (const s of this.warns.a) { s.life = 0; s.m.visible = false; } for (const f of this.fall.a) { f.on = false; f.m.visible = false; } this.spS.forEach((q, i) => { if (q.on) { q.on = false; this.hideInst(this.sp, i); } }); for (const o of [...this.orbs.keys()]) this.removeOrb(o); }

  update(dt, fighters) {
    this.t += dt; this.shake = Math.max(0, this.shake - dt * 2.6); this.raidUpdate(dt);
    this.cracks.update(dt);
    for (const s of this.ring.a) if (s.life > 0) { s.life -= dt; if (s.life <= 0) s.m.visible = false; else s.m.material.uniforms.p.value = 1 - s.life / s.max; }
    const p = this.p;
    for (let i = 0; i < this.N; i++) {
      if (p.life[i] <= 0) { p.al[i] = 0; p.sz[i] = 0; continue; }
      p.life[i] -= dt; const k = Math.max(0, p.life[i] / p.max[i]), j = i * 3; p.vel[j + 1] -= p.gr[i] * dt; const dr = 1 - 2.2 * dt; p.vel[j] *= dr; p.vel[j + 2] *= dr;
      p.pos[j] += p.vel[j] * dt; p.pos[j + 1] += p.vel[j + 1] * dt; p.pos[j + 2] += p.vel[j + 2] * dt; if (p.pos[j + 1] < p.fl[i] && p.gr[i] > 0) { p.pos[j + 1] = p.fl[i]; p.vel[j + 1] *= -0.35; }
      p.al[i] = Math.min(1, k * 1.8); p.sz[i] = p.s0[i] * (0.4 + 0.6 * k);
    }
    for (const a of ['position', 'color', 'sz', 'al']) this.pts.geometry.attributes[a].needsUpdate = true;
    this.fs.forEach((q, i) => {
      if (q.life <= 0) return; q.life -= dt; if (q.life <= 0) return this.hideInst(this.fe, i);
      const d = 1 - 3 * dt; q.vx *= d; q.vz *= d; q.vy -= 4 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rx += q.w * dt; q.ry += q.w * 0.6 * dt;
      this.o.position.set(q.x, Math.max(q.fl, q.y), q.z); this.o.rotation.set(q.rx, q.ry, 0); this.o.scale.setScalar(q.s * Math.min(1, (q.life / q.max) * 2.4)); this.o.updateMatrix(); this.fe.setMatrixAt(i, this.o.matrix); this.fe.instanceMatrix.needsUpdate = true;
    });
    for (const o of this.ice.a) if (o.life > 0) {
      o.life -= dt; if (o.q.position.y > o.fl) o.q.position.y = Math.max(o.fl - 0.18, o.q.position.y - 31 * dt);
      o.q.scale.setScalar(1.25 * Math.min(1, o.life * 6)); if (o.life <= 0) { o.q.visible = false; this.burst(o.q.position.x, o.fl + 0.6, o.q.position.z, 5, '#8fd0ff', 3, 0.13, 0.4); }
    }
    for (let i = 0; i < 48; i++) { const q = this.stkS[i]; if (!(q.life > 0)) continue; q.life -= dt; if (q.life <= 0) { this.hideInst(this.stk, i); continue; } this.o.position.set(q.x, q.y + 0.24 - Math.max(0, 0.5 - q.life) * 1.6, q.z); this.o.quaternion.copy(q.q); this.o.scale.setScalar(1); this.o.updateMatrix(); this.stk.setMatrixAt(i, this.o.matrix); this.stk.instanceMatrix.needsUpdate = true; }
    for (const { q, a, c } of this.orbs.values()) { a.position.y = 1 + Math.sin(this.t * 2.6 + q.position.x) * 0.13; a.rotation.y += dt * 2; if (Math.random() < dt * 14) this.spark(q.position.x + rand(-0.6, 0.6), q.position.y + 0.1, q.position.z + rand(-0.6, 0.6), 0, rand(0.8, 2), 0, c, 0.13, 1, 0); }
    fighters.forEach((f, i) => { this.y0 = f.y;
      const b = f.buffs, on = !f.dead && (b.armor > 0 || b.warlord > 0);
      for (let k = 0; k < 4; k++) {
        const a = this.t * 3.4 + (k * Math.PI) / 2; this.o.position.set(f.x + Math.cos(a) * 0.95, on ? f.y + 1.05 + Math.sin(this.t * 3 + k) * 0.16 : -99, f.z + Math.sin(a) * 0.95); this.o.rotation.set(0.25, -a + Math.PI / 2, 0); this.o.scale.setScalar(0.85); this.o.updateMatrix(); this.petG.setMatrixAt(i * 4 + k, this.o.matrix);
      }
      if (f.dead) return; const r = dt * 26;
      if (f.act === 'help' && Math.random() < r) this.spark(f.x + Math.sin(f.yaw) + rand(-0.6, 0.6), 0.2, f.z + Math.cos(f.yaw) + rand(-0.6, 0.6), 0, rand(1, 2.2), 0, '#7dff9a', 0.2, 0.7, 0);
      if (f.act === 'charge' && f.at > 0.12 && f.at < 0.6) for (let k = 0; k < 3; k++) this.spark(f.x + rand(-0.6, 0.6), rand(0.1, 0.9), f.z + rand(-0.6, 0.6), 0, rand(0.2, 1), 0, '#d9c29a', 0.36, 0.5, 0);
      if (f.act === 'vault' && f.at < 0.4) for (let k = 0; k < 2; k++) this.spark(f.x + rand(-0.3, 0.3), rand(0.4, 1.7), f.z + rand(-0.3, 0.3), 0, 0, 0, GLOW[f.gear?.[4]] ?? GLOW[0], 0.2, 0.4, 0);
      if ((b.power > 0 || b.warlord > 0) && Math.random() < r) this.spark(f.x + rand(-0.5, 0.5), rand(0.5, 1.6), f.z + rand(-0.4, 0.4), 0, rand(1, 2.4), 0, '#ff5a1a', 0.2, 0.5, 0);
      if ((b.speed > 0 || b.warlord > 0) && Math.random() < r) this.spark(f.x + rand(-0.4, 0.4), rand(0.1, 0.7), f.z + rand(-0.4, 0.4), -f.vx * 0.2, 0.4, -f.vz * 0.2, '#3fa8ff', 0.2, 0.45, 0);
      if (f.slow > 0 && Math.random() < r * 0.6) this.spark(f.x + rand(-0.4, 0.4), rand(0.2, 1.4), f.z + rand(-0.4, 0.4), 0, -0.5, 0, '#a8e0ff', 0.13, 0.6, 0);
      if (f.act === 'dash' && f.at > 0.12 && f.at < 0.5) for (let k = 0; k < 4; k++) this.spark(f.x + rand(-0.5, 0.5), rand(0.3, 1.7), f.z + rand(-0.5, 0.5), 0, rand(-0.4, 0.4), 0, DASHC, 0.24, 0.42, 0);
    });
    this.y0 = 0; this.petG.instanceMatrix.needsUpdate = true;
  }
}
export { DASHC, GOLD };
