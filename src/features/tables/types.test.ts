import { DEFAULT_TABLE_IDS, isValidTable, tableLabel } from './types';
import assert from 'node:assert/strict';
assert.equal(DEFAULT_TABLE_IDS.length, 15);
assert.equal(isValidTable(15), true);
assert.equal(isValidTable(16), true); // dynamic: the database decides what exists
assert.equal(isValidTable(0), false);
assert.equal(isValidTable(1000), false);
assert.equal(tableLabel({ id: 3 }), '3');
assert.equal(tableLabel({ id: 3, customerName: ' أحمد ' }), '3 - أحمد');
console.log('tables ok');
