import { router } from 'expo-router';
import { View } from 'react-native';

import { LanguagePicker } from '@/components/public-screen';
import { ContextButton, useContextName } from '@/components/shell';
import { Avatar, Badge, Banner, Card, List, ListItem, Row, Screen, Section, Text, Toggle, useFeedback } from '@/components/ui';
import { useMe, useStore } from '@/data/store';
import type { NotificationKind, Role } from '@/data/types';
import { useT } from '@/i18n';
import { colors, space } from '@/theme';

type Mutable = Exclude<NotificationKind, 'emergency' | 'account'>;

/** Only the kinds each role actually receives (README section 13). */
const KINDS: Record<Role, Mutable[]> = {
  student: ['leave', 'curfew', 'complaint', 'menu', 'notice', 'vote', 'meeting'],
  warden: ['leave', 'curfew', 'complaint', 'notice', 'vote'],
  admin: ['leave', 'curfew', 'complaint'],
  platform: [],
};

export default function More() {
  const me = useMe();
  const { db, toggleMute, signOut, reset } = useStore();
  const { confirm, toast } = useFeedback();
  const t = useT();
  const nameOf = useContextName();
  if (!me) return null;
  const muted = db.muted[me.user.id] ?? [];
  const kinds = KINDS[me.role];

  return (
    <Screen title={t('more.title')} maxWidth={720}>
      <Card style={{ gap: space.lg }}>
        <Row gap={space.lg}>
          <Avatar name={me.user.name} size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="h2" color={colors.ink}>
              {me.user.name}
            </Text>
            <Text variant="small" color={colors.muted}>
              {[me.user.phone, me.user.email].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </Row>
        <ContextButton />
      </Card>

      <Section title={t('more.roles')}>
        <Row wrap>
          {me.user.assignments.map((a) => (
            <Badge
              key={a.role}
              label={`${t(`role.${a.role}`)} · ${a.hostelIds.map((hostelId) => nameOf({ role: a.role, hostelId })).join(', ') || (a.role === 'platform' ? t('switch.platform') : t('switch.all'))}`}
              tone={a.role === me.role ? 'brand' : 'neutral'}
              dot={false}
            />
          ))}
        </Row>
      </Section>

      <Section title={t('more.language')}>
        <LanguagePicker />
      </Section>

      <Section title={t('more.notifications')}>
        <Card>
          {kinds.map((kind) => (
            <Toggle key={kind} label={t(`more.kind.${kind}`)} value={!muted.includes(kind)} onChange={() => toggleMute(kind)} />
          ))}
          <Text variant="small" color={colors.muted}>
            {t('more.alwaysOn')}
          </Text>
        </Card>
      </Section>

      <Banner tone="info" icon="shield-checkmark-outline" title={t('more.privacy')} message={t(me.role === 'student' ? 'more.privacyStudent' : 'more.privacyStaff')} />

      <List>
        <ListItem
          icon="refresh-outline"
          title={t('more.reset')}
          subtitle={t('more.resetHint')}
          onPress={async () => {
            if (!(await confirm({ title: t('more.reset'), message: t('more.resetMessage'), confirmLabel: t('more.resetConfirm'), destructive: true }))) return;
            reset();
            toast(t('more.resetDone'));
            router.replace('/login');
          }}
        />
        <ListItem
          icon="log-out-outline"
          iconTone="danger"
          title={t('more.signOut')}
          onPress={async () => {
            if (!(await confirm({ title: t('more.signOut'), message: t('more.signOutMessage'), confirmLabel: t('more.signOut') }))) return;
            signOut();
            router.replace('/login');
          }}
          last
        />
      </List>
    </Screen>
  );
}
