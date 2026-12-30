import * as THREE from 'three';
import { NOISE, G } from './shade.js';
import { auto, pack } from './lod.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detailMaps } from './textures.js';
import { loft, dense, ball, folds } from './shapes.js';
import { WEAPONS, FIST_CUT, muscles, extras } from './arms.js';
import { CLASSES } from './classes.js';
import { PALETTES, PARTS, BLADES } from './skins.js';
import { BRUTE as BRUTE_SET, SLEEVE } from './brute.js';
import { MAGE } from './mage.js';
import { RANGER, UNDER, cuffs, figure, fistsOn, nockOf, GRIP_Y } from './ranger.js';
import { Bow } from './bow.js';
import { COMMON } from './gear.js';
import { skin, loadSkin, skinMat, swordCut, LOOKS } from './skinned.js';

// Bind pose: berdiri tegak, muka ke +z, kiri = +x, semua rotasi tulang nol.
export const BONES = [
  ['hp', null, 0, 1.0, 0], ['sp', 'hp', 0, 1.12, 0], ['ch', 'sp', 0, 1.32, 0], ['hd', 'ch', 0, 1.6, 0],
  ['aL', 'ch', 0.215, 1.5, 0], ['fL', 'aL', 0.24, 1.21, 0], ['hL', 'fL', 0.258, 0.92, 0],
  ['aR', 'ch', -0.215, 1.5, 0], ['fR', 'aR', -0.24, 1.21, 0], ['hR', 'fR', -0.258, 0.92, 0],
  ['tL', 'hp', 0.1, 0.96, 0], ['kL', 'tL', 0.11, 0.52, 0], ['nL', 'kL', 0.11, 0.09, 0],
  ['tR', 'hp', -0.1, 0.96, 0], ['kR', 'tR', -0.11, 0.52, 0], ['nR', 'kR', -0.11, 0.09, 0],
  ['fF', 'hp', 0, 1.0, 0.11], ['fB', 'hp', 0, 1.0, -0.11],
];
export const BONE_NAMES = BONES.map((b) => b[0]);
const BI = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));

// Bentuk badan per kelas: ax = geser bahu, lx = geser pinggul, a/l = tebal lengan dan kaki, t(y) = lebar badan, tz = tebal badan, h = kepala.
const ramp = (pts) => (y) => { let i = 0; while (i < pts.length - 2 && y > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))); };
const FEM = { ax: -0.03, lx: 0.004, a: 0.8, l: 0.94, t: ramp([[0.95, 1.06], [1.15, 0.8], [1.32, 0.86], [1.5, 0.84]]), tz: ramp([[0.95, 1.08], [1.15, 0.84], [1.35, 0.92], [1.5, 0.85]]), h: 0.96, bust: 0.042 };
// Assassins: bahu lebar, pinggang ramping, kepala sedikit lebih kecil supaya tungkainya terbaca panjang.
const SLIM = { ax: 0.012, lx: 0.01, a: 1, l: 1, t: ramp([[0.95, 0.98], [1.12, 0.9], [1.3, 0.96], [1.46, 1.02], [1.56, 1]]), tz: ramp([[0.95, 0.98], [1.12, 0.92], [1.36, 1.04], [1.5, 1]]), h: 0.96 };
// Berserker: bahu dan punggung atas raksasa, pinggang mengecil, kaki pendek tebal. rest = skala dan geser tulang saat berdiri:
// kaki memendek, lengan memanjang sampai dekat lantai, kepala turun ke depan di antara bahu. Semua set ikut karena yang diubah tulangnya.
const BRUTE = { ax: 0.15, lx: 0.05, a: 2, fist: 1.4, l: 1.42, t: ramp([[0.95, 1.2], [1.12, 1.24], [1.32, 1.52], [1.46, 1.66], [1.56, 1.6]]), tz: ramp([[0.95, 1.25], [1.15, 1.4], [1.36, 1.72], [1.5, 1.66], [1.58, 1.4]]), h: 0.98, rest: { arm: 1.18, hand: 1.14, head: [-0.075, 0.1] } };
const SHAPES = { assassin: SLIM, tank: BRUTE, archer: FEM, mage: FEM };
const kind = (n) => (/^[af][LR]$/.test(n) || /^h[LR]$/.test(n) ? 'arm' : /^[tkn][LR]$/.test(n) ? 'leg' : n === 'hd' ? 'head' : 'torso');
/** Rangka yang sendinya sudah digeser mengikuti bentuk badan. */
const bonesOf = (cls) => { const S = SHAPES[cls]; return S ? BONES.map(([n, p, x, y, z]) => { const k = kind(n); return [n, p, x + Math.sign(x) * (k === 'arm' ? S.ax : k === 'leg' ? S.lx : 0), y, z]; }) : BONES; };

