import assert from 'node:assert/strict';
import { barPct, totals, ymd } from './dash';
const t = totals([{ day: 'a', rooms: 1, sales: 1, revenue: 100, expenses: 10, cost: 30, profit: 60 }, { day: 'b', rooms: 0, sales: 0, revenue: 100, expenses: 0, cost: 20, profit: 80 }]);
assert.equal(t.revenue, 200); assert.equal(t.profit, 140); assert.equal(t.margin, 70);
assert.equal(totals([]).margin, null);
assert.equal(barPct(50, 200), 25); assert.equal(barPct(5, 0), 500);
assert.equal(ymd(new Date(2026, 10, 3)), '2026-11-03');
console.log('dash ok');
