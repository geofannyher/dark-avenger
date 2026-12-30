import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { Limit, ipOf } from './api.js';
import { openDb } from './db.js';
import { legacy } from './legacy.js';
import { music } from './music.js';
import { servePage } from './page.js';
import { Store } from './store.js';
import { attach } from './ws.js';

const PORT = Number(process.env.PORT) || 8787, page = await readFile(new URL('../dist/index.html', import.meta.url)).catch(() => null);
if (!page) { console.error('dist/index.html is missing. Run: npm run build'); process.exit(1); }

const store = new Store(await openDb(), { old: legacy() });
const loads = new Limit(60, 60000), songs = new Limit(300, 60000), send = await servePage(page, (q) => !loads.hit(ipOf(q))); // unduhan besar dibatasi per alamat supaya kuota tidak dikuras
// koneksi yang sengaja digantung ditutup dalam belasan detik
const http = createServer({ headersTimeout: 10000, requestTimeout: 15000, connectionsCheckingInterval: 3000 }, async (q, r) => {
  const p = q.url.split('?')[0]; if (await handle(q, r)) return; if (p.startsWith('/music/') && !songs.hit(ipOf(q))) { r.writeHead(429).end(); return; } if (music(q, r)) return;
  if (p === '/health') { r.writeHead(200, { 'content-type': 'text/plain' }).end('ok'); return; }
  if (p !== '/' || !['GET', 'HEAD'].includes(q.method)) { r.writeHead(404).end(); return; }
  send(q, r);
});
const { handle } = attach(http, store);
http.on('upgrade', (q, s) => { if (q.url.split('?')[0] !== '/ws') s.destroy(); });
http.maxConnections = 3000;
process.on('unhandledRejection', (e) => console.error('server:', e));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => process.exit(0));
http.listen(PORT, () => {
  console.log(`Dark Avenger running at http://localhost:${PORT}`);
  for (const a of Object.values(networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log(`  same WiFi: http://${a.address}:${PORT}`);
});
store.ready().then(() => console.log('Accounts: database ready'), (e) => console.error('Accounts: database not reachable yet:', e.message));
