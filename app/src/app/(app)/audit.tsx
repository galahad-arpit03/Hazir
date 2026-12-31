import { useState } from 'react';

import { useExports } from '@/components/admin/exports';
import { useOffice } from '@/components/admin/office';
import { forRoles } from '@/components/roles';
import { Button, Card, EmptyState, Field, List, ListItem, Screen, Text } from '@/components/ui';
import { auditOf } from '@/data/admin';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';

const PAGE = 30;

function Audit() {
  const { db, me, institution, hostels, allHostels } = useOffice();
  const { exports, save } = useExports(3650);
  const t = useT();
  const f = useFormat();
  const [query, setQuery] = useState('');
  const [count, setCount] = useState(PAGE);
  const words = query.trim().toLowerCase();
  const all = auditOf(db, institution.id, me.hostelId === 'all' ? undefined : hostels.map((h) => h.id));
  const found = all.filter((a) => [a.by, a.about, t(`audit.${a.action}`)].some((x) => x.toLowerCase().includes(words)));
  return (
    <Screen
      title={t('nav.audit')}
      subtitle={t('audit.subtitle')}
      back="/home"
      maxWidth={860}
      actions={<Button label={t('audit.save')} icon="download-outline" size="sm" variant="secondary" onPress={() => save(exports.find((e) => e.name === 'audit')!)} />}>
      <Field
        placeholder={t('audit.search')}
        accessibilityLabel={t('audit.search')}
        icon="search-outline"
        value={query}
        onChangeText={(v) => {
          setQuery(v);
          setCount(PAGE);
        }}
      />
      {found.length === 0 ? (
        <Card>
          <EmptyState icon="document-text-outline" title={t('common.nothing')} />
        </Card>
      ) : (
        <List>
          {found.slice(0, count).map((a, i, list) => (
            <ListItem
              key={a.id}
              title={t(`audit.${a.action}`)}
              meta={
                <>
                  {a.about !== '–' && <Text variant="small">{a.about}</Text>}
                  <Text variant="small">
                    {[`${a.by} (${t(`role.${a.role}`)})`, f.when(a.at), allHostels.find((h) => h.id === a.hostelId)?.name].filter(Boolean).join(' · ')}
                  </Text>
                </>
              }
              last={i === list.length - 1}
            />
          ))}
        </List>
      )}
      {found.length > count && <Button label={t('audit.more')} variant="secondary" onPress={() => setCount(count + PAGE)} />}
    </Screen>
  );
}

export default forRoles({ admin: Audit });
