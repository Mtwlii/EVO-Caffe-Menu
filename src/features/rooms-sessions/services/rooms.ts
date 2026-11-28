import { api, rpc } from '@/shared/lib/supabase';
import type { Shift } from '@/features/shifts';
import { callOrQueue } from '@/features/offline-queue';
import { rkey, type Rates, type Segment, type SessionItem } from '../lib/billing';
import { T } from '@/shared/i18n';

export interface Room { id: number; name: string; code?: string | null; room_type?: string; vip?: boolean; sort?: number; active?: boolean }
export interface RoomSession { id: string; room_id: number; room_type?: string; started_at: string; paused_at?: string | null; ended_at?: string | null; deposit_amount?: number; carried_over?: boolean; carried_from_shift?: number | null; carry_count?: number; clients?: number; client_name?: string | null; /** opened by a customer order: the cashier still has to pick the controller count (migration 023) */ pending_controllers?: boolean }
export interface RoomsData { rooms: Room[]; open: RoomSession[]; rates: Rates; shift: Shift | null; past: Shift[]; segs: Segment[]; items: SessionItem[]; /** set when shown from the saved copy because there is no network */ cachedAt?: number; /** sessions started today per room id (the old software's "Today Counter") */ today?: Record<number, number> }
const CACHE = 'evo-rooms-cache';

/** Live data; with no network it falls back to the last saved copy so the timers and bills keep running (offline resilience). */
export async function loadRooms(): Promise<RoomsData> {
  try { const d = await loadRoomsLive(); try { localStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), d })); } catch {} return d; }
  catch (e: any) {
    if (e && e.offline) { try { const c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (c?.d) return { ...c.d, cachedAt: c.t }; } catch {} }
    throw e;
  }
}
async function loadRoomsLive(): Promise<RoomsData> {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const [rooms, open, rateRows, shiftRows, past, todayRows] = await Promise.all([
    api<Room[]>('/rest/v1/rooms?active=eq.true&order=sort'),
    api<RoomSession[]>('/rest/v1/room_sessions?ended_at=is.null&select=*'),
    api<{ room_type: string; controllers: number; vip: boolean; hourly_price: number }[]>('/rest/v1/room_rates?select=*'),
    api<Shift[]>('/rest/v1/shifts?closed_at=is.null&select=*&limit=1'),
    api<Shift[]>('/rest/v1/shifts?closed_at=not.is.null&select=*&order=id.desc&limit=5'),
    api<{ room_id: number }[]>('/rest/v1/room_sessions?select=room_id&cancelled=eq.false&started_at=gte.' + encodeURIComponent(d0.toISOString()) + '&limit=2000').catch(() => [] as { room_id: number }[]),
  ]);
  const today: Record<number, number> = {}; (todayRows || []).forEach((x) => { today[x.room_id] = (today[x.room_id] || 0) + 1; });
  const rates: Rates = {}; (rateRows || []).forEach((r) => { rates[rkey(r.room_type, r.controllers, r.vip)] = r.hourly_price; });
  let segs: Segment[] = [], items: SessionItem[] = [];
  if ((open || []).length) {
    const ids = open.map((x) => x.id).join(',');
    [segs, items] = await Promise.all([api<Segment[]>('/rest/v1/room_session_segments?session_id=in.(' + ids + ')&select=*'), api<SessionItem[]>('/rest/v1/session_items?session_id=in.(' + ids + ')&select=*&order=id')]);
  }
  return { rooms: rooms || [], open: open || [], rates, shift: (shiftRows || [])[0] || null, past: past || [], segs: segs || [], items: items || [], today };
}
export const uid = () => crypto.randomUUID();
export const startSession = (roomId: number, controllers: number) => rpc('start_room_session', { p_room_id: roomId, p_controllers: controllers });
export const switchControllers = (sessionId: string, to: number) => rpc('switch_session_controllers', { p_session_id: sessionId, p_controllers: to });
/** The cashier's answer to an order-opened room: reprices the running segment and clears the pending flag. */
export const confirmControllers = (sessionId: string, n: number) => rpc('confirm_session_controllers', { p_session_id: sessionId, p_controllers: n });
export const pauseResume = (sessionId: string, resume: boolean) => rpc(resume ? 'resume_session' : 'pause_session', { p_session_id: sessionId });
export const setDeposit = (sessionId: string, amount: number) => rpc('set_session_deposit', { p_session_id: sessionId, p_amount: Math.min(Math.max(amount, 0), 100000) });
export const carryOver = (sessionId: string) => rpc('carry_over_session', { p_session_id: sessionId });
export const setSessionVip = (sessionId: string, vip: boolean) => rpc('set_session_vip', { p_session_id: sessionId, p_vip: vip });
export const setRoomVip = (roomId: number, vip: boolean) => rpc('set_room_vip', { p_room_id: roomId, p_vip: vip });
export const addItem = (sessionId: string, name: string, price: number, qty: number) => callOrQueue('add_session_item', { p_op: uid(), p_session: sessionId, p_name: name, p_price: price, p_qty: Math.min(Math.max(qty, 1), 100) }, T('إضافة ') + name);
export const voidItem = (itemId: number, reason: string) => callOrQueue('void_item', { p_op: uid(), p_item_id: itemId, p_target_op: null, p_reason: reason }, T('إلغاء صنف'));
export interface CloseReport { minutes: number; time_amount: number; items_amount: number; discount_amount: number; service_amount: number; total: number; deposit: number; remaining: number }
export const closeSession = (body: { p_session_id: string; p_discount_kind: string | null; p_discount_value: number; p_service_kind: string | null; p_service_value: number }) =>
  callOrQueue<CloseReport>('close_room_session', { ...body, p_ended_at: new Date().toISOString() }, T('إنهاء حساب غرفة'));
export const saveRates = (rows: { room_type: string; controllers: number; vip: boolean; hourly_price: number }[]) =>
  api('/rest/v1/room_rates', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) });
export const patchRoom = (id: number, body: Record<string, unknown>) => api('/rest/v1/rooms?id=eq.' + id, { method: 'PATCH', headers: { prefer: 'return=minimal' }, body: JSON.stringify(body) });
export const addRoom = (body: { name: string; code: string | null; room_type: string; sort: number }) => api('/rest/v1/rooms', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ ...body, rate_per_hour: 0 }) });
/** Manual extra amount on the bill, reason required (migration 026). Needs the add_items permission. */
export const addCharge = (sessionId: string, amount: number, reason: string) => rpc('add_session_charge', { p_session: sessionId, p_amount: amount, p_reason: reason });
/** Headcount and optional name on a running room session (migration 028). */
export const setClients = (sessionId: string, clients: number, name: string | null) => rpc('set_session_clients', { p_session_id: sessionId, p_clients: Math.min(Math.max(clients, 1), 50), p_name: name });
/** Cancel a running session without payment, reason required (migration 030). Needs the `close` permission. */
export const cancelSession = (sessionId: string, reason: string) => rpc('cancel_room_session', { p_session_id: sessionId, p_reason: reason });
/** Move a running session (time, items, charges, clients) to another FREE room (migration 031). Needs the `move` permission. */
export const moveSession = (sessionId: string, toRoom: number) => rpc('move_room_session', { p_session_id: sessionId, p_to_room: toRoom });
