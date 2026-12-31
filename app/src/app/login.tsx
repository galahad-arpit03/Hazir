import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { PublicScreen } from '@/components/public-screen';
import { Banner, Button, Field, List, ListItem, Section, type IconName } from '@/components/ui';
import { isValidEmail, isValidPhone } from '@/data/logic';
import { DEMO, DEMO_CODE } from '@/data/seed';
import { useStore } from '@/data/store';
import { useT } from '@/i18n';

const SAMPLES: { role: keyof typeof DEMO; icon: IconName }[] = [
  { role: 'student', icon: 'school-outline' },
  { role: 'warden', icon: 'key-outline' },
  { role: 'admin', icon: 'business-outline' },
  { role: 'platform', icon: 'planet-outline' },
];

export default function Login() {
  const { db, session, signIn, openSample } = useStore();
  const t = useT();
  const [contact, setContact] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'contact' | 'code'>('contact');
  const [error, setError] = useState('');

  if (session) return <Redirect href="/home" />;

  const sendCode = () => {
    if (!isValidPhone(contact) && !isValidEmail(contact)) return setError(t('login.contactError'));
    setError('');
    setStep('code');
  };
  const submit = () => {
    if (!signIn(contact, code)) setError(t('login.codeError'));
  };

  if (step === 'code') {
    return (
      <PublicScreen title={t('login.codeTitle')} subtitle={t('login.codeSubtitle', { contact: contact.trim() })}>
        <Banner icon="information-circle-outline" title={t('login.demoCode', { code: DEMO_CODE })} />
        <Field label={t('login.code')} value={code} onChangeText={setCode} error={error} keyboardType="number-pad" maxLength={6} autoFocus autoComplete="one-time-code" onSubmitEditing={submit} />
        <Button label={t('login.signIn')} size="lg" disabled={code.length < 6} onPress={submit} />
        <Button
          label={t('login.change')}
          variant="ghost"
          onPress={() => {
            setStep('contact');
            setCode('');
            setError('');
          }}
        />
      </PublicScreen>
    );
  }

  return (
    <PublicScreen
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      below={
        <Section title={t('login.samples')}>
          <List>
            {SAMPLES.map(({ role, icon }, i) => (
              <ListItem
                key={role}
                icon={icon}
                iconTone="brand"
                title={t(`role.${role}`)}
                subtitle={db.users.find((u) => u.id === DEMO[role])?.name}
                onPress={() => openSample(DEMO[role])}
                last={i === SAMPLES.length - 1}
              />
            ))}
          </List>
        </Section>
      }>
      <Field label={t('login.contact')} value={contact} onChangeText={setContact} error={error} autoCapitalize="none" autoCorrect={false} autoComplete="username" onSubmitEditing={sendCode} />
      <Button label={t('login.sendCode')} size="lg" onPress={sendCode} />
      <Button label={t('login.haveInvite')} variant="secondary" icon="mail-open-outline" onPress={() => router.push('/invite')} />
      <Button label={t('signup.title')} variant="ghost" onPress={() => router.push('/signup')} />
      <Button label={t('login.lostPhone')} variant="ghost" onPress={() => router.push('/recover')} />
    </PublicScreen>
  );
}
