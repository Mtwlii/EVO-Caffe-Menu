import assert from 'node:assert/strict';
import { norm, matches } from './normalize';
assert.equal(norm('إسبريسو'), 'اسبريسو');
assert.equal(norm('شاي'), norm('شاى'));
assert.equal(matches('قهوة فاتح ساده', 'قهوه'), true);
assert.equal(matches('بيبسي', 'سفن'), false);
assert.equal(matches('anything', '  '), true);
console.log('normalize ok');
