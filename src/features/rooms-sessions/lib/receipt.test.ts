import assert from 'node:assert/strict';
import { timeBreakdown, timeReceiptLines } from './receipt';
import { rkey } from './billing';
const rates = { [rkey('ps5', 2)]: 40, [rkey('ps5', 4)]: 60 };
const t0 = Date.parse('2026-11-28T10:00:00Z'), m = (n: number) => new Date(t0 + n * 60000).toISOString();
const tier = (c: number) => (c === 2 ? 'فردي' : 'زوجي');
// mixed: 30 min single, then 30 min double, no repricing of the past
const mixed = [{ id: 1, session_id: 's', controllers: 2, started_at: m(0), ended_at: m(30) }, { id: 2, session_id: 's', controllers: 4, started_at: m(30), ended_at: m(60) }];
const b = timeBreakdown(mixed, 'ps5', rates, t0 + 3600000);
assert.deepEqual(b.groups.map((g) => [g.controllers, g.minutes, g.rate, g.amount]), [[2, 30, 40, 20], [4, 30, 60, 30]]);
assert.equal(b.amount, 50); assert.equal(b.minutes, 60);
const l = timeReceiptLines(b, tier);
assert.equal(l.length, 3); assert.equal(l[2][0], 'إجمالي الوقت (60 دقيقة)'); assert.equal(l[2][1], '50 جنيه');
assert.match(l[0][0], /فردي · 30 د × 40/);
// three switches with a pause between equal tiers: pause merges
const three = [{ id: 1, session_id: 's', controllers: 2, started_at: m(0), ended_at: m(10) }, { id: 2, session_id: 's', controllers: 2, started_at: m(15), ended_at: m(20) }, { id: 3, session_id: 's', controllers: 4, started_at: m(20), ended_at: m(50) }, { id: 4, session_id: 's', controllers: 2, started_at: m(50), ended_at: m(60) }];
const b3 = timeBreakdown(three, 'ps5', rates, t0 + 3600000);
assert.deepEqual(b3.groups.map((g) => [g.controllers, g.minutes]), [[2, 15], [4, 30], [2, 10]]);
// reprices_prior: switching to 4 repriced everything before it
const rp = [{ id: 1, session_id: 's', controllers: 2, started_at: m(0), ended_at: m(30) }, { id: 2, session_id: 's', controllers: 4, started_at: m(30), ended_at: m(60), reprices_prior: true }];
const brp = timeBreakdown(rp, 'ps5', rates, t0 + 3600000);
assert.equal(brp.groups.length, 1); assert.equal(brp.amount, 60);
// stored amount wins and amounts add up
const bt = timeBreakdown(mixed, 'ps5', rates, t0 + 3600000, 51);
assert.equal(bt.groups.reduce((a, g) => a + g.amount, 0), 51);
console.log('receipt ok');
// M17: printed rates are the configured/frozen ones, never back-computed from rounded amounts (1-minute segments)
{ const rates = { 'ps4|2': 40, 'ps4|4': 60 }; const t0 = new Date(2026, 10, 28, 10, 0).getTime(); const m = (n: number) => t0 + n * 60000; const iso = (n: number) => new Date(m(n)).toISOString();
  const segs = [
    { id: 1, session_id: 's', controllers: 2, started_at: iso(0), ended_at: iso(1) },     // 1 min single
    { id: 2, session_id: 's', controllers: 4, started_at: iso(1), ended_at: iso(2) },     // 1 min double
    { id: 3, session_id: 's', controllers: 2, started_at: iso(2), ended_at: iso(32) },    // 30 min single
  ];
  const bd = timeBreakdown(segs as any, 'ps4', rates, m(32), 1 + 1 + 20, 32);
  assert.deepEqual(bd.groups.map((g) => g.rate), [40, 60, 40]);
  assert.equal(bd.groups.reduce((a, g) => a + g.amount, 0), 22);
  // a frozen rate wins over today's configured rate (rate edited after the segment started)
  const frozen = [{ ...segs[2], rate: 35 }];
  assert.equal(timeBreakdown(frozen as any, 'ps4', rates, m(32), 18, 30).groups[0].rate, 35);
  // after a room move to another device type each part keeps its own type's rate
  const mv = [{ ...segs[0], ended_at: iso(30), room_id: 1, room_type: 'ps4' }, { id: 2, session_id: 's', controllers: 2, started_at: iso(30), ended_at: iso(60), room_id: 5, room_type: 'ps5' }];
  const r2 = { ...rates, 'ps5|2': 50 };
  const b2 = timeBreakdown(mv as any, 'ps5', r2, m(60), 45, 60);
  assert.deepEqual(b2.groups.map((g) => [g.room_id, g.rate]), [[1, 40], [5, 50]]);
  assert.equal(timeReceiptLines(b2, (c) => 'فردي', (g) => 'غرفة ' + g.room_id)[0][0].startsWith('غرفة 1 · فردي'), true); }
