// Periksa semua bunyi tanpa telinga: lama membuat, puncak, keras rata-rata, titik berat nada, klik di ujung, dan sambungan yang berulang.
// node tools/sound/check.mjs [folder] -> kalau folder diisi, simpan juga sebagai WAV.
import { JOBS, make, SR } from '../../src/synth.js';
import { writeFileSync, mkdirSync } from 'node:fs';
const dir = process.argv[2]; if (dir) mkdirSync(dir, { recursive: true });
export const wav = (chs) => { const n = chs[0].length, c = chs.length, b = Buffer.alloc(44 + n * c * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, chs[k][i])) * 32767), 44 + (i * c + k) * 2); return b; };
// titik berat nada lewat jumlah kuadrat turunan: murah dan cukup untuk membandingkan gelap/terang
const bright = (x) => { let a = 0, b = 0; for (let i = 1; i < x.length; i++) { a += x[i] * x[i]; b += (x[i] - x[i - 1]) ** 2; } return a ? (SR / Math.PI) * Math.asin(Math.min(1, Math.sqrt(b / a) / 2)) : 0; };
let total = 0, bytes = 0, bad = 0;
for (const [kind, name] of JOBS) {
  const t = performance.now(), L = make(kind, name), ms = performance.now() - t; total += ms;
  L.forEach((b, i) => {
    const x = b.data; bytes += x.length * 4; let p = 0, nan = 0, m = 0; for (const v of x) { if (!Number.isFinite(v)) nan++; p = Math.max(p, Math.abs(v)); }
    const w = Math.round(SR * 0.05); for (let k = 0; k + w <= x.length; k += w) { let s = 0; for (let j = k; j < k + w; j++) s += x[j] * x[j]; m = Math.max(m, Math.sqrt(s / w)); }
    const seam = b.loop ? Math.abs(x[0] - x[x.length - 1]) : Math.abs(x[x.length - 1]), flags = [nan && 'NaN', p < 0.3 && kind !== 'room' && 'PELAN', m < 0.06 && kind !== 'room' && 'TIPIS', seam > 0.2 && 'KLIK'].filter(Boolean); if (flags.length) bad++;
    if (i < 1 || flags.length) console.log(kind.padEnd(5), `${name}${L.length > 1 ? `#${i + 1}/${L.length}` : ''}`.padEnd(13), `${(x.length / SR).toFixed(2)}s`.padStart(6), `${i ? '' : ms.toFixed(0)}ms`.padStart(7), `puncak ${p.toFixed(2)} keras ${m.toFixed(2)} nada ${bright(x).toFixed(0).padStart(5)}Hz ujung ${seam.toFixed(3)}`, flags.join(' '));
    if (dir) writeFileSync(`${dir}/${kind}-${name}-${i + 1}.wav`, wav([x]));
  });
}
console.log(`total ${(total / 1000).toFixed(1)}s, ${(bytes / 1048576).toFixed(1)} MB, bermasalah ${bad}`); process.exitCode = bad ? 1 : 0;
