import { h, $, btn, icon, saxPanel, shuffle, tuner } from './ui.js';
import { staff, diagram, s, glyph } from './draw.js';
import { midi, Label, label, fingering, matches, explain, FINGERINGS } from './music.js';
import { sax, viewFor } from './sax3d.js';
import { playNote, chime, click, mic, audio, now } from './audio.js';
import { store, save, addXp, mark, today, streak } from './store.js';

const PRAISE = ['Bien joué !', 'Exact !', 'Parfait !', 'Bravo !'];

/** Suit une suite de notes : vrai quand la note attendue vient d'être jouée. Une note répétée doit être réattaquée ou tenue. */
export function follower() {
  let hit = 0, prev = null, armed = true, wait = 0, peak = 0;
  return (f, m) => {
    if (f.midi !== prev || f.rms < peak * 0.55) armed = true; else if ((wait += f.dt) > 0.7) armed = true;
    if (f.midi === m && armed) { hit += f.dt; peak = Math.max(peak, f.rms); } else hit = 0;
    if (hit < 0.16) return false;
    prev = m; hit = 0; wait = 0; armed = false; peak = f.rms; return true;
  };
}

export function runLesson(lesson, onEnd) {
  const ov = $('#overlay'), queue = lesson.steps.map(x => ({ ...x })), total = queue.length;
  let done = 0, errors = 0, cleanup = [], panels = false;
  const bar = h('i'), prog = h('div.prog', { role: 'progressbar', 'aria-label': 'Avancement', 'aria-valuemin': 0, 'aria-valuemax': total }, bar);
  const body = h('div.lbody'), foot = h('div.lfoot');
  const quit = () => { unmount(); mic.stop(); close(); onEnd?.(false); };
  ov.replaceChildren(h('div.lesson', { role: 'dialog', 'aria-modal': 'true', 'aria-label': lesson.title }, h('header.lhead', h('button.iconbtn', { type: 'button', 'aria-label': 'Quitter la leçon', onclick: () => { if (!done || confirm('Quitter la leçon ? Votre avancement dans cette leçon sera perdu.')) quit(); } }, icon('close')), prog), body, foot));
  ov.hidden = false; document.body.classList.add('modal'); audio();
  function clear() { cleanup.forEach(f => f()); cleanup = []; }
  function unmount() { clear(); body.inert = false; if (panels) { panels = false; sax.detach(); } }
  function close() { ov.hidden = true; ov.replaceChildren(); document.body.classList.remove('modal'); }

  const footer = (...b) => { foot.className = 'lfoot'; foot.replaceChildren(...b); };
  const next = () => { done++; queue.shift(); render(); };
  /** Résultat d'un exercice noté ; une erreur renvoie l'exercice en fin de leçon. */
  function verdict(ok, msg, step) {
    chime(ok); clear(); body.inert = true; if (step.n && step.t !== 'play') mark(step.n, ok);
    foot.className = 'lfoot ' + (ok ? 'ok' : 'ko');
    const go = btn('Continuer', ok ? 'go' : 'bad', () => { if (ok) next(); else { errors++; queue.push(queue.shift()); render(); } });
    foot.replaceChildren(h('div.verdict', { role: 'status' }, icon(ok ? 'check' : 'close'), h('div', h('strong', ok ? PRAISE[Math.random() * PRAISE.length | 0] : 'Pas encore'), msg && h('p', msg))), go); go.focus({ preventScroll: true });
  }
  const two = (left, right) => { body.className = 'lbody two'; body.replaceChildren(h('div.lleft', left), h('div.lright', right)); };
  const one = (...k) => { body.className = 'lbody'; body.replaceChildren(h('div.lone', ...k)); };
  const listen = (n, txt = 'Écouter') => btn(txt, 'soft', () => playNote(midi(n), 1.3), 'ear');
  const panel = o => { const p = saxPanel(o); panels = true; return p; };

  function choice(title, top, options, answer, why, step, mount) {
    let sel = null; const ck = btn('Vérifier', 'go', () => verdict(sel === answer, sel === answer ? why : `Réponse : ${answer}. ${why || ''}`, step)); ck.disabled = true;
    const bs = shuffle(options).map(o => h('button.opt', { type: 'button', 'aria-pressed': 'false', onclick: e => { sel = o; ck.disabled = false; bs.forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); } }, o));
    one(h('h2', title), top, h('div.opts', bs)); footer(ck); mount?.();
  }
  const near = (n, among) => { const o = [...new Set(among.filter(x => x !== n))]; for (const x of ['B4', 'A4', 'G4', 'C5', 'F4', 'E4']) if (o.length < 3 && !o.some(y => label(y) === label(x)) && label(x) !== label(n)) o.push(x); return [n, ...shuffle(o.filter((x, i) => label(x) !== label(n) && o.findIndex(y => label(y) === label(x)) === i)).slice(0, 3)]; };

  /** Exercice au micro. want() renvoie la note écrite attendue ; onHit(dt) quand elle sonne juste. */
  function withMic(step, title, vis, want, onFrame) {
    const heard = h('p.heard', { role: 'status' }, 'Jouez quand vous êtes prêt.'), tn = tuner(); tn.set(null);
    const area = h('div.micarea'), skip = btn("Sans mon saxophone", 'ghost', next); let lastBad = 0;
    const start = async () => {
      area.replaceChildren(h('p.heard', 'Ouverture du micro…')); const ok = await mic.start(); if (queue[0] !== step || !area.isConnected) { return; }
      if (!ok) { area.replaceChildren(h('p.err', { role: 'alert' }, mic.error), btn('Réessayer', 'soft', start, 'mic')); return; }
      area.replaceChildren(tn.el, heard);
      cleanup.push(mic.listen(r => {
        const w = want(); onFrame(r, w);
        if (r.midi == null) { tn.set(null); return; }
        tn.set(w != null ? (r.exact - w) * 100 : r.cents);
        if (w == null) { heard.textContent = 'Un son se forme. Tenez-le.'; return; }
        const diff = r.midi - w, t = performance.now();
        if (diff === 0) { heard.textContent = Math.abs(r.cents) <= 15 ? `${Label(w)}, bien juste.` : r.cents > 0 ? 'Bonne note, un peu haute : détendez la mâchoire.' : 'Bonne note, un peu basse : soutenez davantage le souffle.'; lastBad = 0; }
        else { lastBad ||= t; if (t - lastBad > 350) heard.textContent = diff % 12 === 0 ? `C'est un ${label(w)}, mais ${diff > 0 ? 'trop aigu : relâchez la clé d’octave et détendez la mâchoire' : 'trop grave : vérifiez la clé d’octave et accélérez l’air'}.` : FINGERINGS[r.midi] ? `J'entends un ${label(r.midi)}. ${explain(fingering(r.midi), fingering(w))}` : 'Cherchez un son plus stable.'; }
      }));
    };
    two([h('h2', title), vis, area], []); footer(skip);
    if (mic.granted) start(); else area.replaceChildren(btn('Activer le micro', 'go', start, 'mic'), h('p.small', "L'analyse se fait sur votre iPad. Aucun son n'est enregistré ni envoyé."));
  }
  const ring = () => { const c = s('circle', { cx: 60, cy: 60, r: 52, class: 'fg', pathLength: 100, 'stroke-dasharray': '0 100' }); const el = h('div.ring', s('svg', { viewBox: '0 0 120 120' }, s('circle', { cx: 60, cy: 60, r: 52, class: 'bg' }), c)); return { el, set(p) { c.setAttribute('stroke-dasharray', `${Math.min(100, p * 100)} 100`); } }; };
  const rightSax = keys => { const p = panel({ view: viewFor(keys), buttons: false }); body.querySelector('.lright').replaceChildren(p.el); p.mount(); p.set(keys, keys); return p; };

  const R = {
    info(x) {
      const L = [h('h2', x.title), h('p.lead', x.text), x.staff && staff(x.staff, { names: true })];
      if (x.view) { const p = panel({ view: x.view, buttons: false }); two(L, [p.el]); p.el.classList.add('only3d'); p.mount(); p.set([], x.hints || []); } else one(...L);
      footer(btn('Continuer', 'go', next));
    },
    show(x) {
      const k = fingering(midi(x.n)); two([h('p.kicker', 'Nouvelle note'), h('h2.big', Label(x.n)), staff(x.n), h('p.lead', x.tip), listen(x.n)], []); rightSax(k); footer(btn("J'ai compris", 'go', next)); playNote(midi(x.n), 1.3);
    },
    press(x) {
      const m = midi(x.n), best = fingering(m), oct = m >= 74 ? ' (aigu)' : m < 62 ? ' (grave)' : '', ck = btn('Vérifier', 'go', () => { const ok = matches(p.keys, m); if (ok) playNote(m, 0.8); const why = ok ? '' : explain(p.keys, best); if (!ok) p.set(p.keys, best); verdict(ok, why, x); });
      const p = panel({ onChange: () => {}, view: viewFor(best) }); two([h('h2', `Formez le doigté : ${label(x.n)}${oct}`), staff(x.n), h('p.lead', 'Touchez les clés sur le saxophone ou sur le schéma.'), listen(x.n)], [p.el]); p.mount(); footer(ck);
    },
    keys(x) {
      const ck = btn('Vérifier', 'go', () => { const a = new Set(p.keys), ok = a.size === x.keys.length && x.keys.every(k => a.has(k)); verdict(ok, ok ? '' : explain(p.keys, x.keys), x); });
      const p = panel({ onChange: () => {}, view: x.keys[0] === 'oct' ? 'pouce' : 'mains' }); two([h('h2', x.title), h('p.lead', 'Bleu pour la main gauche, orange pour la droite.')], [p.el]); p.mount(); footer(ck);
    },
    read(x) { const o = near(x.n, x.among).map(Label); choice('Quelle est cette note ?', staff(x.n), o, Label(x.n), '', x); },
    finger(x) { const d = diagram(); d.set(fingering(midi(x.n))); choice('Quelle note donne ce doigté ?', h('div.midfig', d.el), near(x.n, x.among).map(Label), Label(x.n), '', x); },
    ear(x) {
      const nm = n => Label(n) + (x.among.some(o => o !== n && label(o) === label(n)) ? (midi(n) >= 74 ? ' aigu' : ' médium') : '');
      const hear = () => playNote(midi(x.n), 1.2);
      choice('Quelle note entendez-vous ?', h('div.earbox', btn('Écouter la note', 'go', hear, 'ear'), h('div.row', x.among.map(n => btn(nm(n), 'soft', () => playNote(midi(n), 0.9), 'ear'))), h('p.small', 'Les boutons du bas servent de repères.')), x.among.map(nm), nm(x.n), '', x, () => { const t = setTimeout(hear, 350); cleanup.push(() => clearTimeout(t)); });
    },
    ask(x) { choice(x.q, null, [x.good, ...x.bad], x.good, x.why, x); },
    higher(x) { const hi = midi(x.a) > midi(x.b); choice('Quelle note est la plus aiguë ?', staff([x.a, x.b]), ['La première', 'La deuxième'], hi ? 'La première' : 'La deuxième', '', x); },
    play(x) {
      const m = midi(x.n), r = ring(); let t = 0, ok = false; r.el.append(h('strong', Label(x.n)));
      withMic(x, `Tenez un ${label(x.n)} pendant ${x.sec} secondes`, h('div.row', r.el, staff(x.n)), () => m, f => { if (ok) return; t = f.midi === m ? t + f.dt : Math.max(0, t - f.dt * (f.midi == null ? 1 : 0.5)); r.set(t / x.sec); if (t >= x.sec) { ok = true; mark(x.n, true); verdict(true, 'Son tenu et reconnu.', x); } }); rightSax(fingering(m));
    },
    anysound(x) {
      const r = ring(); let t = 0, ok = false; r.el.append(h('strong', 'Son')); withMic(x, `Tenez un son stable pendant ${x.sec} secondes`, h('div.row', r.el), () => null, f => { if (ok) return; t = f.freq ? t + f.dt : Math.max(0, t - f.dt); r.set(t / x.sec); if (t >= x.sec) { ok = true; verdict(true, 'Votre premier son est là.', x); } });
      const p = panel({ view: 'bec', buttons: false }); body.querySelector('.lright').replaceChildren(p.el); p.el.classList.add('only3d'); p.mount();
    },
    seq(x) {
      const f0 = follower(); let i = 0, p; const box = h('div');
      const paint = () => { box.replaceChildren(staff(x.notes, { names: true, state: x.notes.map((_, j) => j < i ? 'done' : j === i ? 'cur' : '') })); if (p && i < x.notes.length) { const k = fingering(midi(x.notes[i])); p.set(k, k); } };
      withMic(x, 'Jouez les notes dans l’ordre', box, () => midi(x.notes[Math.min(i, x.notes.length - 1)]), f => {
        if (i >= x.notes.length || !f0(f, midi(x.notes[i]))) return; i++; paint(); if (i === x.notes.length) verdict(true, 'Enchaînement réussi.', x);
      }); p = rightSax(fingering(midi(x.notes[0]))); paint();
    },
    breathe(x) {
      const c = h('div.lung', h('span')), go = btn('Commencer', 'go', run); one(h('h2', x.title), h('p.lead', `Inspirez sur ${x.i} temps, puis soufflez sur ${x.o} temps.`), c); footer(go);
      function run() {
        go.disabled = true; let n = 0, stop = false; cleanup.push(() => { stop = true; });
        const phase = (txt, sec, big) => new Promise(r => { c.style.transitionDuration = sec + 's'; c.classList.toggle('big', big); let k = sec; const tick = () => { if (stop) return; if (!k) return r(); c.firstChild.textContent = `${txt} ${k--}`; setTimeout(tick, 1000); }; tick(); });
        (async () => { while (n++ < 3) { await phase('Inspirez', x.i, true); await phase('Soufflez', x.o, false); } c.firstChild.textContent = 'Terminé'; footer(btn('Continuer', 'go', next)); })();
      }
    },
    rhythm(x) {
      const beat = 60 / 72, pat = [...x.pat, ...x.pat], sv = s('svg', { viewBox: '0 -20 420 80', class: 'staff' }, s('g', { class: 'lines' }, s('line', { x1: 10, x2: 410, y1: 20, y2: 20 }))); let pos = 0;
      const gl = pat.map(d => { const g = glyph('B4', 40 + pos * 45, d); pos += d; sv.append(g); return g; });
      const st = h('p.heard', { role: 'status' }, 'Quatre clics de préparation, puis frappez le rythme deux fois.'), pad = h('button.pad', { type: 'button' }, 'Frappez ici'), go = btn('Lancer', 'go', run); let on = null; const taps = [];
      pad.addEventListener('pointerdown', () => { pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 90); if (on != null) taps.push(now()); });
      pad.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && on != null) taps.push(now()); });
      one(h('h2', x.title), sv, pad, st); footer(go);
      function run() {
        audio(); go.disabled = true; taps.length = 0; pad.focus(); on = now() + 0.3; const t0 = on + 4 * beat; for (let i = 0; i < 4 + pos; i++) click(on + i * beat, i % 4 === 0); let raf;
        const hits = []; let a = t0; for (const d of pat) { hits.push(a); a += d * beat; }
        const loop = () => { const t = now(), b = (t - on) / beat; if (b < 4) st.textContent = b < 0 ? 'Prêt…' : String(Math.floor(b) + 1); else st.textContent = 'À vous !'; gl.forEach((g, i) => g.classList.toggle('cur', t >= hits[i] && t < hits[i] + pat[i] * beat)); if (t < a) raf = requestAnimationFrame(loop); else end(); }; loop(); cleanup.push(() => cancelAnimationFrame(raf));
        function end() { const tol = 0.2, used = new Set(); let good = 0; for (const q of hits) { let bi = -1, bd = tol; taps.forEach((v, i) => { const e = Math.abs(v - q); if (!used.has(i) && e < bd) { bd = e; bi = i; } }); if (bi >= 0) { used.add(bi); good++; } } const extra = taps.filter((v, i) => !used.has(i) && v > t0 - beat / 2).length, ok = good - extra >= hits.length * 0.7; verdict(ok, `${good} frappes en place sur ${hits.length}${extra ? `, ${extra} en trop` : ''}.`, x); }
      }
    }
  };
  function render() {
    unmount(); bar.style.width = done / total * 100 + '%'; prog.setAttribute('aria-valuenow', done); body.scrollTop = 0;
    if (!queue.length) return finish(); R[queue[0].t](queue[0]);
  }
  function finish() {
    mic.stop(); const stars = errors === 0 ? 3 : errors < 3 ? 2 : 1, xp = 10 + (stars - 1) * 3, before = store().lessons[lesson.id]?.stars || 0;
    if (lesson.id !== 'revision') { store().lessons[lesson.id] = { stars: Math.max(stars, before) }; save(); } addXp(xp);
    one(h('div.finish', h('div.stars', { role: 'img', 'aria-label': `${stars} étoiles sur 3` }, [1, 2, 3].map(i => icon('star', i <= stars ? 'lit' : ''))), h('h2', 'Leçon terminée'), h('p.lead', errors ? `${errors} erreur${errors > 1 ? 's' : ''}, toutes corrigées.` : 'Sans aucune erreur.'), h('div.row.stats', h('div', h('strong', `+${xp}`), 'points'), h('div', h('strong', `${today()}/${store().settings.goal}`), 'objectif du jour'), h('div', h('strong', streak()), streak() > 1 ? 'jours de suite' : 'jour'))));
    footer(btn('Retour au parcours', 'go', () => { close(); onEnd?.(true); })); chime(true);
  }
  render();
}
