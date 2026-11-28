import { TV } from '@/shared/i18n';
export interface RRoom { id: string; room_id: number; room_type?: string | null; started_at: string; ended_at: string | null; amount: number | null; closed_by?: string | null; clients?: number | null; client_name?: string | null; cancelled?: boolean; cancel_reason?: string | null }
export interface RSale { id: number; at: string; kind: 'takeaway' | 'table' | 'order'; label: string; customer_name?: string | null; total: number; actor?: string | null; voided_at?: string | null; void_reason?: string | null }
export interface RTab { id: string; table_no: number; opened_at: string; closed_at?: string | null; opened_by?: string | null; closed_by?: string | null; sale_id?: number | null; cancelled?: boolean; cancel_reason?: string | null; total?: number }
export interface RawData { rooms: RRoom[]; sales: RSale[]; tabs: RTab[]; openRooms: RRoom[]; roomNames: Record<number, string> }

export type Scope = 'ps' | 'cafe';
export type Basis = 'open' | 'close';
export interface Filters { scope: Scope; type: string; basis: Basis; from: number; to: number; staff: string; temp: boolean }

/** "10", "00", "AM" (+ a date string yyyy-mm-dd) -> epoch ms in local time. 12 AM = 00:00, 12 PM = 12:00. */
export function pickTime(date: string, h12: number, min: number, ampm: 'AM' | 'PM'): number {
  const [y, m, d] = date.split('-').map(Number);
  const h = (h12 % 12) + (ampm === 'PM' ? 12 : 0);
  return new Date(y, m - 1, d, h, min).getTime();
}
const t = (s?: string | null) => (s ? new Date(s).getTime() : NaN);
const within = (ms: number, f: Filters) => ms >= f.from && ms < f.to + 60000; // the "to" minute is included
const staffOk = (who: string | null | undefined, f: Filters) => !f.staff || (who || '') === f.staff;
const typeOk = (ty: string | null | undefined, f: Filters) => !f.type || (ty || '') === f.type;

export interface RoomLine { id: string; name: string; type: string; start: string; end: string | null; minutes: number; amount: number; staff: string; clients: number; customer: string }
export interface SaleLine { id: number; at: string; open: string; place: string; customer: string; amount: number; staff: string; voided: boolean; reason: string }
export interface TempLine { kind: 'tab' | 'room' | 'cancelled'; place: string; since: string; staff: string; amount: number | null; reason: string }
export interface Report {
  roomLines: RoomLine[]; saleLines: SaleLine[]; temp: TempLine[];
  totals: { rooms: number; sales: number; all: number; voidedCount: number; voidedTotal: number };
  byType: { type: string; n: number; minutes: number; amount: number }[];
  byStaff: { staff: string; n: number; amount: number }[];
}

export const saleOpen = (s: RSale, tabBySale: Map<number, RTab>) => tabBySale.get(s.id)?.opened_at || s.at;