// Rangka model bertekstur: lebar bahu dan pinggul mengikuti rompi, ditambah tulang ujung jubah (fC).
const skinBones = (AX, LX) => [...BONES.map(([n, p, x, y, z]) => { const k = kind(n); return [n, p, x + Math.sign(x) * (k === 'arm' ? AX : k === 'leg' ? LX : 0), y, z]; }), ['fC', 'fB', 0, 0.62, -0.2]];
/** Muat model bertekstur. Gagal = tetap memakai model kode. */
export const ready = loadSkin(BI.hL, BI.hR).catch((e) => console.warn('Textured model unavailable:', e));
/** Model bertekstur dipakai begitu ada satu saja item toko; Basic penuh tetap model kode yang polos. */
const textured = (gear, cls) => !!skin && cls === 'assassin' && gear.some((q) => q);

/** Bilah pipih yang dua sisinya berbagi titik punya arah nol; hitungan cahayanya rusak (bintik hitam berkedip). Titik itu memakai arah segitiganya. */
function solid(g) {
  const p = g.attributes.position, n = g.attributes.normal, [a, b, c] = [0, 0, 0].map(() => new THREE.Vector3());
  for (let i = 0; n && i < n.count; i++) {
    if (n.getX(i) ** 2 + n.getY(i) ** 2 + n.getZ(i) ** 2 > 1e-8) continue;
    const t = i - (i % 3); a.fromBufferAttribute(p, t); b.fromBufferAttribute(p, t + 1).sub(a); c.fromBufferAttribute(p, t + 2).sub(a); b.cross(c);
    if (b.lengthSq() < 1e-20) b.set(0, 1, 0); b.normalize(); n.setXYZ(i, b.x, b.y, b.z);
  }
  return g;
}
export class Builder {
  constructor(only, cls) { this.S = SHAPES[cls]; this.cls = cls; this.fem = cls === 'archer' || cls === 'mage'; this.m = { cloth: [], metal: [], glow: [], ice: [], fire: [] }; this.only = only; this.part = -1; }
  /** Bagian aktif: 0 tudung, 1 rompi, 2 sarung, 3 sepatu, 4 bilah, -1 badan dasar. */
  at(part) { this.part = part; return this; }
  /** bind: nama tulang, atau [atas, bawah, ySendi, lebar] untuk sendi mulus. */
  add(mat, g, col, bind, shade = 0.35) {
    if (this.only !== undefined && this.part !== this.only) return this;
    const p = g.attributes.position, nr = g.attributes.normal, n = p.count;
    const tint = g.attributes.tint; if (tint) g.deleteAttribute('tint'); // celah yang digelapkan, dari flesh.js
    const c = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), k = new THREE.Color(col);
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, h = g.boundingBox.max.y - y0 || 1;
    for (let i = 0; i < n; i++) {
      const y = p.getY(i), f = mat === 'glow' || mat === 'fire' ? 1 : (1 - shade + shade * ((y - y0) / h)) * (0.8 + 0.2 * nr.getY(i) + 0.08) * (tint ? tint.getX(i) : 1);
      c[i * 3] = k.r * f; c[i * 3 + 1] = k.g * f; c[i * 3 + 2] = k.b * f;
      if (typeof bind === 'string') { si[i * 4] = BI[bind]; sw[i * 4] = 1; } else if (typeof bind === 'function') bind(p.getX(i), y, p.getZ(i)).forEach(([b, w], h) => { si[i * 4 + h] = BI[b]; sw[i * 4 + h] = w; }); else {
        let done = false;
        for (let q = 0; q < bind.length - 1 && !done; q += 3) {
          const [up, joint, w] = bind.slice(q, q + 3), lo = bind[q + 3];
          if (y > joint - w || q + 3 === bind.length - 1) {
            const t = Math.min(1, Math.max(0, (y - joint + w) / (2 * w))), s = t * t * (3 - 2 * t);
            si[i * 4] = BI[up]; sw[i * 4] = s; si[i * 4 + 1] = BI[lo]; sw[i * 4 + 1] = 1 - s; done = true;
          }
        }
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (this.S && !this.raw) this.morph(p, bind);
    (this.m[mat] ??= []).push(mat === 'fire' ? (g.index ? g.toNonIndexed() : g) : solid(g.index ? g.toNonIndexed() : g)); // api memakai arah titik sebagai ukuran, jadi dibiarkan
    return this;
  }
  /** Sesuaikan titik ke bentuk badan kelas. Senjata hanya ikut bergeser, kecuali tinju (fist) yang ikut membesar. */
  morph(p, bind) {
    const S = this.S, n = typeof bind === 'string' ? bind : bind[0], k = kind(n), arms = this.part === 4;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (k === 'arm' || k === 'leg') { const s = n[1] === 'L' ? 1 : -1, ax = s * (k === 'arm' ? 0.215 + (1.5 - y) * 0.075 : 0.1 + Math.max(0, 0.96 - y) * 0.02), f = arms ? S.fist ?? 1 : k === 'arm' ? S.a : S.l; p.setXYZ(i, ax + s * (k === 'arm' ? S.ax : S.lx) + (x - ax) * f, arms ? 0.93 + (y - 0.93) * f : y, z * f); }
      else if (k === 'head') p.setXYZ(i, x * S.h, 1.6 + (y - 1.6) * S.h, z * S.h);
      else if (n !== 'fF' && n !== 'fB' && this.part !== 5 && !arms) { let q = z * S.tz(y); if (S.bust && z > 0.03 && y > 1.24 && y < 1.5) { const u = (Math.abs(x) - 0.072) / 0.055, v = (y - 1.375) / 0.062; q += S.bust * Math.exp(-u * u - v * v); } p.setXYZ(i, x * S.t(y), y, q); }
    }
  }
  geo() { return Object.fromEntries(Object.entries(this.m).filter(([, q]) => q.length).map(([k, q]) => [k, mergeGeometries(q)])); }
}

