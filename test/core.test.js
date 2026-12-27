import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, packFace, unpackFace } from '../src/core/family.js';
import { SmileMeter, mouthWidth, REST_SAMPLES } from '../src/core/smile.js';
import { HeartReader, beat } from '../src/core/heart.js';
import { PORTRAIT_POINTS } from '../src/core/portrait.js';

const face = (wide = 40) => { const p = Object.fromEntries(PORTRAIT_POINTS.map((i) => [i, { x: 300 + (i * 37) % 200, y: 200 + (i * 53) % 260 }])); Object.assign(p, { 33: { x: 350, y: 300 }, 263: { x: 450, y: 300 }, 61: { x: 400 - wide / 2, y: 400 }, 291: { x: 400 + wide / 2, y: 400 } }); return p; };

test('names keep accents but not markup', () => {
  assert.equal(cleanName(' <b>अम्मा</b> '), 'bअम्मा/b');
  assert.equal(cleanName('x'.repeat(40)).length, 16);
});
test('a face keeps its shape after packing', () => {
  const back = unpackFace(packFace(face(60)));
  assert.ok(Math.abs(mouthWidth(back) - mouthWidth(face(60))) < 0.03);
  assert.equal(packFace(null), null);
});

const feed = (m, from, ms, s) => { for (let t = from; t < from + ms; t += 33) m.push({ t, ...s }); return from + ms; };
test('a resting face never lights the bulb, a small smile does', () => {
  const m = new SmileMeter();
  let t = feed(m, 0, REST_SAMPLES * 33 + 40, { expr: { happy: 5 }, points: face(60) });
  t = feed(m, t, 6000, { expr: { happy: 9 }, points: face(61) }); // the wobble of a still face
  assert.equal(m.done, false);
  assert.ok(m.fill < 0.05);
  feed(m, t, 1300, { expr: { happy: 22 }, points: face(62) });
  assert.equal(m.done, true);
});
test('someone already smiling at the start still lights up', () => {
  const m = new SmileMeter();
  feed(m, 0, 2500, { expr: { happy: 95 }, points: face(70) });
  assert.equal(m.done, true);
});
test('a brief twitch is not a smile', () => {
  const m = new SmileMeter();
  let t = feed(m, 0, 500, { expr: { happy: 5 }, points: face(60) });
  t = feed(m, t, 200, { expr: { happy: 90 }, points: face(70) });
  feed(m, t, 3000, { expr: { happy: 5 }, points: face(60) });
  assert.equal(m.done, false);
});
test('a smile the model does not call happy still counts by its shape', () => {
  const m = new SmileMeter();
  const t = feed(m, 0, 1000, { expr: { happy: 2 }, points: face(40) });
  feed(m, t, 3000, { expr: { happy: 4, contempt: 80 }, points: face(49) });
  assert.equal(m.done, true);
});
test('the heart waits for steady, confident readings', () => {
  const h = new HeartReader();
  h.push({ t: 0, bpm: 72, confidence: 10 });
  assert.equal(h.now, null);
  for (let i = 0; i < 4; i++) h.push({ t: i * 1000, bpm: 70 + i, confidence: 90 });
  assert.equal(h.result, null);
  h.push({ t: 4200, bpm: 72, confidence: 90 });
  assert.equal(h.result, 72);
  const wild = new HeartReader();
  for (let i = 0; i < 8; i++) wild.push({ t: i * 1000, bpm: i % 2 ? 60 : 95, confidence: 90 });
  assert.equal(wild.result, null);
});
test('a beat repeats at the pulse rate and rests in between', () => {
  assert.ok(beat(80, 60) > 0.9);
  assert.ok(Math.abs(beat(80, 60) - beat(1080, 60)) < 1e-9);
  assert.ok(beat(700, 60) < 0.05);
});
