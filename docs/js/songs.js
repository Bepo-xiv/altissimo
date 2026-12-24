// Airs du domaine public (et un blues original), transposés pour l'alto débutant. « note:temps », r = silence.
const S = (id, title, by, bpm, beats, level, txt, pickup = 0) => ({ id, title, by, bpm, beats, level, pickup, notes: txt.trim().split(/[\s|]+/).map(t => { const [n, d] = t.split(':'); return { n, d: d ? +d : 1 }; }) });
const clairA = 'G4 G4 G4 A4 | B4:2 A4:2 | G4 B4 A4 A4 | G4:4';
const bon = 'G4:.5 A4:.5 B4:.5 G4:.5 A4 A4:.5 B4:.5';
const jingle = 'B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5';
const nuit = 'D5:1.5 E5:.5 D5 | B4:3';
const nuit2 = 'E5:2 E5 | G5:1.5 F#5:.5 E5';
export const SONGS = [
  S('clair', 'Au clair de la lune (début)', 'Traditionnel', 76, 4, 1, `${clairA} | ${clairA}`),
  S('buns', 'Hot Cross Buns', 'Traditionnel anglais', 80, 4, 1, 'B4:2 A4:2 | G4:4 | B4:2 A4:2 | G4:4 | G4 G4 G4 G4 | A4 A4 A4 A4 | B4:2 A4:2 | G4:4'),
  S('clair2', 'Au clair de la lune (entier)', 'Traditionnel', 80, 4, 2, `${clairA} | ${clairA} | A4 A4 A4 A4 | E4:2 E4:2 | A4 G4 F#4 E4 | D4:4 | ${clairA}`),
  S('tabac', "J'ai du bon tabac", 'Traditionnel', 66, 4, 3, `${bon} | C5 C5 B4 B4 | ${bon} | C5 D5 G4:2 | ${bon} | C5 C5 B4 B4 | ${bon} | C5 D5 G4:2`),
  S('joie', "Ode à la joie", 'L. van Beethoven', 88, 4, 3, 'B4 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | B4:1.5 A4:.5 A4:2 | B4 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | A4:1.5 G4:.5 G4:2'),
  S('jacques', 'Frère Jacques', 'Traditionnel', 88, 4, 3, 'G4 A4 B4 G4 | G4 A4 B4 G4 | B4 C5 D5:2 | B4 C5 D5:2 | D5:.5 E5:.5 D5:.5 C5:.5 B4 G4 | D5:.5 E5:.5 D5:.5 C5:.5 B4 G4 | G4 D4 G4:2 | G4 D4 G4:2'),
  S('vent', 'Vive le vent (Jingle Bells)', 'J. L. Pierpont', 104, 4, 3, `${jingle} | B4 A4 A4 B4 | A4:2 D5:2 | ${jingle} | D5 D5 C5 A4 | G4:4`),
  S('saints', 'When the Saints Go Marching In', 'Traditionnel', 104, 4, 3, 'G4 B4 C5 | D5:4 | r G4 B4 C5 | D5:4 | r G4 B4 C5 | D5:2 B4:2 | G4:2 B4:2 | A4:4 | r B4 B4 A4 | G4:3 G4 | B4:2 D5 D5 | C5:4 | C5:2 B4 C5 | D5:2 B4:2 | G4:2 A4:2 | G4:4', 3),
  S('blues', 'Blues du premier souffle', 'Pièce originale', 92, 4, 4, 'G4 Bb4 C5 D5 | F5 D5 C5:2 | G4 Bb4 C5 Bb4 | G4:4 | C5 D5 F5 D5 | C5 Bb4 G4:2 | G4 Bb4 C5 Bb4 | G4:4 | D5 D5 C5 C5 | Bb4 Bb4 G4:2 | F4 G4 Bb4 G4 | G4:4'),
  S('nuit', 'Douce nuit', 'F. X. Gruber', 84, 3, 4, `${nuit} | ${nuit} | A5:2 A5 | F#5:3 | G5:2 G5 | D5:3 | ${nuit2} | ${nuit} | ${nuit2} | ${nuit} | A5:2 A5 | C6:1.5 A5:.5 F#5 | G5:3 | B5:3 | G5 D5 B4 | D5:1.5 C5:.5 A4 | G4:3`),
  S('maman', "Ah ! vous dirai-je, maman", 'Traditionnel', 92, 4, 4, 'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2')
];
export const SCALES = [
  ['Sol majeur', 'G4 A4 B4 C5 D5 E5 F#5 G5'], ['Do majeur', 'C4 D4 E4 F4 G4 A4 B4 C5'], ['Fa majeur', 'F4 G4 A4 Bb4 C5 D5 E5 F5'], ['Ré majeur', 'D4 E4 F#4 G4 A4 B4 C#5 D5'],
  ['La mineur harmonique', 'A4 B4 C5 D5 E5 F5 G#5 A5'], ['Pentatonique mineure de sol', 'G4 Bb4 C5 D5 F5 G5'], ['Blues en sol', 'G4 Bb4 C5 C#5 D5 F5 G5'],
  ['Chromatique', 'G4 G#4 A4 Bb4 B4 C5 C#5 D5 Eb5 E5 F5 F#5 G5']
].map(([title, t], i) => { const up = t.split(' '), all = [...up, ...up.slice(0, -1).reverse()]; return { id: 'gamme' + i, title, by: 'Gamme', bpm: 72, beats: 4, level: 0, pickup: 0, scale: true, notes: all.map((n, j) => ({ n, d: j === all.length - 1 ? 2 : 1 })) }; });
export const songById = id => [...SONGS, ...SCALES].find(x => x.id === id);
