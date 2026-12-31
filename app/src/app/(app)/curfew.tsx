import { router } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/roles';
import { PRESENCE_LOOK } from '@/components/student';
import { useDesk } from '@/components/warden/desk';
import { Badge, Banner, Button, Card, EmptyState, Field, List, ListItem, Row, Screen, Section, Sheet, Stack, Text, useFeedback } from '@/components/ui';
import { curfewAt, isNight, nightOf, presenceOf } from '@/data/student';
import { curfewList, listOpensAt, recordRollCall, residentsOf, startRandomCheck, tonight } from '@/data/warden';
import type { RollResult, User } from '@/data/types';
import { useT, type TKey } from '@/i18n';
import { editing } from '@/lib/editing';
import { useFormat } from '@/lib/format';
import { call } from '@/lib/phone';
import { colors } from '@/theme';

const RESULT_TONE = { seen: 'success', late: 'warning', notReachable: 'danger', notFound: 'danger' } as const;

function Curfew() {
  const { db, run, now, me, hostel, done } = useDesk();
  const { confirm, toast } = useFeedback();
  const t = useT();
  const f = useFormat();
  const [lateFor, setLateFor] = useState<User | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const roll = tonight(db, hostel.id, now);
  const night = isNight(hostel, now);
  const opens = listOpensAt(hostel, now);
  const residents = residentsOf(db, hostel.id);
  // "Not found" still needs a call, so the student stays on the list until there is an answer.
  const answered = (id: string) => roll.entries[id] && roll.entries[id].result !== 'notFound';
  const list = curfewList(db, hostel, now).filter((r) => !answered(r.user.id));
  const random = residents.filter((u) => roll.random.includes(u.id) && !roll.entries[u.id]);
  const recorded = residents.filter((u) => roll.entries[u.id]);

  const record = async (user: User, result: RollResult) => {
    if (result === 'late') {
      setReason('');
      setError('');
      return setLateFor(user);
    }
    if (result === 'notReachable' && !(await confirm({ title: `${user.name}: ${t('curfew.result.notReachable')}`, message: t('curfew.notReachableMessage'), confirmLabel: t('curfew.result.notReachable'), destructive: true }))) return;
    done(run(recordRollCall, user.id, result), 'common.saved');
  };
  const saveLate = () => {
    if (run(recordRollCall, lateFor!.id, 'late', reason) === 'reason') return setError(t('common.reasonNeeded'));
    setLateFor(null);
    toast(t('common.saved'));
  };

  return (
    <Screen title={t('nav.curfew')} back={me.role === 'admin' && '/home'} subtitle={hostel.curfewOff ? undefined : t(`curfew.zone.${hostel.curfewZone}`, { time: f.clock(curfewAt(hostel, nightOf(now))) })} maxWidth={860}>
      {hostel.curfewOff && <Banner tone="neutral" icon="moon-outline" title={t('curfew.off')} />}
      {!night && !hostel.curfewOff && <Banner tone="info" icon="time-outline" title={t('curfew.preview')} />}
      {night && !hostel.curfewOff && now < opens && <Banner tone="warning" icon="hourglass-outline" title={t('curfew.grace', { time: f.time(opens) })} />}

      <Section title={`${t('curfew.listTitle')} (${list.length})`}>
        {list.length === 0 && (
          <Card>
            <EmptyState icon="checkmark-done-outline" title={t('curfew.clear')} />
          </Card>
        )}
        {list.map(({ user, status, event }) => (
          <Card key={user.id}>
            <Stack>
              <Row justify="space-between">
                <Text variant="h3" color={colors.ink} style={{ flexShrink: 1 }} onPress={() => router.push(`/students/${user.id}`)}>
                  {user.room} · {user.name}
                </Text>
                <Badge label={t(`presence.${status}`)} tone={PRESENCE_LOOK[status].tone} />
              </Row>
              <Text variant="small" color={colors.muted}>
                {event ? f.when(event.at) : t('student.locationOff')}
              </Text>
              <Row wrap>
                <Button label={t('common.call')} icon="call-outline" size="sm" variant="soft" onPress={() => call(user.phone)} />
                <Button label={t('curfew.callGuardian')} size="sm" variant="ghost" onPress={() => call(user.student.guardian.phone)} />
              </Row>
              <Row wrap>
                {(['seen', 'late', 'notReachable'] as const).map((result) => (
                  <Button key={result} label={t(`curfew.result.${result}`)} size="sm" variant="secondary" disabled={!night} onPress={() => record(user, result)} />
                ))}
              </Row>
            </Stack>
          </Card>
        ))}
      </Section>

      <Section title={t('curfew.random')}>
        <Card>
          <Stack>
            <Text variant="small">{t('curfew.randomHint')}</Text>
            {roll.random.length === 0 && (
              <Button
                label={t('curfew.randomStart')}
                variant="secondary"
                style={{ alignSelf: 'flex-start' }}
                onPress={() => {
                  const problem = run(startRandomCheck);
                  if (problem) toast(t(`curfew.random.${problem}` as TKey), 'info');
                }}
              />
            )}
            {roll.random.length > 0 && random.length === 0 && <Text color={colors.muted}>{t('curfew.random.done')}</Text>}
            {random.map((user) => (
              <Row key={user.id} wrap justify="space-between">
                <Text variant="bodyStrong">
                  {user.room} · {user.name}
                </Text>
                <Row>
                  <Button label={t('curfew.result.seen')} size="sm" onPress={() => record(user, 'seen')} />
                  <Button label={t('curfew.result.notFound')} size="sm" variant="secondary" onPress={() => record(user, 'notFound')} />
                </Row>
              </Row>
            ))}
          </Stack>
        </Card>
      </Section>

      {recorded.length > 0 && (
        <Section title={t('curfew.done')}>
          <List>
            {recorded.map((u, i) => {
              const e = roll.entries[u.id];
              return (
                <ListItem
                  key={u.id}
                  title={`${u.room} · ${u.name}`}
                  subtitle={[f.when(e.at), t('common.by', { name: e.by }), e.note, t(`presence.${presenceOf(db, u.id, now).status}`)].filter(Boolean).join(' · ')}
                  right={<Badge label={t(`curfew.result.${e.result}`)} tone={RESULT_TONE[e.result]} />}
                  last={i === recorded.length - 1}
                />
              );
            })}
          </List>
        </Section>
      )}
      <Sheet visible={!!lateFor} onClose={() => setLateFor(null)} title={lateFor?.name ?? ''}>
        <Field label={t('curfew.lateReason')} value={reason} onChangeText={editing(() => setError(''))(setReason)} error={error} />
        <Button label={t('common.save')} onPress={saveLate} />
      </Sheet>
    </Screen>
  );
}

export default forRoles({ warden: Curfew });
