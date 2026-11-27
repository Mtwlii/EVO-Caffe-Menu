import assert from 'node:assert/strict';
import { toChoices, staticChoices } from '../services/choices';
const c = toChoices([{ id: 'a', title: 'ساخن' }], [{ name: 'قهوة', prices: [30, 40], category_id: 'a' }, { name: 'شاي', prices: [10], category_id: 'a' }, { name: 'مخفي', prices: [5], category_id: 'a', hidden: true }, { name: 'x', prices: [5], category_id: 'zz' }]);
assert.deepEqual(c.map((x) => x.name), ['قهوة (1)', 'قهوة (2)', 'شاي']);
assert.ok(staticChoices().length >= 170);
console.log('choices ok');
