import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBulk } from './stock';

test('parseBulk reads comma, tab and pipe columns', () => {
  const r = parseBulk('لبن، 24، علبة، 6، 12\nسكر\t10\tكيلو\t2\t40\nشاي | 5 | علبة');
  assert.equal(r.bad.length, 0);
  assert.deepEqual(r.lines[0], { name: 'لبن', qty: 24, unit: 'علبة', min: '6', cost: '12' });
  assert.deepEqual(r.lines[1], { name: 'سكر', qty: 10, unit: 'كيلو', min: '2', cost: '40' });
  assert.deepEqual(r.lines[2], { name: 'شاي', qty: 5, unit: 'علبة', min: '', cost: '' });
});

test('parseBulk skips blanks and comments, flags bad lines', () => {
  const r = parseBulk('\n# اسم، كمية\nمياه، 12\n\nبلا كمية\nمياه، abc');
  assert.equal(r.lines.length, 1);
  assert.equal(r.lines[0].name, 'مياه');
  assert.deepEqual(r.bad, [5, 6]);
});

test('parseBulk accepts Arabic-Indic digits and decimals', () => {
  const r = parseBulk('بن، ٢٤\nسكر، 1٫5');
  assert.equal(r.lines[0].qty, 24);
  assert.equal(r.lines[1].qty, 1.5);
});
