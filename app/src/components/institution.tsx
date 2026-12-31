import { useMe, useStore } from '@/data/store';
import type { InstitutionStatus } from '@/data/types';
import { useT } from '@/i18n';
import { useNow } from '@/lib/format';
import type { Tone } from '@/theme';
import { Badge, type IconName } from './ui';

export const INSTITUTION_STATUSES: InstitutionStatus[] = ['pending', 'approved', 'suspended', 'rejected'];

const LOOK: Record<InstitutionStatus, { tone: Tone; icon: IconName }> = {
  pending: { tone: 'warning', icon: 'time-outline' },
  approved: { tone: 'success', icon: 'checkmark' },
  suspended: { tone: 'danger', icon: 'pause' },
  rejected: { tone: 'neutral', icon: 'close' },
};

export function InstitutionBadge({ status }: { status: InstitutionStatus }) {
  const t = useT();
  return <Badge label={t(`inst.${status}`)} {...LOOK[status]} />;
}

/** For the Hazir team's screens. They show counts, never student details. */
export function useTeam() {
  const { db, run } = useStore();
  const me = useMe();
  const now = useNow();
  if (me?.role !== 'platform') throw new Error('Platform screens need the platform role');
  return { db, run, me, now };
}
