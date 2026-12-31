/** Compares what the phones noticed with the paper registers (README, Phase 5). */
import { MARGINS, type Margin, type Zone } from '../src/rules/zones.ts';

export type Place = 'hostel' | 'campus';
export type Crossing = { phone: string; place: Place; direction: 'in' | 'out'; at: number };
export type LogEntry = { at: number; kind: string; [key: string]: unknown };
export type Log = { phone: string; brand: string; model: string; system: string; boundary: string; savedAt: number; log: LogEntry[] };
export type Result = Crossing & { margin: Margin; caughtAt: number | null; short: boolean };

const MIN = 60_000;
export const TARGET = { caught: 0.9, quick: 0.5, quickMinutes: 10 };
/** A trip this short is ignored on purpose: leaving needs two readings five minutes apart. */
const SHORT = 10 * MIN;
/** People come within the margin before they reach the door, so "in" can be noticed a little early. */
const EARLY = 10 * MIN;
const LATE = 60 * MIN;
const INDIA = 5.5 * 60 * MIN;

function readTime(date: string, time: string): number | null {
  const d = date.trim().match(/^(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}))$/);
  const t = time.trim().match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?$/i);
  if (!d || !t) return null;
  const [y, m, day] = d[1] ? [d[1], d[2], d[3]].map(Number) : [d[6], d[5], d[4]].map(Number);
  let hour = Number(t[1]);
  if (t[3]) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (/^p/i.test(t[3]) ? 12 : 0);
  }
  const at = Date.UTC(y, m - 1, day, hour, Number(t[2]));
  const back = new Date(at);
  if (back.getUTCMonth() !== m - 1 || back.getUTCDate() !== day || hour > 23 || Number(t[2]) > 59) return null;
  return at - INDIA;
}

export const cleanPhone = (p: string) => p.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

export function readRegister(csv: string) {
  const rows = csv.replace(/^\ufeff/, '').split(/\r?\n/).map((r) => r.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, '')));
  const problems: string[] = [];
  const crossings: Crossing[] = [];
  rows.forEach((cells, i) => {
    if (cells.every((c) => !c) || (i === 0 && /phone/i.test(cells[0]))) return;
    const [phone, place, direction, date, time] = cells;
    const at = readTime(date ?? '', time ?? '');
    const p = place?.toLowerCase();
    const dir = direction?.toLowerCase();
    if (!cleanPhone(phone) || (p !== 'hostel' && p !== 'campus') || (dir !== 'in' && dir !== 'out') || at === null) {
      problems.push(`Row ${i + 1} is not clear: ${cells.join(', ')}`);
    } else crossings.push({ phone: cleanPhone(phone), place: p, direction: dir, at });
  });
  return { crossings: crossings.sort((a, b) => a.at - b.at), problems };
}

/** One log per phone, even if it was shared more than once. */
export function merge(logs: Log[]): Log[] {
  const phones = new Map<string, Log>();
  for (const log of [...logs].sort((a, b) => a.savedAt - b.savedAt)) {
    const old = phones.get(cleanPhone(log.phone));
    const seen = new Map([...(old?.log ?? []), ...log.log].map((e) => [JSON.stringify(e), e]));
    phones.set(cleanPhone(log.phone), { ...log, phone: cleanPhone(log.phone), log: [...seen.values()].sort((a, b) => a.at - b.at) });
  }
  return [...phones.values()].sort((a, b) => a.phone.localeCompare(b.phone, 'en', { numeric: true }));
}

/** Times when the phone was meant to be recording. */
function periods(log: Log) {
  const list: [number, number][] = [];
  for (const e of log.log) {
    if (e.kind === 'start') list.push([e.at, log.savedAt]);
    if (e.kind === 'stop' && list.length) list[list.length - 1][1] = e.at;
  }
  return list;
}

type Noticed = { place: Place; direction: 'in' | 'out'; at: number; used: boolean };
function noticed(log: Log, margin: Margin): Noticed[] {
  return log.log.flatMap((e) => {
    if (e.kind !== 'change' || e.margin !== margin || !e.from) return [];
    const [from, to] = [e.from as Zone, e.to as Zone];
    const list: Noticed[] = [];
    if (from === 'hostel' || to === 'hostel') list.push({ place: 'hostel', direction: to === 'hostel' ? 'in' : 'out', at: e.at, used: false });
    if (from === 'out' || to === 'out') list.push({ place: 'campus', direction: to === 'out' ? 'out' : 'in', at: e.at, used: false });
    return list;
  });
}

