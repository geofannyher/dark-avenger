// Pekerja latar: menghitung semua bunyi tanpa mengganggu gambar.
import { JOBS, make } from './synth.js';
for (const [kind, name] of JOBS) { const list = make(kind, name); postMessage({ kind, name, list }, list.map((b) => b.data.buffer)); }
postMessage({ done: true }); close();
