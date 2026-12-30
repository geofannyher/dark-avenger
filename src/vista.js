// Pemandangan di belakang teras lobby: langit, bulan, kastil, pulau melayang, danau, dan air terjun. Semuanya dari kode.
// Benda jauh tidak bergerak, jadi peta bayangan bulan dan peta naungan langit cukup dibuat sekali saat halaman dibuka.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, rr, pick, flowTex } from './textures.js';
import { BAKES, NOISE, G } from './shade.js';
import { Mirror } from './post.js';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', FBM = 'float fb(vec2 p){ return n(p)*.5+n(p*2.1+3.)*.26+n(p*4.3+7.)*.15+n(p*8.9)*.09; }';
const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
const LAKE = -4.2, SUN = new THREE.Vector3(0.7, 0.55, 0.14).normalize(), WALL = 0, ROOF = 1, ROCK = 2, BARK = 3, IRON = 4;

// ---------- geometri ----------
/** Warna, jenis bahan (k), dan uv dalam satuan dunia, supaya ukuran bata sama di menara besar dan kecil. */
function mark(g, c, k, r = 0) {
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, q = new THREE.Color(c), a = new Float32Array(p.count * 3), m = new Float32Array(p.count).fill(k), u = g.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  for (let i = 0; i < p.count; i++) { q.toArray(a, i * 3); u.setXY(i, r ? u.getX(i) * Math.PI * 2 * r : p.getX(i) + p.getZ(i), p.getY(i)); } g.setAttribute('uv', u); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('k', new THREE.BufferAttribute(m, 1)); return g;
}
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), L = (p, q, t) => p + (q - p) * t, e = (j, k) => L(hash(X, Y + j, Z + k), hash(X + 1, Y + j, Z + k), a);
  return L(L(e(0, 0), e(1, 0), b), L(e(0, 1), e(1, 1), b), c);
}
/** Batu besar dengan displacement: punggungan tajam dan lapisan mendatar di sisinya; topeng (mask) membuat puncaknya landai untuk rumput. drop > 1: bagian bawah meruncing seperti pulau melayang. */
function crag(rx, ry, rz, drop, c, seg = 20) {
  let g = new THREE.IcosahedronGeometry(1, seg); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, s = rnd() * 90;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const side = 1 - Math.min(1, Math.max(0, (y - 0.45) / 0.4)); let ridge = 0, a = 0.5, q = 1.7; for (let o = 0; o < 5; o++) { ridge += a * (1 - Math.abs(noise3(x * q + s, y * q * 0.7, z * q - s) * 2 - 1)); a *= 0.5; q *= 2.13; }
    const lay = y * 7 + noise3(x * 2 + s, 3, z * 2) * 2.4, strata = (Math.floor(lay) + Math.min(1, (lay - Math.floor(lay)) * 3)) / 7 - y; let k = 1 + (ridge - 0.5) * (0.12 + 0.62 * side) + strata * 0.16 * side;
    if (drop > 1) { const t = Math.max(0, -y); y = y > 0 ? y * 0.34 : y * drop; x *= 1 - 0.62 * t; z *= 1 - 0.62 * t; } p.setXYZ(i, x * k * rx, y * k * ry, z * k * rz);
  }
  g.computeVertexNormals(); return mark(g, c, ROCK);
}
const up = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion();
const rod = (a, b, r0, r1, n = 5) => { const d = b.clone().sub(a), l = d.length(); return new THREE.CylinderGeometry(r1, r0, l, n, 1, true).translate(0, l / 2, 0).applyQuaternion(Q.setFromUnitVectors(up, d.normalize())).translate(a.x, a.y, a.z); };
/** Pohon bercabang fraktal: tiap cabang membelah lagi sampai ranting. Daunnya kartu bertopeng alfa di ujung ranting. */
function tree(B, V, x, y, z, h) {
  const grow = (a, d, l, r, n) => {
    const b = a.clone().addScaledVector(d, l); B.push(mark(rod(a, b, r, r * 0.68, n > 2 ? 6 : 4), '#4a3d38', BARK));
    if (n < 3) for (let i = 0; i < 3; i++) { const s = h * rr(0.16, 0.3), g = new THREE.PlaneGeometry(s, s).rotateX(rr(-0.8, 0.8)).rotateY(rr(-1.3, 1.3)).rotateZ(rr(0, 6)), q = a.clone().lerp(b, rr(0.3, 1.1)); g.translate(q.x + rr(-0.1, 0.1) * h, q.y, q.z + rr(-0.1, 0.1) * h); const o = new Float32Array(4 * 3), c = new THREE.Color(pick(['#5d7040', '#495e38', '#71763f', '#7a5a3a'])); for (let k = 0; k < 4; k++) c.toArray(o, k * 3); g.setAttribute('color', new THREE.BufferAttribute(o, 3)); V.push(g); }
    if (n) for (let i = 0, m = n > 3 ? 2 : pick([2, 2, 3]), t = rnd() * 6; i < m; i++) { const e = d.clone(), w = t + (i / m) * 6.283 + rr(-0.4, 0.4), s = rr(0.45, 0.8); e.x += Math.cos(w) * s; e.z += Math.sin(w) * s; e.y += 0.12; grow(b, e.normalize(), l * rr(0.68, 0.84), r * 0.66, n - 1); }
  }; grow(new THREE.Vector3(x, y, z), new THREE.Vector3(rr(-0.18, 0.18), 1, rr(-0.1, 0.1)).normalize(), h * 0.3, h * 0.035, 4);
}
/** Kastil: menara bundar beratap runcing yang makin tinggi ke tengah, tembok bergerigi, penopang, panji, dan jembatan lengkung. */
function castle(V) {
  const L = [], wall = ['#8f8797', '#857d8d', '#99909c', '#8a8292'], roof = ['#3b4468', '#343c60', '#454a70'], put = (g, x, y, z, c, k, r) => L.push(mark(g.translate(x, y, z), c, k, r));
  const tower = (x, z, r, y0, h, cap = 1) => {
    const c = pick(wall), rh = r * rr(3.6, 5) * cap, top = y0 + h; put(new THREE.CylinderGeometry(r * 0.94, r * 1.1, h, 20), x, y0 + h / 2, z, c, WALL, r); put(new THREE.CylinderGeometry(r * 1.24, r * 0.95, r * 0.55, 20), x, top, z, c, WALL, r); put(new THREE.CylinderGeometry(r * 1.13, r * 1.13, r * 0.7, 20), x, top + r * 0.6, z, c, WALL, r);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; put(new THREE.BoxGeometry(r * 0.2, r * 0.42, r * 0.2).rotateY(-a), x + Math.cos(a) * r * 1.12, top - r * 0.42, z + Math.sin(a) * r * 1.12, c, WALL); } put(new THREE.TorusGeometry(r * 1.02, r * 0.05, 5, 20).rotateX(Math.PI / 2), x, y0 + h * 0.62, z, c, WALL);
    const pr = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pr.push(new THREE.Vector2(Math.max(0.01, r * 1.3 * (1 - t) ** 1.18), rh * t)); } put(new THREE.LatheGeometry(pr, 20), x, top + r * 0.92, z, pick(roof), ROOF, r); put(new THREE.ConeGeometry(r * 0.06, r * 1.7, 5), x, top + r * 0.95 + rh + r * 0.5, z, '#d9b765', IRON); put(new THREE.SphereGeometry(r * 0.12, 8, 6), x, top + r * 0.98 + rh, z, '#d9b765', IRON);
    if (r > 0.75) { for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.6, q = r * 0.26, X = x + Math.cos(a) * r * 1.12, Z = z + Math.sin(a) * r * 1.12, H = h * rr(0.55, 0.8); put(new THREE.CylinderGeometry(q, q * 0.3, r * 1.9, 10), X, y0 + H, Z, c, WALL, q); put(new THREE.ConeGeometry(q * 1.35, r * 1.6, 10), X, y0 + H + r * 1.7, Z, pick(roof), ROOF, q); }
      const g = new THREE.PlaneGeometry(r * 0.42, r * 1.8).translate(x, y0 + h * 0.4, z + r * 1.16), o = new Float32Array(12); for (let k = 0; k < 4; k++) new THREE.Color('#8e1f2b').toArray(o, k * 3); g.setAttribute('color', new THREE.BufferAttribute(o, 3)); V.push(g); }
  };
  const block = (x, z, w, d, y0, h) => { const c = pick(wall); put(new THREE.BoxGeometry(w, h, d), x, y0 + h / 2, z, c, WALL); put(new THREE.BoxGeometry(w + 0.16, 0.14, d + 0.16), x, y0 + h - 0.1, z, c, WALL); for (let i = -w / 2 + 0.16; i < w / 2; i += 0.42) put(new THREE.BoxGeometry(0.22, 0.28, d + 0.12), x + i, y0 + h + 0.14, z, c, WALL); for (let i = -w / 2 + 0.7; i < w / 2; i += 1.5) put(new THREE.BoxGeometry(0.26, h * 0.8, 0.4), x + i, y0 + h * 0.4, z + d / 2 + 0.12, c, WALL); };
  const hall = (x, z, w, d, y0, h) => { block(x, z, w, d, y0, h); put(new THREE.CylinderGeometry(0.02, 0.75, 1, 4, 1).rotateY(Math.PI / 4).scale(w * 0.94, h * 0.55, d * 0.94), x, y0 + h + h * 0.27, z, pick(roof), ROOF); };
  tower(0, 0, 1.15, 3, 9.6, 1.05); for (const s of [-1, 1]) { tower(s * 1.75, 0.6, 0.72, 3, 6.6 + s * 0.7); tower(s * 3.1, 0.2, 0.92, 1.5, 5.8 - s * 0.6); tower(s * 4.5, 1, 0.6, 0.5, 5 + s * 0.5); tower(s * 6.1, 0.4, 0.8, -0.6, 4.2 - s * 0.5); tower(s * 7.8, 1.2, 0.5, -1.4, 3.4); tower(s * 2.4, 2.6, 0.5, 0, 4.6); tower(s * 5.3, 2.8, 0.45, -1.6, 3.6); }
  tower(0.8, 2.2, 0.5, 2, 4.4); tower(-0.9, 2.4, 0.42, 2, 3.6); hall(0, 1.4, 3.6, 2.6, -2, 7.6); hall(-3.4, 1.6, 2.8, 2.2, -2, 5.2); hall(3.6, 1.5, 3, 2.2, -2, 4.8); block(0, 3.2, 12.4, 0.8, -3, 3.1); block(0, 1.6, 16.4, 1.6, -5, 3.9); block(-6.6, 2, 2.6, 1.6, -3.4, 3.6); block(6.8, 2, 2.4, 1.6, -3.4, 3.3);
  for (let i = 0; i < 9; i++) { const x = 8.6 + i * 1.35; put(new THREE.BoxGeometry(0.34, 5, 0.8), x, -4.6, 1.8, wall[1], WALL); put(new THREE.TorusGeometry(0.62, 0.13, 5, 12, Math.PI), x + 0.67, -2.5, 1.8, wall[0], WALL); } put(new THREE.BoxGeometry(12.6, 0.4, 1), 14.4, -1.7, 1.8, wall[2], WALL);
  return L;
}
// ---------- cahaya bersama: bayangan lembut, naungan langit, kabut ----------
const LIGHT = `uniform sampler2D tS,tA; uniform mat4 uS,uA; uniform vec3 L; ${IGN}
  vec2 disk(int i,float a){ float r=sqrt((float(i)+.5)/8.),w=float(i)*2.4+a; return vec2(cos(w),sin(w))*r; }
  // bayangan lembut: makin jauh dari penghalangnya, tepinya makin kabur
  float shade(vec3 p){ vec3 q=(uS*vec4(p,1.)).xyz*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.; float a=ign(gl_FragCoord.xy)*6.283,z=q.z-.0016,b=0.,c=0.; for(int i=0;i<4;i++){ float d=texture2D(tS,q.xy+disk(i*2,a)*.007).r; if(d<z){ b+=d; c+=1.; } } if(c<.5) return 1.;
    float r=clamp((z-b/c)*.075,.0006,.009),s=0.; for(int i=0;i<8;i++) s+=step(z,texture2D(tS,q.xy+disk(i,a)*r).r); return s/8.; }
  // ambient occlusion: seberapa banyak langit yang terlihat dari titik ini
  float sky(vec3 p,vec3 N){ vec3 q=(uA*vec4(p+N*.25,1.)).xyz*.5+.5; float a=ign(gl_FragCoord.yx)*6.283,s=0.; for(int i=0;i<8;i++) s+=(1.-smoothstep(-.002,.03,q.z-texture2D(tA,q.xy+disk(i,a)*.026).r)); return s/8.; }
  vec3 haze(vec3 o,vec3 w){ float d=1.-exp(-max(-w.z-8.,0.)*.0085),m=(1.-smoothstep(-5.,3.5,w.y))*(1.-smoothstep(-60.,-20.,w.z)); return mix(o,mix(vec3(.2,.16,.3),vec3(.1,.115,.26),smoothstep(0.,16.,w.y)),clamp(d*.7+m*.26,0.,.9)); }`;
