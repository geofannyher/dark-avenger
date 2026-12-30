import { createHash } from 'node:crypto';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { promisify } from 'node:util';

/** Halaman game: dikirim terkompresi, tidak diunduh ulang kalau belum berubah, dan browser hanya mau menjalankan skrip milik game ini. */
export async function servePage(html, busy) {
  const text = html.toString(), tag = `"${createHash('sha256').update(html).digest('hex').slice(0, 20)}"`, hashes = [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  const [br, gz] = await Promise.all([promisify(brotliCompress)(html, { params: { [constants.BROTLI_PARAM_QUALITY]: 5, [constants.BROTLI_PARAM_LGWIN]: 22 } }), promisify(gzip)(html)]);
  const head = {
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', etag: tag, vary: 'accept-encoding', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'content-security-policy': `default-src 'none'; script-src ${hashes.join(' ')}; worker-src blob: data:; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; media-src 'self' data: blob:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  };
  return (q, r) => {
    const h = { ...head, ...(q.headers['x-forwarded-proto'] === 'https' && { 'strict-transport-security': 'max-age=15552000' }) };
    if (q.headers['if-none-match']?.replace(/W\//g, '').split(/\s*,\s*/).includes(tag)) { r.writeHead(304, h).end(); return; }
    if (busy(q)) { r.writeHead(429, { 'content-type': 'text/plain', 'retry-after': '60' }).end('Too many requests. Try again in a minute.'); return; }
    const can = q.headers['accept-encoding'] ?? '', [enc, b] = /\bbr\b/.test(can) ? ['br', br] : /\bgzip\b/.test(can) ? ['gzip', gz] : [null, html];
    r.writeHead(200, { ...h, 'content-length': b.length, ...(enc && { 'content-encoding': enc }) }).end(q.method === 'HEAD' ? undefined : b);
  };
}
