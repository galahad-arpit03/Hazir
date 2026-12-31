import { router } from 'expo-router';

import { institutionCounts } from '@/data/platform';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { useTeam } from './institution';
import { ContextButton, NotificationBell } from './shell';
import { Card, EmptyState, Grid, List, ListItem, Screen, Section, StatTile, useIsWide } from './ui';

export function PlatformHome() {
  const { db, me } = useTeam();
  const t = useT();
  const f = useFormat();
  const wide = useIsWide();
  const active = db.institutions.filter((i) => i.status === 'approved');
  const waiting = db.institutions.filter((i) => i.status === 'pending');
  const sum = (key: 'hostels' | 'beds' | 'students') => String(active.reduce((n, i) => n + institutionCounts(db, i.id)[key], 0));
  return (
    <Screen title={t('home.hello', { name: me.user.name.split(' ')[0] })} actions={<NotificationBell />} night={null} maxWidth={860}>
      {!wide && <ContextButton />}
      <Section title={t('inst.waiting')}>
        {waiting.length === 0 ? (
          <Card>
            <EmptyState icon="checkmark-done-outline" title={t('desk.noTasks')} />
          </Card>
        ) : (
          <List>
            {waiting.map((i, n) => (
              <ListItem key={i.id} icon="business-outline" iconTone="warning" title={i.name} subtitle={`${i.city} · ${t('inst.applied', { when: f.when(i.appliedAt) })}`} onPress={() => router.push(`/institutions/${i.id}`)} last={n === waiting.length - 1} />
            ))}
          </List>
        )}
      </Section>
      <Section title={t('inst.totals')} action={t('nav.institutions')} onAction={() => router.navigate('/institutions')}>
        <Grid>
          <StatTile icon="business-outline" label={t('inst.active')} value={String(active.length)} />
          <StatTile icon="home-outline" label={t('nav.hostels')} value={sum('hostels')} />
          <StatTile icon="bed-outline" label={t('nav.beds')} value={sum('beds')} />
          <StatTile icon="people-outline" label={t('nav.students')} value={sum('students')} />
        </Grid>
      </Section>
    </Screen>
  );
}

