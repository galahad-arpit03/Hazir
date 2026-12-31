import { useState } from 'react';
import { View } from 'react-native';

import { useExports } from '@/components/admin/exports';
import { NoHostels, useOffice } from '@/components/admin/office';
import { forRoles } from '@/components/roles';
import { Button, Card, Row, Screen, Section, Segmented, Stack, Text, Progress, KeyValue } from '@/components/ui';
import { reportFigures } from '@/data/admin';
import { useT } from '@/i18n';
import { colors } from '@/theme';

const DAYS = ['7', '30', '90'] as const;
const FEES = ['paid', 'partPaid', 'due'] as const;
const NIGHT = ['seen', 'late', 'notReachable', 'notFound'] as const;

/** One measure as a bar. The figure is always written, so the bar's length is never the only way to read it. */
function Bar({ label, value, of }: { label: string; value: number; of: number }) {
  const t = useT();
  return (
    <View style={{ gap: 4 }}>
      <Row justify="space-between">
        <Text style={{ flexShrink: 1 }}>{label}</Text>
        <Text variant="bodyStrong" color={colors.ink} tabular>
          {t('reports.share', { value, percent: of ? Math.round((value / of) * 100) : 0 })}
        </Text>
      </Row>
      <Progress value={of ? value / of : 0} />
    </View>
  );
}

function Reports() {
  const { db, now, hostels } = useOffice();
  const t = useT();
  const [days, setDays] = useState<(typeof DAYS)[number]>('30');
  const { exports, save } = useExports(Number(days));
  if (!hostels.length) return <NoHostels title={t('nav.reports')} />;
  const r = reportFigures(db, hostels.map((h) => h.id), now, Number(days));
  const fees = FEES.reduce((n, key) => n + r.fees[key], 0);
  const checks = NIGHT.reduce((n, key) => n + r.night[key], 0);
  const nothing = <Text color={colors.muted}>{t('reports.none')}</Text>;

  return (
    <Screen title={t('nav.reports')} subtitle={hostels.length === 1 ? hostels[0].name : t('switch.all')} back="/home" maxWidth={860}>
      <Segmented value={days} onChange={setDays} options={DAYS.map((value) => ({ value, label: t('reports.days', { count: value }) }))} />

      <Section title={t('reports.beds')}>
        <Card>
          <Stack>
            {r.byHostel.map((h) => (
              <Bar key={h.id} label={hostels.find((x) => x.id === h.id)!.name} value={h.occupied} of={h.beds} />
            ))}
            <KeyValue label={t('bed.vacant')} value={String(r.beds.vacant)} />
            <KeyValue label={t('bed.reserved')} value={String(r.beds.reserved)} />
            <KeyValue label={t('bed.blocked')} value={String(r.beds.blocked)} />
            <Text variant="small">{t('reports.asOfNow')}</Text>
          </Stack>
        </Card>
      </Section>

      <Section title={t('reports.night')}>
        <Card>
          <Stack>
            {checks === 0 ? nothing : NIGHT.map((key) => <Bar key={key} label={t(`curfew.result.${key}`)} value={r.night[key]} of={checks} />)}
            <Text variant="small">{t('reports.nightHint', { count: r.night.nights })}</Text>
          </Stack>
        </Card>
      </Section>

      <Section title={t('nav.complaints')}>
        <Card>
          <Stack>
            <KeyValue label={t('complaint.raised')} value={String(r.complaints.raised)} />
            <KeyValue label={t('desk.complaint.open')} value={String(r.complaints.open)} />
            <KeyValue label={t('desk.complaint.late')} value={String(r.complaints.late)} />
            <KeyValue label={t('reports.fixTime')} value={r.complaints.averageFixHours === null ? '–' : t('reports.hours', { count: Math.round(r.complaints.averageFixHours) })} />
            {r.complaints.categories.map((c) => (
              <Bar key={c.category} label={t(`complaint.cat.${c.category}`)} value={c.count} of={r.complaints.raised} />
            ))}
          </Stack>
        </Card>
      </Section>

      <Section title={t('nav.leave')}>
        <Card>
          <Stack>
            <KeyValue label={t('reports.leaves')} value={String(r.leave.count)} />
            <KeyValue label={t('reports.away')} value={String(r.leave.away)} />
          </Stack>
        </Card>
      </Section>

      <Section title={t('room.fees')}>
        <Card>
          <Stack>
            {fees === 0 ? nothing : FEES.map((key) => <Bar key={key} label={t(`room.fee.${key}`)} value={r.fees[key]} of={fees} />)}
            <Text variant="small">{t('reports.asOfNow')}</Text>
          </Stack>
        </Card>
      </Section>

      <Section title={t('reports.exports')}>
        <Card>
          <Stack>
            <Text variant="small">{t('reports.exportsHint')}</Text>
            <Row wrap>
              {exports.map((e) => (
                <Button key={e.name} label={e.label} icon="download-outline" size="sm" variant="secondary" onPress={() => save(e)} />
              ))}
            </Row>
          </Stack>
        </Card>
      </Section>
    </Screen>
  );
}

export default forRoles({ admin: Reports });
