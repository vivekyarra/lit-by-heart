// Chimes and heartbeats are synthesised. The voice was recorded beforehand with
// the open Kokoro model, so nothing is sent anywhere while you use the app.
import smile from './voice/smile.mp3';
import lit from './voice/lit.mp3';
import merry from './voice/merry.mp3';
import count from './voice/count.mp3';

const LINES = { smile, lit, count, merry };
let ctx = null; let bus = null; let on = true; let talking = null; const clips = {};
function audio() {
  if (!ctx) { ctx = new AudioContext(); bus = ctx.createGain(); bus.connect(ctx.destination); bus.gain.value = on ? 1 : 0; }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function setSound(v) { on = v; if (bus) bus.gain.value = v ? 1 : 0; }
export async function loadVoice() {
  const c = audio();
  await Promise.all(Object.entries(LINES).map(async ([k, url]) => { clips[k] ??= await c.decodeAudioData(Uint8Array.from(atob(url.split(',')[1]), (x) => x.charCodeAt(0)).buffer); }));
}
// Resolves when the line has been said.
export function say(line) {
  const c = audio(); const clip = clips[line];
  if (!clip) return Promise.resolve();
  try { talking?.stop(); } catch { /* finished already */ }
  const s = c.createBufferSource(); s.buffer = clip; s.connect(bus); s.start(); talking = s;
  return new Promise((r) => { setTimeout(r, clip.duration * 1000 + 120); });
}
function note(f, at, len, gain = 0.1, type = 'sine') {
  const c = audio(); const t = c.currentTime + at; const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.05);
}
const bell = (f, at, gain = 0.09) => { note(f, at, 1.9, gain); note(f * 2.76, at, 0.7, gain * 0.3); note(f * 5.4, at, 0.3, gain * 0.12); };
export const fx = {
  tick: (k) => bell(420 + k * 520, 0, 0.035),
  light: () => [523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.09)),
  thump: (v = 1) => { note(58, 0, 0.17, 0.42 * v); note(48, 0.19, 0.16, 0.28 * v); },
  blaze: () => { [262, 330, 392, 523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, i * 0.11, 0.1)); [131, 196, 262, 330].forEach((f) => note(f, 0.5, 5, 0.06, 'triangle')); [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, 1.4 + i * 0.2, 0.06)); },
};
