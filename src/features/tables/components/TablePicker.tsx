'use client';
import type { TableId } from '../types';
import { T } from '@/shared/i18n';

/** The active tables (dynamic list) + optional customer name. */
export function TablePicker({ tables, busy = [], table, name, onTable, onName }: { tables: TableId[]; busy?: TableId[]; table: TableId | null; name: string; onTable: (t: TableId) => void; onName: (n: string) => void }) {
  return (
    <div className="tbl-pick">
      <div className="tbl-grid" role="radiogroup" aria-label={T('الترابيزة')}>
        {tables.map((n) => <button type="button" role="radio" aria-checked={table === n} key={n} className={'tbl-btn' + (table === n ? ' on' : '') + (busy.includes(n) ? ' is-busy' : ' is-free')} title={busy.includes(n) ? T('مشغولة') : T('فاضية')} onClick={() => onTable(n)}>{n}</button>)}
      </div>
      <input className="mini-in tbl-name" maxLength={40} placeholder={T('اسم العميل (اختياري)')} aria-label={T('اسم العميل')} value={name} onChange={(e) => onName(e.target.value)} />
    </div>
  );
}
