import { router } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/roles';
import { useStudent } from '@/components/student';
import { Badge, Banner, Button, Card, EmptyState, Field, Row, Screen, Section, Stack, Text, useFeedback } from '@/components/ui';
import { WardenMeetings } from '@/components/warden/meetings';
import { answerMeeting, attendMeeting, meetingPhase, visibleMeetings, type MeetingPhase } from '@/data/student';
import type { Meeting, Rsvp } from '@/data/types';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors } from '@/theme';

const PHASES: MeetingPhase[] = ['now', 'upcoming', 'past'];
const REPLIES: Rsvp[] = ['coming', 'maybe', 'notComing'];

function Meetings() {
  const { db, id, now } = useStudent();
  const t = useT();
  const all = visibleMeetings(db, id).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return (
    <Screen title={t('nav.meetings')} back="/home" maxWidth={720}>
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
  const { run, id } = useStudent();
  const { toast } = useFeedback();
  const t = useT();
  const f = useFormat();
  const mine = m.rsvps[id];
  const attended = m.attendance.includes(id);
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const answer = (reply: Rsvp) => {
    if (reply === 'notComing' && !refusing) return setRefusing(true);
    if (run(answerMeeting, m.id, reply, reason) === 'reason') return setError(t('meeting.reasonError'));
    setRefusing(false);
  };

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
        <Stack gap={2}>
          <Text variant="smallStrong">{t('meeting.agenda')}</Text>
          {m.agenda.map((a) => (
            <Text key={a}>• {a}</Text>
          ))}
        </Stack>
        {m.pollId && phase !== 'past' && <Button label={t('meeting.vote')} size="sm" variant="soft" style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/votes')} />}

        {phase === 'upcoming' && (
          <Stack gap={8}>
            <Text variant="smallStrong">{t('meeting.reply')}</Text>
            <Row wrap>
              {REPLIES.map((reply) => (
                <Button key={reply} label={t(`meeting.${reply}`)} size="sm" variant={mine?.reply === reply ? 'primary' : 'secondary'} accessibilityRole="radio" aria-checked={mine?.reply === reply} onPress={() => answer(reply)} />
              ))}
            </Row>
            {refusing && (
              <>
                <Field label={t('meeting.reason')} value={reason} onChangeText={setReason} error={error} />
                <Button label={t('common.send')} size="sm" onPress={() => answer('notComing')} />
              </>
            )}
            {mine?.reason && !refusing && <Text variant="small">{mine.reason}</Text>}
          </Stack>
        )}
        {phase === 'now' &&
          (attended ? (
            <Badge label={t('meeting.marked')} tone="success" icon="checkmark" />
          ) : (
            <>
              <Banner tone="neutral" icon="flask-outline" title={t('common.sampleOnly')} message={t('gate.sample')} />
              <Row wrap>
                <Button label={t('meeting.attend')} icon="qr-code-outline" size="sm" onPress={() => !run(attendMeeting, m.id, true) && toast(t('meeting.marked'))} />
                <Button label={t('gate.scanOld')} size="sm" variant="secondary" onPress={() => run(attendMeeting, m.id, false) && toast(t('gate.old'), 'danger')} />
              </Row>
            </>
          ))}
        {phase === 'past' && (
          <>
            <Badge label={t(attended ? 'meeting.attended' : 'meeting.missed')} tone={attended ? 'success' : 'neutral'} />
            {m.minutes && (
              <Stack gap={2}>
                <Text variant="smallStrong">{t('meeting.minutes')}</Text>
                <Text>{m.minutes}</Text>
              </Stack>
            )}
            {m.actions && m.actions.length > 0 && (
              <Stack gap={2}>
                <Text variant="smallStrong">{t('meeting.actions')}</Text>
                {m.actions.map((a) => (
                  <Text key={a.text}>
                    • {a.text} ({t('meeting.due', { who: a.who, date: f.date(a.due) })})
                  </Text>
                ))}
              </Stack>
            )}
          </>
        )}
      </Stack>
    </Card>
  );
}

export default forRoles({ student: Meetings, warden: WardenMeetings });
