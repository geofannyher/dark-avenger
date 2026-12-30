import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { CLASS_IDS } from '../src/classes.js';
import { cleanGears } from '../src/gear.js';

const FILE = fileURLToPath(new URL('../data/dark-avenger.db', import.meta.url)), STEP = 1000;
/** Akun lama yang menempel di browser (SQLite, hanya dibaca). Hasilnya fungsi: kunci browser -> { key, cash, items, gear } atau null. */
export function legacy(file = FILE) {
  if (!existsSync(file)) return () => null; const db = new DatabaseSync(file, { readOnly: true });
  const find = db.prepare('SELECT id, cash, gear FROM player WHERE key = ?'), items = db.prepare('SELECT item FROM item WHERE player = ?');
  return (raw) => {
    if (typeof raw !== 'string' || !/^[0-9a-f]{32}$/.test(raw)) return null; const key = createHash('sha256').update(raw).digest('hex'), r = find.get(key); if (!r) return null;
    return { key, cash: r.cash, gear: cleanGears(JSON.parse(r.gear)), items: items.all(r.id).map(({ item }) => [CLASS_IDS[Math.floor(item / STEP)], item % STEP]).filter(([c]) => c) };
  };
}
