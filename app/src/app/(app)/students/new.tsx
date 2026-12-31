import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';

import { forRoles } from '@/components/coming-soon';
import { BedPicker, type Bed } from '@/components/warden/bed-picker';
import { useDesk } from '@/components/warden/desk';
import { Banner, Button, Card, Chips, Field, Screen, Section, Stack, Text, Toggle } from '@/components/ui';
import { inviteStudent, type AddProblem } from '@/data/warden';
import { useT } from '@/i18n';
import { sampleCode } from '@/lib/code';
import { colors } from '@/theme';

const EMPTY = { name: '', phone: '', rollNo: '', course: '', guardianName: '', guardianPhone: '' };

function AddStudent() {
  const { run, hostel } = useDesk();
  const t = useT();
  const params = useLocalSearchParams<{ room?: string; bed?: string }>();
  const [form, setForm] = useState(EMPTY);
  const [year, setYear] = useState('1');
  const [under18, setUnder18] = useState(false);
  const [bed, setBed] = useState<Bed | null>(params.room && params.bed ? { room: params.room, bed: params.bed } : null);
  const [problem, setProblem] = useState<AddProblem | null>(null);
  const [sent, setSent] = useState<{ code: string; name: string; phone: string } | null>(null);
  const set = (key: keyof typeof EMPTY) => (value: string) => {
    setForm((old) => ({ ...old, [key]: value }));
    setProblem(null);
  };
  const errorFor = (...list: AddProblem[]) => (problem && list.includes(problem) ? t(`add.problem.${problem}`) : undefined);

  if (sent) {
    return (
      <Screen title={t('add.doneTitle')} back="/students" maxWidth={720}>
        <Card>
          <Stack>
            <Text variant="display" color={colors.brand} align="center" selectable>
              {sent.code}
            </Text>
            <Text>{t('add.doneHint', { name: sent.name, phone: sent.phone })}</Text>
            <Button label={t('add.share')} icon="share-outline" onPress={() => Share.share({ message: t('add.message', { hostel: hostel.name, code: sent.code }) }).catch(() => {})} />
            <Button label={t('nav.students')} variant="secondary" onPress={() => router.dismissTo('/students?show=expected')} />
          </Stack>
        </Card>
      </Screen>
    );
  }

  const submit = () => {
    if (!bed) return setProblem('bed');
    const code = sampleCode();
    const found = run(inviteStudent, { ...form, year: Number(year), under18, guardian: { name: form.guardianName, phone: form.guardianPhone }, ...bed, code });
    if (found) return setProblem(found);
    setSent({ code, name: form.name, phone: form.phone });
  };

  return (
    <Screen title={t('nav.addStudent')} back="/students" maxWidth={720}>
      <Card>
        <Stack>
          <Field label={t('add.name')} value={form.name} onChangeText={set('name')} error={errorFor('name')} />
          <Field label={t('student.phone')} value={form.phone} onChangeText={set('phone')} error={errorFor('phone', 'phoneInUse')} keyboardType="phone-pad" />
          <Field label={t('add.rollNo')} value={form.rollNo} onChangeText={set('rollNo')} error={errorFor('rollNo', 'rollNoInUse')} autoCapitalize="characters" />
          <Field label={t('student.course')} value={form.course} onChangeText={set('course')} />
          <Section title={t('add.year')}>
            <Chips value={year} onChange={setYear} options={['1', '2', '3', '4', '5'].map((value) => ({ value, label: value }))} />
          </Section>
          <Toggle label={t('add.under18')} description={t('add.under18Hint')} value={under18} onChange={setUnder18} />
          <Field label={t('add.guardianName')} value={form.guardianName} onChangeText={set('guardianName')} />
          <Field label={t('add.guardianPhone')} value={form.guardianPhone} onChangeText={set('guardianPhone')} error={errorFor('guardian')} keyboardType="phone-pad" />
        </Stack>
      </Card>
      <Section title={t('add.bed')}>
        <Card>
          <BedPicker
            value={bed}
            onChange={(b) => {
              setBed(b);
              setProblem(null);
            }}
          />
        </Card>
      </Section>
      {problem && <Banner tone="danger" icon="alert-circle-outline" title={t(`add.problem.${problem}`)} />}
      <Button label={t('add.send')} size="lg" onPress={submit} />
    </Screen>
  );
}

export default forRoles({ warden: AddStudent });
