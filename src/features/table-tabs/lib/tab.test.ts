import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tabDiscount, tabReceiptLines, tabTotal } from './tab';

test('tabTotal adds live lines only', () => {
  assert.equal(tabTotal([]), 0);
  assert.equal(tabTotal([{ price: 30, qty: 2 }, { price: 15, qty: 1 }]), 75);
  assert.equal(tabTotal([{ price: 30, qty: 2 }, { price: 99, qty: 1, voided_at: '2026-01-01' }]), 60);
});

test('tabDiscount clamps percent and amount', () => {
  assert.equal(tabDiscount(100, 'percent', 10), 10);
  assert.equal(tabDiscount(100, 'percent', 250), 100);
  assert.equal(tabDiscount(100, 'amount', 40), 40);
  assert.equal(tabDiscount(100, 'amount', 400), 100);
  assert.equal(tabDiscount(100, '', 40), 0);
  assert.equal(tabDiscount(95, 'percent', 10), 10); // 9.5 rounds to 10
  assert.equal(tabDiscount(0, 'amount', 40), 0);
});

test('receipt lines skip voided items', () => {
  assert.deepEqual(tabReceiptLines([{ name: 'بيبسي', price: 35, qty: 2 }, { name: 'شيبسي', price: 20, qty: 1, voided_at: 'x' }]), [['2 × بيبسي', '70 جنيه']]);
});
