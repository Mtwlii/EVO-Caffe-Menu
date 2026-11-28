import { api } from '@/shared/lib/supabase';
import { rangeBounds, type HItem, type HSale, type HSeg, type HSession } from '../lib/history';

export interface HShift { id: number; label?: string; opened_at: string; closed_at: string; report: any }
export interface HistoryData { shifts: HShift[]; rates: Record<string, number>; tables: { no: number; active: boolean }[]; sales: HSale[]; sessions: HSession[]; segs: HSeg[]; items: HItem[]; rooms: Record<number, string>; roomList: { id: number; room_type?: string; name: string; active?: boolean }[] }
export const LIMIT = 500;
/** Past receipts for a date range (local calendar days). Read-only: never writes. */
export async function loadHistory(from: string, to: string, t1 = '00:00', t2 = '23:59'): Promise<HistoryData> {
  const { gte, lt } = rangeBounds(from, t1, to, t2);
  const [sales, sessions, rooms, shifts, rateRows, tables] = await Promise.all([
    api<HSale[]>('/rest/v1/sales?select=*,sale_items(name,qty,price)&at=gte.' + encodeURIComponent(gte) + '&at=lt.' + encodeURIComponent(lt) + '&order=at.desc&limit=' + LIMIT),
    api<HSession[]>('/rest/v1/room_sessions?select=*&ended_at=gte.' + encodeURIComponent(gte) + '&ended_at=lt.' + encodeURIComponent(lt) + '&order=ended_at.desc&limit=' + LIMIT),
    api<{ id: number; name: string; active?: boolean; room_type?: string }[]>('/rest/v1/rooms?select=id,name,sort,active,room_type&order=sort'),
    api<HShift[]>('/rest/v1/shifts?select=id,label,opened_at,closed_at,report&closed_at=gte.' + encodeURIComponent(gte) + '&closed_at=lt.' + encodeURIComponent(lt) + '&order=closed_at.desc&limit=' + LIMIT),
    api<{ room_type: string; controllers: number; vip: boolean; hourly_price: number }[]>('/rest/v1/room_rates?select=*'),
    api<{ no: number; active: boolean }[]>('/rest/v1/dining_tables?select=no,active&order=no').catch(() => [] as { no: number; active: boolean }[]),
  ]);
  const rates: Record<string, number> = {}; (rateRows || []).forEach((r) => { rates[r.room_type + '|' + r.controllers + (r.vip ? '|v' : '')] = r.hourly_price; });
  let segs: HSeg[] = [], items: HItem[] = [];
  if ((sessions || []).length) {
    const ids = sessions.map((x) => x.id).join(',');
    [segs, items] = await Promise.all([api<HSeg[]>('/rest/v1/room_session_segments?session_id=in.(' + ids + ')&select=*&order=id'), api<HItem[]>('/rest/v1/session_items?session_id=in.(' + ids + ')&select=*&order=id')]);
  }
  const rm: Record<number, string> = {}; (rooms || []).forEach((r) => { rm[r.id] = r.name; });
  return { rates, tables: tables || [], shifts: shifts || [], sales: sales || [], sessions: sessions || [], segs: segs || [], items: items || [], rooms: rm, roomList: rooms || [] };
}
