import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';

/** The text of a chosen file, or null when nothing was chosen. */
export async function pickText(): Promise<string | null> {
  const picked = await getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel'] });
  return picked.canceled ? null : new File(picked.assets[0].uri).text();
}
