import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useOffice } from '@/components/admin/office';
import { MissingPage } from '@/components/missing-page';
import { forRoles } from '@/components/roles';
import { Banner, Button, Card, Field, Screen, Stack, Text } from '@/components/ui';
import { closeReport, replyToReport, reportsOf } from '@/data/admin';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors } from '@/theme';

function PrivateReportPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, run, hostels, done } = useOffice();
  const t = useT();
  const f = useFormat();
  const [text, setText] = useState('');
  const [error, setError] = useState(false);
  const report = reportsOf(db, hostels.map((h) => h.id)).find((r) => r.id === id);
  if (!report) return <MissingPage />;
  const student = db.users.find((u) => u.id === report.userId);
  const send = () => {
    const found = run(replyToReport, id, text);
    if (found === 'text') return setError(true);
    if (done(found, 'private.sent')) setText('');
  };
  return (
    <Screen title={t(`report.kind.${report.kind}`)} subtitle={`${hostels.find((h) => h.id === report.hostelId)?.name} · ${f.when(report.at)}`} back="/private-reports" maxWidth={720}>
      <Card>
        <Stack>
          <Text color={colors.ink} selectable>
            {report.text}
          </Text>
          {student ? (
            <Text variant="small">{t('private.from', { name: student.name, room: student.room ?? '–', phone: student.phone })}</Text>
          ) : (
            <Banner tone="neutral" icon="eye-off-outline" title={t('private.hidden')} message={t('private.hiddenHint')} />
          )}
        </Stack>
      </Card>
      {report.replies.map((r) => (
        <Banner key={r.at} tone="success" icon="chatbubble-outline" title={`${t('report.reply')} · ${f.when(r.at)}`} message={r.text} />
      ))}
      {report.closed ? (
        <Button label={t('private.reopen')} variant="secondary" onPress={() => done(run(closeReport, id, false), 'common.saved')} />
      ) : (
        <Card>
          <Stack>
            <Field
              label={t('private.reply')}
              hint={t('private.replyHint')}
              value={text}
              onChangeText={(v) => {
                setText(v);
                setError(false);
              }}
              multiline
              error={error ? t('private.replyError') : undefined}
            />
            <Button label={t('common.send')} onPress={send} />
            {report.replies.length > 0 && <Button label={t('private.close')} variant="secondary" onPress={() => done(run(closeReport, id, true), 'common.saved')} />}
          </Stack>
        </Card>
      )}
    </Screen>
  );
}

export default forRoles({ admin: PrivateReportPage });
