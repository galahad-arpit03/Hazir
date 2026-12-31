import { router, type Href } from 'expo-router';

import { ContextButton, NotificationBell } from '@/components/shell';
import { Banner, Button, List, ListItem, Screen, Section, useIsWide } from '@/components/ui';
import { useMe } from '@/data/store';
import { useT } from '@/i18n';
import { SECTIONS } from '@/lib/sections';

/** A plain start page. Each role gets its own: student in Phase 2, warden in Phase 3, admin in Phase 4. */
export default function Home() {
  const me = useMe();
  const t = useT();
  const wide = useIsWide();
  if (!me) return null;
  const sections = SECTIONS[me.role];
  return (
    <Screen
      title={t('home.hello', { name: me.user.name.split(' ')[0] })}
      subtitle={me.role === 'student' && me.user.room ? t('common.room', { room: me.user.room }) : undefined}
      actions={<NotificationBell />}
      maxWidth={720}>
      {!wide && <ContextButton />}
      {me.unread > 0 && (
        <Banner
          icon="notifications-outline"
          title={me.unread === 1 ? t('home.unreadOne') : t('home.unread', { count: me.unread })}
          action={<Button label={t('home.open')} size="sm" onPress={() => router.push('/notifications')} />}
        />
      )}
      <Section title={t('home.sections')}>
        <List>
          {sections.map((s, i) => (
            <ListItem key={s.path} icon={s.icon} iconTone="brand" title={t(s.label)} subtitle={t('soon.title', { phase: s.phase })} onPress={() => router.push(s.path as Href)} last={i === sections.length - 1} />
          ))}
        </List>
      </Section>
    </Screen>
  );
}
