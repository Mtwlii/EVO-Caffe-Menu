import { api, publicGet, rpc } from '@/shared/lib/supabase';
import { mergeConfig, type AppConfig } from '../lib/config';
export async function loadConfig(): Promise<AppConfig> {
  try { const rows = await publicGet('/rest/v1/app_settings?key=eq.config&select=value'); return mergeConfig(rows?.[0]?.value); } catch { return mergeConfig(null); }
}
export const saveConfig = (value: AppConfig) => api('/rest/v1/app_settings', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key: 'config', value, updated_at: new Date().toISOString() }) });
export const saveCashierPerms = (p: Record<string, boolean>) => rpc('set_cashier_perms', { p });
export const permHistory = () => api<{ at: string; actor: string; detail: { from?: Record<string, boolean>; to?: Record<string, boolean> } }[]>('/rest/v1/settings_audit?select=at,actor,detail&order=id.desc&limit=8');
