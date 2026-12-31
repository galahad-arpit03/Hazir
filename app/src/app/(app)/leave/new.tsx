import { router } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { useStudent } from '@/components/student';
import { Banner, Button, Card, Chips, DateField, Field, Row, Screen, Section, Stack, Text, useFeedback } from '@/components/ui';
import { requestLeave, type LeaveProblem } from '@/data/student';
import { LEAVE_TYPES, type LeaveInput } from '@/data/types';
import { useT } from '@/i18n';
import { addDays, dayOf } from '@/lib/dates';
import { useFormat } from '@/lib/format';
import { colors } from '@/theme';

function RequestLeave() {
  const { run, user, hostel, now } = useStudent();
  const { toast } = useFeedback();
  const t = useT();
  const f = useFormat();
  const today = dayOf(now);
  const [input, setInput] = useState<LeaveInput>({ type: 'nightOut', from: today, to: addDays(today, 1), returnTime: '23:00', destination: '', reason: '', contact: user.phone });
  const [problem, setProblem] = useState<LeaveProblem | null>(null);
  const set = (change: Partial<LeaveInput>) => {
    setInput((old) => {
      const next = { ...old, ...change };
      if (next.type === 'lateReturn' || next.to < next.from) next.to = next.from;
      return next;
    });
    setProblem(null);
  };
  const errorFor = (p: LeaveProblem) => (problem === p ? t(`leave.problem.${p}`) : undefined);
  const late = input.type === 'lateReturn';

  const submit = () => {
    const found = run(requestLeave, input);
    if (found) return setProblem(found);
    toast(t('leave.sent'));
    router.dismissTo('/leave');
  };

  return (
    <Screen title={t('leave.new')} back="/leave" maxWidth={720}>
      <Section title={t('leave.type')}>
        <Chips value={input.type} onChange={(type) => set({ type })} options={LEAVE_TYPES.map((value) => ({ value, label: t(`leave.type.${value}`) }))} />
      </Section>
      <Card>
        <Stack>
          <Row wrap align="flex-start">
            <DateField label={t(late ? 'leave.day' : 'leave.from')} value={input.from} min={today} onChange={(from) => set({ from })} />
            {!late && <DateField label={t('leave.to')} value={input.to} min={input.from} onChange={(to) => set({ to })} />}
          </Row>
          {late ? (
            <Field label={t('leave.returnTime')} value={input.returnTime} onChangeText={(returnTime) => set({ returnTime })} hint={t('leave.returnTimeHint')} error={errorFor('time')} maxLength={5} />
          ) : (
            <Text variant="small" color={colors.muted}>
              {t('leave.backBy', { time: f.clock(hostel.curfew) })}
            </Text>
          )}
          {(problem === 'dates' || problem === 'past' || problem === 'overlap') && <Banner tone="danger" icon="alert-circle-outline" title={t(`leave.problem.${problem}`)} />}
          <Field label={t('leave.destination')} value={input.destination} onChangeText={(destination) => set({ destination })} error={errorFor('destination')} />
          <Field label={t('leave.reason')} value={input.reason} onChangeText={(reason) => set({ reason })} error={errorFor('reason')} multiline />
          <Field label={t('leave.contact')} value={input.contact} onChangeText={(contact) => set({ contact })} error={errorFor('contact')} keyboardType="phone-pad" />
        </Stack>
      </Card>
      {user.student?.under18 && <Banner tone="warning" icon="people-outline" title={t('leave.guardian')} />}
      <Button label={t('leave.submit')} size="lg" onPress={submit} />
    </Screen>
  );
}

export default forRoles({ student: RequestLeave });
