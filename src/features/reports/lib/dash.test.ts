import assert from 'node:assert/strict';
import { barPct, totals, ymd } from './dash';
const t = totals([{ day: 'a', rooms: 1, sales: 1, revenue: 100, expenses: 10, cost: 30, profit: 60 }, { day: 'b', rooms: 0, sales: 0, revenue: 100, expenses: 0, cost: 20, profit: 80 }]);
assert.equal(t.revenue, 200); assert.equal(t.profit, 140); assert.equal(t.margin, 70);
assert.equal(totals([]).margin, null);
assert.equal(barPct(50, 200), 25); assert.equal(barPct(5, 0), 500);
assert.equal(ymd(new Date(2026, 10, 3)), '2026-11-03');
console.log('dash ok');
import { presetRange as pr } from './dash';
import { test as t2 } from 'node:test';
t2('presetRange', () => {
  assert.deepEqual(pr(-1, new Date(2026, 10, 28)), ['2026-10-01', '2026-10-31']);
  assert.deepEqual(pr(-2, new Date(2026, 10, 28)), ['2026-01-01', '2026-11-28']);
  assert.deepEqual(pr(6, new Date(2026, 10, 28)), ['2026-11-22', '2026-11-28']);
  assert.deepEqual(pr(-3, new Date(2026, 10, 28)), ['2025-11-29', '2026-11-28']);
});
import { totals as totalsIncome } from './dash';
const tt = totalsIncome([{ day: 'a', rooms: 100, sales: 0, revenue: 100, expenses: 20, income: 50, cost: 0, profit: 130 }]);
assert.equal(tt.income, 50); assert.equal(tt.profit, 130);
