import { router } from 'expo-router';
import { useState } from 'react';

import type { Notice } from '@/data/types';
import { notRead, withdrawNotice } from '@/data/warden';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors } from '@/theme';
import { Badge, Button, Card, EmptyState, List, ListItem, Row, Screen, Sheet, Stack, Text, useFeedback } from '../ui';
import { useDesk } from './desk';

export function WardenNotices() {
  const { db, run, hostel, done } = useDesk();
  const { confirm } = useFeedback();
  const t = useT();
  const f = useFormat();
  const [unreadFor, setUnreadFor] = useState<Notice | null>(null);
  const notices = db.notices.filter((n) => !n.withdrawn && (n.hostelId === null ? n.institutionId === hostel.institutionId : n.hostelId === hostel.id)).sort((a, b) => b.at.localeCompare(a.at));
  const unread = unreadFor ? notRead(db, hostel.id, unreadFor) : [];
  return (
    <Screen title={t('nav.notices')} back="/home" maxWidth={860} actions={<Button label={t('post.new')} icon="add" size="sm" onPress={() => router.push('/notices/new')} />}>
      {notices.length === 0 && (
        <Card>
          <EmptyState icon="megaphone-outline" title={t('notice.empty')} />
        </Card>
      )}
      {notices.map((n) => (
        <Card key={n.id}>
          <Stack>
            <Row wrap>
              {n.emergency && <Badge label={t('notice.emergency')} tone="danger" icon="warning" />}
              {n.pinned && <Badge label={t('notice.pinned')} tone="brand" icon="pin" />}
              {n.hostelId === null && <Badge label={t('switch.all')} />}
            </Row>
            <Text variant="h3" color={colors.ink}>
              {n.title}
            </Text>
            <Text>{n.body}</Text>
            <Text variant="small" color={colors.muted}>
              {t('notice.by', { name: n.by, when: f.when(n.at) })}
            </Text>
            <Row wrap>
              {(n.mustRead || n.emergency) && <Button label={t('post.notRead', { count: notRead(db, hostel.id, n).length })} size="sm" variant="soft" onPress={() => setUnreadFor(n)} />}
              {n.hostelId === hostel.id && (
                <Button
                  label={t('post.withdraw')}
                  size="sm"
                  variant="ghost"
                  onPress={async () => {
                    if (await confirm({ title: t('post.withdraw'), message: t('post.withdrawMessage'), confirmLabel: t('post.withdraw'), destructive: true })) done(run(withdrawNotice, n.id));
                  }}
                />
              )}
            </Row>
          </Stack>
        </Card>
      ))}
      <Sheet visible={!!unreadFor} onClose={() => setUnreadFor(null)} title={t('post.notRead', { count: unread.length })}>
        <List>
          {unread.map((u, i) => (
            <ListItem key={u.id} title={`${u.room} · ${u.name}`} last={i === unread.length - 1} />
          ))}
        </List>
      </Sheet>
    </Screen>
  );
}
