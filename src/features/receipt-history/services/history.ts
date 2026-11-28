import { api } from '@/shared/lib/supabase';
import { dayBounds, type HItem, type HSale, type HSeg, type HSession } from '../lib/history';

export interface HistoryData { sales: HSale[]; sessions: HSession[]; segs: HSeg[]; items: HItem[]; rooms: Record<number, string> }
export const LIMIT = 500;
/** Past receipts for a date range (local calendar days). Read-only: never writes. */
export async function loadHistory(from: string, to: string): Promise<HistoryData> {
  const { gte, lt } = dayBounds(from, to);
  const [sales, sessions, rooms] = await Promise.all([
    api<HSale[]>('/rest/v1/sales?select=*,sale_items(name,qty,price)&at=gte.' + encodeURIComponent(gte) + '&at=lt.' + encodeURIComponent(lt) + '&order=at.desc&limit=' + LIMIT),
    api<HSession[]>('/rest/v1/room_sessions?select=*&ended_at=gte.' + encodeURIComponent(gte) + '&ended_at=lt.' + encodeURIComponent(lt) + '&order=ended_at.desc&limit=' + LIMIT),
    api<{ id: number; name: string }[]>('/rest/v1/rooms?select=id,name'),
  ]);
  let segs: HSeg[] = [], items: HItem[] = [];
  if ((sessions || []).length) {
    const ids = sessions.map((x) => x.id).join(',');
    [segs, items] = await Promise.all([api<HSeg[]>('/rest/v1/room_session_segments?session_id=in.(' + ids + ')&select=*&order=id'), api<HItem[]>('/rest/v1/session_items?session_id=in.(' + ids + ')&select=*&order=id')]);
  }
  const rm: Record<number, string> = {}; (rooms || []).forEach((r) => { rm[r.id] = r.name; });
  return { sales: sales || [], sessions: sessions || [], segs: segs || [], items: items || [], rooms: rm };
}
