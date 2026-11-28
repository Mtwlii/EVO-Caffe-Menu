import { api, rpc } from '@/shared/lib/supabase';
import type { ShiftReport } from '../lib/report';
export interface Shift { id: number; label?: string; opened_at: string; closed_at?: string | null; report?: ShiftReport | null }
export const openShift = (label: string) => rpc('open_shift', { p_label: label });
/** carry=true moves every open room session to the next shift as part of closing (migration 035). */
export const closeShift = (carry = false) => rpc<ShiftReport>('close_shift', { p_carry: carry });
export const shiftStockJson = (id: number) => rpc<Partial<ShiftReport>>('shift_stock_json', { p_shift_id: id });
export interface AuditRow { at: string; room_name?: string; action: string; actor?: string; detail?: any }
export const loadAudit = () => api<AuditRow[]>('/rest/v1/session_audit?select=*&order=id.desc&limit=60');
