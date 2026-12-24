// Notes, transposition et doigtés du saxophone alto. Tout est en notes ÉCRITES (MIDI) sauf mention contraire.
export const TRANSPOSE = -9;            // alto en mi bémol : un do écrit sonne mi bémol, une sixte majeure plus bas
export const LOW = 58, HIGH = 90;       // si bémol grave → fa dièse suraigu
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const FR = { C: 'do', D: 'ré', E: 'mi', F: 'fa', G: 'sol', A: 'la', B: 'si' };
const SPELL = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

export const parse = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return { l: m[1], acc: m[2], o: +m[3] }; };
export const midi = n => { const p = parse(n); return 12 * (p.o + 1) + SEMI[p.l] + (p.acc === '#' ? 1 : p.acc === 'b' ? -1 : 0); };
export const spell = m => SPELL[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
let latin = true;
export const setLatin = v => { latin = v; };
const sym = a => a === '#' ? '♯' : a === 'b' ? '♭' : '';
/** Nom affiché d'une note (« si♭ » ou « B♭ »). */
export const label = n => { const p = parse(typeof n === 'number' ? spell(n) : n); return (latin ? FR[p.l] : p.l) + sym(p.acc); };
export const Label = n => { const s = label(n); return s[0].toUpperCase() + s.slice(1); };
export const register = m => m < 62 ? 'grave' : m < 74 ? 'médium' : m < 86 ? 'aigu' : 'suraigu';
export const freq = m => 440 * 2 ** ((m - 69) / 12);
export const soundingFreq = written => freq(written + TRANSPOSE);
export const freqToWritten = f => 69 + 12 * Math.log2(f / 440) - TRANSPOSE;

export const KEYS = {
  oct: { hand: 'L', short: '8', name: "clé d'octave", finger: 'pouce gauche' },
  frontF: { hand: 'L', short: 'F', name: 'fa avant', finger: 'index gauche' },
  lh1: { hand: 'L', short: '1', name: 'touche 1', finger: 'index gauche' },
  bis: { hand: 'L', short: 'bis', name: 'petite clé bis', finger: 'index gauche, à cheval avec la touche 1' },
  lh2: { hand: 'L', short: '2', name: 'touche 2', finger: 'majeur gauche' },
  lh3: { hand: 'L', short: '3', name: 'touche 3', finger: 'annulaire gauche' },
  gs: { hand: 'L', short: 'sol♯', name: 'clé de sol♯', finger: 'auriculaire gauche' },
  cs: { hand: 'L', short: 'do♯', name: 'clé de do♯ grave', finger: 'auriculaire gauche' },
  b: { hand: 'L', short: 'si', name: 'clé de si grave', finger: 'auriculaire gauche' },
  bb: { hand: 'L', short: 'si♭', name: 'clé de si♭ grave', finger: 'auriculaire gauche' },
  palmD: { hand: 'L', short: 'ré', name: 'clé de paume ré', finger: 'paume gauche' },
  palmEb: { hand: 'L', short: 'mi♭', name: 'clé de paume mi♭', finger: 'paume gauche' },
  palmF: { hand: 'L', short: 'fa', name: 'clé de paume fa', finger: 'paume gauche' },
  sideE: { hand: 'R', short: 'mi', name: 'clé latérale mi', finger: 'paume droite' },
  sideC: { hand: 'R', short: 'do', name: 'clé latérale do', finger: 'paume droite' },
  sideBb: { hand: 'R', short: 'si♭', name: 'clé latérale si♭', finger: 'paume droite' },
  highFs: { hand: 'R', short: 'fa♯', name: 'clé de fa♯ aigu', finger: 'main droite' },
  rh1: { hand: 'R', short: '4', name: 'touche 4', finger: 'index droit' },
  rh2: { hand: 'R', short: '5', name: 'touche 5', finger: 'majeur droit' },
  rh3: { hand: 'R', short: '6', name: 'touche 6', finger: 'annulaire droit' },
  altFs: { hand: 'R', short: 'fa♯', name: 'fa♯ auxiliaire', finger: 'annulaire droit' },
  eb: { hand: 'R', short: 'mi♭', name: 'clé de mi♭', finger: 'auriculaire droit' },
  c: { hand: 'R', short: 'do', name: 'clé de do grave', finger: 'auriculaire droit' }
};

const L3 = 'lh1 lh2 lh3', R3 = 'rh1 rh2 rh3', A = L3 + ' ' + R3;
// Source de contrôle : The Woodwind Fingering Guide (wfg.woodwind.org), saxophone.
const T = [
  ['Bb3', [A + ' c bb']], ['B3', [A + ' c b']], ['C4', [A + ' c']], ['C#4', [A + ' c cs']],
  ['D4', [A]], ['Eb4', [A + ' eb']], ['E4', [L3 + ' rh1 rh2']], ['F4', [L3 + ' rh1']],
  ['F#4', [L3 + ' rh2'], [L3 + ' rh1 altFs', 'Fourche chromatique, pratique juste avant ou après un fa']],
  ['G4', [L3]], ['G#4', [L3 + ' gs']], ['A4', ['lh1 lh2']],
  ['Bb4', ['lh1 bis', "Bis : idéal dans les tonalités avec si♭"], ['lh1 lh2 sideBb', 'Latéral : idéal pour les passages chromatiques'], ['lh1 rh1', '« Un et un » : index gauche + index droit']],
  ['B4', ['lh1']], ['C5', ['lh2'], ['lh1 sideC', 'Latéral : idéal juste avant ou après un si']], ['C#5', ['']],
  ['D5', ['oct ' + A]], ['Eb5', ['oct ' + A + ' eb']], ['E5', ['oct ' + L3 + ' rh1 rh2']], ['F5', ['oct ' + L3 + ' rh1']],
  ['F#5', ['oct ' + L3 + ' rh2'], ['oct ' + L3 + ' rh1 altFs', 'Fourche chromatique']],
  ['G5', ['oct ' + L3]], ['G#5', ['oct ' + L3 + ' gs']], ['A5', ['oct lh1 lh2']],
  ['Bb5', ['oct lh1 bis', 'Bis'], ['oct lh1 lh2 sideBb', 'Latéral'], ['oct lh1 rh1', '« Un et un »']],
  ['B5', ['oct lh1']], ['C6', ['oct lh2'], ['oct lh1 sideC', 'Latéral']], ['C#6', ['oct']],
  ['D6', ['oct palmD']], ['Eb6', ['oct palmD palmEb']], ['E6', ['oct palmD palmEb sideE'], ['oct frontF lh2 lh3', 'Avec le fa avant']],
  ['F6', ['oct palmD palmEb sideE palmF'], ['oct frontF lh2', 'Avec le fa avant']],
  ['F#6', ['oct palmD palmEb sideE palmF highFs'], ['oct frontF lh2 sideBb', 'Avec le fa avant']]
];
/** midi écrit → [{keys:[...], tip}] ; le premier est le doigté conseillé. */
export const FINGERINGS = {};
for (const [n, ...list] of T) FINGERINGS[midi(n)] = list.map(([k, tip]) => ({ keys: k ? k.split(' ') : [], tip: tip || '' }));
export const fingering = m => FINGERINGS[m]?.[0].keys ?? [];
const id = keys => [...keys].sort().join(' ');
const INDEX = new Map();
for (const [m, l] of Object.entries(FINGERINGS)) for (const f of l) INDEX.set(id(f.keys), +m);

/**
 * Note produite par n'importe quelle combinaison de clés.
 * Doigté répertorié : note exacte. Sinon, estimation : le trou ouvert le plus haut fixe la hauteur.
 */
export function resolve(keys) {
  const k = new Set(keys), hit = INDEX.get(id(k));
  if (hit !== undefined) return { midi: hit, standard: true };
  const oct = k.has('oct'), low = estimate(k);
  return { midi: Math.min(low + (oct ? 12 : 0), HIGH), standard: false };
}
function estimate(k) {
  const h = x => k.has(x);
  if (h('highFs')) return 78;
  if (h('palmF') || h('frontF')) return 77;
  if (h('sideE')) return 76;
  if (h('palmEb')) return 75;
  if (h('palmD')) return 74;
  if (!h('lh1')) return h('lh2') ? 72 : 73;
  if (h('sideC')) return 72;
  if (!h('lh2')) return h('bis') || h('rh1') || h('rh2') || h('rh3') ? 70 : 71;
  if (h('sideBb')) return 70;
  if (!h('lh3')) return 69;
  const r1 = h('rh1'), r2 = h('rh2'), r3 = h('rh3');
  if (!r1 && !r2 && !r3) return h('gs') ? 68 : 67;
  if (!r1) return 66;
  if (!r2) return h('altFs') ? 66 : 65;
  if (!r3) return 64;
  if (h('eb')) return 63;
  if (!h('c')) return 62;
  if (h('bb')) return 58;
  if (h('b')) return 59;
  return h('cs') ? 61 : 60;
}
export const sameKeys = (a, b) => id(a) === id(b);
export const matches = (keys, m) => (FINGERINGS[m] || []).some(f => sameKeys(f.keys, keys));

const cap = s => s[0].toUpperCase() + s.slice(1);
/** Phrase qui explique comment passer d'un doigté à un autre. */
export function explain(from, to) {
  const a = new Set(from), b = new Set(to), n = k => `${KEYS[k].name} (${KEYS[k].finger})`;
  const add = [...b].filter(k => !a.has(k)), rem = [...a].filter(k => !b.has(k)), out = [];
  if (rem.length) out.push('relâchez ' + rem.map(n).join(', '));
  if (add.length) out.push('appuyez sur ' + add.map(n).join(', '));
  return out.length ? cap(out.join(' ; ')) + '.' : '';
}
