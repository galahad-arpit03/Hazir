import { router } from 'expo-router';

import { useStore } from '@/data/store';
import type { PresenceStatus } from '@/data/types';
import { presenceCounts, STATUSES } from '@/data/warden';
import { useT } from '@/i18n';
import { StatusCounts } from '../warden/presence-parts';
import { Screen, Section } from '../ui';
import { NoHostels, useOffice } from './office';

/** Every hostel side by side, and the whole campus. Tapping a number opens that hostel's list. */
export function AllPresence() {
  const { db, now, hostels } = useOffice();
  const { switchContext } = useStore();
  const t = useT();
  if (!hostels.length) return <NoHostels title={t('nav.presence')} />;
  const counts = hostels.map((h) => presenceCounts(db, h.id, now));
  const total = Object.fromEntries(STATUSES.map((s) => [s, counts.reduce((sum, c) => sum + c[s], 0)])) as Record<PresenceStatus, number>;
  return (
    <Screen title={t('nav.presence')} subtitle={t('board.subtitle')} maxWidth={860}>
      <Section title={t('switch.all')}>
        <StatusCounts counts={total} />
      </Section>
      {hostels.map((h, i) => (
        <Section key={h.id} title={h.name}>
          <StatusCounts
            counts={counts[i]}
            onPick={(show) => {
              switchContext({ role: 'admin', hostelId: h.id });
              router.setParams({ show });
            }}
          />
        </Section>
      ))}
    </Screen>
  );
}
