import assert from 'node:assert/strict';
import { stepIndex, validLink } from './steps';
assert.equal(stepIndex('preparing'), 2); assert.equal(stepIndex('x'), -1);
assert.equal(validLink('123e4567-e89b-12d3-a456-426614174000', 'abcdef123456'), true);
assert.equal(validLink('nope', 'abcdef123456'), false);
console.log('order-tracking ok');
