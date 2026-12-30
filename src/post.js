import * as THREE from 'three';
import { NOISE, G } from './shade.js';

const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const BLUR = 'uniform sampler2D t; uniform vec2 d; uniform float cut; varying vec2 u; vec3 s(vec2 o){ vec3 c=min(texture2D(t,u+o).rgb,vec3(6.)); float l=max(c.r,max(c.g,c.b)); return c*(cut>0.?smoothstep(cut,cut+.55,l):1.); } void main(){ vec3 c=s(vec2(0.))*.227; c+=(s(d*1.385)+s(-d*1.385))*.316; c+=(s(d*3.231)+s(-d*3.231))*.0703; gl_FragColor=vec4(c,1.); }';
const WORLD = 'uniform sampler2D tD; uniform mat4 iVP; vec3 wp(vec2 q,float z){ vec4 p=iVP*vec4(q*2.-1.,z*2.-1.,1.); return p.xyz/p.w; }';
const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
// Bayangan sudut (ambient occlusion): cari permukaan di sekitar titik yang menutup langit.
const AO = `${WORLD} ${IGN} uniform vec3 eye; uniform vec2 px; uniform float foc; varying vec2 u;
  void main(){ float z=texture2D(tD,u).r; if(z>=1.){ gl_FragColor=vec4(1.); return; } vec3 P=wp(u,z); float D=length(P-eye);
    vec2 a=vec2(px.x,0.),b=vec2(0.,px.y); vec3 r=wp(u+a,texture2D(tD,u+a).r)-P,l=P-wp(u-a,texture2D(tD,u-a).r),t=wp(u+b,texture2D(tD,u+b).r)-P,o=P-wp(u-b,texture2D(tD,u-b).r);
    vec3 N=normalize(cross(dot(r,r)<dot(l,l)?r:l,dot(t,t)<dot(o,o)?t:o)); float an=ign(gl_FragCoord.xy)*6.283,R=min(.12,.75*foc/D),occ=0.;
    for(int i=0;i<SN;i++){ float k=(float(i)+.6)/float(SN); an+=2.4; vec2 q=u+vec2(cos(an)*px.x/px.y,sin(an))*R*k; vec3 v=wp(q,texture2D(tD,q).r)-P; float d=length(v); occ+=max(0.,dot(v,N)/(d+.001)-.09)*(1.-smoothstep(.2,1.5,d)); }
    gl_FragColor=vec4(vec3(clamp(1.-occ*2.6/float(SN),0.,1.)),1.); }`;
// Cahaya volumetrik: berjalan sepanjang sinar kamera dan menanyai peta bayangan matahari di tiap langkah.
const VOL = `${WORLD} ${IGN} ${NOISE} uniform highp sampler2DShadow tS; uniform mat4 sM; uniform vec3 eye,uSun,col; uniform float uT,k; varying vec2 u;
  void main(){ float z=texture2D(tD,u).r; vec3 P=wp(u,z),V=P-eye; float L=min(length(V),58.); V=normalize(V); float s=L/float(SN),t=s*ign(gl_FragCoord.xy),a=0.,m=0.;
    for(int i=0;i<SN;i++){ vec3 p=eye+V*t; vec4 c=sM*vec4(p,1.); c.xyz/=c.w; float lit=1.; if(all(greaterThan(c.xyz,vec3(0.)))&&all(lessThan(c.xyz,vec3(1.)))) lit=texture(tS,c.xyz); float d=exp(-max(p.y,0.)*.13)*(.35+1.1*n(p.xz*.16+vec2(uT*.22,p.y*.25))); a+=lit*d*s; m+=d*s; t+=s; }
    float g=max(dot(V,uSun),0.),ph=.45+1.5*pow(g,3.); gl_FragColor=vec4(col*(a*ph*.022+m*.005)*k,1.); }`;
