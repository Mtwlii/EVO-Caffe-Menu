import { TABLE_IDS, isValidTable, tableLabel } from './types';
import assert from 'node:assert/strict';
assert.equal(TABLE_IDS.length, 15);
assert.equal(isValidTable(15), true);
assert.equal(isValidTable(16), false);
assert.equal(tableLabel({ id: 3 }), '3');
assert.equal(tableLabel({ id: 3, customerName: ' أحمد ' }), '3 - أحمد');
console.log('tables ok');
