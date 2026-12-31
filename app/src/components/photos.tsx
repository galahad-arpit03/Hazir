import * as ImagePicker from 'expo-image-picker';
import { Image, View } from 'react-native';

import { useT } from '@/i18n';
import { radius } from '@/theme';
import { Button, IconButton, Row, useFeedback } from './ui';

const MAX_PHOTOS = 3;

export function Photos({ photos }: { photos: string[] }) {
  if (!photos.length) return null;
  return (
    <Row wrap>
      {photos.map((uri) => (
        <Image key={uri} source={{ uri }} style={{ width: 120, height: 120, borderRadius: radius.md }} accessibilityIgnoresInvertColors />
      ))}
    </Row>
  );
}

export function PhotoPicker({ photos, onChange }: { photos: string[]; onChange: (photos: string[]) => void }) {
  const { toast } = useFeedback();
  const t = useT();
  const add = async () => {
    try {
      const left = MAX_PHOTOS - photos.length;
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: left, quality: 0.5 });
      if (!picked.canceled) onChange([...photos, ...picked.assets.slice(0, left).map((a) => a.uri)]);
    } catch {
      toast(t('complaint.photoError'), 'danger');
    }
  };
  return (
    <Row wrap>
      {photos.map((uri, i) => (
        <View key={uri}>
          <Image source={{ uri }} style={{ width: 88, height: 88, borderRadius: radius.md }} accessibilityIgnoresInvertColors />
          <View style={{ position: 'absolute', top: -6, right: -6 }}>
            <IconButton icon="close" size={28} label={t('complaint.removePhoto')} onPress={() => onChange(photos.filter((_, n) => n !== i))} />
          </View>
        </View>
      ))}
      {photos.length < MAX_PHOTOS && <Button label={t('complaint.addPhoto')} icon="camera-outline" size="sm" variant="secondary" onPress={add} />}
    </Row>
  );
}
