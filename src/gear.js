// Item, set, dan stats. Dipakai client dan server, jadi tanpa three.js.
// Perlengkapan = lima angka, satu per bagian: nomor set yang dipakai di bagian itu.
import { CLASSES, CLASS_IDS } from './classes.js';
export const SLOTS = [{ id: 'hood', name: 'Hood', tab: 'Hoods' }, { id: 'vest', name: 'Vest', tab: 'Vests' }, { id: 'glove', name: 'Gloves', tab: 'Gloves' }, { id: 'boot', name: 'Boots', tab: 'Boots' }, { id: 'blade', name: 'Blades', tab: 'Weapons' }];
export const SETS = [
  { name: 'Basic', blade: 'Shortswords', style: 'Starter', desc: 'Plain starter gear, no set bonus', b3: {}, b5: {} },
  { name: 'Duskfang', blade: 'Crescents', style: 'Critical', desc: 'Frequent, painful critical hits', b3: { crit: 0.04 }, b5: { cdmg: 0.2 } },
  { name: 'Jadewind', blade: 'Spikes', style: 'Speed', desc: 'Fastest attacks, movement and dodging', b3: { speed: 0.2 }, b5: { aspd: 0.05 } },
  { name: 'Infernal', blade: 'Cleavers', style: 'Attack', desc: 'Heaviest hits, weakest body', b3: { atk: 10 }, b5: { atk: 14 } },
  { name: 'Templar', blade: 'Sabers', style: 'Defense', desc: 'Most health and armor, slow on foot', b3: { hp: 250 }, b5: { armor: 6 } },
  { name: 'Crystal', blade: 'Daggers', style: 'Skills', desc: 'Huge mana pool, skills almost nonstop', b3: { mp: 250 }, b5: { atk: 12 } },
  // Khusus satu kelas (cls). short = nama di item.
  { name: 'Knight of the Order', short: 'Knight', cls: 'tank', style: 'Guardian', desc: 'Honor. Always. Solid armor with steady hits', b3: { armor: 3 }, b5: { hp: 200 } },
  { name: 'Frost Warden', cls: 'tank', style: 'Endurance', desc: 'Keep the cold. Plenty of mana on a sturdy body', b3: { mp: 200 }, b5: { hp: 250 } },
  { name: 'Flame Berserker', short: 'Flame', cls: 'tank', style: 'Fury', desc: 'Burn them all. Critical hits, light armor', b3: { crit: 0.03 }, b5: { atk: 12 } },
  { name: "Ranger's Green", short: 'Ranger', cls: 'archer', style: 'Mobility', desc: 'One with the forest. Quick feet, hard to hit', b3: { speed: 0.2 }, b5: { dodge: 0.04 } },
  { name: 'Silverwind Archer', short: 'Silverwind', cls: 'archer', style: 'Skills', desc: 'Aim for a brighter tomorrow. Deep mana for constant skills', b3: { mp: 250 }, b5: { atk: 12 } },
  { name: 'Shadow Huntress', short: 'Shadow', cls: 'archer', style: 'Critical', desc: 'Strike from the shadows. Deadly critical hits', b3: { crit: 0.04 }, b5: { cdmg: 0.2 } },
  { name: 'Crimson Falcon', short: 'Falcon', cls: 'archer', style: 'Attack', desc: 'Soar without limits. Heavy arrows, light armor', b3: { atk: 10 }, b5: { atk: 14 } },
  { name: 'Arcane Scholar', short: 'Scholar', cls: 'mage', style: 'Skills', desc: 'Knowledge is power. Deep mana for constant spells', b3: { mp: 250 }, b5: { atk: 12 } },
  { name: 'Celestial Priestess', short: 'Celestial', cls: 'mage', style: 'Endurance', desc: 'Light guides the way. Extra health for a fragile body', b3: { hp: 250 }, b5: { armor: 6 } },
  { name: 'Frost Sorceress', short: 'Sorceress', cls: 'mage', style: 'Attack', desc: 'Freeze the chaos. Heavy spells, light protection', b3: { atk: 10 }, b5: { atk: 14 } },
  { name: 'Void Enchantress', short: 'Void', cls: 'mage', style: 'Critical', desc: 'Embrace the void. Deadly critical hits', b3: { crit: 0.04 }, b5: { cdmg: 0.2 } },
];
/** Set 0 sampai 5 untuk semua kelas; sesudahnya milik satu kelas. */
export const COMMON = 6;
export const setsOf = (cls) => SETS.flatMap((s, i) => (!s.cls || s.cls === cls ? [i] : []));
/** Set untuk bot ke-n. Kelas yang punya set khusus kadang memakainya. bare: Basic boleh terpakai. */
export const botSet = (cls, n, bare) => { const own = setsOf(cls).slice(COMMON); return own.length && Math.random() < 0.5 ? own[(Math.random() * own.length) | 0] : bare ? n % COMMON : 1 + (n % (COMMON - 1)); };
export const STATS = [
  ['hp', 'Health'], ['mp', 'Mana'], ['atk', 'Attack'], ['armor', 'Armor'], ['aspd', 'Attack speed', 1], ['speed', 'Move speed', 0, 1], ['crit', 'Critical', 1], ['cdmg', 'Crit damage', 1], ['dodge', 'Dodge', 1],
];
const BASE = { hp: 3600, mp: 800, atk: 150, armor: 4, aspd: 1, speed: 5.4, crit: 0.08, cdmg: 1.7, dodge: 0.02 };
// ITEMS[bagian][set]
export const ITEMS = [
  [{ hp: 280, mp: 50 }, { hp: 350, mp: 100, crit: 0.04 }, { hp: 300, mp: 200, dodge: 0.03 }, { hp: 300, mp: 50, atk: 12 }, { hp: 600, armor: 4 }, { hp: 350, mp: 300, crit: 0.02 }, { hp: 450, armor: 3, crit: 0.01 }, { hp: 400, mp: 250, armor: 2 }, { hp: 300, atk: 8, crit: 0.02 }, { hp: 310, mp: 100, dodge: 0.03 }, { hp: 340, mp: 280, crit: 0.01 }, { hp: 320, mp: 80, crit: 0.04 }, { hp: 310, atk: 12 }, { hp: 340, mp: 290, crit: 0.01 }, { hp: 520, mp: 80, armor: 3 }, { hp: 310, atk: 12 }, { hp: 320, mp: 80, crit: 0.04 }],
  [{ hp: 650, armor: 5 }, { hp: 800, armor: 6, crit: 0.03 }, { hp: 650, armor: 5, dodge: 0.03 }, { hp: 700, armor: 5, atk: 10 }, { hp: 950, armor: 10 }, { hp: 800, mp: 150, armor: 6 }, { hp: 850, armor: 7, atk: 4 }, { hp: 850, mp: 150, armor: 7 }, { hp: 700, armor: 4, atk: 8, crit: 0.02 }, { hp: 700, armor: 5, dodge: 0.03 }, { hp: 800, mp: 150, armor: 6 }, { hp: 740, armor: 5, crit: 0.03 }, { hp: 720, armor: 5, atk: 10 }, { hp: 800, mp: 150, armor: 6 }, { hp: 920, armor: 9 }, { hp: 710, armor: 5, atk: 10 }, { hp: 740, armor: 5, crit: 0.03 }],
  [{ atk: 20 }, { atk: 26, crit: 0.05 }, { atk: 22, aspd: 0.07 }, { atk: 34, cdmg: 0.1 }, { atk: 30, armor: 4 }, { atk: 30, mp: 150 }, { atk: 30, armor: 3, crit: 0.01 }, { atk: 29, mp: 120 }, { atk: 30, crit: 0.02, cdmg: 0.08 }, { atk: 24, aspd: 0.06 }, { atk: 29, mp: 150 }, { atk: 27, crit: 0.05 }, { atk: 33, cdmg: 0.1 }, { atk: 29, mp: 150 }, { atk: 29, armor: 3, hp: 60 }, { atk: 33, cdmg: 0.1 }, { atk: 27, crit: 0.05 }],
  [{ hp: 100, speed: 0.4 }, { hp: 200, speed: 0.5, dodge: 0.03 }, { speed: 0.8, dodge: 0.05 }, { speed: 0.4, atk: 10 }, { hp: 350, speed: 0.2, armor: 4 }, { hp: 200, mp: 100, speed: 0.5 }, { hp: 250, speed: 0.35, armor: 3 }, { hp: 250, mp: 80, speed: 0.4 }, { hp: 100, speed: 0.5, atk: 6 }, { hp: 60, speed: 0.75, dodge: 0.04 }, { hp: 180, mp: 100, speed: 0.5 }, { hp: 150, speed: 0.55, dodge: 0.03 }, { speed: 0.45, atk: 10 }, { hp: 180, mp: 100, speed: 0.5 }, { hp: 320, speed: 0.3, armor: 3 }, { speed: 0.45, atk: 9 }, { hp: 150, speed: 0.55, dodge: 0.03 }],
  [{ atk: 68 }, { atk: 80, crit: 0.05 }, { atk: 70, aspd: 0.07 }, { atk: 100, aspd: -0.05 }, { atk: 82, hp: 200 }, { atk: 88, crit: 0.03 }, { atk: 86, armor: 3 }, { atk: 84, mp: 100 }, { atk: 94, aspd: -0.02 }, { atk: 74, aspd: 0.06 }, { atk: 87, crit: 0.03 }, { atk: 81, crit: 0.05 }, { atk: 98, aspd: -0.04 }, { atk: 87, crit: 0.03 }, { atk: 82, hp: 190 }, { atk: 98, aspd: -0.04 }, { atk: 81, crit: 0.05 }],
];
// Harga cash per bagian. Set Basic gratis. Nomor item tersimpan di database, jangan diubah: 0 sampai 29 = bagian * 6 + set; set khusus kelas mulai dari 30, lima nomor per set.
export const PRICE = [200, 300, 250, 150, 400];
// Tiap petarung menambah hadiah match (pemain asli lebih besar dari bot), lalu hadiah dibagi sesuai porsi sumbangan masing-masing.
// raidLose: bagian hadiah raid saat kalah, dikali darah boss yang sudah habis.
// team: 3v3, dibayar penuh kalau total waktu bertarung sudah teamFull detik; tim yang kalah menerima bagian teamLose dari porsinya.
// bounty: tambahan tiap membunuh buronan di Deathmatch, paling banyak bountyMax kali per pertandingan.
export const CASH = { start: 500, dm: 120, dmBot: 60, raid: 100, raidBot: 50, raidLose: 0.4, team: 110, teamBot: 55, teamLose: 0.6, teamFull: 60, bounty: 25, bountyMax: 4 };
const FIRST = SLOTS.length * COMMON;
export const ITEM_COUNT = SLOTS.length * SETS.length;
export const itemId = (slot, set) => (set < COMMON ? slot * COMMON + set : FIRST + (set - COMMON) * SLOTS.length + slot);
/** Nomor item ke [bagian, set]. */
export const itemOf = (id) => (id < FIRST ? [Math.floor(id / COMMON), id % COMMON] : [(id - FIRST) % SLOTS.length, COMMON + Math.floor((id - FIRST) / SLOTS.length)]);
/** Item ada dan boleh dipakai kelas itu. */
export const fits = (id, cls) => { if (!Number.isInteger(id) || id < 0 || id >= ITEM_COUNT) return false; const c = SETS[itemOf(id)[1]].cls; return !c || c === cls; };
export const owns = (own, item) => itemOf(item)[1] === 0 || own.includes(item);
/** Harga jual: setengah harga beli, Basic nol. */
export const worth = (item) => { const [slot, set] = itemOf(item); return set ? Math.floor(PRICE[slot] / 2) : 0; };
export const itemName = (slot, set, cls = 'assassin') => `${SETS[set].short ?? SETS[set].name} ${slot === 4 ? CLASSES[cls].weapon ?? SETS[set].blade : SLOTS[slot].name}`;
export const fmt = (k, v) => { const [, , pct, dec] = STATS.find((s) => s[0] === k); return pct ? `${Math.round(v * 100)}%` : dec ? v.toFixed(dec) : String(Math.round(v)); };
export const pieces = (gear) => SETS.map((_, s) => gear.filter((q) => q === s).length);

