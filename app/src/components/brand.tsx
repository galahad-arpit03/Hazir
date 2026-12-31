import Svg, { Circle, Path } from 'react-native-svg';
import { View } from 'react-native';

import { colors, font } from '@/theme';
import { Text } from './ui';

/** The Hazir mark: two hostel walls that a person joins into an H, with a doorway below. Made for dark backgrounds. */
export function Mark({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="10 10 44 44">
      <Path d="M21 47a11 11 0 0 1 22 0V33a16 16 0 0 0-22 0z" fill={colors.lamp} />
      <Path d="M11 53V15a4 4 0 0 1 4-4h2.500a4 4 0 0 1 4 4V53zM42.500 53V15a4 4 0 0 1 4-4H49a4 4 0 0 1 4 4V53z" fill={colors.inverse} />
      <Circle cx={32} cy={18} r={6.2} fill={colors.lamp} />
    </Svg>
  );
}

export function Wordmark({ size = 20 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.45 }}>
      <Mark size={size * 1.4} />
      <Text style={{ fontFamily: font.extrabold, fontSize: size, lineHeight: size * 1.25, letterSpacing: -0.4 }} color={colors.inverse}>
        Hazir
      </Text>
    </View>
  );
}

const MOST = 100;

/** The hostel at night: a light is on for each student who is in. Always shown next to the same count in words. */
export function Windows({ lit, all }: { lit: number; all: number }) {
  const count = Math.min(all, MOST);
  const big = count > 40;
  const [w, gap, floor] = big ? [9, 5, 20] : [16, 8, 10];
  // A big hostel is scaled down, but never looks full while someone is away.
  const on = lit === all ? count : Math.min(count - 1, Math.round((lit / all) * count));
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', flexWrap: 'wrap', gap, width: floor * (w + gap) - gap }}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{
            width: w,
            height: big ? 12 : 21,
            borderRadius: 2,
            borderWidth: 1.5,
            borderColor: i < on ? colors.lamp : colors.nightLine,
            backgroundColor: i < on ? colors.lamp : colors.night,
          }}
        />
      ))}
    </View>
  );
}
