// Textures painted at start-up on small canvases.
import * as THREE from 'three';
const { random, PI, sin } = Math;
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export function paint(w, h, draw, { repeat = [1, 1], colour = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const wood = (a = '#6b3a20', b = '#8f5730', repeat = [1, 1]) => once(`wood${a}${repeat}`, () => paint(512, 512, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < 170; i++) { g.strokeStyle = random() > 0.45 ? b : '#3f1f10'; g.globalAlpha = 0.07 + random() * 0.24; g.lineWidth = random() * 5 + 0.6; const y = random() * h; const k = random() * 16; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + sin(x / 85 + i) * k); g.stroke(); } }, { repeat }));
export const wrapping = (a, b, kind) => once(`wrap${a}${b}${kind}`, () => paint(512, 512, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.strokeStyle = b;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = (x + (y % 2 ? 0.75 : 0.25)) * 128; const cy = (y + 0.5) * 128;
    if (kind === 'star') { g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 13 : 32; g.lineTo(cx + Math.cos(k * PI / 5 - PI / 2) * r, cy + sin(k * PI / 5 - PI / 2) * r); } g.fill(); }
    else if (kind === 'dot') { g.beginPath(); g.arc(cx, cy, 25, 0, 7); g.fill(); }
    else if (kind === 'flake') { g.lineWidth = 6; for (let k = 0; k < 6; k++) { g.save(); g.translate(cx, cy); g.rotate(k * PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 38); g.moveTo(0, 24); g.lineTo(11, 34); g.moveTo(0, 24); g.lineTo(-11, 34); g.stroke(); g.restore(); } }
    else { g.fillRect(x * 128, 0, 42, h); } }
}));
export const damask = () => once('damask', () => paint(256, 256, (g, w, h) => {
  g.fillStyle = '#1f5a53'; g.fillRect(0, 0, w, h); g.fillStyle = '#2e726a';
  for (const [x, y] of [[64, 64], [192, 192], [64, 320], [192, -64]]) { g.save(); g.translate(x, y); for (let k = 0; k < 4; k++) { g.rotate(PI / 2); g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(32, 18, 20, 56, 0, 68); g.bezierCurveTo(-20, 56, -32, 18, 0, 6); g.fill(); } g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); g.restore(); } }, { repeat: [11, 6] }));
