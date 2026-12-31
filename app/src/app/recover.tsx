import { router } from 'expo-router';
import { useState } from 'react';

import { PublicScreen } from '@/components/public-screen';
import { Banner, Button, Field } from '@/components/ui';
import { isValidEmail, normalizePhone } from '@/data/logic';
import { DEMO_CODE } from '@/data/seed';
import { useStore } from '@/data/store';
import { useT } from '@/i18n';

export default function Recover() {
  const { requestPhoneChange } = useStore();
  const t = useT();
  const [step, setStep] = useState<'email' | 'details' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<{ field: 'email' | 'code' | 'phone'; text: string } | null>(null);
  const errorFor = (field: 'email' | 'code' | 'phone') => (error?.field === field ? error.text : undefined);

  if (step === 'done') {
    return (
      <PublicScreen title={t('recover.doneTitle')} subtitle={t('recover.done', { phone: normalizePhone(phone) })}>
        <Button label={t('recover.toLogin')} size="lg" onPress={() => router.replace('/login')} />
      </PublicScreen>
    );
  }

  if (step === 'details') {
    const send = () => {
      const problem = requestPhoneChange(email, code, phone);
      if (problem === 'badCode') return setError({ field: 'code', text: t('login.codeError') });
      if (problem) return setError({ field: 'phone', text: t(problem === 'taken' ? 'recover.phoneTaken' : 'recover.phoneError') });
      setStep('done');
    };
    return (
      <PublicScreen title={t('login.codeTitle')} subtitle={t('login.codeSubtitle', { contact: email.trim() })} back>
        <Banner icon="information-circle-outline" title={t('login.demoCode', { code: DEMO_CODE })} />
        <Field label={t('login.code')} value={code} onChangeText={setCode} error={errorFor('code')} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
        <Field label={t('recover.newPhone')} value={phone} onChangeText={setPhone} error={errorFor('phone')} keyboardType="phone-pad" autoComplete="tel" onSubmitEditing={send} />
        <Button label={t('recover.send')} size="lg" disabled={code.length < 6 || !phone.trim()} onPress={send} />
      </PublicScreen>
    );
  }

  const next = () => {
    if (!isValidEmail(email)) return setError({ field: 'email', text: t('recover.emailError') });
    setError(null);
    setStep('details');
  };
  return (
    <PublicScreen title={t('recover.title')} subtitle={t('recover.subtitle')} back>
      <Field label={t('recover.email')} value={email} onChangeText={setEmail} error={errorFor('email')} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" onSubmitEditing={next} />
      <Button label={t('login.sendCode')} size="lg" onPress={next} />
      <Banner tone="neutral" icon="people-outline" title={t('recover.noEmailTitle')} message={t('recover.noEmail')} />
    </PublicScreen>
  );
}
