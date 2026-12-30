import * as THREE from 'three';
import { angDiff } from './game.js';
import { DIRS, END, PLAT, PLAT_W, R, ROAD_W } from './map.js';
import { SIDE } from './raid.js';

const FOV = 58, ease = (k, dt) => 1 - Math.exp(-dt * k);
/** Kamera masih di dalam arena mode ini, tidak menembus tribun, pagar, atau dinding jalan. */
function room(g, x, z) {
  if (g.teams) return Math.hypot(x, z) <= 29.3; if (g.raid) return Math.abs(x) <= SIDE + 0.5 && z >= -SIDE - 0.5 && z <= SIDE + 4; if (Math.hypot(x, z) <= R - 0.2) return true;
  return DIRS.some(([dx, dz], i) => { const along = x * dx + z * dz, side = Math.abs(x * dz - z * dx); return g.gates[i] && along > 0 && (along < PLAT ? side < ROAD_W : side < PLAT_W && along < END + 5); });
}

/**
 * Kamera belakang untuk semua mode: mengejar dari belakang bahu. Berputar sendiri mengikuti arah lari dan lawan yang sedang dilawan,
 * atau dipegang pemain lewat mouse dan panah kiri kanan. Tidak pernah menembus menara.
 */
export class Chase {
  constructor(cam) { this.cam = cam; this.at = new THREE.Vector3(); this.look = new THREE.Vector3(); this.yaw = Math.PI; this.pitch = 0.23; this.w = 0; this.hold = 0; this.heat = 0; this.dist = this.d = 5.9; this.snap = false; this.fov = FOV; this.tgt = null; this.kx = this.kz = 0; }
  reset(f) { this.at.set(f.x, f.y, f.z); this.yaw = f.yaw; this.w = this.hold = this.heat = 0; this.d = this.dist; this.tgt = null; }
  /** Geser mouse dalam piksel. */
  mouse(dx, dy) { const c = (v) => Math.max(-90, Math.min(90, v)); this.yaw -= c(dx) * 0.0026; this.pitch = Math.max(-0.06, Math.min(0.75, this.pitch + c(dy) * 0.0018)); this.hold = 1.6; this.w = 0; }
  /** Tombol arah menurut layar menjadi arah di dunia. Hasilnya ditulis ke I. */
  steer(I) { const x = I.mx, f = -I.mz, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.kx = x; this.kz = f; I.mx = s * f - c * x; I.mz = c * f + s * x; }

