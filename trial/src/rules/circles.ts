/**
 * Phones can only watch circles. These circles wake the app; the shape decides (README 6.1).
 * Each shape gets an inner and an outer ring, so that leaving is noticed at both the smallest
 * and the largest margin in the trial.
 */
import { distanceTo } from '../../../app/src/lib/shape.ts';
import { hasCampus, toMetres, type LatLng, type Setup, type XY } from './place.ts';

export type Circle = { id: string; lat: number; lng: number; radius: number };

export const RINGS = { inner: 30, outer: 75 } as const;
const MIN_RADIUS = 100;
/** iPhone allows 20 circles in all: 2 rings x (2 hostel + 7 campus) = 18. */
const MOST = { hostel: 2, campus: 7 };
const GOOD_RADIUS = 120;

const gap = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);

/** Points all over the shape and along its edge. */
function samples(points: XY[]) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const step = Math.max(x1 - x0, y1 - y0) / 40;
  const all: XY[] = [];
  for (let x = x0; x <= x1; x += step) for (let y = y0; y <= y1; y += step) if (distanceTo({ x, y }, points) === 0) all.push({ x, y });
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    const n = Math.max(1, Math.ceil(gap(a, b) / step));
    for (let k = 0; k < n; k++) all.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  });
  return { all, slack: step };
}

const middle = (ps: XY[]): XY => {
  const xs = ps.map((p) => p.x);
  const ys = ps.map((p) => p.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
};

/** `count` centres spread over the shape, and the distance from them to its farthest point. */
function spread(all: XY[], count: number) {
  let centres = [middle(all)];
  const nearest = (p: XY) => Math.min(...centres.map((c) => gap(p, c)));
  while (centres.length < count) centres.push(all.reduce((far, p) => (nearest(p) > nearest(far) ? p : far)));
  let best = { centres, reach: Math.max(...all.map(nearest)) };
  for (let i = 0; i < 12; i++) {
    const groups = centres.map((): XY[] => []);
    for (const p of all) groups[centres.reduce((b, c, j) => (gap(p, c) < gap(p, centres[b]) ? j : b), 0)].push(p);
    centres = groups.map((g, j) => (g.length ? middle(g) : centres[j]));
    const reach = Math.max(...all.map(nearest));
    if (reach < best.reach) best = { centres, reach };
  }
  return best;
}

function cover(points: XY[], most: number) {
  const { all, slack } = samples(points);
  let best = spread(all, 1);
  for (let n = 2; n <= most && best.reach + RINGS.inner > GOOD_RADIUS; n++) {
    const next = spread(all, n);
    if (next.reach < best.reach) best = next;
  }
  return { ...best, reach: best.reach + slack };
}

export function circlesFor(setup: Setup): Circle[] {
  const m = toMetres(setup.hostel[0]);
  return (['hostel', 'campus'] as const).flatMap((zone) => {
    if (zone === 'campus' && !hasCampus(setup)) return [];
    const { centres, reach } = cover(setup[zone].map(m.to), MOST[zone]);
    return (['inner', 'outer'] as const).flatMap((ring) =>
      centres.map((c, i) => {
        const at: LatLng = m.from(c);
        return { id: `${zone}-${ring}-${i + 1}`, ...at, radius: Math.ceil(Math.max(MIN_RADIUS, reach + RINGS[ring])) };
      }),
    );
  });
}