const VERT = 'varying vec3 w,N; varying vec2 u; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; N=normalize(mat3(modelMatrix)*normal); u=uv; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }';

/** Tambahkan pemandangan ke scene. Kamera lobby memandang ke -z, garis cakrawala di sekitar y = 1. */
export function buildVista(scene, rd) {
  const T = { t: G.uT }, map = { tS: { value: null }, tA: { value: null }, uS: { value: new THREE.Matrix4() }, uA: { value: new THREE.Matrix4() }, L: { value: SUN } }, flow = { tF: { value: flowTex() } };
  // lapisan 1: benda padat (ikut membuat bayangan). lapisan 2: langit dan air terjun (hanya ikut dipantulkan danau)
  const add = (g, m, x = 0, y = 0, z = 0, lay = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (lay) o.layers.enable(lay); scene.add(o); return o; };
  const flat = 'varying vec2 u; varying vec2 w; void main(){ u=uv; w=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
  add(new THREE.PlaneGeometry(330, 170), new THREE.ShaderMaterial({ depthWrite: false, uniforms: T, vertexShader: flat, fragmentShader: `uniform float t; varying vec2 w; ${NOISE} ${FBM}
    void main(){ vec2 p=w; float y=p.y+12.; vec3 c=mix(vec3(.2,.17,.32),vec3(.022,.034,.12),smoothstep(-4.,58.,y)); c=mix(c,vec3(.36,.22,.3),(1.-smoothstep(-2.,26.,abs(y-4.)))*.5);
      if(y>8.){ vec2 st=floor(p*1.6); float sr=h(st+vec2(.37,.71)*st.yx); c+=vec3(.8,.85,1.)*step(.985,sr)*(1.-smoothstep(.04,.2,length(fract(p*1.6)-.25-.5*vec2(h(st+5.),h(st+9.)))))*smoothstep(8.,40.,y)*(.5+.5*sin(t*1.5+sr*400.)); }
      float d=length(p-vec2(17.,17.5)),r=12.5; vec2 q=p*vec2(.021,.05)+vec2(t*.004,0.); float f=fb(q+fb(q*1.7)*.7),k=smoothstep(.47,.74,f);
      // bulan: laut gelap, kawah, dan tepi yang meredup
      vec2 mq=(p-vec2(17.,17.5))/r; vec3 mo=vec3(0.); if(d<r){ float sea=smoothstep(.42,.62,fb(mq*1.9+5.)),cr=0.; for(int i=0;i<3;i++){ vec2 g=mq*(3.+float(i)*3.)+float(i)*4.,id=floor(g),o=vec2(h(id),h(id+7.))*.6+.2; float cd=length(fract(g)-o),R=.1+.2*h(id+3.); cr+=((1.-smoothstep(R*.8,R,cd))*-.5+(1.-smoothstep(0.,R*.25,abs(cd-R)))*.6)*step(.45,h(id+1.))/(1.+float(i)); }
      mo=vec3(1.12,1.,.92)*(1.-.36*sea+.13*cr+.12*(fb(mq*9.)-.5))*(.55+.45*sqrt(max(0.,1.-dot(mq,mq)))); } float an=atan(mq.y,mq.x),ray=.6+.4*n(vec2(an*7.,t*.06))*n(vec2(an*19.+3.,t*.09)+2.)*2.; c+=vec3(.42,.33,.5)*exp(-max(d-r,0.)*.085)*.42*ray; c=mix(c,mo,(1.-smoothstep(r-.3,r,d))*.95);
      if(k>0.){ float up=fb(q+vec2(.05,.16)+fb(q*1.7)*.7),edge=smoothstep(.0,.16,k)*(1.-smoothstep(.1,.5,k))*exp(-max(d-r,0.)*.07); vec3 cl=mix(vec3(.07,.07,.17),vec3(.6,.45,.52),clamp(.5+(f-up)*5.,0.,1.))+vec3(.5,.4,.42)*edge; c=mix(c,cl,k*.74*smoothstep(-16.,8.,y)); }
      for(int i=0;i<3;i++){ float z=float(i); if(y>32.4-9.*z) break; float x=p.x*(.022+.011*z)+z*9.; float hl=2.+(1.-abs(n(vec2(x,z))*2.-1.))*(26.-z*7.)*(.35+.65*n(vec2(x*.45,3.)))+fb(vec2(x*7.,z))*4.-z*2.; if(y-hl>=.3) continue; vec2 mp=vec2(p.x*.16+p.y*.1,p.y*.2-p.x*.05+z*8.); float e=fb(mp+vec2(.35,.2))-fb(mp),sn=smoothstep(9.,20.,y+fb(p*.3)*5.)*(1.-z*.4); vec3 m=mix(vec3(.16,.15,.3),vec3(.06,.07,.17),z*.5); m+=vec3(.2,.19,.27)*sn*(.5+fb(vec2(p.x*.4,p.y*.9))*.8)+vec3(.06)*(1.-smoothstep(-22.,-6.,y-hl))*(1.-z*.3); c=mix(c,m*(1.+e*1.6),(1.-smoothstep(-.3,.3,y-hl))); }
      gl_FragColor=vec4(c,1.); ${OUT} }` }), 0, 0, -150, 2).renderOrder = 10; // sesudah semua benda padat: langit yang tertutup tidak dihitung

  // ---------- bahan benda padat: bata, genteng, batu tebing, kulit pohon; semuanya tekstur noise prosedural ----------
  const far = new THREE.ShaderMaterial({ vertexColors: true, uniforms: { ...T, ...map }, vertexShader: VERT.replace('varying vec3 w,N;', 'attribute float k; varying float K; varying vec3 C; varying vec3 w,N;').replace('u=uv;', 'u=uv; K=k; C=color;'),
    fragmentShader: `uniform float t; varying vec3 w,N,C; varying vec2 u; varying float K; ${NOISE} ${FBM} ${LIGHT}
      vec3 bump(vec3 N,float e){ vec3 a=dFdx(w),b=dFdy(w),r1=cross(b,N),r2=cross(N,a); float d=dot(a,r1); vec3 g=sign(d)*(dFdx(e)*r1+dFdy(e)*r2); return normalize(abs(d)*N-g); }
      void main(){ vec3 M=normalize(N),b=C; float lod=(1.-smoothstep(.1,.34,fwidth(u.y))),e=0.,em=0.,sp=0.;
        if(K<.5){ vec2 q=u/vec2(.52,.25); float ro=floor(q.y); q.x+=mod(ro,2.)*.5; vec2 id=vec2(floor(q.x),ro),f=fract(q); float mo=smoothstep(0.,.1,f.x)*(1.-smoothstep(.9,1.,f.x))*smoothstep(0.,.16,f.y)*(1.-smoothstep(.84,1.,f.y)),g=fb(u*2.3+3.); e=(mo*.05+g*.05)*lod; b*=mix(1.,(.72+.5*h(id))*(.55+.45*mo),lod)*(.7+.55*g);
          float st=n(vec2(u.x*2.4,w.y*.28)); b*=1.-.34*smoothstep(.5,.9,st); float iv=smoothstep(.5,.62,fb(u*.8+9.)+(1.-smoothstep(-3.5,2.5,w.y))*.3-.12); vec2 lf=fract(u*5.)-.5; float le=step(.35,h(floor(u*5.)))*step(length(lf*vec2(1.,1.4)),.5); b=mix(b,vec3(.07,.11,.05)*(.6+h(floor(u*5.)+2.)),iv*max(le,.55)); e+=iv*le*.06;
          // jendela lengkung menyala, dengan bingkai batu
          if(abs(M.y)<.3){ vec2 c=u/vec2(.62,1.15),i2=floor(c),v=(fract(c)-.5)*vec2(.62,1.15); float on=step(.72,h(i2+3.)),ar=max(abs(v.x),length(vec2(v.x,max(v.y-.1,0.)))),wi=(1.-smoothstep(.06,.085,ar))*step(-.2,v.y)*step(v.y,.2),fr=(1.-smoothstep(.12,.14,ar))*step(-.25,v.y)*step(v.y,.25)*(1.-wi); b=mix(b,b*1.35,fr*on); b=mix(b,vec3(.02),wi*on); em=wi*on*step(.3,h(i2+11.))*(.75+.25*n(vec2(t*1.7,i2.x*7.+i2.y)))*(.65+.35*step(.012,abs(v.x))); b+=vec3(.5,.2,.05)*on*exp(-length(v*vec2(1.,.8))*7.)*.3*step(.3,h(i2+11.)); } }
        else if(K<1.5){ vec2 q=u/vec2(.24,.2); float ro=floor(q.y); q.x+=mod(ro,2.)*.5; vec2 f=fract(q); float sc=smoothstep(.0,.35,f.y+.25*cos((f.x-.5)*6.283)); e=sc*.05*lod+fb(u*3.)*.03; b*=mix(1.,(.62+.6*h(vec2(floor(q.x),ro)))*(.5+.5*sc),lod)*(.75+.4*fb(u*1.3)); sp=.35; }
        else if(K<2.5){ vec2 q=vec2(w.x+w.z*.8,w.y); float g=fb(q*vec2(.9,1.7)+fb(q*.6)*1.4),cr=1.-abs(n(q*vec2(1.5,.8)+g*2.)*2.-1.); e=g*.5+smoothstep(.86,1.,cr)*-.22+n(q*9.)*.05; b*=.42+.95*g; b*=1.-.55*smoothstep(.84,1.,cr); float gr=smoothstep(.42,.72,N.y+(g-.45)*.8); b=mix(b,mix(vec3(.055,.095,.035),vec3(.13,.14,.05),n(w.xz*1.3))*(.55+g+.4*n(w.xz*14.)),gr); e*=1.-.6*gr; float wt=(1.-smoothstep(${LAKE.toFixed(1)},${(LAKE + 0.9).toFixed(1)},w.y)); b*=1.-.5*wt; sp=wt*.6; }
        else if(K>3.5) sp=1.2;
        M=bump(M,e); float so=sky(w,normalize(N)),sh=dot(M,L)>0.||sp>0.?shade(w+normalize(N)*.12):0.,d=max(dot(M,L),0.)*sh,l=max(dot(M,normalize(vec3(-.8,.25,.5))),0.); so*=.55+.45*smoothstep(-1.,.4,M.y);
        vec3 V=normalize(cameraPosition-w),o=b*(vec3(.13,.145,.3)*(.18+.95*so)+vec3(1.3,1.02,1.02)*d+vec3(.55,.27,.2)*l*.35*(.3+.7*so)); o+=vec3(1.,.85,.9)*sp*pow(max(dot(M,normalize(L+V)),0.),24.)*sh*.6; o+=vec3(.3,.28,.5)*pow(1.-max(dot(M,V),0.),4.)*.22*so;
        o=haze(o,w); o+=vec3(3.4,1.55,.42)*em; gl_FragColor=vec4(o,1.); ${OUT} }` });
  const leaf = new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, uniforms: { ...T, ...map }, vertexShader: VERT.replace('varying vec3 w,N;', 'uniform float t; varying vec3 C; varying vec3 w,N;').replace('N=normalize', 'w.xy+=vec2(sin(t*1.6+w.x*2.+w.y),cos(t*1.3+w.x*3.))*.025*(1.-uv.y); N=normalize').replace('u=uv;', 'u=uv; C=color;'),
    // topeng alfa: tiap kartu dipotong jadi gerombolan daun kecil, atau kain sobek untuk panji (merah)
    fragmentShader: `varying vec3 w,N,C; varying vec2 u; ${NOISE} ${FBM} ${LIGHT} void main(){ bool rag=C.r>C.g*3.; float a; vec3 b=C; if(rag){ a=step(.12+.18*n(vec2(u.x*9.,1.)),u.y)*step(.3,n(u*vec2(7.,15.))+u.y); b*=.7+.6*n(vec2(u.x*14.,u.y*2.)); b=mix(b,vec3(.5,.36,.12),(1.-smoothstep(.05,.09,abs(length((u-vec2(.5,.62))*vec2(.5,1.))-.12)))); } else { vec2 q=u*7.,i=floor(q),f=fract(q)-.5; float r=h(i+floor(w.x*3.)),k=r*6.28; f=mat2(cos(k),-sin(k),sin(k),cos(k))*f; a=step(length(f*vec2(1.,2.1)),.46)*step(length(u-.5)+r*.22,.56); b*=.6+.8*r; } if(a<.5) discard;
      vec3 M=normalize(N); if(!gl_FrontFacing) M=-M; float sh=shade(w+L*.2),d=(abs(dot(M,L))*.6+.35)*sh; vec3 o=b*(vec3(.13,.145,.3)*1.1*(.4+.6*sky(w,vec3(0.,1.,0.)))+vec3(1.3,1.02,.95)*d); gl_FragColor=vec4(haze(o,w),1.); ${OUT} }` });

  // ---------- susunan ----------
  const S = [], V = [], keep = add(mergeGeometries(castle(V)).scale(1.12, 1.02, 1.12), far, 7.4, 0.6, -64, 1); for (const g of V) g.scale(1.12, 1.02, 1.12).translate(7.4, 0.6, -64); keep.updateMatrixWorld();
  const hill = (x, y, z, a, b, c, col = '#6b6058', seg = 26) => S.push(crag(a, b, c, 1, col, seg).translate(x, y, z)); hill(8, -7, -66, 15, 7.4, 8); hill(-20, -5, -52, 10, 11, 8, '#5f5650', 34); hill(-11, -9.4, -44, 7, 7.6, 6.4); hill(24, -6, -46, 9, 9.6, 7, '#5f5650', 30); hill(14.5, -9, -36, 6, 6.6, 5, '#574e47'); hill(-10.5, -8.4, -30, 4.6, 5.6, 4, '#574e47'); hill(-25, 0, -80, 9, 20, 9); hill(33, 0, -84, 10, 17, 9);
  for (let i = 0; i < 16; i++) S.push(crag(rr(0.3, 1), rr(0.3, 0.8), rr(0.3, 0.8), 1, '#574e47', 5).translate(rr(-14, 18), LAKE + rr(-0.2, 0.15), rr(-54, -26)));
  const B = []; for (const [x, y, z, h] of [[-9.4, -3.2, -29, 2.6], [-12, -3.6, -28.4, 2.1], [-16.2, 4.7, -49, 3], [-13, -2.2, -42.5, 2.8], [13.2, -2.9, -34.4, 2.7], [16.4, -3, -35, 2.2], [18.6, 1.6, -44, 3.2], [1.2, -1.1, -59.5, 2.4], [16.8, -0.8, -60.5, 2.6], [-2.6, -2, -61, 2.3]]) tree(B, V, x, y, z, h);
  S.push(...B); const land = add(mergeGeometries(S), far, 0, 0, 0, 1), green = add(mergeGeometries(V), leaf, 0, 0, 0, 1);
  // pulau melayang, naik turun pelan, dengan menara kecil, pohon, dan akar yang menggantung
  const isles = [[-13.5, 11.5, -48, 3.8, 3.1], [-8.6, 6, -58, 2.1, 2], [13.8, 14, -54, 2.4, 2.6], [17.6, 9.2, -60, 2.2, 2.2], [-20, 7, -66, 2.6, 2.4]].map(([x, y, z, r, d]) => {
    const A = [crag(r, r * 0.62, r, d, '#665b52', 24)], C = [], top = r * 0.13; if (r > 2.2) for (let i = 0; i < 3; i++) { const a = rr(-0.45, 0.45) * r, h = rr(0.8, 1.7); A.push(mark(new THREE.CylinderGeometry(0.15, 0.2, h, 12).translate(a, h / 2 + top, 0.3), '#8f8797', WALL, 0.18), mark(new THREE.CylinderGeometry(0.21, 0.15, 0.14, 12).translate(a, h + top, 0.3), '#8f8797', WALL, 0.18), mark(new THREE.ConeGeometry(0.26, 0.9, 12).translate(a, h + 0.5 + top, 0.3), '#3b4468', ROOF, 0.2)); }
    tree(A, C, rr(-0.5, -0.2) * r, top, r * 0.3, rr(1.1, 1.6)); tree(A, C, rr(0.2, 0.5) * r, top, r * 0.35, rr(0.9, 1.3)); for (let i = 0; i < 7; i++) { let p = new THREE.Vector3(rr(-0.5, 0.5) * r, -r * 0.3, rr(0.1, 0.45) * r); for (let j = 0; j < 4; j++) { const q = p.clone().add(new THREE.Vector3(rr(-0.12, 0.12), -rr(0.2, 0.42), rr(-0.05, 0.1))); A.push(mark(rod(p, q, 0.035 - j * 0.007, 0.028 - j * 0.007, 4), '#4a3d38', BARK)); p = q; } }
    const o = add(mergeGeometries(A), far, x, y, z, 1), l = new THREE.Mesh(mergeGeometries(C), leaf); l.layers.enable(1); o.add(l); return o;
  });

  // ---------- peta bayangan bulan dan peta naungan langit, dibuat sekali ----------
  { const mid = new THREE.Vector3(2, 3, -52), depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), bake = (dir, half, tT, uM, N) => { const c = new THREE.OrthographicCamera(-half, half, half, -half, 1, 140), rt = new THREE.WebGLRenderTarget(N, N, { depthTexture: new THREE.DepthTexture(N, N, THREE.UnsignedIntType) }); c.position.copy(mid).addScaledVector(dir, 70); if (Math.abs(dir.y) > 0.99) c.up.set(0, 0, -1); c.lookAt(mid); c.updateMatrixWorld(); c.layers.set(1); uM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); scene.overrideMaterial = depth; const bg = scene.background; scene.background = null; rd.setRenderTarget(rt); rd.clear(); rd.render(scene, c); rd.setRenderTarget(null); scene.overrideMaterial = null; scene.background = bg; tT.value = rt.depthTexture; };
    const all = () => { const s = rd.shadowMap.autoUpdate; rd.shadowMap.autoUpdate = false; bake(SUN, 36, map.tS, map.uS, 2048); bake(up, 40, map.tA, map.uA, 1024); rd.shadowMap.autoUpdate = s; depth.dispose(); }; all(); BAKES.push(all); }

  // ---------- air: arah alir dari flow map, dua fase yang bergantian supaya tidak terlihat mengulang ----------
  const FLOW = 'vec2 fl(vec2 p){ return texture2D(tF,p).rg*2.-1.; }';
  const fall = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...T, ...flow }, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=uv; vec3 p=position; p.z+=sqrt(1.-uv.y)*.9; p.x*=1.+(1.-uv.y)*.35; w=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `uniform float t; uniform sampler2D tF; varying vec2 u; varying vec3 w; ${NOISE} ${FBM} ${FLOW} float s(vec2 p){ return n(p*vec2(15.,2.6))*.5+n(p*vec2(38.,6.))*.32+n(p*vec2(80.,14.))*.18; }
      void main(){ vec2 f=fl(u*vec2(.35,.8)+w.x)*.09; float a=fract(t*.55),b=fract(a+.5),k=abs(a*2.-1.),y=u.y*2.2; float q=mix(s(vec2(u.x,y+a*1.7)+f*a),s(vec2(u.x+.37,y+b*1.7)+f*b),k);
        float e=(n(vec2(u.y*4.+w.x,t*.5))-.5)*.1,x=abs(u.x-.5+e),edge=(1.-smoothstep(.22,.5,x+(q-.5)*.22)),mist=(1.-smoothstep(0.,.34,u.y))*fb(u*vec2(3.,5.)+vec2(0.,-t*.5)); float al=edge*(.3+.8*smoothstep(.25,.75,q))*(1.-smoothstep(.96,1.,u.y))*smoothstep(0.,.1,u.y); vec3 c=mix(vec3(.2,.25,.42),vec3(.95,.93,1.05),smoothstep(.3,.8,q)); c=mix(c,vec3(.72,.7,.86),mist); gl_FragColor=vec4(c*.92,clamp(al+mist*edge*.7,0.,.95)); ${OUT} }` });
  for (const [x, z, y1, wd] of [[-8.1, -36.6, 3.3, 1.2], [-9.9, -36.9, 2.2, 0.5], [7.6, -30.8, 0.2, 1.25], [9.1, -31, -0.6, 0.6], [-13.4, -44.2, 9.6, 0.5]]) { const h = y1 - LAKE; add(new THREE.PlaneGeometry(wd, h, 6, 24), fall, x, y1 - h / 2, z, 2).renderOrder = 1; }
  // danau: pantulan bidang datar, riak dari flow map, buih di tepi batu
  const water = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...T, ...map, ...flow, tR: { value: null }, uM: { value: new THREE.Matrix4() }, uOn: { value: 0 } }, vertexShader: 'uniform mat4 uM; varying vec3 w; varying vec4 q; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; q=uM*p; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `uniform float t,uOn; uniform sampler2D tF,tR; varying vec3 w; varying vec4 q; ${NOISE} ${FBM} ${LIGHT} ${FLOW} float hh(vec2 p){ return n(p*1.3)*.55+n(p*vec2(2.6,3.4))*.3+n(p*7.)*.15; }
      void main(){ vec2 f=fl(w.xz*.035)*.8+vec2(0.,.35); float a=fract(t*.16),b=fract(a+.5),k=abs(a*2.-1.),e=.12; vec2 p=w.xz;
        #define H(P) mix(hh((P)-f*a*1.6),hh((P)-f*b*1.6+5.3),k)
        float h0=H(p); vec2 g=vec2(H(p+vec2(e,0.))-h0,H(p+vec2(0.,e))-h0)/e*.05; vec3 M=normalize(vec3(-g.x,1.,-g.y)),V=normalize(cameraPosition-w); float fr=.04+.96*pow(1.-max(dot(M,V),0.),4.); vec3 rf=mix(vec3(.13,.12,.25),min(texture2D(tR,q.xy/q.w+g*vec2(.35,.9)).rgb,vec3(4.)),uOn);
        vec3 aq=(uA*vec4(w,1.)).xyz*.5+.5; float shore=0.; for(int i=0;i<4;i++) shore+=step(texture2D(tA,aq.xy+disk(i*2,h0*6.)*.009).r,aq.z-.002)*.25; vec3 o=mix(vec3(.012,.024,.06),rf*vec3(.5,.52,.66),clamp(fr*1.1,0.,1.)); o+=vec3(1.1,.9,.85)*pow(max(dot(reflect(-V,M),normalize(vec3(17.,15.,-150.))),0.),220.)*.4;
        float foam=smoothstep(.1,.7,shore)*smoothstep(.35,.7,h0+.2*sin(t*1.2+w.x)); o=mix(o,vec3(.42,.42,.56),foam*.45); o=haze(o,w+vec3(0.,1.5,0.)); gl_FragColor=vec4(o,(1.-smoothstep(-17.,-13.,w.z))); ${OUT} }` });
  const lake = add(new THREE.PlaneGeometry(110, 62), water, 0, LAKE, -43); lake.rotation.x = -Math.PI / 2; lake.updateMatrixWorld();

  // ---------- cahaya volumetrik: berjalan sepanjang pandangan, menanyai peta bayangan, dengan kabut dari noise ----------
  const beam = add(new THREE.PlaneGeometry(40, 26), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...T, ...map }, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `uniform float t; varying vec3 w; ${NOISE} ${LIGHT} void main(){ vec3 V=normalize(w-cameraPosition); V/=-V.z; float a=0.,s=3.4,k=s*ign(gl_FragCoord.xy); for(int i=0;i<13;i++){ vec3 p=w+V*k; vec3 q=(uS*vec4(p,1.)).xyz*.5+.5; float li=step(q.z-.002,texture2D(tS,q.xy).r); float d=exp(-max(p.y+3.,0.)*.105)*(.25+1.3*n(p.xz*.16+vec2(t*.09,p.y*.35))); a+=li*d; k+=s; } gl_FragColor=vec4(vec3(.62,.5,.72)*a*.0105,1.); ${OUT.replace('#include <tonemapping_fragment>', '')} }` }), 0, 4, -14); beam.renderOrder = 3;
  const mist = (z, y, h, a, k) => { add(new THREE.PlaneGeometry(-z * 2.4 + 24, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: G.uT, a: { value: a }, k: { value: k } }, vertexShader: flat, fragmentShader: `uniform float t,a,k; varying vec2 u,w; ${NOISE} ${FBM} void main(){ vec2 p=w*vec2(.09,.2)*k+vec2(t*.022*k,k*5.); float f=fb(p+fb(p*1.6-t*.01)*.8); gl_FragColor=vec4(mix(vec3(.13,.125,.26),vec3(.38,.31,.42),f),a*smoothstep(.34,.76,f)*(1.-smoothstep(.45,1.,u.y))*smoothstep(0.,.2,u.y)); ${OUT} }` }), 0, y, z).renderOrder = 2; };
  mist(-57, -1.6, 6, 0.7, 0.8); mist(-33, -3, 4.4, 0.55, 1.1);

  const mirror = new Mirror(rd, { water, lights: { root: scene }, pools: [lake], noMirror: [lake] }, LAKE); mirror.c.layers.set(1); mirror.c.layers.enable(2); let n = 0;
  return {
    solid: [keep, land, green, ...isles],
    /** Pantulan danau digambar ulang tiap tiga frame; tanpa pantulan dan cahaya volumetrik di mode ringan. */
    reflect(cam, g) { beam.visible = g.vol > 0; if (n++ % 3 === 0) mirror.render(scene, cam, g.mirror && 512); },
    update(t) {
      isles.forEach((o, i) => { o.userData.y ??= o.position.y; o.position.y = o.userData.y + Math.sin(t * 0.35 + i * 2) * 0.12; });
    },
  };
}
