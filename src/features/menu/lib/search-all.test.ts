import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { matches } from './normalize';

test('search matches Arabic and English names and descriptions', () => {
  assert.ok(matches('قهوة عربية Arabic coffee', 'arabic'));
  assert.ok(matches('قهوة عربية Arabic coffee', 'قهوة'));
  assert.ok(!matches('قهوة عربية Arabic coffee', 'pizza'));
});
test('the "All" list stays visible while searching (it was hidden by CSS, so search showed nothing)', () => {
  for (const f of ['menu.css', 'print.css']) {
    const css = readFileSync('src/shared/styles/live/' + f, 'utf8');
    const rules = css.split('}').filter((r) => /searching/.test(r));
    for (const r of rules) assert.ok(!/#all\b/.test(r) || !/display:\s*none/.test(r), r);
  }
});
