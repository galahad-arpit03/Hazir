import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dictionaries, translate, type TKey } from './translate.ts';

test('Hindi has the same keys and the same {values} as English', () => {
  const { en, hi } = dictionaries;
  assert.deepEqual(Object.keys(hi).sort(), Object.keys(en).sort());
  const values = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(en) as TKey[]) {
    assert.deepEqual(values(hi[key]), values(en[key]), key);
    assert.ok(hi[key].trim(), key);
  }
});

test('values are filled in, and an absent one stays visible', () => {
  assert.equal(translate('en', 'home.hello', { name: 'Asha' }), 'Hello, Asha');
  assert.equal(translate('en', 'home.hello'), 'Hello, {name}');
});
