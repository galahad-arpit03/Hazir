import { useState } from 'react';
import { Linking } from 'react-native';

import { forRoles } from '@/components/coming-soon';
import { useStudent } from '@/components/student';
import { Banner, Button, Card, Chips, Field, List, ListItem, Screen, Section, Segmented, Stack, Text, Toggle } from '@/components/ui';
import { findReport, sendPrivateReport } from '@/data/student';
import { REPORT_KINDS, type PrivateReport, type ReportKind } from '@/data/types';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors } from '@/theme';

/** National numbers: 112 (all emergencies), the UGC anti-ragging helpline, and the women helpline. */
const HELPLINES = [
  { label: 'report.emergency', number: '112' },
  { label: 'report.antiRagging', number: '1800-180-5522' },
  { label: 'report.women', number: '181' },
] as const;

/** Sample only. The server must create real codes with a secure random source. */
function sampleCode() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const part = () => Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  return `${part()}-${part()}`;
}

function PrivateReportScreen() {
  const t = useT();
  const [tab, setTab] = useState<'write' | 'check'>('write');
  return (
    <Screen title={t('nav.privateReport')} subtitle={t('report.subtitle')} back="/home" maxWidth={720}>
      <Banner tone="danger" icon="call-outline" title={t('report.dangerTitle')} message={t('report.dangerHint')} />
      <List>
        {HELPLINES.map((h, i) => (
          <ListItem key={h.number} icon="call-outline" iconTone="danger" title={h.number} subtitle={t(h.label)} onPress={() => Linking.openURL(`tel:${h.number.replace(/-/g, '')}`)} last={i === HELPLINES.length - 1} />
        ))}
      </List>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'write', label: t('report.write') },
          { value: 'check', label: t('report.check') },
        ]}
      />
      {tab === 'write' ? <WriteReport /> : <CheckReplies />}
    </Screen>
  );
}

function WriteReport() {
  const { run } = useStudent();
  const t = useT();
  const [kind, setKind] = useState<ReportKind>('ragging');
  const [text, setText] = useState('');
  const [hideName, setHideName] = useState(true);
  const [error, setError] = useState('');
  const [sentCode, setSentCode] = useState('');

  if (sentCode) {
    return (
      <Card>
        <Stack>
          <Text variant="h2">{t('report.sentTitle')}</Text>
          <Text variant="display" color={colors.brand} selectable align="center">
            {sentCode}
          </Text>
          <Text>{t('report.sentHint')}</Text>
          <Button label={t('report.saved')} onPress={() => setSentCode('')} />
        </Stack>
      </Card>
    );
  }
  const submit = () => {
    const code = sampleCode();
    if (run(sendPrivateReport, { kind, text, hideName, code })) return setError(t('complaint.textError'));
    setText('');
    setSentCode(code);
  };
  return (
    <>
      <Section title={t('report.kind')}>
        <Chips value={kind} onChange={setKind} options={REPORT_KINDS.map((value) => ({ value, label: t(`report.kind.${value}`) }))} />
      </Section>
      <Card>
        <Stack>
          <Field
            label={t('report.text')}
            hint={hideName ? t('report.textHint') : undefined}
            value={text}
            onChangeText={(v) => {
              setText(v);
              setError('');
            }}
            error={error}
            multiline
          />
          <Toggle label={t('report.hideName')} description={t('report.hideNameHint')} value={hideName} onChange={setHideName} />
        </Stack>
      </Card>
      <Button label={t('report.submit')} size="lg" onPress={submit} />
    </>
  );
}

function CheckReplies() {
  const { db } = useStudent();
  const t = useT();
  const f = useFormat();
  const [code, setCode] = useState('');
  const [found, setFound] = useState<PrivateReport | 'none' | null>(null);
  const check = () => setFound(findReport(db, code) ?? 'none');
  return (
    <>
      <Card>
        <Stack>
          <Field label={t('report.code')} hint={t('report.codeHint')} value={code} onChangeText={setCode} error={found === 'none' ? t('report.notFound') : undefined} autoCapitalize="characters" autoCorrect={false} onSubmitEditing={check} />
          <Button label={t('report.find')} disabled={!code.trim()} onPress={check} />
        </Stack>
      </Card>
      {found && found !== 'none' && (
        <Card>
          <Stack>
            <Text variant="h3">{t(`report.kind.${found.kind}`)}</Text>
            <Text variant="small" color={colors.muted}>
              {f.when(found.at)}
            </Text>
            <Text>{found.text}</Text>
            {found.replies.length === 0 && <Banner tone="neutral" icon="time-outline" title={t('report.noReplies')} />}
            {found.replies.map((r) => (
              <Banner key={r.at} tone="success" icon="chatbubble-outline" title={`${t('report.reply')} · ${f.when(r.at)}`} message={r.text} />
            ))}
          </Stack>
        </Card>
      )}
    </>
  );
}

export default forRoles({ student: PrivateReportScreen });
