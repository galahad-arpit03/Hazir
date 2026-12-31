import { router } from 'expo-router';

import { forRoles } from '@/components/coming-soon';
import { PRESENCE_LOOK, useEventLine, useStudent } from '@/components/student';
import { Banner, Button, Card, Icon, List, ListItem, Row, Screen, Section, Stack, Text } from '@/components/ui';
import { canTrack, locationSetup, presenceHistory, presenceOf, pretendCrossing } from '@/data/student';
import type { Zone } from '@/data/types';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors, space, tones } from '@/theme';

const ZONES: Zone[] = ['hostel', 'campus', 'out'];

function MyStatus() {
  const { db, run, id, now, hostel } = useStudent();
  const t = useT();
  const f = useFormat();
  const eventLine = useEventLine();
  const { status, event } = presenceOf(db, id, now);
  const look = PRESENCE_LOOK[status];
  const tracking = canTrack(locationSetup(db, id));
  const history = presenceHistory(db, id);

  return (
    <Screen title={t('nav.status')} subtitle={t('status.subtitle')} maxWidth={720}>
      <Card style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, backgroundColor: tones[look.tone].bg, borderColor: tones[look.tone].bg }}>
        <Icon name={look.icon} size={44} color={tones[look.tone].fg} />
        <Text variant="display" color={colors.ink}>
          {t(`presence.${status}`)}
        </Text>
        <Text>{event ? `${t(`source.${event.source}`)}, ${f.when(event.at)}` : t('status.none')}</Text>
      </Card>

      {!tracking && (
        <Banner tone="warning" icon="location-outline" title={t('status.setupNeeded')} message={t('status.setupNeededHint')} action={<Button label={t('home.open')} size="sm" onPress={() => router.push('/setup')} />} />
      )}

      <Card style={{ gap: space.md }}>
        <Text variant="h3">{t('status.pretend')}</Text>
        <Text variant="small" color={colors.muted}>
          {t('status.pretendHint')}
        </Text>
        <Row wrap>
          {ZONES.map((zone) => (
            <Button key={zone} label={t(`presence.${zone}`)} size="sm" variant="secondary" disabled={!tracking} onPress={() => run(pretendCrossing, zone)} />
          ))}
        </Row>
      </Card>

      <List>
        <ListItem icon="options-outline" title={t('nav.setup')} onPress={() => router.push('/setup')} last={!hostel.gateScan} />
        {hostel.gateScan && <ListItem icon="qr-code-outline" title={t('nav.gateScan')} onPress={() => router.push('/gate-scan')} last />}
      </List>

      {history.length > 0 && (
        <Section title={t('status.history')}>
          <List>
            {history.map((e, i) => (
              <ListItem
                key={e.id}
                icon={PRESENCE_LOOK[e.status].icon}
                iconTone={PRESENCE_LOOK[e.status].tone}
                title={t(`presence.${e.status}`)}
                subtitle={eventLine(e)}
                last={i === history.length - 1}
              />
            ))}
          </List>
        </Section>
      )}

      <Banner tone="neutral" icon="chatbubble-outline" title={t('status.wrong')} message={t('status.wrongHint')} />
      <Card>
        <Stack gap={space.sm}>
          <Text variant="h3">{t('status.privacy')}</Text>
          <Text>{t('status.privacyWhat')}</Text>
          <Text>{t('status.privacyWho')}</Text>
          <Text>{t('status.privacyWhen')}</Text>
        </Stack>
      </Card>
    </Screen>
  );
}

export default forRoles({ student: MyStatus });
