import { createHash, randomBytes } from 'node:crypto';
import { CASH, ITEM_COUNT, PRICE, cleanGear, cleanGears, fits, itemId, itemOf, owns, worth } from '../src/gear.js';
import { CLASS_IDS } from '../src/classes.js';
import { checkPass, hashPass } from './password.js';

const DAYS = 30, PAGE = 50, CASH_MAX = 1e9, GIFT_MAX = 1e6;
const line = (v, n) => (typeof v === 'string' ? v : '').replace(/[^\S\n]+/g, ' ').replace(/[^\P{C}\n]/gu, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
/** Nama ini tidak bisa didaftarkan dari game. Akun admin dibuat dengan: npm run admin -- <nama> */
const ADMINS = (process.env.ADMIN_NAMES || 'xotiss').split(',').map((n) => n.trim().toLowerCase()).filter(Boolean), RESERVED = new Set([...ADMINS, 'admin', 'moderator', 'support', 'system']);
export const NAME = /^[A-Za-z0-9_]{3,12}$/;
// nama tiruan staf: x0tiss, Admin_1, dan sejenisnya disamakan dulu bentuknya, lalu dicocokkan di awal atau akhir nama
const plain = (n) => n.toLowerCase().replace(/_/g, '').replace(/[013457l]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', l: 'i' })[c]), STAFF = [...ADMINS, 'admin', 'moderator', 'developer', 'gamemaster', 'official', 'darkavenger'].map(plain), EXACT = new Set(['support', 'system', 'staff', 'owner', 'server', 'mod', 'gm', 'dev'].map(plain));
export const posing = (n) => { const p = plain(n), q = plain(n.replace(/[\d_]+$/, '')); return RESERVED.has(n.toLowerCase()) || [p, q].some((x) => EXACT.has(x) || STAFF.some((s) => x.startsWith(s) || x.endsWith(s))); };

const SCHEMA = `SELECT pg_advisory_xact_lock(726101);
CREATE TABLE IF NOT EXISTS account (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username TEXT NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,12}$'),
  pass TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'admin')),
  cash INTEGER NOT NULL DEFAULT 0 CHECK (cash >= 0),
  gear JSONB NOT NULL,
  old_key TEXT UNIQUE,
  banned_at TIMESTAMPTZ, ban_reason TEXT, banned_by INTEGER REFERENCES account,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), seen_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS account_username ON account (lower(username));
CREATE TABLE IF NOT EXISTS session (token TEXT PRIMARY KEY, account INTEGER NOT NULL REFERENCES account ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL);
CREATE INDEX IF NOT EXISTS session_account ON session (account);
CREATE TABLE IF NOT EXISTS item (account INTEGER NOT NULL REFERENCES account ON DELETE CASCADE, cls TEXT NOT NULL, item SMALLINT NOT NULL, PRIMARY KEY (account, cls, item));
CREATE TABLE IF NOT EXISTS ledger (id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY, account INTEGER NOT NULL REFERENCES account ON DELETE CASCADE, delta INTEGER NOT NULL, why TEXT NOT NULL, ref TEXT UNIQUE, by_admin INTEGER REFERENCES account, at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS ledger_account ON ledger (account, id);
CREATE TABLE IF NOT EXISTS friend (a INTEGER NOT NULL REFERENCES account ON DELETE CASCADE, b INTEGER NOT NULL REFERENCES account ON DELETE CASCADE, ok BOOLEAN NOT NULL DEFAULT false, at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (a, b), CHECK (a <> b));
CREATE UNIQUE INDEX IF NOT EXISTS friend_pair ON friend (least(a, b), greatest(a, b));
CREATE INDEX IF NOT EXISTS friend_b ON friend (b);
CREATE TABLE IF NOT EXISTS played (ref TEXT PRIMARY KEY, account INTEGER NOT NULL REFERENCES account ON DELETE CASCADE, mode TEXT NOT NULL, won BOOLEAN NOT NULL, kills INTEGER NOT NULL, deaths INTEGER NOT NULL, dmg INTEGER NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS played_account ON played (account);
CREATE TABLE IF NOT EXISTS news (id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY, account INTEGER REFERENCES account ON DELETE CASCADE, title TEXT NOT NULL, body TEXT NOT NULL, cash INTEGER NOT NULL DEFAULT 0, by_admin INTEGER REFERENCES account, at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS news_read (account INTEGER PRIMARY KEY REFERENCES account ON DELETE CASCADE, upto INTEGER NOT NULL);`;

// kabar otomatis yang tersimpan sebelum 'cash' berganti nama jadi 'gold'
const OLD_WORD = `replace(n.title, 'You received cash', 'You received gold') AS title, replace(n.body, 'The developer added cash to your account.', 'The developer added gold to your account.') AS body`;
const COLS = `a.id, a.username, a.role, a.cash, a.gear, COALESCE((SELECT json_agg(json_build_array(i.cls, i.item) ORDER BY i.item) FROM item i WHERE i.account = a.id), '[]') AS items`;
const digest = (token) => createHash('sha256').update(token).digest('hex');
const view = (r) => { const own = Object.fromEntries(CLASS_IDS.map((c) => [c, []])); for (const [c, i] of r.items) own[c]?.push(i); return { id: r.id, name: r.username, role: r.role, cash: r.cash, own, gear: cleanGears(r.gear) }; };

/** Akun, sesi, item, dan riwayat cash. Setiap perubahan cash punya baris di ledger. old: pencari akun lama (legacy.js). */
export class Store {
  constructor(db, { start = CASH.start, old = () => null } = {}) { this.db = db; this.start = start; this.old = old; }
  /** Tabel dibuat saat pertama dipakai; kalau database sedang mati, dicoba lagi di permintaan berikutnya. */
  ready() { return (this.up ??= Promise.resolve(this.db.exec(SCHEMA)).catch((e) => { this.up = null; throw e; })); }
  async q(sql, p) { await this.ready(); return this.db.query(sql, p); }
  async tx(f) { await this.ready(); return this.db.tx(f); }

  // ---------- masuk ----------
  /** { name, pass, key } -> { err } atau { id, moved }. force: dipakai skrip admin untuk nama yang dipesan. */
  async register({ name, pass, key }, { force = false, role = 'player' } = {}) {
    if (typeof name !== 'string' || !NAME.test(name)) return { err: 'Usernames are 3 to 12 letters, numbers or underscores.' };
    if (typeof pass !== 'string' || pass.length < 8) return { err: 'Passwords need at least 8 characters.' }; if (pass.length > 128) return { err: 'That password is too long.' };
    if (pass.toLowerCase() === name.toLowerCase()) return { err: 'Your password cannot be your username.' };
    const taken = { err: 'That username is taken.' }; if (!force && posing(name)) return taken; const hash = await hashPass(pass);
    return this.tx(async (t) => {
      const [a] = await t('INSERT INTO account (username, pass, role, cash, gear) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (lower(username)) DO NOTHING RETURNING id', [name, hash, role, this.start, JSON.stringify(cleanGears())]); if (!a) return taken;
      await t("INSERT INTO ledger (account, delta, why) VALUES ($1, $2, 'start')", [a.id, this.start]); return { id: a.id, moved: await this.claim(t, a.id, key) };
    });
  }
  async login({ name, pass, key }) {
    const bad = { err: 'Wrong username or password.' }; if (typeof name !== 'string' || typeof pass !== 'string' || pass.length > 128) return bad;
    const [a] = NAME.test(name) ? await this.q('SELECT id, pass, banned_at, ban_reason FROM account WHERE lower(username) = lower($1)', [name]) : []; if (!(await checkPass(pass, a?.pass))) return bad;
    if (a.banned_at) return { err: `This account is banned.${a.ban_reason ? ` Reason: ${a.ban_reason}` : ''}`, banned: true };
    return { id: a.id, moved: await this.tx((t) => this.claim(t, a.id, key)) };
  }
  /** Pindahkan cash dan item dari akun lama di browser ini, sekali untuk tiap akun lama dan sekali untuk tiap akun baru. */
  async claim(t, id, key) {
    const old = this.old(key); if (!old) return null; const [me] = await t('SELECT cash, old_key FROM account WHERE id = $1 FOR UPDATE', [id]); if (me.old_key || (await t('SELECT 1 FROM account WHERE old_key = $1', [old.key])).length) return null;
    const delta = Math.max(-me.cash, old.cash - this.start); await t('UPDATE account SET old_key = $2, cash = cash + $3, gear = $4 WHERE id = $1', [id, old.key, delta, JSON.stringify(old.gear)]);
    await t('INSERT INTO item (account, cls, item) SELECT $1::int, c, i FROM unnest($2::text[], $3::int[]) AS x(c, i) ON CONFLICT DO NOTHING', [id, old.items.map((i) => i[0]), old.items.map((i) => i[1])]);
    await t("INSERT INTO ledger (account, delta, why) VALUES ($1, $2, 'moved from browser account')", [id, delta]); return { cash: me.cash + delta, items: old.items.length };
  }
  async open(id) { const token = randomBytes(32).toString('base64url'); await this.q(`WITH x AS (DELETE FROM session WHERE account = $2 AND expires_at < now()) INSERT INTO session (token, account, expires_at) VALUES ($1, $2, now() + interval '${DAYS} days')`, [digest(token), id]); return token; }
  /** Akun pemilik sesi, atau null kalau sesinya habis atau akunnya diblokir. */
  async who(token) { if (!token) return null; const [r] = await this.q(`SELECT ${COLS} FROM session s JOIN account a ON a.id = s.account WHERE s.token = $1 AND s.expires_at > now() AND a.banned_at IS NULL`, [digest(token)]); return r ? view(r) : null; }
  async leave(token) { if (token) await this.q('DELETE FROM session WHERE token = $1', [digest(token)]); }
  async seen(id) { await this.q('UPDATE account SET seen_at = now() WHERE id = $1', [id]); }

  // ---------- cash dan item ----------
  async get(id) { const [r] = await this.q(`SELECT ${COLS} FROM account a WHERE a.id = $1`, [id]); return r ? view(r) : null; }
  /** Beli sekaligus semua atau tidak sama sekali. Item yang sudah dimiliki dilewati, jadi klik dobel tidak menagih dua kali. */
  async buy(id, cls, items) {
    if (!CLASS_IDS.includes(cls)) return 'Unknown class.';
    if (!Array.isArray(items) || !items.length || items.length > ITEM_COUNT || !items.every((i) => fits(i, cls))) return 'Unknown item.';
    return this.tx(async (t) => {
      const [me] = await t('SELECT cash FROM account WHERE id = $1 FOR UPDATE', [id]), own = (await t('SELECT item FROM item WHERE account = $1 AND cls = $2', [id, cls])).map((r) => r.item);
      const want = [...new Set(items)].filter((i) => !owns(own, i)), price = want.map((i) => PRICE[itemOf(i)[0]]), cost = price.reduce((n, p) => n + p, 0);
      if (cost > me.cash) return 'Not enough gold.'; if (!want.length) return null;
      await t(`WITH a AS (UPDATE account SET cash = cash - $3 WHERE id = $1), i AS (INSERT INTO item (account, cls, item) SELECT $1::int, $2::text, unnest($4::int[]))
        INSERT INTO ledger (account, delta, why) SELECT $1::int, -p, 'buy ' || $2::text || ' ' || i FROM unnest($4::int[], $5::int[]) AS x(i, p)`, [id, cls, cost, want, price]); return null;
    });
  }
  /** Jual satu item setengah harga. Yang sedang dipakai diganti Basic. Set Basic milik semua orang, jadi tidak bisa dijual. */
  async sell(id, cls, item) {
    if (!CLASS_IDS.includes(cls)) return 'Unknown class.'; if (!fits(item, cls)) return 'Unknown item.'; const [slot, set] = itemOf(item); if (!set) return 'Basic gear is free and has no value.';
    return this.tx(async (t) => {
      const [me] = await t('SELECT gear FROM account WHERE id = $1 FOR UPDATE', [id]); if (!(await t('DELETE FROM item WHERE account = $1 AND cls = $2 AND item = $3 RETURNING item', [id, cls, item])).length) return 'You do not own that item.';
      const gear = cleanGears(me.gear); if (gear[cls][slot] === set) gear[cls][slot] = 0;
      await t('UPDATE account SET cash = cash + $2, gear = $3 WHERE id = $1', [id, worth(item), JSON.stringify(gear)]); await t('INSERT INTO ledger (account, delta, why) VALUES ($1, $2, $3)', [id, worth(item), `sell ${cls} ${item}`]); return null;
    });
  }
  async wear(id, cls, gear) {
    if (!CLASS_IDS.includes(cls)) return 'Unknown class.';
    const g = cleanGear(gear, cls);
    return this.tx(async (t) => { // dikunci supaya item yang sedang dijual tidak bisa dipasang bersamaan
      const [me] = await t('SELECT gear FROM account WHERE id = $1 FOR UPDATE', [id]), own = (await t('SELECT item FROM item WHERE account = $1 AND cls = $2', [id, cls])).map((r) => r.item);
      if (!g.every((set, slot) => owns(own, itemId(slot, set)))) return 'You do not own that item yet.';
      await t('UPDATE account SET gear = $2 WHERE id = $1', [id, JSON.stringify({ ...cleanGears(me.gear), [cls]: g })]); return null;
    });
  }
  /** Tambah cash dan kembalikan saldo. ref membuat hadiah yang sama hanya masuk sekali walau dikirim ulang. */
  async pay(id, amount, why, ref = null) {
    const [r] = await this.q(`WITH l AS (INSERT INTO ledger (account, delta, why, ref) SELECT $1::int, $2::int, $3::text, $4::text WHERE $2::int > 0 ON CONFLICT (ref) DO NOTHING RETURNING delta)
      UPDATE account SET cash = cash + COALESCE((SELECT delta FROM l), 0) WHERE id = $1 RETURNING cash`, [id, amount, why, ref]); return r.cash;
  }

  // ---------- teman dan statistik ----------
  /** Baris friend: a yang mengajak, b yang diajak, ok setelah diterima. */
  friends(id) { return this.q('SELECT x.id, x.username AS name, f.ok, f.a = $1 AS mine FROM friend f JOIN account x ON x.id = CASE WHEN f.a = $1 THEN f.b ELSE f.a END WHERE $1 IN (f.a, f.b) AND x.banned_at IS NULL ORDER BY lower(x.username)', [id]); }
  /** Kirim ajakan. Kalau orangnya sudah lebih dulu mengajak, langsung berteman. */
  async befriend(id, name) {
    const [o] = typeof name === 'string' && NAME.test(name) ? await this.q('SELECT id, username FROM account WHERE lower(username) = lower($1) AND banned_at IS NULL', [name]) : []; if (!o) return { err: 'No player has that username.' }; if (o.id === id) return { err: 'That is your own username.' };
    const [n] = await this.q('SELECT count(*)::int AS n FROM friend WHERE $1 IN (a, b)', [id]); if (n.n >= 100) return { err: 'Your friend list is full.' };
    const [r] = await this.q('INSERT INTO friend (a, b) VALUES ($1, $2) ON CONFLICT (least(a, b), greatest(a, b)) DO UPDATE SET ok = friend.ok OR friend.a = $2 RETURNING ok', [id, o.id]); return { to: o.id, msg: r.ok ? `You and ${o.username} are friends.` : `Request sent to ${o.username}.` };
  }
  async accept(id, from) { await this.q('UPDATE friend SET ok = true WHERE a = $2 AND b = $1', [id, from]); }
  async unfriend(id, other) { await this.q('DELETE FROM friend WHERE (a = $1 AND b = $2) OR (a = $2 AND b = $1)', [id, other]); }
  /** Statistik per mode, hanya untuk diri sendiri dan teman; null untuk orang lain. */
  async record(id, of) {
    if (id !== of && !(await this.friends(id)).some((f) => f.ok && f.id === of)) return null;
    return this.q('SELECT mode, count(*)::int AS games, (count(*) FILTER (WHERE won))::int AS wins, sum(kills)::int AS kills, sum(deaths)::int AS deaths, sum(dmg)::float8 AS dmg FROM played WHERE account = $1 GROUP BY mode', [of]);
  }
  async addPlayed(ref, id, m) { await this.q('INSERT INTO played (ref, account, mode, won, kills, deaths, dmg) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING', [ref, id, m.mode, m.won, m.kills, m.deaths, m.dmg]); }

  // ---------- admin ----------
  async stats() { const [r] = await this.q(`SELECT count(*)::int AS total, (count(*) FILTER (WHERE created_at > now() - interval '1 day'))::int AS fresh, (count(*) FILTER (WHERE banned_at IS NOT NULL))::int AS banned FROM account`); return r; }
  /** only: null semua, 'banned', atau daftar id. Diurutkan menurut sort: new, cash, seen, name. */
  async players({ find = '', sort = 'new', page = 0, only = null } = {}) {
    const by = { new: 'a.id DESC', cash: 'a.cash DESC, a.id', seen: 'a.seen_at DESC, a.id', name: 'lower(a.username)' }, order = Object.hasOwn(by, sort) ? by[sort] : by.new, ids = Array.isArray(only) ? only : null;
    const rows = await this.q(`SELECT a.id, a.username AS name, a.role, a.cash, a.created_at AS created, a.seen_at AS seen, a.banned_at AS banned, a.ban_reason AS reason, (SELECT count(*) FROM item i WHERE i.account = a.id)::int AS items, (count(*) OVER ())::int AS n
      FROM account a WHERE position(lower($1) IN lower(a.username)) > 0 AND ($2::int[] IS NULL OR a.id = ANY($2)) AND (NOT $3::bool OR a.banned_at IS NOT NULL) ORDER BY ${order} LIMIT ${PAGE} OFFSET $4`, [find, ids, only === 'banned', page * PAGE]);
    return { total: rows[0]?.n ?? 0, size: PAGE, rows: rows.map(({ n, ...r }) => r) };
  }
  history(id) { return this.q('SELECT l.delta, l.why, l.at, b.username AS admin FROM ledger l LEFT JOIN account b ON b.id = l.by_admin WHERE l.account = $1 ORDER BY l.id DESC LIMIT 40', [id]); }
  async setCash(admin, id, cash) {
    if (!Number.isInteger(cash) || cash < 0 || cash > CASH_MAX) return { err: `Gold must be a whole number from 0 to ${CASH_MAX.toLocaleString('en-US')}.` };
    return this.tx(async (t) => { const [a] = await t('SELECT cash FROM account WHERE id = $1 FOR UPDATE', [id]); if (!a) return { err: 'Player not found.' }; if (a.cash !== cash) { await t('UPDATE account SET cash = $2 WHERE id = $1', [id, cash]); const up = cash - a.cash; let ref = null;
      // tambahan cash dikabarkan ke pemainnya
      if (up > 0) { const [n] = await t('INSERT INTO news (account, title, body, cash, by_admin) VALUES ($1, $2, $3, $4, $5) RETURNING id', [id, 'You received gold', 'The developer added gold to your account.', up, admin]); ref = `news:${n.id}:${id}`; }
      await t("INSERT INTO ledger (account, delta, why, by_admin, ref) VALUES ($1, $2, 'balance edited', $3, $4)", [id, up, admin, ref]); } return { cash }; });
  }

  // ---------- berita ----------
  /** Berita untuk semua orang (to kosong) atau satu pemain, boleh disertai cash. Penerima cash dicatat di ledger dengan ref news:<berita>:<akun>. */
  async post(admin, { title, body, cash = 0, to = '' }) {
    const T = line(title, 60).replace(/\s+/g, ' '), B = line(body, 600); if (!T) return { err: 'Write a title.' }; if (!Number.isInteger(cash) || cash < 0 || cash > GIFT_MAX) return { err: `The gift must be a whole number from 0 to ${GIFT_MAX.toLocaleString('en-US')}.` };
    return this.tx(async (t) => {
      let id = null; if (to) { const [a] = typeof to === 'string' ? await t('SELECT id FROM account WHERE lower(username) = lower($1) AND banned_at IS NULL', [to]) : []; if (!a) return { err: 'No active player has that username.' }; id = a.id; }
      const [n] = await t('INSERT INTO news (account, title, body, cash, by_admin) VALUES ($1, $2, $3, $4, $5) RETURNING id', [id, T, B, cash, admin]);
      const got = cash ? await t(`WITH w AS (UPDATE account SET cash = cash + $2::int WHERE banned_at IS NULL AND ($1::int IS NULL OR id = $1) RETURNING id)
        INSERT INTO ledger (account, delta, why, ref, by_admin) SELECT id, $2::int, 'gift', 'news:' || $3::text || ':' || id, $4::int FROM w RETURNING account`, [id, cash, String(n.id), admin]) : [];
      return { id: n.id, to: id, paid: got.length };
    });
  }
  /** Berita 30 hari terakhir untuk satu akun. Berita berhadiah hanya terlihat oleh yang benar-benar menerima cash-nya. */
  news(id) {
    return this.q(`SELECT n.id, ${OLD_WORD}, n.cash, n.at, (n.id > COALESCE(r.upto, 0) AND n.at >= a.created_at) AS fresh FROM account a JOIN news n ON n.account = a.id OR n.account IS NULL LEFT JOIN news_read r ON r.account = a.id
      WHERE a.id = $1 AND n.at > now() - interval '30 days' AND (n.cash = 0 OR EXISTS (SELECT 1 FROM ledger l WHERE l.ref = 'news:' || n.id || ':' || a.id)) ORDER BY n.id DESC LIMIT 20`, [id]);
  }
  async readNews(id, upto) { await this.q('INSERT INTO news_read (account, upto) SELECT $1::int, LEAST($2::int, (SELECT COALESCE(max(id), 0) FROM news)) ON CONFLICT (account) DO UPDATE SET upto = GREATEST(news_read.upto, excluded.upto)', [id, upto]); }
  allNews() { return this.q(`SELECT n.id, ${OLD_WORD}, n.cash, n.at, a.username AS name, b.username AS admin FROM news n LEFT JOIN account a ON a.id = n.account LEFT JOIN account b ON b.id = n.by_admin ORDER BY n.id DESC LIMIT 20`); }
  /** Hapus beritanya saja; cash yang sudah masuk tetap milik pemain. */
  async dropNews(id) { const [n] = await this.q('DELETE FROM news WHERE id = $1 RETURNING account', [id]); return n ?? null; }
  async ban(admin, id, reason) {
    const why = (typeof reason === 'string' ? reason : '').replace(/\s+/g, ' ').trim().slice(0, 100);
    const [r] = await this.q(`WITH b AS (UPDATE account SET banned_at = now(), ban_reason = $2, banned_by = $3 WHERE id = $1 AND role <> 'admin' RETURNING id), s AS (DELETE FROM session WHERE account IN (SELECT id FROM b)) SELECT id FROM b`, [id, why || null, admin]); return r ? { reason: why } : { err: 'Admins cannot be banned.' };
  }
  async unban(id) { await this.q('UPDATE account SET banned_at = NULL, ban_reason = NULL, banned_by = NULL WHERE id = $1', [id]); return {}; }
  /** Dipakai skrip admin: jadikan akun ini admin, dan ganti password kalau diisi. */
  async promote(name, pass) { const [a] = await this.q("UPDATE account SET role = 'admin', banned_at = NULL, ban_reason = NULL, pass = COALESCE($2, pass) WHERE lower(username) = lower($1) RETURNING id", [name, pass ? await hashPass(pass) : null]); if (a && pass) await this.q('DELETE FROM session WHERE account = $1', [a.id]); return !!a; }
  async close() { await this.db.close(); }
}
