// The state of one shared tree. The person who starts it keeps the real copy;
// everyone else asks. Messages come from other computers, so all are checked.
import { cleanName, unpackFace, MAX_SEATS } from './family.js';

export const CODE = /^[A-HJ-NP-Z2-9]{5}$/;
export const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
export const tidyCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const ID = /^[a-z0-9]{6}$/;

export const newRoom = (seats) => ({ code: newCode(), seats: Math.max(2, Math.min(MAX_SEATS, Math.round(seats) || 2)), people: [] });
export const litCount = (r) => r.people.filter((p) => p.lit).length;
export const allLit = (r) => r.people.length === r.seats && litCount(r) === r.seats;

export function enter(room, { id, name }) {
  if (!ID.test(id)) return { room, ok: false };
  if (room.people.some((p) => p.id === id)) return { room, ok: true };
  if (room.people.length >= room.seats) return { room, ok: false, full: true };
  return { ok: true, room: { ...room, people: [...room.people, { id, name: cleanName(name) || 'Someone', lit: false, bpm: null, face: null, pretend: false }] } };
}
// A person can only light their own seat, and only once.
export function lightUp(room, id, { bpm, face, pretend }) {
  return { ...room, people: room.people.map((p) => (p.id !== id || p.lit ? p : { ...p, lit: true, pretend: pretend === true, bpm: goodBpm(bpm), face: typeof face === 'string' && face.length < 600 && safeFace(face) ? face : null })) };
}
export const setPulse = (room, id, bpm) => ({ ...room, people: room.people.map((p) => (p.id === id && p.lit ? { ...p, bpm: goodBpm(bpm) } : p)) });
// Someone who drops out before lighting gives the seat back.
export const leave = (room, id) => ({ ...room, people: room.people.filter((p) => p.id !== id || p.lit) });

const goodBpm = (b) => (Number.isFinite(b) && b >= 40 && b <= 180 ? Math.round(b) : null);
function safeFace(f) { try { return !!unpackFace(f); } catch { return false; } }

export function checkRoom(r) {
  if (!r || !CODE.test(r.code) || !Number.isInteger(r.seats) || r.seats < 2 || r.seats > MAX_SEATS || !Array.isArray(r.people) || r.people.length > r.seats) return null;
  let out = { code: r.code, seats: r.seats, people: [] };
  for (const p of r.people) {
    const e = enter(out, { id: String(p?.id), name: p?.name });
    if (!e.ok) return null;
    out = p.lit === true ? lightUp(e.room, p.id, p) : e.room;
  }
  return out;
}
