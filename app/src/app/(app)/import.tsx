import { useState } from 'react';

import { HostelChips, NoHostels, useChosenHostel } from '@/components/admin/office';
import { forRoles } from '@/components/roles';
import { Badge, Banner, Button, Card, Chips, Field, List, ListItem, Row, Screen, Section, Segmented, Stack, Text, Toggle, useFeedback } from '@/components/ui';
import { promote, vacate } from '@/data/admin';
import { COLUMNS, HEADINGS, importStudents, MAX_IMPORT, previewImport, readStudents, type CheckedRow, type ImportRow } from '@/data/import';
import type { Hostel } from '@/data/types';
import { residentsOf, toCsv, vacantBeds } from '@/data/warden';
import { useT } from '@/i18n';
import { sampleCode } from '@/lib/code';
import { pickText } from '@/lib/pick-file';
import { saveCsv } from '@/lib/save-file';
import { colors } from '@/theme';

function ImportPage() {
  const { hostel } = useChosenHostel();
  const t = useT();
  const [tab, setTab] = useState<'add' | 'year'>('add');
  if (!hostel) return <NoHostels title={t('nav.import')} />;
  return (
    <Screen title={t('nav.import')} back="/home" maxWidth={860}>
      <HostelChips value={hostel.id} />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'add', label: t('import.add') },
          { value: 'year', label: t('import.yearEnd') },
        ]}
      />
      {tab === 'add' ? <AddMany key={hostel.id} hostel={hostel} /> : <YearEnd key={hostel.id} hostel={hostel} />}
    </Screen>
  );
}

function AddMany({ hostel }: { hostel: Hostel }) {
  const { db, run, now } = useChosenHostel();
  const { toast } = useFeedback();
  const t = useT();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<'empty' | 'headings' | 'tooMany' | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [checked, setChecked] = useState<CheckedRow[] | null>(null);
  const [saved, setSaved] = useState(false);
  const good = checked?.filter((r) => !r.problem) ?? [];

  const attempt = (work: Promise<unknown>) => work.catch(() => toast(t('import.fileError'), 'danger'));
  const check = (input: string) => {
    const read = readStudents(input);
    if ('problem' in read) return setProblem(read.problem);
    setRows(read.rows);
    // Tried on a copy: nothing is saved until the admin has looked at every row.
    setChecked(run(previewImport, hostel.id, read.rows));
  };
  const pick = async () => {
    const picked = await pickText();
    if (picked === null) return;
    setText(picked);
    setProblem(null);
    check(picked);
  };
  const template = () => saveCsv('hazir-students.csv', toCsv([COLUMNS.map((c) => HEADINGS[c]), ['Uma Das', '9000000050', 'CS2501', 'B.Tech', '1', 'No', 'R Das', '9000000051', '', '']]));
  const codes = () => saveCsv('hazir-codes.csv', toCsv([[t('add.name'), t('student.phone'), t('invite.code'), t('invite.room')], ...good.map((r) => [r.row.name, r.row.phone, r.code, `${r.room} ${r.bed}`])]));

  if (checked) {
    return (
      <>
        {saved ? (
          <Banner tone="success" icon="checkmark-circle-outline" title={t('import.done', { count: good.length })} message={t('import.doneHint')} />
        ) : (
          <Banner tone={good.length === checked.length ? 'success' : 'warning'} icon="list-outline" title={t('import.ready', { good: good.length, all: checked.length })} message={t('import.review')} />
        )}
        <List>
          {(saved ? good : checked).map((r, i, list) => (
            <ListItem
              key={i}
              title={r.row.name || '–'}
              subtitle={[r.row.rollNo, r.row.phone, r.room && t('bed.title', { room: r.room, bed: r.bed })].filter(Boolean).join(' · ')}
              meta={
                r.problem && (
                  <Text variant="small" color={colors.danger}>
                    {t(r.problem === 'year' || r.problem === 'full' ? `import.problem.${r.problem}` : `add.problem.${r.problem}`)}
                  </Text>
                )
              }
              right={saved ? <Text variant="smallStrong" selectable>{r.code}</Text> : <Badge label={t(r.problem ? 'import.skip' : 'import.ok')} tone={r.problem ? 'danger' : 'success'} />}
              last={i === list.length - 1}
            />
          ))}
        </List>
        <Row wrap>
          {saved ? (
            <Button label={t('import.saveCodes')} icon="download-outline" onPress={() => attempt(codes())} />
          ) : (
            <Button
              label={t('import.confirm', { count: good.length })}
              disabled={!good.length}
              onPress={() => {
                setChecked(run(importStudents, hostel.id, rows, sampleCode));
                setSaved(true);
              }}
            />
          )}
          <Button
            label={t(saved ? 'import.again' : 'common.back')}
            variant="secondary"
            onPress={() => {
              setChecked(null);
              if (saved) setText('');
              setSaved(false);
            }}
          />
        </Row>
      </>
    );
  }
  return (
    <Card>
      <Stack>
        <Text>{t('import.how', { max: MAX_IMPORT })}</Text>
        <Text variant="small" color={colors.muted}>
          {t('desk.vacant', { count: vacantBeds(db, hostel.id, now).length })} · {t('import.autoBed')}
        </Text>
        <Row wrap>
          <Button label={t('import.template')} icon="download-outline" size="sm" variant="secondary" onPress={() => attempt(template())} />
          <Button label={t('import.file')} icon="document-outline" size="sm" variant="secondary" onPress={() => attempt(pick())} />
        </Row>
        <Field
          label={t('import.paste')}
          value={text}
          onChangeText={(v) => {
            setText(v);
            setProblem(null);
          }}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          error={problem ? t(`import.problem.${problem}`, { max: MAX_IMPORT }) : undefined}
        />
        <Button label={t('import.check')} onPress={() => check(text)} />
      </Stack>
    </Card>
  );
}

