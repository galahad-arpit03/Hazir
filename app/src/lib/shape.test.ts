import assert from 'node:assert/strict';
import { test } from 'node:test';

import { areaOf, checkShape, distanceTo, isInside, zoneAt } from './shape.ts';

const box = (x: number, y: number, size: number) => [{ x, y }, { x: x + size, y }, { x: x + size, y: y + size }, { x, y: y + size }];

test('a shape needs 3 to 20 corners, no crossing sides and a real size', () => {
  assert.equal(checkShape({ points: box(0, 0, 50).slice(0, 2), margin: 50 }), 'corners');
  assert.equal(checkShape({ points: Array.from({ length: 21 }, (_, i) => ({ x: i * 10, y: i * i })), margin: 50 }), 'corners');
  const [a, b, c, d] = box(0, 0, 50);
  assert.equal(checkShape({ points: [a, c, b, d], margin: 50 }), 'crossing');
  assert.equal(checkShape({ points: box(0, 0, 5), margin: 50 }), 'small');
  assert.equal(checkShape({ points: box(0, 0, 50), margin: Number.NaN }), 'margin');
  assert.equal(checkShape({ points: box(0, 0, 50), margin: 50 }), null);
  assert.equal(areaOf(box(0, 0, 50)), 2500);
});

test('inside and distance also work for an L-shaped building', () => {
  const l = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 40 }, { x: 40, y: 40 }, { x: 40, y: 100 }, { x: 0, y: 100 }];
  assert.equal(checkShape({ points: l, margin: 0 }), null);
  assert.ok(isInside({ x: 20, y: 80 }, l));
  assert.ok(!isInside({ x: 80, y: 80 }, l));
  assert.equal(distanceTo({ x: 80, y: 80 }, l), 40);
  assert.equal(distanceTo({ x: 103, y: -4 }, l), 5);
});

test('the margin is outside only, the hostel is checked first, and the campus is optional', () => {
  const hostel = { points: box(100, 100, 50), margin: 50 };
  const campus = { points: box(0, 0, 400), margin: 50 };
  assert.equal(zoneAt({ x: 120, y: 120 }, hostel, campus), 'hostel');
  assert.equal(zoneAt({ x: 200, y: 120 }, hostel, campus), 'hostel');
  assert.equal(zoneAt({ x: 201, y: 120 }, hostel, campus), 'campus');
  assert.equal(zoneAt({ x: 450, y: 200 }, hostel, campus), 'campus');
  assert.equal(zoneAt({ x: 451, y: 200 }, hostel, campus), 'out');
  assert.equal(zoneAt({ x: 201, y: 120 }, hostel), 'out');
});
