import { useState } from 'react';

import { HostelChips, NightPicker, NoHostels, useChosenHostel } from '@/components/admin/office';
import { Plan } from '@/components/admin/plan';
import { forRoles } from '@/components/roles';
import { PRESENCE_LOOK } from '@/components/student';
import { Banner, Button, Card, ChoiceList, Field, Row, Screen, Section, Segmented, Stack, Text, Toggle, useFeedback } from '@/components/ui';
import { saveBoundary, saveCampus, saveCurfew, type CurfewProblem } from '@/data/admin';
import type { Boundary, Hostel, Institution, Point } from '@/data/types';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';
import { MAX_CORNERS, zoneAt } from '@/lib/shape';
import { toNumber } from '@/lib/number';
import { colors } from '@/theme';

function Boundaries() {
  const { hostel, institution } = useChosenHostel();
  const t = useT();
  const [tab, setTab] = useState<'hostel' | 'campus' | 'curfew'>('hostel');
  if (!hostel) return <NoHostels title={t('nav.boundaries')} />;
  return (
    <Screen title={t('nav.boundaries')} back="/home" maxWidth={860}>
      <HostelChips value={hostel.id} />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'hostel', label: t('bound.hostel') },
          { value: 'campus', label: t('bound.campus') },
          { value: 'curfew', label: t('nav.curfew') },
        ]}
      />
      {tab === 'curfew' ? <CurfewForm key={hostel.id} hostel={hostel} /> : <ShapeForm key={`${tab}-${hostel.id}`} kind={tab} hostel={hostel} institution={institution} />}
    </Screen>
  );
}

function ShapeForm({ kind, hostel, institution }: { kind: 'hostel' | 'campus'; hostel: Hostel; institution: Institution }) {
  const { run, done } = useChosenHostel();
  const { confirm } = useFeedback();
  const t = useT();
  const saved = kind === 'hostel' ? hostel.boundary : institution.campus;
  const [points, setPoints] = useState<Point[]>(saved?.points ?? []);
  const [margin, setMargin] = useState(String(saved?.margin ?? 50));
  const [mode, setMode] = useState<'draw' | 'test'>(saved ? 'test' : 'draw');
  const [test, setTest] = useState<Point>();
  const [problem, setProblem] = useState<ReturnType<typeof saveCampus>>(null);
  const edit = editing(() => setProblem(null));

  const draft: Boundary = { points, margin: toNumber(margin) };
  const drawn: Boundary = { points, margin: draft.margin || 0 };
  const shape = points.length > 2 ? drawn : undefined;
  const [hostelShape, campusShape] = kind === 'hostel' ? [drawn, institution.campus] : [hostel.boundary, drawn];
  const zone = test && zoneAt(test, kind === 'hostel' ? shape : hostel.boundary, kind === 'campus' ? shape : institution.campus);
  const tap = (p: Point) => (mode === 'test' ? setTest(p) : points.length < MAX_CORNERS && edit(setPoints)([...points, p]));
  const save = () => {
    const found = kind === 'hostel' ? run(saveBoundary, hostel.id, draft) : run(saveCampus, draft);
    setProblem(found);
    if (!found && done(null, 'common.saved')) setMode('test');
  };
  const removeCampus = async () => {
    if (!(await confirm({ title: t('bound.noCampus'), message: t('bound.noCampusMessage'), confirmLabel: t('common.remove'), destructive: true }))) return;
    const found = run(saveCampus, null);
    setProblem(found);
    if (!found) setPoints([]);
  };

  return (
    <>
      <Banner tone="neutral" icon="flask-outline" title={t('common.sampleOnly')} message={t('bound.sample')} />
      <Card>
        <Stack>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'draw', label: t('bound.draw') },
              { value: 'test', label: t('bound.test') },
            ]}
          />
          <Text>{t(mode === 'draw' ? 'bound.drawHint' : 'bound.testHint')}</Text>
          <Plan hostel={hostelShape} campus={campusShape} active={kind} test={mode === 'test' ? test : undefined} onTap={tap} label={t('bound.plan')} />
          <Row wrap>
            <Text variant="small" color={colors.success}>
              ■ {hostel.name}
            </Text>
            <Text variant="small" color={colors.info}>
              ■ {t('bound.campus')}
            </Text>
            <Text variant="small" color={colors.muted}>
              {t('bound.corners', { count: points.length, max: MAX_CORNERS })}
            </Text>
          </Row>
          {mode === 'test' && zone && <Banner tone={PRESENCE_LOOK[zone].tone} icon={PRESENCE_LOOK[zone].icon} title={t('bound.result', { status: t(`presence.${zone}`) })} />}
          {mode === 'draw' && (
            <Row wrap>
              <Button label={t('bound.undo')} icon="arrow-undo-outline" size="sm" variant="secondary" disabled={!points.length} onPress={() => edit(setPoints)(points.slice(0, -1))} />
              <Button label={t('bound.clear')} size="sm" variant="secondary" disabled={!points.length} onPress={() => edit(setPoints)([])} />
            </Row>
          )}
          <Field label={t('bound.margin')} hint={t('bound.marginHint')} value={margin} onChangeText={edit(setMargin)} keyboardType="number-pad" maxLength={3} />
          {problem && <Banner tone="danger" icon="alert-circle-outline" title={t(`bound.problem.${problem}`)} />}
          <Button label={t('common.save')} onPress={save} />
          {kind === 'campus' && institution.campus && <Button label={t('bound.noCampus')} variant="ghost" onPress={removeCampus} />}
        </Stack>
      </Card>
    </>
  );
}

