import { useState } from 'react';

import { vacantBeds } from '@/data/warden';
import { useT } from '@/i18n';
import { colors } from '@/theme';
import { Button, Chips, Row, Stack, Text } from '../ui';
import { useDesk } from './desk';

export interface Bed {
  room: string;
  bed: string;
}

/** Vacant beds only, grouped by room. */
export function BedPicker({ value, onChange }: { value: Bed | null; onChange: (bed: Bed) => void }) {
  const { db, now, hostel } = useDesk();
  const t = useT();
  const beds = vacantBeds(db, hostel.id, now);
  const floors = [...new Set(beds.map((b) => b.floor))].sort();
  const [floor, setFloor] = useState(String(floors[0] ?? ''));
  const rooms = [...new Set(beds.filter((b) => String(b.floor) === floor).map((b) => b.room))];
  if (!beds.length) return <Text color={colors.muted}>{t('bed.noVacant')}</Text>;
  return (
    <Stack>
      {floors.length > 1 && <Chips value={floor} onChange={setFloor} options={floors.map((n) => ({ value: String(n), label: t('common.floor', { floor: n }) }))} />}
      {rooms.map((room) => (
        <Row key={room} wrap>
          <Text variant="bodyStrong" style={{ minWidth: 90 }}>
            {t('common.room', { room })}
          </Text>
          {beds
            .filter((b) => b.room === room)
            .map(({ bed }) => {
              const selected = value?.room === room && value.bed === bed;
              return <Button key={bed} label={bed} size="sm" variant={selected ? 'primary' : 'secondary'} accessibilityLabel={t('bed.title', { room, bed })} accessibilityRole="radio" aria-checked={selected} onPress={() => onChange({ room, bed })} />;
            })}
        </Row>
      ))}
    </Stack>
  );
}
