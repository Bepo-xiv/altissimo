import { sax } from './sax3d.js';
import { diagram, s } from './draw.js';
/** Petit constructeur de DOM : h('div.classe', {attributs}, ...enfants) */
export function h(tag, attrs, ...kids) {
  if (attrs instanceof Node || typeof attrs === 'string' || typeof attrs === 'number' || Array.isArray(attrs)) { kids.unshift(attrs); attrs = {}; }
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) { if (v === false || v == null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter(x => x != null && x !== false)); return e;
}
export const $ = q => document.querySelector(q);
export const shuffle = a => [...a].map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
let tt; export function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3800); }

const ICONS = {
  path: 'M6 20c0-5 12-3 12-8S6 9 6 4M6 20h.01M6 4h.01', sax: 'M4 4c4-1 7 0 7 4v8a3.5 3.5 0 0 0 7 0v-4m-2.5 0h5M8.5 9h.01M8.5 12.5h.01', song: 'M9 18V6l11-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  tools: 'M8 21h8l-2.5-17h-3zM12 15l6-9', me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6', note: 'M10 18V4c1 4 6 4 6 9M10 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', hand: 'M7 12V6a1.5 1.5 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11 6a1.500 1.500 0 0 1 3 0v8c0 4-2 7-5.500 7S5 18 3.500 14.500c-.6-1.600 1.500-2.500 2.500-1z',
  air: 'M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6', mouth: 'M3 12c3-5 6-5 9-3 3-2 6-2 9 3-3 5-6 6-9 6s-6-1-9-6zM3 12h18', staff: 'M3 5h18M3 9.700h18M3 14.300h18M3 19h18M13 14.300a2.500 2 0 1 1-5 0 2.500 2 0 0 1 5 0zM13 14V4', rhythm: 'M5 19V7M10 19V4M15 19v-8M20 19V7',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', play: 'M7 4l13 8-13 8z', stop: 'M6 6h12v12H6z', close: 'M5 5l14 14M19 5L5 19', mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3', ear: 'M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7', check: 'M4 12.500l5.500 5.500L20 6.500', flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2.500-6.500C10.500 8.500 12 6 12 3z', star: 'M12 3l2.800 5.900 6.400.8-4.700 4.500 1.200 6.400L12 17.500l-5.700 3.100 1.200-6.400L2.800 9.700l6.400-.8z'
};
export const icon = (n, cls = '') => s('svg', { viewBox: '0 0 24 24', class: 'ic ' + cls, 'aria-hidden': 'true' }, s('path', { d: ICONS[n] || ICONS.note }));
export const btn = (label, cls, fn, ic) => h('button.btn' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', onclick: fn }, ic && icon(ic), h('span', label));

const VIEW_NAMES = { entier: 'Entier', mains: 'Nacres', paume: 'Paume', laterales: 'Latérales', pouce: 'Pouce' };
/** Panneau saxophone 3D + schéma. opts : onChange(keys), view, buttons, threeD */
export function saxPanel(opts = {}) {
  const st = { pressed: new Set(), hints: [], hold: false };
  const live = !!opts.onChange, change = () => { draw(); opts.onChange?.([...st.pressed]); };
  const on = live ? {
    onDown(k) { if (st.hold) st.pressed.add(k); else st.pressed.has(k) ? st.pressed.delete(k) : st.pressed.add(k); change(); },
    onUp(k) { if (st.hold) { st.pressed.delete(k); change(); } }
  } : {};
  const dia = diagram(on), box = h('div.sax3d'), vb = h('div.views');
  if (opts.buttons !== false) for (const [k, n] of Object.entries(VIEW_NAMES)) vb.append(h('button', { type: 'button', 'data-v': k, onclick: () => api.view(k) }, n));
  function draw() { dia.set(st.pressed, st.hints); sax.set(st.pressed, st.hints); }
  const api = {
    el: h('div.saxpanel', h('div.saxbox', box, vb), h('div.diabox', dia.el, h('div.legend', h('span.L', 'main gauche'), h('span.R', 'main droite')))), dia,
    mount() { sax.attach(box, { ...on, view: opts.view }).then(() => { if (box.isConnected) draw(); }); api.view(opts.view || 'entier', false); draw(); },
    view(v, move = true) { vb.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); if (move) sax.setView(v); },
    set(keys, hints = []) { st.pressed = new Set(keys); st.hints = hints; draw(); },
    get keys() { return [...st.pressed]; }, set hold(v) { st.hold = v; st.pressed.clear(); change(); }
  };
  return api;
}
/** Jauge de justesse alimentée par le micro. */
export function tuner() {
  const needle = h('i'), el = h('div.tuner', { 'aria-hidden': 'true' }, h('b'), needle);
  return { el, set(c) { el.classList.toggle('off', c == null); if (c != null) { needle.style.left = Math.max(2, Math.min(98, 50 + c)) + '%'; el.classList.toggle('good', Math.abs(c) <= 15); } } };
}
