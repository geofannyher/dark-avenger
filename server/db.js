import pg from 'pg';

try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* tanpa .env: pakai variabel lingkungan yang ada */ }

/** Pengaturan koneksi dari alamat Postgres; sertifikat server selalu diperiksa kecuali di komputer sendiri. */
export function pgConfig(url) { const u = new URL(url), local = ['localhost', '127.0.0.1'].includes(u.hostname); for (const k of ['sslmode', 'channel_binding']) u.searchParams.delete(k); return { connectionString: u.href, ssl: !local, enableChannelBinding: !local, connectionTimeoutMillis: 10000, query_timeout: 10000 }; }

/** Satu bentuk untuk dua database: Postgres (Neon) dan 'memory:' (PGlite, untuk tes). Hasil query selalu berupa daftar baris. */
export async function openDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  if (url === 'memory:') {
    const { PGlite } = await import('@electric-sql/pglite'), db = new PGlite(), rows = (c) => async (s, p) => (await c.query(s, p)).rows;
    return { query: rows(db), exec: (s) => db.exec(s), tx: (f) => db.transaction((t) => f(rows(t))), close: () => db.close() };
  }
  // koneksi menganggur cepat ditutup supaya komputasi Neon bisa tidur
  const pool = new pg.Pool({ ...pgConfig(url), max: 6, idleTimeoutMillis: 10000 });
  pool.on('error', (e) => console.error('database:', e.message)); const rows = (c) => async (s, p) => (await c.query(s, p)).rows;
  return {
    query: rows(pool), exec: (s) => pool.query(s), close: () => pool.end(),
    async tx(f) { const c = await pool.connect(); let bad; try { await c.query('BEGIN'); const r = await f(rows(c)); await c.query('COMMIT'); return r; } catch (e) { bad = e; await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(bad?.code ? undefined : bad); } },
  };
}
