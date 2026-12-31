import { useState } from 'react';

import { isLongLeave, leaveState } from '@/data/student';
import type { Leave } from '@/data/types';
import { confirmGuardian, decideLeave, type DecideProblem } from '@/data/warden';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { call } from '@/lib/phone';
import { colors } from '@/theme';
import { LeaveBadge, useLeaveType } from '../student';
import { Badge, Banner, Button, Card, EmptyState, Field, Row, Screen, Segmented, Stack, Text } from '../ui';
import { useDesk } from './desk';

export function LeaveApprovals() {
  const { db, now, me, hostel } = useDesk();
  const t = useT();
  const [tab, setTab] = useState<'waiting' | 'out' | 'decided'>('waiting');
  const all = db.leaves.filter((l) => l.hostelId === hostel.id).map((l) => ({ l, state: leaveState(db, l, now) }));
  const groups = {
    waiting: all.filter((x) => x.state === 'requested').sort((a, b) => a.l.from.localeCompare(b.l.from)),
    // Overdue students first.
    out: all.filter((x) => x.state === 'out' || x.state === 'overdue').sort((a, b) => b.state.localeCompare(a.state) || a.l.to.localeCompare(b.l.to)),
    decided: all.filter((x) => !['requested', 'out', 'overdue'].includes(x.state)).sort((a, b) => b.l.from.localeCompare(a.l.from)),
  };
  return (
    <Screen title={t('nav.leave')} back={me.role === 'admin' && '/home'} maxWidth={860}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'waiting', label: t('desk.leave.waiting'), count: groups.waiting.length },
          { value: 'out', label: t('presence.out'), count: groups.out.length },
          { value: 'decided', label: t('desk.leave.decided') },
        ]}
      />
      {groups[tab].length === 0 && (
        <Card>
          <EmptyState icon="airplane-outline" title={t('common.nothing')} />
        </Card>
      )}
      {groups[tab].map(({ l }) => (
        <LeaveCard key={l.id} leave={l} />
      ))}
    </Screen>
  );
}

function LeaveCard({ leave: l }: { leave: Leave }) {
  const { db, run, now, me, done } = useDesk();
  const leaveType = useLeaveType();
  const t = useT();
  const f = useFormat();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<DecideProblem | null>(null);
  const user = db.users.find((u) => u.id === l.userId);
  const guardian = user?.student?.guardian;
  const state = leaveState(db, l, now);
  const toAdmin = me.role === 'warden' && isLongLeave(db, l);
  const decide = (approve: boolean) => {
    const found = run(decideLeave, l.id, approve, approve ? '' : note);
    if (found) return setProblem(found);
    done(null, !approve ? 'leave.state.rejected' : toAdmin ? 'desk.leave.sentToAdmin' : 'leave.state.approved');
  };

  return (
    <Card>
      <Stack>
        <Row justify="space-between">
          <Text variant="h3" color={colors.ink} style={{ flexShrink: 1 }}>
            {user?.room} · {user?.name}
          </Text>
          <LeaveBadge state={state} />
        </Row>
        <Text>
          {leaveType(l)}: {l.from === l.to ? f.day(l.from) : `${f.day(l.from)} – ${f.day(l.to)}`}
          {l.returnTime ? `, ${t('leave.returnTime')} ${f.clock(l.returnTime)}` : ''}
        </Text>
        <Text>
          {l.destination} · {l.reason}
        </Text>
        <Text variant="small" color={colors.muted}>
          {t('desk.leave.contact', { phone: l.contact })}
        </Text>
        {l.guardian === 'confirmed' && <Badge label={t('desk.leave.guardianDone')} tone="success" icon="checkmark" />}
        {l.decidedBy && (
          <Text variant="small" color={colors.muted}>
            {t('leave.decidedBy', { name: l.decidedBy })}
            {l.note ? `: ${l.note}` : ''}
          </Text>
        )}
        {(state === 'overdue' || state === 'out') && user && (
          <Row wrap>
            <Button label={t('common.call')} icon="call-outline" size="sm" onPress={() => call(user.phone)} />
            {guardian && <Button label={t('curfew.callGuardian')} size="sm" variant="secondary" onPress={() => call(guardian.phone)} />}
          </Row>
        )}
        {l.wardenAgreed && state === 'requested' && <Badge label={t('desk.leave.agreed', { name: l.wardenAgreed })} tone="info" icon="checkmark" />}
        {state === 'requested' && l.wardenAgreed && me.role === 'warden' && <Text variant="small">{t('desk.leave.adminNext')}</Text>}
        {state === 'requested' && !(l.wardenAgreed && me.role === 'warden') && (
          <>
            {toAdmin && <Text variant="small">{t('desk.leave.long')}</Text>}
            {l.guardian === 'waiting' && guardian && (
              <>
                <Banner tone="warning" icon="people-outline" title={t('desk.leave.guardianAsk', { name: `${guardian.name}, ${guardian.phone}` })} />
                <Row wrap>
                  <Button label={t('curfew.callGuardian')} icon="call-outline" size="sm" variant="secondary" onPress={() => call(guardian.phone)} />
                  <Button label={t('desk.leave.guardianYes')} size="sm" onPress={() => done(run(confirmGuardian, l.id), 'common.saved')} />
                </Row>
              </>
            )}
            {problem === 'past' && <Banner tone="danger" icon="alert-circle-outline" title={t('desk.leave.past')} />}
            {rejecting && (
              <Field
                label={t('desk.leave.rejectNote')}
                value={note}
                onChangeText={(v) => {
                  setNote(v);
                  setProblem(null);
                }}
                error={problem === 'note' ? t('common.reasonNeeded') : undefined}
              />
            )}
            <Row wrap>
              {!rejecting && <Button label={t('common.approve')} disabled={l.guardian === 'waiting'} onPress={() => decide(true)} />}
              <Button label={t('common.reject')} variant={rejecting ? 'danger' : 'secondary'} onPress={() => (rejecting ? decide(false) : setRejecting(true))} />
              {rejecting && <Button label={t('common.cancel')} variant="ghost" onPress={() => setRejecting(false)} />}
            </Row>
          </>
        )}
      </Stack>
    </Card>
  );
}
