import { rpc } from '@/shared/lib/supabase';
import type { Dashboard } from '../lib/dash';
export const loadDashboard = (from: string, to: string) => rpc<Dashboard>('dashboard', { p_from: from, p_to: to });
export const exportAll = () => rpc<unknown>('export_all');
