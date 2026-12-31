import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { forRoles } from '@/components/roles';
import { MissingPage } from '@/components/missing-page';
import { Photos } from '@/components/photos';
import { LeaveBadge, PRESENCE_LOOK, useEventLine, useLeaveType } from '@/components/student';
import { useDesk } from '@/components/warden/desk';
import { Badge, Banner, Button, Card, Chips, Field, KeyValue, List, ListItem, Row, Screen, Section, Sheet, Stack, Text, useFeedback } from '@/components/ui';
import { leaveState, locationSetup, presenceHistory, presenceOf } from '@/data/student';
import { correctPresence, decidePhoneChange, isTracked, recordGuardianConsent, setFee, studentsOf, viewHistory, waitingPhoneChanges } from '@/data/warden';
import type { StudentProfile, Zone } from '@/data/types';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';
import { useFormat } from '@/lib/format';
import { itemLabel } from '@/lib/items';
import { call } from '@/lib/phone';
import { colors, type Tone } from '@/theme';

const STAGE_TONE: Record<StudentProfile['stage'], Tone> = { expected: 'info', living: 'success', left: 'neutral' };
const FEE_TONE: Record<StudentProfile['fees'][number]['status'], Tone> = { paid: 'success', partPaid: 'warning', due: 'danger' };
type FeeStatus = StudentProfile['fees'][number]['status'];

function StudentProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, run, now, hostel, done } = useDesk();
  const { confirm } = useFeedback();
  const t = useT();
  const f = useFormat();
  const eventLine = useEventLine();
  const leaveType = useLeaveType();
  const [sheet, setSheet] = useState<'status' | string | null>(null);
  const user = studentsOf(db, hostel.id).find((u) => u.id === id);
  const found = !!user;
  // This page shows entry and exit history, so opening it is recorded.
  useEffect(() => {
    if (found) run(viewHistory, id);
    // `run` changes with every update; only a different student matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found, id]);
  if (!user) return <MissingPage />;
  const s = user.student;
  const living = s.stage === 'living';
  const { status, event } = presenceOf(db, id, now);
  const setup = locationSetup(db, id);
  const phoneChange = waitingPhoneChanges(db, hostel.id).find((p) => p.userId === id);
  const history = presenceHistory(db, id).slice(0, 10);
  const leaves = db.leaves.filter((l) => l.userId === id).sort((a, b) => b.from.localeCompare(a.from));
  const fee = s.fees.find((x) => x.term === sheet);

  return (
    <Screen title={user.name} subtitle={user.room ? t('bed.title', { room: user.room, bed: s.bed }) : undefined} back="/students" maxWidth={860} actions={<Badge label={t(`student.stage.${s.stage}`)} tone={STAGE_TONE[s.stage]} />}>
      {phoneChange && (
        <Card>
          <Stack>
            <Text variant="h3">{t('student.newPhone', { phone: phoneChange.newPhone })}</Text>
            <Text variant="small">{t('student.newPhoneHint')}</Text>
            <Row>
              <Button label={t('common.approve')} onPress={() => done(run(decidePhoneChange, phoneChange.id, true), 'common.saved')} />
              <Button label={t('common.reject')} variant="secondary" onPress={() => done(run(decidePhoneChange, phoneChange.id, false), 'common.saved')} />
            </Row>
          </Stack>
        </Card>
      )}
      {living && (
        <Card>
          <Stack>
            <Row justify="space-between">
              <Text variant="h3">{t('desk.now')}</Text>
              <Badge label={t(`presence.${status}`)} tone={PRESENCE_LOOK[status].tone} icon={PRESENCE_LOOK[status].icon} />
            </Row>
            <Text variant="small">{event ? eventLine(event) : t('status.none')}</Text>
            <Button label={t('student.correct')} size="sm" variant="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => setSheet('status')} />
          </Stack>
        </Card>
      )}
      <Row wrap>
        {s.stage === 'expected' && <Button label={t('student.checkIn')} icon="log-in-outline" onPress={() => router.push(`/check?id=${id}`)} />}
        {s.stage !== 'left' && <Button label={t('student.changeBed')} icon="bed-outline" variant="secondary" onPress={() => router.push(`/allot?id=${id}`)} />}
        {living && <Button label={t('student.checkOut')} icon="log-out-outline" variant="secondary" onPress={() => router.push(`/check?id=${id}`)} />}
      </Row>

      <Card>
        <KeyValue label={t('student.phone')} value={<Button label={user.phone} icon="call-outline" size="sm" variant="ghost" onPress={() => call(user.phone)} />} />
        <KeyValue label={t('student.guardian')} value={<Button label={`${s.guardian.name}, ${s.guardian.phone}`} icon="call-outline" size="sm" variant="ghost" onPress={() => call(s.guardian.phone)} />} />
        <KeyValue label={t('add.rollNo')} value={s.rollNo} />
        <KeyValue label={t('student.course')} value={[s.course, t('common.year', { year: s.year })].filter(Boolean).join(', ')} />
        <KeyValue label={t('student.health')} value={[s.blood, s.allergies].filter(Boolean).join(', ') || t('student.none')} />
        {living && <KeyValue label={t('student.location')} value={isTracked(db, id) ? t('student.locationOn') : t('student.locationOff')} />}
      </Card>
      {s.stage !== 'left' && setup.guardian === 'waiting' && (
        <Banner
          tone="warning"
          icon="people-outline"
          title={t('setup.guardianTitle')}
          action={
            <Button
              label={t('student.guardianConsent')}
              size="sm"
              onPress={async () => {
                if (await confirm({ title: t('student.guardianConsent'), message: t('student.guardianConsentMessage', { name: s.guardian.name }), confirmLabel: t('common.save') })) done(run(recordGuardianConsent, id), 'common.saved');
              }}
            />
          }
        />
      )}

      {s.fees.length > 0 && (
        <Section title={t('room.fees')}>
          <List>
            {s.fees.map((x, i) => (
              <ListItem key={x.term} title={x.term} subtitle={x.receipt && t('room.receipt', { number: x.receipt })} right={<Badge label={t(`room.fee.${x.status}`)} tone={FEE_TONE[x.status]} />} onPress={() => setSheet(x.term)} last={i === s.fees.length - 1} />
            ))}
          </List>
        </Section>
      )}
      {[s.checkIn, s.checkOut].map(
        (h, i) =>
          h && (
            <Section key={i} title={`${t(i ? 'check.outDone' : 'check.inDone')} · ${f.when(h.at)}`}>
              <Card>
                <Stack>
                  <Text>{h.items.map((x) => itemLabel(t, x)).join(', ') || t('student.none')}</Text>
                  {!!h.note && <Text>{h.note}</Text>}
                  <Photos photos={h.photos} />
                  <Text variant="small" color={colors.muted}>
                    {t('common.by', { name: h.by })}
                  </Text>
                </Stack>
              </Card>
            </Section>
          ),
      )}
      {history.length > 0 && (
        <Section title={t('student.lastSeen')}>
          <List>
            {history.map((e, i) => (
              <ListItem key={e.id} icon={PRESENCE_LOOK[e.status].icon} iconTone={PRESENCE_LOOK[e.status].tone} title={t(`presence.${e.status}`)} subtitle={eventLine(e)} last={i === history.length - 1} />
            ))}
          </List>
        </Section>
      )}
      {leaves.length > 0 && (
        <Section title={t('student.leaves')}>
          <List>
            {leaves.map((l, i) => (
              <ListItem key={l.id} title={leaveType(l)} subtitle={`${f.date(l.from)} – ${f.date(l.to)} · ${l.destination}`} right={<LeaveBadge state={leaveState(db, l, now)} />} last={i === leaves.length - 1} />
            ))}
          </List>
        </Section>
      )}
      {s.bedHistory.length > 0 && (
        <Section title={t('room.history')}>
          <List>
            {s.bedHistory.map((b, i) => (
              <ListItem key={b.from + b.room + b.bed} title={t('bed.title', { room: b.room, bed: b.bed })} subtitle={b.to ? t('room.period', { from: f.date(b.from), to: f.date(b.to) }) : t('room.since', { date: f.date(b.from) })} last={i === s.bedHistory.length - 1} />
            ))}
          </List>
        </Section>
      )}

      <Sheet visible={sheet === 'status'} onClose={() => setSheet(null)} title={t('student.correct')}>
        <CorrectStatus
          onSave={(zone, reason) => {
            const problem = run(correctPresence, id, zone, reason);
            if (problem === 'reason') return true;
            done(problem, 'common.saved');
            setSheet(null);
            return false;
          }}
        />
      </Sheet>
      <Sheet visible={!!fee} onClose={() => setSheet(null)} title={fee ? `${t('student.fee')}: ${fee.term}` : ''}>
        {fee && (
          <FeeForm
            initial={fee}
            onSave={(feeStatus, receipt) => {
              const problem = run(setFee, id, fee.term, feeStatus, receipt);
              if (problem === 'receipt') return true;
              done(problem, 'common.saved');
              setSheet(null);
              return false;
            }}
          />
        )}
      </Sheet>
    </Screen>
  );
}

/** `onSave` returns true when the reason is missing. */
function CorrectStatus({ onSave }: { onSave: (zone: Zone, reason: string) => boolean }) {
  const t = useT();
  const [zone, setZone] = useState<Zone>('hostel');
  const [reason, setReason] = useState('');
  const [error, setError] = useState(false);
  return (
    <>
      <Chips value={zone} onChange={setZone} options={(['hostel', 'campus', 'out'] as const).map((value) => ({ value, label: t(`presence.${value}`) }))} />
      <Field label={t('common.reason')} hint={t('student.correctHint')} value={reason} onChangeText={editing(() => setError(false))(setReason)} error={error ? t('common.reasonNeeded') : undefined} />
      <Button label={t('common.save')} onPress={() => setError(onSave(zone, reason))} />
    </>
  );
}

function FeeForm({ initial, onSave }: { initial: { status: FeeStatus; receipt?: string }; onSave: (status: FeeStatus, receipt: string) => boolean }) {
  const t = useT();
  const [status, setStatus] = useState<FeeStatus>(initial.status);
  const [receipt, setReceipt] = useState(initial.receipt ?? '');
  const [error, setError] = useState(false);
  return (
    <>
      <Chips value={status} onChange={setStatus} options={(['paid', 'partPaid', 'due'] as const).map((value) => ({ value, label: t(`room.fee.${value}`) }))} />
      {status !== 'due' && <Field label={t('student.receiptNo')} value={receipt} onChangeText={editing(() => setError(false))(setReceipt)} error={error ? t('student.receiptError') : undefined} />}
      <Button label={t('common.save')} onPress={() => setError(onSave(status, receipt))} />
    </>
  );
}

export default forRoles({ warden: StudentProfileScreen });
