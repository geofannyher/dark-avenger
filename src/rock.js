import * as THREE from 'three';
import { BAKES } from './shade.js';
import { rnd, rr } from './textures.js';

// Tekstur batu dihitung di GPU satu kali saat mulai: tinggi dulu, lalu normal, warna, dan kekasaran diturunkan dari tinggi yang sama.
// Semua noise memakai kisi berulang (per), jadi hasilnya bisa diulang tanpa sambungan.
const LIB = `precision highp float; varying vec2 u; uniform float sd;
  float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031+sd); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  vec2 g2(vec2 p){ float a=h1(p)*6.2831; return vec2(cos(a),sin(a)); }
  float gn(vec2 p,float per){ vec2 i=floor(p),f=p-i,w=f*f*f*(f*(f*6.-15.)+10.); vec2 o=vec2(1.,0.);
    float a=dot(g2(mod(i,per)),f),b=dot(g2(mod(i+o,per)),f-o),c=dot(g2(mod(i+o.yx,per)),f-o.yx),d=dot(g2(mod(i+o.xx,per)),f-o.xx); return mix(mix(a,b,w.x),mix(c,d,w.x),w.y)*1.4; }
  float fb(vec2 p,float per){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*gn(p,per); p=p*2.; per*=2.; a*=.5; } return v; }
  // x = jarak ke tepi sel, y = acak sel, zw = arah dari pusat sel
  vec4 vo(vec2 p,float per){ vec2 i=floor(p),f=p-i,bd=vec2(0.); float b=9.,s=9.,id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)),c=mod(i+o,per),d=o+vec2(h1(c+7.1),h1(c+3.7))*.9+.05-f; float l=dot(d,d); if(l<b){ s=b; b=l; bd=d; id=h1(c+19.3); } else if(l<s) s=l; } return vec4(sqrt(s)-sqrt(b),id,-bd); }`;
