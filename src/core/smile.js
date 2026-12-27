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
export const REST_SAMPLES = 10;
export const SMILING = 0.3; // a small, ordinary smile is enough

export class SmileMeter {
  constructor(holdMs = 700) { this.holdMs = holdMs; this.happy = []; this.wide = []; this.seen = 0; this.score = null; this.level = 0; this.fill = 0; this.last = null; this.done = false; }
  get ready() { return this.seen >= REST_SAMPLES; }
  push({ t, expr, points }) {
    const wide = mouthWidth(points);
    if (!expr && wide == null) return this;
    if (expr) this.score = expr.happy || 0;
    if (!this.ready) { this.seen++; if (expr) this.happy.push(this.score); if (wide != null) this.wide.push(wide); return this; }
    // Some people are already smiling when they sit down. A resting score is
    // never taken to be higher than this, so a clear smile always counts.
    const rest = Math.min(30, median(this.happy) ?? 15); const restWide = median(this.wide);
    // Two ways to see a smile. The model sometimes names a real smile something
    // else, but the corners of the mouth still move apart.
    const byScore = this.score == null ? 0 : (this.score - rest) / Math.max(14, (100 - rest) * 0.32);
    const byShape = wide != null && restWide ? (wide / restWide - 1.02) / 0.06 : 0;
    this.level += (clamp(Math.max(byScore, byShape)) - this.level) * 0.35;
    const dt = this.last == null ? 0 : Math.min(120, Math.max(0, t - this.last));
    this.last = t;
    if (!this.done) {
      // It drains slowly, so a flicker does not send anyone back to the start.
      this.fill = clamp(this.fill + (this.level > SMILING ? dt : -dt * 0.25) / this.holdMs);
      if (this.fill >= 1) this.done = true;
    }
    return this;
  }
}