function YearEnd({ hostel }: { hostel: Hostel }) {
  const { db, run, done } = useChosenHostel();
  const { confirm } = useFeedback();
  const t = useT();
  const residents = residentsOf(db, hostel.id);
  const years = [...new Set(residents.map((u) => u.student.year))].sort();
  const [picked, setPicked] = useState<number | null>(null);
  const year = picked !== null && years.includes(picked) ? picked : years[0];
  const [left, setLeft] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [error, setError] = useState(false);
  const batch = residents.filter((u) => u.student.year === year);
  const ids = batch.filter((u) => !left.includes(u.id)).map((u) => u.id);

  const up = async () => {
    if (await confirm({ title: t('year.promote'), message: t('year.promoteMessage', { count: ids.length, year: year + 1 }), confirmLabel: t('year.promote') })) done(run(promote, hostel.id, ids), 'common.saved');
  };
  const out = async () => {
    if (!note.trim()) return setError(true);
    if (await confirm({ title: t('year.vacate'), message: t('year.vacateMessage', { count: ids.length }), confirmLabel: t('year.vacate'), destructive: true })) done(run(vacate, hostel.id, ids, note), 'common.saved');
  };

  if (!batch.length) return <Banner icon="school-outline" title={t('common.nothing')} />;
  return (
    <>
      <Chips value={String(year)} onChange={(v) => setPicked(Number(v))} options={years.map((y) => ({ value: String(y), label: t('common.year', { year: y }), count: residents.filter((u) => u.student.year === y).length }))} />
      <Section title={t('year.chosen', { count: ids.length })}>
        <Card>
          {batch.map((u) => (
            <Toggle key={u.id} label={`${u.room} · ${u.name}`} value={!left.includes(u.id)} onChange={(on) => setLeft((old) => (on ? old.filter((x) => x !== u.id) : [...old, u.id]))} />
          ))}
        </Card>
      </Section>
      <Card>
        <Stack>
          <Button label={t('year.promote')} icon="arrow-up-outline" disabled={!ids.length} onPress={up} />
          <Field
            label={t('year.note')}
            hint={t('year.noteHint')}
            value={note}
            onChangeText={(v) => {
              setNote(v);
              setError(false);
            }}
            error={error ? t('common.reasonNeeded') : undefined}
          />
          <Button label={t('year.vacate')} icon="log-out-outline" variant="danger" disabled={!ids.length} onPress={out} />
        </Stack>
      </Card>
    </>
  );
}

export default forRoles({ admin: ImportPage });
