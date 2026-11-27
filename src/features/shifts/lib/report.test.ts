import assert from 'node:assert/strict';
import { shiftReportLines } from './report';
const l = shiftReportLines({ sessions: 2, time_amount: 100, items_amount: 50, discount_amount: 10, service_amount: 0, total: 140, expenses: 20, expected_cash: 120, handed_over: [{ room: 'R1', minutes: 30, subtotal: 25 }] }, (c) => (c === 2 ? 'فردي' : 'زوجي'));
assert.equal(l[0][1], '2'); assert.ok(l.some((x) => x[2] === 'total' && x[0].includes('النقدية'))); assert.ok(l.some((x) => x[0].includes('R1') && x[0].includes('فردي')));
console.log('shift report ok');
