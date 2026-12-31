import { router, type Href } from 'expo-router';

import { isUnanswered, reportsOf, wardenPhoneChanges, wardensOf } from '@/data/admin';
import { leaveState } from '@/data/student';
import { isLate, presenceCounts, roomsOf, STATUSES, vacantBeds } from '@/data/warden';
import type { PresenceStatus } from '@/data/types';
import { useT, type TKey } from '@/i18n';
import { SECTIONS } from '@/lib/sections';
import type { Tone } from '@/theme';
import { ContextButton, NotificationBell } from '../shell';
import { StatusCounts } from '../warden/presence-parts';
import { Button, Card, EmptyState, List, ListItem, Screen, Section, useIsWide, type IconName } from '../ui';
import { useOffice } from './office';

export function AdminHome() {
  const { db, now, me, institution, hostels, allHostels } = useOffice();
  const t = useT();
  const wide = useIsWide();
  const ids = hostels.map((h) => h.id);
  const counts = hostels.map((h) => presenceCounts(db, h.id, now));
  const total = Object.fromEntries(STATUSES.map((s) => [s, counts.reduce((sum, c) => sum + c[s], 0)])) as Record<PresenceStatus, number>;
  const leaves = db.leaves.filter((l) => ids.includes(l.hostelId));

  const task = (key: TKey, count: number, icon: string, tone: Tone, href: Href) => ({ title: t(key, { count }), count, icon: `${icon}-outline` as IconName, tone, href });
  const tasks = [
    task('office.reports', reportsOf(db, ids).filter(isUnanswered).length, 'shield', 'danger', '/private-reports'),
    task('desk.overdue', leaves.filter((l) => leaveState(db, l, now) === 'overdue').length, 'alert-circle', 'danger', '/leave'),
    task('office.longLeave', leaves.filter((l) => l.status === 'requested' && l.wardenAgreed).length, 'airplane', 'info', '/leave'),
    task('desk.lateComplaints', db.complaints.filter((c) => ids.includes(c.hostelId) && isLate(db, c, now)).length, 'construct', 'danger', '/complaints'),
    task('desk.phoneRequests', wardenPhoneChanges(db, ids).length, 'call', 'info', '/wardens'),
    task('office.noRooms', hostels.filter((h) => !roomsOf(db, h.id).length).length, 'grid', 'warning', '/rooms'),
    task('office.noBoundary', hostels.filter((h) => !h.boundary).length, 'map', 'warning', '/boundaries'),
    task('office.noWarden', hostels.filter((h) => !wardensOf(db, [h.id]).length).length, 'person-add', 'warning', '/wardens'),
  ].filter((x) => x.count > 0);

  const sections = SECTIONS.admin.filter((s) => !s.tab);
  const links = (list: typeof sections) => (
    <List>
      {list.map((s, i) => (
        <ListItem key={s.path} icon={s.icon} title={t(s.label)} onPress={() => router.push(s.path as Href)} last={i === list.length - 1} />
      ))}
    </List>
  );

  return (
    <Screen title={t('home.hello', { name: me.user.name.split(' ')[0] })} subtitle={institution.name} actions={<NotificationBell />} night={null} maxWidth={860}>
      {!wide && <ContextButton />}
      {allHostels.length === 0 ? (
        <Card>
          <EmptyState icon="business-outline" title={t('office.welcome')} message={t('hostel.noneHint')} action={<Button label={t('hostel.new')} icon="add" onPress={() => router.push('/hostels')} />} />
        </Card>
      ) : (
        <>
          <Section title={t('desk.now')}>
            <StatusCounts counts={total} onPick={(status) => router.navigate(`/presence?show=${status}`)} />
          </Section>
          <Section title={t('desk.tasks')}>
            {tasks.length === 0 ? (
              <Card>
                <EmptyState icon="checkmark-done-outline" title={t('desk.noTasks')} />
              </Card>
            ) : (
              <List>
                {tasks.map((x, i) => (
                  <ListItem key={x.title} icon={x.icon} iconTone={x.tone} title={x.title} onPress={() => router.push(x.href)} last={i === tasks.length - 1} />
                ))}
              </List>
            )}
          </Section>
          <Section title={t('nav.hostels')}>
            <List>
              {hostels.map((h, i) => (
                <ListItem
                  key={h.id}
                  icon="business-outline"
                  iconTone="brand"
                  title={h.name}
                  subtitle={`${STATUSES.map((s) => `${t(`presence.${s}`)} ${counts[i][s]}`).join(' · ')}\n${t('desk.vacant', { count: vacantBeds(db, h.id, now).length })}`}
                  onPress={() => router.push(`/hostels/${h.id}`)}
                  last={i === hostels.length - 1}
                />
              ))}
            </List>
          </Section>
        </>
      )}
      {!wide && allHostels.length > 0 && (
        <>
          <Section title={t('office.run')}>{links(sections.filter((s) => !s.setup))}</Section>
          <Section title={t('office.setup')}>{links(sections.filter((s) => s.setup))}</Section>
        </>
      )}
    </Screen>
  );
}
