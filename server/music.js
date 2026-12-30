import { readFile, readdir } from 'node:fs/promises';

const dir = new URL('../dist/music/', import.meta.url), songs = new Map();
for (const f of await readdir(dir).catch(() => [])) if (f.endsWith('.mp3')) songs.set(`/music/${f}`, await readFile(new URL(f, dir)));

/** Penangan /music/*.mp3 dengan Range, supaya browser bisa memutar sambil mengunduh dan mengulang lagu. false kalau bukan lagu. */
export function music(q, r) {
  const b = songs.get(q.url.split('?')[0]); if (!b || !['GET', 'HEAD'].includes(q.method)) return false;
  const h = { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' }, m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? ''), send = (code, d) => { r.writeHead(code, { ...h, 'content-length': d.length }).end(q.method === 'HEAD' ? undefined : d); return true; };
  if (!m || (!m[1] && !m[2])) return send(200, b);
  const from = m[1] ? +m[1] : Math.max(0, b.length - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1;
  if (from > to) { r.writeHead(416, { 'content-range': `bytes */${b.length}` }).end(); return true; }
  h['content-range'] = `bytes ${from}-${to}/${b.length}`; return send(206, b.subarray(from, to + 1));
}
