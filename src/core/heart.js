// Waits for a pulse rate worth keeping. Never fills a gap with an invented number.
import { median } from './smile.js';
export const NEED = { readings: 5, spanMs: 4000, spread: 8, confidence: 50 };

export class HeartReader {
  constructor() { this.all = []; }
  push({ t, bpm, confidence = 0 }) {
    if (!(bpm >= 40 && bpm <= 180) || confidence < NEED.confidence) return this;
    this.all.push({ t, bpm });
    while (this.all.length && t - this.all[0].t > 12000) this.all.shift();
    return this;
  }
  get now() { return this.all.length ? this.all.at(-1).bpm : null; }
  get progress() {
    if (!this.all.length) return 0;
    return Math.min(1, this.all.length / NEED.readings, (this.all.at(-1).t - this.all[0].t) / NEED.spanMs);
  }
  get result() {
    if (this.progress < 1) return null;
    const v = this.all.map((x) => x.bpm);
    if (Math.max(...v) - Math.min(...v) > NEED.spread) return null;
    return Math.round(median(v));
  }
}

// How bright a bulb is at a moment: a quick lub, a smaller dub, then rest.
export function beat(ms, bpm, offset = 0) {
  const u = (((ms / (60000 / bpm)) + offset) % 1 + 1) % 1;
  const bump = (c, w) => Math.exp(-(((u - c) / w) ** 2));
  return Math.min(1, bump(0.08, 0.055) + 0.55 * bump(0.3, 0.06));
}
