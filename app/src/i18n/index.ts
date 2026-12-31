import { useCallback } from 'react';

import { useStore } from '@/data/store';
import { translate, type TKey } from './translate';

export type { TKey } from './translate';

export function useT() {
  const { language } = useStore();
  return useCallback((key: TKey, params?: Record<string, string | number>) => translate(language, key, params), [language]);
}
