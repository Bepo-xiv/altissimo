// Clé d'origine conservée malgré le changement de nom : la modifier effacerait la progression.
const KEY = 'premier-souffle-v1';
const fresh = () => ({ xp: 0, days: {}, lessons: {}, songs: {}, notes: {}, settings: { latin: true, unlock: false } });
const num = (v, d = 0) => Number.isFinite(v) ? v : d;
function clean(o) {
  const f = fresh(); if (!o || typeof o !== 'object') return f;
  f.xp = num(o.xp); for (const [k, v] of Object.entries(o.days || {})) if (/^\d{4}-\d\d-\d\d$/.test(k)) f.days[k] = num(v);
  for (const [k, v] of Object.entries(o.lessons || {})) f.lessons[k] = { stars: Math.min(3, num(v?.stars, 1)) };
  for (const [k, v] of Object.entries(o.songs || {})) f.songs[k] = { best: num(v?.best), done: !!v?.done };
  for (const [k, v] of Object.entries(o.notes || {})) f.notes[k] = { ok: num(v?.ok), ko: num(v?.ko) };
  const s = o.settings || {}; f.settings = { latin: s.latin !== false, unlock: !!s.unlock }; return f;
}
let data; try { data = clean(JSON.parse(localStorage.getItem(KEY))); } catch { data = fresh(); }
export const store = () => data;
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* stockage plein ou privé */ } };
export const day = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const today = () => data.days[day()] || 0;
export function streak() { let n = 0, i = today() ? 0 : -1; while (data.days[day(i)]) { n++; i--; } return n; }
export function addXp(n) { data.xp += n; data.days[day()] = today() + n; save(); }
export function mark(note, ok) { const s = data.notes[note] ??= { ok: 0, ko: 0 }; s[ok ? 'ok' : 'ko']++; save(); }
export const strength = n => { const s = data.notes[n]; return s ? (s.ok + 1) / (s.ok + 2.5 * s.ko + 3) : 0.2; };
export const exportData = () => JSON.stringify(data);
export function importData(txt) { const o = JSON.parse(txt); if (!o || !o.lessons || !o.settings) throw new Error('format'); data = clean(o); save(); }
export function reset() { data = fresh(); save(); }
