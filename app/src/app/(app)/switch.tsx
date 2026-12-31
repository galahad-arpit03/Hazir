import { router } from 'expo-router';

import { useContextName } from '@/components/shell';
import { Badge, List, ListItem, Screen } from '@/components/ui';
import { sameContext } from '@/data/logic';
import { useMe, useStore } from '@/data/store';
import { useT } from '@/i18n';

export default function SwitchContext() {
  const me = useMe();
  const { switchContext } = useStore();
  const t = useT();
  const nameOf = useContextName();
  if (!me) return null;
  return (
    <Screen title={t('switch.title')} subtitle={t('switch.subtitle')} back maxWidth={720}>
      <List>
        {me.contexts.map((c, i) => {
          const current = sameContext(c, me);
          return (
            <ListItem
              key={`${c.role}-${c.hostelId}`}
              icon={c.hostelId === 'all' ? 'albums-outline' : 'business-outline'}
              iconTone="brand"
              title={nameOf(c)}
              subtitle={c.hostelId === 'all' ? `${t(`role.${c.role}`)} · ${t('switch.allHint')}` : t(`role.${c.role}`)}
              right={current ? <Badge label={t('switch.current')} tone="brand" icon="checkmark" /> : undefined}
              onPress={() => {
                switchContext(c);
                router.dismissTo('/home');
              }}
              last={i === me.contexts.length - 1}
            />
          );
        })}
      </List>
    </Screen>
  );
}
