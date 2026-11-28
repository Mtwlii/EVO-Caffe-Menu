import { api } from '@/shared/lib/supabase';
import { T } from '@/shared/i18n';

export interface VRoom { id: number; name: string; code: string | null; room_type: string; vip: boolean; sort: number; active: boolean; archived_at?: string | null }
export const loadAllRooms = () => api<VRoom[]>('/rest/v1/rooms?select=id,name,code,room_type,vip,sort,active,archived_at&order=sort,id');
export const createRoom = (b: { name: string; code: string | null; room_type: string; vip: boolean; sort: number }) =>
  api('/rest/v1/rooms', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ ...b, rate_per_hour: 0 }) });
export const patchRoom = (id: number, body: Record<string, unknown>) => api('/rest/v1/rooms?id=eq.' + id, { method: 'PATCH', headers: { prefer: 'return=minimal' }, body: JSON.stringify(body) });
export const roomError = (e: { message?: string }) => {
  const m = String(e?.message || '');
  if (m.includes('open account')) return T('اقفل الحساب المفتوح الأول');
  if (m.includes('rooms_code_active') || m.includes('duplicate')) return T('الكود ده مستخدم في غرفة تانية شغالة');
  return m;
};
