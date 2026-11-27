import assert from 'node:assert/strict';
import { fq, lowItems, num, recipeCost, stockValue, type StockItem } from './stock';
assert.equal(num('٣٫٥'), 3.5); assert.equal(num('3,5'), 3.5); assert.ok(isNaN(num(''))); assert.ok(isNaN(num('abc')));
assert.equal(fq(0.30000000004), '0.3');
const it: StockItem[] = [{ id: 1, name: 'لبن', unit: 'لتر', qty: 2, min_level: 5, cost: 30, active: true, low: true }, { id: 2, name: 'بن', unit: 'كجم', qty: 1, min_level: 0, cost: 400, active: true }, { id: 3, name: 'قديم', unit: 'x', qty: 9, min_level: 0, cost: 9, active: false }];
assert.equal(lowItems(it).length, 1); assert.equal(stockValue(it), 460);
assert.equal(recipeCost([{ item_id: 1, qty: 0.2 }, { item_id: 2, qty: 0.018 }], it), 13.2);
console.log('inventory ok');
