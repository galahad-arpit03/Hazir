/** Shapes for the hostel and campus boundaries (README 6.1). All distances are in metres. */
import type { Boundary, Point, Zone } from '../data/types.ts';

export const MIN_CORNERS = 3;
export const MAX_CORNERS = 20;
/** Smaller than this is a slip of the finger, not a building. */
const MIN_AREA = 100;

const sides = (points: Point[]) => points.map((p, i) => [p, points[(i + 1) % points.length]] as const);

export const areaOf = (points: Point[]) => Math.abs(sides(points).reduce((sum, [a, b]) => sum + a.x * b.y - b.x * a.y, 0)) / 2;

const turn = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
const between = (a: Point, b: Point, p: Point) => Math.min(a.x, b.x) <= p.x && p.x <= Math.max(a.x, b.x) && Math.min(a.y, b.y) <= p.y && p.y <= Math.max(a.y, b.y);

function touches([a, b]: readonly [Point, Point], [c, d]: readonly [Point, Point]) {
  const [t1, t2, t3, t4] = [turn(a, b, c), turn(a, b, d), turn(c, d, a), turn(c, d, b)];
  if (t1 !== t2 && t3 !== t4) return true;
  return (t1 === 0 && between(a, b, c)) || (t2 === 0 && between(a, b, d)) || (t3 === 0 && between(c, d, a)) || (t4 === 0 && between(c, d, b));
}

export type ShapeProblem = 'corners' | 'crossing' | 'small' | 'margin';

export function checkShape({ points, margin }: Boundary): ShapeProblem | null {
  if (points.length < MIN_CORNERS || points.length > MAX_CORNERS) return 'corners';
  const list = sides(points);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const neighbours = j === i + 1 || (i === 0 && j === list.length - 1);
      if (!neighbours && touches(list[i], list[j])) return 'crossing';
    }
  }
  if (areaOf(points) < MIN_AREA) return 'small';
  if (!(margin >= 0 && margin <= 200)) return 'margin';
  return null;
}

export function isInside(p: Point, points: Point[]) {
  let inside = false;
  for (const [a, b] of sides(points)) {
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Metres outside the shape; 0 when inside. */
export function distanceTo(p: Point, points: Point[]) {
  if (isInside(p, points)) return 0;
  return Math.min(
    ...sides(points).map(([a, b]) => {
      const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
      const along = length ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / length)) : 0;
      return Math.hypot(p.x - (a.x + along * (b.x - a.x)), p.y - (a.y + along * (b.y - a.y)));
    }),
  );
}

const within = (p: Point, b?: Boundary) => !!b && distanceTo(p, b.points) <= b.margin;

/** The hostel is checked first, so a hostel at the edge of the campus works. */
export const zoneAt = (p: Point, hostel?: Boundary, campus?: Boundary): Zone => (within(p, hostel) ? 'hostel' : within(p, campus) ? 'campus' : 'out');
