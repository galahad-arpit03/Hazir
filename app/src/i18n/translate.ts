import type { Language } from '../data/types.ts';
import { enStudent } from './en-student.ts';
import { enWarden } from './en-warden.ts';
import { en as enBase } from './en.ts';
import { hiStudent } from './hi-student.ts';
import { hiWarden } from './hi-warden.ts';
import { hi as hiBase } from './hi.ts';

const en = { ...enBase, ...enStudent, ...enWarden };
const hi = { ...hiBase, ...hiStudent, ...hiWarden };

export type TKey = keyof typeof en;
export const dictionaries: Record<Language, Record<TKey, string>> = { en, hi };

export function translate(language: Language, key: TKey, params: Record<string, string | number> = {}): string {
  return dictionaries[language][key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}
