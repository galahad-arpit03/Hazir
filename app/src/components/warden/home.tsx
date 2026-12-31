import { router, type Href } from 'expo-router';

import { complaintStatus, curfewAt, isNight, leaveState, meetingPhase, nightOf, TOPIC_THRESHOLD } from '@/data/student';
import { curfewList, isLate, mealCount, presenceCounts, studentsOf, vacantBeds, waitingPhoneChanges, waitingRoomRequests } from '@/data/warden';
import { MEALS } from '@/data/types';
import { useT, type TKey } from '@/i18n';
import { addDays, at, dayOf } from '@/lib/dates';
import { useFormat } from '@/lib/format';
import { SECTIONS } from '@/lib/sections';
import { ContextButton, NotificationBell } from '../shell';
import { Banner, Button, Card, EmptyState, List, ListItem, Screen, Section, Stack, Text, useIsWide, type IconName } from '../ui';
import { Windows } from '../brand';
import { useDesk } from './desk';
import { StatusCounts } from './presence-parts';
import { colors, space, type Tone } from '@/theme';

export function WardenHome() {
  const { db, now, me, hostel } = useDesk();
  const t = useT();
  const f = useFormat();
  const wide = useIsWide();
  const today = dayOf(now);
  const leaves = db.leaves.filter((l) => l.hostelId === hostel.id);
  const complaints = db.complaints.filter((c) => c.hostelId === hostel.id);
  const toCheck = curfewList(db, hostel, now).length;
  const night = isNight(hostel, now);

  const task = (key: TKey, count: number, icon: string, tone: Tone, href: Href) => ({ title: t(key, { count }), count, icon: `${icon}-outline` as IconName, tone, href });
  const tasks = [
    ...(night ? [task('desk.toCheck', toCheck, 'moon', 'danger', '/curfew')] : []),
    task('desk.overdue', leaves.filter((l) => leaveState(db, l, now) === 'overdue').length, 'alert-circle', 'danger', '/leave'),
    task('desk.leaveRequests', leaves.filter((l) => l.status === 'requested' && !l.wardenAgreed).length, 'airplane', 'info', '/leave'),
    task('desk.lateComplaints', complaints.filter((c) => isLate(db, c, now)).length, 'construct', 'danger', '/complaints'),
    task('desk.newComplaints', complaints.filter((c) => ['new', 'reopened'].includes(complaintStatus(c, now))).length, 'construct', 'warning', '/complaints'),
    task('desk.arrivals', studentsOf(db, hostel.id).filter((u) => u.student.stage === 'expected').length, 'log-in', 'success', '/students?show=expected'),
    task('desk.roomRequests', waitingRoomRequests(db, hostel.id).length, 'swap-horizontal', 'info', '/beds'),
    task('desk.phoneRequests', waitingPhoneChanges(db, hostel.id).length, 'call', 'info', '/students?show=phone'),
    task('desk.topics', db.topics.filter((x) => x.hostelId === hostel.id && !x.pollId && x.supporters.length >= TOPIC_THRESHOLD).length, 'checkbox', 'info', '/votes'),
  ].filter((x) => x.count > 0);

  const meal = [today, addDays(today, 1)].flatMap((day) => MEALS.map((m) => ({ day, meal: m }))).find((x) => at(x.day, hostel.mealTimes[x.meal]) > now)!;
  const meeting = db.meetings.find((m) => m.hostelId === hostel.id && !m.cancelled && meetingPhase(m, now) === 'now');
  const counts = presenceCounts(db, hostel.id, now);
  const all = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const more = SECTIONS.warden.filter((s) => !s.tab);

  return (
    <Screen title={t('home.hello', { name: me.user.name.split(' ')[0] })} actions={<NotificationBell />} maxWidth={860} night={
        all > 0 ? (
          <Stack gap={space.md}>
            <Windows lit={counts.hostel} all={all} />
            <Text variant="bodyStrong" color={colors.haze}>
              {t('desk.lights', { count: counts.hostel, all })}
            </Text>
          </Stack>
        ) : null
      }>
      {!wide && <ContextButton />}
      {meeting && <Banner icon="calendar-outline" title={t('desk.notToday', { title: meeting.title })} action={<Button label={t('home.open')} size="sm" onPress={() => router.push('/meetings')} />} />}
      <Section title={t('desk.now')} action={t('nav.headcount')} onAction={() => router.push('/headcount')}>
        <StatusCounts counts={counts} onPick={(status) => router.navigate(`/presence?show=${status}`)} />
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
      <List>
        <ListItem
          icon="restaurant-outline"
          title={t('home.nextMeal', { meal: t(`meal.${meal.meal}`), time: f.clock(hostel.mealTimes[meal.meal]) })}
          subtitle={t('desk.cook', { count: mealCount(db, hostel.id, meal.day, meal.meal).eating })}
          onPress={() => router.push('/mess')}
        />
        <ListItem icon="moon-outline" title={hostel.curfewOff ? t('curfew.off') : t('desk.curfewAt', { time: f.clock(curfewAt(hostel, nightOf(now))) })} onPress={() => router.push('/curfew')} />
        <ListItem icon="bed-outline" title={t('desk.vacant', { count: vacantBeds(db, hostel.id, now).length })} onPress={() => router.push('/beds')} last={!hostel.gateScan} />
        {hostel.gateScan && <ListItem icon="qr-code-outline" title={t('gateScreen.open')} onPress={() => router.push(`/gate?hostel=${hostel.id}`)} last />}
      </List>
      {!wide && (
        <Section title={t('home.more')}>
          <List>
            {more.map((s, i) => (
              <ListItem key={s.path} icon={s.icon} title={t(s.label)} onPress={() => router.push(s.path as Href)} last={i === more.length - 1} />
            ))}
          </List>
        </Section>
      )}
    </Screen>
  );
}
