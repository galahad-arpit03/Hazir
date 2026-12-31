import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { useStudent } from '@/components/student';
import { Badge, Button, Card, Chips, Icon, Row, Screen, Stack, Text, useFeedback } from '@/components/ui';
import { WardenMess } from '@/components/warden/mess';
import { canRate, dishesFor, mealSkip, mealState, rateMeal, toggleMealSkip } from '@/data/student';
import { MEALS, type Meal, type Score } from '@/data/types';
import { useT } from '@/i18n';
import { addDays, dayOf, type Day } from '@/lib/dates';
import { useFormat } from '@/lib/format';
import { colors, space } from '@/theme';

function MessMenu() {
  const { now, hostel } = useStudent();
  const t = useT();
  const f = useFormat();
  const today = dayOf(now);
  const [day, setDay] = useState<Day>(today);
  const days = Array.from({ length: 8 }, (_, i) => addDays(today, i - 1));
  return (
    <Screen title={t('nav.mess')} subtitle={t('mess.cutoff', { hours: hostel.mealCutoffHours })} maxWidth={720}>
      <Chips value={day} onChange={setDay} options={days.map((value) => ({ value, label: f.day(value) }))} />
      {MEALS.map((meal) => (
        <MealCard key={meal} day={day} meal={meal} />
      ))}
    </Screen>
  );
}

function MealCard({ day, meal }: { day: Day; meal: Meal }) {
  const { db, run, id, now, hostel } = useStudent();
  const { toast } = useFeedback();
  const t = useT();
  const f = useFormat();
  const { dishes, changed } = dishesFor(db, hostel.id, day, meal);
  const state = mealState(hostel, day, meal, now);
  const skip = mealSkip(db, id, day, meal);
  const score = db.mealRatings.find((r) => r.userId === id && r.day === day && r.meal === meal)?.score;
  const toggle = () => {
    if (run(toggleMealSkip, day, meal)) toast(t('mess.locked'), 'warning');
  };

  return (
    <Card>
      <Stack>
        <Row justify="space-between">
          <Text variant="h3" color={colors.ink} style={{ flexShrink: 1 }}>
            {t(`meal.${meal}`)} · {f.clock(hostel.mealTimes[meal])}
          </Text>
          {changed && <Badge label={t('mess.changed')} tone="info" />}
        </Row>
        {dishes.length === 0 && <Text color={colors.muted}>{t('mess.none')}</Text>}
        {dishes.map((d) => (
          <Row key={d.name} align="flex-start">
            <Icon name={d.veg ? 'leaf' : 'restaurant'} size={16} color={d.veg ? colors.success : colors.danger} />
            <Stack gap={0} style={{ flex: 1 }}>
              <Text color={colors.ink}>
                {d.name}{' '}
                <Text variant="small" color={d.veg ? colors.success : colors.danger}>
                  {t(d.veg ? 'mess.veg' : 'mess.nonVeg')}
                </Text>
              </Text>
              {d.allergens.length > 0 && (
                <Text variant="small" color={colors.muted}>
                  {t('mess.contains', { list: d.allergens.map((a) => t(`allergen.${a}`)).join(', ') })}
                </Text>
              )}
            </Stack>
          </Row>
        ))}
        {skip === 'leave' && <Badge label={t('mess.onLeave')} tone="violet" icon="airplane" />}
        {skip === 'skipped' && <Badge label={t('mess.skipped')} tone="warning" />}
        {state === 'open' && skip !== 'leave' && dishes.length > 0 && (
          <Button label={t(skip ? 'mess.undo' : 'mess.skip')} size="sm" variant={skip ? 'soft' : 'secondary'} style={{ alignSelf: 'flex-start' }} onPress={toggle} />
        )}
        {state === 'locked' && !skip && (
          <Text variant="small" color={colors.muted}>
            {t('mess.locked')}
          </Text>
        )}
        {canRate(db, id, day, meal, now) && (
          <Row wrap gap={space.sm}>
            <Text variant="small">{t('mess.rate')}</Text>
            {([3, 2, 1] as Score[]).map((s) => (
              <Button key={s} label={t(`mess.score.${s}`)} size="sm" variant={score === s ? 'primary' : 'secondary'} onPress={() => run(rateMeal, day, meal, s)} />
            ))}
          </Row>
        )}
      </Stack>
    </Card>
  );
}

export default forRoles({ student: MessMenu, warden: WardenMess });
