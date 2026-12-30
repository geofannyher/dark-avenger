import * as THREE from 'three';
import { NOISE, G, weather } from './shade.js';
import { flowTex } from './textures.js';

// Retakan tanah saat hantaman besar: celah bercabang fraktal yang benar-benar tampak dalam, lahar mengalir di dasarnya,
// lempeng batu terangkat di tepinya, tirai cahaya naik dari celah, dan permukaan licin di pusatnya memantulkan sekitar.
const TAU = Math.PI * 2, rand = (a, b) => a + (b - a) * Math.random();
/** Pola retakan dalam kotak -1..1: tiap ruas [x0, z0, x1, z1, lebar0, lebar1, jarak0, jarak1, pangkal]. Cabang makin halus tiap turunan. */
function grow() {
  let s = 4711; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, rr = (a, b) => a + (b - a) * r(), out = [];
  const go = (x, z, an, len, w, d, gen) => {
    const n = Math.max(2, Math.round(len / 0.062)); let side = r() < 0.5 ? 1 : -1, zig = 0;
    for (let i = 0; i < n; i++) {
      // patahan batu: lurus lalu berbelok tajam, bukan melengkung
      const u = i / n; zig = r() < 0.55 ? rr(0.18, 0.62) * (zig > 0 ? -1 : 1) : zig * 0.4; const a = an + zig, step = (len / n) * rr(0.6, 1.4), X = x + Math.cos(a) * step, Z = z + Math.sin(a) * step, w0 = w * (1 - u) ** 0.9 + 0.0008, w1 = w * (1 - (i + 1) / n) ** 0.9 + 0.0008; if (Math.hypot(X, Z) > 0.97) return;
      out.push([x, z, X, Z, w0, w1, d, d + step, gen]); x = X; z = Z; d += step;
      if (gen < 4 && i > 0 && r() < 0.36) { side = -side; go(x, z, an + side * rr(0.5, 1.2), len * (1 - u) * rr(0.35, 0.65), w0 * rr(0.34, 0.56), d, gen + 1); }
    }
  };
  for (let i = 0; i < 7; i++) go(0, 0, (i / 7) * TAU + rr(-0.26, 0.26), rr(0.74, 0.98), rr(0.024, 0.034), 0, 0);
  for (const [R, k] of [[0.2, 6], [0.42, 5], [0.66, 4]]) for (let i = 0; i < k; i++) { const a = (i / k) * TAU + rr(0, 0.8); go(Math.cos(a) * R, Math.sin(a) * R, a + Math.PI / 2 + rr(-0.15, 0.15), R * rr(0.6, 1.1), 0.0075 - R * 0.004, R, 2); } // patahan melingkar antar cabang
  return out;
}
const SEG = grow(), TRUNK = SEG.filter((q) => q[8] < 2 && q[4] > 0.0085);
/** R = jarak ke tepi celah (minus = di dalam), G = jarak dari pusat, B = celah utama. */
function field() {
  const n = 512, d = new Float32Array(n * n).fill(0.1), o = new Uint16Array(n * n * 4), g = new Float32Array(n * n).fill(1), b = new Float32Array(n * n), px = (v) => Math.max(0, Math.min(n - 1, Math.round((v * 0.5 + 0.5) * n)));
  for (const [x0, z0, x1, z1, w0, w1, d0, d1, gen] of SEG) {
    const M = 0.075, dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz;
    for (let j = px(Math.min(z0, z1) - M), J = px(Math.max(z0, z1) + M); j <= J; j++) for (let i = px(Math.min(x0, x1) - M), I = px(Math.max(x0, x1) + M); i <= I; i++) { const x = ((i + 0.5) / n) * 2 - 1, z = ((j + 0.5) / n) * 2 - 1, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / l)), v = Math.hypot(x - x0 - dx * t, z - z0 - dz * t) - w0 - (w1 - w0) * t, k = j * n + i; if (v < d[k]) { d[k] = v; g[k] = d0 + (d1 - d0) * t; b[k] = Math.max(0, 1 - gen * 0.38) * Math.min(1, (w0 + (w1 - w0) * t) / 0.016); } }
  }
  const H = THREE.DataUtils.toHalfFloat; for (let i = 0; i < n * n; i++) { o[i * 4] = H(d[i]); o[i * 4 + 1] = H(g[i]); o[i * 4 + 2] = H(b[i]); o[i * 4 + 3] = H(1); }
  const t = new THREE.DataTexture(o, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const VERT = 'varying vec2 vP; varying vec3 vE,vW; void main(){ vP=position.xz; vE=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const FRAG = `uniform sampler2D t,tF,tR; uniform mat4 uM; uniform float front,fade,heat,D,R,uT,uRef,sharp; uniform vec3 uSun,tone,hot; uniform vec2 rot; varying vec2 vP; varying vec3 vE,vW; ${NOISE}
  float fb(vec2 p){ return n(p)*.55+n(p*2.17+4.3)*.3+n(p*4.6+9.1)*.15; }
  vec4 F; float ds(vec2 p){ F=texture2D(t,p*.5+.5); return F.r+.05*(1.-smoothstep(0.,.12,front-F.g))+(n(p*R*5.)-.5)*.004+(n(p*R*17.)-.5)*.003; }
  float dep(vec2 p){ float s=ds(p); return smoothstep(0.,.013,-s)*mix(.42,1.,F.b); }
  void main(){ float r=length(vP); if(r>1.) discard; float s=ds(vP),edge=(1.-smoothstep(.8,1.,r)); vec2 q=vP*R; vec3 V=normalize(vec3(vP.x,0.,vP.y)-vE); vec3 S=normalize(vec3(uSun.x*rot.x-uSun.z*rot.y,max(uSun.y,.35),uSun.x*rot.y+uSun.z*rot.x));
    float born=smoothstep(0.,.1,front-r); vec3 c=vec3(0.); float a=0.;
    if(s<.0){
      // kedalaman: ikuti arah pandang masuk ke celah sampai menyentuh dinding atau dasar
      vec2 v=V.xz/max(-V.y,.34)*D; float k=0.,z=0.,pk=0.,pz=dep(vP),J=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for(int i=1;i<=STEPS;i++){ k=min(1.,(float(i)-.5+J*.5)/float(STEPS)*1.04); z=dep(vP+v*k); if(z<=k) break; pk=k; pz=z; } float m=clamp((pz-pk)/max((pz-pk)+(k-z),1e-4),0.,1.); vec2 p=vP+v*mix(pk,k,m); z=dep(p); float w=F.b;
      float e=.0035; vec3 N=normalize(vec3((dep(p+vec2(e,0.))-dep(p-vec2(e,0.)))*D/(2.*e),1.,(dep(p+vec2(0.,e))-dep(p-vec2(0.,e)))*D/(2.*e)));
      float sh=1.; vec2 l=S.xz/S.y*D*z; for(int i=1;i<=4;i++){ float u=float(i)/4.5; sh=min(sh,1.+(dep(p+l*u)-z*(1.-u))*4.); } sh=clamp(sh,0.,1.); // bayangan lembut dari bibir celah
      float ao=1.-.82*z; vec3 rock=tone*(.45+.75*fb(vec2(p.x*R*3.+p.y*R*2.,z*7.)))*(.8+.4*n(p*R*24.)); c=rock*(.03+.34*max(dot(N,S),0.)*sh*(1.-z)*(1.-z))*(.3+.7*ao);
      // lahar mengikuti peta aliran: dua lapis bergantian supaya arusnya tidak pernah melompat
      vec2 f=texture2D(tF,p*.9).rg*2.-1.; float A=fract(uT*.3),B=fract(A+.5); float x=mix(fb(p*R*2.3-f*A*1.5),fb(p*R*2.3+3.7-f*B*1.5),abs(1.-2.*A)); float hotk=smoothstep(.32,.72,x),bed=smoothstep(.38,.85,z)*smoothstep(.1,.5,w);
      vec3 lava=mix(hot*vec3(.34,.07,.03),mix(hot*1.5,vec3(1.,.66,.26)*1.7,hotk*hotk),hotk); c=mix(c,lava*(.16+1.9*heat),bed*smoothstep(0.,.12,heat)); c+=hot*heat*(1.1*exp(-(1.-z)*2.6)*(1.-bed)*(.25+w)+.06);
      a=(1.-smoothstep(-.0022,0.,s)); c*=a;
    }
    if(s>-.0022){ float o=1.-a,sp=max(s,0.);
      float near=(1.-smoothstep(0.,.05,sp)),crush=(1.-smoothstep(.08,.62,r))*born,gr=fb(q*1.7);
      float shade=.5*exp(-sp/.005)+.3*exp(-sp/.03)*(.4+F.b); // bayangan sudut di bibir celah
      float lip=clamp((s-ds(vP+S.xz*.004))/.004,-1.,1.)*(1.-smoothstep(.0015,.0055,sp)); // bibir pecah: sisi yang menghadap matahari terang
      float hair=(1.-smoothstep(.0,.028,abs(fb(q*1.15+7.)-.5)))*crush*smoothstep(.35,.6,n(q*.9)); // retak rambut dari derau
      float dust=near*.34*smoothstep(.3,.7,gr)+crush*.3*smoothstep(.42,.75,gr);
      float k=clamp(shade*born+hair*.55,0.,.92)*edge*o; vec3 g=vec3(0.); float ga=k; g+=tone*(1.5+.6*n(q*17.))*dust*(1.-k)*edge*o*.6; ga+=dust*(1.-k)*edge*o*.6;
      g+=tone*max(lip,0.)*.55*edge*o*born; ga+=max(-lip,0.)*.3*edge*o*(1.-ga)*born;
      g+=hot*heat*(.55*exp(-sp/.02)*F.b+.12*crush)*edge*o; // panas menjalar ke tepi
      // pusat hantaman licin seperti kaca: pantulan bidang datar
      float wet=crush*smoothstep(.45,.62,fb(q*.8+2.))*o,fr=.1+.9*pow(1.-max(-V.y,0.),3.); if(wet>.01){ vec2 j=vec2(n(q*5.)-.5,n(q*5.+9.)-.5); vec3 H=normalize(S-V+vec3(j.x,0.,j.y)*.5); float gl=pow(max(H.y,0.),90.); vec3 rf=tone*.35; if(uRef>.5){ vec4 m=uM*vec4(vW,1.); rf=min(texture2D(tR,m.xy/m.w+j*.035).rgb,vec3(3.)); } g=mix(g,rf*(.35+fr),wet*.6)+vec3(1.,.9,.7)*gl*wet*.6; ga=mix(ga,1.,wet*.42); }
      c+=g; a+=ga; }
    a=clamp(a,0.,1.); if(a+c.r<.004) discard; gl_FragColor=vec4(c,a)*fade; }`;

export class Cracks {
  constructor(root) {
    const pl = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), t = field(), tF = flowTex(); this.tone = new THREE.Color('#6b5138'); this.hot = new THREE.Color(); this.reflect = { uM: { value: new THREE.Matrix4() }, tR: { value: null }, uOn: { value: 0 } };
    // tirai cahaya: pita tegak di sepanjang celah utama
    const p = [], uv = [], gr = [], ix = []; TRUNK.forEach(([x0, z0, x1, z1, w0, w1, d0, d1], i) => { p.push(x0, 0, z0, x1, 0, z1, x0, 1, z0, x1, 1, z1); uv.push(d0 + i * 0.013, 0, d1 + i * 0.013, 0, d0 + i * 0.013, 1, d1 + i * 0.013, 1); gr.push(d0, w0 * 30, d1, w1 * 30, d0, w0 * 30, d1, w1 * 30); const k = i * 4; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); });
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setAttribute('gr', new THREE.Float32BufferAttribute(gr, 2)); cg.setIndex(ix);
    this.list = Array.from({ length: 8 }, () => {
      const u = { t: { value: t }, tF: { value: tF }, tR: this.reflect.tR, uM: this.reflect.uM, uRef: { value: 0 }, front: { value: 0 }, fade: { value: 1 }, heat: { value: 0 }, D: { value: 0.1 }, R: { value: 5 }, uT: G.uT, uSun: G.uSun, tone: { value: new THREE.Color() }, hot: { value: new THREE.Color() }, rot: { value: new THREE.Vector2(1, 0) } };
      const m = new THREE.Mesh(pl, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, defines: { STEPS: 14 }, uniforms: u, vertexShader: VERT, fragmentShader: FRAG })); m.renderOrder = 3;
      const l = new THREE.Mesh(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { front: u.front, heat: u.heat, hot: u.hot, uT: G.uT }, vertexShader: 'attribute vec2 gr; varying vec2 u; varying vec2 g; uniform float uT; void main(){ u=uv; g=gr; vec3 p=position; p.x+=sin(uT*2.+p.z*9.)*.018*p.y; p.z+=cos(uT*1.7+p.x*8.)*.018*p.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
        fragmentShader: `uniform float front,heat,uT; uniform vec3 hot; varying vec2 u,g; ${NOISE} void main(){ float y=1.-u.y,a=y*y*y*smoothstep(0.,.05,u.y)*smoothstep(0.,.1,front-g.x)*heat*min(g.y,1.); a*=.1+.9*n(vec2(u.x*34.,u.y*1.4-uT*1.3))*n(vec2(u.x*11.+3.,u.y*2.6-uT*2.1)); gl_FragColor=vec4(hot*a*.85,a); }` })); l.renderOrder = 5;
      m.visible = l.visible = false; root.add(m, l); return { m, l, u, t: 9, long: 0 };
    }); this.i = 0;
    // lempeng dan pecahan batu; ikut menerima dan menjatuhkan bayangan sungguhan
    const g = new THREE.CylinderGeometry(0.92, 1.05, 1.5, 6, 1).toNonIndexed(), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)], h = (v) => { const e = Math.sin(Math.round(x * 20) * 12.9 + Math.round(y * 20) * 78.2 + Math.round(z * 20) * 37.7 + v) * 43758.5; return e - Math.floor(e); }; if (Math.hypot(x, z) > 0.1) q.setXYZ(i, x * (0.72 + 0.5 * h(0)), y + (h(3) - 0.5) * 0.35, z * (0.72 + 0.5 * h(7))); } g.computeVertexNormals();
    this.n = 120; this.rock = new THREE.InstancedMesh(g, weather(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, flatShading: true }), { cut: false }), this.n); this.rock.setColorAt(0, new THREE.Color('#ffffff')); this.rock.castShadow = this.rock.receiveShadow = true; this.rock.frustumCulled = false; this.rock.visible = false; root.add(this.rock); this.st = Array.from({ length: this.n }, () => ({ on: false })); this.k = 0; this.o = new THREE.Object3D(); for (let i = 0; i < this.n; i++) this.gone(i);
    this.lamp = new THREE.PointLight('#ff7a30', 0, 10, 1.7); (root.parent ?? root).add(this.lamp); this.lamp.color.set(0); // di luar grup efek: pantulan menyembunyikan grup itu, dan jumlah lampu yang berubah membuat three menyusun ulang semua shader arena
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.pool.rotation.x = -Math.PI / 2; this.live = null; // bidang untuk pantulan
  }
  gone(i) { this.st[i].on = false; this.o.position.set(0, -99, 0); this.o.scale.setScalar(0.0001); this.o.updateMatrix(); this.rock.setMatrixAt(i, this.o.matrix); this.rock.instanceMatrix.needsUpdate = true; }
  stone(d) { const i = (this.k = (this.k + 1) % this.n); Object.assign(this.st[i], { on: true, t: 0, vx: 0, vz: 0, vy: 0, fly: false, ...d }); this.rock.setColorAt(i, this.hot.copy(this.tone).multiplyScalar(rand(0.75, 1.35))); this.rock.instanceColor.needsUpdate = true; this.rock.visible = true; }
  /** r = jari-jari, deep = dalam celah (m), heat = panas lahar 0..1, slabs / bits = banyaknya lempeng terangkat dan pecahan terlempar. */
  add(x, y, z, r, col, { long = 3, deep = 0.35, heat = 1, slabs = 14, bits = 8 } = {}) {
    const s = this.list[(this.i = (this.i + 1) % this.list.length)], u = s.u, a = rand(0, TAU), c = Math.cos(a), n = Math.sin(a); Object.assign(s, { t: 0, long, x, y, z, r, k: heat, h: 0.9 + r * 0.24 });
    s.m.position.set(x, y + 0.065, z); s.l.position.set(x, y + 0.05, z); s.m.rotation.y = s.l.rotation.y = a; s.m.scale.setScalar(r); s.l.scale.set(r, s.h, r); u.R.value = r; u.D.value = deep / r; u.tone.value.copy(this.tone); u.hot.value.set(col); u.rot.value.set(c, n); this.step(s, 0); s.m.visible = s.l.visible = true;
    const pick = TRUNK.filter((v) => v[6] < 0.75).sort((v, w) => Math.atan2(v[0], v[1]) - Math.atan2(w[0], w[1])); for (let i = 0; i < slabs; i++) { const q = pick[(i * 0.618 * pick.length) % pick.length | 0], w = Math.random() < 0.5 ? 1 : -1, dx = q[2] - q[0], dz = q[3] - q[1], l = Math.hypot(dx, dz), px = (-dz / l) * w, pz = (dx / l) * w, sz = rand(0.12, 0.34) * (1.15 - q[6] * 0.7) * (0.6 + r * 0.09), e = q[4] + (sz * 0.55) / r, X = (q[0] + px * e) * r, Z = (q[1] + pz * e) * r, ox = px * c + pz * n, oz = -px * n + pz * c, tilt = rand(0.2, 0.62); this.stone({ x: x + X * c + Z * n, y, z: z - X * n + Z * c, wait: q[6] * 0.3, long: long - rand(0, 0.4), sx: sz, sy: sz * rand(0.26, 0.42), sz: sz * rand(0.7, 1.05), rx: oz * -tilt, rz: ox * tilt, ry: rand(0, 6), up: sz * rand(0.1, 0.34) }); }
    for (let i = 0; i < bits; i++) { const b = rand(0, TAU), v = rand(1.5, 4.6), k = rand(0.05, 0.15), d = rand(0.2, r * 0.5); this.stone({ fly: true, x: x + Math.sin(b) * d, y: y + 0.15, z: z + Math.cos(b) * d, fl: y + k * 0.5, wait: 0, long: long - rand(0, 0.8), vx: Math.sin(b) * v, vz: Math.cos(b) * v, vy: rand(3, 7.5), sx: k, sy: k * 0.7, sz: k * rand(0.7, 1.2), rx: 0, ry: 0, rz: 0, w: rand(-14, 14), up: 0 }); }
    this.live = s; s.u.uRef.value = 0;
  }
  step(s, dt) { s.t += dt; const u = s.u, k = Math.min(1, s.t / 0.38); u.front.value = 1.12 * (1 - (1 - k) ** 2.4); u.fade.value = Math.min(1, Math.max(0, (s.long - s.t) / (s.long * 0.3))); u.heat.value = s.k * Math.min(1, s.t / 0.05) * (0.86 * Math.exp(-s.t * 0.95) + 0.14) * u.fade.value; }
  update(dt) {
    let top = null; for (const s of this.list) if (s.m.visible) { this.step(s, dt); if (s.t >= s.long) { s.m.visible = s.l.visible = false; if (this.live === s) this.live = null; } else if (!top || s.u.heat.value > top.u.heat.value) top = s; }
    if (top) { this.lamp.position.set(top.x, top.y + 0.7, top.z); this.lamp.color.copy(top.u.hot.value); this.lamp.intensity = 17 * top.u.heat.value; } else this.lamp.color.setScalar(0);
    if (!this.rock.visible) return; let any = false; this.st.forEach((q, i) => {
      if (!q.on) return; any = true; q.t += dt; const t = q.t - q.wait; if (t > q.long) return this.gone(i); const end = Math.min(1, (q.long - t) / 0.5); let y = q.y;
      if (q.fly) { if (q.vy !== 0 || q.y > q.fl) { q.vy -= 17 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt; q.rx += q.w * dt; q.rz += q.w * 0.7 * dt; if (q.y <= q.fl) { q.y = q.fl; if (Math.abs(q.vy) > 1.6) { q.vy *= -0.32; q.vx *= 0.5; q.vz *= 0.5; q.w *= 0.4; } else q.vy = q.vx = q.vz = q.w = 0; } } y = q.y - (1 - end) * 0.2; }
      else { const k = Math.max(0, Math.min(1, t / 0.13)), o = k < 1 ? k * k * (3 - 2 * k) * 1.18 : 1 + 0.18 * Math.exp(-(t - 0.13) * 14); y = q.y - q.sy * 1.3 + (q.up + q.sy * 1.3) * o - (1 - end) * (q.up + q.sy * 1.3); }
      this.o.position.set(q.x, y, q.z); this.o.rotation.set(q.rx, q.fly ? q.ry : 0, q.rz); if (!q.fly) this.o.rotateY(q.ry); this.o.scale.set(q.sx, q.sy, q.sz); this.o.updateMatrix(); this.rock.setMatrixAt(i, this.o.matrix);
    }); this.rock.instanceMatrix.needsUpdate = true; this.rock.visible = any;
  }
  /** Retakan terbaru yang masih menyala, untuk dipantulkan. */
  mirror() { const s = this.live; for (const q of this.list) q.u.uRef.value = 0; if (!s || s.u.fade.value < 0.05) return null; this.pool.position.set(s.x, s.y + 0.065, s.z); this.pool.scale.setScalar(s.r * 0.62); this.pool.updateMatrixWorld(); return s; }
  clear() { for (const s of this.list) { s.m.visible = s.l.visible = false; s.t = 99; } for (let i = 0; i < this.n; i++) if (this.st[i].on) this.gone(i); this.rock.visible = false; this.live = null; this.lamp.color.setScalar(0); }
}
