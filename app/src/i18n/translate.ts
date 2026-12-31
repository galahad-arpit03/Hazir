import type { Language } from '../data/types.ts';
import { enStudent } from './en-student.ts';
import { en as enBase } from './en.ts';
import { hiStudent } from './hi-student.ts';
import { hi as hiBase } from './hi.ts';

const en = { ...enBase, ...enStudent };
const hi = { ...hiBase, ...hiStudent };

export type TKey = keyof typeof en;
export const dictionaries: Record<Language, Record<TKey, string>> = { en, hi };

export function translate(language: Language, key: TKey, params: Record<string, string | number> = {}): string {
  return dictionaries[language][key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}
