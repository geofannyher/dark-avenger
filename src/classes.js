// Kelas petarung: stats, skill, dan gerakan khasnya. Dipakai client dan server, jadi tanpa three.js.
// k = pengali stats dari perlengkapan, r = jari-jari badan, size = skala tampilan, reach = jarak serang dasar,
// leg = panjang kaki dibanding rangka dasar, tall = tinggi kepala dibanding rangka dasar (bungkuk = lebih rendah).
// combo = tiga gerakan dasar. Nama gerakan dasar selalu diawali huruf 'a', skill tidak boleh.
// skill: aim = jarak cari sasaran (0 = ikut arah jalan), wide = tetap menghadap musuh walau sedang jalan, ai = jarak pakai untuk bot.
export const CLASSES = {
  assassin: {
    name: 'Assassins', role: 'Fast melee', desc: 'Twin blades, quick combos and dashes', weapon: null, k: {}, r: 0.45, size: 1, reach: 4.6, near: 2.3, combo: ['a1', 'a2', 'a3'], skills: [
      { id: 'whirl', name: 'Golden Whirl', cd: 9, mp: 170, aim: 9, ai: [0, 3] },
      { id: 'dash', name: 'Flash Slash', cd: 7, mp: 130, aim: 9, ai: [3, 8] },
      { id: 'ice', name: 'Ice Blade Rain', cd: 13, mp: 220, aim: 11, ai: [2.5, 10] },
    ],
  },
  tank: {
    name: 'Berserker', role: 'Heavy brawler', desc: 'Hulking brute with giant fists. Shatters the ground and draws the boss', weapon: 'Fists', k: { hp: 1.45, atk: 1.02, speed: 0.9, aspd: 0.95 }, r: 0.6, size: 1.3, leg: 0.72, tall: 0.84, reach: 4.8, near: 2.5, combo: ['at1', 'at2', 'at3'], skills: [
      { id: 'smash', name: 'Skybreaker', cd: 14, mp: 230, aim: 9, ai: [1.5, 8] },
      { id: 'charge', name: 'Bull Charge', cd: 8, mp: 130, aim: 9, ai: [3, 8] },
      { id: 'quake', name: 'Earthshatter', cd: 9, mp: 170, aim: 6, ai: [0, 3.6] },
    ],
  },
  archer: {
    name: 'Archer', role: 'Long range', desc: 'Swift markswoman who shoots on the move', weapon: 'Bow', k: { hp: 0.8, atk: 0.76, speed: 1.02 }, r: 0.42, size: 0.97, reach: 11, near: 9, far: true, lock: 12.5, combo: ['ar1', 'ar2', 'ar3'], skills: [
      { id: 'volley', name: 'Arrow Fan', cd: 7, mp: 150, aim: 11, ai: [0, 7] },
      { id: 'vault', name: 'Backstep Shot', cd: 8, mp: 120, aim: 11, wide: true, ai: [0, 4] },
      { id: 'rain', name: 'Arrow Rain', cd: 13, mp: 220, aim: 12, ai: [3, 11] },
    ],
  },
  mage: {
    name: 'Mage', role: 'Area magic', desc: 'Sorceress with heavy area spells and a fragile body', weapon: 'Staff', k: { hp: 0.76, mp: 1.25, atk: 0.87, speed: 0.96 }, r: 0.42, size: 0.96, reach: 10, near: 8, far: true, lock: 11, combo: ['am1', 'am2', 'am3'], skills: [
      { id: 'nova', name: 'Frost Nova', cd: 9, mp: 160, aim: 0, ai: [0, 3.6] },
      { id: 'warp', name: 'Arcane Blink', cd: 8, mp: 120, aim: 0, ai: [0, 3.5], away: true },
      { id: 'meteor', name: 'Meteor', cd: 11, mp: 220, aim: 11, ai: [2, 10.5] },
    ],
  },
};
// Urutannya ikut tersimpan di database item: kelas baru hanya boleh ditambah di belakang.
export const CLASS_IDS = Object.keys(CLASSES);
export const cleanClass = (c) => (CLASS_IDS.includes(c) ? c : 'assassin');
/** Kelas untuk n bot, mendahulukan yang belum ada supaya susunannya beragam. */
export function fillClasses(taken, n) {
  const have = [...taken], out = [];
  while (out.length < n) { const c = CLASS_IDS.map((id) => [have.filter((q) => q === id).length + Math.random() * 0.5, id]).sort((a, b) => a[0] - b[0])[0][1]; have.push(c); out.push(c); }
  return out;
}

