import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, rr, pick, canvas, tex, flowTex, bannerTex } from './textures.js';
import { flameMat } from './arena.js';
import { NOISE, G, cloth } from './shade.js';
import { bakeRock, hewn, boulder } from './rock.js';
import { buildVista } from './vista.js';

const WALL = -3.4, FLOOR = -0.1, TORCH = 2.2, MOON = new THREE.Vector3(-0.9, 5.1, -7.6), PUDDLE = FLOOR + 0.004;
/** Tempat basah di lantai. Dipakai bahan batu (jadi gelap dan licin) dan air (genangannya), supaya tepinya cocok. */
const WET = 'float wet(vec2 p){ float f=n(p*.62+vec2(3.1,7.4))*.56+n(p*1.45+8.)*.3+n(p*4.1)*.14; return smoothstep(.47,.6,f)*smoothstep(1.35,1.75,length(p)); }';

/** Lumut, jelaga di atas obor, kotoran di kaki dinding, dan lantai basah. Semuanya dari noise di ruang dunia. */
function aged(m, floor) {
  m.onBeforeCompile = (s) => { s.uniforms.tNz = G.tNz;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${NOISE} ${WET}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 wn=inverseTransformDirection(normal,viewMatrix); float cav=1.-texture2D(aoMap,vAoMapUv).r,a=n(vW.xz*1.3+vW.y*1.1),b=n(vec2(vW.x+vW.z,vW.y)*3.7),lo=(1.-smoothstep(-.1,1.5,vW.y)); diffuseColor.rgb*=.72+.34*a+.2*b;
        vec2 q=vec2(abs(vW.x)-${TORCH},vW.y-2.72); float so=exp(-q.x*q.x*7.)*smoothstep(-.25,.35,q.y)*exp(-max(q.y,0.)*.7)*step(vW.z,-2.4); diffuseColor.rgb*=1.-.72*so*(.7+.6*b);
        float st=n(vec2((vW.x+vW.z)*4.3,vW.y*.45))*(1.-abs(wn.y)); diffuseColor.rgb*=1.-.4*smoothstep(.48,.85,st);
        float mo=smoothstep(.46,.72,a*.5+b*.3+cav*.42+lo*.2+max(wn.y,0.)*${floor ? '.02' : '.16'}); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.062,.02)*(.6+.9*b),mo*${floor ? '.55' : '.8'}); roughnessFactor=mix(roughnessFactor,1.,mo);
        ${floor ? 'float w=wet(vW.xz); w=max(w,.25*smoothstep(.35,.75,n(vW.xz*.9+20.))); w*=(1.-smoothstep(-.07,.02,vW.y)); diffuseColor.rgb*=1.-.5*w; roughnessFactor=mix(roughnessFactor,.32,w*.8); normal=normalize(mix(normal,normalize(vNormal),w*.45));' : 'diffuseColor.rgb*=1.-.35*lo*(1.-abs(wn.y));'} }`);
  };
  m.customProgramCacheKey = () => 'aged' + floor; return m;
}
/** Daun ivy bertopeng alfa. */
function leafTex() {
  const a = canvas(128, 128), g = a.createRadialGradient(64, 70, 6, 64, 64, 62); g.addColorStop(0, '#7d9150'); g.addColorStop(1, '#3f5429'); a.fillStyle = g; a.beginPath(); a.moveTo(64, 122);
  for (const [x, y, u, v] of [[30, 116, 14, 92], [30, 84, 4, 58], [34, 60, 34, 34], [48, 34, 64, 4], [80, 34, 94, 34], [94, 60, 124, 58], [98, 84, 114, 92], [98, 116, 64, 122]]) a.quadraticCurveTo(x, y, u, v); a.fill();
  a.strokeStyle = 'rgba(190,205,140,.55)'; a.lineWidth = 2.4; for (const [x, y] of [[64, 14], [22, 60], [106, 60], [26, 92], [102, 92]]) { a.beginPath(); a.moveTo(64, 112); a.lineTo(x, y); a.stroke(); } return tex(a.canvas, true, false);
}

/** Ruang pilih karakter: dinding batu pahat, lengkungan tembus bulan, obor, lantai basah, dan panggung batu bundar. */
export function buildDungeon(rd) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#4a4668'); scene.fog = new THREE.FogExp2('#3a3a58', 0.018);
  const noMirror = [], add = (o) => (scene.add(o), o), lit = (g, m) => { const o = add(new THREE.Mesh(g, m)); o.castShadow = o.receiveShadow = true; return o; };
  const std = (t, k, o) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.orm, aoMap: t.orm, normalScale: new THREE.Vector2(k, k), vertexColors: true, ...o });
  const rock = aged(std(bakeRock(rd, 'hewn', 1024, 1.1), 1.15), false), slab = aged(std(bakeRock(rd, 'worn', 1024, 0.8), 1), true), soilT = bakeRock(rd, 'soil', 1024, 1);
  const W = [], F = [], M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const put = (L, g, x, y, z, tint, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), ONE)); const c = g.attributes.color.array, [r, a, b] = new THREE.Color(tint).toArray(), k = rr(0.78, 1.16); for (let i = 0; i < c.length; i += 3) { c[i] *= r * k; c[i + 1] *= a * k; c[i + 2] *= b * k; } L.push(g); };
  const TINT = ['#fff2e0', '#e9ddd0', '#f6e6cf', '#d8d2cc', '#ffe9cc', '#cfc6bd'], COOL = ['#f2efec', '#dcd8d6', '#fff4e6', '#cdc9c8', '#e8dccd'];

  // pilar, alas, dan tembok rendah di samping
  for (const s of [-1, 1]) {
    put(W, hewn(1.32, 0.42, 1.2, { r: 0.05, rough: 0.03 }), s * 3.3, FLOOR + 0.21, -3.1, pick(TINT)); put(W, hewn(1.12, 0.2, 1.02, { r: 0.07, rough: 0.02 }), s * 3.3, FLOOR + 0.52, -3.1, pick(TINT));
    for (let y = FLOOR + 0.62, i = 0; y < 5; i++) { const h = rr(0.36, 0.5), k = i % 2 ? 0.55 : 0.36; for (const [u, w] of [[-0.45 + (0.9 * k) / 2, 0.9 * k], [0.45 - (0.9 * (1 - k)) / 2, 0.9 * (1 - k)]]) put(W, hewn(w - 0.018, h - 0.018, 0.9, { r: 0.036, rough: 0.026 }), s * 3.3 + u, y + h / 2, -3.15 + rr(-0.012, 0.012), pick(TINT)); y += h; }
    for (let z = WALL + 0.5; z < 4; ) { const l = rr(0.6, 1.1); for (let q = 0; q < 2; q++) put(W, hewn(0.42, 0.36, l - 0.02, { r: 0.04, rough: 0.03, seg: 6 }), s * 5.3 + rr(-0.02, 0.02), FLOOR + 0.18 + q * 0.38, z + l / 2 + (q ? 0.16 : 0), pick(TINT)); put(W, hewn(0.56, 0.13, l - 0.02, { r: 0.03, rough: 0.02, seg: 6 }), s * 5.3, FLOOR + 0.82, z + l / 2, pick(TINT)); z += l; }
  }
  // pagar batu di tepi teras, dengan bukaan di tengah, dan tumpuan untuk dua tungku api
  for (const s of [-1, 1]) {
    for (let x = 0.95; x < 2.8; x += 0.3) put(W, hewn(0.13, 0.42, 0.13, { r: 0.04, rough: 0.012, seg: 6 }), s * x, FLOOR + 0.35, WALL + 0.2, pick(TINT)); put(W, hewn(2.1, 0.16, 0.34, { r: 0.03, rough: 0.016 }), s * 1.85, FLOOR + 0.07, WALL + 0.2, pick(TINT)); put(W, hewn(2.1, 0.12, 0.3, { r: 0.035, rough: 0.018 }), s * 1.85, FLOOR + 0.62, WALL + 0.2, pick(TINT));
    put(W, hewn(0.34, 0.86, 0.36, { r: 0.04, rough: 0.022 }), s * 0.76, FLOOR + 0.43, WALL + 0.2, pick(TINT)); put(W, hewn(0.42, 0.12, 0.44, { r: 0.03, rough: 0.014 }), s * 0.76, FLOOR + 0.9, WALL + 0.2, pick(TINT));
    for (const [w, h, y] of [[0.72, 0.2, 0.1], [0.5, 0.5, 0.45], [0.64, 0.14, 0.77]]) put(W, hewn(w, h, w, { r: 0.035, rough: 0.02 }), s * TORCH, FLOOR + y, -2.55, pick(TINT));
  }
  for (let i = 0; i < 34; i++) { const s = rnd() < 0.5 ? -1 : 1, near = i < 22; put(W, boulder(rr(0.04, near ? 0.12 : 0.2)), s * (near ? rr(2.7, 5) : rr(4.3, 5)), FLOOR + 0.02, near ? rr(-2.5, -1.7) : rr(-2.4, 2.4), pick(TINT), rnd() * 3, rnd() * 6, 0); }
  lit(mergeGeometries(W), rock);

  // ---------- lantai: bidang dibelah acak jadi batu besar kecil, tingginya tidak sama ----------
  const cut = (x0, z0, x1, z1) => { const w = x1 - x0, d = z1 - z0, A = 1.12; if ((w > A || d > A) || (w * d > 0.7 && rnd() < 0.7)) { const k = rr(0.36, 0.64); if (w > d) { cut(x0, z0, x0 + w * k, z1); cut(x0 + w * k, z0, x1, z1); } else { cut(x0, z0, x1, z0 + d * k); cut(x0, z0 + d * k, x1, z1); } return; }
    if (Math.hypot(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(z0), Math.abs(z1))) < 1.3) return; const g = rr(0.018, 0.034), far = Math.abs(x0 + x1) > 9; put(F, hewn(w - g, 0.16, d - g, { r: rr(0.016, 0.03), rough: 0.013, chip: 1.5, seg: far ? 5 : 8, uv: 0.5 }), (x0 + x1) / 2, FLOOR - 0.08 + rr(-0.017, 0.013), (z0 + z1) / 2, pick(COOL), rr(-0.011, 0.011), rr(-0.008, 0.008), rr(-0.011, 0.011)); };
  cut(-7.8, WALL, 7.8, 5.6);
  // panggung bundar tempat karakter berdiri
  const ring = (r0, r1, n, top, h) => { const m = (r0 + r1) / 2, L = (Math.PI * 2 * m) / n; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; put(F, hewn(L - 0.014, h, r1 - r0, { r: 0.014, rough: 0.008, chip: 1.2, seg: 11, uv: 0.5, bend: (v) => { const t = v[0] / m, R = m + v[2]; v[0] = Math.sin(t) * R; v[2] = Math.cos(t) * R - m; } }), Math.sin(a) * m, top - h / 2 + rr(-0.004, 0.003), Math.cos(a) * m, pick(COOL), 0, a); } };
  ring(1.12, 1.56, 17, -0.012, 0.16); ring(0.36, 0.9, 9, 0, 0.16); { const c = hewn(0.68, 0.16, 0.68, { r: 0.014, rough: 0.006, seg: 14, uv: 0.5, bend: (v) => { const x = v[0] / 0.34, z = v[2] / 0.34; v[0] = x * Math.sqrt(1 - (z * z) / 2) * 0.34; v[2] = z * Math.sqrt(1 - (x * x) / 2) * 0.34; } }); put(F, c, 0, -0.08, 0, pick(COOL)); }
  lit(mergeGeometries(F), slab).castShadow = false;
  { const g = new THREE.PlaneGeometry(24, 9.4), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 15, u.getY(i) * 11); const o = add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: soilT.map, normalMap: soilT.normalMap, roughness: 1, color: '#b8aea4' }))); o.rotation.x = -Math.PI / 2; o.position.set(0, FLOOR - 0.045, 1.3); o.receiveShadow = true; }
  // cincin aksara menyala redup, nyalanya berjalan memutar
  const rune = new THREE.ShaderMaterial({ uniforms: { t: G.uT }, vertexShader: 'varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float t; varying vec3 w; ${NOISE} float sg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
      void main(){ float r=length(w.xy),a=atan(w.y,w.x)/6.28318+.5,N=30.; vec2 c=vec2(fract(a*N)*2.-1.,(r-1.01)/.1); float id=floor(a*N),d=9.; c.x*=1.05; d=min(d,sg(c,vec2(0.,-.62),vec2(0.,.62))); vec2 q=vec2(abs(c.x),c.y); if(h(vec2(id,1.))>.35) d=min(d,sg(c,vec2(0.,.62),vec2(.42,.2)*(h(vec2(id,4.))>.5?1.:-1.))); if(h(vec2(id,2.))>.45) d=min(d,sg(q,vec2(0.,-.1),vec2(.42,-.5))); if(h(vec2(id,3.))>.6) d=min(d,sg(c,vec2(-.38,.05),vec2(.38,.05)));
        float ln=min(abs(r-.925),abs(r-1.095)),pu=.35+.65*pow(.5+.5*sin(a*12.566-t*.9),3.),gl=(1.-smoothstep(.05,.13,d))+exp(-d*5.)*.22+(1.-smoothstep(.002,.007,ln))*.5; vec3 st=vec3(.012,.011,.013)*(.6+.8*n(w.xy*30.)); gl_FragColor=vec4(st+vec3(1.7,.78,.2)*gl*pu*1.15,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  { const o = add(new THREE.Mesh(new THREE.RingGeometry(0.88, 1.14, 64), rune)); o.rotation.x = -Math.PI / 2; o.position.y = -0.026; }

  // ---------- genangan: hanya di batu yang lebih rendah, memantulkan ruangan, riaknya mengikuti peta aliran ----------
  const water = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: G.uT, tR: { value: null }, tF: { value: flowTex() }, uM: { value: new THREE.Matrix4() }, uOn: { value: 0 } },
    vertexShader: 'uniform mat4 uM; varying vec3 w; varying vec4 q; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; q=uM*p; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `uniform sampler2D tR,tF; uniform float uT,uOn; varying vec3 w; varying vec4 q; ${NOISE} ${WET} float hg(vec2 p){ return n(p*3.1)*.6+n(p*7.3)*.3; }
      void main(){ float m=wet(w.xz); if(m<.02) discard; vec2 fl=(texture2D(tF,w.xz*.11).rg*2.-1.)*.3; float a=fract(uT*.22),b=fract(a+.5),k=abs(a*2.-1.);
        #define H(P) mix(hg((P)-fl*a),hg((P)-fl*b+3.7),k)
        float e=.05,h0=H(w.xz); vec2 g=vec2(H(w.xz+vec2(e,0.))-h0,H(w.xz+vec2(0.,e))-h0)/e*.02; vec3 N=normalize(vec3(-g.x,1.,-g.y)),V=normalize(cameraPosition-w); float fr=.05+.95*pow(1.-max(dot(N,V),0.),3.2);
        vec3 sky=mix(vec3(.05,.06,.1),vec3(.32,.15,.05),(1.-smoothstep(.2,1.2,abs(abs(w.x)-${TORCH})))); vec3 rf=mix(sky*.5,min(texture2D(tR,q.xy/q.w+N.xz*.16).rgb,vec3(5.)),uOn); gl_FragColor=vec4(rf*fr*m*1.25,m*(.22+.5*fr)); }` });
  const pool = add(new THREE.Mesh(new THREE.PlaneGeometry(13, 8.4), water)); pool.rotation.x = -Math.PI / 2; pool.position.set(0, PUDDLE, 0.8); pool.renderOrder = 1; noMirror.push(pool);

  const vista = buildVista(scene, rd);

  // ---------- sulur bercabang fraktal di sekeliling lengkungan ----------
  { const B = [], V = [], up = new THREE.Vector3(0, 1, 0), dv = new THREE.Vector3(); const grow = (x, y, z, an, l, r, n) => { for (let i = 0; i < 3; i++) { an += rr(-0.42, 0.42); let X = x + Math.cos(an) * l, Y = y + Math.sin(an) * l; const sd = Math.sign(x) || 1; X = sd * Math.min(3.74, Math.max(2.84, Math.abs(X))); const Z = -2.67 + rr(0, 0.05); dv.set(X - x, Y - y, Z - z); const len = dv.length(); B.push(new THREE.CylinderGeometry(r * 0.82, r, len * 1.08, 5, 1, true).translate(0, len / 2, 0).applyQuaternion(Q.setFromUnitVectors(up, dv.normalize())).translate(x, y, z));
      if (n < 5) for (let q = 0; q < 2; q++) { const s = rr(0.07, 0.14), k = rnd(), g = new THREE.PlaneGeometry(s, s).translate(0, -s * 0.35, 0); g.rotateX(rr(-0.7, 0.2)); g.rotateY(rr(-0.7, 0.7)); g.rotateZ(rr(-1, 1)); g.translate(x + (X - x) * k + rr(-0.05, 0.05), y + (Y - y) * k + rr(-0.05, 0.05), z + rr(0.02, 0.09)); const c = new THREE.Color(pick(['#8fae78', '#6d8f5a', '#a3ad72', '#56744a', '#8a7a4a'])).multiplyScalar(rr(0.5, 1)), a = new Float32Array(12); for (let h = 0; h < 4; h++) c.toArray(a, h * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); V.push(g); }
      x = X; y = Y; z = Z; r *= 0.85; if (n > 0 && rnd() < 0.72) grow(x, y, z, an + pick([-1, 1]) * rr(0.45, 0.95), l * 0.78, r * 0.7, n - 1); } if (n > 0) grow(x, y, z, an + rr(-0.2, 0.2), l * 0.88, r, n - 1); };
    grow(3.5, 0.5, -2.66, 1.7, 0.24, 0.026, 6); grow(-3.1, 0.5, -2.66, 1.45, 0.24, 0.024, 6); grow(-3.5, 1.6, -2.66, 1.6, 0.22, 0.018, 5);
    lit(mergeGeometries(B), new THREE.MeshStandardMaterial({ color: '#3a2c1e', roughness: 1 })); const lm = new THREE.MeshStandardMaterial({ map: leafTex(), vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }); const lv = lit(mergeGeometries(V), lm), ld = add(new THREE.Mesh(lv.geometry, new THREE.MeshBasicMaterial({ map: lm.map, alphaTest: 0.5, side: THREE.DoubleSide, colorWrite: false }))); lv.castShadow = false;
    // daun bertumpuk: kedalamannya digambar dulu, lalu cahaya hanya dihitung untuk daun yang paling depan
    const same = (s) => { s.vertexShader = 'invariant gl_Position;\n' + s.vertexShader; }; lm.onBeforeCompile = same; ld.material.onBeforeCompile = same; lm.alphaTest = 0; lm.depthFunc = THREE.EqualDepth; ld.renderOrder = 4; lv.renderOrder = 5; }

  // ---------- panji sobek, obor besi, api ----------
  { const t = bannerTex(); for (const s of [-1, 1]) { const o = lit(new THREE.PlaneGeometry(0.66, 1.9, 5, 14), cloth(new THREE.MeshStandardMaterial({ map: t, color: '#b8232f', alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 }))); o.position.set(s * 3.3, 2.75, -2.62); const b = lit(new THREE.CylinderGeometry(0.022, 0.022, 0.86, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4a4038', metalness: 0.9, roughness: 0.45 })); b.position.set(s * 3.3, 3.71, -2.64); } }
  const fm = flameMat(), lights = [], iron = new THREE.MeshStandardMaterial({ color: '#4b443e', metalness: 0.9, roughness: 0.42 }), IR = [];
  const at = (g, x, y, z) => IR.push(g.translate(x, y, z).toNonIndexed());
  for (const s of [-1, 1]) {
    const x = s * TORCH, z = -2.55; at(new THREE.LatheGeometry([[0.02, 0], [0.16, 0.02], [0.08, 0.09], [0.1, 0.13], [0.3, 0.22], [0.37, 0.33], [0.34, 0.33], [0.26, 0.25], [0, 0.22]].map((q) => new THREE.Vector2(...q)), 20), x, FLOOR + 0.84, z); at(new THREE.TorusGeometry(0.365, 0.016, 6, 26).rotateX(Math.PI / 2), x, FLOOR + 1.17, z); for (let i = 0; i < 4; i++) at(new THREE.TorusGeometry(0.05, 0.011, 5, 12), x + Math.cos(i * 1.571 + 0.8) * 0.34, FLOOR + 1.05, z + Math.sin(i * 1.571 + 0.8) * 0.34);
    const f = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fm)); f.position.set(x, FLOOR + 1.5, z); f.scale.setScalar(0.95); f.renderOrder = 3; const l = add(new THREE.PointLight('#ff8636', 24, 9, 1.7)); l.position.set(x * 0.97, 1.75, z + 0.45); lights.push(l);
  }
  lit(mergeGeometries(IR), iron);
  // ---------- debu melayang dan bara dari obor ----------
  const px = { value: 900 }, dust = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: G.uT, px }, vertexShader: `attribute vec4 a; uniform float t,px; varying vec3 c; void main(){ vec3 p=position; float k;
      if(a.w>.5){ k=fract(t*a.x*.4+a.y); p+=vec3(sin(t*2.+a.y*40.)*.1*k,k*1.5,cos(t*1.7+a.y*30.)*.08*k+k*.15); c=vec3(2.2,.75,.18)*(1.-k)*smoothstep(0.,.06,k); }
      else { p+=vec3(sin(t*a.x*.5+a.y*40.)*.5,mod(a.y*4.+t*a.x*.05,4.)-p.y,cos(t*a.x*.4+a.y*20.)*.4); c=vec3(.42,.5,.72)*(.25+.75*pow(.5+.5*sin(t*a.x+a.y*60.),4.))*.55; } vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=max(1.,a.z*px/-m.z); }`,
    fragmentShader: 'varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c*(1.-smoothstep(.1,1.,d)),1.); }' });
  { const n = 170, p = new Float32Array(n * 3), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const e = i < 44, s = i % 2 ? 1 : -1; p.set(e ? [s * TORCH + rr(-0.08, 0.08), 1.2, -2.55 + rr(-0.08, 0.08)] : [rr(-3.4, 3.4), 0, rr(-3, 2.6)], i * 3); a.set([rr(0.5, 1.4), rnd(), e ? rr(0.008, 0.017) : rr(0.007, 0.018), e ? 1 : 0], i * 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4)); const o = add(new THREE.Points(g, dust)); o.frustumCulled = false; o.renderOrder = 4; noMirror.push(o); }

  // ---------- cahaya: utama hangat dari depan, bulan dari belakang lewat lengkungan ----------
  const spot = (c, i, d, an, pn, at0, to) => { const l = new THREE.SpotLight(c, i, d, an, pn, 1.7); l.position.copy(at0); l.target.position.set(...to); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.02; l.shadow.radius = 2.5; scene.add(l, l.target); return l; };
  const key = spot('#ffe3c0', 270, 14, 0.42, 0.75, new THREE.Vector3(-2.4, 5, 4.6), [0, 0.9, 0]); key.shadow.camera.near = 1; const moon = spot('#b9b4ff', 420, 20, 0.36, 0.9, MOON, [0.25, 0.7, -0.6]); moon.shadow.camera.near = 2;
  const fill = add(new THREE.PointLight('#ffdcb8', 5.5, 7, 1.5)); fill.position.set(1.3, 2, 3.1); add(new THREE.HemisphereLight('#9a9cd8', '#2c2430', 1.15));
  // kedua peta bayangan bergantian tiap frame: matanya tidak melihat bedanya, bebannya separuh
  const size = new THREE.Vector2(), sh = [key.shadow, moon.shadow]; for (const s of sh) s.autoUpdate = false; let n = 0;
  return { scene, water, pools: [pool], noMirror, lights: { root: scene }, refresh() { for (const s of sh) s.needsUpdate = true; }, vista, update(t) { vista.update(t); G.uEye.value.y = 99; sh[++n & 1].needsUpdate = true; px.value = rd.getDrawingBufferSize(size).y * 1.45; fm.uniforms.t.value = t; lights.forEach((l, i) => (l.intensity = 24 * (0.82 + 0.13 * Math.sin(t * 9 + i * 2) * Math.sin(t * 5 + i) + 0.08 * Math.sin(t * 23 + i * 5)))); } };
}
