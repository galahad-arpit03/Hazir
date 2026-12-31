import { router } from 'expo-router';

import { forRoles } from '@/components/roles';
import { LeaveBadge, useLeaveType, useStudent } from '@/components/student';
import { Button, Card, EmptyState, Row, Screen, Stack, Text, useFeedback } from '@/components/ui';
import { LeaveApprovals } from '@/components/warden/leave';
import { canCancelLeave, cancelLeave, leaveState } from '@/data/student';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors, space } from '@/theme';

function MyLeaves() {
  const { db, run, id, now } = useStudent();
  const { confirm, toast } = useFeedback();
  const t = useT();
  const f = useFormat();
  const leaveType = useLeaveType();
  const leaves = db.leaves.filter((l) => l.userId === id).sort((a, b) => b.from.localeCompare(a.from));

  const cancel = async (leaveId: string) => {
    if (!(await confirm({ title: t('leave.cancel'), message: t('leave.cancelMessage'), confirmLabel: t('leave.cancel'), cancelLabel: t('leave.keep'), destructive: true }))) return;
    if (run(cancelLeave, leaveId)) toast(t('common.notAllowed'), 'danger');
    else toast(t('leave.cancelled'));
  };

  return (
    <Screen title={t('nav.leave')} maxWidth={720} actions={<Button label={t('leave.new')} icon="add" size="sm" onPress={() => router.push('/leave/new')} />}>
      {leaves.length === 0 && (
        <Card>
          <EmptyState icon="airplane-outline" title={t('leave.empty')} />
        </Card>
      )}
      {leaves.map((l) => (
        <Card key={l.id}>
          <Stack gap={space.sm}>
            <Row justify="space-between">
              <Text variant="h3" color={colors.ink}>
                {leaveType(l)}
              </Text>
              <LeaveBadge state={leaveState(db, l, now)} />
            </Row>
            <Text>
              {l.from === l.to ? f.day(l.from) : `${f.day(l.from)} – ${f.day(l.to)}`}
              {l.returnTime ? `, ${t('leave.returnTime')} ${f.clock(l.returnTime)}` : ''}
            </Text>
            <Text variant="small" color={colors.muted}>
              {l.destination} · {l.reason}
            </Text>
            {l.guardian === 'waiting' && l.status === 'requested' && (
              <Text variant="smallStrong" color={colors.warning}>
                {t('leave.guardianWaiting')}
              </Text>
            )}
            {l.wardenAgreed && l.status === 'requested' && <Text variant="small">{t('leave.adminNext', { name: l.wardenAgreed })}</Text>}
            {l.decidedBy && (
              <Text variant="small" color={colors.muted}>
                {t('leave.decidedBy', { name: l.decidedBy })}
                {l.note ? `: ${l.note}` : ''}
              </Text>
            )}
            {canCancelLeave(l, now) && <Button label={t('leave.cancel')} size="sm" variant="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => cancel(l.id)} />}
          </Stack>
        </Card>
      ))}
    </Screen>
  );
}

export default forRoles({ student: MyLeaves, warden: LeaveApprovals });
