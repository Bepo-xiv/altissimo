// Pilote dans le navigateur : import('/__autopilot.mjs').then(t => t.lessons())
const b = location.origin + '/js/', [A, S, R, M, P, G] = await Promise.all(['audio', 'lessons', 'lesson', 'music', 'player', 'songs'].map(f => import(b + f + '.js')));
const W = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), errs = [];
addEventListener('error', e => errs.push(e.message)); addEventListener('unhandledrejection', e => errs.push('rejet ' + (e.reason?.stack || e.reason)));
const real = { start: A.mic.start, stop: A.mic.stop };
function fakeMic() { A.mic.granted = true; A.mic.start = async function () { this.on = true; return true; }; A.mic.stop = function () { this.on = false; }; }
const tap = k => { const g = q(`.diagram [data-k=${k}] rect`).getBoundingClientRect(), d = q('.diagram'); d.dispatchEvent(new PointerEvent('pointerdown', { clientX: g.x + g.width / 2, clientY: g.y + g.height / 2, bubbles: true, pointerId: 1 })); d.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 })); };
const say = (n, ms) => { const f = M.soundingFreq(M.midi(n)); for (let i = 0; i < ms / 33; i++) A.mic.emit({ freq: f, rms: .1 }, .033); }, quiet = () => A.mic.emit({ freq: 0, rms: 0 }, .033);
const foot = () => q('.lfoot .btn.go') || q('.lfoot .btn.bad');
export async function lessons() {
  fakeMic(); const bad = []; let n = 0;
  for (const l of S.ALL.filter(l => l.steps)) {
    const steps = l.steps.filter(s => !['breathe', 'rhythm'].includes(s.t)); R.runLesson({ ...l, steps });
    for (const s of steps) {
      n++; await W(8);
      if (['info', 'show'].includes(s.t)) { foot().click(); continue; }
      if (s.t === 'press') M.fingering(M.midi(s.n)).forEach(tap); if (s.t === 'keys') s.keys.forEach(tap);
      if (['read', 'finger', 'ear', 'ask', 'higher'].includes(s.t)) {
        const lab = s.t === 'ask' ? s.good : s.t === 'higher' ? (M.midi(s.a) > M.midi(s.b) ? 'La première' : 'La deuxième') : M.Label(s.n), o = [...document.querySelectorAll('.opt')];
        let x = o.filter(e => e.textContent === lab); if (!x.length) x = o.filter(e => e.textContent === lab + (M.midi(s.n) >= 74 ? ' aigu' : ' médium'));
        if (x.length !== 1 || new Set(o.map(e => e.textContent)).size !== o.length) bad.push([l.id, s.t, s.n, o.map(e => e.textContent)].join(' ')); x[0]?.click();
      }
      if (s.t === 'play' || s.t === 'anysound') say(s.n || 'B4', s.sec * 1000 + 100); else if (s.t === 'seq') for (const x of s.notes) { quiet(); say(x, 250); } else foot().click();
      if (!q('.lfoot').classList.contains('ok')) { bad.push([l.id, s.t, s.n, q('.lfoot').innerText].join(' ')); break; } foot().click();
    }
    if (q('.finish')) foot().click(); else { bad.push('inachevée ' + l.id); q('.iconbtn')?.click(); }
  }
  return { etapes: n, problemes: bad, errs };
}
export async function songs() {
  fakeMic(); const out = [];
  for (const s of [...G.SONGS, ...G.SCALES]) { let fin = null; P.openSong(s, f => { fin = f; }); await W(20); document.querySelector('[data-m=wait]').click(); q('.pfoot .go').click(); await W(20); for (const x of s.notes) if (x.n !== 'r') { quiet(); say(x.n, 250); } const st = q('.pinfo .heard').textContent; q('.player .iconbtn').click(); if (!fin) out.push(s.id + ' : ' + st); }
  return { morceaux: G.SONGS.length + G.SCALES.length, problemes: out, errs };
}
/** Chaîne réelle : le synthé joue dans un flux audio, que getUserMedia restitue à l'application. */
export async function micChain() {
  const ctx = A.audio(); if (ctx.state !== 'running') return 'contexte audio suspendu : cliquez dans la page';
  A.mic.start = real.start; A.mic.stop = real.stop; A.mic.on = false; const dest = ctx.createMediaStreamDestination(), conn = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (d, ...a) { if (d === ctx.destination) conn.call(this, dest); return conn.call(this, d, ...a); };
  const g = navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia = async () => dest.stream; const comp = ctx.createGain(); comp.connect(dest); let sink = comp;
  const orig = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { if (d instanceof GainNode && d.gain.value > .79 && d.gain.value < .81) conn.call(this, sink); return orig.call(this, d, ...a); };
  const ok = await A.mic.start(), bad = []; let seen = [], max = 0; const off = A.mic.listen(r => { if (r.midi != null) seen.push([r.midi, r.cents]); });
  for (let m = M.LOW; m <= M.HIGH; m++) { await W(150); A.playNote(m, .4); await W(180); seen = []; await W(230); const hit = seen.filter(x => x[0] === m); if (!seen.length || hit.length / seen.length < .8) bad.push(M.spell(m) + ':' + seen.map(x => M.spell(x[0]))); hit.forEach(x => { max = Math.max(max, Math.abs(x[1])); }); }
  off(); AudioNode.prototype.connect = conn; navigator.mediaDevices.getUserMedia = g; return { ok, erreur: A.mic.error, notesMalReconnues: bad, ecartMaxCents: +max.toFixed(1), errs };
}
/** Modes chronométrés. Images simulées par minuterie car un panneau en arrière-plan est bridé. */
export async function timed() {
  fakeMic(); window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 16); window.cancelAnimationFrame = clearTimeout; const out = {};
  const run = async (id, wrong) => { P.openSong(G.songById(id)); await W(30); q('[data-m=tempo]').click(); const r = q('.tempo input'); r.value = 140; r.dispatchEvent(new Event('input')); q('.pfoot .go').click(); const s = G.songById(id), gs = [...document.querySelectorAll('.track .note')]; const t0 = performance.now(); while (q('.pfoot .go').textContent === 'Arrêter' && performance.now() - t0 < 22000) { await W(33); const i = gs.findIndex(g => g.classList.contains('cur')); if (i >= 0) A.mic.emit({ freq: M.soundingFreq(M.midi(wrong ? 'D5' : s.notes[i].n)), rms: .1 }, .033); } const m = q('.pinfo .heard').textContent; q('.player .iconbtn').click(); return m; };
  out.juste = await run('buns'); out.faux = await run('buns', true);
  R.runLesson({ id: 'test', title: 't', icon: 'air', steps: [{ t: 'breathe', i: 1, o: 1, title: 'x' }, { t: 'rhythm', pat: [1, 1, 2], title: 'y' }] }); await W(20); foot().click(); await W(7500); out.souffle = foot().textContent; foot().click(); await W(20);
  const gs = [...document.querySelectorAll('.lone .note')]; foot().click(); let last = -1; const t0 = performance.now(); while (!q('.lfoot').classList.contains('ok') && !q('.lfoot').classList.contains('ko') && performance.now() - t0 < 14000) { await W(15); const i = gs.findIndex(g => g.classList.contains('cur')); if (i >= 0 && i !== last) { last = i; q('.pad').dispatchEvent(new PointerEvent('pointerdown')); } }
  out.rythme = q('.lfoot').innerText; out.errs = errs; return out;
}
