import { api } from '@/shared/lib/supabase';
import type { RawData, RRoom, RSale, RTab } from '../lib/report';

const q = encodeURIComponent;
const DAY = 86400000;
/** Read-only. Loads what could fall in the window (a day of slack each side for open-time vs close-time reports); exact filtering happens in lib/report. */
export async function loadRaw(fromMs: number, toMs: number): Promise<RawData> {
  const a = q(new Date(fromMs - DAY).toISOString()), b = q(new Date(toMs + DAY).toISOString());
  const [rooms, sales, tabs, openRooms, rn] = await Promise.all([
    api<RRoom[]>('/rest/v1/room_sessions?select=id,room_id,room_type,started_at,ended_at,amount,closed_by,clients,client_name,cancelled,cancel_reason&ended_at=gte.' + a + '&started_at=lt.' + b + '&order=ended_at&limit=2000'),
    api<RSale[]>('/rest/v1/sales?select=id,at,kind,label,customer_name,total,actor,voided_at,void_reason&at=gte.' + a + '&at=lt.' + b + '&order=at&limit=2000'),
    api<RTab[]>('/rest/v1/table_tabs?select=id,table_no,opened_at,closed_at,opened_by,closed_by,sale_id,cancelled,cancel_reason&or=(closed_at.is.null,closed_at.gte.' + a + ')&opened_at=lt.' + b + '&limit=2000'),
    api<RRoom[]>('/rest/v1/room_sessions?select=id,room_id,room_type,started_at,ended_at,amount,closed_by,clients,client_name,cancelled,cancel_reason&ended_at=is.null'),
    api<{ id: number; name: string }[]>('/rest/v1/rooms?select=id,name'),
  ]);
  const need = (tabs || []).filter((x) => !x.sale_id).map((x) => x.id);
  if (need.length) {
    const items = await api<{ tab_id: string; price: number; qty: number; voided_at?: string | null }[]>('/rest/v1/table_tab_items?select=tab_id,price,qty,voided_at&tab_id=in.(' + need.join(',') + ')&limit=5000');
    const sum = new Map<string, number>(); (items || []).forEach((i) => { if (!i.voided_at) sum.set(i.tab_id, (sum.get(i.tab_id) || 0) + i.price * i.qty); });
    (tabs || []).forEach((x) => { if (!x.sale_id) x.total = sum.get(x.id) || 0; });
  }
  const roomNames: Record<number, string> = {}; (rn || []).forEach((r) => { roomNames[r.id] = r.name; });
  return { rooms: rooms || [], sales: sales || [], tabs: tabs || [], openRooms: openRooms || [], roomNames };
}
