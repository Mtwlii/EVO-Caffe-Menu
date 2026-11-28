import assert from 'node:assert/strict';
import { buildReport, pickTime, staffIn, type Filters, type RawData } from './report';
const D = '2026-11-28';
assert.equal(pickTime(D, 12, 0, 'AM'), new Date(2026, 10, 28, 0, 0).getTime());
assert.equal(pickTime(D, 12, 0, 'PM'), new Date(2026, 10, 28, 12, 0).getTime());
assert.equal(pickTime(D, 4, 30, 'PM'), new Date(2026, 10, 28, 16, 30).getTime());
const at = (h: number, m = 0) => new Date(2026, 10, 28, h, m).toISOString();
const raw: RawData = {
  roomNames: { 1: 'غرفة 1', 2: 'غرفة 2' },
  rooms: [
    { id: 'a', room_id: 1, room_type: 'ps5', started_at: at(10), ended_at: at(11), amount: 50, closed_by: 'ali@staff.evo.invalid' },
    { id: 'b', room_id: 2, room_type: 'ps4', started_at: at(15), ended_at: at(17), amount: 80, closed_by: 'sara@staff.evo.invalid' },
    { id: 'c', room_id: 1, room_type: 'ps5', started_at: at(9, 30), ended_at: at(10, 30), amount: 40, closed_by: 'ali@staff.evo.invalid' },
  ],
  openRooms: [{ id: 'o', room_id: 2, room_type: 'ps4', started_at: at(16), ended_at: null, amount: null }],
  sales: [
    { id: 1, at: at(12), kind: 'table', label: '3', total: 30, actor: 'ali@staff.evo.invalid' },
    { id: 2, at: at(13), kind: 'takeaway', label: '', total: 20, actor: 'sara@staff.evo.invalid' },
    { id: 3, at: at(14), kind: 'takeaway', label: '', total: 99, actor: 'sara@staff.evo.invalid', voided_at: at(14, 5), void_reason: 'غلط' },
  ],
  tabs: [
    { id: 't1', table_no: 3, opened_at: at(9), closed_at: at(12), sale_id: 1, opened_by: 'ali@staff.evo.invalid', closed_by: 'ali@staff.evo.invalid' },
    { id: 't2', table_no: 7, opened_at: at(13), closed_at: null, opened_by: 'sara@staff.evo.invalid', total: 45 },
    { id: 't3', table_no: 8, opened_at: at(11), closed_at: at(12, 30), cancelled: true, cancel_reason: 'العميل مشي', closed_by: 'ali@staff.evo.invalid', total: 25 },
  ],
};
const base: Filters = { scope: 'ps', type: '', basis: 'close', from: pickTime(D, 10, 0, 'AM'), to: pickTime(D, 4, 0, 'PM'), staff: '', temp: false };
// PS, close-time 10:00..16:00: a (ends 11) and c (ends 10:30); b ends 17 -> out
let r = buildReport(raw, base);
assert.deepEqual(r.roomLines.map((x) => x.id), ['c', 'a']); assert.equal(r.totals.rooms, 90); assert.equal(r.totals.sales, 0);
// open-time basis: c starts 9:30 -> out, a (10) in, b (15) in
r = buildReport(raw, { ...base, basis: 'open' }); assert.deepEqual(r.roomLines.map((x) => x.id).sort(), ['a', 'b']); assert.equal(r.totals.rooms, 130);
// device type + staff
r = buildReport(raw, { ...base, basis: 'open', type: 'ps4' }); assert.deepEqual(r.roomLines.map((x) => x.id), ['b']);
r = buildReport(raw, { ...base, staff: 'ali@staff.evo.invalid' }); assert.equal(r.totals.rooms, 90);
r = buildReport(raw, { ...base, staff: 'sara@staff.evo.invalid' }); assert.equal(r.roomLines.length, 0);
// cafe: voided excluded from totals but counted; staff split
r = buildReport(raw, { ...base, scope: 'cafe' });
assert.equal(r.totals.sales, 50); assert.equal(r.totals.voidedCount, 1); assert.equal(r.totals.voidedTotal, 99); assert.equal(r.roomLines.length, 0);
assert.deepEqual(r.byStaff.map((x) => [x.staff, x.amount]), [['ali@staff.evo.invalid', 30], ['sara@staff.evo.invalid', 20]]);
// cafe by open time: sale 1 was opened at 9:00 via its table ticket -> out of 10..16
r = buildReport(raw, { ...base, scope: 'cafe', basis: 'open' }); assert.deepEqual(r.saleLines.map((x) => x.id), [2, 3]);
// temp bills only when asked
assert.equal(buildReport(raw, { ...base, scope: 'cafe' }).temp.length, 0);
r = buildReport(raw, { ...base, scope: 'cafe', temp: true });
assert.deepEqual(r.temp.map((x) => [x.kind, x.place, x.amount]), [['cancelled', 'ترابيزة 8', 25], ['tab', 'ترابيزة 7', 45]].sort((a, b) => 0) as any);
assert.equal(r.temp.find((x) => x.kind === 'cancelled')!.reason, 'العميل مشي');
r = buildReport(raw, { ...base, scope: 'ps', temp: true }); assert.deepEqual(r.temp.map((x) => x.kind), ['room']);
assert.deepEqual(staffIn(raw), ['ali@staff.evo.invalid', 'sara@staff.evo.invalid']);
console.log('shift-report ok');
// clients counter flows into the PS lines (default 1)
{ const d2 = { ...raw, rooms: [{ ...raw.rooms[0], clients: 3, client_name: 'أحمد' }, raw.rooms[1]] };
  const rr = buildReport(d2, { ...base, basis: 'open', to: pickTime(D, 11, 0, 'PM') });
  assert.deepEqual(rr.roomLines.map((x) => [x.id, x.clients, x.customer]), [['a', 3, 'أحمد'], ['b', 1, '']]); }
// cancelled room sessions never count as bills; they show in the unsettled section
{ const d3 = { ...raw, rooms: [...raw.rooms, { id: 'x', room_id: 2, room_type: 'ps4', started_at: at(11), ended_at: at(11, 30), amount: 0, closed_by: 'sara@staff.evo.invalid', cancelled: true, cancel_reason: 'غلط' }] };
  const r1 = buildReport(d3, { ...base, temp: true });
  assert.equal(r1.roomLines.length, 2); assert.equal(r1.totals.rooms, 90);
  assert.deepEqual(r1.temp.map((x) => [x.kind, x.reason]), [['cancelled', 'غلط'], ['room', '']]); }
