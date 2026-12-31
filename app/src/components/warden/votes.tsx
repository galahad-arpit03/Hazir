import { router } from 'expo-router';

import { pollOpen, pollResults, TOPIC_THRESHOLD } from '@/data/student';
import type { Poll } from '@/data/types';
import { cancelPoll } from '@/data/warden';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors } from '@/theme';
import { Badge, Banner, Button, Card, EmptyState, Progress, Row, Screen, Section, Stack, Text, useFeedback } from '../ui';
import { useDesk } from './desk';

export function WardenVotes() {
  const { db, now, hostel } = useDesk();
  const t = useT();
  const polls = db.polls.filter((p) => p.hostelId === hostel.id && !p.cancelled).sort((a, b) => b.closesAt.localeCompare(a.closesAt));
  const topics = db.topics.filter((x) => x.hostelId === hostel.id && !x.pollId).sort((a, b) => b.supporters.length - a.supporters.length);
  return (
    <Screen title={t('nav.votes')} back="/home" maxWidth={860} actions={<Button label={t('poll.new')} icon="add" size="sm" onPress={() => router.push('/votes/new')} />}>
      {topics.length > 0 && (
        <Section title={t('vote.topics')}>
          {topics.map((topic) => (
            <Card key={topic.id}>
              <Row justify="space-between" wrap>
                <Stack gap={2} style={{ flexShrink: 1 }}>
                  <Text variant="bodyStrong">{topic.text}</Text>
                  <Row>
                    <Text variant="small" color={colors.muted}>
                      {t('vote.supporters', { count: topic.supporters.length })}
                    </Text>
                    {topic.supporters.length >= TOPIC_THRESHOLD && <Badge label={t('notif.topicSupported.title')} tone="warning" />}
                  </Row>
                </Stack>
                <Button label={t('poll.new')} accessibilityLabel={`${t('poll.new')}: ${topic.text}`} size="sm" variant="soft" onPress={() => router.push(`/votes/new?topic=${topic.id}`)} />
              </Row>
            </Card>
          ))}
        </Section>
      )}
      {polls.length === 0 && (
        <Card>
          <EmptyState icon="checkbox-outline" title={t('common.nothing')} />
        </Card>
      )}
      {(['open', 'closed'] as const).map((kind) => {
        const list = polls.filter((p) => pollOpen(p, now) === (kind === 'open'));
        return (
          list.length > 0 && (
            <Section key={kind} title={t(`vote.${kind}`)}>
              {list.map((p) => (
                <PollSummary key={p.id} poll={p} />
              ))}
            </Section>
          )
        );
      })}
    </Screen>
  );
}

function PollSummary({ poll: p }: { poll: Poll }) {
  const { run, now, done } = useDesk();
  const { confirm } = useFeedback();
  const t = useT();
  const f = useFormat();
  const open = pollOpen(p, now);
  // The warden sees no more than students do: hidden results stay hidden here too.
  const results = pollResults(p, now);
  return (
    <Card>
      <Stack>
        <Row wrap>
          <Badge label={t(p.secret ? 'vote.secret' : 'vote.named')} icon={p.secret ? 'lock-closed' : 'eye'} tone="info" />
          <Text variant="small" color={colors.muted}>
            {t(open ? 'vote.closes' : 'vote.closedOn', { when: f.when(p.closesAt) })}
          </Text>
        </Row>
        <Text variant="h3" color={colors.ink}>
          {p.question}
        </Text>
        {p.options.map((o) => (
          <Stack key={o.id} gap={4}>
            <Row justify="space-between">
              <Text>{p.type === 'yesNo' ? t(o.id === 'yes' ? 'common.yes' : 'common.no') : o.label}</Text>
              {!results.hidden && <Text variant="bodyStrong">{results.counts[o.id]}</Text>}
            </Row>
            {!results.hidden && <Progress value={p.voters.length ? results.counts[o.id] / p.voters.length : 0} />}
          </Stack>
        ))}
        <Text variant="small" color={colors.muted}>
          {p.minTurnout === undefined ? t('vote.turnout', { percent: results.turnout }) : t('vote.turnoutNeeded', { percent: results.turnout, needed: p.minTurnout })} ({p.voters.length}/{p.eligible.length})
          {results.hidden ? ` · ${t(`vote.${results.hidden}`)}` : ''}
        </Text>
        {!open && !results.enough && <Banner tone="warning" icon="alert-circle-outline" title={t('vote.notEnough')} />}
        {open && p.voters.length === 0 && (
          <Button
            label={t('poll.cancel')}
            size="sm"
            variant="ghost"
            style={{ alignSelf: 'flex-start' }}
            onPress={async () => {
              if (await confirm({ title: t('poll.cancel'), message: t('poll.cancelMessage'), confirmLabel: t('poll.cancel'), cancelLabel: t('leave.keep'), destructive: true })) done(run(cancelPoll, p.id));
            }}
          />
        )}
      </Stack>
    </Card>
  );
}
