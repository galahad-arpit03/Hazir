import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { meetingPhase, type MeetingPhase } from '@/data/student';
import type { Meeting, Rsvp } from '@/data/types';
import { cancelMeeting, saveMinutes } from '@/data/warden';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';
import { addDays, dayOf } from '@/lib/dates';
import { useFormat } from '@/lib/format';
import { colors, space } from '@/theme';
import { Badge, Banner, Button, Card, DateField, EmptyState, Field, Row, Screen, Section, Sheet, Stack, Text, useFeedback } from '../ui';
import { useDesk } from './desk';

const PHASES: MeetingPhase[] = ['now', 'upcoming', 'past'];

export function WardenMeetings() {
  const { db, now, hostel } = useDesk();
  const t = useT();
  const all = db.meetings.filter((m) => m.hostelId === hostel.id && !m.cancelled).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return (
    <Screen title={t('nav.meetings')} back="/home" maxWidth={860} actions={<Button label={t('meet.new')} icon="add" size="sm" onPress={() => router.push('/meetings/new')} />}>
      {all.length === 0 && (
        <Card>
          <EmptyState icon="calendar-outline" title={t('meeting.empty')} />
        </Card>
      )}
      {PHASES.map((phase) => {
        const list = all.filter((m) => meetingPhase(m, now) === phase);
        return (
          list.length > 0 && (
            <Section key={phase} title={t(`meeting.${phase}`)}>
              {list.map((m) => (
                <MeetingCard key={m.id} meeting={m} phase={phase} />
              ))}
            </Section>
          )
        );
      })}
    </Screen>
  );
}

function MeetingCard({ meeting: m, phase }: { meeting: Meeting; phase: MeetingPhase }) {
  const { db, run, done } = useDesk();
  const { confirm } = useFeedback();
  const t = useT();
  const f = useFormat();
  const [sheet, setSheet] = useState<'code' | 'minutes' | null>(null);
  const replies = Object.entries(m.rsvps);
  const count = (reply: Rsvp) => replies.filter(([, r]) => r.reply === reply).length;
  const refusals = replies.filter(([, r]) => r.reason);

  return (
    <Card>
      <Stack>
        <Stack gap={2}>
          <Text variant="h3" color={colors.ink}>
            {m.title}
          </Text>
          <Text variant="small" color={colors.muted}>
            {f.when(m.startsAt)} – {f.time(new Date(m.endsAt))} · {m.place}
          </Text>
        </Stack>
        <Text>{m.agenda.map((a) => `• ${a}`).join('\n')}</Text>
        {phase === 'upcoming' ? (
          <>
            <Text variant="smallStrong">{t('meet.replies', { coming: count('coming'), maybe: count('maybe'), notComing: count('notComing') })}</Text>
            {refusals.map(([id, r]) => (
              <Text key={id} variant="small">
                {db.users.find((u) => u.id === id)?.name}: {r.reason}
              </Text>
            ))}
            <Button
              label={t('meet.cancel')}
              size="sm"
              variant="ghost"
              style={{ alignSelf: 'flex-start' }}
              onPress={async () => {
                if (await confirm({ title: t('meet.cancel'), message: t('meet.cancelMessage'), confirmLabel: t('meet.cancel'), cancelLabel: t('leave.keep'), destructive: true })) done(run(cancelMeeting, m.id));
              }}
            />
          </>
        ) : (
          <>
            <Badge label={t('meet.present', { count: m.attendance.length })} tone="success" />
            {m.minutes && <Text>{m.minutes}</Text>}
            {m.actions?.map((a) => (
              <Text key={a.text} variant="small">
                • {a.text} ({t('meeting.due', { who: a.who, date: f.date(a.due) })})
              </Text>
            ))}
            <Row wrap>
              {phase === 'now' && <Button label={t('meet.showCode')} icon="qr-code-outline" size="sm" onPress={() => setSheet('code')} />}
              <Button label={t(m.minutes ? 'meet.editMinutes' : 'meet.minutes')} size="sm" variant="secondary" onPress={() => setSheet('minutes')} />
            </Row>
          </>
        )}
      </Stack>
      <Sheet visible={sheet === 'code'} onClose={() => setSheet(null)} title={m.title}>
        <AttendanceCode meetingId={m.id} />
      </Sheet>
      <Sheet visible={sheet === 'minutes'} onClose={() => setSheet(null)} title={t('meet.minutes')}>
        <MinutesForm meeting={m} onDone={() => setSheet(null)} />
      </Sheet>
    </Card>
  );
}

const CODE_SECONDS = 30;

/** Changes every 30 seconds. Sample only: real codes must be signed by the server so they cannot be made up. */
function AttendanceCode({ meetingId }: { meetingId: string }) {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.floor(now / 1000);
  return (
    <View style={{ alignItems: 'center', gap: space.lg }}>
      <QRCode value={`hazir-sample:${meetingId}:${Math.floor(seconds / CODE_SECONDS)}`} size={240} color={colors.ink} />
      <Text align="center">{t('meet.codeHint', { seconds: CODE_SECONDS - (seconds % CODE_SECONDS) })}</Text>
      <Banner tone="neutral" icon="flask-outline" title={t('common.sampleOnly')} message={t('meet.sample')} />
    </View>
  );
}

function MinutesForm({ meeting: m, onDone }: { meeting: Meeting; onDone: () => void }) {
  const { run, now, done } = useDesk();
  const t = useT();
  const week = addDays(dayOf(now), 7);
  const [minutes, setMinutes] = useState(m.minutes ?? '');
  const [actions, setActions] = useState(m.actions ?? []);
  const [problem, setProblem] = useState<'minutes' | 'actions' | null>(null);
  const clearing = editing(() => setProblem(null));
  const edit = (i: number, change: Partial<(typeof actions)[number]>) => clearing(setActions)((old) => old.map((a, n) => (n === i ? { ...a, ...change } : a)));
  const save = () => {
    const found = run(saveMinutes, m.id, minutes, actions);
    if (found === 'minutes' || found === 'actions') return setProblem(found);
    done(found, 'common.saved');
    onDone();
  };
  return (
    <>
      <Field label={t('meeting.minutes')} value={minutes} onChangeText={clearing(setMinutes)} error={problem === 'minutes' ? t('meet.problem.minutes') : undefined} multiline />
      {actions.map((a, i) => (
        <Card key={i} flat>
          <Stack gap={space.sm}>
            <Field label={t('meet.action')} value={a.text} onChangeText={(text) => edit(i, { text })} />
            <Field label={t('meet.who')} value={a.who} onChangeText={(who) => edit(i, { who })} />
            <DateField label={t('meet.dueDate')} value={a.due} onChange={(due) => edit(i, { due })} />
            <Button label={t('common.remove')} size="sm" variant="ghost" style={{ alignSelf: 'flex-start' }} onPress={() => setActions((old) => old.filter((_, n) => n !== i))} />
          </Stack>
        </Card>
      ))}
      {problem === 'actions' && <Banner tone="danger" icon="alert-circle-outline" title={t('meet.problem.actions')} />}
      <Button label={t('meet.addAction')} icon="add" variant="secondary" onPress={() => setActions((old) => [...old, { text: '', who: '', due: week }])} />
      <Button label={t('common.save')} onPress={save} />
    </>
  );
}
