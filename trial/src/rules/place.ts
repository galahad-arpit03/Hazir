/** Turns GPS points into metres, so the main app's own shape rules can be used on them. */
import { checkShape, distanceTo, type ShapeProblem } from '../../../app/src/lib/shape.ts';

export type LatLng = { lat: number; lng: number };
export type Setup = { name: string; hostel: LatLng[]; campus: LatLng[] };
export type XY = { x: number; y: number };

const M_PER_DEG = 111_320;

export function toMetres(origin: LatLng) {
  const lngScale = M_PER_DEG * Math.cos((origin.lat * Math.PI) / 180);
  return {
    to: (p: LatLng): XY => ({ x: (p.lng - origin.lng) * lngScale, y: (p.lat - origin.lat) * M_PER_DEG }),
    from: (p: XY): LatLng => ({ lat: origin.lat + p.y / M_PER_DEG, lng: origin.lng + p.x / lngScale }),
  };
}

export const hasCampus = (s: Setup) => s.campus.length > 0;

/** Metres outside each shape; 0 inside. `campus` is null when there is no campus. */
export function distances(setup: Setup, p: LatLng) {
  const m = toMetres(setup.hostel[0]);
  const at = m.to(p);
  return {
    hostel: distanceTo(at, setup.hostel.map(m.to)),
    campus: hasCampus(setup) ? distanceTo(at, setup.campus.map(m.to)) : null,
  };
}

export type SetupProblem = { shape: 'hostel' | 'campus'; problem: ShapeProblem | 'size' | 'far' };

/** Bigger than this is a typing mistake, not a campus. */
const MAX_SPAN = 5_000;

export function checkSetup(setup: Setup): SetupProblem | null {
  if (!setup.hostel.length) return { shape: 'hostel', problem: 'corners' };
  const m = toMetres(setup.hostel[0]);
  for (const shape of ['hostel', 'campus'] as const) {
    if (shape === 'campus' && !hasCampus(setup)) continue;
    const points = setup[shape].map(m.to);
    const problem = checkShape({ points, margin: 50 });
    if (problem) return { shape, problem };
    const span = Math.max(...points.map((p) => Math.hypot(p.x - points[0].x, p.y - points[0].y)));
    if (span > MAX_SPAN) return { shape, problem: 'size' };
  }
  // A hostel can stand at the edge of the campus, but not somewhere else.
  if (hasCampus(setup) && distances({ ...setup, hostel: setup.campus, campus: [] }, setup.hostel[0]).hostel > 200) return { shape: 'campus', problem: 'far' };
  return null;
}

/** Reads "19.0760, 72.8777", the form Google Maps copies. */
export function readLatLng(text: string): LatLng | null {
  const m = text.trim().match(/^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/);
  if (!m) return null;
  const [lat, lng] = [Number(m[1]), Number(m[2])];
  return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
