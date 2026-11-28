import { api } from '@/shared/lib/supabase';
import { rangeBounds, type HItem, type HSale, type HSeg, type HSession } from '../lib/history';

export interface HShift { id: number; label?: string; opened_at: string; closed_at: string; report: any }
export interface HistoryData { shifts: HShift[]; sales: HSale[]; sessions: HSession[]; segs: HSeg[]; items: HItem[]; rooms: Record<number, string>; roomList: { id: number; name: string }[] }
export const LIMIT = 500;
/** Past receipts for a date range (local calendar days). Read-only: never writes. */
export async function loadHistory(from: string, to: string, t1 = '00:00', t2 = '23:59'): Promise<HistoryData> {
  const { gte, lt } = rangeBounds(from, t1, to, t2);
  const [sales, sessions, rooms, shifts] = await Promise.all([
    api<HSale[]>('/rest/v1/sales?select=*,sale_items(name,qty,price)&at=gte.' + encodeURIComponent(gte) + '&at=lt.' + encodeURIComponent(lt) + '&order=at.desc&limit=' + LIMIT),
    api<HSession[]>('/rest/v1/room_sessions?select=*&ended_at=gte.' + encodeURIComponent(gte) + '&ended_at=lt.' + encodeURIComponent(lt) + '&order=ended_at.desc&limit=' + LIMIT),
    api<{ id: number; name: string }[]>('/rest/v1/rooms?select=id,name,sort&order=sort'),
    api<HShift[]>('/rest/v1/shifts?select=id,label,opened_at,closed_at,report&closed_at=gte.' + encodeURIComponent(gte) + '&closed_at=lt.' + encodeURIComponent(lt) + '&order=closed_at.desc&limit=' + LIMIT),
  ]);
  let segs: HSeg[] = [], items: HItem[] = [];
  if ((sessions || []).length) {
    const ids = sessions.map((x) => x.id).join(',');
    [segs, items] = await Promise.all([api<HSeg[]>('/rest/v1/room_session_segments?session_id=in.(' + ids + ')&select=*&order=id'), api<HItem[]>('/rest/v1/session_items?session_id=in.(' + ids + ')&select=*&order=id')]);
  }
  const rm: Record<number, string> = {}; (rooms || []).forEach((r) => { rm[r.id] = r.name; });
  return { shifts: shifts || [], sales: sales || [], sessions: sessions || [], segs: segs || [], items: items || [], rooms: rm, roomList: rooms || [] };
}
