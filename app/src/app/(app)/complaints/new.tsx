import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, View } from 'react-native';

import { forRoles } from '@/components/coming-soon';
import { useStudent } from '@/components/student';
import { Banner, Button, Card, Chips, ChoiceList, Field, IconButton, Row, Screen, Section, Stack, useFeedback } from '@/components/ui';
import { raiseComplaint } from '@/data/student';
import { COMPLAINT_CATEGORIES, type ComplaintCategory } from '@/data/types';
import { useT } from '@/i18n';
import { radius } from '@/theme';

const MAX_PHOTOS = 3;

function NewComplaint() {
  const { run, user } = useStudent();
  const { toast } = useFeedback();
  const t = useT();
  const [category, setCategory] = useState<ComplaintCategory>('electrical');
  const [place, setPlace] = useState<'room' | 'shared'>('room');
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState('');

  const addPhotos = async () => {
    try {
      const left = MAX_PHOTOS - photos.length;
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: left, quality: 0.5 });
      if (!picked.canceled) setPhotos((old) => [...old, ...picked.assets.slice(0, left).map((a) => a.uri)]);
    } catch {
      toast(t('complaint.photoError'), 'danger');
    }
  };
  const submit = () => {
    if (run(raiseComplaint, { category, text, shared: place === 'shared', photos })) return setError(t('complaint.textError'));
    toast(t('complaint.sent'));
    router.dismissTo('/complaints');
  };

  return (
    <Screen title={t('complaint.new')} back="/complaints" maxWidth={720}>
      <Section title={t('complaint.category')}>
        <Chips value={category} onChange={setCategory} options={COMPLAINT_CATEGORIES.map((value) => ({ value, label: t(`complaint.cat.${value}`) }))} />
      </Section>
      <Section title={t('complaint.where')}>
        <ChoiceList
          value={place}
          onChange={setPlace}
          options={[
            { value: 'room', label: t('complaint.inRoom', { room: user.room ?? '' }), description: t('complaint.inRoomHint'), icon: 'bed-outline' },
            { value: 'shared', label: t('complaint.inShared'), description: t('complaint.inSharedHint'), icon: 'people-outline' },
          ]}
        />
      </Section>
      <Card>
        <Stack>
          <Field
            label={t('complaint.text')}
            value={text}
            onChangeText={(v) => {
              setText(v);
              setError('');
            }}
            error={error}
            multiline
          />
          <Row wrap>
            {photos.map((uri, i) => (
              <View key={uri}>
                <Image source={{ uri }} style={{ width: 88, height: 88, borderRadius: radius.md }} accessibilityIgnoresInvertColors />
                <View style={{ position: 'absolute', top: -6, right: -6 }}>
                  <IconButton icon="close" size={28} label={t('complaint.removePhoto')} onPress={() => setPhotos((old) => old.filter((_, n) => n !== i))} />
                </View>
              </View>
            ))}
            {photos.length < MAX_PHOTOS && <Button label={t('complaint.addPhoto')} icon="camera-outline" size="sm" variant="secondary" onPress={addPhotos} />}
          </Row>
        </Stack>
      </Card>
      <Banner tone="neutral" icon="shield-outline" title={t('complaint.privateHint')} action={<Button label={t('complaint.privateLink')} size="sm" variant="ghost" onPress={() => router.push('/private-report')} />} />
      <Button label={t('complaint.submit')} size="lg" onPress={submit} />
    </Screen>
  );
}

export default forRoles({ student: NewComplaint });
