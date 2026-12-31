import { useLocalSearchParams } from 'expo-router';
import { Image } from 'react-native';

import { forRoles } from '@/components/coming-soon';
import { MissingPage } from '@/components/missing-page';
import { ComplaintBadge, useStudent } from '@/components/student';
import { Banner, Button, Card, KeyValue, List, ListItem, Row, Screen, Section, Stack, Text } from '@/components/ui';
import { answerFix, complaintStatus, toggleMeToo, visibleComplaints } from '@/data/student';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { radius } from '@/theme';

function ComplaintDetails() {
  const params = useLocalSearchParams<{ id: string }>();
  const { db, run, id, now } = useStudent();
  const t = useT();
  const f = useFormat();
  const c = visibleComplaints(db, id).find((x) => x.id === params.id);
  if (!c) return <MissingPage />;
  const status = complaintStatus(c, now);
  const mine = c.userId === id;
  const others = c.meToo.length;

  return (
    <Screen title={t(`complaint.cat.${c.category}`)} back="/complaints" maxWidth={720} actions={<ComplaintBadge status={status} />}>
      <Card>
        <Stack>
          <Text>{c.text}</Text>
          {c.photos.length > 0 && (
            <Row wrap>
              {c.photos.map((uri) => (
                <Image key={uri} source={{ uri }} style={{ width: 120, height: 120, borderRadius: radius.md }} accessibilityIgnoresInvertColors />
              ))}
            </Row>
          )}
          <Stack gap={0}>
            <KeyValue label={t('complaint.where')} value={c.shared ? t('complaint.inShared') : t('common.room', { room: c.room })} />
            <KeyValue label={t('complaint.raised')} value={f.when(c.createdAt)} />
            {c.assignee && <KeyValue label={t('complaint.assignee')} value={c.assignee} />}
            {c.expected && <KeyValue label={t('complaint.expected')} value={f.day(c.expected)} />}
          </Stack>
        </Stack>
      </Card>
      {mine && status === 'fixed' && (
        <Card>
          <Stack>
            <Text variant="h3">{t('complaint.isFixed')}</Text>
            <Text variant="small">{t('complaint.isFixedHint')}</Text>
            <Row wrap>
              <Button label={t('complaint.yesFixed')} onPress={() => run(answerFix, c.id, true)} />
              <Button label={t('complaint.notFixed')} variant="secondary" onPress={() => run(answerFix, c.id, false)} />
            </Row>
          </Stack>
        </Card>
      )}
      {c.shared && (others > 0 || !mine) && (
        <Banner
          tone="info"
          icon="people-outline"
          title={t('complaint.meTooCount', { count: others })}
          action={!mine && status !== 'closed' ? <Button label={t('complaint.meToo')} size="sm" icon={c.meToo.includes(id) ? 'checkmark' : 'add'} variant={c.meToo.includes(id) ? 'primary' : 'secondary'} onPress={() => run(toggleMeToo, c.id)} /> : undefined}
        />
      )}
      <Section title={t('complaint.progress')}>
        <List>
          {[...c.updates].reverse().map((u, i) => (
            <ListItem key={u.at + u.status} title={t(`complaint.status.${u.status}`)} subtitle={[f.when(u.at), u.note].filter(Boolean).join(' · ')} last={i === c.updates.length - 1} />
          ))}
        </List>
      </Section>
    </Screen>
  );
}

export default forRoles({ student: ComplaintDetails });
