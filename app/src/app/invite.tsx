import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { PublicScreen } from '@/components/public-screen';
import { Button, Field, KeyValue, Stack, useFeedback } from '@/components/ui';
import { checkInvitation } from '@/data/logic';
import { useStore } from '@/data/store';
import type { Invitation } from '@/data/types';
import { useT } from '@/i18n';

/** `/invite?code=...` fills in the code, so a shared link needs no typing. */
export default function Invite() {
  const { db, join } = useStore();
  const t = useT();
  const { toast } = useFeedback();
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState(params.code ?? '');
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  if (!invitation) {
    const check = () => {
      const result = checkInvitation(db, code, new Date());
      if ('problem' in result) return setError(t(`invite.problem.${result.problem}`));
      setError('');
      setInvitation(result.invitation);
    };
    return (
      <PublicScreen title={t('invite.title')} subtitle={t('invite.subtitle')} back>
        <Field label={t('invite.code')} value={code} onChangeText={setCode} error={error} hint={t('invite.sample')} autoCapitalize="characters" autoCorrect={false} onSubmitEditing={check} />
        <Button label={t('invite.check')} size="lg" disabled={!code.trim()} onPress={check} />
      </PublicScreen>
    );
  }

  const hostels = db.hostels.filter((h) => invitation.hostelIds.includes(h.id));
  const hostelNames = hostels.map((h) => h.name).join(', ');
  const institution = db.institutions.find((i) => i.id === hostels[0]?.institutionId);
  const accept = () => {
    const problem = join(invitation.code, phone);
    if (problem) return setError(t(`invite.problem.${problem}`));
    toast(t('invite.done', { hostel: hostelNames }));
    router.replace('/home');
  };

  return (
    <PublicScreen title={t('invite.hello', { name: invitation.name })} subtitle={t('invite.from', { name: invitation.invitedBy })}>
      <Stack gap={0}>
        <KeyValue label={t('invite.institution')} value={institution?.name ?? ''} />
        <KeyValue label={t('invite.hostel')} value={hostelNames} />
        <KeyValue label={t('invite.role')} value={t(`role.${invitation.role}`)} />
        {invitation.room && <KeyValue label={t('invite.room')} value={invitation.room} />}
      </Stack>
      <Field label={t('invite.phone')} value={phone} onChangeText={setPhone} error={error} hint={t('invite.phoneHint', { phone: invitation.phone })} keyboardType="phone-pad" autoComplete="tel" onSubmitEditing={accept} />
      <Button label={t('invite.accept')} size="lg" disabled={!phone.trim()} onPress={accept} />
      <Button label={t('invite.notMe')} variant="ghost" onPress={() => router.replace('/login')} />
    </PublicScreen>
  );
}
