import { hostelOf } from '@/data/student';
import { useMe, useStore } from '@/data/store';
import type { ComplaintStatus, LeaveInput, PresenceEvent, PresenceStatus } from '@/data/types';
import type { LeaveState } from '@/data/student';
import { useT } from '@/i18n';
import { useFormat, useNow } from '@/lib/format';
import type { Tone } from '@/theme';
import { Badge, type IconName } from './ui';

/** The signed-in student and their hostel. Only for screens wrapped in `forRoles({ student })`. */
export function useStudent() {
  const { db, run } = useStore();
  const me = useMe();
  const now = useNow();
  if (me?.role !== 'student') throw new Error('Student screens need the student role');
  return { db, run, now, me, user: me.user, id: me.user.id, hostel: hostelOf(db, me.user.id) };
}

export const PRESENCE_LOOK: Record<PresenceStatus, { icon: IconName; tone: Tone }> = {
  hostel: { icon: 'home', tone: 'success' },
  campus: { icon: 'school', tone: 'info' },
  out: { icon: 'walk', tone: 'warning' },
  leave: { icon: 'airplane', tone: 'violet' },
  unconfirmed: { icon: 'help-circle', tone: 'neutral' },
};

const LEAVE_TONE: Record<LeaveState, Tone> = {
  requested: 'warning',
  approved: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
  out: 'violet',
  returned: 'neutral',
  overdue: 'danger',
};

export function LeaveBadge({ state }: { state: LeaveState }) {
  const t = useT();
  return <Badge label={t(`leave.state.${state}`)} tone={LEAVE_TONE[state]} />;
}

const COMPLAINT_TONE: Record<ComplaintStatus, Tone> = {
  new: 'info',
  seen: 'info',
  inProgress: 'warning',
  fixed: 'success',
  closed: 'neutral',
  reopened: 'danger',
};

export function ComplaintBadge({ status }: { status: ComplaintStatus }) {
  const t = useT();
  return <Badge label={t(`complaint.status.${status}`)} tone={COMPLAINT_TONE[status]} />;
}

/** "Today, 6:42 pm · by your phone", plus who corrected it and why. */
export function useEventLine() {
  const t = useT();
  const f = useFormat();
  return (e: PresenceEvent) => [f.when(e.at), t(`source.${e.source}`), e.by, e.note].filter(Boolean).join(' · ');
}

/** A type the admin added is shown as they wrote it. */
export function useLeaveType() {
  const t = useT();
  return (l: Pick<LeaveInput, 'type' | 'typeName'>) => (l.type === 'other' ? (l.typeName ?? '') : t(`leave.type.${l.type}`));
}