export function compare(logs: Log[], register: Crossing[]) {
  const results: Result[] = [];
  const extra: { phone: string; margin: Margin; place: Place; direction: 'in' | 'out'; at: number }[] = [];
  const outside: Crossing[] = [];
  const noLog = [...new Set(register.map((r) => r.phone))].filter((p) => !logs.some((l) => l.phone === p));

  for (const log of logs) {
    const times = periods(log);
    for (const place of ['hostel', 'campus'] as const) {
      const mine = register.filter((r) => r.phone === log.phone && r.place === place);
      const counted = mine.filter((r) => times.some(([a, b]) => r.at >= a && r.at <= b));
      outside.push(...mine.filter((r) => !counted.includes(r)));
      for (const margin of MARGINS) {
        const seen = noticed(log, margin).filter((n) => n.place === place);
        counted.forEach((r, i) => {
          const before = counted[i - 1];
          const after = counted[i + 1];
          const short = (r.direction === 'out' && after?.direction === 'in' && after.at - r.at < SHORT) || (r.direction === 'in' && before?.direction === 'out' && r.at - before.at < SHORT);
          const from = Math.max(before?.at ?? 0, r.at - EARLY);
          // Noticed only after the person came back is not noticed.
          const to = Math.min(after?.at ?? Infinity, r.at + LATE);
          const hit = seen.find((n) => !n.used && n.direction === r.direction && n.at >= from && n.at <= to);
          if (hit) hit.used = true;
          results.push({ ...r, margin, caughtAt: hit?.at ?? null, short });
        });
        // Without any register rows for this place, nothing can be called wrong.
        if (counted.length) extra.push(...seen.filter((n) => !n.used).map((n) => ({ phone: log.phone, margin, place, direction: n.direction, at: n.at })));
      }
    }
  }
  return { results, extra, outside, noLog };
}

const middle = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length ? (s[Math.floor((s.length - 1) / 2)] + s[Math.ceil((s.length - 1) / 2)]) / 2 : null;
};

export function summary(results: Result[]) {
  const delays = results.filter((r) => r.caughtAt !== null).map((r) => Math.max(0, (r.caughtAt! - r.at) / MIN));
  const quick = delays.filter((d) => d <= TARGET.quickMinutes).length;
  const long = results.filter((r) => !r.short);
  return {
    count: results.length,
    caught: delays.length,
    quick,
    delay: middle(delays),
    longCount: long.length,
    longCaught: long.filter((r) => r.caughtAt !== null).length,
    passed: results.length > 0 && delays.length / results.length >= TARGET.caught && quick / results.length >= TARGET.quick,
  };
}

/** What each phone did, to explain why it missed something. */
export function health(log: Log) {
  let silence = 0;
  let hours = 0;
  for (const [a, b] of periods(log)) {
    hours += (b - a) / 3_600_000;
    const at = [a, ...log.log.filter((e) => e.at >= a && e.at <= b).map((e) => e.at), b];
    for (let i = 1; i < at.length; i++) silence = Math.max(silence, (at[i] - at[i - 1]) / 3_600_000);
  }
  const count = (kind: string) => log.log.filter((e) => e.kind === kind).length;
  const states = log.log.filter((e) => e.kind === 'state');
  const notes = [
    states.some((s) => s.switchedOn === false) && 'location was switched off',
    states.some((s) => s.network === false) && 'Location Accuracy off',
    states.some((s) => s.always === false) && 'not allowed all the time',
    states.some((s) => s.precise === false) && 'precise location off',
    states.some((s) => s.batteryLimited === true) && 'battery limit on',
    log.log.some((e) => e.mocked) && 'FAKE location seen',
    count('restart') > 0 && `restarted ${count('restart')}x`,
  ].filter((x): x is string => !!x);
  return { hours, silence, opened: count('open'), failed: count('nolook'), errors: count('error'), notes };
}
