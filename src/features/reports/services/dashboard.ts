import { rpc } from '@/shared/lib/supabase';
import type { Dashboard } from '../lib/dash';
export const loadDashboard = (from: string, to: string) => rpc<Dashboard>('dashboard', { p_from: from, p_to: to });
export interface CancelledTab { table_no: number; customer: string | null; opened_at: string; closed_at: string; closed_by: string | null; reason: string; unpaid_total: number }
/** Tables closed WITHOUT payment in the range, with who and why (migration 024). */
export const loadCancelledTabs = (from: string, to: string) => rpc<CancelledTab[]>('cancelled_tabs', { p_from: from, p_to: to });
