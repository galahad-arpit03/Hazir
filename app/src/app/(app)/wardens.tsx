import { useState } from 'react';
import { Share } from 'react-native';

import { HostelPicker, NoHostels, useOffice } from '@/components/admin/office';
import { forRoles } from '@/components/roles';
import { Avatar, Button, Card, EmptyState, Field, IconButton, List, ListItem, Row, Screen, Section, Sheet, Stack, Text, useFeedback } from '@/components/ui';
import { cancelWardenInvitation, decideWardenPhone, inviteWarden, setWardenHostels, wardenInvitations, wardenPhoneChanges, wardensOf, type Warden, type WardenProblem } from '@/data/admin';
import { useT } from '@/i18n';
import { sampleCode } from '@/lib/code';
import { editing } from '@/lib/editing';
import { call } from '@/lib/phone';
import { colors } from '@/theme';

function Wardens() {
  const { db, run, now, allHostels, done } = useOffice();
  const { confirm } = useFeedback();
  const t = useT();
  const [open, setOpen] = useState<Warden | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  if (!allHostels.length) return <NoHostels title={t('nav.wardens')} />;
  const ids = allHostels.map((h) => h.id);
  const wardens = wardensOf(db, ids);
  const invitations = wardenInvitations(db, ids, now);
  const names = (list: string[]) => allHostels.filter((h) => list.includes(h.id)).map((h) => h.name).join(', ');

  const save = async (hostelIds: string[]) => {
    if (!hostelIds.length && !(await confirm({ title: t('wardens.remove'), message: t('wardens.removeMessage', { name: open!.name }), confirmLabel: t('wardens.remove'), destructive: true }))) return;
    if (done(run(setWardenHostels, open!.id, hostelIds), 'common.saved')) setOpen(null);
  };

  return (
    <Screen title={t('nav.wardens')} back="/home" maxWidth={860} actions={<Button label={t('wardens.invite')} icon="add" size="sm" onPress={() => setAdding(true)} />}>
      {wardenPhoneChanges(db, ids).map((p) => (
        <Card key={p.id}>
          <Stack>
            <Text variant="h3">
              {wardens.find((w) => w.id === p.userId)?.name}: {t('student.newPhone', { phone: p.newPhone })}
            </Text>
            <Text variant="small">{t('student.newPhoneHint')}</Text>
            <Row>
              <Button label={t('common.approve')} onPress={() => done(run(decideWardenPhone, p.id, true), 'common.saved')} />
              <Button label={t('common.reject')} variant="secondary" onPress={() => done(run(decideWardenPhone, p.id, false), 'common.saved')} />
            </Row>
          </Stack>
        </Card>
      ))}
      {wardens.length === 0 ? (
        <Card>
          <EmptyState icon="person-add-outline" title={t('hostel.noWarden')} />
        </Card>
      ) : (
        <List>
          {wardens.map((w, i) => (
            <ListItem
              key={w.id}
              left={<Avatar name={w.name} />}
              title={w.name}
              subtitle={names(w.hostelIds)}
              right={<IconButton icon="call-outline" size={36} label={`${t('common.call')} ${w.name}`} onPress={() => call(w.phone)} />}
              onPress={() => {
                setOpen(w);
                setChosen(w.hostelIds);
              }}
              last={i === wardens.length - 1}
            />
          ))}
        </List>
      )}
      {invitations.length > 0 && (
        <Section title={t('student.invited')}>
          <List>
            {invitations.map((inv, i) => (
              <ListItem
                key={inv.code}
                left={<Avatar name={inv.name} />}
                title={inv.name}
                subtitle={`${names(inv.hostelIds)} · ${inv.code}`}
                right={
                  <Button
                    label={t('common.cancel')}
                    size="sm"
                    variant="ghost"
                    accessibilityLabel={`${t('add.cancel')}: ${inv.name}`}
                    onPress={async () => {
                      if (await confirm({ title: t('add.cancel'), message: t('wardens.cancelMessage'), confirmLabel: t('add.cancel'), cancelLabel: t('leave.keep'), destructive: true })) done(run(cancelWardenInvitation, inv.code));
                    }}
                  />
                }
                last={i === invitations.length - 1}
              />
            ))}
          </List>
        </Section>
      )}
      <Sheet visible={!!open} onClose={() => setOpen(null)} title={open?.name ?? ''}>
        <Text variant="smallStrong">{t('wardens.hostels')}</Text>
        <HostelPicker value={chosen} onChange={setChosen} />
        <Button label={t('common.save')} disabled={!chosen.length} onPress={() => save(chosen)} />
        <Button label={t('wardens.remove')} variant="ghost" onPress={() => save([])} />
      </Sheet>
      <Sheet visible={adding} onClose={() => setAdding(false)} title={t('wardens.invite')}>
        <InviteForm onDone={() => setAdding(false)} />
      </Sheet>
    </Screen>
  );
}

function InviteForm({ onDone }: { onDone: () => void }) {
  const { run, allHostels, institution } = useOffice();
  const t = useT();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [hostelIds, setHostelIds] = useState(allHostels.length === 1 ? [allHostels[0].id] : []);
  const [problem, setProblem] = useState<WardenProblem | null>(null);
  const [code, setCode] = useState('');
  const edit = editing(() => setProblem(null));
  const send = () => {
    const made = sampleCode();
    const found = run(inviteWarden, { name, phone, hostelIds, code: made });
    if (found) return setProblem(found);
    setCode(made);
  };
  if (code) {
    return (
      <>
        <Text variant="display" color={colors.brand} align="center" selectable>
          {code}
        </Text>
        <Text>{t('add.doneHint', { name, phone })}</Text>
        <Button label={t('add.share')} icon="share-outline" onPress={() => Share.share({ message: t('add.message', { hostel: institution.name, code }) }).catch(() => {})} />
        <Button label={t('common.close')} variant="secondary" onPress={onDone} />
      </>
    );
  }
  return (
    <>
      <Field label={t('add.name')} value={name} onChangeText={edit(setName)} error={problem === 'name' ? t('wardens.problem.name') : undefined} />
      <Field label={t('student.phone')} value={phone} onChangeText={edit(setPhone)} keyboardType="phone-pad" error={problem === 'phone' || problem === 'phoneInUse' ? t(`add.problem.${problem}`) : undefined} />
      <Text variant="smallStrong">{t('wardens.hostels')}</Text>
      <HostelPicker value={hostelIds} onChange={edit(setHostelIds)} />
      {problem === 'hostels' && (
        <Text variant="small" color={colors.danger}>
          {t('wardens.problem.hostels')}
        </Text>
      )}
      <Button label={t('wardens.send')} onPress={send} />
    </>
  );
}

export default forRoles({ admin: Wardens });
