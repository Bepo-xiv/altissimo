import { h, $, btn, icon, saxPanel, toast } from './ui.js';
import { UNITS, ALL, review } from './lessons.js';
import { runLesson } from './lesson.js';
import { openSong } from './player.js';
import { toolsView } from './tools.js';
import { SONGS, songById } from './songs.js';
import { staff } from './draw.js';
import { sax, viewFor } from './sax3d.js';
import { startNote, playNote, audio } from './audio.js';
import { resolve, label, Label, register, soundingFreq, FINGERINGS, LOW, HIGH, TRANSPOSE, setLatin, spell, sameKeys } from './music.js';
import { store, save, streak, today, day, strength, exportData, importData, reset } from './store.js';

setLatin(store().settings.latin);
const view = $('#view'); let destroy = null, tab = 'path';
const TABS = { path: ['Parcours', 'path', pathView], sax: ['Saxo', 'sax', saxView], songs: ['Morceaux', 'song', songsView], tools: ['Outils', 'tools', toolsView], me: ['Profil', 'me', meView] };
function go(t) {
  destroy?.(); destroy = null; tab = t; view.className = 'v-' + t; view.scrollTop = 0; view.replaceChildren(); destroy = TABS[t][2](view) || null;
  $('#nav').replaceChildren(h('div.brand', h('img', { src: 'assets/icon-192.png', alt: '' }), h('span', 'Premier Souffle')), ...Object.entries(TABS).map(([k, [n, ic]]) => h('button', { type: 'button', class: k === t ? 'on' : '', 'aria-current': k === t ? 'page' : false, onclick: () => go(k) }, icon(ic), h('span', n))));
}

function pathView(root) {
  const L = store().lessons, open = i => store().settings.unlock || i === 0 || L[ALL[i].id] || L[ALL[i - 1].id], first = ALL.findIndex(l => !L[l.id]);
  const start = l => l.song ? openSong(songById(l.song), () => go('path')) : runLesson(l, () => go('path'));
  const goal = store().settings.goal, rv = review(L, strength); let i = 0, cur;
  const wave = [0, 1, 1.5, 1, 0, -1, -1.5, -1];
  root.append(h('header.top', h('div.chip', icon('flame', 'gold'), h('strong', streak()), streak() > 1 ? 'jours de suite' : 'jour de suite'), h('div.chip', icon('star', 'gold'), h('strong', store().xp), 'points'), h('div.goal', h('span', `Objectif du jour : ${Math.min(today(), goal)}/${goal}`), h('div.prog', h('i', { style: `width:${Math.min(100, today() / goal * 100)}%` })))),
    rv && h('button.review', { type: 'button', onclick: () => runLesson(rv, () => go('path')) }, icon('note'), h('div', h('strong', 'Révision du jour'), h('span', 'Vos notes les moins sûres, en quelques minutes'))) || '',
    ...UNITS.map((u, ui) => h('section.unit', { style: `--u:var(--u${ui})` }, h('header', h('span', `Étape ${ui + 1}`), h('h2', u.title), h('p', u.sub)), h('div.nodes', u.lessons.map(l => {
      const k = i++, ok = open(k), d = L[l.id], name = l.song ? songById(l.song).title : l.title;
      const b = h('button.node', { type: 'button', class: 'node' + (d ? ' done' : ok ? ' open' : ' locked') + (k === first && ok ? ' now' : ''), style: `--x:${wave[k % 8]}`, 'aria-disabled': !ok && 'true', 'aria-label': `${name}${d ? `, terminé, ${d.stars} étoiles` : ok ? '' : ', verrouillé'}`, onclick: () => ok ? start(l) : toast('Terminez la leçon précédente pour ouvrir celle-ci.') }, h('span.disc', icon(ok ? l.icon : 'lock')), h('span.nm', name), d && h('span.st', [1, 2, 3].map(q => icon('star', q <= d.stars ? 'lit' : ''))));
      if (k === first) cur = b; return b;
    })))));
  if (first > 3) requestAnimationFrame(() => cur?.scrollIntoView({ block: 'center' }));
}