export const TORSO = ['ch', 1.3, 0.08, 'sp', 1.08, 0.07, 'hp'];
export const arm = (s) => (s > 0 ? ['aL', 1.21, 0.05, 'fL'] : ['aR', 1.21, 0.05, 'fR']);
export const leg = (s) => (s > 0 ? ['tL', 0.52, 0.07, 'kL'] : ['tR', 0.52, 0.07, 'kR']);

/** Badan Assassins: otot dada dan bahu terbentuk, lengan baju longgar, celana menggembung masuk ke sepatu tinggi. */
function slim(b, P) {
  P = { ...P, dark: '#2c2726' };
  b.add('cloth', loft(dense([[0.88, 0.12, 0.1], [0.94, 0.15, 0.115], [1.02, 0.145, 0.108], [1.12, 0.128, 0.096], [1.22, 0.14, 0.102], [1.32, 0.172, 0.118], [1.42, 0.192, 0.122], [1.5, 0.175, 0.105], [1.56, 0.09, 0.08], [1.6, 0.06, 0.06]], 22), 20), P.main, TORSO);
  b.add('cloth', loft([[1.5, 0.074, 0.074, 0, -0.008], [1.58, 0.058, 0.06], [1.68, 0.052, 0.056]]), P.dark, 'hd');
  for (const s of [1, -1]) {
    b.add('cloth', ball(0.07, 0.208 * s, 1.482, 0, 1, 1.02, 1.04, 12), P.dark, arm(s)); // otot bahu menyambung ke dada
    b.add('cloth', folds([[1.19, 0.05, 0.053, 0.241 * s], [1.25, 0.056, 0.061, 0.238 * s], [1.33, 0.058, 0.064, 0.233 * s], [1.41, 0.064, 0.07, 0.226 * s], [1.48, 0.064, 0.07, 0.218 * s], [1.54, 0.042, 0.048, 0.205 * s]], 34, 30, 0.045, 1.6, s), P.dark, arm(s));
    b.add('cloth', loft(dense([[0.94, 0.033, 0.034, 0.257 * s], [1.02, 0.041, 0.043, 0.252 * s], [1.1, 0.05, 0.054, 0.247 * s], [1.16, 0.051, 0.055, 0.243 * s, -0.003], [1.22, 0.049, 0.053, 0.24 * s]], 12), 14), P.dark, arm(s));
    b.add('cloth', folds([[0.42, 0.054, 0.06, 0.11 * s, -0.004], [0.47, 0.069, 0.075, 0.11 * s, -0.002], [0.54, 0.069, 0.075, 0.11 * s, 0.004], [0.64, 0.07, 0.077, 0.109 * s, 0.004], [0.76, 0.079, 0.088, 0.106 * s], [0.88, 0.087, 0.098, 0.1 * s, -0.004], [0.96, 0.082, 0.098, 0.092 * s, -0.004], [1.0, 0.068, 0.082, 0.085 * s]], 56, 40, 0.04, 1.8, s * 2), P.dark, leg(s));
    b.add('cloth', loft(dense([[0.09, 0.035, 0.041, 0.11 * s], [0.2, 0.04, 0.046, 0.11 * s, -0.004], [0.32, 0.052, 0.06, 0.11 * s, -0.012], [0.4, 0.052, 0.059, 0.11 * s, -0.01], [0.48, 0.051, 0.056, 0.11 * s]], 14), 14), P.dark, leg(s));
  }
}
function body(b, P, set) {
  b.at(-1); if (b.cls === 'assassin') { slim(b, P); return; } if (b.fem) { figure(b, ...(b.cls === 'archer' && UNDER[set] || [P.dark, P.main])); return; }
  b.add('cloth', loft([[0.88, 0.12, 0.1], [0.94, 0.15, 0.115], [1.02, 0.145, 0.108], [1.12, 0.128, 0.096], [1.22, 0.14, 0.102], [1.32, 0.172, 0.118], [1.42, 0.192, 0.122], [1.5, 0.175, 0.105], [1.56, 0.09, 0.08], [1.6, 0.06, 0.06]], 16), P.main, TORSO);
  b.add('cloth', loft([[1.52, 0.055, 0.058], [1.68, 0.05, 0.055]]), P.dark, 'hd');
  const fat = (a, f) => a.map(([y, x, z, ...c]) => [y, x * f, z * f, ...c]);
  for (const s of [1, -1]) {
    if (b.cls === 'tank') muscles(b, s, arm(s), SLEEVE[set]); else b.add('cloth', loft(fat([[1.56, 0.03, 0.04, 0.2 * s], [1.53, 0.065, 0.07, 0.212 * s], [1.46, 0.074, 0.078, 0.222 * s], [1.37, 0.062, 0.068, 0.23 * s], [1.28, 0.053, 0.06, 0.236 * s], [1.21, 0.047, 0.052, 0.24 * s], [1.14, 0.055, 0.058, 0.244 * s], [1.05, 0.048, 0.05, 0.25 * s], [0.95, 0.035, 0.036, 0.256 * s]], 1.08), 10), P.dark, arm(s));
    b.add('cloth', loft(fat([[0.99, 0.075, 0.09, 0.09 * s], [0.9, 0.09, 0.1, 0.1 * s], [0.78, 0.082, 0.09, 0.105 * s], [0.65, 0.068, 0.074, 0.108 * s], [0.55, 0.056, 0.062, 0.11 * s], [0.48, 0.055, 0.06, 0.11 * s], [0.38, 0.058, 0.066, 0.11 * s, -0.014], [0.25, 0.045, 0.05, 0.11 * s, -0.006], [0.1, 0.036, 0.042, 0.11 * s]], 1.08), 10), P.dark, leg(s));
  }
}
/** Semua bagian, atau satu bagian saja (only) untuk ikon. */
function dress(gear, only, cls = 'assassin') {
  const b = new Builder(only, cls), G = gear.map((q) => PALETTES[q]); if (only === undefined) body(b, G[1], gear[1]);
  PARTS.forEach((f, i) => { if (only === undefined || only === i) ((cls === 'archer' ? RANGER : cls === 'mage' ? MAGE : BRUTE_SET)[gear[i]]?.[i] ?? (i === 4 ? WEAPONS[cls] ?? f : f))(b.at(i), G[i], gear[i]); }); if (only === undefined && b.S && cls !== 'assassin') extras(b.at(5), G[1], cls, gear); return b;
}

