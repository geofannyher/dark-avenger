// Rasa pukulan Berserker, Archer, dan Mage: kapan suara keluar, bunyi saat kena, dan seberapa keras layar bereaksi.
// Semua hanya tampilan dan suara; hitungan pertarungan tetap di game.js.

/** Per gerakan: voice = suara orangnya di awal, fx = bunyi serangan, at = detik saat serangan lepas atau kena, lead = letak puncak bunyinya di berkas. */
export const STRIKE = {
  at1: { voice: 'bVoice1', fx: 'bCombo1', at: 0.31, lead: 0.17 }, at2: { voice: 'bVoice2', fx: 'bCombo2', at: 0.31, lead: 0.07 }, at3: { voice: 'bVoice3', fx: 'bCombo3', at: 0.46, lead: 0.09 },
  smash: { voice: 'bVoice3', fx: 'bCombo3', at: 0.76, lead: 0.09 }, quake: { voice: 'bVoice2' }, charge: { voice: 'bVoice1' },
  am1: { voice: 'mVoice1', fx: 'mCast', at: 0.22, lead: 0.13 }, am2: { voice: 'mVoice2', fx: 'mCast', at: 0.22, lead: 0.13 }, am3: { voice: 'mVoice3', fx: 'mCast3', at: 0.36, lead: 0.13 },
  nova: { voice: 'mVoice2' }, warp: { voice: 'mVoice1' }, meteor: { voice: 'mVoice3', fx: 'mCast3', at: 0.45, lead: 0.13 },
  ar3: { fx: 'bowString', at: 0.34, lead: 0.28 }, volley: { fx: 'bowString', at: 0.28, lead: 0.28 }, vault: { fx: 'bowString', at: 0.34, lead: 0.28 }, rain: { fx: 'bowString', at: 0.42, lead: 0.28 },
};
/** Bunyi panah lepas menurut gerakan pemanahnya. */
export const loosed = (act, kind) => (kind === 'heavy' || act === 'volley' ? 'triFire' : act === 'ar2' ? 'arrowFire2' : 'arrowFire1');
/** Bunyi serangan mengenai musuh. Assassin diatur sendiri di main.js; kosong = bunyi biasa. */
export const landed = (cls, fx) => (cls === 'tank' ? 'fist' : cls === 'archer' ? (!fx || fx === 'down' ? 'triHit' : 'arrowHit') : cls === 'mage' ? (fx === 'nova' ? 'icehit' : 'orbHit') : null);

// [guncangan, jeda beku dalam detik]. Serangan kecil tidak membekukan layar supaya kendali tetap enteng.
const POWER = { at1: [0.36, 0.045], at2: [0.38, 0.045], at3: [0.62, 0.09], smash: [1, 0.11], quake: [0.75, 0.09], charge: [0.5, 0.06], bolt: [0.2, 0], orbs: [0.3, 0.035], heavy: [0.36, 0.045], nova: [0.42, 0.05] };
/** Bobot satu pukulan milik pemain. */
export function weight(cls, act, fx, crit) {
  const p = cls === 'tank' ? POWER[act] ?? POWER.at1 : fx === 'bolt' || fx === 'ice' ? POWER.bolt : fx === 'nova' ? POWER.nova : cls === 'mage' ? POWER.orbs : POWER.heavy;
  return { shake: Math.min(1, p[0] + (crit ? 0.15 : 0)), stop: p[1] + (crit ? 0.025 : 0) };
}