export const skillAt = (cls, i) => CLASSES[cls].skills[i];
// hits: [waktu, jarak, setengah sudut, pengali, efek] atau [waktu, 'shot', jumlah, sebaran, jenis, laju, umur, pengali, efek]
export const CLASS_ACT = {
  at1: { dur: 0.64, free: 0.44, hits: [[0.31, 2.7, 1.35, 1.3]], lunge: [0.12, 0.3, 5] },
  at2: { dur: 0.64, free: 0.44, hits: [[0.31, 2.7, 1.35, 1.35]], lunge: [0.12, 0.3, 5] },
  at3: { dur: 0.95, free: 0.74, armor: true, hits: [[0.46, 3.2, 1.3, 2.6, 'down']], lunge: [0.2, 0.44, 6], cross: 0.46 },
  quake: { dur: 1.1, free: 0.92, armor: true, hits: [[0.52, 4.6, 3.2, 2.7, 'down']], quake: 0.52 },
  charge: { dur: 0.85, free: 0.7, armor: true, lunge: [0.14, 0.56, 17], path: [0.14, 0.6, 1.5, 2.1], hits: [] },
  // lompat ke sasaran, lalu dua tinju menghantam lantai: lebih lebar dan lebih sakit dari quake. Di raid, boss beralih mengejarnya.
  smash: { dur: 1.36, free: 1.16, armor: true, lunge: [0.26, 0.74, 15], land: 1.3, hits: [[0.76, 5.4, 3.2, 4.1, 'down']], taunt: 0.76 },
  ar1: { dur: 0.52, free: 0.34, move: 0.45, hits: [[0.2, 'shot', 1, 0, 'arrow', 27, 0.46, 0.95, 'bolt']] },
  ar2: { dur: 0.52, free: 0.34, move: 0.45, hits: [[0.2, 'shot', 1, 0, 'arrow', 27, 0.46, 1, 'bolt']] },
  ar3: { dur: 0.78, free: 0.55, move: 0.25, hits: [[0.34, 'shot', 1, 0, 'heavy', 32, 0.42, 1.9]] },
  volley: { dur: 0.75, free: 0.55, hits: [[0.28, 'shot', 7, 0.13, 'arrow', 27, 0.4, 0.95]] },
  vault: { dur: 0.72, free: 0.56, lunge: [0.04, 0.36, -15], inv: [0.02, 0.38], hits: [[0.34, 'shot', 3, 0.1, 'heavy', 32, 0.42, 1]] },
  rain: { dur: 0.85, free: 0.68, hits: [], ice: 0.42, kind: 'arrow' },
  am1: { dur: 0.56, free: 0.38, move: 0.35, hits: [[0.22, 'shot', 1, 0, 'orb', 19, 0.58, 1, 'bolt']] },
  am2: { dur: 0.56, free: 0.38, move: 0.35, hits: [[0.22, 'shot', 1, 0, 'orb', 19, 0.58, 1.05, 'bolt']] },
  am3: { dur: 0.85, free: 0.62, move: 0.2, hits: [[0.36, 'shot', 3, 0.16, 'orb', 19, 0.58, 0.9]] },
  nova: { dur: 0.8, free: 0.6, hits: [[0.3, 4.3, 3.2, 1.9, 'nova']], nova: 0.3 },
  warp: { dur: 0.5, free: 0.36, lunge: [0.08, 0.17, 72], inv: [0.02, 0.4], hits: [[0.2, 2.6, 3.2, 1.1]] },
  meteor: { dur: 0.95, free: 0.75, hits: [], ice: 0.45, kind: 'meteor' },
  help: { dur: 60, free: 0, hits: [] },
};
