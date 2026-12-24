import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { OrbitControls } from '../vendor/controls/OrbitControls.js';
import { RoomEnvironment } from '../vendor/environments/RoomEnvironment.js';
import { KEYS } from './music.js';

const COL = { L: 0x2563d9, R: 0xe8710a };
const D = Math.PI / 180;
// az : angle autour du corps (0 = pavillon, 180 = musicien) ; h : hauteur visible ; w : largeur visible
export const VIEWS = {
  entier: { az: -80, el: 6, t: [-0.3, 3.05, 0], h: 6.9, w: 4.4 },
  mains: { az: -84, el: 4, t: [0.05, 3.3, 0], h: 4.1, w: 1.7 },
  paume: { az: 128, el: 10, t: [0, 4.5, 0], h: 2.1, w: 1.5 },
  laterales: { az: -138, el: 6, t: [0, 3.5, 0], h: 3.9, w: 1.7 },
  pouce: { az: 178, el: 8, t: [0, 4.0, 0], h: 3.0, w: 1.6 },
  bec: { az: -70, el: 4, t: [-1.75, 6.05, 0], h: 1.6, w: 2.0 },
  pavillon: { az: -86, el: 5, t: [0.9, 1.9, 0], h: 4.2, w: 2.4 }
};
export function viewFor(keys) {
  if (keys.some(k => k.startsWith('palm'))) return 'paume';
  if (keys.some(k => k.startsWith('side') || k === 'highFs')) return 'laterales';
  return 'mains';
}

class Sax3D {
  constructor() { this.touches = {}; this.pads = {}; this.pressed = new Set(); this.hints = new Set(); this.pointers = new Map(); this.failed = false; }

