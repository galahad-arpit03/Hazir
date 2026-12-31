import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { useStudent } from '@/components/student';
import { Avatar, Badge, Banner, Button, Card, ChoiceList, Field, KeyValue, List, ListItem, Row, Screen, Section, Sheet, Stack, Text, useFeedback } from '@/components/ui';
import { answerSwap, cancelRoomRequest, openRoomRequest, requestRoom, swapsForMe, type RoomProblem } from '@/data/student';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { itemLabel } from '@/lib/items';
import type { Tone } from '@/theme';

const FEE_TONE: Record<'paid' | 'partPaid' | 'due', Tone> = { paid: 'success', partPaid: 'warning', due: 'danger' };

function MyRoom() {
  const { db, run, id, user, hostel } = useStudent();
  const t = useT();
  const f = useFormat();
  const [asking, setAsking] = useState(false);
  const profile = user.student;
  const roommates = db.users.filter((u) => u.id !== id && u.room === user.room && u.assignments.some((a) => a.role === 'student' && a.hostelIds.includes(hostel.id)));
  const request = openRoomRequest(db, id);

  return (
    <Screen title={t('nav.room')} back="/home" maxWidth={720}>
      {swapsForMe(db, id).map((r) => {
        const from = db.users.find((u) => u.id === r.userId);
        return (
          <Card key={r.id}>
            <Stack>
              <Text variant="h3">{t('room.swapFrom', { name: from?.name ?? '', room: from?.room ?? '' })}</Text>
              <Text>{r.reason}</Text>
              <Row>
                <Button label={t('room.accept')} onPress={() => run(answerSwap, r.id, true)} />
                <Button label={t('room.decline')} variant="secondary" onPress={() => run(answerSwap, r.id, false)} />
              </Row>
            </Stack>
          </Card>
        );
      })}
      <Card>
        <KeyValue label={t('invite.hostel')} value={hostel.name} />
        <KeyValue label={t('invite.room')} value={user.room ?? '–'} strong />
        <KeyValue label={t('room.bed')} value={profile?.bed ?? '–'} strong />
      </Card>
      {request ? (
        <Banner
          tone="info"
          icon="swap-horizontal"
          title={t(request.status === 'waitingOther' ? 'room.request.waitingOther' : 'room.request.waitingWarden')}
          message={request.reason}
          action={<Button label={t('leave.cancel')} size="sm" variant="ghost" onPress={() => run(cancelRoomRequest, request.id)} />}
        />
      ) : (
        <Button label={t('room.change')} variant="secondary" icon="swap-horizontal" onPress={() => setAsking(true)} />
      )}
      <Section title={t('room.roommates')}>
        <List>
          {roommates.length === 0 && <ListItem icon="bed-outline" title={t('room.noRoommates')} last />}
          {roommates.map((u, i) => (
            <ListItem key={u.id} left={<Avatar name={u.name} />} title={u.name} subtitle={u.student?.course} last={i === roommates.length - 1} />
          ))}
        </List>
      </Section>
      {profile && (
        <>
          <Section title={t('room.fees')}>
            <List>
              {profile.fees.map((fee, i) => (
                <ListItem key={fee.term} title={fee.term} subtitle={fee.receipt && t('room.receipt', { number: fee.receipt })} right={<Badge label={t(`room.fee.${fee.status}`)} tone={FEE_TONE[fee.status]} />} last={i === profile.fees.length - 1} />
              ))}
            </List>
          </Section>
          <Section title={t('room.items')}>
            <Card>
              <Text>{profile.items.map((i) => itemLabel(t, i)).join(', ') || t('student.none')}</Text>
            </Card>
          </Section>
          <Section title={t('room.history')}>
            <List>
              {profile.bedHistory.map((b, i) => (
                <ListItem key={b.from} title={`${t('common.room', { room: b.room })}, ${t('room.bed')} ${b.bed}`} subtitle={b.to ? t('room.period', { from: f.date(b.from), to: f.date(b.to) }) : t('room.since', { date: f.date(b.from) })} last={i === profile.bedHistory.length - 1} />
              ))}
            </List>
          </Section>
        </>
      )}
      <Sheet visible={asking} onClose={() => setAsking(false)} title={t('room.change')}>
        <RoomRequestForm onDone={() => setAsking(false)} />
      </Sheet>
    </Screen>
  );
}

function RoomRequestForm({ onDone }: { onDone: () => void }) {
  const { run } = useStudent();
  const { toast } = useFeedback();
  const t = useT();
  const [kind, setKind] = useState<'change' | 'swap'>('change');
  const [rollNo, setRollNo] = useState('');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<RoomProblem | null>(null);
  const send = () => {
    const found = run(requestRoom, { reason, swapWith: kind === 'swap' ? rollNo : undefined });
    if (found) return setProblem(found);
    toast(t('room.sent'));
    onDone();
  };
  return (
    <>
      <ChoiceList
        value={kind}
        onChange={setKind}
        options={[
          { value: 'change', label: t('room.kind.change'), description: t('room.kind.changeHint') },
          { value: 'swap', label: t('room.kind.swap'), description: t('room.kind.swapHint') },
        ]}
      />
      {kind === 'swap' && (
        <Field label={t('room.rollNo')} hint={t('room.rollNoHint')} value={rollNo} onChangeText={setRollNo} autoCapitalize="characters" error={problem === 'rollNo' || problem === 'sameRoom' ? t(`room.problem.${problem}`) : undefined} />
      )}
      <Field label={t('room.reason')} value={reason} onChangeText={setReason} error={problem === 'reason' || problem === 'open' ? t(`room.problem.${problem}`) : undefined} />
      <Button label={t('common.send')} onPress={send} />
    </>
  );
}

export default forRoles({ student: MyRoom });
