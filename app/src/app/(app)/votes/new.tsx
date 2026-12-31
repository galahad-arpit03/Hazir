import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { AudiencePicker, useDesk } from '@/components/warden/desk';
import { Banner, Button, Card, Chips, DateField, Field, Row, Screen, Section, Stack, Toggle } from '@/components/ui';
import { openPoll, type Audience, type PollProblem } from '@/data/warden';
import type { Poll } from '@/data/types';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';
import { addDays, dayOf } from '@/lib/dates';

function NewVote() {
  const { topic: topicId } = useLocalSearchParams<{ topic?: string }>();
  const { db, run, now, hostel, done } = useDesk();
  const t = useT();
  const topic = db.topics.find((x) => x.id === topicId && x.hostelId === hostel.id && !x.pollId);
  const [question, setQuestion] = useState(topic?.text ?? '');
  const [type, setType] = useState<Poll['type']>(topic ? 'yesNo' : 'single');
  const [options, setOptions] = useState(['', '']);
  const [secret, setSecret] = useState(true);
  const [live, setLive] = useState(false);
  const [binding, setBinding] = useState(true);
  const [turnout, setTurnout] = useState('');
  const [closesOn, setClosesOn] = useState(addDays(dayOf(now), 2));
  const [closesTime, setClosesTime] = useState('20:00');
  const [audience, setAudience] = useState<Audience>({ kind: 'all' });
  const [problem, setProblem] = useState<PollProblem | null>(null);
  const errorFor = (p: PollProblem) => (problem === p ? t(`poll.problem.${p}`) : undefined);

  const edit = editing(() => setProblem(null));

  const submit = () => {
    const found = run(openPoll, { question, type, options, secret, results: live ? 'live' : 'afterClose', minTurnout: turnout.trim() ? Number(turnout) : undefined, binding, closesOn, closesTime, audience, topicId: topic?.id });
    setProblem(found);
    if (!found && done(null, 'poll.opened')) router.dismissTo('/votes');
  };

  return (
    <Screen title={t('poll.new')} back="/votes" maxWidth={720}>
      <Card>
        <Stack>
          <Field label={t('poll.question')} value={question} onChangeText={edit(setQuestion)} error={errorFor('question')} />
          <Section title={t('poll.type')}>
            <Chips value={type} onChange={edit(setType)} options={(['single', 'multiple', 'yesNo'] as const).map((value) => ({ value, label: t(`poll.type.${value}`) }))} />
          </Section>
          {type !== 'yesNo' && (
            <>
              {options.map((o, i) => (
                <Field key={i} label={t('poll.option', { n: i + 1 })} value={o} onChangeText={edit((v: string) => setOptions((old) => old.map((x, n) => (n === i ? v : x))))} />
              ))}
              {problem === 'options' && <Banner tone="danger" icon="alert-circle-outline" title={t('poll.problem.options')} />}
              {options.length < 8 && <Button label={t('poll.addOption')} icon="add" size="sm" variant="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => setOptions((old) => [...old, ''])} />}
            </>
          )}
        </Stack>
      </Card>
      <AudiencePicker value={audience} onChange={edit(setAudience)} />
      <Card>
        <Toggle label={t('poll.secret')} description={t('poll.secretHint')} value={secret} onChange={edit(setSecret)} />
        <Toggle label={t('poll.live')} value={live} onChange={setLive} />
        <Toggle label={t('poll.binding')} description={t('poll.bindingHint')} value={binding} onChange={setBinding} />
        <Stack>
          <Field label={t('poll.turnout')} value={turnout} onChangeText={edit(setTurnout)} keyboardType="number-pad" maxLength={3} error={errorFor('turnout')} />
          <Row wrap align="flex-start">
            <DateField label={t('poll.closesOn')} value={closesOn} min={dayOf(now)} onChange={edit(setClosesOn)} />
            <Stack style={{ flex: 1, minWidth: 140 }}>
              <Field label={t('common.time')} value={closesTime} onChangeText={edit(setClosesTime)} maxLength={5} />
            </Stack>
          </Row>
        </Stack>
      </Card>
      {(problem === 'closes' || problem === 'audience' || problem === 'tooFewForSecret') && <Banner tone="danger" icon="alert-circle-outline" title={t(`poll.problem.${problem}`)} />}
      <Banner tone="neutral" icon="lock-closed-outline" title={t('poll.fixed')} />
      <Button label={t('poll.new')} size="lg" onPress={submit} />
    </Screen>
  );
}

export default forRoles({ warden: NewVote });
