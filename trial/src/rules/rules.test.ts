import assert from 'node:assert/strict';
import { test } from 'node:test';

import { distanceTo } from '../../../app/src/lib/shape.ts';
import { circlesFor, RINGS } from './circles.ts';
import { checkSetup, distances, readLatLng, toMetres, type Setup } from './place.ts';
import { readCode, writeCode } from './setup-code.ts';
import { fresh, GAP, nextLook, sameCrossing, step, waiting, type Reading, type Track, type Zone } from './zones.ts';

const base = { lat: 19.076, lng: 72.8777 };
const m = toMetres(base);
const box = (x: number, y: number, w: number, h: number) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => m.from({ x: a, y: b }));
const setup: Setup = { name: 'Test Hostel', hostel: box(0, 0, 60, 30), campus: box(-100, -200, 640, 460) };
const MIN = 60_000;

const run = (list: [min: number, hostel: number, campus: number | null, acc?: number][], margin = 50, start: Track = fresh()) => {
  let track = start;
  const changes: string[] = [];
  for (const [min, hostel, campus, accuracy = 10] of list) {
    const r: Reading = { at: (min + 1) * MIN, hostel, campus, accuracy };
    const out = step(track, r, margin);
    track = out.track;
    if (out.change) changes.push(`${min}:${out.change.from}>${out.change.to}`);
  }
  return { track, changes };
};

test('distances are in metres and 0 inside', () => {
  const inside = distances(setup, m.from({ x: 30, y: 15 }));
  assert.deepEqual(inside, { hostel: 0, campus: 0 });
  const away = distances(setup, m.from({ x: 160, y: 15 }));
  assert.ok(Math.abs(away.hostel - 100) < 0.5);
  assert.equal(away.campus, 0);
  assert.equal(distances({ ...setup, campus: [] }, base).campus, null);
});

test('coming in counts at once; leaving needs two clear readings five minutes apart', () => {
  assert.deepEqual(run([[0, 0, 0], [10, 120, 0], [12, 130, 0], [15, 140, 0]]).changes, ['0:null>hostel', '15:hostel>campus']);
  assert.deepEqual(run([[0, 0, 0], [10, 300, 90], [15, 400, 200], [60, 20, 0]]).changes, ['0:null>hostel', '15:hostel>out', '60:out>hostel']);
});

test('a short step outside is not a change', () => {
  assert.deepEqual(run([[0, 0, 0], [10, 120, 0], [13, 10, 0], [16, 120, 0]]).changes, ['0:null>hostel']);
});

test('a reading that could still be inside the margin proves nothing', () => {
  assert.deepEqual(run([[0, 0, 0], [10, 70, 0, 30], [15, 70, 0, 30], [20, 70, 0, 30]]).changes, ['0:null>hostel']);
  // It does not cancel a leaving that has started, either.
  assert.deepEqual(run([[0, 0, 0], [10, 120, 0], [13, 70, 0, 30], [16, 120, 0]]).changes, ['0:null>hostel', '16:hostel>campus']);
});

test('poor, repeated and late readings are ignored', () => {
  assert.deepEqual(run([[0, 0, 0], [10, 300, 300, 51], [16, 300, 300, 80]]).changes, ['0:null>hostel']);
  const { track } = run([[10, 0, 0]]);
  assert.equal(step(track, { at: 5 * MIN, hostel: 500, campus: 500, accuracy: 5 }, 50).track, track);
  assert.equal(step(track, { at: 11 * MIN, hostel: 500, campus: 500, accuracy: 5 }, 50).track, track);
});

test('from the campus to outside and back', () => {
  assert.deepEqual(run([[0, 200, 0], [10, 500, 100], [16, 700, 300], [40, 300, 30], [50, 40, 0]]).changes, ['0:null>campus', '16:campus>out', '40:out>campus', '50:campus>hostel']);
});

test('without a campus, beyond the hostel is Out', () => {
  assert.deepEqual(run([[0, 0, null], [10, 120, null], [15, 120, null], [30, 0, null]]).changes, ['0:null>hostel', '15:hostel>out', '30:out>hostel']);
});

test('the first zone can be Out, but only when confirmed', () => {
  assert.deepEqual(run([[0, 900, 500], [5, 900, 500]]).changes, ['5:null>out']);
});

test('a smaller margin notices a short distance that a bigger one allows', () => {
  const list: [number, number, number][] = [[0, 0, 0], [10, 60, 0], [15, 60, 0]];
  assert.deepEqual(run(list, 30).changes, ['0:null>hostel', '15:hostel>campus']);
  assert.deepEqual(run(list, 75).changes, ['0:null>hostel']);
});

