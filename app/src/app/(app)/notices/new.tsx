import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';

import { useOffice } from '@/components/admin/office';
import { forRoles } from '@/components/roles';
import { AudiencePicker, useDesk } from '@/components/warden/desk';
import { Banner, Button, Card, Field, Screen, Stack, Toggle, useFeedback } from '@/components/ui';
import { postToAll } from '@/data/admin';
import { useMe } from '@/data/store';
import { postNotice, type Audience, type NewNotice } from '@/data/warden';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';

type NoticeProblem = ReturnType<typeof postNotice>;
type Draft = Pick<NewNotice, 'title' | 'body' | 'pinned' | 'mustRead' | 'emergency'>;

/** One hostel, with a choice of floor or year. */
function HostelNotice() {
  const { run } = useDesk();
  const [audience, setAudience] = useState<Audience>({ kind: 'all' });
  return <NoticeForm send={(draft) => run(postNotice, { ...draft, audience })} picker={(edit) => <AudiencePicker value={audience} onChange={edit(setAudience)} />} />;
}

/** Every hostel at once. */
function NoticeToAll() {
  const { run } = useOffice();
  const t = useT();
  return <NoticeForm send={(draft) => run(postToAll, draft)} picker={() => <Banner icon="business-outline" title={t('post.toAll')} />} />;
}

function NoticeForm({ send, picker }: { send: (draft: Draft) => NoticeProblem; picker: (edit: ReturnType<typeof editing>) => ReactNode }) {
  const { confirm, toast } = useFeedback();
  const t = useT();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [mustRead, setMustRead] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const [problem, setProblem] = useState<NoticeProblem>(null);
  const errorFor = (p: 'title' | 'body') => (problem === p ? t(`post.problem.${p}`) : undefined);

  const edit = editing(() => setProblem(null));

  const submit = async () => {
    if (emergency && title.trim() && body.trim() && !(await confirm({ title: t('post.emergency'), message: t('post.emergencyMessage'), confirmLabel: t('post.send'), destructive: true }))) return;
    const found = send({ title, body, pinned, mustRead: mustRead || emergency, emergency });
    setProblem(found);
    if (found) return;
    toast(t('post.sent'));
    router.dismissTo('/notices');
  };

  return (
    <Screen title={t('post.new')} back="/notices" maxWidth={720}>
      <Card>
        <Stack>
          <Field label={t('post.title')} value={title} onChangeText={edit(setTitle)} error={errorFor('title')} />
          <Field label={t('post.body')} value={body} onChangeText={edit(setBody)} error={errorFor('body')} multiline />
        </Stack>
      </Card>
      {picker(edit)}
      {problem === 'audience' && <Banner tone="danger" icon="alert-circle-outline" title={t('post.problem.audience')} />}
      <Card>
        <Toggle label={t('post.pinned')} value={pinned} onChange={setPinned} />
        <Toggle label={t('post.mustRead')} value={mustRead || emergency} onChange={setMustRead} />
        <Toggle label={t('post.emergency')} description={t('post.emergencyHint')} value={emergency} onChange={setEmergency} />
      </Card>
      <Button label={t('post.send')} size="lg" variant={emergency ? 'danger' : 'primary'} onPress={submit} />
    </Screen>
  );
}

const AdminNotice = () => (useMe()?.hostelId === 'all' ? <NoticeToAll /> : <HostelNotice />);

export default forRoles({ warden: HostelNotice, admin: AdminNotice });
