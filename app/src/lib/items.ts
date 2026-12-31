import type { TKey } from '@/i18n';

/** Things handed over at check-in. Stored in English and shown in the reader's language. */
export const ITEMS: Record<string, TKey> = {
  'Room key': 'check.item.key',
  'Cupboard key': 'check.item.cupboard',
  Mattress: 'check.item.mattress',
  'Study table and chair': 'check.item.table',
};

export const itemLabel = (t: (key: TKey) => string, item: string) => (item in ITEMS ? t(ITEMS[item]) : item);
