import { STATUSES } from '@/data/warden';
import type { PresenceStatus } from '@/data/types';
import { useT } from '@/i18n';
import { colors, space, tones } from '@/theme';
import { PRESENCE_LOOK } from '../student';
import { Card, Grid, Icon, Row, Text } from '../ui';

/** The five large counts. With `onPick`, tapping one opens its list. */
export function StatusCounts({ counts, selected, onPick }: { counts: Record<PresenceStatus, number>; selected?: PresenceStatus; onPick?: (status: PresenceStatus) => void }) {
  const t = useT();
  return (
    <Grid gap={space.sm}>
      {STATUSES.map((status) => {
        const { icon, tone } = PRESENCE_LOOK[status];
        return (
          <Card
            key={status}
            onPress={onPick && (() => onPick(status))}
            accessibilityLabel={`${t(`presence.${status}`)}: ${counts[status]}`}
            style={{ flexGrow: 1, flexBasis: 104, padding: space.md, gap: 2, backgroundColor: tones[tone].bg, borderWidth: 2, borderColor: selected === status ? tones[tone].fg : tones[tone].bg }}>
            <Row justify="space-between">
              <Text variant="display" color={colors.ink} tabular>
                {counts[status]}
              </Text>
              <Icon name={icon} size={20} color={tones[tone].fg} />
            </Row>
            <Text variant="smallStrong" color={colors.ink}>
              {t(`presence.${status}`)}
            </Text>
          </Card>
        );
      })}
    </Grid>
  );
}