function saxView(root) {
  let voice = null, tm, count = 0;
  const name = h('strong.bignote'), info = h('p.small', { role: 'status' }), st = h('div'), alts = h('div.alts'), strip = h('div.strip', { role: 'group', 'aria-label': 'Choisir une note' });
  const p = saxPanel({ onChange: k => { const released = k.length <= count; update(k, true, released); } });
  const blow = btn('Souffler', 'go', () => {}), stop = () => { voice?.stop(); voice = null; blow.classList.remove('held'); };
  blow.addEventListener('pointerdown', e => { e.preventDefault(); try { blow.setPointerCapture(e.pointerId); } catch { /* pointeur synthétique */ } clearTimeout(tm); stop(); voice = startNote(resolve(p.keys).midi); blow.classList.add('held'); });
  for (const t of ['pointerup', 'pointercancel']) blow.addEventListener(t, stop); blow.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') playNote(resolve(p.keys).midi, 1); });
  function update(k, play, released) {
    count = k.length; const r = resolve(k), m = r.midi; name.textContent = Label(m); st.replaceChildren(staff(m));
    info.textContent = `Registre ${register(m)}. Son réel : ${label(m + TRANSPOSE)}, ${Math.round(soundingFreq(m))} Hz.` + (r.standard ? '' : ' Combinaison non standard : hauteur estimée.');
    strip.querySelectorAll('button').forEach(b => { const on = +b.dataset.m === m; b.setAttribute('aria-pressed', on); if (on && strip.isConnected) strip.scrollTo({ left: b.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + 26, behavior: 'smooth' }); });
    const l = FINGERINGS[m]; alts.replaceChildren(...(l.length > 1 ? [h('div.seg', l.map((f, i) => h('button', { type: 'button', class: sameKeys(f.keys, k) ? 'on' : '', onclick: () => choose(m, i) }, i ? `Variante ${i}` : 'Conseillé'))), h('p.small', l.find(f => sameKeys(f.keys, k))?.tip || '')] : []));
    if (!play) return; const held = blow.classList.contains('held'); clearTimeout(tm);
    // Relâcher vers le do dièse à vide (avec ou sans clé d'octave) : silence, sauf si l'on souffle.
    if (released && !held && (m === 73 || m === 85)) return stop();
    voice?.stop(); voice = startNote(m); if (!held) tm = setTimeout(stop, 900);
  }
  function choose(m, i = 0) { const k = FINGERINGS[m][i].keys; p.set(k, []); p.view(viewFor(k)); update(k, true); }
  for (let m = LOW; m <= HIGH; m++) strip.append(h('button', { type: 'button', 'data-m': m, class: spell(m).length > 2 ? 'alt' : '', onclick: () => choose(m) }, label(m)));
  const mode = h('div.seg', { role: 'group', 'aria-label': 'Comportement des touches' }, [['Verrouiller', false], ['Maintenir', true]].map(([n, v], i) => h('button', { type: 'button', class: i ? '' : 'on', onclick: e => { p.hold = v; mode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, n)));
  root.append(h('div.explore', p.el, h('aside.card', name, st, info, alts, blow, btn('Tout relâcher', 'soft', () => { p.set([], []); update([], false); }), h('div.field', h('span', 'Touches'), mode))), strip);
  p.mount(); update([], false);
  return () => { clearTimeout(tm); stop(); sax.detach(); };
}

function songsView(root) {
  const lv = ['', 'Trois notes', 'Une octave', "Avec la clé d'octave", 'Pour aller plus loin'];
  root.append(h('h1', 'Morceaux'), h('p.lead', 'Tous les morceaux sont ouverts. Écoutez, jouez pas à pas, puis en rythme.'), ...[1, 2, 3, 4].map(l => h('section', h('h2', lv[l]), h('div.list', SONGS.filter(x => x.level === l).map(x => { const d = store().songs[x.id]; return h('button.item', { type: 'button', onclick: () => openSong(x, () => go('songs')) }, h('strong', x.title), h('span', x.by), h('em', d?.best ? `Record : ${d.best} %` : d?.done ? 'Terminé' : [...new Set(x.notes.filter(n => n.n !== 'r').map(n => n.n))].length + ' notes différentes')); })))));
}

function meView(root) {
  const S = store().settings, week = [-6, -5, -4, -3, -2, -1, 0].map(o => { const v = store().days[day(o)] || 0, d = new Date(); d.setDate(d.getDate() + o); return h('div', { title: `${v} points` }, h('i', { style: `height:${Math.max(4, Math.min(100, v / S.goal * 100))}%`, class: v >= S.goal ? 'full' : '' }), h('span', 'DLMMJVS'[d.getDay()])); });
  const known = Object.keys(store().notes).sort((a, b) => strength(a) - strength(b)), seg = (opts, val, fn) => h('div.seg', opts.map(([n, v]) => h('button', { type: 'button', class: v === val ? 'on' : '', 'aria-pressed': v === val ? 'true' : 'false', onclick: () => { fn(v); save(); go('me'); } }, n)));
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => { try { importData(await e.target.files[0].text()); setLatin(store().settings.latin); go('me'); toast('Progression restaurée.'); } catch { toast('Ce fichier n’est pas une sauvegarde Premier Souffle.'); } } });
  const nb = ALL.filter(l => store().lessons[l.id]).length;
  root.append(h('h1', 'Profil'), h('div.cards',
    h('section.card', h('h2', 'Cette semaine'), h('div.week', week), h('p.small', `${nb} leçons sur ${ALL.length}, ${store().xp} points au total.`)),
    h('section.card', h('h2', 'Vos notes'), known.length ? h('div.known', known.map(n => h('div', h('span', Label(n)), h('div.prog', h('i', { style: `width:${strength(n) * 100}%` }))))) : h('p.small', 'Vos premières notes apparaîtront ici, de la moins sûre à la plus sûre.')),
    h('section.card', h('h2', 'Réglages'), h('div.field', h('span', 'Nom des notes'), seg([['Do ré mi', true], ['C D E', false]], S.latin, v => { S.latin = v; setLatin(v); })), h('div.field', h('span', 'Objectif du jour'), seg([['15', 15], ['30', 30], ['60', 60]], S.goal, v => { S.goal = v; })), h('div.field', h('span', 'Leçons'), seg([['Dans l’ordre', false], ['Toutes ouvertes', true]], S.unlock, v => { S.unlock = v; }))),
    h('section.card', h('h2', 'Sauvegarde'), h('p.small', 'Votre progression reste sur cet appareil. Exportez-la pour la conserver ou la déplacer.'), h('div.row', btn('Exporter', 'soft', async () => { const f = new File([exportData()], 'premier-souffle.json', { type: 'application/json' }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* annulé */ } } else { const a = h('a', { href: URL.createObjectURL(f), download: f.name }); a.click(); } }), btn('Importer', 'soft', () => file.click()), file, btn('Tout effacer', 'ghost', () => { if (confirm('Effacer toute votre progression ? Cette action est définitive.')) { reset(); setLatin(true); go('me'); } }))),
    h('section.card.wide', h('h2', "Installer sur l'iPad"), h('p', "Dans Safari, touchez Partager, puis « Sur l'écran d'accueil ». L'application s'ouvre alors en plein écran et fonctionne sans connexion."))));
}

addEventListener('pointerdown', () => audio(), { once: true });
go('path');
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' && !location.search.includes('nosw'))) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Hors ligne indisponible', e));
