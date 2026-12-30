import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// server online ikut jalan di mode dev, dengan database yang sama dari .env
const online = { name: 'room-online', async configureServer(s) {
  const [{ attach }, { openDb }, { Store }, { legacy }] = await Promise.all(['ws', 'db', 'store', 'legacy'].map((f) => import(new URL(`./server/${f}.js`, import.meta.url).href)));
  const { handle } = attach(s.httpServer, new Store(await openDb(), { old: legacy() })); s.middlewares.use((q, r, next) => handle(q, r).then((done) => done || next(), next));
} };
export default defineConfig({ plugins: [viteSingleFile(), online], build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 4000 } });