// hasil: r tinggi, g retak, b bercak, a acak
const KIND = {
  // batu pahat: bidang-bidang pecah, lubang kecil, retak bercabang
  hewn: `vec2 p=u*6.,w=vec2(fb(p,6.),fb(p+3.,6.))*.55; vec4 a=vo(p+w,6.),b=vo(p*3.+w*2.,18.); float fa=dot(a.zw,g2(vec2(a.y*91.,3.)))*.34+dot(b.zw,g2(vec2(b.y*57.,9.)))*.16;
    vec4 k=vo(p*.5+w*.9,3.),j=vo(p*1.5+w*1.7,9.); float cr=max((1.-smoothstep(.0,.045,k.x))*smoothstep(-.02,.16,fb(p+1.7,6.)),(1.-smoothstep(.0,.03,j.x))*smoothstep(.1,.26,fb(p+4.1,6.))*.7);
    float pit=smoothstep(.34,.6,gn(p*7.,42.)); float big=fb(p,6.); gl_FragColor=vec4(.5+big*.4+fa+fb(p*5.,30.)*.2+gn(p*24.,144.)*.035-cr*.3-pit*.12,cr,big,a.y);`,
  // batu lantai: aus diinjak, goresan halus, retak rambut
  worn: `vec2 p=u*5.,w=vec2(fb(p,5.),fb(p+3.,5.))*.5; vec4 a=vo(p*2.+w,10.),k=vo(p*.4+w*1.1,2.),j=vo(p*1.2+w*1.8,6.); float big=fb(p,5.),cr=max((1.-smoothstep(.0,.03,k.x))*smoothstep(-.05,.1,fb(p+1.7,5.)),(1.-smoothstep(.0,.022,j.x))*smoothstep(.12,.24,fb(p+4.1,5.))*.7);
    float pit=smoothstep(.3,.62,gn(p*9.,45.))*smoothstep(-.1,.3,big),sc=smoothstep(.42,.6,gn(vec2(p.x*3.+p.y,p.y*28.-p.x*2.),140.)); gl_FragColor=vec4(.6+big*.24+dot(a.zw,g2(vec2(a.y*91.,3.)))*.07+fb(p*6.,30.)*.13+gn(p*30.,150.)*.05-cr*.34-pit*.2-sc*.03,cr,big,a.y);`,
  // tanah di sela batu: kerikil dan debu
  soil: `vec2 p=u*8.,w=vec2(fb(p,8.),fb(p+3.,8.))*.4; vec4 a=vo(p*3.+w,24.),b=vo(p*8.,64.); float big=fb(p,8.),s=smoothstep(.0,.3,a.x)*step(.45,a.y),t=smoothstep(.0,.35,b.x)*step(.55,b.y); gl_FragColor=vec4(.35+big*.35+s*.32+t*.14+fb(p*6.,48.)*.2,0.,big,max(s*a.y,t*b.y));`,
};
const COLOR = {
  hewn: 'vec3 c=mix(vec3(.105,.095,.088),vec3(.33,.3,.265),smoothstep(.15,.95,H.r)); c=mix(c,c*vec3(1.18,.98,.78),smoothstep(-.05,.3,fb(p*.5+5.,3.))*.7); c=mix(c,vec3(.2,.215,.16),smoothstep(.12,.34,fb(p*1.5+9.,9.))*.45); float ro=.88-.14*smoothstep(.6,.95,H.r);',
  worn: 'vec3 c=mix(vec3(.11,.105,.105),vec3(.3,.285,.27),smoothstep(.3,.85,H.r)); c=mix(c,c*vec3(1.14,.98,.84),smoothstep(-.08,.3,fb(p*.5+5.,3.))*.8); c*=.82+.36*smoothstep(-.3,.3,fb(p*2.+2.,12.)); float ro=.74-.2*smoothstep(.5,.8,H.r);',
  soil: 'vec3 c=mix(vec3(.028,.024,.02),vec3(.11,.095,.078),smoothstep(.2,.8,H.r)); c=mix(c,vec3(.035,.05,.018),smoothstep(-.02,.2,fb(p*.6+2.,4.))*.8*(1.-H.a)); float ro=.96;',
};
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
/** Bahan batu: {map, normalMap, orm}. orm = bayangan celah (r) dan kekasaran (g). */
export function bakeRock(rd, kind, N = 1024, bump = 1) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(); q.frustumCulled = false; sc.add(q);
  const rt = (o) => new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, ...o }), out = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }, sd = { value: rnd() * 0.7 };
  const H = rt({ type: THREE.HalfFloatType }), C = rt({ ...out, colorSpace: THREE.SRGBColorSpace }), M = rt(out), R = rt(out), prev = rd.getRenderTarget();
  const go = (to, body) => { const m = new THREE.ShaderMaterial({ uniforms: { sd, tH: { value: to === H ? null : H.texture } }, vertexShader: VS, fragmentShader: `${LIB} uniform sampler2D tH; const float px=1./${N}.; void main(){ ${body} }`, depthTest: false, depthWrite: false, toneMapped: false }); q.material = m; rd.setRenderTarget(to); rd.render(sc, cam); m.dispose(); };
  const AO = 'vec4 H=texture2D(tH,u); float oc=0.; for(int i=0;i<16;i++){ float a=float(i)*2.4,r=(1.+float(i)*1.6)*px*2.; oc+=max(0.,texture2D(tH,u+vec2(cos(a),sin(a))*r).r-H.r-.01); } oc=clamp(1.-oc*.62,0.,1.); vec2 p=u*6.;';
  const draw = () => {
  go(H, KIND[kind]);
  go(M, `float l=texture2D(tH,u-vec2(px,0.)).r,r=texture2D(tH,u+vec2(px,0.)).r,b=texture2D(tH,u-vec2(0.,px)).r,t=texture2D(tH,u+vec2(0.,px)).r; gl_FragColor=vec4(normalize(vec3((l-r)*${(bump * N / 110).toFixed(3)},(b-t)*${(bump * N / 110).toFixed(3)},1.))*.5+.5,1.);`);
  go(C, `${AO} ${COLOR[kind]} c*=mix(.42,1.08,oc)*(1.-.6*H.g); gl_FragColor=vec4(c,1.);`);
  go(R, `${AO} ${COLOR[kind]} gl_FragColor=vec4(oc,clamp(ro+H.g*.2,0.,1.),0.,1.);`);
  rd.setRenderTarget(prev); H.dispose(); q.geometry.dispose(); }; draw(); BAKES.push(draw); return { map: C.texture, normalMap: M.texture, orm: R.texture };
}