const FN = 9;
const OUT = `${WORLD} ${IGN} uniform sampler2D t,a,b,tA,tV; uniform float k,kA,kV,kM,warm; uniform mat4 pVP; uniform vec4 uF[${FN}]; uniform vec3 uD[${FN}]; uniform int uN; varying vec2 u;
  void main(){ vec3 c;
    if(kM>0.){ vec3 P=wp(u,texture2D(tD,u).r),D=vec3(0.); for(int i=0;i<uN;i++){ vec3 q=P-uF[i].xyz; if(dot(q.xz,q.xz)<1.7&&q.y>.06&&q.y<2.6){ D=uD[i]; break; } }
      vec4 q=pVP*vec4(P-D,1.); vec2 v=(u-(q.xy/q.w*.5+.5))*kM; float l=length(v); v*=min(1.,.03/max(l,1e-5)); if(l<.0012) c=texture2D(t,u).rgb; else { float j=ign(gl_FragCoord.xy)-.5; c=vec3(0.); for(int i=0;i<6;i++) c+=min(texture2D(t,u-v*((float(i)+.5+j)/6.-.35)).rgb,vec3(12.)); c/=6.; } }
    else c=texture2D(t,u).rgb;
    if(kA>0.){ float o=texture2D(tA,u).r; c*=mix(vec3(1.),mix(vec3(.2,.13,.12),vec3(1.),o),kA); } if(kV>0.) c+=texture2D(tV,u).rgb*kV;
    gl_FragColor=vec4(c+(texture2D(a,u).rgb*.6+texture2D(b,u).rgb*.75)*k,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    c=gl_FragColor.rgb; float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,mix(1.12,1.,warm)); c=mix(c,c*c*(3.-2.*c),.3); c*=mix(mix(vec3(.93,.93,1.07),vec3(.96,.95,1.02),warm),vec3(1.05,1.,.94),smoothstep(.05,.6,l)); vec2 d=u-.5; c*=1.-dot(d,d)*mix(.62,.42,warm); gl_FragColor=vec4(c,1.); }`;

/** Pilihan grafis. ao/vol = jumlah sampel, mirror = lebar pantulan kolam, blur = kuat motion blur. */
export const GFX = {
  low: { name: 'Low', samples: 0, ao: 0, vol: 0, mirror: 0, blur: 0, shadow: 1024, pr: 0.9 },
  medium: { name: 'Medium', samples: 2, ao: 8, vol: 10, mirror: 0, blur: 0.5, shadow: 1536, pr: 1.1 },
  high: { name: 'High', samples: 2, ao: 12, vol: 18, mirror: 480, blur: 0.6, shadow: 2048, pr: 1.25 },
};

