import { router } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/roles';
import { AudiencePicker, useDesk } from '@/components/warden/desk';
import { Banner, Button, Card, Chips, DateField, Field, Row, Screen, Section, Stack, Toggle } from '@/components/ui';
import { pollOpen } from '@/data/student';
import { callMeeting, type Audience, type MeetingProblem } from '@/data/warden';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';
import { addDays, dayOf } from '@/lib/dates';

function NewMeetingScreen() {
  const { db, run, now, me, hostel, done } = useDesk();
  const t = useT();
  const [title, setTitle] = useState('');
  const [agenda, setAgenda] = useState(['']);
  const [place, setPlace] = useState('');
  const [day, setDay] = useState(addDays(dayOf(now), 1));
  const [start, setStart] = useState('18:00');
  const [end, setEnd] = useState('19:00');
  const [audience, setAudience] = useState<Audience>({ kind: 'all' });
  const [wardens, setWardens] = useState(false);
  const [pollId, setPollId] = useState('');
  const [problem, setProblem] = useState<MeetingProblem | null>(null);
  const errorFor = (p: MeetingProblem) => (problem === p ? t(`meet.problem.${p}`) : undefined);
  const polls = db.polls.filter((p) => p.hostelId === hostel.id && !p.cancelled && pollOpen(p, now));

  const edit = editing(() => setProblem(null));

  const submit = () => {
    const found = run(callMeeting, { title, agenda, place, day, start, end, audience: wardens ? { kind: 'wardens' } : audience, pollId: pollId || undefined });
    setProblem(found);
    if (!found && done(null, 'meet.called')) router.dismissTo('/meetings');
  };

  return (
    <Screen title={t('meet.new')} back="/meetings" maxWidth={720}>
      <Card>
        <Stack>
          <Field label={t('meet.title')} value={title} onChangeText={edit(setTitle)} error={errorFor('title')} />
          {agenda.map((a, i) => (
            <Field key={i} label={t('meet.agendaItem', { n: i + 1 })} value={a} onChangeText={edit((v: string) => setAgenda((old) => old.map((x, n) => (n === i ? v : x))))} error={i === 0 ? errorFor('agenda') : undefined} />
          ))}
          <Button label={t('meet.addItem')} icon="add" size="sm" variant="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => setAgenda((old) => [...old, ''])} />
          <Field label={t('meet.place')} value={place} onChangeText={edit(setPlace)} error={errorFor('place')} />
          <DateField label={t('leave.day')} value={day} min={dayOf(now)} onChange={edit(setDay)} />
          <Row align="flex-start">
            <Stack style={{ flex: 1 }}>
              <Field label={t('meet.start')} value={start} onChangeText={edit(setStart)} maxLength={5} />
            </Stack>
            <Stack style={{ flex: 1 }}>
              <Field label={t('meet.end')} value={end} onChangeText={edit(setEnd)} maxLength={5} />
            </Stack>
          </Row>
          {problem === 'time' && <Banner tone="danger" icon="alert-circle-outline" title={t('meet.problem.time')} />}
        </Stack>
      </Card>
      {me.role === 'admin' && (
        <Card>
          <Toggle label={t('meet.wardensOnly')} description={t('meet.wardensHint')} value={wardens} onChange={edit(setWardens)} />
        </Card>
      )}
      {!wardens && <AudiencePicker value={audience} onChange={edit(setAudience)} />}
      {problem === 'audience' && <Banner tone="danger" icon="alert-circle-outline" title={t('meet.problem.audience')} />}
      {polls.length > 0 && !wardens && (
        <Section title={t('meet.vote')}>
          <Chips value={pollId} onChange={setPollId} options={[{ value: '', label: t('meet.noVote') }, ...polls.map((p) => ({ value: p.id, label: p.question }))]} />
        </Section>
      )}
      <Button label={t('meet.new')} size="lg" onPress={submit} />
    </Screen>
  );
}

export default forRoles({ warden: NewMeetingScreen });