// ---------- bentuk batu ----------
const hs = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Noise halus tiga dimensi, 0..1. */
function n3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hs(X, Y, Z), hs(X + 1, Y, Z), u), l(hs(X, Y + 1, Z), hs(X + 1, Y + 1, Z), u), v), l(l(hs(X, Y, Z + 1), hs(X + 1, Y, Z + 1), u), l(hs(X, Y + 1, Z + 1), hs(X + 1, Y + 1, Z + 1), u), v), w);
}
/** Normal halus dari posisi: titik yang berimpit dirata-rata, walau UV-nya beda. */
function smooth(g) {
  const p = g.attributes.position, I = g.index.array, key = new Map(), id = new Int32Array(p.count); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 5e3)},${Math.round(p.getY(i) * 5e3)},${Math.round(p.getZ(i) * 5e3)}`; if (!key.has(k)) key.set(k, key.size); id[i] = key.get(k); }
  const S = new Float32Array(key.size * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(p, I[i]); b.fromBufferAttribute(p, I[i + 1]).sub(a); c.fromBufferAttribute(p, I[i + 2]).sub(a); b.cross(c); for (let h = 0; h < 3; h++) { const o = id[I[i + h]] * 3; S[o] += b.x; S[o + 1] += b.y; S[o + 2] += b.z; } }
  const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { a.fromArray(S, id[i] * 3).normalize(); n.setXYZ(i, a.x, a.y, a.z); } return g;
}
/**
 * Balok batu pahat: rusuk tumpul dan gompal, permukaan tidak rata, tiap balok berbeda.
 * seg = kerapatan titik per meter, r = tumpulnya rusuk, rough = tinggi rendah permukaan, bend = fungsi pembengkok (untuk batu lengkung).
 */
export function hewn(w, h, d, { seg = 9, r = 0.03, rough = 0.022, chip = 1, uv = 0.42, bend } = {}) {
  const H = [w / 2, h / 2, d / 2], c = H.map((v) => Math.min(8, Math.max(3, Math.round(v * 2 * seg)))), g = new THREE.BoxGeometry(w, h, d, ...c), p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, R = Math.min(r, H[0] * 0.45, H[1] * 0.45, H[2] * 0.45), ox = rnd() * 60, oy = rnd() * 60, oz = rnd() * 60, col = new Float32Array(p.count * 3), v = [0, 0, 0], q = [0, 0, 0], tu = rnd(), tv = rnd(), flip = rnd() < 0.5;
  for (let i = 0; i < p.count; i++) {
    let l = 0; const N = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    for (let a = 0; a < 3; a++) { // baris titik terluar dirapatkan ke rusuk, supaya tumpulnya sempit
      const k = Math.round(((p.getComponent(i, a) + H[a]) / (2 * H[a])) * c[a]), I = H[a] - R; v[a] = k === 0 ? -H[a] : k === c[a] ? H[a] : -I + ((k - 1) / (c[a] - 2)) * 2 * I; const m = Math.max(-I, Math.min(I, v[a])); q[a] = v[a] - m; v[a] = m; l += q[a] * q[a];
    }
    l = Math.sqrt(l) || 1; const edge = l > R * 1.05, x = v[0] + ox, y = v[1] + oy, z = v[2] + oz, a = n3(x * 3.1, y * 3.1, z * 3.1) - 0.5, b = n3(x * 8.3, y * 8.3, z * 8.3) - 0.5, e = edge ? Math.max(0, n3(x * 5.2 + 9, y * 5.2, z * 5.2) - 0.52) * chip : 0, k = R * (1 - e * 2.6) + (a * 1.3 + b * 0.6) * rough;
    for (let s = 0; s < 3; s++) v[s] += (q[s] / l) * k; const [X, Y] = N[1] > 0.5 ? [v[0], v[2]] : N[0] > 0.5 ? [v[2], v[1]] : [v[0], v[1]]; t.setXY(i, (flip ? Y : X) * uv + tu, (flip ? X : Y) * uv + tv);
    const s = (edge ? 0.74 - e * 0.5 : 1) * (0.9 + a * 0.5); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = s; if (bend) bend(v); p.setXYZ(i, v[0], v[1], v[2]);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.clearGroups(); return smooth(g);
}
/** Batu lepas tak beraturan. */
export function boulder(s) {
  const g = new THREE.SphereGeometry(1, 12, 8), p = g.attributes.position, t = g.attributes.uv, o = rnd() * 90, col = new Float32Array(p.count * 3), sq = rr(0.55, 0.8);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = s * (0.62 + n3(x * 1.4 + o, y * 1.4, z * 1.4) * 0.75 + n3(x * 4 + o, y * 4, z * 4) * 0.16), c = 0.6 + 0.4 * Math.max(0, y); p.setXYZ(i, x * k, y * k * sq, z * k); t.setXY(i, x * k * 0.6 + z * k * 0.4 + o, y * k * 0.6 + z * k * 0.3); col.fill(c, i * 3, i * 3 + 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return smooth(g);
}