/** Adegan + kedalaman -> bayangan sudut, cahaya volumetrik, bloom -> komposit dengan motion blur, tone mapping, dan warna. */
export class Post {
  constructor(rd) {
    this.rd = rd; const o = { type: THREE.HalfFloatType, depthBuffer: false }, rt = (p) => new THREE.WebGLRenderTarget(4, 4, { ...o, ...p }); this.b = [0, 1, 2, 3].map(() => rt()); this.ao = [rt({ type: THREE.UnsignedByteType }), rt({ type: THREE.UnsignedByteType })]; this.vol = [rt(), rt()];
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q);
    this.iVP = { value: new THREE.Matrix4() }; this.vp = new THREE.Matrix4(); this.tD = { value: null }; this.eye = { value: new THREE.Vector3() }; const base = { tD: this.tD, iVP: this.iVP, eye: this.eye };
    const mat = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, defines, depthTest: false, depthWrite: false, toneMapped: false });
    this.blur = mat({ t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } }, BLUR);
    this.aoM = mat({ ...base, px: { value: new THREE.Vector2() }, foc: { value: 1 } }, AO, { SN: 12 }); this.volM = mat({ ...base, tS: { value: null }, sM: { value: null }, uSun: G.uSun, uT: G.uT, col: { value: new THREE.Color('#ffb060') }, k: { value: 1 } }, VOL, { SN: 18 });
    this.out = new THREE.ShaderMaterial({ uniforms: { ...base, t: { value: null }, a: { value: this.b[1].texture }, b: { value: this.b[3].texture }, tA: { value: this.ao[1].texture }, tV: { value: this.vol[1].texture }, k: { value: 0.5 }, kA: { value: 0 }, kV: { value: 0 }, kM: { value: 0 }, warm: { value: 0 }, pVP: { value: new THREE.Matrix4() }, uF: { value: Array.from({ length: FN }, () => new THREE.Vector4()) }, uD: { value: Array.from({ length: FN }, () => new THREE.Vector3()) }, uN: { value: 0 } }, vertexShader: VS, fragmentShader: OUT, depthTest: false, depthWrite: false });
    this.fresh = true; this.set('high');
  }
  set(name) {
    const g = (this.g = GFX[name]), w = this.main?.width ?? 4, h = this.main?.height ?? 4; this.main?.depthTexture.dispose(); this.main?.dispose();
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: g.samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); this.tD.value = this.main.depthTexture; this.out.uniforms.t.value = this.main.texture;
    for (const [m, n] of [[this.aoM, g.ao], [this.volM, g.vol]]) if (n) { m.defines.SN = n; m.needsUpdate = true; }
  }
  setSize(w, h) { this.main.setSize(w, h); const z = (t, k) => t.setSize(Math.max(2, (w / k) | 0), Math.max(2, (h / k) | 0)); this.b.forEach((t, i) => z(t, i < 2 ? 4 : 10)); this.ao.forEach((t) => z(t, 2)); this.vol.forEach((t) => z(t, 4)); this.fresh = true; }
  pass(mat, to) { this.q.material = mat; this.rd.setRenderTarget(to); this.rd.render(this.s, this.cam); }
  step(from, to, x, y, cut = 0) { const u = this.blur.uniforms; u.t.value = from.texture; u.d.value.set(x / to.width, y / to.height); u.cut.value = cut; this.pass(this.blur, to); }
  /** Jejak gerak petarung untuk motion blur: posisi sekarang dan pergeseran sejak frame lalu. */
  track(list) {
    const u = this.out.uniforms, was = (this.was ??= Array.from({ length: FN }, () => new THREE.Vector4())); let n = 0;
    for (let i = 0; i < FN; i++) {
      const f = list[i], p = was[i]; if (!f || f.dead) { p.w = 0; continue; } const x = f.x - p.x, y = f.y - p.y, z = f.z - p.z, go = p.w && x * x + z * z < 4 && x * x + y * y + z * z > 1e-8; p.set(f.x, f.y, f.z, f.boss ? 0 : 1);
      if (go) { u.uF.value[n].copy(p); u.uD.value[n++].set(x, y, z); } // yang diam tidak dikirim: shader hanya memeriksa petarung yang benar-benar bergerak
    }
    u.uN.value = n;
  }
  /** world = {sun, vol, tint} saat di arena; kosong di menu, jadi hanya bloom dan bayangan sudut. */
  render(scene, cam, k, world) {
    const r = this.rd, B = this.b, g = this.g, u = this.out.uniforms; r.setRenderTarget(this.main); r.render(scene, cam); const s = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.iVP.value.copy(this.vp).invert(); this.eye.value.setFromMatrixPosition(cam.matrixWorld); if (this.fresh) { u.pVP.value.copy(this.vp); this.fresh = false; }
    if (g.ao) { const q = this.aoM.uniforms; q.px.value.set(1 / this.ao[0].width, 1 / this.ao[0].height); q.foc.value = cam.projectionMatrix.elements[5] * 0.5; this.pass(this.aoM, this.ao[0]); this.step(this.ao[0], this.ao[1], 0.8, 0.8); }
    const sh = world?.sun.shadow.map, vol = g.vol && sh?.depthTexture; if (vol) { const q = this.volM.uniforms; q.tS.value = sh.depthTexture; q.sM.value = world.sun.shadow.matrix; q.col.value.copy(world.tint); q.k.value = world.vol; this.pass(this.volM, this.vol[0]); this.step(this.vol[0], this.vol[1], 1, 0); this.step(this.vol[1], this.vol[0], 0, 1); u.tV.value = this.vol[0].texture; }
    this.step(this.main, B[0], 1, 0, world ? 1.15 : 0.9); this.step(B[0], B[1], 0, 1); this.step(B[1], B[2], 1, 0); this.step(B[2], B[3], 0, 1);
    u.k.value = k; u.kA.value = g.ao ? (world ? 0.9 : 0.7) : 0; u.kV.value = vol ? 1 : 0; u.kM.value = world && (u.uN.value || !this.vp.equals(u.pVP.value)) ? g.blur * (world.blur ?? 1) : 0; /* tidak ada yang bergerak: tidak ada yang perlu dikaburkan */ u.warm.value = world?.warm ?? 0; this.pass(this.out, null); r.shadowMap.autoUpdate = s; u.pVP.value.copy(this.vp);
  }
}

