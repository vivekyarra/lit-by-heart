// Names, colours and the line drawing that hangs on the tree.
import { PORTRAIT_POINTS } from './portrait.js';

export const MAX_SEATS = 10;
export const HUES = [38, 350, 172, 18, 262, 205, 95, 320, 50, 188];
export const newId = () => Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
export const cleanName = (s, max = 16) => String(s ?? '').replace(/[\p{Cc}<>]/gu, '').trim().slice(0, max);

/* A face is about 100 outline points, one byte per number. No picture. */
export function packFace(points) {
  if (!points) return null;
  const p = PORTRAIT_POINTS.map((i) => points[i]);
  if (p.some((q) => !q)) return null;
  const xs = p.map((q) => q.x); const ys = p.map((q) => q.y);
  const x0 = Math.min(...xs); const y0 = Math.min(...ys);
  const size = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0);
  if (!(size > 0)) return null;
  const out = new Uint8Array(p.length * 2);
  p.forEach((q, i) => { out[i * 2] = Math.round(((q.x - x0) / size) * 255); out[i * 2 + 1] = Math.round(((q.y - y0) / size) * 255); });
  return toBase64(out);
}
export function unpackFace(s) {
  const b = fromBase64(s);
  if (b.length !== PORTRAIT_POINTS.length * 2) return null;
  return Object.fromEntries(PORTRAIT_POINTS.map((id, i) => [id, { x: b[i * 2], y: b[i * 2 + 1] }]));
}

function toBase64(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function fromBase64(s) { const t = atob(String(s).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(t, (c) => c.charCodeAt(0)); }
