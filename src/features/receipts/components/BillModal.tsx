'use client';
import { T } from '@/shared/i18n';
export type BillLine = [string, string, ('total' | 'sub')?];
export function BillModal({ title, lines, extra, onClose }: { title: string; lines: BillLine[]; extra?: React.ReactNode; onClose: () => void }) {
  return (
    <div className="bill-ov"><div className="bill-box">
      <h3>{title}</h3>
      {lines.map((l, i) => l[2] === 'sub' ? <div className="bill-sub" key={i}>{l[0]}</div> : <div className={'bill-row' + (l[2] === 'total' ? ' total' : '')} key={i}><span>{l[0]}</span><span>{l[1]}</span></div>)}
      {extra}
      <button className="btn" onClick={onClose}>{T('تم')}</button>
    </div></div>
  );
}
