import { useMe, useStore } from '@/data/store';
import { audienceIds, roomsOf, studentsOf, type Audience, type BedStatus } from '@/data/warden';
import { useT, type TKey } from '@/i18n';
import { useNow } from '@/lib/format';
import { colors, type Tone } from '@/theme';
import { useFeedback, Chips, Section, Text } from '../ui';

/** The one hostel being worked in, by its warden or an admin. Only for screens wrapped in `forRoles({ warden })`. */
export function useDesk() {
  const { db, run } = useStore();
  const me = useMe();
  const now = useNow();
  const { toast } = useFeedback();
  const t = useT();
  const hostel = db.hostels.find((h) => h.id === me?.hostelId);
  if (!me || (me.role !== 'warden' && me.role !== 'admin') || !hostel) throw new Error('Warden screens need a staff role in one hostel');
  /** Shows a problem that has no field of its own on the screen. Returns true when the action worked. */
  const done = (problem: string | null, message?: TKey) => {
    if (problem) toast(t(problem === 'phoneInUse' ? 'recover.phoneTaken' : 'common.notAllowed'), 'danger');
    else if (message) toast(t(message));
    return !problem;
  };
  return { db, run, now, me, hostel, done };
}

export const BED_TONE: Record<BedStatus, Tone> = { vacant: 'success', reserved: 'info', occupied: 'neutral', blocked: 'danger' };

export function AudiencePicker({ value, onChange }: { value: Audience; onChange: (a: Audience) => void }) {
  const { db, hostel } = useDesk();
  const t = useT();
  const floors = [...new Set(roomsOf(db, hostel.id).map((r) => r.floor))].sort();
  const years = [...new Set(studentsOf(db, hostel.id).map((u) => u.student.year))].sort();
  const options: { value: string; label: string; audience: Audience }[] = [
    { value: 'all', label: t('audience.all'), audience: { kind: 'all' } },
    ...floors.map((floor) => ({ value: `f${floor}`, label: t('common.floor', { floor }), audience: { kind: 'floor' as const, floor } })),
    ...years.map((year) => ({ value: `y${year}`, label: t('common.year', { year }), audience: { kind: 'year' as const, year } })),
  ];
  const current = value.kind === 'all' ? 'all' : value.kind === 'floor' ? `f${value.floor}` : `y${value.year}`;
  return (
    <Section title={t('audience')}>
      <Chips value={current} options={options} onChange={(v) => onChange(options.find((o) => o.value === v)!.audience)} />
      <Text variant="small" color={colors.muted}>
        {t('audience.count', { count: audienceIds(db, hostel.id, value).length })}
      </Text>
    </Section>
  );
}
