/** Tombol keyboard: satu tombol per aksi, bisa diganti pemain dan tersimpan di browser ini. */
export const ACTS = {
  up: ['Move forward', 'KeyW'], down: ['Move back', 'KeyS'], left: ['Move left', 'KeyA'], right: ['Move right', 'KeyD'],
  atk: ['Attack', 'KeyJ'], s0: ['Skill 1', 'KeyQ'], s1: ['Skill 2', 'KeyE'], s2: ['Skill 3', 'KeyR'], roll: ['Roll', 'ShiftLeft'],
  help: ['Revive', 'KeyG'], cam: ['Change camera', 'KeyV'], chat: ['Chat', 'KeyU'], mute: ['Sound on or off', 'KeyM'],
};
// tombol cadangan, berlaku selama tidak dipakai pemain untuk aksi lain
const ALT = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Digit1: 's0', Digit2: 's1', Digit3: 's2' };
const NAME = { ShiftLeft: 'Shift', ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`', Backspace: 'Bksp' };
// yang boleh dipakai: Ctrl, Alt, Cmd, Tab, Esc, dan F1 sampai F12 milik browser
const OK = /^(Key[A-Z]|Digit\d|Numpad\w+|Arrow(Up|Down|Left|Right)|Space|Enter|Backspace|ShiftLeft|Minus|Equal|Bracket(Left|Right)|Backslash|Semicolon|Quote|Comma|Period|Slash|Backquote)$/;

/** Kedua tombol Shift dianggap sama. */
export const norm = (code) => (code === 'ShiftRight' ? 'ShiftLeft' : code);
const basic = () => Object.fromEntries(Object.entries(ACTS).map(([a, v]) => [a, v[1]]));
let bind = basic(), by = {};
const index = () => { by = Object.fromEntries(Object.entries(bind).map(([a, c]) => [c, a])); };
index();
/** Aksi milik satu tombol, atau undefined. */
export const actOf = (code) => by[code] ?? ALT[code];
/** Tombol ini dipilih pemain, bukan cadangan. */
export const bound = (code) => code in by;
export const keyName = (code) => NAME[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
export const keyOf = (a) => keyName(bind[a]);
/** Ganti tombol. Kalau sudah dipakai aksi lain, keduanya bertukar. Hasilnya false kalau tombolnya tidak boleh dipakai. */
export function rebind(a, code) { if (!OK.test(code)) return false; const other = by[code]; if (other) bind[other] = bind[a]; bind[a] = code; index(); return true; }
export const resetKeys = () => { bind = basic(); index(); };
export const dumpKeys = () => JSON.stringify(bind);
/** Pasang simpanan; yang rusak atau dobel diabaikan seluruhnya. */
export function loadKeys(s) { try { const o = JSON.parse(s), n = basic(); for (const a in n) if (typeof o[a] === 'string' && OK.test(o[a])) n[a] = o[a]; if (new Set(Object.values(n)).size === Object.keys(n).length) { bind = n; index(); } } catch { /* pakai bawaan */ } }
