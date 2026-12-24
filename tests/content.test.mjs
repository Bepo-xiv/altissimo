import test from 'node:test'; import assert from 'node:assert/strict';
import { SONGS, SCALES, songById } from '../docs/js/songs.js'; import { ALL, UNITS, review } from '../docs/js/lessons.js'; import { midi, FINGERINGS, KEYS } from '../docs/js/music.js';
test('morceaux : mesures complètes et notes jouables', () => {
  for (const s of SONGS) { let t = s.pickup ? s.beats - s.pickup : 0;
    for (const { n, d } of s.notes) { assert.ok(d > 0); if (n !== 'r') assert.ok(FINGERINGS[midi(n)], n); const bar = Math.floor(t / s.beats); assert.ok(t + d <= (bar + 1) * s.beats + 1e-9, `${s.id} : ${n} déborde de la mesure ${bar}`); t += d; }
    assert.equal(t % s.beats, 0, s.id); }
  for (const s of SCALES) for (const { n } of s.notes) assert.ok(FINGERINGS[midi(n)], n);
});
test('parcours : identifiants uniques, contenus valides', () => {
  assert.equal(new Set(ALL.map(l => l.id)).size, ALL.length);
  for (const l of ALL) { if (l.song) { assert.ok(songById(l.song), l.song); continue; }
    for (const s of l.steps) { for (const n of [s.n, s.a, s.b, ...(s.among || []), ...(s.notes || [])].filter(Boolean)) assert.ok(FINGERINGS[midi(n)], n); if (s.among) assert.ok(s.among.includes(s.n)); (s.hints || s.keys || []).forEach(k => assert.ok(KEYS[k])); } }
  console.log('leçons', ALL.length, 'unités', UNITS.length);
});
test('chaque morceau n’utilise que des notes déjà enseignées', () => {
  const known = new Set(), miss = [];
  for (const l of ALL) { if (l.song) { const m = [...new Set(songById(l.song).notes.map(x => x.n))].filter(n => n !== 'r' && !known.has(n)); if (m.length) miss.push(l.song + ': ' + m); } else l.steps.forEach(s => [s.n, ...(s.notes || [])].forEach(n => n && known.add(n))); }
  assert.deepEqual(miss, []);
});
test('révision', () => { assert.equal(review({}, () => 0), null); const r = review({ si: 1, la: 1, sol: 1 }, () => .5); assert.ok(r.steps.length > 6); });
