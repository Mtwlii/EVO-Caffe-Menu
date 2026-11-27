'use client';
import { TABLE_IDS, type TableId } from '../types';

/** The 15 fixed tables + optional customer name. */
export function TablePicker({ table, name, onTable, onName }: { table: TableId | null; name: string; onTable: (t: TableId) => void; onName: (n: string) => void }) {
  return (
    <div className="tbl-pick">
      <div className="tbl-grid" role="radiogroup" aria-label="الترابيزة">
        {TABLE_IDS.map((n) => <button type="button" role="radio" aria-checked={table === n} key={n} className={'tbl-btn' + (table === n ? ' on' : '')} onClick={() => onTable(n)}>{n}</button>)}
      </div>
      <input className="mini-in tbl-name" maxLength={40} placeholder="اسم العميل (اختياري)" aria-label="اسم العميل" value={name} onChange={(e) => onName(e.target.value)} />
    </div>
  );
}
