import { View } from 'react-native';

import { countLog, latest } from '@/device/store';
import { Card, Screen, Text, colors } from '@/ui/kit';
import { useStore } from '@/ui/use-store';
import { describe } from '@/ui/words';

const SHOWN = 100;
const time = (at: number) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function Log() {
  useStore();
  const count = countLog();
  return (
    <Screen title="Log" back>
      <Text>{count === 0 ? 'Nothing yet.' : count > SHOWN ? `The last ${SHOWN} of ${count} notes, newest first. The shared file has all of them.` : `${count} notes, newest first.`}</Text>
      {count > 0 && (
        <Card>
          {latest(SHOWN).map((e) => (
            <View key={e.id} style={{ gap: 2 }}>
              <Text as="small">{time(e.at)}</Text>
              <Text as={e.kind === 'change' ? 'strong' : 'body'} color={e.kind === 'error' || e.kind === 'nolook' ? colors.bad : undefined}>{describe(e)}</Text>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
