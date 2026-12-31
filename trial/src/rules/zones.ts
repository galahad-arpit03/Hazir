/**
 * Decides the zone from readings (README 6.1 and 6.5).
 * - Coming in counts at once. Leaving needs two clear readings, `GAP` apart.
 * - "Clear" means beyond the margin even after allowing for the phone's own error.
 * - When in doubt, the old zone stays.
 */
export type Zone = 'hostel' | 'campus' | 'out';
export type Reading = { at: number; hostel: number; campus: number | null; accuracy: number };
export type Track = {
  zone: Zone | null;
  /** First of the clear readings beyond each boundary, while they have not been contradicted. */
  offHostel: number | null;
  offCampus: number | null;
  lastAt: number;
};
export type Change = { from: Zone | null; to: Zone; at: number; firstSeen: number };

export const MARGINS = [30, 50, 75] as const;
export type Margin = (typeof MARGINS)[number];
export const GAP = 5 * 60_000;
export const WORST_ACCURACY = 50;

export const fresh = (): Track => ({ zone: null, offHostel: null, offCampus: null, lastAt: 0 });
export const usable = (r: Reading) => r.accuracy <= WORST_ACCURACY;

type Side = 'in' | 'unsure' | 'off';
const side = (distance: number, accuracy: number, margin: number): Side => (distance <= margin ? 'in' : distance - accuracy > margin ? 'off' : 'unsure');

export function step(track: Track, r: Reading, margin: number, gap = GAP): { track: Track; change: Change | null } {
  if (r.at <= track.lastAt || !usable(r)) return { track, change: null };
  const h = side(r.hostel, r.accuracy, margin);
  // Without a campus, whatever is beyond the hostel is Out.
  const c = r.campus === null ? h : h === 'in' ? 'in' : side(r.campus, r.accuracy, margin);

  const since = (s: Side, old: number | null) => (s === 'in' ? null : s === 'off' ? (old ?? r.at) : old);
  const next: Track = { zone: track.zone, offHostel: since(h, track.offHostel), offCampus: since(c, track.offCampus), lastAt: r.at };
  const sure = (s: Side, first: number | null) => s === 'off' && first !== null && r.at - first >= gap;
  const leftHostel = sure(h, next.offHostel);
  const leftCampus = sure(c, next.offCampus);

  let zone = track.zone;
  if (h === 'in') zone = 'hostel';
  else if (leftHostel && leftCampus) zone = 'out';
  else if (r.campus !== null && track.zone !== 'hostel' && c === 'in') zone = 'campus';
  else if (r.campus !== null && track.zone === 'hostel' && leftHostel) zone = 'campus';

  next.zone = zone;
  if (zone === null || zone === track.zone) return { track: next, change: null };
  const firstSeen = zone === 'out' ? next.offCampus! : track.zone === 'hostel' ? next.offHostel! : r.at;
  return { track: next, change: { from: track.zone, to: zone, at: r.at, firstSeen } };
}

/** True while a leaving still waits for its second reading. */
export function waiting(t: Track): number | null {
  const starts = [t.zone !== 'out' ? t.offCampus : null, t.zone === 'hostel' || t.zone === null ? t.offHostel : null].filter((x) => x !== null);
  return starts.length ? Math.min(...starts) : null;
}

const RETRIES = [2, 3, 5, 10, 15].map((m) => m * 60_000);

/**
 * When to look again, or null to go back to sleep. `tries` counts looks since the last wake-up.
 * `left` is set when a circle was just left: the reading can still be too close to call, and the phone will not wake us twice.
 * 'read' means this wake-up took a reading, 'skipped' that it relied on one from seconds before, so look again soon.
 */
export function nextLook(tracks: Track[], now: number, tries: number, unsure: boolean, left: 'read' | 'skipped' | null = null, gap = GAP): number | null {
  const due = tracks.map(waiting).filter((x) => x !== null).map((first) => first + gap + 2_000);
  const later = due.filter((d) => d > now);
  if (later.length) return Math.max(now + 30_000, Math.min(...later));
  if (due.length || unsure) return tries < RETRIES.length ? now + RETRIES[tries] : null;
  if (left === 'skipped') return now + 30_000;
  return left ? now + gap : null;
}

/**
 * One crossing passes several circles within seconds, and one reading is enough for them.
 * Only a reading that a circle caused counts: a planned look moments earlier was taken before the crossing.
 */
export const sameCrossing = (lastCircleLook: number, now: number) => now >= lastCircleLook && now - lastCircleLook < 20_000;
