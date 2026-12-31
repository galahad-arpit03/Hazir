import { router } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { AudiencePicker, useDesk } from '@/components/warden/desk';
import { Banner, Button, Card, Field, Screen, Stack, Toggle, useFeedback } from '@/components/ui';
import { postNotice, type Audience } from '@/data/warden';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';

function NewNoticeScreen() {
  const { run, done } = useDesk();
  const { confirm } = useFeedback();
  const t = useT();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [mustRead, setMustRead] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const [audience, setAudience] = useState<Audience>({ kind: 'all' });
  const [problem, setProblem] = useState<'title' | 'body' | 'audience' | null>(null);
  const errorFor = (p: 'title' | 'body') => (problem === p ? t(`post.problem.${p}`) : undefined);

  const edit = editing(() => setProblem(null));

  const submit = async () => {
    if (emergency && title.trim() && body.trim() && !(await confirm({ title: t('post.emergency'), message: t('post.emergencyMessage'), confirmLabel: t('post.send'), destructive: true }))) return;
    const found = run(postNotice, { title, body, pinned, mustRead: mustRead || emergency, emergency, audience });
    setProblem(found);
    if (!found && done(null, 'post.sent')) router.dismissTo('/notices');
  };

  return (
    <Screen title={t('post.new')} back="/notices" maxWidth={720}>
      <Card>
        <Stack>
          <Field label={t('post.title')} value={title} onChangeText={edit(setTitle)} error={errorFor('title')} />
          <Field label={t('post.body')} value={body} onChangeText={edit(setBody)} error={errorFor('body')} multiline />
        </Stack>
      </Card>
      <AudiencePicker value={audience} onChange={edit(setAudience)} />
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

export default forRoles({ warden: NewNoticeScreen });
