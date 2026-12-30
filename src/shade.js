import * as THREE from 'three';

// Lampu titik yang jangkauannya tidak sampai ke piksel ini, atau yang ada di belakang permukaannya, dilewati. Hasil gambarnya sama persis, hitungannya jauh lebih sedikit.
// Hanya lampu titik: pada matahari dan lampu sorot cabang seperti ini tidak menghemat apa pun (sudah diukur).
{
  const c = THREE.ShaderChunk, k = 'lights_fragment_begin', t = c[k], i = t.indexOf('getPointLightInfo('), j = t.indexOf(';', i) + 1, e = t.indexOf('RE_Direct( directLight', j);
  if (i > 0 && e > 0) c[k] = `${t.slice(0, j)}\n directLight.visible = directLight.visible && dot( geometryNormal, directLight.direction ) > 0.0;${t.slice(j, e)}if ( directLight.visible ) ${t.slice(e)}`;
}

// Noise: nilai acak di keempat sudut kotak disimpan di satu tekstur yang dibuat sekali oleh GPU memakai rumus h yang sama.
// Polanya tetap, tetapi tiap n() cukup satu kali baca, tidak lagi empat kali menghitung sinus. Polanya berulang tiap 256 kotak.
const HASH = 'float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}', NT = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, depthBuffer: false }), tNz = { value: NT.texture };
export const NOISE = `uniform sampler2D tNz; ${HASH} float n(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 c=texelFetch(tNz,ivec2(i)&255,0);return mix(mix(c.x,c.y,f.x),mix(c.z,c.w,f.x),f.y);}`;
/** Tekstur yang digambar sekali oleh kartu grafis. Isinya hilang kalau browser me-reset kartu grafis, jadi tiap pembuatnya didaftarkan di sini untuk diulang. */
export const BAKES = [];
export function bakeNoise(rd) {
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `${HASH} void main(){ vec2 i=floor(gl_FragCoord.xy); i-=256.*step(128.,i); gl_FragColor=vec4(h(i),h(i+vec2(1,0)),h(i+vec2(0,1)),h(i+vec2(1,1))); }` }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(); q.frustumCulled = false; s.add(q);
  rd.setRenderTarget(NT); rd.render(s, new THREE.Camera()); rd.setRenderTarget(null); m.dispose(); q.geometry.dispose();
}
// ShaderMaterial mana pun yang memakai NOISE otomatis mendapat teksturnya. Bahan dengan onBeforeCompile sendiri mengambilnya dari G.
THREE.Material.prototype.onBeforeCompile = (s) => { if (s.fragmentShader?.includes('tNz')) s.uniforms.tNz = tNz; };
/** Nilai bersama semua bahan arena: waktu, titik pemain untuk tembus pandang, pudarnya atap, arah matahari. */
export const G = { tNz, uT: { value: 0 }, uEye: { value: new THREE.Vector3(0, -99, 0) }, uLow: { value: 0 }, uRoof: { value: 1 }, uWind: { value: 1 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uHaze: { value: new THREE.Color('#d2a165') } };
const CUT = `float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  { vec3 E=uEye-cameraPosition,Q=vW-cameraPosition; float k=dot(Q,E)/dot(E,E); if(k<.95&&k>0.&&vW.y>uEye.y-.55){ float r=length(Q-E*k); if(smoothstep(1.,2.5,r/mix(1.,k*.4+.04,uLow))<dz*.97+.02) discard; } }`;
/**
 * Pelapukan prosedural di ruang dunia: belang, debu pasir di sisi atas, noda di kaki, dan lubang tembus pandang di depan pemain.
 * cut = false untuk benda di luar arena: tanpa lubang, GPU bisa melewati piksel yang tertutup.
 * roof = ikut memudar, sand = topeng pasir untuk riak angin, sway = goyangan daun.
 */
export function weather(m, { dust = 0, roof = false, sand = null, sway = 0, cut = true } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, { tSand: { value: sand } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${sway ? `transformed.xz+=vec2(sin(uT*1.7+position.x*.6+position.z*.4),cos(uT*1.3+position.z*.7))*${sway.toFixed(3)}*max(0.,position.y-.2)*.5*uv.x;` : ''}`).replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform vec3 uEye; uniform float uLow; uniform float uRoof,uT; uniform sampler2D tSand; ${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${sand || !cut ? '' : CUT}${roof ? 'if(vW.y>4.15&&uRoof<dz*.98+.01) discard;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${sand ? `{ float rr=length(vW.xz),k=max(texture2D(tSand,vec2(vW.x,-vW.z)/54.4+.5).r,smoothstep(26.,27.,rr)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.375,.16)*(.86+.3*n(vW.xz*.45)),smoothstep(26.2,27.4,rr));
          float d=n(vW.xz*.5)*5.+vW.x*.9+vW.z*.35,f=(1.-smoothstep(12.,34.,length(cameraPosition-vW))); vec2 rp=vec2(.93,.36)*cos(d*7.)*.1*n(vW.xz*.23+7.)*k*f; float g0=n(vW.xz*34.); rp+=(vec2(n(vW.xz*34.+vec2(.4,0.)),n(vW.xz*34.+vec2(0.,.4)))-g0)*.28*k*f;
          normal=normalize(normal+mat3(viewMatrix)*vec3(rp.x,0.,rp.y)); diffuseColor.rgb*=1.+(sin(d*7.)*.05+(g0-.5)*.16)*k*f; diffuseColor.rgb*=.84+.32*n(vW.xz*.22);
          float w=n(vec2(dot(vW.xz,vec2(.8,.3))*.5-uT*1.5,dot(vW.xz,vec2(-.3,.8))*2.4))*n(vW.xz*.3-uT*.35); diffuseColor.rgb+=vec3(.2,.14,.07)*smoothstep(.42,.75,w)*k; }`
      : `{ vec3 wn=inverseTransformDirection(normal,viewMatrix); float a=n(vW.xz*.7+vW.y*.5),b=n(vec2(vW.x+vW.z,vW.y)*2.7),c=n(vW.xz*9.+vW.y*7.); diffuseColor.rgb*=.78+.26*a+.16*b+.08*c;
          float st=n(vec2((vW.x+vW.z)*3.,vW.y*.35))*(1.-abs(wn.y)); diffuseColor.rgb*=1.-.28*smoothstep(.5,.9,st); diffuseColor.rgb*=1.-.3*(1.-smoothstep(0.,1.1,vW.y))*(1.-abs(wn.y))*(.5+b*.5);
          float du=smoothstep(.45,.95,wn.y)*smoothstep(.25,.75,a*.6+b*.4)*${dust.toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.4,.2),du); roughnessFactor=mix(roughnessFactor,1.,du); metalnessFactor*=1.-du; }`}`);
    // urutan kepingan three: normal dihitung sesudah kekasaran, jadi kekasaran masih bisa diubah di atas
  };
  m.customProgramCacheKey = () => `w${dust}${roof}${!!sand}${sway}${cut}`; return m;
}
/** Kain yang tertiup angin; bagian bawah bergerak paling jauh. */
export function cloth(m, roof = false) {
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, G); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float k=1.-uv.y; transformed+=normal*(sin(uT*2.1+position.x*1.3+position.z+uv.y*7.)*.12+sin(uT*3.7+uv.x*6.+position.z)*.05)*k; }').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform vec3 uEye; uniform float uLow; uniform float uRoof;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${CUT}${roof ? 'if(uRoof<dz*.98+.01) discard;' : ''}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.18;'); };
  m.customProgramCacheKey = () => 'cloth' + roof; return m;
}
