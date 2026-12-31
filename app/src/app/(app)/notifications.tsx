import { Badge, Button, Card, EmptyState, List, ListItem, Row, Screen, Text, type IconName } from '@/components/ui';
import { useMe, useStore } from '@/data/store';
import type { Language, NotificationKind } from '@/data/types';
import { useT } from '@/i18n';
import { colors, type Tone } from '@/theme';

const LOOK: Record<NotificationKind, { icon: IconName; tone: Tone }> = {
  leave: { icon: 'airplane-outline', tone: 'success' },
  curfew: { icon: 'moon-outline', tone: 'violet' },
  complaint: { icon: 'construct-outline', tone: 'warning' },
  menu: { icon: 'restaurant-outline', tone: 'info' },
  notice: { icon: 'megaphone-outline', tone: 'brand' },
  emergency: { icon: 'warning-outline', tone: 'danger' },
  account: { icon: 'person-outline', tone: 'neutral' },
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

function useWhen(language: Language) {
  const t = useT();
  return (iso: string) => {
    const at = new Date(iso);
    const locale = language === 'hi' ? 'hi-IN' : 'en-IN';
    const time = at.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
    const days = Math.round((startOfDay(new Date()) - startOfDay(at)) / 86_400_000);
    const day = days === 0 ? t('common.today') : days === 1 ? t('common.yesterday') : at.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
    return `${day}, ${time}`;
  };
}

export default function Notifications() {
  const me = useMe();
  const { language, markRead, markAllRead } = useStore();
  const t = useT();
  const when = useWhen(language);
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
