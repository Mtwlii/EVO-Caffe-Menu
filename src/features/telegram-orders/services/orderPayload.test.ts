import assert from 'node:assert/strict';
import { cleanOrder } from './orderPayload';
const ok = cleanOrder({ type: 'طاولة', num: '7', items: [{ name: 'شاي', price: 20, qty: 2 }] });
assert.ok(typeof ok === 'object' && ok.total === 40);
assert.equal(cleanOrder({ type: 'طاولة', num: '16', items: [{ name: 'شاي', price: 20, qty: 1 }] }), 'table');
assert.equal(cleanOrder({ type: 'غرفة', num: 'A1', items: [{ name: 'شاي', price: 20, qty: 1 }] }) instanceof Object, true);
assert.equal(cleanOrder({ type: 'طاولة', num: '', items: [] }), 'place');
assert.equal(cleanOrder({ type: 'طاولة', num: '1', items: [{ name: 'x', price: 0, qty: 1 }] }), 'item');
console.log('orderPayload ok');
