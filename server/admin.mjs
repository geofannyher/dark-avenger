// Buat akun admin atau ganti passwordnya: npm run admin -- <username>
import { createInterface } from 'node:readline/promises';
import { openDb } from './db.js';
import { legacy } from './legacy.js';
import { NAME, Store } from './store.js';

const name = process.argv[2] ?? 'xotiss'; if (!NAME.test(name)) { console.error('Usernames are 3 to 12 letters, numbers or underscores.'); process.exit(1); }
const piped = process.stdin.isTTY ? null : (async function* () { for await (const l of createInterface({ input: process.stdin })) yield l; })();
/** Baca password tanpa menampilkannya di layar. */
async function secret(ask) {
  if (piped) return (await piped.next()).value ?? ''; const i = process.stdin; i.setRawMode(true); process.stdout.write(ask); i.resume(); i.setEncoding('utf8'); let s = ''; // layar disembunyikan sebelum pertanyaannya muncul
  try { return await new Promise((ok) => { const on = (d) => { for (const c of d) { if (c === '\u0003') { process.stdout.write('\n'); process.exit(130); } if (c === '\r' || c === '\n') { i.off('data', on); ok(s); return; } if (c === '\u007f' || c === '\b') s = s.slice(0, -1); else if (c >= ' ') s += c; } }; i.on('data', on); }); } finally { i.pause(); process.stdout.write('\n'); }
}
const store = new Store(await openDb(), { old: legacy() }), [had] = await store.q('SELECT id FROM account WHERE lower(username) = lower($1)', [name]);
console.log(had ? `${name} already exists. It will be an admin.` : `Creating the admin account ${name}.`);
const pass = await secret(had ? 'New password (Enter keeps the current one): ' : 'Password (at least 8 characters, hidden while you type): '); let err = '';
if (!had || pass) { if (pass.length < 8) err = 'Passwords need at least 8 characters.'; else if ((await secret('Same password again: ')) !== pass) err = 'The two passwords are not the same.'; }
if (process.stdin.isTTY) process.stdin.setRawMode(false);
if (!err) { if (had) await store.promote(name, pass || null); else err = (await store.register({ name, pass }, { force: true, role: 'admin' })).err ?? ''; }
await store.close(); if (err) { console.error(`${err} Nothing was changed.`); process.exit(1); } console.log(`Done. Log in as ${name} in the game, then open /xotiss-admin.`);
