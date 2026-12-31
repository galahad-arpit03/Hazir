import { AllNotices } from '@/components/admin/notices';
import { forRoles } from '@/components/roles';
import { useStudent } from '@/components/student';
import { Badge, Button, Card, EmptyState, Row, Screen, Stack, Text } from '@/components/ui';
import { WardenNotices } from '@/components/warden/notices';
import { useMe } from '@/data/store';
import { markNoticeRead, visibleNotices } from '@/data/student';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors } from '@/theme';

function Notices() {
  const { db, run, id } = useStudent();
  const t = useT();
  const f = useFormat();
  const notices = visibleNotices(db, id);
  return (
    <Screen title={t('nav.notices')} back="/home" maxWidth={720}>
      {notices.length === 0 && (
        <Card>
          <EmptyState icon="megaphone-outline" title={t('notice.empty')} />
        </Card>
      )}
      {notices.map((n) => {
        const read = n.readBy.includes(id);
        return (
          <Card key={n.id} style={n.emergency && { borderColor: colors.danger }}>
            <Stack>
              {(n.emergency || n.pinned) && (
                <Row>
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
              {(n.mustRead || n.emergency) &&
                (read ? <Badge label={t('notice.readDone')} tone="success" icon="checkmark" /> : <Button label={t('notice.read')} icon="checkmark" onPress={() => run(markNoticeRead, n.id)} />)}
            </Stack>
          </Card>
        );
      })}
    </Screen>
  );
}

const AdminNotices = () => (useMe()?.hostelId === 'all' ? <AllNotices /> : <WardenNotices />);

export default forRoles({ student: Notices, warden: WardenNotices, admin: AdminNotices });
