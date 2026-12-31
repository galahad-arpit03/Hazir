import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { complaintStatus } from '@/data/student';
import { assignComplaint, isLate, markFixed, markSeen } from '@/data/warden';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';
import { addDays, dayOf } from '@/lib/dates';
import { useFormat } from '@/lib/format';
import { call } from '@/lib/phone';
import { MissingPage } from '../missing-page';
import { Photos } from '../photos';
import { ComplaintBadge } from '../student';
import { Badge, Banner, Button, Card, Chips, DateField, Field, KeyValue, List, ListItem, Screen, Section, Stack, Text } from '../ui';
import { useDesk } from './desk';

export function WardenComplaint() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, run, now, hostel, done } = useDesk();
  const t = useT();
  const f = useFormat();
  const c = db.complaints.find((x) => x.id === id && x.hostelId === hostel.id);
  const [who, setWho] = useState(c?.assignee ?? '');
  const [expected, setExpected] = useState(addDays(dayOf(now), 1));
  const [whoError, setWhoError] = useState(false);
  const [note, setNote] = useState('');

  // Opening a new complaint is what "Seen" means.
  const isNew = c?.status === 'new';
  useEffect(() => {
    if (isNew) run(markSeen, id);
    // `run` changes with every update; only a new complaint matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew, id]);

  if (!c) return <MissingPage />;
  const status = complaintStatus(c, now);
  const open = status !== 'fixed' && status !== 'closed';
  const student = db.users.find((u) => u.id === c.userId);
  const pickWho = editing(() => setWhoError(false))(setWho);
  const assign = () => {
    const problem = run(assignComplaint, id, who, expected);
    if (problem === 'assignee') return setWhoError(true);
    done(problem, 'common.saved');
  };

  return (
    <Screen title={t(`complaint.cat.${c.category}`)} back="/complaints" maxWidth={860} actions={<ComplaintBadge status={status} />}>
      {isLate(db, c, now) && <Badge label={t('desk.complaint.late')} tone="danger" icon="alert" />}
      <Card>
        <Stack>
          <Text>{c.text}</Text>
          <Photos photos={c.photos} />
          <Stack gap={0}>
            <KeyValue label={t('complaint.where')} value={c.shared ? t('complaint.inShared') : t('common.room', { room: c.room })} />
            <KeyValue label={t('role.student')} value={student ? <Button label={`${student.name}, ${c.room}`} icon="call-outline" size="sm" variant="ghost" onPress={() => call(student.phone)} /> : '–'} />
            <KeyValue label={t('complaint.raised')} value={f.when(c.createdAt)} />
            {c.assignee && <KeyValue label={t('complaint.assignee')} value={c.assignee} />}
            {c.expected && <KeyValue label={t('complaint.expected')} value={f.day(c.expected)} />}
          </Stack>
          {c.meToo.length > 0 && <Banner icon="people-outline" title={t('complaint.meTooCount', { count: c.meToo.length })} />}
        </Stack>
      </Card>
      {open && (
        <>
          <Section title={t('desk.complaint.assign')}>
            <Card>
              <Stack>
                <Chips value={who} onChange={pickWho} options={hostel.staff.map((value) => ({ value, label: value }))} />
                <Field
                  label={t('desk.complaint.who')}
                  value={who}
                  onChangeText={pickWho}
                  error={whoError ? t('desk.complaint.whoError') : undefined}
                />
                <DateField label={t('complaint.expected')} value={expected} min={dayOf(now)} onChange={setExpected} />
                <Button label={t('common.save')} variant="secondary" onPress={assign} />
              </Stack>
            </Card>
          </Section>
          <Card>
            <Stack>
              <Field label={t('desk.complaint.fixedNote')} hint={t('desk.complaint.fixedHint')} value={note} onChangeText={setNote} />
              <Button label={t('desk.complaint.fixed')} icon="checkmark" onPress={() => done(run(markFixed, id, note), 'common.saved')} />
            </Stack>
          </Card>
        </>
      )}
      <Section title={t('complaint.progress')}>
        <List>
          {[...c.updates].reverse().map((u, i) => (
            <ListItem key={u.at + u.status} title={t(`complaint.status.${u.status}`)} subtitle={[f.when(u.at), u.note].filter(Boolean).join(' · ')} last={i === c.updates.length - 1} />
          ))}
        </List>
      </Section>
    </Screen>
  );
}
