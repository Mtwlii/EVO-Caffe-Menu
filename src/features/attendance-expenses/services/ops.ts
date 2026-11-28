import { api, rpc } from '@/shared/lib/supabase';
import { callOrQueue } from '@/features/offline-queue';
import type { Adv, Att } from '../lib/ops';
import { T } from '@/shared/i18n';

export interface Code { id: number; kind: 'expense' | 'income'; name: string; active: boolean }
export interface Income { id: number; at: string; actor?: string; note: string; category?: string | null; amount: number; voided_at?: string | null; void_reason?: string }
export interface Expense { id: number; at: string; actor?: string; category?: string | null; reason: string; amount: number; voided_at?: string | null; void_reason?: string }
export const loadAttendance = (range: [string, string] | null) => api<Att[]>('/rest/v1/attendance?select=*&order=check_in.desc&limit=' + (range ? '2000&check_in=gte.' + encodeURIComponent(range[0]) + '&check_in=lt.' + encodeURIComponent(range[1]) : '60'));
export const checkIn = () => rpc('check_in'); export const checkOut = () => rpc('check_out');
export const attendanceSet = (b: { id: number | null; email: string | null; in: string; out: string | null; note: string | null }) => rpc('attendance_set', { p_id: b.id, p_email: b.email, p_in: b.in, p_out: b.out, p_note: b.note });
export const staffNames = () => rpc<string[]>('staff_names');
export const openShift = () => api<{ id: number; label?: string }[]>('/rest/v1/shifts?select=id,label&closed_at=is.null&order=id.desc&limit=1').then((r) => r?.[0] || null);
export const loadExpenses = (shiftId: number) => api<Expense[]>('/rest/v1/expenses?select=*&shift_id=eq.' + shiftId + '&order=id.desc');
export const logExpense = (amount: number, reason: string, category?: string) => callOrQueue('log_expense', { p_amount: amount, p_reason: reason, p_category: category || null, p_op: crypto.randomUUID() }, T('مصروف ') + amount);
export const loadCodes = () => api<Code[]>('/rest/v1/money_codes?select=id,kind,name,active&order=kind,name');
export const saveCode = (id: number | null, kind: 'expense' | 'income', name: string, active = true) => rpc('money_code_save', { p_id: id, p_kind: kind, p_name: name, p_active: active });
export const loadIncome = (shiftId: number) => api<Income[]>('/rest/v1/other_income?select=*&shift_id=eq.' + shiftId + '&order=id.desc');
export const logIncome = (amount: number, note: string, category?: string) => callOrQueue('log_income', { p_amount: amount, p_note: note, p_category: category || null, p_op: crypto.randomUUID() }, T('إيراد ') + amount);
export const voidIncome = (id: number, reason: string) => rpc('void_income', { p_id: id, p_reason: reason });
export const voidExpense = (id: number, reason: string) => rpc('void_expense', { p_id: id, p_reason: reason });
export const loadAdvances = () => api<Adv[]>('/rest/v1/advances?select=*&order=id.desc&limit=2000');
export const giveAdvance = (email: string, amount: number, note: string, kind: string) => rpc('give_advance', { p_email: email, p_amount: amount, p_note: note, p_kind: kind });
export const voidAdvance = (id: number, reason: string) => rpc('void_advance', { p_id: id, p_reason: reason });
