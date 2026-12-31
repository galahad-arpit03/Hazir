import { useState } from 'react';

import { useOffice } from '@/components/admin/office';
import { forRoles } from '@/components/roles';
import { Banner, Button, Card, Field, Row, Screen, Section, Stack, Toggle } from '@/components/ui';
import { saveSettings, type SettingsProblem } from '@/data/admin';
import { COMPLAINT_CATEGORIES, type ComplaintCategory } from '@/data/types';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';
import { toNumber } from '@/lib/number';

function Settings() {
  const { run, institution, done } = useOffice();
  const t = useT();
  const { settings } = institution;
  const [hours, setHours] = useState(() => Object.fromEntries(COMPLAINT_CATEGORIES.map((c) => [c, String(settings.complaintHours[c])])) as Record<ComplaintCategory, string>);
  const [long, setLong] = useState(settings.longLeaveDays !== null);
  const [longDays, setLongDays] = useState(String(settings.longLeaveDays ?? 7));
  const [types, setTypes] = useState(settings.extraLeaveTypes.join(', '));
  const [silent, setSilent] = useState(String(settings.silentHours));
  const [history, setHistory] = useState(String(settings.keepHistoryDays));
  const [problem, setProblem] = useState<SettingsProblem | null>(null);
  const edit = editing(() => setProblem(null));
  const errorFor = (p: SettingsProblem) => (problem === p ? t(`settings.problem.${p}`) : undefined);
  const save = () => {
    const found = run(saveSettings, {
      complaintHours: Object.fromEntries(COMPLAINT_CATEGORIES.map((c) => [c, toNumber(hours[c])])) as Record<ComplaintCategory, number>,
      longLeaveDays: long ? toNumber(longDays) : null,
      extraLeaveTypes: types.split(','),
      silentHours: toNumber(silent),
      keepHistoryDays: toNumber(history),
    });
    setProblem(found);
    if (!found) done(null, 'common.saved');
  };
  return (
    <Screen title={t('nav.settings')} subtitle={t('settings.subtitle')} back="/home" maxWidth={720}>
      <Section title={t('nav.leave')}>
        <Card>
          <Stack>
            <Toggle label={t('settings.long')} description={t('settings.longHint')} value={long} onChange={edit(setLong)} />
            {long && <Field label={t('settings.longDays')} value={longDays} onChangeText={edit(setLongDays)} keyboardType="number-pad" maxLength={2} error={errorFor('longLeave')} />}
            <Field label={t('settings.types')} hint={t('settings.typesHint')} value={types} onChangeText={edit(setTypes)} error={errorFor('leaveTypes')} />
          </Stack>
        </Card>
      </Section>
      <Section title={t('settings.hours')}>
        <Card>
          <Stack>
            <Row wrap align="flex-start">
              {COMPLAINT_CATEGORIES.map((c) => (
                <Stack key={c} style={{ flexGrow: 1, flexBasis: 130 }}>
                  <Field label={t(`complaint.cat.${c}`)} value={hours[c]} onChangeText={(v) => edit(setHours)((old) => ({ ...old, [c]: v }))} keyboardType="number-pad" maxLength={3} />
                </Stack>
              ))}
            </Row>
            {problem === 'hours' && <Banner tone="danger" icon="alert-circle-outline" title={t('settings.problem.hours')} />}
          </Stack>
        </Card>
      </Section>
      <Section title={t('student.location')}>
        <Card>
          <Stack>
            <Field label={t('settings.silent')} hint={t('settings.silentHint')} value={silent} onChangeText={edit(setSilent)} keyboardType="number-pad" maxLength={2} error={errorFor('silent')} />
            <Field label={t('settings.history')} value={history} onChangeText={edit(setHistory)} keyboardType="number-pad" maxLength={3} error={errorFor('history')} />
            <Banner tone="neutral" icon="flask-outline" title={t('common.sampleOnly')} message={t('settings.sample')} />
          </Stack>
        </Card>
      </Section>
      <Button label={t('common.save')} size="lg" onPress={save} />
    </Screen>
  );
}

export default forRoles({ admin: Settings });
