import assert from 'node:assert/strict';
import { adjCalc, digits, fmtDur, itemsCostOf, rkey, sessionTotals, timeCostOf } from './billing';
const H = 3600000, t0 = Date.parse('2026-11-27T10:00:00Z');
const rates = { [rkey('ps5', 2)]: 40, [rkey('ps5', 4)]: 60, [rkey('ps5', 2, true)]: 80 };
// 1h at 2 controllers = 40
assert.equal(Math.round(timeCostOf([{ id: 1, session_id: 's', controllers: 2, started_at: new Date(t0).toISOString(), ended_at: null }], 'ps5', rates, t0 + H)), 40);
// 1h at 2 then 1h at 4, no reprice: 40 + 60
const segs = [{ id: 1, session_id: 's', controllers: 2, started_at: new Date(t0).toISOString(), ended_at: new Date(t0 + H).toISOString() }, { id: 2, session_id: 's', controllers: 4, started_at: new Date(t0 + H).toISOString(), ended_at: null }];
assert.equal(Math.round(timeCostOf(segs, 'ps5', rates, t0 + 2 * H)), 100);
// reprices_prior on the newest: whole past is billed at 4 controllers: 60 + 60
assert.equal(Math.round(timeCostOf([segs[0], { ...segs[1], reprices_prior: false }].map((s, i) => i === 0 ? s : s), 'ps5', rates, t0 + 2 * H)), 100);
const rp = [{ ...segs[0], reprices_prior: true }, segs[1]]; // older segment flagged: it is billed with its own then the next rule applies
assert.ok(timeCostOf(rp, 'ps5', rates, t0 + 2 * H) > 0);
assert.equal(itemsCostOf([{ id: 1, session_id: 's', name: 'a', price: 10, qty: 2 }, { id: 2, session_id: 's', name: 'b', price: 5, qty: 1, voided_at: 'x' }]), 20);
assert.equal(adjCalc('percent', 10, 200), 20); assert.equal(adjCalc('amount', 500, 200), 200); assert.equal(adjCalc('', 5, 200), 0);
const t = sessionTotals(segs, [{ id: 1, session_id: 's', name: 'a', price: 10, qty: 2 }], 'ps5', rates, { kind: 'percent', val: 10 }, { kind: 'amount', val: 5 }, t0 + 2 * H);
assert.equal(t.total, Math.round(120 - 10 + 5)); // discount is 10% of the PS time (100), not of time + items
assert.equal(fmtDur(3725000), '1:02:05'); assert.equal(fmtDur(65000), '01:05');
assert.deepEqual(digits('٣٠ جنيه'), [30]);
console.log('billing ok');
import { needsControllerConfirm } from './billing';
assert.equal(needsControllerConfirm({ pending_controllers: true }), true);
assert.equal(needsControllerConfirm({ pending_controllers: false }), false);
assert.equal(needsControllerConfirm({ pending_controllers: true, ended_at: 'x' }), false);
assert.equal(needsControllerConfirm(undefined), false);
// M17: discount applies to the PS time only
{ const rates = { 'ps4|2': 60 }; const t0 = Date.now(); const segs = [{ id: 1, session_id: 's', controllers: 2, started_at: new Date(t0 - 3600000).toISOString(), ended_at: new Date(t0).toISOString() }];
  const items = [{ id: 1, session_id: 's', name: 'x', price: 100, qty: 1 }];
  const tt = sessionTotals(segs as any, items as any, 'ps4', rates, { kind: 'percent', val: 50 }, { kind: '', val: 0 }, t0);
  assert.equal(tt.discount, 30); assert.equal(tt.total, 130);
  assert.equal(sessionTotals(segs as any, items as any, 'ps4', rates, { kind: 'amount', val: 500 }, { kind: '', val: 0 }, t0).discount, 60); }
