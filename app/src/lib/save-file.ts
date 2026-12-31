import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** Opens the phone's share sheet, so the list can be saved, mailed or printed. */
export async function saveCsv(name: string, csv: string) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  // The byte-order mark makes Excel read Hindi correctly.
  await file.write(`\ufeff${csv}`);
  await shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: name });
}
