import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayBounds, matches, saleReceipt, sessionReceipt } from './history';
const fmt = () => 'T';
test('dayBounds covers the whole last day', () => {
  const b = dayBounds('2026-11-01', '2026-11-02');
  assert.equal(new Date(b.lt).getTime() - new Date(b.gte).getTime(), 2 * 86400000);
});
test('saleReceipt rebuilds discount and total', () => {
  const r = saleReceipt({ id: 7, at: '2026-11-01T10:00:00Z', kind: 'takeaway', label: '', total: 18, customer_name: 'أحمد', sale_items: [{ name: 'شاي', qty: 2, price: 10 }] }, 'تيك أواي', fmt);
  assert.equal(r.customerName, 'أحمد');
  assert.deepEqual(r.totals.map((t) => t[1]), ['20 جنيه', '− 2 جنيه', '18 جنيه']);
});
test('sessionReceipt uses stored amounts and minutes', () => {
  const r = sessionReceipt({ id: 'a', room_id: 1, started_at: '2026-11-01T10:00:00Z', ended_at: '2026-11-01T11:00:00Z', amount: 40, time_amount: 30, items_amount: 10 },
    'غرفة 1', 'PS5', [{ session_id: 'a', controllers: 2, started_at: '2026-11-01T10:00:00Z', ended_at: '2026-11-01T11:00:00Z' }], [{ session_id: 'a', name: 'ماء', price: 10, qty: 1 }], String, fmt);
  assert.equal(r.lines[0][0], 'الوقت (60 دقيقة)');
  assert.equal(r.totals[r.totals.length - 1][1], '40 جنيه');
});
test('matches', () => { assert.ok(matches({ key: '', at: '', title: 'تيك أواي', summary: '1×شاي', total: 1, voided: false, receipt: {} as any }, 'شاي')); });
