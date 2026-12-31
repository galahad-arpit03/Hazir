import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

import { writeCode } from '@/rules/setup-code';
import { aboutPhone } from './recorder';
import { all, get } from './store';

/** The code's last part is a checksum: it shows whether two phones used the same boundary. */
const mark = (code: string) => code.slice(code.lastIndexOf('|') + 1);

export async function shareLog() {
  const phone = get('phone') ?? 'phone';
  const setup = get('setup');
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}`;
  const file = new File(Paths.cache, `hazir-trial-${phone}-${stamp}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(
    JSON.stringify({
      format: 1,
      phone,
      ...aboutPhone(),
      place: setup?.name ?? '',
      boundary: setup ? mark(writeCode(setup)) : '',
      savedAt: now.getTime(),
      log: all().map(({ at, kind, data }) => ({ at, kind, ...data })),
    }),
  );
  await shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Share the log' });
}
