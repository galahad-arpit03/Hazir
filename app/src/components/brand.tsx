import { View } from 'react-native';

import { colors, font } from '@/theme';
import { Icon, Text } from './ui';

/** The Hazir mark: a person marked present. */
export function Wordmark({ size = 20 }: { size?: number }) {
  const box = size * 1.6;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.45 }}>
      <View style={{ width: box, height: box, borderRadius: box * 0.3, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="person" size={box * 0.5} color={colors.inverse} />
        <View
          style={{
            position: 'absolute',
            right: box * 0.12,
            bottom: box * 0.12,
            width: box * 0.34,
            height: box * 0.34,
            borderRadius: box * 0.17,
            backgroundColor: '#FBBF24',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name="checkmark" size={box * 0.24} color={colors.brandDark} />
        </View>
      </View>
      <Text style={{ fontFamily: font.extrabold, fontSize: size, lineHeight: size * 1.25, letterSpacing: -0.4 }} color={colors.ink}>
        Hazir
      </Text>
    </View>
  );
}
