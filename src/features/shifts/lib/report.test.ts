import assert from 'node:assert/strict';
import { shiftReportLines } from './report';
const l = shiftReportLines({ sessions: 2, time_amount: 100, items_amount: 50, discount_amount: 10, service_amount: 0, total: 140, expenses: 20, expected_cash: 120, handed_over: [{ room: 'R1', minutes: 30, subtotal: 25 }] }, (c) => (c === 2 ? 'فردي' : 'زوجي'));
assert.equal(l[0][1], '2'); assert.ok(l.some((x) => x[2] === 'total' && x[0].includes('النقدية'))); assert.ok(l.some((x) => x[0].includes('R1') && x[0].includes('فردي')));
console.log('shift report ok');
import { shiftReportLines as srl } from './report';
{
  const l = srl({ sessions: 0, time_amount: 0, items_amount: 0, discount_amount: 0, service_amount: 0, total: 0, expenses: 10, other_income: 60, expected_cash: 50, income_list: [{ note: 'بيع دراع', category: 'متفرقات', amount: 60, by: 'a@x' }], expenses_list: [{ reason: 'ثلج', category: 'تشغيل', amount: 10 }] }, (c) => String(c));
  assert.ok(l.some((x) => x[0] === 'إيرادات تانية' && x[1] === '+ 60 جنيه'));
  assert.ok(l.some((x) => String(x[0]).startsWith('[متفرقات] بيع دراع')));
  assert.ok(l.some((x) => String(x[0]).startsWith('[تشغيل] ثلج')));
}
// M22: carried-over lines
{
  const base = { sessions: 1, time_amount: 50, items_amount: 0, discount_amount: 0, service_amount: 0, total: 50 };
  const r = shiftReportLines({ ...base, carried_in: { count: 2, total: 120 }, handed_over: [{ room: 'R3', minutes: 45, controllers: 2, subtotal: 60, deposit: 20, paused: true }] }, (c) => (c === 2 ? 'فردي' : 'زوجي'));
  assert.ok(r.some((x) => x[0].includes('جاية من وردية') && x[0].includes('2') && x[1].includes('120')));
  assert.ok(r.some((x) => x[0].includes('R3') && x[0].includes('متوقفة') && x[1].includes('مقدم 20')));
  const none = shiftReportLines({ ...base, carried_in: { count: 0, total: 0 } }, () => '');
  assert.ok(!none.some((x) => x[0].includes('جاية من وردية')));
}
