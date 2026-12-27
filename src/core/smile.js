// How much you are smiling, compared with your own resting face.
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const median = (v) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const clamp = (v) => Math.max(0, Math.min(1, v));

// Mouth width against eye distance: steady when you move nearer or further away.
export function mouthWidth(p) {
  if (!p || !p[61] || !p[291] || !p[33] || !p[263]) return null;
  const eyes = dist(p[33], p[263]);
  return eyes ? dist(p[61], p[291]) / eyes : null;
}
export const REST_SAMPLES = 24;

export class SmileMeter {
  constructor(holdMs = 1800) { this.holdMs = holdMs; this.happy = []; this.wide = []; this.level = 0; this.fill = 0; this.last = null; this.done = false; }
  get ready() { return this.happy.length >= REST_SAMPLES; }
  push({ t, expr, points }) {
    if (!expr) return this;
    const wide = mouthWidth(points);
    if (!this.ready) { this.happy.push(expr.happy || 0); if (wide != null) this.wide.push(wide); return this; }
    const rest = median(this.happy); const restWide = median(this.wide);
    // Two ways to see a smile. The model sometimes names a real smile something
    // else, but the corners of the mouth still move apart.
    const byScore = ((expr.happy || 0) - rest) / Math.max(20, (100 - rest) * 0.6);
    const byShape = wide != null && restWide ? (wide / restWide - 1.03) / 0.14 : 0;
    this.level += (clamp(Math.max(byScore, byShape)) - this.level) * 0.35;
    const dt = this.last == null ? 0 : Math.min(120, Math.max(0, t - this.last));
    this.last = t;
    if (!this.done) {
      // It drains slowly, so a flicker does not send anyone back to the start.
      this.fill = clamp(this.fill + (this.level > 0.45 ? dt : -dt * 0.4) / this.holdMs);
      if (this.fill >= 1) this.done = true;
    }
    return this;
  }
}