  load() {
    return this.ready ??= (async () => {
      const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
      const cv = this.canvas = r.domElement; cv.className = 'sax-canvas'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Saxophone alto en 3D. Le schéma des doigtés offre les mêmes touches.');
      const sc = this.scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r);
      sc.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; sc.environmentIntensity = 0.85;
      const key = new THREE.DirectionalLight(0xfff1dd, 1.6); key.position.set(-4, 8, 8); sc.add(key);
      this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
      this.bind(cv);
      const c = this.controls = new OrbitControls(this.camera, cv);
      c.enableDamping = true; c.dampingFactor = 0.12; c.enablePan = false; c.minDistance = 3; c.maxDistance = 26; c.addEventListener('change', () => { this.dirty = true; }); c.addEventListener('start', () => { this.tween = null; });
      const gltf = await new GLTFLoader().loadAsync(new URL('../assets/saxophone.glb', import.meta.url).href);
      sc.add(gltf.scene); this.ring = this.ringTexture();
      for (const o of [...gltf.scene.children]) {
        const u = o.userData; if (!u.kind) continue;
        o.home = o.position.clone(); o.move = new THREE.Vector3(...u.move); o.amt = 0;
        if (u.kind === 'pad') { (this.pads[u.key] ??= []).push(o); continue; }
        o.normal = new THREE.Vector3(...u.normal); o.meshes = [];
        o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.base = { c: m.material.color.clone(), m: m.material.metalness }; o.meshes.push(m); } });
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ring, color: COL[u.hand], depthTest: false, transparent: true }));
        s.renderOrder = 5; s.visible = false; o.add(s); o.sprite = s; this.touches[u.key] = o;
      }
      this.apply(); return this;
    })().catch(e => { console.error('3D indisponible', e); this.failed = true; return this; });
  }
  ringTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 13; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  /** Installe la vue dans un conteneur. opts : view, onDown(id), onUp(id) */
  async attach(box, opts = {}) {
    this.box = box; this.opts = opts; this.pointers.clear(); await this.load();
    if (this.box !== box) return;
    if (this.failed) { box.innerHTML = '<p class="nogl">La 3D n’est pas disponible sur cet appareil. Le schéma des doigtés offre les mêmes touches.</p>'; return; }
    box.append(this.canvas); this.ro?.disconnect(); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(box);
    this.resize(); this.setView(opts.view || 'entier', false);
    if (!this.raf) { const loop = t => { this.raf = requestAnimationFrame(loop); this.frame(t); }; this.raf = requestAnimationFrame(loop); }
  }
  detach() { this.box = null; this.opts = {}; this.ro?.disconnect(); this.canvas?.remove(); cancelAnimationFrame(this.raf); this.raf = 0; this.pressed = new Set(); this.hints = new Set(); if (this.scene) this.apply(); }
  resize() {
    const w = this.box?.clientWidth, h = this.box?.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dirty = true;
    if (this.view && !this.tween) this.setView(this.view, false);
  }
  setView(name, animate = true) {
    this.view = name; if (!this.camera || this.failed) return;
    const v = VIEWS[name], tan = Math.tan(this.camera.fov * D / 2), dist = Math.max(v.h / 2 / tan, v.w / 2 / tan / this.camera.aspect);
    const to = { az: v.az, el: v.el, d: dist, t: new THREE.Vector3(...v.t) };
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.place(to); this.tween = null; return; }
    const p = this.camera.position.clone().sub(this.controls.target), d = p.length();
    let az = Math.atan2(-p.z, p.x) / D; while (az - to.az > 180) az -= 360; while (az - to.az < -180) az += 360;
    this.tween = { from: { az, el: Math.asin(p.y / d) / D, d, t: this.controls.target.clone() }, to, t0: performance.now() };
  }
  place({ az, el, d, t }) {
    const c = Math.cos(el * D); this.controls.target.copy(t);
    this.camera.position.set(t.x + d * c * Math.cos(az * D), t.y + d * Math.sin(el * D), t.z - d * c * Math.sin(az * D)); this.camera.lookAt(t); this.controls.update(); this.dirty = true;
  }
  set(pressed, hints = []) { this.pressed = new Set(pressed); this.hints = new Set(hints); if (this.scene && !this.failed) this.apply(); }
  apply() {
    for (const [k, o] of Object.entries(this.touches)) {
      const on = this.pressed.has(k), hint = this.hints.has(k), col = COL[KEYS[k].hand];
      for (const m of o.meshes) {
        m.material.color.copy(m.base.c); m.material.metalness = m.base.m; m.material.emissive.setHex(0);
        if (on) { m.material.color.setHex(col); m.material.metalness = 0.1; m.material.emissive.setHex(col); m.material.emissiveIntensity = 0.45; }
      }
      o.sprite.visible = hint || on; o.goal = on ? 1 : 0;
    }
    const P = this.pressed, has = k => P.has(k), rh = has('rh1') || has('rh2') || has('rh3');
    const pad = { fs: rh || has('altFs'), octBody: has('oct') && has('lh3'), octNeck: has('oct') && !has('lh3'), palmF: has('palmF') || has('frontF'), b: has('b') || has('bb'), gs: has('gs') && !rh, bis: has('bis') || has('lh2') || (rh && has('lh1')), lh2: has('lh2') || (has('lh3') && has('lh1')) };
    for (const [k, l] of Object.entries(this.pads)) for (const o of l) o.goal = (pad[k] ?? has(k)) ? 1 : 0;
    this.dirty = true;
  }
  frame(ts) {
    if (!this.box) return;
    if (this.tween) {
      const { from: a, to: b, t0 } = this.tween, x = Math.min(1, (performance.now() - t0) / 650), e = 1 - (1 - x) ** 3, l = (p, q) => p + (q - p) * e;
      this.place({ az: l(a.az, b.az), el: l(a.el, b.el), d: l(a.d, b.d), t: a.t.clone().lerp(b.t, e) }); if (x === 1) this.tween = null;
    } else this.controls.update();
    for (const o of [...Object.values(this.touches), ...Object.values(this.pads).flat()]) {
      const g = o.goal || 0; if (Math.abs(o.amt - g) > 0.002) { o.amt += (g - o.amt) * 0.35; this.dirty = true; } else o.amt = g;
      o.position.copy(o.home).addScaledVector(o.move, o.amt);
    }
    if (this.hints.size) this.dirty = true;
    if (!this.dirty) return; this.dirty = false;
    const pulse = 1 + 0.13 * Math.sin(ts / 190), v = new THREE.Vector3();
    for (const [k, o] of Object.entries(this.touches)) if (o.sprite.visible) {
      const facing = o.normal.dot(v.copy(this.camera.position).sub(o.home).normalize()) > -0.05, wait = this.hints.has(k) && !this.pressed.has(k);
      o.sprite.scale.setScalar((KEYS[k].short.length > 1 && k !== 'bis' ? 0.3 : 0.24) * (wait ? pulse : 0.9)); o.sprite.material.opacity = facing ? 1 : 0.4;
    }
    this.renderer.render(this.scene, this.camera);
  }
  /** Touche la plus proche du doigt (tolérance adaptée au tactile). */
  pick(x, y) {
    const r = this.canvas.getBoundingClientRect(), v = new THREE.Vector3(); let best = null, bd = 34;
    for (const [k, o] of Object.entries(this.touches)) {
      if (o.normal.dot(v.copy(this.camera.position).sub(o.position).normalize()) < 0.05) continue;
      v.copy(o.position).project(this.camera); const d = Math.hypot(r.left + (v.x + 1) / 2 * r.width - x, r.top + (1 - v.y) / 2 * r.height - y);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  bind(cv) {
    cv.addEventListener('pointerdown', e => {
      const k = this.opts.onDown && this.pick(e.clientX, e.clientY); if (!k) return;
      e.stopImmediatePropagation(); this.pointers.set(e.pointerId, k); try { cv.setPointerCapture(e.pointerId); } catch { /* pointeur synthétique */ } this.opts.onDown(k);
    }, true);
    for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { const k = this.pointers.get(e.pointerId); if (!k) return; e.stopImmediatePropagation(); this.pointers.delete(e.pointerId); this.opts.onUp?.(k); }, true);
  }
}
export const sax = new Sax3D();
