// Dessins SVG : schéma des doigtés et portée.
import { KEYS, parse, spell, label } from './music.js';
const NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...kids) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; }

// [x, y, largeur, hauteur]
const POS = {
  palmF: [38, 34, 34, 22], palmEb: [38, 62, 34, 22], palmD: [38, 90, 34, 22], oct: [38, 138, 38, 30],
  frontF: [110, 24, 28, 18], lh1: [110, 58, 38, 38], bis: [146, 78, 28, 20], lh2: [110, 102, 38, 38], lh3: [110, 146, 38, 38],
  gs: [178, 138, 56, 20], cs: [163, 162, 27, 24], b: [193, 162, 27, 24], bb: [178, 186, 56, 20],
  sideE: [38, 208, 34, 24], sideC: [38, 238, 34, 24], sideBb: [38, 268, 34, 24], highFs: [38, 300, 34, 20],
  rh1: [110, 234, 38, 38], rh2: [110, 278, 38, 38], rh3: [110, 322, 38, 38], altFs: [152, 300, 32, 18], eb: [178, 338, 56, 22], c: [178, 364, 56, 22]
};
/** Schéma tactile. Renvoie { el, set(pressed, hints) }. */
export function diagram(on = {}) {
  const el = s('svg', { viewBox: '10 6 206 376', class: 'diagram' + (on.onDown ? ' live' : ''), role: 'group', 'aria-label': 'Schéma des touches du saxophone' }), g = {};
  el.append(s('line', { x1: 74, y1: 198, x2: 204, y2: 198, class: 'dsep' }), s('line', { x1: 110, y1: 12, x2: 110, y2: 350, class: 'dtube' }));
  for (const [k, [x, y, w, h]] of Object.entries(POS)) {
    const t = s('text', { x, y: y + (w === 38 && h === 38 ? 6 : 4), class: w === 38 && h === 38 ? 'dn big' : 'dn' }); t.textContent = k === 'oct' ? '8ve' : KEYS[k].short;
    g[k] = s('g', { class: 'dk ' + KEYS[k].hand, 'data-k': k }, s('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: h === 38 ? 19 : 9 }), t);
    if (on.onDown) { g[k].setAttribute('role', 'button'); g[k].setAttribute('tabindex', 0); g[k].setAttribute('aria-label', KEYS[k].name + ', ' + KEYS[k].finger); g[k].addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) { on.onDown(k); on.onUp?.(k); } } }); }
    el.append(g[k]);
  }
  if (on.onDown) {
    const ptr = new Map();
    el.addEventListener('pointerdown', e => {
      const m = el.getScreenCTM().inverse(), x = e.clientX * m.a + m.e, y = e.clientY * m.d + m.f; let b = null, bd = 12;
      for (const [k, [cx, cy, w, h]] of Object.entries(POS)) { const d = Math.hypot(Math.max(0, Math.abs(x - cx) - w / 2), Math.max(0, Math.abs(y - cy) - h / 2)); if (d < bd) { bd = d; b = k; } }
      if (b) { e.preventDefault(); ptr.set(e.pointerId, b); try { el.setPointerCapture(e.pointerId); } catch { /* pointeur synthétique */ } on.onDown(b); }
    });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, e => { const k = ptr.get(e.pointerId); if (k) { ptr.delete(e.pointerId); on.onUp?.(k); } });
  }
  return { el, set(p, h = []) { p = new Set(p); h = new Set(h); for (const k in g) { g[k].classList.toggle('on', p.has(k)); g[k].classList.toggle('hint', h.has(k)); if (on.onDown) g[k].setAttribute('aria-pressed', p.has(k)); } } };
}

const STEP = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const SP = 10;                                  // interligne
const yOf = n => { const p = parse(n); return 40 - (p.o * 7 + STEP[p.l] - (4 * 7 + 2)) * SP / 2; }; // ligne du bas (mi) = 40
export function clef(x) {
  return s('g', { transform: `translate(${x} 30)`, class: 'clef' },
    s('path', { d: 'M1.5 4.5C-3.5 3.5-4-4 1.5-5.5C8-7 12 0 9.5 5.5C6.5 12-5 12-9 4.5C-13.5-5-6-12.5 0-19C5.5-25 8-31 6-37C4-42-.5-38-1.6-31.5C-3-22 1-6 4 15C5.4 23.5-3.5 26-6 20', fill: 'none', 'stroke-width': 2.6, 'stroke-linecap': 'round' }), s('circle', { cx: -4.4, cy: 19.4, r: 2.9 }));
}
/** Tête de note avec hampe, altération et lignes supplémentaires. beats : 0.5, 1, 1.5, 2, 3, 4 */
export function glyph(n, x, beats = 1) {
  const g = s('g', { class: 'note' });
  if (n === 'r') { g.append(beats >= 2 ? s('rect', { x: x - 6, y: 15, width: 12, height: 5 }) : s('path', { d: `M${x - 3} 8l6 8-5 6 5 8c-6-3-8 1-4 6`, fill: 'none', 'stroke-width': 2.2 })); return g; }
  const y = yOf(n), p = parse(n), up = y > 20;
  for (let l = 50; l <= y; l += SP) g.append(s('line', { x1: x - 11, x2: x + 11, y1: l, y2: l }));
  for (let l = -10; l >= y; l -= SP) g.append(s('line', { x1: x - 11, x2: x + 11, y1: l, y2: l }));
  g.append(s('ellipse', { cx: x, cy: y, rx: 6.3, ry: 4.5, transform: `rotate(-20 ${x} ${y})`, class: beats >= 2 ? 'open' : 'full' }));
  if (beats < 4) { const sx = up ? x + 5.8 : x - 5.8, y2 = up ? y - 32 : y + 32; g.append(s('line', { x1: sx, x2: sx, y1: y, y2, 'stroke-width': 1.6 })); if (beats < 1) g.append(s('path', { d: up ? `M${sx} ${y2}q2 8 8 11q3 5-1 11` : `M${sx} ${y2}q2-8 8-11q3-5-1-11`, fill: 'none', 'stroke-width': 1.8 })); }
  if (beats === 1.5 || beats === 3) g.append(s('circle', { cx: x + 11, cy: y - (y % 10 === 0 ? 4 : 0), r: 2, class: 'full' }));
  if (p.acc) { const t = s('text', { x: x - 17, y: y + 6, class: 'acc' }); t.textContent = p.acc === '#' ? '♯' : '♭'; g.append(t); }
  return g;
}
export const lines = (x1, x2) => { const g = s('g', { class: 'lines' }); for (let i = 0; i < 5; i++) g.append(s('line', { x1, x2, y1: i * SP, y2: i * SP })); return g; };
/** Petite portée autonome pour une ou plusieurs notes. */
export function staff(notes, { names = false, state = [] } = {}) {
  notes = [].concat(notes).map(n => typeof n === 'number' ? spell(n) : n); const w = 74 + notes.length * 44;
  const el = s('svg', { viewBox: `0 -44 ${w} ${names ? 136 : 122}`, class: 'staff', role: 'img', 'aria-label': names ? 'Portée : ' + notes.map(label).join(', ') : 'Portée' }, lines(4, w - 4), clef(24));
  notes.forEach((n, i) => { const g = glyph(n, 76 + i * 44); if (state[i]) g.classList.add(state[i]); el.append(g); if (names) { const t = s('text', { x: 76 + i * 44, y: 88, class: 'nname' }); t.textContent = label(n); el.append(t); } });
  return el;
}
