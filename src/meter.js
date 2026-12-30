/** Penghitung FPS di layar: FPS nyata, FPS terendah 3 detik terakhir, kerja CPU dan GPU per frame, dan ketajaman gambar. Saat mati tidak mengerjakan apa pun. */
export class Meter {
  constructor(gl) {
    this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.on = false; this.qs = []; this.wait = null; this.open = false;
    this.el = document.createElement('output'); this.el.id = 'fps'; this.el.hidden = true; this.el.setAttribute('aria-live', 'off'); document.querySelector('.modal').before(this.el); this.reset(); // di bawah jendela Settings dan jeda
  }
  /** Kartu grafis di-reset browser: pengukur lama tidak berlaku lagi. */
  renew() { this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.qs = []; this.wait = null; this.open = false; this.reset(); }
  reset() { this.n = this.cpu = this.gpu = this.gn = this.last = 0; this.t0 = 0; this.gaps = []; }
  set(on) { this.on = on; this.el.hidden = !on; this.el.textContent = ''; this.reset(); }
  begin(now) {
    if (!this.on) return; if (this.last) { this.n++; this.gaps.push([now, now - this.last]); } else this.t0 = now; this.last = now; this.c0 = performance.now();
    const { gl, ext } = this; if (!ext) return;
    if (this.wait && gl.getQueryParameter(this.wait, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { this.gpu += gl.getQueryParameter(this.wait, gl.QUERY_RESULT) / 1e6; this.gn++; } this.qs.push(this.wait); this.wait = null; }
    if (!this.wait) { this.wait = this.qs.pop() ?? gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, this.wait); this.open = true; } // satu pengukuran sekaligus: hasilnya datang beberapa frame kemudian
  }
  /** place: nama layar. sharp: skala resolusi 0..1. drawn: false saat layar muat (tidak ada yang digambar). */
  end(now, place, sharp, drawn) {
    if (this.open) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.open = false; }
    if (!this.on) return; if (!drawn) { this.reset(); return; } this.cpu += performance.now() - this.c0;
    if (now - this.t0 < 500 || !this.n) return;
    while (this.gaps.length && now - this.gaps[0][0] > 3000) this.gaps.shift();
    const f = Math.round(this.n * 1000 / (now - this.t0)), low = Math.round(1000 / Math.max(...this.gaps.map((g) => g[1])));
    this.el.innerHTML = `<b>${f} FPS</b> low ${Math.min(low, f)}<br>GPU ${this.gn ? (this.gpu / this.gn).toFixed(1) + ' ms' : 'n/a'} · CPU ${(this.cpu / (this.n + 1)).toFixed(1)} ms<br>${place} · ${Math.round(sharp * 100)}% res`;
    this.el.className = f >= 50 ? '' : f >= 28 ? 'mid' : 'bad'; this.t0 = now; this.n = this.cpu = this.gpu = this.gn = 0;
  }
}