let shared;
/** Badan yang menghalangi kamera dibuat berlubang halus: uFade 0 utuh, 1 hilang. */
const FADE = '#include <clipping_planes_fragment>\nif(uFade>.01&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<uFade) discard;';
function materials() {
  if (!shared) shared = detailMaps();
  const u = { uFade: { value: 0 }, uHit: { value: 0 }, uHitC: { value: new THREE.Color('#ff2a12') }, uRim: { value: new THREE.Color('#d6c8dc').multiplyScalar(0.2) } };
  // aus = pelapukan prosedural untuk model kode: belang kain, goresan logam di tepi, debu di kaki. Titiknya dari pose diam, jadi ikut badan.
  // Juntai dan jubah (tulang fF, fB, fC) bergelombang: ombak turun dari pundak ke ujung, makin ke bawah makin lebar.
  // Arah dorongnya dari tulang (juntai ke depan, jubah ke belakang), bukan dari posisi: jubah yang melingkar ke depan tidak boleh sobek di z = 0.
  const wind = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uWind; vec3 gKain; float kKain;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        #ifdef USE_SKINNING
        { float kb=dot(skinWeight,vec4(greaterThan(skinIndex,vec4(16.5)))); kKain=dot(skinWeight,vec4(greaterThan(skinIndex,vec4(15.5)))); float arah=kKain>.001?1.-2.*kb/kKain:0.; kKain*=(1.-smoothstep(.35,1.35,position.y))*uWind; float f=position.y*6.5+uT*3.1+modelMatrix[3].x*1.7,r=position.x*24.+position.y*4.+uT*2.3,e=.55+.45*sin(uT*.83+position.y);
          gKain=vec3(sin(f*.62+1.2)*.045+.055*e*(uWind-.5),sin(f)*.012,0.)*kKain; gKain.z=arah*(.055+(sin(f+position.x*3.)*.046+sin(r)*.015)*e+.05*(1.-smoothstep(.6,1.,position.y)))*kKain;
          objectNormal=normalize(objectNormal-(objectNormal.z/(abs(objectNormal.z)+.18))*vec3(cos(r)*.3,cos(f+position.x*3.)*.26,0.)*kKain*e); }
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_SKINNING
        transformed+=gKain;
        #endif`);
  };
  const patch = (m, aus) => { m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uT: G.uT, uWind: G.uWind });
    wind(s);
    if (aus === 'kain') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float mx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),mn=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)),k=smoothstep(.55,.8,(mx-mn)/(mx+.002)); roughnessFactor=mix(roughnessFactor,.9,k); metalnessFactor*=1.-k; diffuseColor.rgb*=1.-.45*k; }`);
    else if (aus) { s.uniforms.tNz = G.tNz; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vB; ${NOISE}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 q=vec2(vB.x+vB.z*.7,vB.y); vec2 r=mat2(.8,.6,-.6,.8)*q; float a=n(r*4.+vB.z*2.)*.6+n(q.yx*9.7+3.)*.4,b=n(r*21.+vB.z*11.)*.6+n(q*47.)*.4,c=n(vec2(q.x*70.,q.y*9.)); diffuseColor.rgb*=1.18+.42*(a-.5)+.24*(b-.5);
          ${aus === 'metal' ? 'float e=smoothstep(.62,.9,c*.55+b*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.58,.54),e*.55); roughnessFactor=clamp(roughnessFactor+(a-.5)*.4-e*.16,.18,1.); normal=normalize(normal+vec3(b-.5,a-.5,0.)*.16);' : 'diffuseColor.rgb*=1.-.22*smoothstep(.5,.8,c)*a; normal=normalize(normal+vec3(c-.5,b-.5,0.)*.2);'}
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.25,.16),(1.-smoothstep(0.,.45,vB.y))*(.2+.6*b)*.22); }`); }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHit,uFade; uniform vec3 uHitC,uRim;').replace('#include <clipping_planes_fragment>', FADE)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.6); totalEmissiveRadiance+=diffuseColor.rgb*.3+uRim*fr*(1.-uHit)+uHitC*uHit*(.35+fr);');
  }; if (aus) m.customProgramCacheKey = () => 'aus' + aus; return m; };
  return { u, patch,
    cloth: patch(new THREE.MeshStandardMaterial({ ...shared.cloth, normalScale: new THREE.Vector2(0.8, 0.8), vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }), 'cloth'),
    metal: patch(new THREE.MeshStandardMaterial({ ...shared.metal, vertexColors: true, roughness: 0.44, metalness: 0.5, side: THREE.DoubleSide, envMapIntensity: 1.6 }), 'metal'),
    ice: patch(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.14, metalness: 0.2, envMapIntensity: 1.7, emissive: '#1f6fb0', emissiveIntensity: 0.4, side: THREE.DoubleSide })),
    // api: tiap lidah menempel di satu titik badan, lalu ditegakkan ke arah layar. normal = lebar, tinggi, benih
    fire: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, uniforms: { uT: G.uT, uFade: u.uFade },
      vertexShader: `uniform float uT; varying vec2 vU; varying vec3 vC; varying float vS;
        #include <common>
        #include <skinning_pars_vertex>
        void main(){ vU=uv; vC=color; vS=normal.z; vec3 transformed=position;
          #include <skinbase_vertex>
          #include <skinning_vertex>
          vec4 q=modelViewMatrix*vec4(transformed,1.); vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); float k=.86+.14*sin(uT*7.+vS*40.); q.xyz+=vec3(1.,0.,0.)*(uv.x-.5)*normal.x*2.+up*(uv.y-.12)*normal.y*k; q.z+=.03; gl_Position=projectionMatrix*q; }`,
      fragmentShader: `uniform float uT,uFade; varying vec2 vU; varying vec3 vC; varying float vS; ${NOISE}
        void main(){ float t=uT*1.7+vS*17.,v=vU.y,x=(vU.x-.5)*2.; x+=(n(vec2(vS*31.,v*2.6-t*1.5))-.5)*1.1*v; float d=abs(x)/(.62*(1.-v*.82)*smoothstep(-.12,.16,v)+.02);
          float m=n(vec2(x*2.6+vS*13.,v*3.4-t*2.4))*.62+n(vec2(x*6.+vS*7.,v*7.-t*4.))*.38,a=(1.-smoothstep(.15,1.,d))*(1.-v)*smoothstep(0.,.1,v); a=smoothstep(.16,.62,a*(.5+m*1.15)); if(a<.01) discard;
          gl_FragColor=vec4((vC*1.15*a+(vC*.5+vec3(.45,.34,.12)*max(vC.r-vC.b,.12))*pow(a,3.)*.8)*(1.-uFade),a); }` }),
    glow: Object.assign(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.9, 1.9, 1.9) }), { onBeforeCompile: (s) => { Object.assign(s.uniforms, { uFade: u.uFade, uT: G.uT, uWind: G.uWind }); wind(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFade;').replace('#include <clipping_planes_fragment>', FADE); } }),
  };
}

const cache = new Map(), CACHE = 32;
function geometry(gear, cls) {
  const key = cls + gear.join('.'); let g = cache.get(key);
  if (!g) {
    g = dress(gear, undefined, cls).geo(); for (const k in g) g[k] = pack(g[k]);
  }
  return keep(key, g);
}
/** Simpan geometri: yang terbaru di belakang, yang paling lama dibuang. */
function keep(key, g) {
  cache.delete(key); cache.set(key, g);
  if (cache.size > CACHE) { const [old, q] = cache.entries().next().value; cache.delete(old); for (const k in q) q[k].dispose(); }
  return g;
}

// Bagian (0 tudung, 1 rompi, 2 sarung, 3 sepatu) yang memiliki tiap tulang.
const PART_OF = Object.fromEntries([...BONE_NAMES, 'fC'].map((n, i) => [i, n === 'hd' ? 0 : /^[fh][LR]$/.test(n) ? 2 : /^[kn][LR]$/.test(n) ? 3 : 1]));
/** bare = tangan asli dibuang: di model unduhan bentuknya bongkahan tanpa jari, diganti kepalan pahatan.
    bare = isi WRIST: ujung lengan bajunya ditarik lurus ke HEM dan dirampingkan supaya masuk ke dalam manset. */
const HEM = 0.95;
/** Manset per model tubuh: pusat x, pusat z, skala. */
const WRIST = { horned: [0.265, 0.006, 1.24], masked: [0.249, 0.017, 1.2] };
/** Segitiga milik bagian yang diminta, titiknya digeser dx/lx supaya pas di rangka lain. left = sisi kiri saja. */
function cut(src, parts, dx = 0, lx = 0, group, left, bare) {
  const si = src.attributes.skinIndex, sw = src.attributes.skinWeight, n = si.count, own = new Uint8Array(n), g = src.clone(), X = src.index?.array, out = [];
  for (let i = 0; i < n; i++) { let b = 0; for (let h = 1; h < 4; h++) if (sw.getComponent(i, h) > sw.getComponent(i, b)) b = h; const q = si.getComponent(i, b); own[i] = bare && (q === BI.hL || q === BI.hR) ? 9 : PART_OF[q]; }
  const p0 = src.attributes.position, sum = new Map(), hem = (T) => { const K = T.filter((v) => own[v] !== 9); for (const v of T) if (own[v] === 9) { const e = sum.get(v) ?? [0, 0, 0]; for (const k of K) { e[0] += p0.getX(k); e[1] += p0.getZ(k); e[2]++; } sum.set(v, e); } return own[K[0]]; };
  const [from, len] = group ?? [0, X ? X.length : n], at = (i) => (X ? X[i] : i);
  for (let i = from; i < from + len; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), T = [a, b, c], cutoff = T.filter((v) => own[v] === 9), o = cutoff.length === 3 ? 9 : cutoff.length ? hem(T) : own[b] === own[c] ? own[b] : own[a]; if (parts.includes(o) && !(left && src.attributes.position.getX(a) < 0)) out.push(a, b, c); }
  if (bare) {
    const p = g.attributes.position, S = g.attributes.skinIndex, W = g.attributes.skinWeight; for (const [v, [x, z, k]] of sum) { p.setXYZ(v, x / k, HEM, z / k); S.setXYZW(v, p0.getX(v) > 0 ? BI.fL : BI.fR, 0, 0, 0); W.setXYZW(v, 1, 0, 0, 0); }
    for (let i = 0; i < n; i++) { const y = Math.max(HEM, p.getY(i)); if ((own[i] !== 2 && !sum.has(i)) || y > 1.02) continue; const cx = Math.sign(p.getX(i)) * (bare[0] + (src.userData.ax ?? 0)), x = p.getX(i) - cx, z = p.getZ(i) - bare[1], r = Math.hypot(x, z), k = Math.min(1, (bare[2] * (0.036 + (y - 0.936) * 0.16)) / r); p.setXYZ(i, cx + x * k, y, bare[1] + z * k); if (y < 1) { S.setXYZW(i, cx > 0 ? BI.fL : BI.fR, 0, 0, 0); W.setXYZW(i, 1, 0, 0, 0); } }
  }
  g.setIndex(out); if (dx || lx) { const p = g.attributes.position; for (let i = 0; i < n; i++) { let d = 0; for (let h = 0; h < 4; h++) { const q = BONE_NAMES[si.getComponent(i, h)] ?? 'fC', k = kind(q); if (k === 'arm' || k === 'leg') d += (q[1] === 'L' ? 1 : -1) * (k === 'arm' ? dx : lx) * sw.getComponent(i, h); } p.setX(i, p.getX(i) + d); } }
  return g;
}
/** Model kode set Basic tanpa pedang, atau pedangnya saja. */
function basic(blade) { const b = new Builder(undefined, 'assassin'), P = PALETTES[0]; if (blade) PARTS[4](b.at(4), P, 0); else { body(b, P); for (let i = 0; i < 4; i++) PARTS[i](b.at(i), P, 0); } return b.geo(); }
/** Kepalan untuk sarung tangan toko, di titik genggam pedangnya. */
const GLOVE = ['', '#3d3448', '#43503a', '#3d5058', '#5a4228', '#3f5076'];
const CUFF = ['', '#5d5378', '#a9833a', '#4a6a72', '#b98d3e', '#b9c8e2'];
function palms(set) { const b = new Builder(undefined, 'assassin'); b.raw = true; fistsOn(b.at(2), 0.258, GLOVE[set]); cuffs(b, ...WRIST[LOOKS[set].body], GLOVE[set], CUFF[set]); return b.geo(); }
/** Rakit perlengkapan campuran: tiap bagian diambil dari model set-nya. Kunci hasil = "set:body|hair|sword" atau bahan kode. */
function assemble(gear) {
  const key = 'mix' + gear.join('.'), hit = cache.get(key); if (hit) return keep(key, hit);
  const D = LOOKS[gear[1]] ? skin.body[LOOKS[gear[1]].body].userData : SLIM, geo = {}, code = {};
  for (const set of new Set(gear.slice(0, 4))) {
    const parts = [0, 1, 2, 3].filter((i) => gear[i] === set);
    if (!set) { const g = basic(false); for (const k in g) (code[k] ??= []).push(cut(g[k], parts, D.ax - SLIM.ax, D.lx - SLIM.lx).toNonIndexed()); continue; }
    const src = skin.body[LOOKS[set].body], u = src.userData;
    for (const [from, len, hair] of u.parts) { const g = cut(src, parts, D.ax - u.ax, D.lx - u.lx, [from, len], false, WRIST[LOOKS[set].body]); if (g.index.count) geo[`${set}:${hair ? 'hair' : 'body'}`] = g; }
    if (gear[2] === set) { const g = palms(set); for (const k in g) (code[k] ??= []).push(cut(g[k], [2], D.ax).toNonIndexed()); }
  }
  if (gear[4]) geo[`${gear[4]}:sword`] = cut(skin.sword[LOOKS[gear[4]].sword], [2], D.ax);
  else { const g = basic(true); for (const k in g) (code[k] ??= []).push(cut(g[k], [2], D.ax - SLIM.ax).toNonIndexed()); }
  for (const k in code) { const L = code[k].filter((g) => g.attributes.position.count); if (L.length) geo[k] = pack(mergeGeometries(L)); }
  return keep(key, geo);
}
const matsFor = (geo) => (patch) => Object.fromEntries(Object.keys(geo).filter((k) => k.includes(':')).map((k) => [k, skinMat(+k[0], k.slice(2), patch)]));
/** Potongan model bertekstur untuk ikon. */
function skinItem(slot, set) {
  const q = LOOKS[set], root = new THREE.Group(), { patch } = materials(), add = (g, what) => { if (!g.index.count) return; g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); root.add(new THREE.Mesh(g.toNonIndexed(), skinMat(set, what, patch))); };
  if (slot === 4) add(cut(skin.sword[q.sword], [2], 0, 0, undefined, true), 'sword');
  else { const src = skin.body[q.body]; for (const [from, len, hair] of src.userData.parts) add(cut(src, [slot], 0, 0, [from, len], slot > 1, slot === 2 && WRIST[q.body]), hair ? 'hair' : 'body'); if (slot === 2) { const g = palms(set), mt = materials(); for (const k in g) root.add(new THREE.Mesh(cut(g[k], [2], 0, 0, undefined, true).toNonIndexed(), mt[k])); } }
  return root;
}
/** Satu item saja dalam pose diam, untuk ikon. Sarung, sepatu, dan bilah cukup sebelah. */
export function makeItem(slot, set, cls = 'assassin') {
  if (skin && set && cls === 'assassin') return skinItem(slot, set);
  const m = dress([0, 0, 0, 0, 0].fill(set), slot, cls).m, mats = materials(), root = new THREE.Group();
  for (const k in m) {
    const L = m[k].filter((g) => { if (slot < 2) return true; if (slot === 4 && cls !== 'assassin') { g.computeBoundingBox(); return cls === 'mage' ? g.boundingBox.max.x < 0 : g.boundingBox.min.x > 0.15; } g.computeBoundingBox(); return g.boundingBox.min.x + g.boundingBox.max.x > 0; });
    if (L.length) root.add(new THREE.Mesh(mergeGeometries(L), mats[k]));
  }
  return root;
}

