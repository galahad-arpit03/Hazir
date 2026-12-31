import { useState } from 'react';
import { Pressable } from 'react-native';

import { forRoles } from '@/components/coming-soon';
import { useStudent } from '@/components/student';
import { Badge, Banner, Button, Card, Field, Icon, Progress, Row, Screen, Section, Sheet, Stack, Text, useFeedback } from '@/components/ui';
import { WardenVotes } from '@/components/warden/votes';
import { castVote, pollOpen, pollResults, suggestTopic, toggleSupport } from '@/data/student';
import type { Poll } from '@/data/types';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors, radius, space } from '@/theme';

function Votes() {
  const { db, hostel, now } = useStudent();
  const t = useT();
  const polls = db.polls.filter((p) => p.hostelId === hostel.id && !p.cancelled);
  const open = polls.filter((p) => pollOpen(p, now)).sort((a, b) => a.closesAt.localeCompare(b.closesAt));
  const closed = polls.filter((p) => !pollOpen(p, now)).sort((a, b) => b.closesAt.localeCompare(a.closesAt));
  return (
    <Screen title={t('nav.votes')} back="/home" maxWidth={720}>
      {open.map((p) => (
        <PollCard key={p.id} poll={p} />
      ))}
      <Topics />
      {closed.length > 0 && (
        <Section title={t('vote.closed')}>
          {closed.map((p) => (
            <PollCard key={p.id} poll={p} />
          ))}
        </Section>
      )}
    </Screen>
  );
}

function PollCard({ poll: p }: { poll: Poll }) {
  const { db, run, id, now } = useStudent();
  const { confirm, toast } = useFeedback();
  const t = useT();
  const f = useFormat();
  const saved = p.ballots.find((b) => b.userId === id)?.optionIds ?? [];
  const [chosen, setChosen] = useState<string[]>(saved);
  const open = pollOpen(p, now);
  const onList = p.eligible.includes(id);
  const voted = p.voters.includes(id);
  const canVote = open && onList && !(p.secret && voted);
  const results = pollResults(p, now);
  const labelOf = (option: Poll['options'][number]) => (p.type === 'yesNo' ? t(option.id === 'yes' ? 'common.yes' : 'common.no') : option.label);
  const namesFor = (optionId: string) =>
    p.secret
      ? []
      : p.ballots.filter((b) => b.optionIds.includes(optionId)).map((b) => db.users.find((u) => u.id === b.userId)?.name).filter(Boolean);

  const pick = (optionId: string) =>
    setChosen((old) => (p.type !== 'multiple' ? [optionId] : old.includes(optionId) ? old.filter((o) => o !== optionId) : [...old, optionId]));
  const vote = async () => {
    const choice = p.options.filter((o) => chosen.includes(o.id)).map(labelOf).join(', ');
    if (p.secret && !(await confirm({ title: t('vote.confirmTitle'), message: t('vote.confirmMessage', { choice }), confirmLabel: t('vote.submit') }))) return;
    if (run(castVote, p.id, chosen)) toast(t('common.notAllowed'), 'danger');
    else {
      toast(t('vote.done'));
      // A secret choice is not kept on screen either.
      if (p.secret) setChosen([]);
    }
  };

  return (
    <Card>
      <Stack>
        <Row wrap>
          <Badge label={t(open ? 'vote.open' : 'vote.closed')} tone={open ? 'success' : 'neutral'} />
          <Badge label={t(p.secret ? 'vote.secret' : 'vote.named')} icon={p.secret ? 'lock-closed' : 'eye'} tone="info" />
        </Row>
        <Text variant="h3" color={colors.ink}>
          {p.question}
        </Text>
        <Text variant="small" color={colors.muted}>
          {t(open ? 'vote.closes' : 'vote.closedOn', { when: f.when(p.closesAt) })} · {t(p.binding ? 'vote.binding' : 'vote.advisory')}
        </Text>
        {canVote && <Text variant="small">{[t(p.secret ? 'vote.secretHint' : 'vote.namedHint'), p.type === 'multiple' && t('vote.multipleHint')].filter(Boolean).join(' ')}</Text>}

        {p.options.map((o) => {
          const selected = canVote && chosen.includes(o.id);
          const count = results.counts[o.id] ?? 0;
          const names = results.hidden ? [] : namesFor(o.id);
          return (
            <Pressable
              key={o.id}
              disabled={!canVote}
              accessibilityRole={p.type === 'multiple' ? 'checkbox' : 'radio'}
              accessibilityState={{ checked: selected, disabled: !canVote }}
              accessibilityLabel={labelOf(o)}
              onPress={() => pick(o.id)}
              style={{ gap: 6, padding: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: selected ? colors.brand : colors.border, backgroundColor: selected ? colors.brandSoft : colors.surface }}>
              <Row justify="space-between">
                <Row style={{ flexShrink: 1 }}>
                  {canVote && <Icon name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={selected ? colors.brand : colors.subtle} />}
                  <Text variant="bodyStrong" color={colors.ink}>
                    {labelOf(o)}
                  </Text>
                </Row>
                {!results.hidden && <Text variant="bodyStrong">{count}</Text>}
              </Row>
              {!results.hidden && <Progress value={p.voters.length ? count / p.voters.length : 0} />}
              {names.length > 0 && (
                <Text variant="small" color={colors.muted}>
                  {names.join(', ')}
                </Text>
              )}
            </Pressable>
          );
        })}

        <Text variant="small" color={colors.muted}>
          {p.minTurnout === undefined ? t('vote.turnout', { percent: results.turnout }) : t('vote.turnoutNeeded', { percent: results.turnout, needed: p.minTurnout })}
          {results.hidden ? ` · ${t(`vote.${results.hidden}`)}` : ''}
        </Text>
        {!open && !results.enough && <Banner tone="warning" icon="alert-circle-outline" title={t('vote.notEnough')} />}
        {open && !onList && <Banner tone="neutral" icon="information-circle-outline" title={t('vote.notOnList')} />}
        {voted && <Badge label={t('vote.youVoted')} tone="success" icon="checkmark" />}
        {canVote && <Button label={t(voted ? 'vote.change' : 'vote.submit')} disabled={chosen.length === 0} onPress={vote} />}
      </Stack>
    </Card>
  );
}

