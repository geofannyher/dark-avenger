import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, rr, pick, wallSurface, plankSurface, mosaicSurface, desertFloor, bannerTex, frondTex, twigTex, flowTex } from './textures.js';
import { R, ROAD_W, PLAT, PLAT_W, END, GATE, DIRS, DIAG, H2, DRUM, POOL, PORCH, STAIR, RAMP, BRIDGE_W, PILLARS, COLUMNS, POSTS } from './map.js';
import { NOISE, G, weather, cloth } from './shade.js';
export { DIRS };

/** Collects world-UV'd geometry per material, merged into one mesh each. */
export class Batch {
  constructor() { this.g = []; this.o = null; }
  add(geo, col, x = 0, y = 0, z = 0, ry = 0, uvScale = null) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (uvScale) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale[0], uv.getY(i) * uvScale[1]); }
    g.rotateY(ry); g.translate(x, y, z); if (this.o) g.applyMatrix4(this.o);
    const n = g.attributes.position.count, c = new Float32Array(n * 3), k = new THREE.Color(col);
    for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    for (const q of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(q)) g.deleteAttribute(q);
    this.g.push(g);
  }
  box(w, h, d, col, x, y, z, ry = 0, rx = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, s = 0.25;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], ox = rnd(), oy = rnd();
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, uv.getX(f * 4 + i) * dims[f][0] * s + ox, uv.getY(f * 4 + i) * dims[f][1] * s + oy);
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); this.add(g, col, x, y, z, ry);
  }
  /** Balok kayu dari titik a ke b. */
  beam(a, b, w, col, h = w) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.BoxGeometry(w, h, L), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.12 + 0.3, uv.getY(i) * 0.12); for (const f of [0, 1, 2, 3]) for (let i = 0; i < 4; i++) { const q = f * 4 + i, lng = f < 2 ? uv.getX(q) : uv.getY(q), sh = f < 2 ? uv.getY(q) : uv.getX(q); uv.setXY(q, sh, lng * L * 2); } g.applyMatrix4(new THREE.Matrix4().lookAt(B, A, new THREE.Vector3(0, 1, 0.001))); const m = A.add(B).multiplyScalar(0.5); this.add(g, col, m.x, m.y, m.z); }
  mesh(mat, cast = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
}

/**
 * Api: satu bidang yang selalu menghadap kamera. Bentuknya noise berlapis yang naik dan saling menyeret, warnanya mengikuti panas,
 * ditambah asap tipis, bara melayang, dan pendar. Nilainya di atas 1 supaya ditangkap bloom. blue = api biru pucat.
 */
export const flameMat = (blue = false) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { t: { value: 0 } },
  vertexShader: `varying vec2 vU; varying float vS; void main(){ vec4 o=modelMatrix*vec4(0.,0.,0.,1.); vS=fract(sin(dot(o.xz,vec2(12.98,78.23)))*437.5)*40.; vU=vec2(position.x*2.2,(position.y+.5)*2.9-.35);
    vec4 m=viewMatrix*o; float s=length(modelMatrix[0].xyz); vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); up=normalize(mix(up,vec3(0.,1.,0.),.35)); vec3 rt=normalize(cross(up,vec3(0.,0.,1.)));
    m.xyz+=(rt*vU.x+up*vU.y)*s*.82; gl_Position=projectionMatrix*m; }`,
  fragmentShader: `uniform float t; varying vec2 vU; varying float vS; ${NOISE}
    float fb(vec2 p){ float v=0.,a=.5; for(int i=0;i<3;i++){ v+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=.5; } return v; }
    void main(){ float T=t*1.15+vS,x=vU.x,y=vU.y,Y=max(y,0.); vec3 c=vec3(0.); float a=0.,sm=0.;
      if(abs(x)<.62+.12*Y&&y<2.1){
      vec2 w=vec2(fb(vec2(x*1.7,y*1.5-T*1.3)+vS)-.47,fb(vec2(x*1.9+9.,y*1.6-T*1.6)+vS)-.47);
      float sw=(n(vec2(T*.9,vS))-.5)*.5; float X=x+w.x*(.25+Y*.95)-sw*Y*Y*.45;
      float f=fb(vec2(X*3.4,y*1.75-T*2.5)+w*1.3),r=1.-abs(2.*n(vec2(X*5.2+w.y*2.,y*2.1-T*3.1))-1.);
      float hgt=1.25+.5*(n(vec2(T*1.7,vS+5.))-.5),k=Y/hgt,wd=max(.02,.36*smoothstep(-.16,.12,y)*(1.-.62*k)+.02);
      float d=1.-abs(X)/wd; d=d*.85+(f-.5)*(1.1+2.6*k)-k*k*1.05+.12; d*=smoothstep(-.14,.03,y)*(1.-smoothstep(1.5,1.9,y));
      a=smoothstep(.02,.55,d); float heat=clamp(d*1.05,0.,1.)*(1.06-.5*k)*(.62+.5*r);
      c=vec3(1.9,.34,.035)*smoothstep(.0,.35,heat)+vec3(1.3,1.05,.12)*smoothstep(.28,.78,heat)+vec3(.8,1.,.75)*smoothstep(.74,1.05,heat);
      c*=a; c+=vec3(.05,.12,.5)*(1.-smoothstep(-.05,.1,y))*(1.-smoothstep(.0,.3,abs(x)))*a*.8;
      if(y>.55) sm=smoothstep(.45,.85,n(vec2(x*2.4-sw*Y,y*1.5-T*.9)+w*2.))*smoothstep(.55,1.3,y)*(1.-smoothstep(1.4,2.1,y))*(1.-smoothstep(.1,.6,abs(x-sw*Y*.5))); }
      for(int i=0;i<5;i++){ float q=float(i),s=h(vec2(q,vS)),u=fract(T*(.22+.2*s)+s*7.),g=h(vec2(floor(T*(.22+.2*s)+s*7.),q)); vec2 e=vec2((g-.5)*.5+sin(u*7.+q*2.)*.16*u+(g-.5)*u*.9,u*2.3); float b=length((vU-e)*vec2(1.,.7)); c+=vec3(2.8,.95,.16)*(1.-smoothstep(.0,.022,b))*(1.-u)*smoothstep(0.,.1,u); }
      float gl=exp(-dot(vec2(x,y-.38),vec2(x,(y-.38)*.7))*4.2)*(1.-smoothstep(.55,1.1,abs(x))); c+=vec3(.42,.13,.02)*gl*.5*(.85+.3*n(vec2(T*4.,1.)));
      ${blue ? 'c=vec3(c.b*.7+c.g*.3,c.g*.8+c.r*.16,c.r*1.1+c.b);' : ''}
      gl_FragColor=vec4(c,clamp(a*.55+sm*.2,0.,1.)); }`,
});

