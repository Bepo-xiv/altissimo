import { soundingFreq, freqToWritten } from './music.js';
import { detectPitch } from './pitch.js';

let ctx, out, reverb, noiseBuf;
const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch { /* non pris en charge */ } };

/** À appeler depuis un geste de l'utilisateur (exigence de Safari). */
export function audio() {
  if (!ctx) {
    session('playback');
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = 0.8; out.connect(comp);
    const n = ctx.sampleRate * 1.3 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    reverb = ctx.createConvolver(); reverb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.16; reverb.connect(wet); wet.connect(out);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}
export const now = () => ctx ? ctx.currentTime : 0;
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') ctx.resume(); });

// Timbre additif : pente spectrale + formants typiques de l'alto
const waves = new Map();
function wave(f, bright) {
  const key = Math.round(f) + (bright ? 'b' : 's');
  if (!waves.has(key)) {
    const N = Math.max(4, Math.min(28, Math.floor(9000 / f))), re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    const peak = (x, c, w, g) => g * Math.exp(-(((x - c) / w) ** 2));
    for (let n = 1; n <= N; n++) {
      const x = n * f, form = 0.35 + peak(x, 560, 330, 1) + peak(x, 1150, 420, 0.75) + peak(x, 2500, 700, bright ? 0.6 : 0.18);
      const a = form / n ** (bright ? 0.75 : 1.5), ph = n * n * 0.7;
      re[n] = a * Math.cos(ph); im[n] = a * Math.sin(ph);
    }
    waves.set(key, ctx.createPeriodicWave(re, im));
  }
  return waves.get(key);
}

/** Démarre une note écrite ; renvoie { stop(quand) }. */
export function startNote(m, when = 0, vel = 1) {
  audio();
  const t = Math.max(when, ctx.currentTime + 0.005), f = soundingFreq(m), g = ctx.createGain(), srcs = [];
  const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 5.1;
  depth.gain.setValueAtTime(0, t + 0.45); depth.gain.linearRampToValueAtTime(9, t + 1); lfo.connect(depth);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
  lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(5200, t + 0.07); lp.frequency.linearRampToValueAtTime(3800, t + 0.35);
  for (const [bright, lvl] of [[false, 0.6], [true, 0.3]]) {
    const o = ctx.createOscillator(), og = ctx.createGain(); o.setPeriodicWave(wave(f, bright)); o.frequency.value = f; og.gain.value = lvl;
    o.detune.setValueAtTime(-32, t); o.detune.linearRampToValueAtTime(bright ? 1.5 : 0, t + 0.06); depth.connect(o.detune);
    o.connect(og); og.connect(lp); srcs.push(o);
  }
  const ns = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(); ns.buffer = noiseBuf; ns.loop = true;
  nf.type = 'bandpass'; nf.frequency.value = 2600; nf.Q.value = 0.7;
  ng.gain.setValueAtTime(0.05, t); ng.gain.exponentialRampToValueAtTime(0.012, t + 0.12); ns.connect(nf); nf.connect(ng); ng.connect(g);
  lp.connect(g); srcs.push(ns, lfo);
  const v = 0.42 * vel;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.045); g.gain.linearRampToValueAtTime(v * 0.82, t + 0.22);
  g.connect(out); g.connect(reverb); srcs.forEach(s => s.start(t));
  let ended = false;
  return {
    stop(at = 0) {
      if (ended) return; ended = true;
      const e = Math.max(at, ctx.currentTime, t + 0.05);
      g.gain.setTargetAtTime(0, e, 0.028); srcs.forEach(s => s.stop(e + 0.3));
    },
    kill() { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, ctx.currentTime, 0.015); srcs.forEach(s => { try { s.stop(ctx.currentTime + 0.12); } catch { /* déjà arrêtée */ } }); }
  };
}
export function playNote(m, dur = 0.9, when = 0) { const n = startNote(m, when); n.stop(Math.max(when, ctx.currentTime) + dur); return n; }

export function click(when = 0, strong = false) {
  audio(); const t = Math.max(when, ctx.currentTime), o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = strong ? 1760 : 1175; g.gain.setValueAtTime(strong ? 0.5 : 0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.08); return o;
}
export function chime(ok) {
  audio(); (ok ? [660, 990] : [220, 185]).forEach((f, i) => {
    const t = ctx.currentTime + i * 0.1, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.32);
  });
}

// ------------------------------------------------------------------ micro
export const mic = {
  on: false, granted: false, error: '', subs: new Set(), stream: null,
  async start() {
    if (this.on) return true;
    audio();
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'Unsupported' });
      session('play-and-record');
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) {
      session('playback');
      this.error = e.name === 'NotAllowedError' ? "L'accès au micro est refusé. Autorisez-le dans Réglages › Apps › Safari › Micro, puis réessayez."
        : e.name === 'NotFoundError' ? 'Aucun micro détecté sur cet appareil.' : e.name === 'Unsupported' ? 'Le micro exige une adresse https.' : 'Le micro ne répond pas. Fermez les autres apps qui l’utilisent, puis réessayez.';
      return false;
    }
    if (ctx.state !== 'running') await ctx.resume();
    this.src = ctx.createMediaStreamSource(this.stream); this.an = ctx.createAnalyser(); this.an.fftSize = 4096; this.src.connect(this.an);
    this.buf = new Float32Array(4096); this.on = this.granted = true; this.error = ''; let last = 0;
    const loop = ts => {
      if (!this.on) return;
      this.raf = requestAnimationFrame(loop);
      if (ts - last < 33) return; const dt = Math.min(0.1, (ts - last) / 1000); last = ts;
      this.an.getFloatTimeDomainData(this.buf); this.emit(detectPitch(this.buf, ctx.sampleRate), dt);
    };
    this.raf = requestAnimationFrame(loop);
    return true;
  },
  emit(p, dt) {
    const w = p.freq ? freqToWritten(p.freq) : null;
    const r = { ...p, dt, midi: w === null ? null : Math.round(w), cents: w === null ? 0 : (w - Math.round(w)) * 100, exact: w };
    this.subs.forEach(f => f(r));
  },
  stop() { if (!this.on) return; this.on = false; cancelAnimationFrame(this.raf); this.src.disconnect(); this.stream.getTracks().forEach(t => t.stop()); this.stream = null; session('playback'); },
  /** Abonnement ; le micro se coupe quand plus personne n'écoute. */
  listen(f) { this.subs.add(f); return () => { this.subs.delete(f); setTimeout(() => { if (!this.subs.size) this.stop(); }, 1500); }; }
};
