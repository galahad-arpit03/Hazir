import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { InstitutionBadge, useTeam } from '@/components/institution';
import { MissingPage } from '@/components/missing-page';
import { forRoles } from '@/components/roles';
import { Banner, Button, Card, Field, KeyValue, List, ListItem, Row, Screen, Section, Stack, Text, useFeedback } from '@/components/ui';
import { auditOf } from '@/data/admin';
import { adminPhoneChanges, adminsOf, decideAdminPhone, decideInstitution, institutionCounts, type Decision } from '@/data/platform';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { call } from '@/lib/phone';

function InstitutionPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, run } = useTeam();
  const { toast } = useFeedback();
  const t = useT();
  const f = useFormat();
  const [asking, setAsking] = useState<'reject' | 'suspend' | null>(null);
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<ReturnType<typeof decideInstitution>>(null);
  const institution = db.institutions.find((i) => i.id === id);
  if (!institution) return <MissingPage />;
  const { contact, status, decision } = institution;
  const counts = institutionCounts(db, id);
  const admins = adminsOf(db, id);
  const history = auditOf(db, id).filter((a) => a.role === 'platform');

  const decide = (choice: Decision) => {
    const found = run(decideInstitution, id, choice, reason);
    setProblem(found);
    if (found) return;
    setAsking(null);
    setReason('');
    toast(t('common.saved'));
  };
  const decidePhone = (requestId: string, approve: boolean) => {
    const found = run(decideAdminPhone, requestId, approve);
    toast(t(found === 'phoneInUse' ? 'recover.phoneTaken' : found ? 'common.notAllowed' : 'common.saved'), found ? 'danger' : undefined);
  };

  return (
    <Screen title={institution.name} subtitle={institution.city} back="/institutions" actions={<InstitutionBadge status={status} />} maxWidth={720}>
      {decision?.reason && <Banner tone="neutral" icon="document-text-outline" title={decision.reason} message={`${decision.by}, ${f.when(decision.at)}`} />}
      <Card>
        <Stack>
          <KeyValue label={t('inst.contact')} value={contact.name} />
          <KeyValue label={t('student.phone')} value={contact.phone} />
          <KeyValue label={t('inst.email')} value={contact.email} />
          <KeyValue label={t('inst.bedsAsked')} value={String(institution.beds)} />
          <KeyValue label={t('inst.appliedOn')} value={f.when(institution.appliedAt)} />
          <Button label={t('common.call')} icon="call-outline" size="sm" variant="secondary" onPress={() => call(contact.phone)} />
        </Stack>
      </Card>

      {(status === 'approved' || status === 'suspended') && (
        <Section title={t('inst.usage')}>
          <Card>
            <Stack>
              <KeyValue label={t('nav.hostels')} value={String(counts.hostels)} />
              <KeyValue label={t('nav.beds')} value={String(counts.beds)} />
              <KeyValue label={t('nav.students')} value={String(counts.students)} />
              <KeyValue label={t('nav.wardens')} value={String(counts.wardens)} />
              <Text variant="small">{t('inst.countsOnly')}</Text>
            </Stack>
          </Card>
        </Section>
      )}

      {adminPhoneChanges(db, id).map((p) => (
        <Card key={p.id}>
          <Stack>
            <Text variant="h3">
              {admins.find((u) => u.id === p.userId)?.name}: {t('student.newPhone', { phone: p.newPhone })}
            </Text>
            <Text variant="small">{t('inst.phoneHint')}</Text>
            <Row>
              <Button label={t('common.approve')} onPress={() => decidePhone(p.id, true)} />
              <Button label={t('common.reject')} variant="secondary" onPress={() => decidePhone(p.id, false)} />
            </Row>
          </Stack>
        </Card>
      ))}

      {status !== 'rejected' && (
        <Card>
          <Stack>
            <Text>{t(`inst.${status}Hint`)}</Text>
            {problem === 'inUse' && <Banner tone="danger" icon="alert-circle-outline" title={t('signup.problem.inUse')} />}
            {asking && (
              <Field
                label={t(`inst.${asking}Reason`)}
                value={reason}
                onChangeText={(v) => {
                  setReason(v);
                  setProblem(null);
                }}
                error={problem === 'reason' ? t('common.reasonNeeded') : undefined}
              />
            )}
            <Row wrap>
              {status === 'pending' && !asking && <Button label={t('common.approve')} onPress={() => decide('approve')} />}
              {status === 'pending' && <Button label={t('common.reject')} variant={asking ? 'danger' : 'secondary'} onPress={() => (asking ? decide('reject') : setAsking('reject'))} />}
              {status === 'approved' && <Button label={t('inst.suspend')} variant={asking ? 'danger' : 'secondary'} onPress={() => (asking ? decide('suspend') : setAsking('suspend'))} />}
              {status === 'suspended' && <Button label={t('inst.reactivate')} onPress={() => decide('reactivate')} />}
              {asking && <Button label={t('common.cancel')} variant="ghost" onPress={() => setAsking(null)} />}
            </Row>
          </Stack>
        </Card>
      )}

      {history.length > 0 && (
        <Section title={t('status.history')}>
          <List>
            {history.map((a, i) => (
              <ListItem key={a.id} title={t(`audit.${a.action}`)} subtitle={`${a.by}, ${f.when(a.at)}`} last={i === history.length - 1} />
            ))}
          </List>
        </Section>
      )}
    </Screen>
  );
}

export default forRoles({ platform: InstitutionPage });
