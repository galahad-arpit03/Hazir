import { router, type Href } from 'expo-router';

import { complaintStatus, dishesFor, leaveState, mealSkip, meetingPhase, pollOpen, presenceOf, visibleMeetings, visibleNotices } from '@/data/student';
import { MEALS } from '@/data/types';
import { useT } from '@/i18n';
import { addDays, at, dayOf } from '@/lib/dates';
import { useFormat } from '@/lib/format';
import { SECTIONS } from '@/lib/sections';
import { colors, space, tones } from '@/theme';
import { ContextButton, NotificationBell } from './shell';
import { LeaveBadge, PRESENCE_LOOK, useStudent } from './student';
import { Banner, Button, Card, Icon, List, ListItem, Row, Screen, Section, Stack, Text, useIsWide, type IconName } from './ui';

interface Item {
  icon: IconName;
  title: string;
  subtitle?: string;
  href: Href;
  right?: React.ReactNode;
}

export function StudentHome() {
  const { db, me, user, id, hostel, now } = useStudent();
  const t = useT();
  const f = useFormat();
  const wide = useIsWide();
  const today = dayOf(now);
  const { status, event } = presenceOf(db, id, now);
  const look = PRESENCE_LOOK[status];

  const notices = visibleNotices(db, id);
  const emergency = notices.find((n) => n.emergency && !n.readBy.includes(id));
  const unreadNotices = notices.filter((n) => (n.mustRead || n.emergency) && !n.readBy.includes(id)).length;
  const votes = db.polls.filter((p) => p.hostelId === hostel.id && !p.cancelled && pollOpen(p, now) && p.eligible.includes(id) && !p.voters.includes(id)).length;
  const meeting = visibleMeetings(db, id)
    .filter((m) => meetingPhase(m, now) !== 'past')
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const leave = db.leaves
    .filter((l) => l.userId === id && ['requested', 'approved', 'out', 'overdue'].includes(leaveState(db, l, now)))
    .sort((a, b) => a.from.localeCompare(b.from))[0];
  const toConfirm = db.complaints.find((c) => c.userId === id && complaintStatus(c, now) === 'fixed');
  const nextMeal = [today, addDays(today, 1)].flatMap((day) => MEALS.map((meal) => ({ day, meal }))).find(({ day, meal }) => at(day, hostel.mealTimes[meal]) > now)!;
  const skip = mealSkip(db, id, nextMeal.day, nextMeal.meal);

  const items: Item[] = [
    {
      icon: 'restaurant-outline',
      title: t('home.nextMeal', { meal: t(`meal.${nextMeal.meal}`), time: f.clock(hostel.mealTimes[nextMeal.meal]) }),
      subtitle: skip ? t(skip === 'leave' ? 'mess.onLeave' : 'mess.skipped') : dishesFor(db, hostel.id, nextMeal.day, nextMeal.meal).dishes.map((d) => d.name).join(', '),
      href: '/mess',
    },
    ...(leave ? [{ icon: 'airplane-outline' as const, title: t('home.activeLeave'), subtitle: `${leave.destination} · ${f.date(leave.from)}`, href: '/leave' as Href, right: <LeaveBadge state={leaveState(db, leave, now)} /> }] : []),
    ...(toConfirm ? [{ icon: 'construct-outline' as const, title: t('complaint.isFixed'), subtitle: toConfirm.text, href: `/complaints/${toConfirm.id}` as Href }] : []),
    ...(unreadNotices ? [{ icon: 'megaphone-outline' as const, title: t('home.unreadNotices', { count: unreadNotices }), href: '/notices' as Href }] : []),
    ...(votes ? [{ icon: 'checkbox-outline' as const, title: t('home.openVotes', { count: votes }), href: '/votes' as Href }] : []),
    ...(meeting ? [{ icon: 'calendar-outline' as const, title: meeting.title, subtitle: `${meetingPhase(meeting, now) === 'now' ? t('meeting.now') : f.when(meeting.startsAt)} · ${meeting.place}`, href: '/meetings' as Href }] : []),
  ];
  const more = SECTIONS.student.filter((s) => !s.tab);

  return (
    <Screen title={t('home.hello', { name: user.name.split(' ')[0] })} subtitle={user.room && t('common.room', { room: user.room })} actions={<NotificationBell />} night={null} maxWidth={720}>
      {emergency && <Banner tone="danger" icon="warning" title={emergency.title} message={emergency.body} action={<Button label={t('home.open')} size="sm" variant="danger" onPress={() => router.push('/notices')} />} />}
      {!wide && me.contexts.length > 1 && <ContextButton />}
      <Card onPress={() => router.push('/status')} style={{ backgroundColor: tones[look.tone].bg, borderColor: tones[look.tone].bg }}>
        <Row gap={space.lg}>
          <Icon name={look.icon} size={34} color={tones[look.tone].fg} />
          <Stack gap={0} style={{ flex: 1 }}>
            <Text variant="h1" color={colors.ink}>
              {t(`presence.${status}`)}
            </Text>
            <Text variant="small">{event ? `${t(`source.${event.source}`)}, ${f.when(event.at)}` : t('status.none')}</Text>
          </Stack>
          <Icon name="chevron-forward" size={20} color={colors.muted} />
        </Row>
      </Card>
      <Section title={t('home.quick')}>
        <Row wrap>
          <Button label={t('leave.new')} icon="airplane-outline" onPress={() => router.push('/leave/new')} />
          <Button label={t('complaint.new')} icon="construct-outline" variant="secondary" onPress={() => router.push('/complaints/new')} />
          {hostel.gateScan && <Button label={t('nav.gateScan')} icon="qr-code-outline" variant="secondary" onPress={() => router.push('/gate-scan')} />}
        </Row>
      </Section>
      <Section title={t('home.today')}>
        <List>
          {items.map((item, i) => (
            <ListItem key={item.title} icon={item.icon} iconTone="brand" title={item.title} subtitle={item.subtitle} right={item.right} onPress={() => router.push(item.href)} last={i === items.length - 1} />
          ))}
        </List>
      </Section>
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
