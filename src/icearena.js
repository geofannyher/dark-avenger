import * as THREE from 'three';
import { surface, stone, rnd, rr, pick } from './textures.js';
import { Batch } from './arena.js';
import { shard } from './shapes.js';
import { SIDE } from './raid.js';
import { NOISE, G } from './shade.js';

const H = SIDE + 0.9, ICES = ['#83929d', '#75858f', '#8f9ca5', '#687883', '#7c8b95'];

/** Lantai es: lempeng persegi tak beraturan, retakan putih, salju di tepi, lambang kepingan salju menyala di tengah. */
function floorTex() {
  const N = 2048, u = N / (H * 2), C = N / 2;
  return surface(N, N, (a, h, e) => {
    const n = 11, s = N / n, P = (x, y) => [x * s + (x % n ? Math.sin(x * 12.9 + y * 78.2) * s * 0.13 : 0), y * s + (y % n ? Math.sin(x * 39.3 + y * 11.1) * s * 0.13 : 0)];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)], mx = (q[0][0] + q[2][0]) / 2, my = (q[0][1] + q[2][1]) / 2; stone(a, h, q.map(([i, j]) => [i + Math.sign(mx - i) * 3, j + Math.sign(my - j) * 3]), pick(ICES), 1.4); }
    // retakan bercabang
    const crack = (x, y, an, len, w) => { a.beginPath(); a.moveTo(x, y); h.beginPath(); h.moveTo(x, y); for (let i = 0; i < len; i++) { an += rr(-0.55, 0.55); x += Math.cos(an) * 22; y += Math.sin(an) * 22; a.lineTo(x, y); h.lineTo(x, y); if (w > 1.4 && rnd() < 0.16) { a.stroke(); h.stroke(); crack(x, y, an + pick([-0.9, 0.9]), len * 0.45, w * 0.6); a.strokeStyle = 'rgba(232,248,255,.7)'; a.lineWidth = w; h.lineWidth = w; a.beginPath(); a.moveTo(x, y); h.beginPath(); h.moveTo(x, y); } } a.strokeStyle = 'rgba(232,248,255,.7)'; h.strokeStyle = 'rgba(30,30,30,.8)'; a.lineWidth = w; h.lineWidth = w; a.stroke(); h.stroke(); };
    a.strokeStyle = 'rgba(232,248,255,.7)'; h.strokeStyle = 'rgba(30,30,30,.8)'; for (let i = 0; i < 20; i++) crack(rnd() * N, rnd() * N, rnd() * 6.3, 16, 3.4);
    // lambang di tengah
    const R = 4.6 * u; a.fillStyle = 'rgba(20,48,84,.55)'; a.beginPath(); a.arc(C, C, R, 0, 7); a.fill();
    for (const [c, st, lw] of [[a, '#d4f1ff', 11], [e, '#2f9fe0', 9], [h, '#fff', 10]]) {
      c.save(); c.translate(C, C); c.strokeStyle = st; c.lineWidth = lw; for (const r of [R, R * 0.9]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
      for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -R * 0.84); for (const [d, l] of [[0.34, 0.16], [0.52, 0.22], [0.69, 0.14]]) { c.moveTo(-l * R, -(d + l * 0.75) * R); c.lineTo(0, -d * R); c.lineTo(l * R, -(d + l * 0.75) * R); } c.stroke(); }
      c.restore();
    }
    // salju menumpuk di tepi
    for (let i = 0; i < 420; i++) { const t = rnd() * 4, k = Math.pow(rnd(), 2.2) * 2.6 * u, v = rnd() * N, [x, y] = t < 1 ? [v, k] : t < 2 ? [v, N - k] : t < 3 ? [k, v] : [N - k, v], r = rr(24, 90), g = a.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(225,236,244,.3)'); g.addColorStop(1, 'rgba(236,246,255,0)'); a.fillStyle = g; a.fillRect(x - r, y - r, r * 2, r * 2); }
  }, { emissive: true, strength: 2.2, base: '#2b3640', grainAmt: 0.4 });
}