function CurfewForm({ hostel }: { hostel: Hostel }) {
  const { run, done } = useChosenHostel();
  const t = useT();
  const [on, setOn] = useState(!hostel.curfewOff);
  const [time, setTime] = useState(hostel.curfew);
  const [otherTime, setOtherTime] = useState(hostel.curfewOther?.time ?? '23:00');
  const [otherNights, setOtherNights] = useState(hostel.curfewOther?.nights ?? []);
  const [zone, setZone] = useState(hostel.curfewZone);
  const [grace, setGrace] = useState(String(hostel.graceMinutes));
  const [nights, setNights] = useState(hostel.randomCheck.nights);
  const [count, setCount] = useState(String(hostel.randomCheck.count));
  const [problem, setProblem] = useState<CurfewProblem | null>(null);
  const edit = editing(() => setProblem(null));
  const errorFor = (p: CurfewProblem) => (problem === p ? t(`curfewSet.problem.${p}`) : undefined);
  const save = () => {
    const found = run(saveCurfew, hostel.id, { curfew: time, curfewOff: !on, curfewZone: zone, graceMinutes: toNumber(grace), randomCheck: { nights, count: toNumber(count) }, curfewOther: { time: otherTime, nights: otherNights } });
    setProblem(found);
    if (!found) done(null, 'common.saved');
  };
  return (
    <>
      <Card>
        <Toggle label={t('curfewSet.on')} description={t('curfewSet.onHint')} value={on} onChange={edit(setOn)} />
      </Card>
      {on && (
        <>
          <Card>
            <Stack>
              <Field label={t('curfewSet.time')} value={time} onChangeText={edit(setTime)} maxLength={5} error={errorFor('time')} />
              <NightPicker label={t('curfewSet.otherNights')} value={otherNights} onChange={edit(setOtherNights)} />
              {otherNights.length > 0 && <Field label={t('curfewSet.otherTime')} value={otherTime} onChangeText={edit(setOtherTime)} maxLength={5} />}
              <Field label={t('curfewSet.grace')} hint={t('curfewSet.graceHint')} value={grace} onChangeText={edit(setGrace)} keyboardType="number-pad" maxLength={3} error={errorFor('grace')} />
            </Stack>
          </Card>
          <Section title={t('curfewSet.zone')}>
            <ChoiceList
              value={zone}
              onChange={edit(setZone)}
              options={[
                { value: 'hostel', label: t('curfewSet.zone.hostel') },
                { value: 'campus', label: t('curfewSet.zone.campus') },
              ]}
            />
            {problem === 'noCampus' && <Banner tone="danger" icon="alert-circle-outline" title={t('curfewSet.problem.noCampus')} />}
          </Section>
        </>
      )}
      <Section title={t('curfew.random')}>
        <Card>
          <Stack>
            <Text variant="small">{t('curfewSet.randomHint')}</Text>
            <NightPicker label={t('curfewSet.randomNights')} value={nights} onChange={edit(setNights)} />
            <Field label={t('curfewSet.randomCount')} value={count} onChangeText={edit(setCount)} keyboardType="number-pad" maxLength={2} error={errorFor('count')} />
          </Stack>
        </Card>
      </Section>
      <Button label={t('common.save')} size="lg" onPress={save} />
    </>
  );
}

export default forRoles({ admin: Boundaries });
