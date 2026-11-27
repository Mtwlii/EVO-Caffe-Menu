import assert from 'node:assert/strict';
import { parsePrices, validCatId } from './prices';
assert.deepEqual(parsePrices('30/40'), [30, 40]);
assert.deepEqual(parsePrices('٣٠ ٤٠'), [30, 40]);
assert.deepEqual(parsePrices('0 5000 20'), [20]);
assert.equal(parsePrices('1 2 3 4 5 6').length, 4);
assert.equal(validCatId('hot-coffee'), true);
assert.equal(validCatId('Bad Id'), false);
console.log('menu-editor ok');