/** Returns {root, bones, u, mats}: root di lantai, skala karakter sudah masuk. gear = nomor set per bagian. */
export function makeModel(gear, cls = 'assassin') {
  if (textured(gear, cls)) {
    const geo = assemble(gear), q = LOOKS[gear[1]], u = q ? skin.body[q.body].userData : SLIM, m = rig(skinBones(u.ax, u.lx), geo, 1.13, matsFor(geo)); m.cls = cls;
    m.edge = gear[4] ? { R: swordCut(gear[4]), L: swordCut(gear[4]) } : edgeOf(0); return m;
  }
  const m = rig(bonesOf(cls), geometry(gear, cls), 1.13 * CLASSES[cls].size); m.cls = cls;
  // pangkal dan ujung bilah relatif ke tulang tangan, untuk jejak tebasan
  const E = SHAPES[cls]?.rest; if (E) { const B = m.bones; for (const q of 'LR') { B['t' + q].scale.setScalar(CLASSES[cls].leg); B['a' + q].scale.setScalar(E.arm); B['h' + q].scale.setScalar(E.hand); } B.hd.position.y += E.head[0]; B.hd.position.z += E.head[1]; }
  if (cls === 'tank') { const pt = ([u, v]) => new THREE.Vector3(0, v - 0.065, 0.02 + u); m.edge = { R: FIST_CUT.map(pt), L: FIST_CUT.map(pt) }; return m; }
  if (cls === 'archer') m.bow = new Bow(m, ...nockOf(gear[4]), gear[4]);
  m.edge = edgeOf(gear[4]) ; return m;
}
function edgeOf(set) { const B = BLADES[set] ?? BLADES[0], pt = ([u, v], s) => new THREE.Vector3(0.004 * s, v * B.w + GRIP_Y - 0.92, 0.02 + u * B.l); return { R: B.cut.map((q) => pt(q, -1)), L: B.cut.map((q) => pt(q, 1)) }; }
/** Pasang geometri ke rangka. */
export function rig(BONES, geo, scale, more) {
  const bones = {}, list = [];
  for (const [n, par, x, y, z] of BONES) {
    const o = new THREE.Bone(); o.name = n; const p = par ? BONES.find((q) => q[0] === par) : [0, 0, 0, 0, 0];
    o.position.set(x - p[2], y - p[3], z - p[4]); if (par) bones[par].add(o); bones[n] = o; list.push(o);
  }
  const root = new THREE.Group(), inner = new THREE.Group(); inner.add(bones.hp); inner.scale.setScalar(scale); root.add(inner);
  root.updateMatrixWorld(true);
  // skeleton dihitung di ruang lokal inner supaya skala tidak dobel
  const inv = list.map((o) => { const m = new THREE.Matrix4(), v = BONES.find((q) => q[0] === o.name); return m.makeTranslation(-v[2], -v[3], -v[4]); });
  const sk = new THREE.Skeleton(list, inv), mats = materials(); if (more) Object.assign(mats, more(mats.patch));
  for (const k in geo) {
    const m = new THREE.SkinnedMesh(geo[k], mats[k]); m.bind(sk, new THREE.Matrix4());
    m.frustumCulled = false; m.castShadow = m.receiveShadow = k !== 'glow' && k !== 'fire'; if (k === 'fire') m.renderOrder = 4; auto(m); root.add(m);
  }
  return { root, inner, bones, u: mats.u, mats };
}