  /** Lawan yang sedang dihadapi: tetap sampai gugur, menjauh, atau tertutup menara. */
  rival(g, f) {
    const ok = (e, r) => g.foe(f, e) && !e.dead && Math.hypot(e.x - f.x, e.z - f.z) < r && (g.map.clear?.(f.x, f.y + 1.3, f.z, e.x, e.y + 1.3, e.z) ?? true); if (this.tgt && ok(this.tgt, 15)) return this.tgt;
    let best = null, bs = 1e9; for (const e of g.f) { if (!ok(e, 12)) continue; const s = Math.hypot(e.x - f.x, e.z - f.z) + Math.abs(angDiff(Math.atan2(e.x - f.x, e.z - f.z), this.yaw)) * 3; if (s < bs) { bs = s; best = e; } } return (this.tgt = best);
  }
  /** Kunci untuk Archer dan Mage: musuh yang paling dekat ke tengah layar. Dari kamera atas (yaw kosong), musuh terdekat. Sasaran lama didahulukan supaya tidak loncat-loncat. */
  lockOn(g, f, R, old, yaw = null) {
    let best = null, bs = 1e9;
    for (const e of g.f) {
      if (!g.foe(f, e) || e.dead || e.gone) continue; const d = Math.hypot(e.x - f.x, e.z - f.z) - e.r; if (d > R) continue; const a = yaw === null ? 0 : Math.abs(angDiff(Math.atan2(e.x - f.x, e.z - f.z), yaw)); if (a > 0.85 && d > 1.5) continue;
      const s = a * 8 + d * (yaw === null ? 1 : 0.25) - (e === old ? 1.2 : 0); if (s < bs && (g.map.clear?.(f.x, f.y + 1.35, f.z, e.x, e.y + 1.1, e.z) ?? true)) { bs = s; best = e; }
    }
    return best;
  }
  /** Seberapa menghalangi petarung f di antara kamera dan tokoh yang diikuti: 0 tidak, 0.8 persis di depan lensa. */
  block(f, eye) {
    if (f === eye) return 0; const c = this.cam.position, b = f.boss ? 1.6 : 0, // badan boss lebih lebar
      ex = eye.x - c.x, ey = eye.y + 1.2 - c.y, ez = eye.z - c.z, x = f.x - c.x, y = f.y + 1.2 - c.y, z = f.z - c.z, k = (x * ex + y * ey + z * ez) / (ex * ex + ey * ey + ez * ez);
    const near = Math.hypot(x, y, z); if (near < 2.7 + b && k > -0.1) return 0.8 * Math.min(1, (2.7 + b - near) / 0.7); if (k < 0 || k > 0.9) return 0; const d = Math.hypot(x - ex * k, y - ey * k, z - ez * k); return 0.8 * Math.max(0, Math.min(1, (1.35 + b - d) / 0.6));
  }
  /** turn = panah kiri kanan (-1 sampai 1), orbit = memutari pemenang di akhir pertandingan, follow = menonton teman. */
  update(dt, g, eye, { turn = 0, orbit = false, follow = false } = {}) {
    this.hold -= dt; this.heat = eye.act && eye.act !== 'roll' && g.phase === 'fight' ? 2.4 : this.heat - dt; let w = 0;
    if (orbit) { const a = angDiff(eye.yaw + Math.PI - 0.45, this.yaw); w = Math.max(-2.2, Math.min(2.2, a * 1.8)); } else if (turn) { w = -turn * 2.6; this.hold = 0.8; }
    else if (this.hold <= 0) {
      const e = this.heat > 0 ? this.rival(g, eye) : null, a = e && angDiff(Math.atan2(e.x - eye.x, e.z - eye.z), this.yaw);
      if (e && Math.abs(a) < 2.7) w = Math.abs(a) < 0.12 ? 0 : Math.max(-2.5, Math.min(2.5, a * 2.4)); else if (follow) w = eye.moving > 0.2 ? Math.max(-1.6, Math.min(1.6, angDiff(eye.yaw, this.yaw) * 1.3)) : 0; else if (eye.moving > 0.1) w = -this.kx * (this.kz > 0 ? 1.45 : 0.85);
    }
    this.w += (w - this.w) * ease(turn ? 16 : 7, dt); this.yaw += this.w * dt;
    if (Math.hypot(eye.x - this.at.x, eye.z - this.at.z) > 7) this.at.set(eye.x, eye.y, eye.z);
    this.at.x += (eye.x - this.at.x) * ease(13, dt); this.at.z += (eye.z - this.at.z) * ease(13, dt); this.at.y += (eye.y - this.at.y) * ease(7, dt);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), p = orbit ? 0.16 : this.pitch, big = orbit && eye.boss, D = big ? 10 : orbit ? 4.4 : this.dist, hx = this.at.x, hy = this.at.y + (big ? 3 : 1.6), hz = this.at.z, bx = -s * Math.cos(p), by = Math.sin(p), bz = -c * Math.cos(p);
    // titik kedua sedikit di atas lensa: kamera tidak menyelip di balok bawah jembatan
    let far = D; for (let d = 0.6; d <= D; d += 0.2) if (g.map.blocked(hx + bx * d, hy + by * d, hz + bz * d) || g.map.blocked(hx + bx * d, hy + by * d + 0.6, hz + bz * d) || !room(g, hx + bx * d, hz + bz * d)) { far = Math.max(1.5, d - 0.35); break; }
    this.d += (far - this.d) * (this.snap ? 1 : ease(far < this.d ? 22 : 3.2, dt)); this.snap = false;
    // geser sedikit ke kiri supaya badan sendiri tidak menutupi lawan di depan
    const o = orbit ? 0 : 0.42 * Math.min(1, this.d / D), up = Math.max(0, 1 - this.d / Math.min(D, 4.2)) * 2.3, cam = this.cam; // terjepit dinding: kamera naik, melihat dari atas kepala
    cam.position.set(hx + bx * this.d + c * o, hy + by * this.d + up, hz + bz * this.d - s * o); this.look.set(hx + s * 4 + c * o, hy - 0.05 - (orbit ? 0.35 : 0) - up * 0.55, hz + c * 4 - s * o);
    const v = FOV + (g.phase === 'end' ? -8 : Math.min(1, eye.moving ?? 0) * 3 + (eye.act === 'dash' || eye.act === 'charge' ? 5 : 0)); this.fov += (v - this.fov) * ease(4, dt); if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}
