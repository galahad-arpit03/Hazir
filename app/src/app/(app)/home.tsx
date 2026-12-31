import { router, type Href } from 'expo-router';

import { ContextButton, NotificationBell } from '@/components/shell';
import { StudentHome } from '@/components/student-home';
import { WardenHome } from '@/components/warden/home';
import { Banner, Button, List, ListItem, Screen, Section, useIsWide } from '@/components/ui';
import { useMe } from '@/data/store';
import { useT } from '@/i18n';
import { SECTIONS } from '@/lib/sections';

export default function Home() {
  const role = useMe()?.role;
  return role === 'student' ? <StudentHome /> : role === 'warden' ? <WardenHome /> : <PlainHome />;
}

/** A plain start page until the admin gets one in Phase 4. */
function PlainHome() {
  const me = useMe();
  const t = useT();
  const wide = useIsWide();
  if (!me) return null;
  const sections = SECTIONS[me.role];
  return (
    <Screen
      title={t('home.hello', { name: me.user.name.split(' ')[0] })}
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
            <ListItem key={s.path} icon={s.icon} iconTone="brand" title={t(s.label)} subtitle={s.phase && t('soon.title', { phase: s.phase })} onPress={() => router.push(s.path as Href)} last={i === sections.length - 1} />
          ))}
        </List>
      </Section>
    </Screen>
  );
}
