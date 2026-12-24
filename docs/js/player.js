import { h, $, btn, icon, saxPanel, tuner } from './ui.js';
import { s, clef, lines, glyph } from './draw.js';
import { midi, label, fingering, matches, FINGERINGS } from './music.js';
import { sax, viewFor } from './sax3d.js';
import { startNote, playNote, click, mic, audio, now, chime } from './audio.js';
import { follower } from './lesson.js';
import { store, save, addXp } from './store.js';

const PX = 74, X0 = 150;                       // largeur d'un temps, position de la tête de lecture
const MODES = { listen: ['Écouter', "L'application joue, vous suivez les doigtés."], wait: ['Pas à pas', "Le morceau attend que vous jouiez la bonne note."], tempo: ['En rythme', 'Le métronome avance, le micro note votre jeu.'] };

export function openSong(song, onEnd) {
  const ov = $('#overlay'), notes = []; let t = song.pickup ? song.beats - song.pickup : 0; const lead = t;
  for (const x of song.notes) { notes.push({ ...x, at: t, m: x.n === 'r' ? null : midi(x.n) }); t += x.d; }
  const end = t; let mode = 'listen', bpm = song.bpm, running = false, stopFn = null, cur = -1, useKeys = false, finished = false;
  // partition défilante
  const track = s('g'), svg = s('svg', { class: 'track', preserveAspectRatio: 'xMinYMid slice', viewBox: '0 -48 700 150' });
  for (const n of notes) { n.g = glyph(n.n, n.at * PX, n.d); if (n.m) { const tx = s('text', { x: n.at * PX, y: 92, class: 'nname' }); tx.textContent = label(n.n); n.g.append(tx); } track.append(n.g); }
  for (let b = song.beats; b <= end; b += song.beats) track.append(s('line', { x1: b * PX - PX * 0.42, x2: b * PX - PX * 0.42, y1: 0, y2: 40, class: 'bar' }));
  svg.append(lines(0, 3000), track, s('rect', { x: 0, y: -48, width: 62, height: 150, class: 'mask' }), lines(0, 62), clef(28), s('line', { x1: X0, x2: X0, y1: -40, y2: 74, class: 'head' }));
  const seek = b => track.setAttribute('transform', `translate(${X0 - b * PX} 0)`);
  const fit = () => { const w = svg.clientWidth, k = svg.clientHeight; if (w && k) svg.setAttribute('viewBox', `0 -48 ${Math.max(300, 150 * w / k)} 150`); }; const ro = new ResizeObserver(fit);
  const status = h('p.heard', { role: 'status' }), tn = tuner(); tn.set(null);
  const p = saxPanel({ view: 'mains', buttons: false, onChange: k => onKeys?.(k) }); let onKeys = null, lastView = 'mains';
  const tabs = h('div.seg', { role: 'group', 'aria-label': 'Mode de jeu' }, Object.entries(MODES).map(([k, [n]]) => h('button', { type: 'button', 'data-m': k, onclick: () => setMode(k) }, n)));
  const out = h('output', bpm + ' bpm'), tempo = h('input', { type: 'range', min: 40, max: 140, value: bpm, 'aria-label': 'Tempo', oninput: e => { bpm = +e.target.value; out.textContent = bpm + ' bpm'; } });
  const go = btn('Démarrer', 'go', () => running ? halt() : run()), alt = btn('Jouer avec les touches', 'ghost', () => { useKeys = !useKeys; alt.lastChild.textContent = useKeys ? 'Jouer au micro' : 'Jouer avec les touches'; halt(); });
  ov.replaceChildren(h('div.player', { role: 'dialog', 'aria-modal': 'true', 'aria-label': song.title }, h('header.lhead', h('button.iconbtn', { type: 'button', 'aria-label': 'Fermer', onclick: close }, icon('close')), h('div.ptitle', h('strong', song.title), h('span', song.by)), tabs),
    svg, h('div.pmid', p.el), h('div.pfoot', h('div.pinfo', status, tn.el), h('label.tempo', out, tempo), alt, go)));
  ov.hidden = false; document.body.classList.add('modal'); audio(); p.mount(); ro.observe(svg); seek(lead); setMode('listen');

  function setMode(m) { halt(); mode = m; tabs.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.m === m); b.setAttribute('aria-pressed', b.dataset.m === m); }); status.textContent = MODES[m][1]; alt.hidden = m !== 'wait'; tn.el.hidden = m === 'listen'; }
  function highlight(i, keep) {
    cur = i; notes.forEach((n, j) => n.g.classList.toggle('cur', j === i)); const n = notes[i]; if (!n?.m) { p.set(keep || [], []); return; }
    const k = fingering(n.m), v = viewFor(k); p.set(keep || k, k); if (v !== lastView) { lastView = v; sax.setView(v); }
  }
  function halt() { stopFn?.(); stopFn = null; onKeys = null; running = false; go.lastChild.textContent = 'Démarrer'; tn.set(null); }
  function run() {
    notes.forEach(n => n.g.classList.remove('done', 'miss', 'cur')); running = true; finished = false; go.lastChild.textContent = 'Arrêter'; audio();
    if (mode === 'wait') return waitMode(); timed(mode === 'tempo');
  }
  function waitMode() {
    let i = notes.findIndex(n => n.m), ok = 0; const total = notes.filter(n => n.m).length;
    const step = () => { notes[i].g.classList.add('done'); ok++; do i++; while (i < notes.length && !notes[i].m); if (i >= notes.length) { halt(); return done(1); } seek(notes[i].at); highlight(i, useKeys ? [] : null); status.textContent = `${ok} notes sur ${total}. Suivante : ${label(notes[i].n)}.`; };
    seek(notes[i].at); highlight(i, useKeys ? [] : null); status.textContent = `Première note : ${label(notes[i].n)}.`;
    if (useKeys) {
      let busy = false, tm; stopFn = () => clearTimeout(tm);
      const auto = k => { if (busy || !running || !matches(k, notes[i].m)) return; busy = true; const m = notes[i].m; playNote(m, 0.35); tm = setTimeout(() => { busy = false; step(); if (!running) return; if (notes[i].m === m) { p.set(k, k); auto(k); } }, 420); };
      onKeys = k => { p.set(k, fingering(notes[i].m)); auto(k); }; if (!fingering(notes[i].m).length) status.textContent += ' Aucune touche.'; return;
    }
    listen(f => { if (step.f(f, notes[i].m)) step(); }, () => notes[i]?.m); step.f = follower();
  }
  async function listen(f, want) {
    const ok = await mic.start(); if (!running) return false; if (!ok) { halt(); status.textContent = mic.error; return false; }
    const off = mic.listen(r => { const w = want(); tn.set(r.midi == null || w == null ? null : (r.exact - w) * 100); f(r); }); const prev = stopFn; stopFn = () => { off(); prev?.(); }; return true;
  }
  async function timed(judge) {
    let good = [], heard = []; if (judge && !await listen(r => { const n = notes[cur]; if (n?.m && b >= n.at + 0.12) { heard[cur] = (heard[cur] || 0) + r.dt; if (r.midi === n.m) good[cur] = (good[cur] || 0) + r.dt; } }, () => notes[cur]?.m)) return;
    let b = lead - song.beats, last = now(), q = -1, beat = Math.ceil(b) - 1, live = [], raf, wall = performance.now(); const prev = stopFn;
    stopFn = () => { cancelAnimationFrame(raf); live.forEach(x => x.kill()); prev?.(); };
    const loop = () => {
      const c = now(); let dt = c - last; if (dt <= 0 && performance.now() - wall > 500) dt = 0; last = c; b += dt * bpm / 60; seek(b);
      while (beat + 1 <= b + 0.02 && beat + 1 < end) { beat++; if (judge || beat < lead) click(0, ((beat % song.beats) + song.beats) % song.beats === 0); if (beat < lead) status.textContent = `Décompte : ${beat - (lead - song.beats) + 1}`; else if (beat === Math.ceil(lead)) status.textContent = judge ? 'Jouez avec la partition.' : 'Suivez les doigtés.'; }
      while (q + 1 < notes.length && notes[q + 1].at <= b) { if (q >= 0) grade(q); q++; highlight(q); if (!judge && notes[q].m) { const n = startNote(notes[q].m); n.stop(now() + notes[q].d * 60 / bpm * 0.92); live = [...live.slice(-3), n]; } }
      if (b >= end) { grade(q); halt(); const all = notes.filter(n => n.m).length; return done(judge ? notes.filter(n => n.hit).length / all : 0); }
      raf = requestAnimationFrame(loop);
    };
    function grade(j) { const n = notes[j]; if (!n.m) return; n.hit = judge && (good[j] || 0) >= Math.max(0.08, (heard[j] || n.d * 60 / bpm) * 0.45); n.g.classList.add(!judge || n.hit ? 'done' : 'miss'); }
    loop();
  }
  function done(score) {
    seek(lead); highlight(-1); if (mode === 'listen') { status.textContent = 'À vous : essayez « Pas à pas ».'; return; }
    const pc = Math.round(score * 100), sg = store().songs[song.id] ??= { best: 0, done: false }, ok = mode === 'wait' || pc >= 50; if (mode === 'tempo') sg.best = Math.max(sg.best, pc);
    if (ok) { sg.done = finished = true; if (!song.scale) store().lessons['song-' + song.id] = { stars: Math.max(store().lessons['song-' + song.id]?.stars || 0, mode === 'wait' ? 1 : pc >= 85 ? 3 : 2) }; addXp(mode === 'wait' ? 10 : 10 + Math.round(pc / 10)); } save(); chime(ok);
    status.textContent = mode === 'wait' ? 'Morceau terminé. Essayez maintenant « En rythme ».' : ok ? `${pc} % de notes justes. Bravo !` : `${pc} % de notes justes. Ralentissez le tempo et recommencez.`;
  }
  function close() { halt(); mic.stop(); ro.disconnect(); sax.detach(); ov.hidden = true; ov.replaceChildren(); document.body.classList.remove('modal'); onEnd?.(finished); }
}
