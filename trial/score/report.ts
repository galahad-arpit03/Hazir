import { MARGINS } from '../src/rules/zones.ts';
import { compare, health, merge, summary, TARGET, type Crossing, type Log, type Result } from './rules.ts';

const share = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}% (${n} of ${of})` : 'none');
const table = (head: string[], rows: (string | number)[][]) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
const minutes = (d: number | null) => (d === null ? '-' : `${Math.round(d)} min`);
const india = (at: number) => new Date(at + 5.5 * 3_600_000).toISOString().slice(0, 16).replace('T', ' ');
const placeName = { hostel: 'Hostel door', campus: 'Campus gate' };

export function makeReport(raw: Log[], register: Crossing[]) {
  const logs = merge(raw);
  const { results, extra, outside, noLog } = compare(logs, register);
  const out: string[] = ['# Hazir location trial: result', ''];

  const best = (place: Result['place']) => MARGINS.filter((m) => summary(results.filter((r) => r.place === place && r.margin === m)).passed);
  for (const place of ['hostel', 'campus'] as const) {
    if (!results.some((r) => r.place === place)) out.push(`- **${placeName[place]}:** no crossings in the register, so there is no result.`);
    else out.push(best(place).length ? `- **${placeName[place]}: target met** with a margin of ${best(place).join(', ')} m.` : `- **${placeName[place]}: target not met** with any margin.`);
  }
  out.push('', `Target: ${TARGET.caught * 100}% of crossings caught, and at least ${TARGET.quick * 100}% of all crossings noticed within ${TARGET.quickMinutes} minutes.`, '');

  out.push('## By place and margin', '');
  out.push(
    table(
      ['Place', 'Margin', 'Caught', `Within ${TARGET.quickMinutes} min`, 'Usual delay', 'Caught, without trips under 10 min', 'Wrong changes', 'Target'],
      (['hostel', 'campus'] as const).flatMap((place) =>
        MARGINS.map((m) => {
          const s = summary(results.filter((r) => r.place === place && r.margin === m));
          return [placeName[place], `${m} m`, share(s.caught, s.count), share(s.quick, s.count), minutes(s.delay), share(s.longCaught, s.longCount), extra.filter((e) => e.place === place && e.margin === m).length, s.count ? (s.passed ? 'Met' : 'Not met') : '-'];
        }),
      ),
    ),
    '',
    '"Wrong changes" are changes the phone reported that no register row explains.',
    '',
  );

  const at50 = results.filter((r) => r.margin === 50);
  const brandOf = new Map(logs.map((l) => [l.phone, l.brand.toLowerCase()]));
  const brands = [...new Set(brandOf.values())].sort();
  out.push('## By phone maker (50 m margin)', '');
  out.push(
    table(
      ['Maker', 'Phones', 'Hostel door', 'Campus gate'],
      brands.map((b) => [
        b,
        [...brandOf.values()].filter((x) => x === b).length,
        ...(['hostel', 'campus'] as const).map((place) => {
          const s = summary(at50.filter((r) => r.place === place && brandOf.get(r.phone) === b));
          return share(s.caught, s.count);
        }),
      ]),
    ),
    '',
  );

  out.push('## By phone (50 m margin)', '');
  out.push(
    table(
      ['Phone', 'Model', 'System', 'Hours', 'Caught', 'Longest silence', 'Opened', 'No position', 'Notes'],
      logs.map((l) => {
        const h = health(l);
        const s = summary(at50.filter((r) => r.phone === l.phone));
        return [l.phone, `${l.brand} ${l.model}`, l.system, h.hours.toFixed(1), share(s.caught, s.count), `${h.silence.toFixed(1)} h`, h.opened, h.failed, [...h.notes, h.errors > 0 && `${h.errors} app problems`].filter(Boolean).join(', ') || '-'];
      }),
    ),
    '',
  );

  const warnings = [
    noLog.length > 0 && `No log from ${noLog.join(', ')}. Their crossings are not counted above. If the app stopped working there, the real result is worse than shown.`,
    outside.length > 0 && `${outside.length} register rows are outside the recording times and are not counted.`,
    new Set(logs.map((l) => l.boundary)).size > 1 && 'The phones did not all use the same boundary.',
    logs.length < 15 && `Only ${logs.length} phone(s). The plan asks for 15 to 20 before deciding.`,
    logs.some((l) => health(l).opened > 5) && 'Some testers opened the app often. That wakes the phone, so their results may look better than real life.',
  ].filter((x): x is string => !!x);
  if (warnings.length) out.push('## Read this first', '', ...warnings.map((w) => `- ${w}`), '');

  const csv = [
    'phone,maker,place,direction,time,margin,noticed,delay_minutes,trip_under_10_min',
    ...results.map((r) => [r.phone, brandOf.get(r.phone), r.place, r.direction, india(r.at), r.margin, r.caughtAt === null ? 'missed' : india(r.caughtAt), r.caughtAt === null ? '' : Math.round((r.caughtAt - r.at) / 60_000), r.short ? 'yes' : 'no'].join(',')),
    ...extra.map((e) => [e.phone, brandOf.get(e.phone), e.place, e.direction, 'not in register', e.margin, india(e.at), '', ''].join(',')),
  ].join('\n');
  return { text: out.join('\n'), csv: `${csv}\n` };
}