const V3 = THREE.Vector3, V2 = THREE.Vector2;
const SAND = '#cfa468', LIGHT = '#c4ab84', STONE = '#c2a87f', DARK = '#8f7753', RED = '#8e3323', TEAL = '#5f7f78', GOLD = '#c9963c', BRONZE = '#7d6230', WOOD = '#a88058';
const at = (t, d, s = 0) => [Math.sin(t) * d + Math.cos(t) * s, Math.cos(t) * d - Math.sin(t) * s];
const fbm = (x, z) => { let v = 0, a = 0.5; for (let i = 0; i < 4; i++) { v += a * (Math.sin(x * 1.3 + Math.sin(z * 0.9 + i)) * Math.cos(z * 1.1 - Math.sin(x * 0.7 + i * 2)) * 0.5 + 0.5); x = x * 1.9 + 3.1; z = z * 1.9 - 1.7; a *= 0.5; } return v; }, sm = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Topeng dan tinggi pasir: rata di tempat bertarung, menumpuk di kaki dinding, jadi bukit di luar. */
function sandHeight(x, z) {
  const r = Math.hypot(x, z), road = Math.min(Math.abs(x), Math.abs(z)), along = Math.max(Math.abs(x), Math.abs(z)), lane = along < END + 3 ? sm(ROAD_W + 0.4, ROAD_W + 5, road - (along > PLAT - 1 ? PLAT_W - ROAD_W : 0)) : 1, n = fbm(x * 0.09, z * 0.09);
  if (r < R + 1) return 0.55 * sm(24.6, 27, r) * lane * (0.3 + n);
  return lane * (0.4 + sm(R + 4, 62, r) * (2 + n * 13) * (1 - sm(2, 8, z) * 0.95)) - 0.02 * (1 - lane);
}

/** Pohon kering bercabang fraktal. */
function tree(B, F, x, y, z, s) {
  const go = (p, d, l, r, n) => {
    const q = p.clone().addScaledVector(d, l), g = new THREE.CylinderGeometry(r * 0.68, r, l * 1.04, n > 3 ? 7 : 4, 1, true); g.applyMatrix4(new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d), new V3(1, 1, 1))); B.add(g, '#8d7350');
    if (n <= 2 && F) for (let i = 0; i < 2; i++) { const g2 = new THREE.PlaneGeometry(1.1 * s, 1.1 * s).translate(0, 0.35 * s, 0).rotateX(rr(-0.8, 0.8)).rotateY(rr(0, 6.28)); F.add(g2, pick(['#ffffff', '#e8e0b0', '#d8d8a0']), q.x, q.y, q.z); }
    if (n <= 1) return; const k = n > 4 ? 3 : 2, tw = rr(0, 6.28); for (let i = 0; i < k; i++) { const ax = new V3(Math.cos(tw + (i * 6.283) / k), 0, Math.sin(tw + (i * 6.283) / k)), e = d.clone().applyAxisAngle(ax, rr(0.35, 0.72)); e.y += 0.1; go(q, e.normalize(), l * rr(0.68, 0.82), r * 0.66, n - 1); }
  };
  go(new V3(x, y, z), new V3(rr(-0.15, 0.15), 1, rr(-0.15, 0.15)).normalize(), 1.7 * s, 0.24 * s, 6);
}
function palm(B, F, x, y, z, h) {
  const lean = rr(-0.22, 0.22), ly = rr(0, 6.28); let px = x, pz = z; const n = 9;
  for (let i = 0; i < n; i++) { const k = i / n; B.add(new THREE.CylinderGeometry(0.2 - k * 0.06, 0.25 - k * 0.06, h / n + 0.05, 7, 1, true), i % 2 ? '#8a6c44' : '#9c7c50', px, y + (i + 0.5) * (h / n), pz, i); px += Math.cos(ly) * lean * k * 0.7; pz += Math.sin(ly) * lean * k * 0.7; }
  for (let i = 0; i < 13; i++) { const L = rr(2.5, 3.4), g = new THREE.PlaneGeometry(L, 1.3, 7, 2).translate(L / 2, 0, 0).rotateX(-Math.PI / 2), p = g.attributes.position, up = rr(0.1, 0.75); for (let q = 0; q < p.count; q++) { const k = p.getX(q) / L; p.setY(q, k * up * L * 0.8 - k * k * L * (0.55 + up * 0.4) - Math.abs(p.getZ(q)) * 0.35); } g.computeVertexNormals(); F.add(g, pick(['#ffffff', '#e6dfa8', '#cfd0a0']), px, y + h, pz, (i / 13) * 6.283 + rr(-0.2, 0.2)); }
}
/** Elang perunggu bersayap terbuka di tepi atap. */
function eagle(B, x, y, z, ry) {
  const q = new Batch(); q.add(new THREE.SphereGeometry(0.3, 10, 8).scale(0.75, 1.15, 0.8), GOLD, 0, 0.55, 0); q.add(new THREE.SphereGeometry(0.16, 8, 6), GOLD, 0, 1.0, 0.1); q.add(new THREE.ConeGeometry(0.07, 0.24, 5).rotateX(Math.PI / 2), BRONZE, 0, 0.98, 0.3); q.add(new THREE.ConeGeometry(0.2, 0.55, 5).rotateX(Math.PI), BRONZE, 0, 0.12, -0.12);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = 0.25 + i * 0.17, l = 1.25 - i * 0.09; q.add(new THREE.ConeGeometry(0.1, l, 4).scale(1, 1, 0.3).translate(0, l / 2, 0).rotateZ(-s * a), i % 2 ? GOLD : BRONZE, s * (0.16 + i * 0.05), 0.72 - i * 0.05, -0.05 - i * 0.012); }
  const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); for (const g of q.g) { g.applyMatrix4(m); B.g.push(g); }
}

