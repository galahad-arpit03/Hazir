import type { Entry } from '@/device/store';
import type { Zone } from '@/rules/zones';

export const zoneName = (z: Zone | null) => (z === 'hostel' ? 'In hostel' : z === 'campus' ? 'In campus' : z === 'out' ? 'Out' : 'Not sure yet');

export function ago(at: number, now: number) {
  const min = Math.max(0, Math.round((now - at) / 60_000));
  return min < 1 ? 'just now' : min < 60 ? `${min} min ago` : `${Math.floor(min / 60)} h ${min % 60} min ago`;
}

const metres = (d: unknown) => (d === 0 ? 'inside' : Number(d) >= 2000 ? '2 km or more away' : `${d} m outside`);
const sources: Record<string, string> = { start: 'at the start', circle: 'after a crossing', second: 'second check', check: 'regular check' };

export function describe({ kind, data: d }: Entry): string {
  switch (kind) {
    case 'start': return 'Recording started';
    case 'stop': return 'Recording stopped';
    case 'open': return 'App opened';
    case 'restart': return 'Phone was restarted';
    case 'circle': return `Circle ${d.id}: ${d.side === 'in' ? 'entered' : 'left'}${d.first ? ' (first report)' : ''}`;
    case 'look': return `Hostel: ${metres(d.hostel)}${d.campus === null ? '' : `. Campus: ${metres(d.campus)}`}. Within ${d.accuracy} m (${sources[String(d.source)]})${d.mocked ? '. FAKE location' : ''}`;
    case 'nolook': return `No position: ${d.why}`;
    case 'change': return `${zoneName(d.to as Zone)}, with a ${d.margin} m margin`;
    case 'state': return `Settings: location ${d.switchedOn ? 'on' : 'OFF'}${d.network === false ? ', accuracy service OFF' : ''}, all the time ${d.always ? 'yes' : 'NO'}, battery limit ${d.batteryLimited ? 'on' : 'off'}`;
    case 'error': return `Problem (${d.in}): ${d.why}`;
  }
}