export function buildReport(d: RawData, f: Filters): Report {
  const tabBySale = new Map<number, RTab>(); d.tabs.forEach((x) => { if (x.sale_id) tabBySale.set(x.sale_id, x); });
  const roomLines: RoomLine[] = f.scope === 'ps' ? d.rooms.filter((r) => r.ended_at && !r.cancelled && typeOk(r.room_type, f) && staffOk(r.closed_by, f) && within(t(f.basis === 'open' ? r.started_at : r.ended_at), f))
    .map((r) => ({ id: r.id, name: d.roomNames[r.room_id] || TV('غرفة ') + r.room_id, type: r.room_type || '', start: r.started_at, end: r.ended_at, minutes: Math.max(0, Math.round((t(r.ended_at) - t(r.started_at)) / 60000)), amount: r.amount || 0, staff: r.closed_by || '', clients: r.clients || 1, customer: r.client_name || '' }))
    .sort((a, b) => (a.end! < b.end! ? -1 : 1)) : [];
  const all = f.scope === 'cafe' ? d.sales.filter((s) => staffOk(s.actor, f) && within(t(f.basis === 'open' ? saleOpen(s, tabBySale) : s.at), f)) : [];
  const saleLines: SaleLine[] = all.map((s) => ({ id: s.id, at: s.at, open: saleOpen(s, tabBySale), place: s.kind === 'order' ? TV('طلب تطبيق') : s.kind === 'table' ? TV('ترابيزة ') + s.label : TV('تيك أواي'), customer: s.customer_name || '', amount: s.total, staff: s.actor || '', voided: !!s.voided_at, reason: s.void_reason || '' }))
    .sort((a, b) => (a.at < b.at ? -1 : 1));
  const temp: TempLine[] = [];
  if (f.temp) {
    if (f.scope === 'cafe') d.tabs.forEach((x) => {
      if (!x.closed_at && staffOk(x.opened_by, f) && within(t(x.opened_at), f)) temp.push({ kind: 'tab', place: TV('ترابيزة ') + x.table_no, since: x.opened_at, staff: x.opened_by || '', amount: x.total ?? 0, reason: '' });
      if (x.cancelled && x.closed_at && staffOk(x.closed_by, f) && within(t(x.closed_at), f)) temp.push({ kind: 'cancelled', place: TV('ترابيزة ') + x.table_no, since: x.closed_at, staff: x.closed_by || '', amount: x.total ?? 0, reason: x.cancel_reason || '' });
    });
    else {
      d.rooms.forEach((r) => { if (r.cancelled && r.ended_at && typeOk(r.room_type, f) && staffOk(r.closed_by, f) && within(t(r.ended_at), f)) temp.push({ kind: 'cancelled', place: d.roomNames[r.room_id] || TV('غرفة ') + r.room_id, since: r.ended_at, staff: r.closed_by || '', amount: null, reason: r.cancel_reason || '' }); });
      d.openRooms.forEach((r) => { if (typeOk(r.room_type, f) && !f.staff && within(t(r.started_at), f)) temp.push({ kind: 'room', place: d.roomNames[r.room_id] || TV('غرفة ') + r.room_id, since: r.started_at, staff: '', amount: null, reason: '' }); });
    }
    temp.sort((a, b) => (a.since < b.since ? -1 : 1));
  }
  const valid = saleLines.filter((s) => !s.voided);
  const rooms = roomLines.reduce((a, r) => a + r.amount, 0), sales = valid.reduce((a, s) => a + s.amount, 0);
  const voided = saleLines.filter((s) => s.voided);
  const ty = new Map<string, { n: number; minutes: number; amount: number }>();
  roomLines.forEach((r) => { const c = ty.get(r.type) || { n: 0, minutes: 0, amount: 0 }; c.n++; c.minutes += r.minutes; c.amount += r.amount; ty.set(r.type, c); });
  const st = new Map<string, { n: number; amount: number }>();
  const addS = (who: string, amt: number) => { const c = st.get(who) || { n: 0, amount: 0 }; c.n++; c.amount += amt; st.set(who, c); };
  roomLines.forEach((r) => addS(r.staff, r.amount)); valid.forEach((s) => addS(s.staff, s.amount));
  return {
    roomLines, saleLines, temp,
    totals: { rooms, sales, all: rooms + sales, voidedCount: voided.length, voidedTotal: voided.reduce((a, s) => a + s.amount, 0) },
    byType: [...ty.entries()].map(([type, v]) => ({ type, ...v })).sort((a, b) => b.amount - a.amount),
    byStaff: [...st.entries()].map(([staff, v]) => ({ staff, ...v })).sort((a, b) => b.amount - a.amount),
  };
}
/** People who appear in the loaded data (for the employee picker). */
export function staffIn(d: RawData): string[] {
  const s = new Set<string>();
  d.rooms.forEach((r) => r.closed_by && s.add(r.closed_by)); d.sales.forEach((x) => x.actor && s.add(x.actor));
  d.tabs.forEach((x) => { if (x.opened_by && x.opened_by !== 'app') s.add(x.opened_by); if (x.closed_by) s.add(x.closed_by); });
  return [...s].sort();
}
