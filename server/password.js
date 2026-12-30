import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const N = 2 ** 15, R = 8, P = 3, LEN = 32, BUSY = 40;
// paling banyak dua hitungan sekaligus (32 MB masing-masing), sisanya antre, supaya banjir login tidak mengganggu pertandingan
let run = 0; const queue = [];
async function derive(pass, salt, n, r, p) {
  if (run >= 2) { if (queue.length >= BUSY) throw new Error('too many logins at once'); await new Promise((ok) => queue.push(ok)); } else run++;
  try { return await new Promise((ok, no) => scrypt(pass.normalize('NFKC'), salt, LEN, { N: n, r, p, maxmem: 256 * n * r }, (e, k) => (e ? no(e) : ok(k)))); } finally { const next = queue.shift(); if (next) next(); else run--; }
}
export async function hashPass(pass) { const salt = randomBytes(16); return ['scrypt', N, R, P, salt.toString('base64'), (await derive(pass, salt, N, R, P)).toString('base64')].join('$'); }
// hash pembanding untuk username yang tidak ada, supaya lama jawabannya sama
const NONE = `scrypt$${N}$${R}$${P}$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(LEN).toString('base64')}`;
export async function checkPass(pass, stored) { const [, n, r, p, salt, key] = (stored ?? NONE).split('$'), a = Buffer.from(key, 'base64'), b = await derive(pass, Buffer.from(salt, 'base64'), +n, +r, +p); return timingSafeEqual(a, b) && !!stored; }
