import test from 'node:test';
import assert from 'node:assert/strict';
import { allLit, checkRoom, enter, leave, lightUp, litCount, newRoom, setPulse, tidyCode, CODE } from '../src/core/room.js';

const two = () => { let r = newRoom(2); r = enter(r, { id: 'aaaaaa', name: 'Vivek' }).room; return enter(r, { id: 'bbbbbb', name: 'Amma' }).room; };
test('the tree is only complete when every seat is lit', () => {
  let r = two();
  assert.equal(allLit(r), false);
  r = lightUp(r, 'aaaaaa', { bpm: 71.4 });
  assert.equal(litCount(r), 1); assert.equal(allLit(r), false); assert.equal(r.people[0].bpm, 71);
  r = lightUp(r, 'bbbbbb', { bpm: null });
  assert.equal(allLit(r), true);
});
test('a full tree turns extra people away, and coming back is harmless', () => {
  const r = two();
  assert.equal(enter(r, { id: 'cccccc', name: 'x' }).full, true);
  assert.equal(enter(r, { id: 'aaaaaa', name: 'x' }).room, r);
});
test('leaving frees an unlit seat but keeps a lit one', () => {
  const r = lightUp(two(), 'aaaaaa', {});
  assert.equal(leave(r, 'bbbbbb').people.length, 1);
  assert.equal(leave(r, 'aaaaaa').people.length, 2);
});
test('a light cannot be lit twice, and a late pulse can still arrive', () => {
  let r = lightUp(two(), 'aaaaaa', { bpm: 70 });
  r = lightUp(r, 'aaaaaa', { bpm: 99 });
  assert.equal(r.people[0].bpm, 70);
  assert.equal(setPulse(r, 'aaaaaa', 64).people[0].bpm, 64);
  assert.equal(setPulse(r, 'bbbbbb', 64).people[1].bpm, null);
});
test('rooms from other computers are checked', () => {
  const r = lightUp(two(), 'aaaaaa', { bpm: 70, pretend: true });
  assert.deepEqual(checkRoom(JSON.parse(JSON.stringify(r))), r);
  assert.equal(checkRoom({ ...r, seats: 500 }), null);
  assert.equal(checkRoom({ ...r, code: '<b>' }), null);
  assert.equal(checkRoom({ ...r, people: [null] }), null);
  const bad = checkRoom({ ...r, people: [{ id: 'aaaaaa', name: '<img>', lit: true, bpm: 1e9, face: 'nope' }] });
  assert.deepEqual([bad.people[0].name, bad.people[0].bpm, bad.people[0].face], ['img', null, null]);
});
test('codes are easy to read out loud', () => { assert.ok(CODE.test(newRoom(3).code)); assert.equal(tidyCode(' k7-p2q '), 'K7P2Q'); });