function Topics() {
  const { db, run, id, hostel } = useStudent();
  const { toast } = useFeedback();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const topics = db.topics.filter((x) => x.hostelId === hostel.id && !x.pollId).sort((a, b) => b.supporters.length - a.supporters.length);
  const send = () => {
    if (run(suggestTopic, text)) return setError(t('vote.topicError'));
    setOpen(false);
    setText('');
    toast(t('vote.topicSent'));
  };
  return (
    <Section title={t('vote.topics')} action={t('vote.suggest')} onAction={() => setOpen(true)}>
      <Text variant="small" color={colors.muted}>
        {t('vote.topicsHint')}
      </Text>
      {topics.map((topic) => {
        const supported = topic.supporters.includes(id);
        return (
          <Card key={topic.id}>
            <Row justify="space-between">
              <Stack gap={2} style={{ flex: 1 }}>
                <Text variant="bodyStrong">{topic.text}</Text>
                <Text variant="small" color={colors.muted}>
                  {t('vote.supporters', { count: topic.supporters.length })}
                </Text>
              </Stack>
              {topic.userId === id ? (
                <Badge label={t('vote.yourTopic')} tone="brand" />
              ) : (
                <Button label={t(supported ? 'vote.supported' : 'vote.support')} icon={supported ? 'checkmark' : 'thumbs-up-outline'} size="sm" variant={supported ? 'soft' : 'secondary'} onPress={() => run(toggleSupport, topic.id)} />
              )}
            </Row>
          </Card>
        );
      })}
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('vote.suggest')}>
        <Field
          label={t('vote.topicText')}
          value={text}
          onChangeText={(v) => {
            setText(v);
            setError('');
          }}
          error={error}
        />
        <Button label={t('common.send')} onPress={send} />
      </Sheet>
    </Section>
  );
}

export default forRoles({ student: Votes, warden: WardenVotes });
