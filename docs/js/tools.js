import { h, btn, tuner } from './ui.js';
import { diagram, staff } from './draw.js';
import { Label, label, fingering, FINGERINGS, TRANSPOSE } from './music.js';
import { mic, click, now, audio } from './audio.js';
import { SCALES } from './songs.js';
import { openSong } from './player.js';
import { addXp } from './store.js';

export function toolsView(root) {
  const off = [];
  // accordeur
  const tn = tuner(), big = h('strong.bignote', '–'), sub = h('p.small', 'Jouez une note tenue.'), fig = diagram(), st = h('div'); tn.set(null); let un = null;
  const tb = btn('Activer', 'go', async () => {
    if (un) { un(); un = null; mic.stop(); tb.lastChild.textContent = 'Activer'; tn.set(null); return; }
    if (!await mic.start()) { sub.textContent = mic.error; return; } if (!root.isConnected || !tb.isConnected) { mic.stop(); return; } tb.lastChild.textContent = 'Arrêter'; let shown = 0;
    un = mic.listen(r => { if (r.midi == null) { tn.set(null); return; } tn.set(r.cents); const c = Math.round(r.cents); sub.textContent = `Son réel : ${label(r.midi + TRANSPOSE)}, ${c > 0 ? '+' : ''}${c} cents. ` + (Math.abs(c) <= 15 ? 'Juste.' : c > 0 ? 'Trop haut : tirez un peu le bec.' : 'Trop bas : enfoncez un peu le bec.'); if (shown !== r.midi) { shown = r.midi; big.textContent = Label(r.midi); fig.set(fingering(r.midi)); st.replaceChildren(FINGERINGS[r.midi] ? staff(r.midi) : ''); } });
  }, 'mic'); off.push(() => un?.());
  // métronome (planification anticipée pour un tempo stable)
  let bpm = 72, meter = 4, timer = null, nextT = 0, n = 0, clicks = []; const out = h('output', '72'), dots = h('div.dots');
  const paint = () => dots.replaceChildren(...Array.from({ length: meter }, () => h('i'))); paint();
  const setB = v => { bpm = Math.max(40, Math.min(208, v)); out.textContent = bpm; rg.value = bpm; }, rg = h('input', { type: 'range', min: 40, max: 208, value: 72, 'aria-label': 'Tempo du métronome', oninput: e => setB(+e.target.value) });
  const stopM = () => { clearInterval(timer); timer = null; clicks.forEach(o => { try { o.stop(); } catch { /* fini */ } }); mb.lastChild.textContent = 'Démarrer'; [...dots.children].forEach(d => d.classList.remove('on')); };
  const mb = btn('Démarrer', 'go', () => { if (timer) return stopM(); audio(); n = 0; nextT = now() + 0.1; mb.lastChild.textContent = 'Arrêter'; timer = setInterval(() => { while (nextT < now() + 0.15) { const i = n++ % meter; clicks = [...clicks.slice(-4), click(nextT, i === 0)]; setTimeout(() => timer && [...dots.children].forEach((d, j) => d.classList.toggle('on', j === i)), Math.max(0, (nextT - now()) * 1000)); nextT += 60 / bpm; } }, 40); }, 'play'); off.push(stopM);
  const taps = [], tap = btn('Battre le tempo', 'soft', () => { const t = performance.now(); if (taps.length && t - taps.at(-1) > 2000) taps.length = 0; taps.push(t); if (taps.length > 5) taps.shift(); if (taps.length > 1) setB(Math.round(60000 * (taps.length - 1) / (t - taps[0]))); });
  const met = h('div.seg', [2, 3, 4].map(m => h('button', { type: 'button', class: m === 4 ? 'on' : '', onclick: e => { meter = m; paint(); e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, m + ' temps')));
  // notes tenues
  let ul = null, best = 0; const lt = h('strong.bignote', '0,0 s'), ls = h('p.small', "Tenez une même note le plus longtemps possible, bien stable."), fmt = v => v.toFixed(1).replace('.', ',') + ' s';
  const lb = btn('Commencer', 'go', async () => {
    if (ul) { ul(); ul = null; lb.lastChild.textContent = 'Commencer'; return; } if (!await mic.start()) { ls.textContent = mic.error; return; } if (!lb.isConnected) { mic.stop(); return; } lb.lastChild.textContent = 'Arrêter'; let t = 0, note = null, miss = 0, dev = 0, k = 0;
    ul = mic.listen(r => { if (r.midi != null && (note == null || r.midi === note)) { note = r.midi; t += r.dt; dev += Math.abs(r.cents); k++; miss = 0; lt.textContent = fmt(t); } else if (note != null && (miss += r.dt) > 0.25) { if (t > 1) { if (t > best) best = t; ls.textContent = `${Label(note)} tenu ${fmt(t)}, écart moyen ${Math.round(dev / k)} cents. Meilleur aujourd'hui : ${fmt(best)}.`; if (t >= 6) addXp(2); } t = dev = k = miss = 0; note = null; } });
  }, 'mic'); off.push(() => ul?.());
  root.replaceChildren(h('h1', 'Outils de pratique'), h('div.cards',
    h('section.card.wide', h('h2', 'Accordeur et doigté'), h('div.tunerrow', h('div.tcol', big, tn.el, sub, tb), st, h('div.minifig', fig.el))),
    h('section.card', h('h2', 'Métronome'), h('div.bpm', btn('−', 'soft', () => setB(bpm - 1)), h('div', out, h('span', 'bpm')), btn('+', 'soft', () => setB(bpm + 1))), rg, dots, met, h('div.row', mb, tap)),
    h('section.card', h('h2', 'Notes tenues'), lt, ls, lb),
    h('section.card.wide', h('h2', 'Gammes'), h('div.list', SCALES.map(g => h('button.item', { type: 'button', onclick: () => { stopM(); openSong(g); } }, h('strong', g.title), h('span', g.notes.slice(0, (g.notes.length + 1) / 2).map(x => label(x.n)).join(' ')))))),
    h('section.card.wide', h('h2', 'Une séance de 20 minutes'), h('ol.plan', ['3 min : respiration, puis notes tenues sur si, la, sol', '4 min : une gamme, lentement, avec le métronome', '6 min : une leçon du parcours', '5 min : un morceau, d’abord « Pas à pas »', '2 min : jouez ce qui vous plaît, puis essuyez l’instrument'].map(x => h('li', x))))));
  return () => off.forEach(f => f());
}
