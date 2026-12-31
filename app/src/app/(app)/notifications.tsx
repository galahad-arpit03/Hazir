import { Badge, Button, Card, EmptyState, List, ListItem, Row, Screen, Text, type IconName } from '@/components/ui';
import { useMe, useStore } from '@/data/store';
import type { NotificationKind } from '@/data/types';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors, type Tone } from '@/theme';

const LOOK: Record<NotificationKind, { icon: IconName; tone: Tone }> = {
  leave: { icon: 'airplane-outline', tone: 'success' },
  curfew: { icon: 'moon-outline', tone: 'violet' },
  complaint: { icon: 'construct-outline', tone: 'warning' },
  menu: { icon: 'restaurant-outline', tone: 'info' },
  notice: { icon: 'megaphone-outline', tone: 'brand' },
  emergency: { icon: 'warning-outline', tone: 'danger' },
  vote: { icon: 'checkbox-outline', tone: 'info' },
  meeting: { icon: 'calendar-outline', tone: 'brand' },
  account: { icon: 'person-outline', tone: 'neutral' },
};

export default function Notifications() {
  const me = useMe();
  const { markRead, markAllRead } = useStore();
  const t = useT();
  const when = useFormat().when;
  if (!me) return null;
  return (
    <Screen
      title={t('nav.notifications')}
      subtitle={me.unread ? t('notif.unread', { count: me.unread }) : t('notif.none')}
      back
      maxWidth={720}
      actions={me.unread ? <Button label={t('notif.markAll')} size="sm" variant="ghost" onPress={markAllRead} /> : undefined}>
      {me.notifications.length === 0 ? (
        <Card>
          <EmptyState icon="notifications-outline" title={t('notif.empty')} />
        </Card>
      ) : (
        <List>
          {me.notifications.map((n, i) => (
            <ListItem
              key={n.id}
              icon={LOOK[n.kind].icon}
              iconTone={LOOK[n.kind].tone}
              title={t(`notif.${n.text}.title`)}
              meta={
                <>
                  <Text variant="small">{t(`notif.${n.text}.body`, n.params)}</Text>
                  <Row>
                    <Text variant="small" color={colors.muted}>
                      {when(n.at)}
                    </Text>
                    {!n.read && <Badge label={t('notif.new')} tone="brand" />}
                  </Row>
                </>
              }
              onPress={n.read ? undefined : () => markRead(n.id)}
              chevron={false}
              last={i === me.notifications.length - 1}
            />
          ))}
        </List>
      )}
    </Screen>
  );
}
