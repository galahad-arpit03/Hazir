import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { addDays, at, dayOf, weekday, type Day } from '@/lib/dates';
import { useFormat } from '@/lib/format';
import { colors, radius, space } from '@/theme';
import { Sheet } from './layout';
import { Icon, IconButton, Row, Text } from './primitives';

/** A date chosen from a month calendar. Days before `min` cannot be picked. */
export function DateField({ label, value, onChange, min }: { label: string; value: Day; onChange: (day: Day) => void; min?: Day }) {
  const t = useT();
  const f = useFormat();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value.slice(0, 7));
  const first = `${month}-01`;
  const move = (n: number) => {
    const d = at(first);
    setMonth(dayOf(new Date(d.getFullYear(), d.getMonth() + n, 1)).slice(0, 7));
  };
  const start = addDays(first, -weekday(first));
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));

  return (
    <View style={{ gap: 6, flexGrow: 1, flexShrink: 1, minWidth: 140 }}>
      <Text variant="smallStrong" color={colors.ink}>
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${f.day(value)}`}
        onPress={() => {
          setMonth(value.slice(0, 7));
          setOpen(true);
        }}
        style={styles.field}>
        <Icon name="calendar-outline" size={18} color={colors.muted} />
        <Text variant="bodyStrong" color={colors.ink}>
          {f.day(value)}
        </Text>
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        <Row justify="space-between">
          <IconButton icon="chevron-back" label={t('date.previous')} onPress={() => move(-1)} />
          <Text variant="h3">{f.month(at(first))}</Text>
          <IconButton icon="chevron-forward" label={t('date.next')} onPress={() => move(1)} />
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {days.slice(0, 7).map((d) => (
            <View key={d} style={styles.cell}>
              <Text variant="caption" color={colors.muted}>
                {f.weekday(d)}
              </Text>
            </View>
          ))}
          {days.map((d) => {
            if (!d.startsWith(month)) return <View key={d} style={styles.cell} />;
            const disabled = !!min && d < min;
            const selected = d === value;
            return (
              <Pressable
                key={d}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={f.date(d)}
                aria-selected={selected} aria-disabled={disabled}
                onPress={() => {
                  onChange(d);
                  setOpen(false);
                }}
                style={[styles.cell, selected && { backgroundColor: colors.brand, borderRadius: radius.md }]}>
                <Text variant="bodyStrong" color={selected ? colors.inverse : disabled ? colors.borderStrong : colors.ink}>
                  {Number(d.slice(8))}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: radius.md,
    borderColor: colors.borderStrong,
    paddingHorizontal: space.md,
    backgroundColor: colors.surface,
  },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
});
