import test from 'node:test';
import assert from 'node:assert/strict';
import { createGestures, initialIntent } from '../public/modules/conductor/gestures.js';

const close = (a, b) => assert(Math.abs(a - b) < 0.00001, 'expected ' + a + ' near ' + b);
const pt = (x, y) => ({ x, y });

test('pad directions follow physical coordinates regardless of RTL', () => {
  const g = createGestures();
  assert(g.down(4, pt(0.5, 0.75), 0));
  const low = g.intent;
  g.move(4, pt(0.24, 0.4), 25);
  assert(g.intent.color < 0);
  assert(g.intent.energy > low.energy);
  g.move(4, pt(0.78, 0.28), 50);
  assert(g.intent.color > 0);
  assert(g.intent.energy > 0.75);
  assert(g.up(4));
  assert(!g.up(4));
  assert(!g.intent.held);
});

test('spreading changes voicing without a colour or energy jump when a finger joins or leaves', () => {
  const g = createGestures();
  g.down(2, pt(0.44, 0.6), 0);
  const one = g.intent;
  g.down(7, pt(0.59, 0.6), 30);
  close(one.color, g.intent.color);
  close(one.energy, g.intent.energy);
  g.move(2, pt(0.23, 0.6), 60);
  g.move(7, pt(0.8, 0.6), 61);
  close(one.color, g.intent.color);
  close(one.energy, g.intent.energy);
  assert(g.intent.spread > 0.6);
  const before = g.intent;
  assert.equal(g.up(2), false);
  g.move(7, pt(0.8, 0.6), 90);
  close(g.intent.color, before.color);
  close(g.intent.energy, before.energy);
  assert(g.up(7));
});

test('cancellation and capture loss never turn into an accent on the remaining finger', () => {
  const g = createGestures();
  g.down(1, pt(0.5, 0.5), 0);
  g.down(2, pt(0.65, 0.5), 5);
  assert.equal(g.down(3, pt(0.6, 0.5), 8), false);
  assert.equal(g.up(1, true), false);
  assert.equal(g.up(2), false);
  assert.equal(g.down(1, pt(0, 0), 60), false);
  g.down(4, pt(0.45, 0.7), 80);
  g.cancel();
  assert.equal(g.up(4), false);
  g.set(initialIntent);
  assert.deepEqual(g.intent, initialIntent);
});

function pathClicks(points, tick = 24) {
  const g = createGestures();
  assert(g.down(1, points[0], 0));
  let throws = 0;
  points.slice(1).forEach((p, i) => {
    if (g.move(1, p, (i + 1) * tick)) throws++;
  });
  return throws;
}
const arc = (turns, r = 0.39) =>
  Array.from({ length: Math.round(48 * Math.abs(turns)) + 1 }, (_, i) => {
    const theta = (((turns < 0 ? -1 : 1) * i) / 48) * Math.PI * 2;
    return pt(0.5 + Math.cos(theta) * r, 0.5 + Math.sin(theta) * r);
  });
test('one or two complete rings work clockwise and anticlockwise', () => {
  assert.equal(pathClicks(arc(1)), 1);
  assert.equal(pathClicks(arc(-1)), 1);
  assert.equal(pathClicks(arc(2)), 2);
  assert.equal(pathClicks(arc(27)), 27);
});
test('short swipes, centre jitter, reversals, and partial circles do not throw dub', () => {
  assert.equal(pathClicks(arc(0.75)), 0);
  assert.equal(pathClicks(arc(1, 0.08)), 0);
  const half = arc(0.5);
  assert.equal(pathClicks([...half, ...half.toReversed(), ...half]), 0);
  assert.equal(
    pathClicks(Array.from({ length: 25 }, (_, i) => pt(0.12 + i * 0.03, 0.48 + Math.sin(i) * 0.01))),
    0,
  );
});