test('any walk: never two equal zones in a row, and never Out from a single reading', () => {
  let seed = 7;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let n = 0; n < 300; n++) {
    let track = fresh();
    let zone: Zone | null = null;
    let beyondSince: number | null = null;
    for (let i = 1, at = MIN; i < 60; i++) {
      at += rand() * 6 * MIN;
      const hostel = rand() * 300;
      const r = { at, hostel, campus: Math.max(0, hostel - 100 * rand()), accuracy: 5 + rand() * 60 };
      const out = step(track, r, 50);
      if (r.accuracy <= 50) {
        if (Math.min(r.hostel, r.campus) <= 50) beyondSince = null;
        else if (r.campus - r.accuracy > 50) beyondSince ??= at;
      }
      if (out.change) {
        assert.equal(out.change.from, zone);
        assert.notEqual(out.change.to, zone);
        if (out.change.to === 'out') assert.ok(beyondSince !== null && at - beyondSince >= GAP);
        assert.ok(out.change.firstSeen <= at);
        zone = out.change.to;
      }
      track = out.track;
    }
  }
});

test('looks again exactly when a leaving can be confirmed, then sleeps', () => {
  const { track } = run([[0, 0, 0], [10, 120, 0]]);
  assert.equal(waiting(track), 11 * MIN);
  const due = nextLook([track], 11 * MIN, 0, false)!;
  assert.equal(due, 16 * MIN + 2_000);
  const done = run([[0, 0, 0], [10, 120, 0], [15.1, 120, 0]]).track;
  assert.equal(nextLook([done], 16.1 * MIN, 1, false), null);
});

test('keeps trying when it cannot tell, but not for ever', () => {
  const { track } = run([[0, 0, 0]]);
  const waits = [0, 1, 2, 3, 4, 5].map((n) => nextLook([track], MIN, n, true));
  assert.deepEqual(waits.map((w) => w && (w - MIN) / MIN), [2, 3, 5, 10, 15, null]);
  assert.equal(nextLook([track], MIN, 0, false), null);
  assert.equal(nextLook([track], MIN, 0, false, 'read'), MIN + GAP);
  assert.equal(nextLook([track], MIN, 0, false, 'skipped'), MIN + 30_000);
});

test('the setup code survives a forwarded message and rejects damage', () => {
  const code = writeCode({ ...setup, name: ' Sharda | Hostel ' });
  const back = readCode(`Please paste this:\n${code}\nThanks`)!;
  assert.equal(back.name, 'Sharda Hostel');
  assert.equal(back.campus.length, 4);
  assert.ok(Math.abs(back.hostel[2].lat - setup.hostel[2].lat) < 1e-6);
  assert.equal(readCode(code.slice(0, -8)), null);
  assert.equal(readCode(code.replace('19.07', '19.08')), null);
  assert.equal(readCode('hello'), null);
  assert.equal(readCode(writeCode({ ...setup, campus: [] }))!.campus.length, 0);
  assert.ok(readCode(writeCode({ ...setup, name: 'शारदा हॉस्टल' })));
});

test('wrong boundaries are refused', () => {
  assert.equal(checkSetup(setup), null);
  assert.equal(checkSetup({ ...setup, hostel: setup.hostel.slice(0, 2) })?.problem, 'corners');
  assert.equal(checkSetup({ ...setup, hostel: [0, 2, 1, 3].map((i) => setup.hostel[i]) })?.problem, 'crossing');
  assert.equal(checkSetup({ ...setup, campus: box(3000, 0, 300, 300) })?.problem, 'far');
  assert.equal(checkSetup({ ...setup, campus: box(0, 0, 60_000, 300) })?.problem, 'size');
  assert.deepEqual(readLatLng(' 19.0760, 72.8777 '), base);
  assert.equal(readLatLng('19.0760'), null);
  assert.equal(readLatLng('190.0, 72.8'), null);
});

test('a planned look just before a crossing does not replace the reading for that crossing', () => {
  assert.equal(sameCrossing(0, 100 * MIN), false);
  assert.equal(sameCrossing(100 * MIN, 100 * MIN + 5_000), true);
  assert.equal(sameCrossing(100 * MIN, 101 * MIN), false);
  assert.equal(sameCrossing(101 * MIN, 100 * MIN), false); // The clock was set back.
});

test('circles cover every shape and its margin, and fit the limits of both phones', () => {
  const L = [[0, 0], [600, 0], [600, 150], [150, 150], [150, 500], [0, 500]].map(([x, y]) => m.from({ x, y }));
  for (const s of [setup, { ...setup, campus: [] }, { ...setup, campus: L }, { ...setup, hostel: box(0, 0, 180, 20) }]) {
    const circles = circlesFor(s);
    assert.ok(circles.length <= 18);
    assert.equal(new Set(circles.map((c) => c.id)).size, circles.length);
    for (const zone of ['hostel', 'campus'] as const) {
      if (!s[zone].length) continue;
      const points = s[zone].map(m.to);
      for (const ring of ['inner', 'outer'] as const) {
        const mine = circles.filter((c) => c.id.startsWith(`${zone}-${ring}`));
        assert.ok(mine.every((c) => c.radius >= 100));
        for (let x = -900; x < 1300; x += 23) {
          for (let y = -900; y < 1300; y += 23) {
            if (distanceTo({ x, y }, points) > RINGS[ring] - 1) continue;
            assert.ok(mine.some((c) => Math.hypot(m.to(c).x - x, m.to(c).y - y) <= c.radius), `${zone} ${ring} misses ${x},${y}`);
          }
        }
      }
    }
  }
});
