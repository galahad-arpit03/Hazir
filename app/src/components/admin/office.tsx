import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useMe, useStore } from '@/data/store';
import { useT, type TKey } from '@/i18n';
import { useFormat, useNow } from '@/lib/format';
import { Button, Card, Chips, EmptyState, Row, Screen, Text, useFeedback } from '../ui';

/** The admin's institution and the hostels in view. Only for screens wrapped in `forRoles({ admin })`. */
export function useOffice() {
  const { db, run } = useStore();
  const me = useMe();
  const now = useNow();
  const { toast } = useFeedback();
  const t = useT();
  if (me?.role !== 'admin' || !me.institution) throw new Error('Admin screens need the admin role');
  /** Shows a problem that has no field of its own on the screen. Returns true when the action worked. */
  const done = (problem: string | null, message?: TKey) => {
    if (problem) toast(t(problem === 'phoneInUse' ? 'recover.phoneTaken' : 'common.notAllowed'), 'danger');
    else if (message) toast(t(message));
    return !problem;
  };
  const allHostels = db.hostels.filter((h) => h.institutionId === me.institution!.id);
  return { db, run, now, me, institution: me.institution, hostels: me.hostels, allHostels, done };
}

/** For set-up pages about one hostel: `?hostel=` in the address, or the hostel in view, or the first. */
export function useChosenHostel() {
  const office = useOffice();
  const params = useLocalSearchParams<{ hostel?: string }>();
  const hostel = office.hostels.find((h) => h.id === params.hostel) ?? office.hostels[0];
  return { ...office, hostel };
}

export function HostelChips({ value }: { value: string }) {
  const { hostels } = useOffice();
  if (hostels.length < 2) return null;
  return <Chips value={value} onChange={(hostel) => router.setParams({ hostel })} options={hostels.map((h) => ({ value: h.id, label: h.name }))} />;
}

/** Set-up pages need a hostel first. */
export function NoHostels({ title }: { title: string }) {
  const t = useT();
  return (
    <Screen title={title} back="/home" maxWidth={720}>
      <Card>
        <EmptyState icon="business-outline" title={t('hostel.none')} message={t('hostel.noneHint')} action={<Button label={t('hostel.new')} onPress={() => router.push('/hostels')} />} />
      </Card>
    </Screen>
  );
}

/** Tick buttons for the days of the week; 0 is Sunday. */
export function NightPicker({ value, onChange, label }: { value: number[]; onChange: (nights: number[]) => void; label: string }) {
  const f = useFormat();
  return (
    <View style={{ gap: 6 }}>
      <Text variant="smallStrong">{label}</Text>
      <Row wrap gap={6}>
        {[1, 2, 3, 4, 5, 6, 0].map((n) => {
          const on = value.includes(n);
          // 4 January 2026 was a Sunday.
          return <Button key={n} label={f.weekday(`2026-01-0${4 + n}`)} size="sm" variant={on ? 'primary' : 'secondary'} accessibilityLabel={`${label}: ${f.weekday(`2026-01-0${4 + n}`)}`} accessibilityRole="checkbox" aria-checked={on} onPress={() => onChange(on ? value.filter((x) => x !== n) : [...value, n])} />;
        })}
      </Row>
    </View>
  );
}

/** Several hostels ticked at once. */
export function HostelPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { allHostels } = useOffice();
  return (
    <Row wrap>
      {allHostels.map((h) => {
        const on = value.includes(h.id);
        return <Button key={h.id} label={h.name} size="sm" icon={on ? 'checkmark' : undefined} variant={on ? 'primary' : 'secondary'} accessibilityRole="checkbox" aria-checked={on} onPress={() => onChange(on ? value.filter((x) => x !== h.id) : [...value, h.id])} />;
      })}
    </Row>
  );
}
