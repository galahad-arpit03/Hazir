import type { Language } from '../data/types.ts';
import { en } from './en.ts';
import { hi } from './hi.ts';

export type TKey = keyof typeof en;
export const dictionaries: Record<Language, Record<TKey, string>> = { en, hi };

export function translate(language: Language, key: TKey, params: Record<string, string | number> = {}): string {
  return dictionaries[language][key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}