/** Arena boss: pelataran es persegi di atas jurang beku. Lampu dipinjam dari arena utama supaya shader tidak dibuat ulang. */
export function buildIce(scene, { hemi, sun, rim, pts, root: stoneRoot }) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const ft = floorTex(), floor = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2), new THREE.MeshStandardMaterial({ map: ft.map, normalMap: ft.normalMap, roughness: 0.34, metalness: 0.12, color: '#8f9ba4', emissiveMap: ft.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0.6, envMapIntensity: 0.7 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
  const wall = surface(512, 512, (a, h) => { for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) { const o = y % 2 ? 85 : 0; stone(a, h, [[x * 170 + o + 3, y * 128 + 3], [x * 170 + o + 167, y * 128 + 3], [x * 170 + o + 167, y * 128 + 125], [x * 170 + o + 3, y * 128 + 125]], pick(ICES)); } }, { strength: 2.4, grainAmt: 0.5 });
  const block = new THREE.MeshStandardMaterial({ map: wall.map, normalMap: wall.normalMap, vertexColors: true, roughness: 0.5, metalness: 0.05 }), ice = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.15, flatShading: true, emissive: '#1a5a96', emissiveIntensity: 0.55, envMapIntensity: 1.6 }), snow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, color: '#8d99a3' });
  const B = new Batch(), I = new Batch(), W = new Batch(), A = '#8c99a3', D = '#5c6a75';
  const cry = (r, h, x, y, z, rx = 0, rz = 0, col = pick(['#8fdcff', '#5cb4ea', '#a9e8ff'])) => I.add(shard(r, h, 0, 0, 0, rx, rz), col, x, y, z), drift = (x, y, z, sx, sy, sz) => W.add(new THREE.SphereGeometry(1, 12, 7).scale(sx, sy, sz), '#dcebf8', x, y, z);
  B.box(H * 2, 26, H * 2, D, 0, -13.05, 0); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const v = (i - 4) * 3.4; B.box(1, 24, 0.8, D, v, -13, s * (H + 0.3)); B.box(0.8, 24, 1, D, s * (H + 0.3), -13, v); }
  // pagar rendah, patah di beberapa tempat, es menggantung di sisi luar
  for (let i = 0; i < 15; i++) for (let k = 0; k < 4; k++) {
    const v = (i - 7) * 2, s = k % 2 ? 1 : -1, [x, z] = k < 2 ? [v, s * H] : [s * H, v], w = k < 2 ? [2, 0.7] : [0.7, 2]; if (k === 0 && Math.abs(v) < 4.5) continue; const hh = k === 1 ? 0.42 : rr(0.45, 0.85);
    B.box(w[0], hh, w[1], A, x, hh / 2, z); drift(x + rr(-0.4, 0.4), hh, z, w[0] * 0.48, rr(0.08, 0.14), w[1] * 0.42);
    for (let q = 0; q < 3; q++) cry(rr(0.09, 0.2), rr(1, 3), x + (k < 2 ? rr(-0.9, 0.9) : s * 0.4), -0.1, z + (k < 2 ? s * 0.4 : rr(-0.9, 0.9)), Math.PI);
  }
  // tiang patah berjajar di sisi, seperti reruntuhan yang membeku
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = s * (H + 0.2), z = -11 + i * 5.2, hh = [4.6, 2.2, 3.8, 1.5, 2.6][(i + (s > 0 ? 2 : 0)) % 5]; B.box(1.9, 0.5, 1.9, A, x, 0.25, z); B.add(new THREE.CylinderGeometry(0.62, 0.7, hh, 10), A, x, 0.5 + hh / 2, z, rnd() * 3, [3, hh * 0.35]); drift(x, 0.5 + hh, z, 0.66, 0.2, 0.66); if (hh > 3.5) B.box(1.7, 0.4, 1.7, A, x, 0.7 + hh, z); cry(0.3, rr(1, 1.7), x - s * 0.7, 0.2, z + 0.7, 0.25, s * 0.35); cry(0.2, rr(0.7, 1.1), x - s * 0.5, 0.2, z - 0.8, -0.3, s * 0.3); }
  // singgasana es di utara
  for (let i = 0; i < 4; i++) B.box(9 - i * 1.6, 0.6, 5 - i * 0.9, A, 0, 0.3 + i * 0.6, -H - 2.4 - i * 0.35); B.box(3.2, 6.5, 1, D, 0, 5.2, -H - 4.6); B.box(4.4, 1, 2.4, A, 0, 2.8, -H - 3.7);
  for (let i = -5; i <= 5; i++) cry(0.75 - Math.abs(i) * 0.045, 8.5 - Math.abs(i) * 1.05, i * 1.05, 1.6, -H - 4.9 - Math.abs(i) * 0.12, -0.08, -i * 0.13);
  // bongkah kristal di tiap sudut
  const corners = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (H + 0.1), z = sz * (H + 0.1), k = sz > 0 ? 0.55 : 1; for (const [dx, dz, h, r, t] of [[0, 0, 5.4, 0.85, 0], [1, 0.3, 3.8, 0.6, 0.35], [0.2, 1, 3.4, 0.55, 0.3], [-0.9, 0.4, 2.6, 0.45, -0.4], [0.3, -0.9, 2.4, 0.42, -0.35]]) cry(r * k, h * k, x + dx * sx, -0.2, z + dz * sz, t * sz * 0.8, -t * sx); drift(x, 0, z, 1.9 * k, 0.45, 1.9 * k); corners.push([x * 0.93, z * 0.93]); }
  // puncak es di jurang
  for (let i = 0; i < 120; i++) { const t = rnd() * 6.283, d = rr(24, 74), top = d > 50 ? rr(-6, 8) : rr(-18, -6), h = rr(14, 26); cry(rr(1.3, 3.6), h, Math.cos(t) * d, top - h * 0.85, Math.sin(t) * d, rr(-0.14, 0.14), rr(-0.14, 0.14), pick(['#3f6f9c', '#4f86b4', '#31597f'])); }
  const mb = B.mesh(block), mi = I.mesh(ice), mw = W.mesh(snow, false); root.add(mb, mi, mw);
  const mist = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float t; varying vec2 vP; ${NOISE}
      void main(){ vec2 p=vP*.08; float v=n(p+t*.06)*.5+n(p*2.1-t*.08)*.3+n(p*4.3+t*.1)*.2; float a=smoothstep(.3,.85,v)*.6*(1.-smoothstep(50.,95.,length(vP))); gl_FragColor=vec4(mix(vec3(.05,.1,.18),vec3(.3,.46,.62),v),a); }` });
  for (const y of [-5, -10, -16]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mist); m.rotation.x = -Math.PI / 2; m.position.y = y; root.add(m); }
  // salju turun mengikuti kamera
  const n = 700, sp = new Float32Array(n * 3).map(() => Math.random()), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const fall = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, o: { value: new THREE.Vector3() } }, vertexShader: `uniform float t; uniform vec3 o; varying float a; void main(){ vec3 s=vec3(34.,14.,30.); vec3 p=position*s+vec3(t*1.6+sin(t*.9+position.z*40.)*.5,-t*(1.6+position.x*1.6),t*.5); p=mod(p-o+s*.5,s)+o-s*.5; p.y=mod(p.y,14.); a=smoothstep(0.,1.,p.y)*(1.-smoothstep(11.,14.,p.y)); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=(40.+position.y*50.)/-m.z; }`, fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(.88,.95,1.,(1.-smoothstep(.2,1.,d))*.75*a); }' });
  const flakes = new THREE.Points(sg, fall); flakes.frustumCulled = false; flakes.renderOrder = 8; root.add(flakes);

  const base = { hemi: [hemi.color.clone(), hemi.groundColor.clone(), hemi.intensity], sun: [sun.color.clone(), sun.intensity], rim: [rim.color.clone(), rim.intensity], fog: scene.fog.color.clone(), d: scene.fog.density, p: pts.map((p) => [p.color.clone(), p.position.clone(), p.distance]) };
  return {
    root,
    /** Tukar arena batu dan arena es. */
    show(on) {
      root.visible = on; stoneRoot.visible = !on; const F = on ? new THREE.Color('#16293f') : base.fog; scene.fog.color.copy(F); scene.background.copy(F); scene.fog.density = on ? 0.0125 : base.d;
      if (on) { hemi.color.set('#c2d2e2'); hemi.groundColor.set('#34424f'); hemi.intensity = 0.75; sun.color.set('#e4f0ff'); sun.intensity = 1.9; sun.shadow.radius = 2; rim.color.set('#4aa8ff'); rim.intensity = 1.5; } else { hemi.color.copy(base.hemi[0]); hemi.groundColor.copy(base.hemi[1]); hemi.intensity = base.hemi[2]; sun.color.copy(base.sun[0]); sun.intensity = base.sun[1]; sun.shadow.radius = 3.2; rim.color.copy(base.rim[0]); rim.intensity = base.rim[1]; }
      pts.forEach((p, i) => { if (!on) { p.color.copy(base.p[i][0]); p.position.copy(base.p[i][1]); p.distance = base.p[i][2]; return; } const c = i < 4 ? corners[i] : [[0, -H - 0.5], [0, -4], [-H, 1], [H, 1]][i - 4]; p.color.set(i === 5 ? '#3aa0ff' : '#5cc4ff'); p.position.set(c[0], i === 5 ? 1.4 : 2.6, c[1]); p.distance = 15; });
    },
    update(t, dt, focus) { mist.uniforms.t.value = fall.uniforms.t.value = t; fall.uniforms.o.value.set(focus.x, 0, focus.z); pts.forEach((p, i) => { p.intensity = (i === 5 ? 7 : 20) * (0.9 + 0.1 * Math.sin(t * 1.7 + i * 1.9)); }); G.uSun.value.set(0.3, 0.88, 0.33); sun.position.set(focus.x + 8, 24, focus.z + 9); sun.target.position.set(focus.x, 0, focus.z - 1); return null; },
  };
}