/** Perlengkapan dari luar (penyimpanan, jaringan) hanya diterima kalau bentuknya benar. */
export const cleanGear = (g, cls) => (Array.isArray(g) && g.length === SLOTS.length && g.every((q) => Number.isInteger(q) && q >= 0 && q < SETS.length && (!SETS[q].cls || SETS[q].cls === cls)) ? [...g] : SLOTS.map(() => 0));

/** Perlengkapan tiap kelas. Bentuk lama (satu daftar untuk semua) dianggap milik Assassins, kelas lain mulai dari Basic. */
export const cleanGears = (g) => Object.fromEntries(CLASS_IDS.map((c) => [c, cleanGear(Array.isArray(g) ? c === 'assassin' && g : g?.[c], c)]));

/** Stats akhir: dasar + item + bonus set, lalu dikali sifat kelas. */
export function statsOf(gear, cls = 'assassin') {
  const c = { ...BASE }, add = (o) => { for (const k in o) c[k] = Math.round((c[k] + o[k]) * 1000) / 1000; };
  gear.forEach((s, i) => add(ITEMS[i][s])); pieces(gear).forEach((n, s) => { if (n >= 3) add(SETS[s].b3); if (n >= 5) add(SETS[s].b5); });
  const k = CLASSES[cls].k; for (const q in k) c[q] = q === 'aspd' || q === 'speed' ? Math.round(c[q] * k[q] * 100) / 100 : Math.round(c[q] * k[q]);
  c.def = 100 / (100 + c.armor); return c;
}