export function buildArena(scene) {
  const root = new THREE.Group(); scene.add(root); const add = (m) => (root.add(m), m);
  const wall = wallSurface(['#c4b192', '#b3a081', '#d0be9f', '#a69373']), wood = plankSurface(), mos = mosaicSurface(), fl = desertFloor(R + 1.2, DRUM);
  const std = (s, o = {}) => new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 0.9, metalness: 0, vertexColors: true, ...o });
  const pale = new THREE.Color(1.5, 1.46, 1.4), stoneM = weather(std(wall, { color: pale }), { dust: 0.75 }), roofM = weather(std(wall, { color: pale }), { dust: 0.6, roof: true }), woodM = weather(std(wood, { roughness: 0.82, color: new THREE.Color(1.5, 1.45, 1.4) }), { dust: 0.35 });
  const bronzeM = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.75, envMapIntensity: 1.6, side: THREE.DoubleSide }), { dust: 0.3, roof: true }), goldM = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.8, envMapIntensity: 1.8 }), { dust: 0.2 });
  const cl = () => new THREE.MeshStandardMaterial({ map: ban, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.92 }), ban = bannerTex(), clothM = cloth(cl()), clothR = cloth(cl(), true), palmM = weather(new THREE.MeshStandardMaterial({ map: frondTex(), vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }), { sway: 0.05 }), leafM = weather(new THREE.MeshStandardMaterial({ map: twigTex(), vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), { sway: 0.03 });
  const S = new Batch(), T = new Batch(), W = new Batch(), M = new Batch(), DM = new Batch(), C = new Batch(), PF = new Batch(), LF = new Batch(), far = new Batch(), FL = new Batch();
  const tileM = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), { dust: 0.7 });
  // batu halus tanpa pola bata: tiang, bibir, ubin, plester merah
  const TP = new Batch(), TC = new Batch(), tileR = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), { dust: 0.6, roof: true }), plain = (B) => (B === S ? FL : B === T ? TP : B), sbox = S.box;
  S.box = (w, h, d, col, ...a) => ([LIGHT, RED, DARK].includes(col) ? FL.box(w, h, d, col, ...a) : sbox.call(S, w, h, d, col, ...a));
  const flow = flowTex(), warm = flameMat(), flames = [];
  const flame = (x, y, z, s) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), warm); f.position.set(x, y, z); f.scale.setScalar(s); f.renderOrder = 4; flames.push(add(f)); };
  const bowl = (x, y, z, s = 1) => { M.add(new THREE.SphereGeometry(0.42 * s, 14, 6, 0, 6.3, Math.PI / 2, Math.PI / 2), BRONZE, x, y + 0.38 * s, z); M.add(new THREE.TorusGeometry(0.42 * s, 0.05 * s, 6, 18).rotateX(Math.PI / 2), GOLD, x, y + 0.38 * s, z); flame(x, y + 0.26 * s, z, 0.95 * s); };
  const lathe = (B, pts, n, col, x, y, z, ry = 0, uv = [4, 1]) => plain(B).add(new THREE.LatheGeometry(pts.map((p) => new V2(...p)), n), col, x, y, z, ry, uv);
  /** Tiang beralur dengan alas dan kepala. */
  const column = (B, x, y, z, r, h, lo, hi, cap = LIGHT) => { B = plain(B);
    const g = (y0, h0, col) => { const q = new THREE.CylinderGeometry(r * 0.9, r, h0, 24, 1, true), p = q.attributes.position; for (let i = 0; i < p.count; i++) if (i % 2) { p.setX(i, p.getX(i) * 0.91); p.setZ(i, p.getZ(i) * 0.91); } q.computeVertexNormals(); B.add(q, col, x, y + y0 + h0 / 2, z, 0, [1.5, h0 * 0.3]); };
    B.box(r * 2.7, 0.16, r * 2.7, cap, x, y + 0.08, z, Math.atan2(x, z)); lathe(B, [[r * 1.25, 0], [r * 1.32, 0.09], [r * 1.18, 0.17], [r * 1.06, 0.2], [r * 1.1, 0.27], [r, 0.31]], 18, cap, x, y + 0.16, z);
    const s = h * 0.4; g(0.45, s - 0.45, lo); lathe(B, [[r, 0], [r * 1.1, 0.04], [r * 1.1, 0.1], [r, 0.14]], 18, cap, x, y + s - 0.05, z); g(s, h - s - 0.45, hi); lathe(B, [[r * 0.9, 0], [r * 1.05, 0.05], [r * 0.95, 0.12], [r * 1.35, 0.32]], 18, cap, x, y + h - 0.48, z); B.box(r * 2.9, 0.16, r * 2.9, cap, x, y + h - 0.08, z, Math.atan2(x, z));
  };
  const banner = (x, y, z, ry, w, h, col, bend = 0.12) => { const g = new THREE.PlaneGeometry(w, h, 6, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w) * 9) * bend * (0.5 - p.getY(i) / h)); g.computeVertexNormals(); C.add(g, col, x, y - h / 2, z, ry); };
  /** Kain menjuntai di antara dua titik. */
  const swag = (a, b, sag, h, col, B = C) => { const g = new THREE.PlaneGeometry(1, 1, 12, 5), p = g.attributes.position, uv = g.attributes.uv, dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz); for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i), k = 4 * u * (1 - u); p.setXYZ(i, a[0] + dx * u + (dz / L) * Math.sin(v * 6 + u * 9) * 0.07, a[1] + (b[1] - a[1]) * u - sag * k - v * h * (0.55 + 0.6 * k), a[2] + dz * u - (dx / L) * Math.sin(v * 6 + u * 9) * 0.07); uv.setXY(i, 0.14 + u * 0.7, 0.96 - v * 0.2); } g.computeVertexNormals(); B.add(g, col, 0, 0, 0); };
  const BLUE = '#4a78a8', CRIM = '#b8382c';

  // ---------- tanah: satu lembar pasir yang tingginya mengikuti topeng ----------
  const gg = new THREE.PlaneGeometry(170, 170, 210, 210).rotateX(-Math.PI / 2), gp = gg.attributes.position, gu = gg.attributes.uv, half = R + 1.2;
  for (let i = 0; i < gp.count; i++) { let x = gp.getX(i), z = gp.getZ(i); const k = 0.45 + 0.55 * Math.min(1, Math.hypot(x, z) / 85); x *= k; z *= k; gp.setXYZ(i, x, sandHeight(x, z), z); gu.setXY(i, x / (half * 2) + 0.5, 0.5 - z / (half * 2)); } gg.computeVertexNormals();
  const ground = add(new THREE.Mesh(gg, weather(new THREE.MeshStandardMaterial({ map: fl.map, normalMap: fl.normalMap, normalScale: new V2(0.9, 0.9), roughness: 0.95, color: '#d6c8b4' }), { sand: fl.mask }))); ground.receiveShadow = true; ground.renderOrder = 1; // sesudah bangunan, supaya yang tertutup tidak dihitung

  // ---------- paviliun tengah ----------
  lathe(S, [[DRUM + 0.5, 0], [DRUM + 0.5, 0.28], [DRUM + 0.15, 0.36], [DRUM - 0.3, 0.42]], 64, STONE, 0, 0, 0, 0, [20, 1]);
  FL.add(new THREE.CylinderGeometry(DRUM - 0.35, DRUM - 0.3, 2.1, 64, 1, true), RED, 0, 1.45, 0, 0, [10, 0.6]);
  lathe(S, [[DRUM - 0.35, 0], [DRUM - 0.1, 0.1], [DRUM - 0.02, 0.22], [DRUM + 0.12, 0.3], [DRUM + 0.12, 0.52], [DRUM + 0.04, 0.56], [DRUM - 0.2, 0.565]], 64, LIGHT, 0, 2.44, 0, 0, [20, 0.5]);
  for (let i = 0; i < 24; i++) { const t = ((i + 0.5) / 24) * 6.283, [x, z] = at(t, DRUM - 0.3); if (Math.min(Math.abs(x), Math.abs(z)) < STAIR.w) continue; if (i % 3 === 1) { S.box(1.5, 1.35, 0.2, STONE, x, 1.4, z, t); S.box(1.15, 1, 0.26, DARK, x, 1.4, z, t); M.add(new THREE.TorusGeometry(0.3, 0.05, 6, 20), BRONZE, x * 1.027, 1.4, z * 1.027, t); } else lathe(S, [[0.2, 0], [0.2, 2.02]], 10, '#a6402c', x, 0.42, z); }
  const top = add(new THREE.Mesh(new THREE.CircleGeometry(DRUM - 0.12, 64), weather(std(mos, { vertexColors: false, roughness: 0.6 }), { dust: 0.45 }))); top.rotation.x = -Math.PI / 2; top.position.y = H2 + 0.006; top.receiveShadow = true;
  COLUMNS.forEach((p, i) => { column(T, p.x, H2, p.z, 0.34, 4.7, '#d9ccb2', i % 2 ? RED : '#9c3c2a'); const q = COLUMNS[(i + 1) % 8], y = H2 + 4.45; swag([p.x, y, p.z], [q.x, y, q.z], 0.55, 1, i % 2 ? CRIM : BLUE, TC); });
  { const y = H2 + 4.65; lathe(T, [[4.72, 0], [5.95, 0], [5.95, 0.22], [6.1, 0.28], [6.1, 0.62], [6.35, 0.78], [6.35, 0.95], [5.5, 1.02], [4.72, 1.02], [4.72, 0]], 64, LIGHT, 0, y, 0, 0, [18, 1]);
    for (let i = 0; i < 32; i++) { const [x, z] = at((i / 32) * 6.283, 6.2); T.box(0.34, 0.2, 0.26, STONE, x, y + 0.68, z, (i / 32) * 6.283); }
    const prof = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 0.5; prof.push([Math.max(0.02, Math.cos(a) * 5.35), Math.sin(a) * 2.75]); } lathe(DM, prof, 48, '#6b5a30', 0, y + 1, 0); lathe(DM, prof.map(([a, b]) => [a - 0.06, b - 0.06]), 32, '#3a3222', 0, y + 1, 0);
    for (let i = 0; i < 16; i++) { const t = (i / 16) * 6.283, pts = prof.map(([a, b]) => { const [x, z] = at(t, a + 0.03); return new V3(x, y + 1 + b + 0.02, z); }); DM.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.085, 5), GOLD); }
    lathe(DM, [[0.75, 0], [0.8, 0.12], [0.5, 0.25], [0.32, 0.5], [0.44, 0.75], [0.3, 1], [0.05, 1.35]], 16, GOLD, 0, y + 3.7, 0); for (const t of [0.39, 1.96, 3.53, 5.1]) { const [x, z] = at(t, 6); eagle(DM, x, y + 0.95, z, t); } }
  // altar guci
  lathe(T, [[0.95, 0], [0.95, 0.18], [0.78, 0.26], [0.72, 0.7], [0.86, 0.82], [0.86, 0.95], [0, 0.96]], 24, STONE, 0, H2, 0); lathe(M, [[0.16, 0], [0.26, 0.05], [0.14, 0.14], [0.4, 0.42], [0.46, 0.62], [0.3, 0.84], [0.34, 0.94]], 20, BRONZE, 0, H2 + 0.95, 0); flame(0, H2 + 1.75, 0, 1.05);
  // tangga batu ke empat jalan
  for (let q = 0; q < 4; q++) { const t = (q * Math.PI) / 2, n = 10, L = STAIR.to - STAIR.from; for (let i = 0; i < n; i++) { const h = H2 * (1 - i / n), [x, z] = at(t, STAIR.from + ((i + 0.5) * L) / n); S.box(STAIR.w * 2, h, L / n + 0.02, i % 2 ? '#cdb68e' : '#c2ab84', x, h / 2 - 0.14, z, t); }
    for (const s of [-1, 1]) { const [ax, az] = at(t, STAIR.from + 0.2, s * (STAIR.w + 0.12)), [bx, bz] = at(t, STAIR.to + 0.1, s * (STAIR.w + 0.12)); S.beam([ax, H2 - 0.02, az], [bx, 0.1, bz], 0.3, LIGHT, 0.34); const [x, z] = at(t, STAIR.from + 0.02, s * (STAIR.w + 0.45)); bowl(x, H2 + 0.02, z, 0.8); } }

  // ---------- empat pelataran lantai dua, jembatan, tanjakan ----------
  DIAG.forEach((t, k) => {
    const p = (d, s, y) => { const [x, z] = at(t, d, s); return [x, y, z]; }, bx = (B, w, h, d, col, D0, s, y, rx, rz) => { const [x, , z] = p(D0, s, 0); B.box(w, h, d, col, x, y, z, t, rx, rz); }, H = PORCH.h, D0 = PORCH.d, col = k % 2 ? CRIM : BLUE;
    bx(S, H * 2 + 0.3, 0.4, H * 2 + 0.3, DARK, D0, 0, 0.2); bx(S, H * 2 - 0.2, 2.3, H * 2 - 0.2, STONE, D0, 0, 1.5); bx(S, H * 2 + 0.16, 0.2, H * 2 + 0.16, DARK, D0, 0, 2.62); bx(S, H * 2, 0.32, H * 2, LIGHT, D0, 0, H2 - 0.16);
    for (const s of [-1, 0, 1]) for (const e of [-1, 1]) { bx(S, 0.6, 2.2, 0.2, '#ccb68f', D0 + e * (H - 0.08), s * 2.6, 1.45); bx(S, 0.2, 2.2, 0.6, '#ccb68f', D0 + s * 2.6, e * (H - 0.08), 1.45); }
    for (const s of [-1.3, 1.3]) { bx(S, 1.5, 1.5, 0.12, RED, D0 - H + 0.06, s * 1.02, 1.4); }
    // ubin warna di lantai atas
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) bx(FL, 1.18, 0.05, 1.18, (i + j) % 2 ? '#cfba94' : Math.abs(i) + Math.abs(j) === 2 ? '#8f4a36' : i || j ? '#b7a17a' : '#4e6b80', D0 + i * 1.22, j * 1.22, H2 - 0.012);
    // atap kecil di atas tiang batu dengan buah pinus emas
    POSTS.slice(k * 2, k * 2 + 2).forEach((o) => { column(S, o.x, 0, o.z, 0.36, 6.4, LIGHT, '#cdb68e'); }); bx(S, 6.6, 0.3, 1.5, TEAL, D0 + H + 0.55, 0, 6.55); bx(S, 7, 0.14, 1.85, '#7a958c', D0 + H + 0.55, 0, 6.76);
    for (const s of [-2.8, 2.8]) { const [x, , z] = p(D0 + H + 0.55, s, 0); lathe(M, [[0.24, 0], [0.28, 0.1], [0.14, 0.2], [0.34, 0.36], [0.42, 0.62], [0.3, 0.95], [0.03, 1.2]], 9, GOLD, x, 6.82, z); } { const [x, , z] = p(D0 + H - 0.05, 0, 0); banner(x, 6.4, z, t + Math.PI, 1.5, 3, col); }
    // pagar silang
    const rail = (a, b) => { const n = 3, y0 = H2 + 0.04, y1 = H2 + 0.9, P = (i) => [a[0] + ((b[0] - a[0]) * i) / n, a[2] + ((b[2] - a[2]) * i) / n]; for (let i = 0; i <= n; i++) { const [x, z] = P(i); W.box(0.17, 1.05, 0.17, WOOD, x, H2 + 0.52, z, t); M.add(new THREE.SphereGeometry(0.13, 8, 6), GOLD, x, H2 + 1.12, z); if (i === n) break; const [X, Z] = P(i + 1); W.beam([x, y1, z], [X, y1, Z], 0.11, WOOD); W.beam([x, y0 + 0.08, z], [X, y0 + 0.08, Z], 0.09, WOOD); W.beam([x, y0, z], [X, y1, Z], 0.07, WOOD); W.beam([x, y1, z], [X, y0, Z], 0.07, WOOD); if (i !== 1) swag([x, y1 + 0.08, z], [X, y1 + 0.08, Z], 0.12, 0.5, col); } };
    rail(p(D0 + H - 0.12, -H + 0.12), p(D0 + H - 0.12, H - 0.12)); rail(p(D0 - H + 0.12, -H + 0.12), p(D0 + H - 0.12, -H + 0.12));
    // jembatan papan ke paviliun
    for (const s of [-1, 1]) { W.beam(p(5.9, s * 1.05, H2 - 0.24), p(13.3, s * 1.05, H2 - 0.24), 0.22, '#7d5c3c', 0.28); W.beam(p(8.4, s * 1.05, 0), p(8.4, s * 1.05, H2 - 0.3), 0.2, '#7d5c3c'); W.beam(p(11.1, s * 1.05, 0), p(11.1, s * 1.05, H2 - 0.3), 0.2, '#7d5c3c'); W.beam(p(8.4, s * 1.05, 1.1), p(11.1, s * 1.05, H2 - 0.4), 0.13, '#6d4f33'); }
    for (let i = 0; i < 17; i++) { const [x, , z] = p(6.05 + i * 0.44, rr(-0.05, 0.05), 0); W.box(BRIDGE_W * 2 + rr(-0.1, 0.16), 0.09, 0.4, pick([WOOD, '#94704a', '#b48c62', '#866242']), x, H2 - 0.05, z, t + rr(-0.02, 0.02)); }
    // tanjakan papan ke tanah
    const L = RAMP.to - RAMP.from, sl = Math.atan2(H2, L); for (const s of [-1, 1]) W.beam(p(RAMP.d + s * 1.1, RAMP.from - 0.1, H2 - 0.2), p(RAMP.d + s * 1.1, RAMP.to, -0.12), 0.2, '#7d5c3c', 0.24);
    for (let i = 0; i < 16; i++) { const f = (i + 0.5) / 16, [x, , z] = p(RAMP.d, RAMP.from + L * f, 0); W.box(RAMP.w * 2, 0.09, L / 16 / Math.cos(sl) - 0.03, pick([WOOD, '#94704a', '#b48c62']), x, H2 * (1 - f) - 0.05, z, t + Math.PI / 2, sl); if (i % 2) W.box(RAMP.w * 2 - 0.2, 0.05, 0.07, '#6d4f33', x, H2 * (1 - f) + 0.02, z, t + Math.PI / 2, sl); }
    for (const f of [0.3, 0.62]) for (const s of [-1, 1]) W.beam(p(RAMP.d + s, RAMP.from + L * f, 0), p(RAMP.d + s, RAMP.from + L * f, H2 * (1 - f) - 0.15), 0.18, '#7d5c3c');
    { const [x, , z] = p(D0 + 2.75, 2.75, 0); bowl(x, H2 + 0.02, z, 0.95); }
  });
  // tiang batu besar di lantai bawah
  PILLARS.forEach((p, i) => { S.box(2, 0.3, 2, STONE, p.x, 0.15, p.z, 0.4); column(S, p.x, 0.25, p.z, 0.66, i % 2 ? 4.4 : 3.6, RED, LIGHT); if (i % 2) bowl(p.x, 4.6, p.z, 1.2); else { S.add(new THREE.DodecahedronGeometry(0.6, 0), LIGHT, p.x + 0.2, 3.9, p.z); } const t = Math.atan2(p.x, p.z); banner(p.x - Math.sin(t) * 0.75, 3.3, p.z - Math.cos(t) * 0.75, t + Math.PI, 1, 2.1, i < 2 ? BLUE : CRIM); });

  // ---------- kolam: pantulan, arus dari peta aliran, riak di kaki petarung ----------
  const water = new THREE.ShaderMaterial({ uniforms: { ...G, tR: { value: null }, tF: { value: flow }, uM: { value: new THREE.Matrix4() }, uOn: { value: 0 }, uP: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -9, 0, 0)) } }, vertexShader: 'uniform mat4 uM; varying vec3 w; varying vec4 q; varying vec2 u; void main(){ u=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; q=uM*p; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `uniform sampler2D tR,tF; uniform float uT,uOn; uniform vec4 uP[8]; uniform vec3 uSun,uHaze; varying vec3 w; varying vec4 q; varying vec2 u; ${NOISE}
      float hgt(vec2 p){ return n(p*2.2)*.6+n(p*5.1)*.3; }
      void main(){ vec2 fl=(texture2D(tF,w.xz*.09).rg*2.-1.)*.55; float a=fract(uT*.35),b=fract(a+.5),m=abs(a*2.-1.);
        #define H(P) mix(hgt((P)-fl*a),hgt((P)-fl*b+3.7),m)
        float e=.06,h0=H(w.xz),hx=H(w.xz+vec2(e,0.)),hz=H(w.xz+vec2(0.,e)); vec2 g=vec2(hx-h0,hz-h0)/e*.075;
        for(int i=0;i<8;i++){ vec2 d=w.xz-uP[i].xz; float r=length(d); if(uP[i].y<.6&&r<2.2){ float k=(1.-r/2.2)*uP[i].w; g+=d/max(r,.01)*cos(r*13.-uT*11.)*.22*k*k; } }
        vec3 N=normalize(vec3(-g.x,1.,-g.y)),V=normalize(cameraPosition-w); float fr=.04+.96*pow(1.-max(dot(N,V),0.),4.); vec2 s=q.xy/q.w+N.xz*.09;
        vec3 sky=vec3(.34,.3,.24); vec3 rf=mix(sky,texture2D(tR,s).rgb,uOn);
        vec2 t=(w.xz+N.xz*.25)*1.6,c=abs(fract(t)-.5); float gr=(1.-smoothstep(.44,.5,max(c.x,c.y))); vec3 bed=mix(vec3(.02,.07,.085),mix(vec3(.025,.13,.16),vec3(.08,.17,.15),h(floor(t))),gr);
        float ca=pow(1.-abs(h0*2.-1.),6.)*.22; vec3 col=mix(bed+ca*vec3(.5,.45,.3),rf,clamp(fr*1.3+.1,0.,.9)); col+=vec3(1.,.8,.5)*pow(max(dot(reflect(-uSun,N),V),0.),180.)*3.;
        gl_FragColor=vec4(col,1.); }` });
  const pools = DIRS.map(([dx, dz]) => { const ry = Math.atan2(dx, dz), t = ry; for (const s of [-1, 1]) { const [x, z] = at(t, POOL.d, s * (POOL.w + 0.16)); S.box(0.34, 0.16, POOL.l * 2 + 0.66, LIGHT, x, 0.02, z, ry); const [x2, z2] = at(t, POOL.d + s * (POOL.l + 0.16)); S.box(POOL.w * 2, 0.16, 0.34, LIGHT, x2, 0.02, z2, ry); } const m = new THREE.Mesh(new THREE.PlaneGeometry(POOL.w * 2, POOL.l * 2), water); m.rotation.set(-Math.PI / 2, 0, ry, 'YXZ'); const [x, z] = at(t, POOL.d); m.position.set(x, 0.045, z); return add(m); });

  // ---------- dinding stadion: tinggi di utara, rendah di selatan supaya kamera bebas ----------
  const n = 84; for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * 6.283, [x, z] = at(t, 1); if (Math.min(Math.abs(x), Math.abs(z)) * (R + 1) < ROAD_W + 1.4) continue;
    const low = z > 0.35, h = low ? 1.15 : 4.6, w = (6.283 * (R + 1.5)) / n + 0.05, r = R + 0.95, pil = i % 7 === 3; S.box(w, h, 1.1, pick([STONE, '#bda37a', '#c9af86']), x * r, h / 2, z * r, t); S.box(w + 0.02, 0.28, 1.4, LIGHT, x * r, h + 0.1, z * r, t); S.box(w, 0.4, 1.3, DARK, x * r, 0.2, z * r, t);
    if (low) { if (pil) { S.box(0.9, 1.9, 1.5, LIGHT, x * r, 0.95, z * r, t); lathe(M, [[0.24, 0], [0.28, 0.1], [0.14, 0.2], [0.34, 0.36], [0.42, 0.62], [0.3, 0.95], [0.03, 1.2]], 9, GOLD, x * r, 1.95, z * r); } continue; }
    if (pil) { column(S, x * (R + 0.15), 0, z * (R + 0.15), 0.4, 5.4, '#d9ccb2', RED); } else if (i % 7 === 0) banner(x * (R + 0.32), 4.4, z * (R + 0.32), t + Math.PI, 1.7, 3.6, x < 0 ? BLUE : CRIM); else if (i % 7 === 5) { S.box(1.3, 2.2, 0.2, DARK, x * (R + 0.42), 1.8, z * (R + 0.42), t); M.add(new THREE.TorusGeometry(0.42, 0.07, 6, 22), GOLD, x * (R + 0.28), 2, z * (R + 0.28), t); }
    for (let k = 0; k < 5; k++) { const q = R + 2.5 + k * 1.5, hh = 4.7 + k * 0.85; S.box(w * (q / (R + 1.5)) + 0.1, hh, 1.52, k % 2 ? '#b99f78' : '#c4aa82', x * q, hh / 2, z * q, t); } if (i % 14 === 3) { const q = R + 9.6; S.box(3.4, 11.5, 2.2, '#b39a72', x * q, 5.7, z * q, t); S.box(3.9, 0.5, 2.7, LIGHT, x * q, 11.5, z * q, t); banner(x * (q - 1.3), 11, z * (q - 1.3), t + Math.PI, 2.3, 5.4, x < 0 ? BLUE : CRIM); }
  }
  // relung berisi kabut emas menyala
  const mistM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: G.uT, tF: { value: flow } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D tF; uniform float uT; varying vec2 u; ${NOISE}
    void main(){ vec2 f=(texture2D(tF,u*.8+vec2(0.,-uT*.03)).rg*2.-1.)*.4+vec2(0.,.35); float a=fract(uT*.3),b=fract(a+.5),m=abs(a*2.-1.); vec2 p=u*vec2(3.,3.6); float v=mix(n((p-f*a*2.)*1.6)*.6+n((p-f*a*2.)*3.7)*.4,n((p-f*b*2.)*1.6+5.)*.6+n((p-f*b*2.)*3.7+5.)*.4,m);
      float e=smoothstep(0.,.16,u.x)*(1.-smoothstep(.84,1.,u.x))*(1.-smoothstep(.7,1.,u.y)); float k=smoothstep(.2,.85,v+(1.-u.y)*.28); gl_FragColor=vec4(mix(vec3(.5,.13,.02),vec3(1.5,.72,.2),k*k)*(.4+k*.8),e*(.35+k*.6)); }` });
  const mist = (x, y, z, ry, w, h) => { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mistM)); m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.renderOrder = 3; };

  const gates = DIRS.map(([dx, dz], i) => {
    const ry = Math.atan2(dx, dz), low = dz > 0, P = (al, si) => [dx * al + dz * si, dz * al - dx * si];
    for (const s of [-1, 1]) { // dinding jalan dan pelataran start
      const wl = (al, si, w, d, h) => { const [x, z] = P(al, si); S.box(w, h, d, STONE, x, h / 2, z, ry); S.box(w + 0.16, 0.18, d + 0.02, LIGHT, x, h + 0.06, z, ry); }; const h = low || (dx && s * dx < 0) ? 0.75 : 2.4;
      wl((R + PLAT) / 2 + 0.9, s * (ROAD_W + 0.45), 0.7, PLAT - R - 1.2, h); wl((PLAT + END) / 2, s * (PLAT_W + 0.4), 0.7, END - PLAT + 0.6, h); wl(PLAT + 0.3, s * ((ROAD_W + PLAT_W) / 2 + 0.6), PLAT_W - ROAD_W, 0.7, h); const [tx, tz] = P(END - 1, s * (PLAT_W - 0.9)); S.box(0.8, 0.8, 0.8, DARK, tx, 0.4, tz, ry); bowl(tx, 0.8, tz, 1.1);
    }
    for (let q = 0; q < 12; q++) for (let w = -1; w <= 1; w++) if (rnd() < 0.85) { const [x, z] = P(R + 2 + q * 1.6, w * 1.7); FL.box(1.62 + rr(-0.08, 0.06), 0.1, 1.52, pick(['#bfa67c', '#cdb58a', '#ad956c']), x, rr(-0.035, 0), z, ry + rr(-0.05, 0.05)); }
    if (!low) { const [x, z] = P(END + 0.5, 0); S.box(PLAT_W * 2 + 1.4, 1.4, 1.6, LIGHT, x, 5.9, z, ry); for (const s of [-1, 1]) { const [a, b] = P(END + 0.5, s * (PLAT_W - 0.6)); S.box(2.2, 5.4, 1.6, STONE, a, 2.7, b, ry); } const [mx, mz] = P(END + 0.3, 0); mist(mx, 0, mz, ry + Math.PI, 7.4, 5.2); } else { const [x, z] = P(END + 0.3, 0); S.box(PLAT_W * 2 + 1, 0.75, 0.7, STONE, x, 0.37, z, ry); }

    const Gb = new Batch(), Gm = new Batch(), grp = new THREE.Group();
    for (const s of [-1, 1]) { const x = s * (ROAD_W + 0.8); Gb.box(1.7, 0.5, 2.2, DARK, x, 0.25, 0); Gb.box(1.35, 4.4, 1.6, STONE, x, 2.6, 0); Gb.box(1.75, 0.3, 2.1, LIGHT, x, 4.9, 0); for (const q of [-1, 1]) { Gb.add(new THREE.CylinderGeometry(0.22, 0.25, 4, 14), RED, x - s * 0.3, 2.5, q * 0.98, 0, [1, 1]); Gb.box(0.6, 0.2, 0.5, LIGHT, x - s * 0.3, 4.55, q * 0.98); } lathe(Gm, [[0.24, 0], [0.28, 0.1], [0.14, 0.2], [0.34, 0.36], [0.42, 0.62], [0.3, 0.95], [0.03, 1.2]], 9, GOLD, x, 5.9, 0); }
    Gb.box(ROAD_W * 2 + 3.3, 0.7, 1.5, LIGHT, 0, 5.4, 0); Gb.box(ROAD_W * 2 + 0.4, 0.6, 1.1, STONE, 0, 4.78, 0); { const sh = new THREE.Shape([new V2(-4.6, 0), new V2(4.6, 0), new V2(0, 1.7)]), g = new THREE.ExtrudeGeometry(sh, { depth: 1.2, bevelEnabled: false }); Gb.add(g, STONE, 0, 5.75, -0.6, 0, [0.25, 0.25]); Gb.beam([-4.8, 5.75, 0], [0, 7.55, 0], 1.6, TEAL, 0.2); Gb.beam([4.8, 5.75, 0], [0, 7.55, 0], 1.6, TEAL, 0.2); } for (const q of [-0.68, 0.68]) Gm.add(new THREE.TorusGeometry(0.4, 0.07, 6, 22), GOLD, 0, 6.35, q);
    grp.add(Gb.mesh(stoneM), Gm.mesh(goldM));
    const B = new Batch(); for (let q = -4; q <= 4; q++) { B.box(0.13, 4, 0.13, '#5a5048', q * 0.68, 2.15, 0); B.add(new THREE.ConeGeometry(0.13, 0.32, 4).rotateX(Math.PI), '#5a5048', q * 0.68, 0.12, 0); } for (let q = 0; q < 5; q++) B.box(ROAD_W * 2, 0.14, 0.2, '#5a5048', 0, 0.75 + q * 0.75, 0);
    const port = B.mesh(goldM); port.position.y = 3.9; grp.add(port); const [x, z] = P(GATE, 0); grp.position.set(x, 0, z); grp.rotation.y = ry; root.add(grp);
    for (const s of [-1, 1]) { const [fx, fz] = P(GATE - 1.25, s * (ROAD_W + 1.1)); S.box(0.6, 1.1, 0.6, DARK, fx, 0.55, fz, ry); bowl(fx, 1.1, fz, 1); }
    return { x, z, port, y: 3.6, v: 0, open: true, bounced: false };
  });

  // ---------- derek kayu dengan kandang gantung ----------
  const cages = []; const crane = (t, d, h, reach) => {
    const [x, z] = at(t, d), [ex, ez] = at(t, d - reach), [bx, bz] = at(t, d + 2.6), c = '#8a6a48'; for (const s of [-1, 1]) { const [a, b] = at(t, d, s * 0.8); W.beam([a, h - 3.4, b], [x, h, z], 0.3, c); const [a2, b2] = at(t, d - 1.6, s * 0.5); W.beam([a2, h - 2.6, b2], [x, h - 0.2, z], 0.18, c); }
    W.beam([bx, h - 0.35, bz], [ex, h + 0.6, ez], 0.32, c, 0.4); W.beam([x, h + 1.3, z], [ex, h + 0.7, ez], 0.12, c); W.beam([x, h + 1.3, z], [bx, h - 0.2, bz], 0.12, c); W.beam([x, h - 0.4, z], [x, h + 1.4, z], 0.28, c); M.add(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 10).rotateX(Math.PI / 2), BRONZE, x, h + 0.3, z, t);
    const K = new Batch(), L = h - 1.9; K.add(new THREE.CylinderGeometry(0.03, 0.03, L, 5), '#6b5534', 0, -L / 2, 0); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; K.box(0.08, 1.3, 0.08, '#5c4530', Math.cos(a) * 0.55, -L - 0.75, Math.sin(a) * 0.55); } for (const y of [-0.1, -0.75, -1.4]) K.add(new THREE.TorusGeometry(0.56, 0.06, 5, 16).rotateX(Math.PI / 2), '#4c3a28', 0, -L + y, 0); K.add(new THREE.ConeGeometry(0.5, 0.5, 8, 1, true), '#4c3a28', 0, -L + 0.12, 0);
    const m = K.mesh(woodM); m.position.set(ex, h + 0.45, ez); add(m); cages.push(m);
  };
  crane(Math.PI * 0.86, R + 1.6, 8.2, 5.2); crane(-Math.PI * 0.84, R + 1.6, 8.6, 5.6); crane(Math.PI * 0.6, R + 1.6, 7.8, 5);
  // ---------- tumbuhan ----------
  const spot = (d0, d1) => { for (;;) { const t = rnd() * 6.283, d = rr(d0, d1), [x, z] = at(t, d); if (Math.min(Math.abs(x), Math.abs(z)) > 9 && z < 3) return [x, z]; } };
  for (let i = 0; i < 15; i++) { const [x, z] = spot(37, 54); palm(W, PF, x, sandHeight(x, z) - 0.3, z, rr(6, 10)); } for (let i = 0; i < 9; i++) { const [x, z] = spot(37.5, 52); tree(W, i % 3 ? LF : null, x, sandHeight(x, z) - 0.2, z, rr(0.9, 1.5)); }
  for (let i = 0; i < 120; i++) { const t = rnd() * 6.283, d = rnd() < 0.72 ? rr(24.9, 25.9) : rr(20.6, 21.4), [x, z] = at(t, d); if (Math.min(Math.abs(x), Math.abs(z)) < 4.6 || (d < 24 && Math.abs(Math.abs(x) - Math.abs(z)) > 5)) continue; const s = rr(0.45, 1.05), y = sandHeight(x, z); for (let k = 0; k < 3; k++) LF.add(new THREE.PlaneGeometry(s, s).translate(0, s * 0.46, 0), pick(['#ffffff', '#f0e4b0', '#e0d090']), x, y, z, k * 1.05 + t); }
  // batu runtuh di kaki dinding
  for (let i = 0; i < 70; i++) { const t = rnd() * 6.283, d = rr(24.7, 25.8), [x, z] = at(t, d); if (Math.min(Math.abs(x), Math.abs(z)) < 4.4) continue; const s = rr(0.14, 0.46); S.box(s * 1.7, s, s * 1.2, pick([STONE, LIGHT, DARK]), x, s * 0.35 + 0.15, z, rnd() * 3, rr(-0.3, 0.3), rr(-0.3, 0.3)); }
  // reruntuhan di kejauhan
  for (let i = 0; i < 16; i++) { const [x, z] = spot(48, 70), y = sandHeight(x, z), h = rr(4, 11); far.box(1.4, h, 1.4, STONE, x, y + h / 2 - 0.5, z, i); if (i % 2) { far.box(1.4, h, 1.4, STONE, x + 4.4, y + h / 2 - 0.5, z, 0); far.box(7, 1.1, 1.7, LIGHT, x + 2.2, y + h, z, 0); } }

  const meshes = [S.mesh(stoneM), T.mesh(roofM), W.mesh(woodM), M.mesh(goldM), DM.mesh(bronzeM), C.mesh(clothM), PF.mesh(palmM), LF.mesh(leafM), far.mesh(stoneM, false), FL.mesh(tileM), TP.mesh(tileR), TC.mesh(clothR)]; root.add(...meshes); meshes[7].castShadow = false;

  // langit, cahaya, debu
  const sky = add(new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...G }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 uSun; uniform float uT; varying vec3 d; ${NOISE} void main(){ vec3 v=normalize(d); float s=max(dot(v,uSun),0.),y=max(v.y,0.); vec3 c=mix(vec3(.95,.66,.36),vec3(.42,.47,.56),smoothstep(0.,.6,y)); float cl=n(v.xz/(y+.18)*1.3+uT*.01)*.6+n(v.xz/(y+.18)*3.1)*.4; c=mix(c,vec3(1.,.85,.65),smoothstep(.5,.9,cl)*.35*smoothstep(.02,.2,y)); c+=vec3(1.,.7,.35)*(pow(s,6.)*.5+pow(s,300.)*6.); gl_FragColor=vec4(c,1.); }` }))); sky.renderOrder = 2;
  scene.fog = new THREE.FogExp2('#cda677', 0.0052); scene.background = new THREE.Color('#cda677');
  const hemi = new THREE.HemisphereLight('#b9cdf0', '#9a7448', 0.85), sun = new THREE.DirectionalLight('#ffdcae', 2.9);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3.2; Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 90 });
  const rim = new THREE.DirectionalLight('#ffe0b0', 0.7); rim.position.set(8, 7, -14); scene.add(hemi, sun, sun.target, rim); const pts = [], SUN = new V3(-0.66, 0.66, 0.4).normalize();
  for (const [dx, dz] of DIRS) { const p = new THREE.PointLight('#ff8a35', 40, 13, 1.8); p.position.set(dx * (R - 1.8), 2.4, dz * (R - 1.8)); scene.add(p); pts.push(p); }
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#ff8f3a', 24, 11, 1.8), [x, z] = at(DIAG[i], i ? PORCH.d + 2.2 : 0, 2.2); l.position.set(i ? x : 0, H2 + 2.2, i ? z : 0); scene.add(l); pts.push(l); }
  const moN = 520, mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(moN * 3).map(() => Math.random()), 3));
  const mote = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: G.uT, o: { value: new V3() } }, vertexShader: 'uniform float uT; uniform vec3 o; varying float a; varying float e; void main(){ vec3 s=vec3(34.,11.,30.); e=step(.86,position.x*7.-floor(position.x*7.)); vec3 p=position*s+vec3(uT*1.3+sin(uT*.6+position.z*40.)*.7,uT*(e>.5?.9:-.12)+sin(uT*.8+position.x*30.)*.4,uT*.5); p=mod(p-o+s*.5,s)+o-s*.5; a=smoothstep(0.,1.5,p.y)*(1.-smoothstep(7.,11.,p.y)); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=(e>.5?46.:24.+position.y*26.)/-m.z; }', fragmentShader: 'varying float a,e; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(1.,.8,.5)*.5,vec3(3.,1.1,.25),e)*(1.-smoothstep(.1,1.,d))*a,1.); }' }), motes = add(new THREE.Points(mg, mote)); motes.frustumCulled = false; motes.renderOrder = 8;

  return {
    gates, sun, lights: { hemi, sun, rim, pts, root }, water, pools, SUN, noMirror: [...pools, motes, sky],
    update(t, dt, focus, fighters = [], low = false) {
      warm.uniforms.t.value = t; mote.uniforms.o.value.set(focus.x, 5, focus.z); cages.forEach((c, i) => { c.rotation.x = Math.sin(t * 0.9 + i * 2) * 0.05; c.rotation.z = Math.cos(t * 0.7 + i) * 0.06; }); G.uSun.value.copy(SUN);
      water.uniforms.uP.value.forEach((v, i) => { const f = fighters[i]; if (f && !f.dead) v.set(f.x, f.y, f.z, Math.min(1, 0.25 + f.moving)); else v.w = 0; });
      pts.forEach((p, i) => { p.intensity = (i < 4 ? 40 : 24) * (0.86 + 0.14 * Math.sin(t * 9 + i * 2.1) * Math.sin(t * 5.3 + i)); });
      // atap paviliun memudar saat pemain di bawah atau di belakangnya
      const d = Math.hypot(focus.x, focus.z), hide = !low && focus.z < 7.5 && Math.abs(focus.x) < 13 && d < 21; G.uRoof.value += ((hide ? 0 : 1) - G.uRoof.value) * Math.min(1, dt * 5);
      let slam = null;
      gates.forEach((g, i) => {
        if (!g.open && g.y > 0) {
          g.v += 22 * dt; g.y -= g.v * dt;
          if (g.y <= 0) { g.y = 0; if (!g.bounced) { slam = i; g.bounced = true; g.v = -1.6; g.y = 0.001; } }
        } else if (g.open) { g.y += (3.9 - g.y) * Math.min(1, dt * 2); g.v = 0; g.bounced = false; }
        g.port.position.y = Math.max(0, g.y);
      });
      sun.position.set(focus.x + SUN.x * 40, SUN.y * 40, focus.z - 3 + SUN.z * 40); sun.target.position.set(focus.x, 0, focus.z - 3);
      return slam;
    },
  };
}
