import { useEffect, useState } from 'react';
import QRCode from 'react-native-qrcode-svg';
import { View } from 'react-native';

import { colors, space } from '@/theme';

const CODE_SECONDS = 30;

/** Changes every 30 seconds. Sample only: real codes must be signed by the server so they cannot be made up. */
export function ChangingCode({ name, size = 240, children }: { name: string; size?: number; children: (secondsLeft: number) => React.ReactNode }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.floor(now / 1000);
  return (
    <View style={{ alignItems: 'center', gap: space.lg }}>
      <View style={{ padding: space.lg, backgroundColor: colors.surface, borderRadius: 16 }}>
        <QRCode value={`hazir-sample:${name}:${Math.floor(seconds / CODE_SECONDS)}`} size={size} color={colors.ink} />
      </View>
      {children(CODE_SECONDS - (seconds % CODE_SECONDS))}
    </View>
  );
}
