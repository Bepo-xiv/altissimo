import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../docs/js/music.js'; import { detectPitch } from '../docs/js/pitch.js';
// Retranscription indépendante de la table de wfg.woodwind.org : main gauche | main droite
const REF = `Bb3 123Bb|123C;B3 123B|123C;C4 123|123C;C#4 123C#|123C;D4 123|123;Eb4 123|123E;E4 123|12;F4 123|1;F#4 123|2;G4 123|;G#4 123G|;A4 12|;Bb4 12|b;Bb4 1i|;B4 1|;C5 2|;C5 1|c;C#5 |;D5 T123|123;Eb5 T123|123E;E5 T123|12;F5 T123|1;F#5 T123|2;G5 T123|;G#5 T123G|;A5 T12|;Bb5 T12|b;Bb5 T1i|;B5 T1|;C6 T2|;C#6 T|;D6 Td|;Eb6 Tde|;E6 Tde|e;F6 Tdef|e;F6 Tx2|`;
const LM = { Bb: 'bb', 'C#': 'cs', B: 'b', G: 'gs', T: 'oct', 1: 'lh1', 2: 'lh2', 3: 'lh3', i: 'bis', d: 'palmD', e: 'palmEb', f: 'palmF', x: 'frontF' };
const RM = { C: 'c', E: 'eb', 1: 'rh1', 2: 'rh2', 3: 'rh3', b: 'sideBb', c: 'sideC', e: 'sideE' };
test('doigtés conformes à la référence', () => {
  for (const row of REF.split(';')) {
    const [n, f] = row.split(' '), [l, r] = f.split('|');
    const keys = [...(l.match(/Bb|C#|./g) || []).map(x => LM[x]), ...[...r].map(x => RM[x])];
    assert.ok(keys.every(Boolean), row); assert.equal(M.resolve(keys).midi, M.midi(n), row); assert.ok(M.resolve(keys).standard, row);
  }
});
test('toutes les notes couvertes, clés connues, pas de doublon', () => {
  const seen = new Set();
  for (let m = M.LOW; m <= M.HIGH; m++) for (const f of M.FINGERINGS[m]) { f.keys.forEach(k => assert.ok(M.KEYS[k], k)); const s = [...f.keys].sort().join(); assert.ok(!seen.has(s), s); seen.add(s); }
});
test("l'estimation physique concorde avec les doigtés standards", () => {
  const bad = [];
  for (let m = M.LOW; m <= M.HIGH; m++) for (const f of M.FINGERINGS[m]) { const r = M.resolve([...f.keys, 'altFs', 'x_inconnu']); if (!f.keys.includes('altFs') && ![65, 77].includes(m) && r.midi !== m) bad.push([M.spell(m), f.keys.join(' '), M.spell(r.midi)]); }
  console.log('écarts attendus (fa avant) :', JSON.stringify(bad)); assert.ok(bad.every(b => b[1].includes('frontF')));
});
test('toute combinaison donne une note jouable', () => {
  const ids = Object.keys(M.KEYS);
  for (let i = 0; i < 50000; i++) { const r = M.resolve(ids.filter(() => Math.random() < .3)); assert.ok(r.midi >= M.LOW && r.midi <= M.HIGH); }
});
test('transposition : la écrit = do réel', () => assert.ok(Math.abs(M.soundingFreq(M.midi('A4')) - 261.63) < .1));
test('détection de hauteur sur 33 notes, 2 fréquences, bruit', () => {
  let worst = 0;
  for (const rate of [44100, 48000]) for (let m = M.LOW; m <= M.HIGH; m++) for (const off of [-20, 0, 15]) {
    const f = M.soundingFreq(m) * 2 ** (off / 1200), b = new Float32Array(4096);
    for (let i = 0; i < b.length; i++) { let s = 0; for (let n = 1; n * f < 8000 && n < 12; n++) s += Math.sin(2 * Math.PI * n * f * i / rate + n * n) * (n === 2 ? 1.4 : 1) / n; b[i] = s * .1 + (Math.random() - .5) * .02; }
    const e = (M.freqToWritten(detectPitch(b, rate).freq) - m) * 100 - off; worst = Math.max(worst, Math.abs(e)); assert.ok(Math.abs(e) < 8, `${M.spell(m)} ${e}`);
  }
  console.log('écart maximal en cents', worst.toFixed(2));
  assert.equal(detectPitch(new Float32Array(4096), 48000).freq, 0);
});
