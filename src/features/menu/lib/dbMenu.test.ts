import assert from 'node:assert/strict';
import { toSections } from './dbMenu';
const s = toSections(
  [{ id: 'b', name_ar: 'ب', sort: 20 }, { id: 'a', name_ar: 'أ', name_en: 'A', sort: 10 }, { id: 'h', name_ar: 'مخفي', hidden: true, sort: 1 }, { id: 'e', name_ar: 'فاضي', sort: 30 }],
  [{ id: 1, category_id: 'a', name: 'شاي', prices: [10], sort: 1, highlight: true }, { id: 2, category_id: 'a', name: 'سرّي', prices: [10], sort: 2, hidden: true },
   { id: 3, category_id: 'a', name: 'خلصان', prices: [5, 8], sort: 3, out_of_stock: true }, { id: 4, category_id: 'b', name: 'إضافة', kind: 'extra', prices: [5], sort: 1 },
   { id: 5, category_id: 'b', name: 'عنوان', kind: 'sub', prices: [], sort: 0 }, { id: 6, category_id: 'h', name: 'x', prices: [1], sort: 1 }]);
assert.deepEqual(s.map((x) => x.id), ['a', 'b']);
assert.equal(s[0].num, '01'); assert.equal(s[1].num, '02');
assert.equal(s[0].items.length, 2); assert.equal(s[0].items[0].hl, true); assert.equal(s[0].items[1].oos, true);
assert.deepEqual(s[1].extras, [{ name: 'إضافة', price: 5 }]);
console.log('dbMenu ok');