/** Pantulan bidang datar untuk kolam: adegan digambar sekali lagi dari kamera di bawah air. */
export class Mirror {
  constructor(rd, arena, y = 0.045) { this.rd = rd; this.a = arena; this.y = y; this.c = new THREE.PerspectiveCamera(); this.c.matrixAutoUpdate = false; this.c.userData.low = true; this.f = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.p = new THREE.Vector4(); this.v = new THREE.Vector4(); this.t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); arena.water.uniforms.tR.value = this.t.texture; }
  render(scene, cam, size, hide = [], bodies = []) {
    const u = this.a.water.uniforms; this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.f.setFromProjectionMatrix(this.m); const on = size && this.a.lights.root.visible && this.a.pools.some((p) => this.f.intersectsObject(p)); u.uOn.value = on ? 1 : 0; if (!on) return;
    const w = size, h = Math.round(size / cam.aspect), c = this.c; if (this.t.width !== w || this.t.height !== h) this.t.setSize(w, h);
    // kamera dicerminkan terhadap bidang air, lalu bidang dekatnya dimiringkan supaya yang di bawah air tidak ikut
    c.position.copy(cam.position); c.position.y = 2 * this.y - cam.position.y; const d = new THREE.Vector3(); cam.getWorldDirection(d); d.y *= -1;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); up.y *= -1; c.up.copy(up); c.lookAt(d.add(c.position)); c.updateMatrix(); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix);
    u.uM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.y - 0.02).applyMatrix4(c.matrixWorldInverse), k = this.p.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(k.x) + P[8]) / P[0], (Math.sign(k.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); k.multiplyScalar(2 / k.dot(q)); P[2] = k.x; P[6] = k.y; P[10] = k.z + 1; P[14] = k.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    // gambar hanya kotak layar yang ditempati kolam, ditambah tepi untuk riak
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0; const near = []; for (const p of this.a.pools) { if (!this.f.intersectsObject(p)) continue; near.push(p); const { width: pw, height: ph } = p.geometry.parameters; for (const [sx, sy] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) { const v = this.v.set(sx * pw, sy * ph, 0, 1).applyMatrix4(p.matrixWorld).applyMatrix4(u.uM.value); if (v.w < 0.05) { x0 = y0 = 0; x1 = y1 = 1; break; } x0 = Math.min(x0, v.x / v.w); x1 = Math.max(x1, v.x / v.w); y0 = Math.min(y0, v.y / v.w); y1 = Math.max(y1, v.y / v.w); } }
    const M = 0.06, bx = [x0 - M, y0 - M, x1 + M, y1 + M]; x0 = Math.floor(Math.max(0, x0 - M) * w); y0 = Math.floor(Math.max(0, y0 - M) * h); x1 = Math.ceil(Math.min(1, x1 + M) * w); y1 = Math.ceil(Math.min(1, y1 + M) * h); if (x1 <= x0 || y1 <= y0) return; this.t.scissorTest = true; this.t.scissor.set(x0, y0, x1 - x0, y1 - y0);
    const sx = P[0] * 0.5, sy = P[5] * 0.5, outside = (b) => { const r = 3.2, v = this.v.set(b.position.x, b.position.y + 1.4, b.position.z, 1).applyMatrix4(u.uM.value); if (v.w < r + 0.5) return false; const k = r / (v.w - r), x = v.x / v.w, y = v.y / v.w; return x + k * sx < bx[0] || x - k * sx > bx[2] || y + k * sy < bx[1] || y - k * sy > bx[3]; };
    const far = bodies.filter((b) => !near.some((p) => Math.hypot(b.position.x - p.position.x, b.position.z - p.position.z) < 9) || outside(b)); // karakter jauh, atau yang bayangannya jatuh di luar kotak kolam, tidak mungkin tampak di air
    // kamera dipersempit ke kotak itu: pikselnya sama persis, benda di luarnya tidak ikut diproses
    for (const [r, a, b, n] of [[0, x0, x1, w], [1, y0, y1, h]]) { const k = n / (b - a), o = (n - a - b) / (b - a); for (let i = 0; i < 16; i += 4) P[r + i] = P[r + i] * k + P[3 + i] * o; } c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); this.t.viewport.set(x0, y0, x1 - x0, y1 - y0);
    const off = [...far, ...this.a.noMirror.filter((o) => o.isPoints || o.material === this.a.water), ...hide].filter((o) => o.visible); for (const o of off) o.visible = false; const s = this.rd.shadowMap.autoUpdate, e = G.uEye.value.y; this.rd.shadowMap.autoUpdate = false; G.uEye.value.y = 99; this.rd.setRenderTarget(this.t); this.rd.render(scene, c); this.rd.setRenderTarget(null); this.rd.shadowMap.autoUpdate = s; G.uEye.value.y = e; for (const o of off) o.visible = true;
  }
}
