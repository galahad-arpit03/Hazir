import { router } from 'expo-router';

import { withdrawFromAll } from '@/data/admin';
import { notRead } from '@/data/warden';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors } from '@/theme';
import { Badge, Button, Card, EmptyState, Row, Screen, Stack, Text, useFeedback } from '../ui';
import { NoHostels, useOffice } from './office';

/** Notices sent to every hostel. A hostel's own notices show when that hostel is chosen. */
export function AllNotices() {
  const { db, run, institution, hostels, done } = useOffice();
  const { confirm } = useFeedback();
  const t = useT();
  const f = useFormat();
  if (!hostels.length) return <NoHostels title={t('nav.notices')} />;
  const notices = db.notices.filter((n) => !n.withdrawn && n.hostelId === null && n.institutionId === institution.id).sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Screen title={t('nav.notices')} subtitle={t('switch.all')} back="/home" maxWidth={860} actions={<Button label={t('post.new')} icon="add" size="sm" onPress={() => router.push('/notices/new')} />}>
      {notices.length === 0 && (
        <Card>
          <EmptyState icon="megaphone-outline" title={t('notice.empty')} />
        </Card>
      )}
      {notices.map((n) => (
        <Card key={n.id}>
          <Stack>
            {(n.emergency || n.pinned) && (
              <Row wrap>
                {n.emergency && <Badge label={t('notice.emergency')} tone="danger" icon="warning" />}
                {n.pinned && <Badge label={t('notice.pinned')} tone="brand" icon="pin" />}
              </Row>
            )}
            <Text variant="h3" color={colors.ink}>
              {n.title}
            </Text>
            <Text>{n.body}</Text>
            <Text variant="small" color={colors.muted}>
              {t('notice.by', { name: n.by, when: f.when(n.at) })}
            </Text>
            {(n.mustRead || n.emergency) && <Text variant="small">{t('post.notRead', { count: hostels.reduce((sum, h) => sum + notRead(db, h.id, n).length, 0) })}</Text>}
            <Row>
              <Button
                label={t('post.withdraw')}
                size="sm"
                variant="ghost"
                onPress={async () => {
                  if (await confirm({ title: t('post.withdraw'), message: t('post.withdrawMessage'), confirmLabel: t('post.withdraw'), destructive: true })) done(run(withdrawFromAll, n.id));
                }}
              />
            </Row>
          </Stack>
        </Card>
      ))}
    </Screen>
  );
}
