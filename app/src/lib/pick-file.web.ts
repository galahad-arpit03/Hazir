import { getDocumentAsync } from 'expo-document-picker';

export async function pickText(): Promise<string | null> {
  const picked = await getDocumentAsync({ type: ['text/csv', 'text/plain'] });
  return picked.canceled ? null : ((await picked.assets[0].file?.text()) ?? null);
}
