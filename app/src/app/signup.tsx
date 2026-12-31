import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { toNumber } from '@/lib/number';
import { PublicScreen } from '@/components/public-screen';
import { Banner, Button, Field, Stack, Text } from '@/components/ui';
import type { SignUp, SignUpProblem } from '@/data/platform';
import { DEMO_CODE } from '@/data/seed';
import { useStore } from '@/data/store';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';

const EMPTY = { name: '', city: '', beds: '', contact: '', phone: '', email: '' };

/** An institution asks to join. The Hazir team approves it before anyone can sign in. */
export default function SignUpScreen() {
  const { session, register } = useStore();
  const t = useT();
  const [form, setForm] = useState(EMPTY);
  const [step, setStep] = useState<'details' | 'code' | 'done'>('details');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<SignUpProblem | 'badCode' | null>(null);
  const edit = editing(() => setProblem(null));
  if (session) return <Redirect href="/home" />;

  const input: SignUp = { name: form.name, city: form.city, beds: toNumber(form.beds), contact: { name: form.contact, phone: form.phone, email: form.email } };
  const field = (key: keyof typeof form) => ({
    label: t(`signup.${key}`),
    value: form[key],
    onChangeText: (v: string) => edit(setForm)((old) => ({ ...old, [key]: v })),
    error: problem === key ? t(`signup.problem.${key}`) : undefined,
  });
  const next = () => {
    const found = register(input);
    setProblem(found);
    if (!found) setStep('code');
  };
  const send = () => {
    const found = register(input, code);
    setProblem(found);
    if (!found) setStep('done');
    else if (found !== 'badCode') setStep('details');
  };

  if (step === 'done') {
    return (
      <PublicScreen title={t('signup.doneTitle')}>
        <Banner tone="success" icon="checkmark-circle-outline" title={form.name} message={t('signup.done', { email: form.email })} />
        <Text variant="small">{t('signup.doneSample')}</Text>
        <Button label={t('recover.toLogin')} onPress={() => router.replace('/login')} />
      </PublicScreen>
    );
  }
  if (step === 'code') {
    return (
      <PublicScreen title={t('login.codeTitle')} subtitle={t('signup.codeSubtitle', { email: form.email.trim() })}>
        <Banner icon="information-circle-outline" title={t('login.demoCode', { code: DEMO_CODE })} />
        <Field label={t('login.code')} value={code} onChangeText={edit(setCode)} error={problem === 'badCode' ? t('login.codeError') : undefined} keyboardType="number-pad" maxLength={6} autoFocus autoComplete="one-time-code" onSubmitEditing={send} />
        <Button label={t('signup.send')} size="lg" disabled={code.length < 6} onPress={send} />
        <Button label={t('common.back')} variant="ghost" onPress={() => setStep('details')} />
      </PublicScreen>
    );
  }
  return (
    <PublicScreen title={t('signup.title')} subtitle={t('signup.subtitle')} back>
      <Stack>
        <Field {...field('name')} />
        <Field {...field('city')} />
        <Field {...field('beds')} keyboardType="number-pad" />
        <Field {...field('contact')} hint={t('signup.contactHint')} autoComplete="name" />
        <Field {...field('phone')} keyboardType="phone-pad" autoComplete="tel" />
        <Field {...field('email')} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
        {problem === 'inUse' && <Banner tone="danger" icon="alert-circle-outline" title={t('signup.problem.inUse')} />}
        <Button label={t('common.continue')} size="lg" onPress={next} />
      </Stack>
    </PublicScreen>
  );
}
