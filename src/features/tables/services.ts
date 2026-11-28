import { api, rpc } from '@/shared/lib/supabase';
import type { DiningTable } from './types';
import { T } from '@/shared/i18n';

export const loadDiningTables = () => api<DiningTable[]>('/rest/v1/dining_tables?select=*&order=no');
export const addTable = (no?: number) => rpc<number>('add_table', no ? { p_no: no } : {});
export const archiveTable = (no: number) => rpc('archive_table', { p_no: no });
export const restoreTable = (no: number) => rpc('restore_table', { p_no: no });
/** Server messages are English codes; show the Arabic text the cashier or admin needs. */
export const friendly = (e: { message?: string }) => {
  const m = String(e?.message || '');
  if (m.includes('open account')) return T('اقفل الحساب المفتوح الأول');
  if (m.includes('already exists')) return T('الرقم ده موجود');
  if (m.includes('archived')) return T('الرقم ده في الأرشيف، رجّعه من الأرشيف');
  if (m.includes('not authorized')) return T('للأدمن بس');
  return m;
};
