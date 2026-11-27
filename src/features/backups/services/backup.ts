import { rpc } from '@/shared/lib/supabase';

/** Full JSON export of every business table (admin only, RPC export_all). The file can be turned into SQL with scripts/restore-sql.js. */
export async function downloadFullBackup(): Promise<void> {
  const j = await rpc<unknown>('export_all');
  const d = new Date(), name = 'backup-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(j)], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
