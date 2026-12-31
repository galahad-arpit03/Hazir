import { useState } from 'react';

import { dishesFor, mealState } from '@/data/student';
import { MEALS, type Allergen, type Dish, type Meal } from '@/data/types';
import { changeMenu, dishRatings, mealCount } from '@/data/warden';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';
import { addDays, at, dayOf, type Day } from '@/lib/dates';
import { useFormat } from '@/lib/format';
import { colors, space } from '@/theme';
import { Badge, Banner, Button, Card, Chips, ChoiceList, Field, List, ListItem, Row, Screen, Section, Sheet, Stack, Text, Toggle } from '../ui';
import { useDesk } from './desk';

const ALLERGENS: Allergen[] = ['milk', 'gluten', 'nuts', 'egg', 'soy'];

export function WardenMess() {
  const { db, now, hostel } = useDesk();
  const t = useT();
  const f = useFormat();
  const today = dayOf(now);
  const [day, setDay] = useState<Day>(today);
  const [editing, setEditing] = useState<Meal | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const rated = dishRatings(db, hostel.id, now);

  return (
    <Screen title={t('nav.mess')} back="/home" maxWidth={860}>
      <Chips value={day} onChange={setDay} options={days.map((value) => ({ value, label: f.day(value) }))} />
      {MEALS.map((meal) => {
        const { dishes, changed } = dishesFor(db, hostel.id, day, meal);
        const count = mealCount(db, hostel.id, day, meal);
        const state = mealState(hostel, day, meal, now);
        const cutoff = new Date(at(day, hostel.mealTimes[meal]).getTime() - hostel.mealCutoffHours * 3_600_000);
        return (
          <Card key={meal}>
            <Stack gap={space.sm}>
              <Row justify="space-between">
                <Text variant="h3" color={colors.ink}>
                  {t(`meal.${meal}`)} · {f.clock(hostel.mealTimes[meal])}
                </Text>
                {changed && <Badge label={t('mess.changed')} tone="info" />}
              </Row>
              <Text>{dishes.map((d) => d.name).join(', ') || t('mess.none')}</Text>
              <Row align="flex-end">
                <Text variant="display" color={colors.brand} tabular>
                  {count.eating}
                </Text>
                <Text style={{ paddingBottom: 6 }}>{t('menu.eating')}</Text>
              </Row>
              <Text variant="small" color={colors.muted}>
                {t('menu.sum', count)} · {state === 'open' ? t('menu.countOpen', { time: f.when(cutoff.toISOString()) }) : t('menu.countFinal')}
              </Text>
              {state !== 'served' && <Button label={t('menu.edit')} accessibilityLabel={`${t('menu.edit')}: ${t(`meal.${meal}`)}`} size="sm" variant="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => setEditing(meal)} />}
            </Stack>
          </Card>
        );
      })}
      {rated.length > 0 && (
        <Section title={t('menu.best')}>
          <Text variant="small" color={colors.muted}>
            {t('menu.ratings')}
          </Text>
          <Ratings rows={rated.slice(0, 3)} />
          <Text variant="h3">{t('menu.worst')}</Text>
          <Ratings rows={rated.slice(3).slice(-3).reverse()} />
        </Section>
      )}
      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing ? `${t(`meal.${editing}`)}, ${f.day(day)}` : ''}>
        {editing && <MenuForm day={day} meal={editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </Screen>
  );
}

function Ratings({ rows }: { rows: { name: string; average: number; count: number }[] }) {
  const t = useT();
  return (
    <List>
      {rows.map((r, i) => (
        <ListItem key={r.name} title={r.name} subtitle={t('menu.score', { score: r.average.toFixed(1), count: r.count })} last={i === rows.length - 1} />
      ))}
    </List>
  );
}

function MenuForm({ day, meal, onDone }: { day: Day; meal: Meal; onDone: () => void }) {
  const { db, run, hostel, done } = useDesk();
  const t = useT();
  const f = useFormat();
  const [dishes, setDishes] = useState<Dish[]>(() => dishesFor(db, hostel.id, day, meal).dishes);
  const [scope, setScope] = useState<'day' | 'week'>('day');
  const [problem, setProblem] = useState<'dishes' | 'served' | null>(null);
  const clearing = editing(() => setProblem(null));
  const edit = (i: number, change: Partial<Dish>) => clearing(setDishes)((old) => old.map((d, n) => (n === i ? { ...d, ...change } : d)));
  const save = () => {
    const found = run(changeMenu, day, meal, dishes, scope === 'week');
    if (found) return setProblem(found);
    done(null, 'common.saved');
    onDone();
  };
  return (
    <>
      {dishes.map((d, i) => (
        <Card key={i} flat>
          <Stack gap={space.sm}>
            <Field label={`${t('menu.dish')} ${i + 1}`} value={d.name} onChangeText={(name) => edit(i, { name })} />
            <Toggle label={t('menu.veg')} value={d.veg} onChange={(veg) => edit(i, { veg })} />
            <Text variant="smallStrong">{t('menu.allergens')}</Text>
            <Row wrap>
              {ALLERGENS.map((a) => {
                const on = d.allergens.includes(a);
                return <Button key={a} label={t(`allergen.${a}`)} size="sm" icon={on ? 'checkmark' : undefined} variant={on ? 'primary' : 'secondary'} accessibilityRole="checkbox" aria-checked={on} onPress={() => edit(i, { allergens: on ? d.allergens.filter((x) => x !== a) : [...d.allergens, a] })} />;
              })}
            </Row>
            <Button label={t('common.remove')} size="sm" variant="ghost" style={{ alignSelf: 'flex-start' }} onPress={() => setDishes((old) => old.filter((_, n) => n !== i))} />
          </Stack>
        </Card>
      ))}
      <Button label={t('menu.addDish')} icon="add" variant="secondary" onPress={() => setDishes((old) => [...old, { name: '', veg: true, allergens: [] }])} />
      <ChoiceList
        value={scope}
        onChange={setScope}
        options={[
          { value: 'day', label: t('menu.onlyDay', { day: f.day(day) }) },
          { value: 'week', label: t('menu.everyWeek', { weekday: f.weekday(day) }) },
        ]}
      />
      {problem && <Banner tone="danger" icon="alert-circle-outline" title={t(problem === 'dishes' ? 'menu.error' : 'menu.served')} />}
      <Button label={t('common.save')} onPress={save} />
    </>
  );
}
