// Détection de hauteur (algorithme YIN), sans dépendance au navigateur pour rester testable.
export function detectPitch(buf, rate, fmin = 125, fmax = 1000) {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / buf.length);
  if (rms < 0.008) return { freq: 0, rms, clarity: 0 };
  const tMax = Math.min(Math.ceil(rate / fmin), buf.length >> 1), tMin = Math.floor(rate / fmax), W = Math.min(1600, buf.length - tMax);
  const d = new Float32Array(tMax + 1);
  let run = 0; d[0] = 1;
  for (let t = 1; t <= tMax; t++) {
    let s = 0;
    for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + t]; s += x * x; }
    run += s; d[t] = run ? s * t / run : 1;
  }
  let best = -1;
  for (let t = tMin; t < tMax; t++) if (d[t] < 0.15) { while (t + 1 < tMax && d[t + 1] < d[t]) t++; best = t; break; }
  if (best < 0) return { freq: 0, rms, clarity: 0 };
  const a = d[best - 1], b = d[best], c = d[best + 1], q = a + c - 2 * b;
  return { freq: rate / (best + (q ? (a - c) / (2 * q) : 0)), rms, clarity: 1 - b };
}
