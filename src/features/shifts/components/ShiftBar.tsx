'use client';
import { useState } from 'react';
import { blockMessage, hintMessage, isBlocked, serverBlockMessage, useBusy } from '@/features/busy-status';
import { useAdmin } from '@/features/admin-shell/context';
import { closeShift, openShift, type Shift } from '../services/shifts';
import { AuditModal } from './AuditModal';
import { ShiftReportModal } from './ShiftReportModal';
import type { ShiftReport } from '../lib/report';

export function ShiftBar({ shift, past, reload }: { shift: Shift | null; past: Shift[]; reload: () => void }) {
  const { can, cfg, toast } = useAdmin();
  const [label, setLabel] = useState(''); const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<{ title: string; rep: ShiftReport; id?: number } | null>(null);
  const [audit, setAudit] = useState(false);
  const canShift = can('shift');
  const { busy: bz, reload: reloadBusy } = useBusy();
  const blocked = isBlocked(bz), why = blockMessage(bz), hint = hintMessage(bz);
  const [refused, setRefused] = useState(false); // red refusal only after close shift was pressed
  const showRefusal = refused && blocked;
  const open = async () => { setBusy(true); try { await openShift(label.trim()); toast('الوردية اتفتحت'); reload(); } catch (e: any) { toast('فشل فتح الوردية: ' + e.message, true); } setBusy(false); };
  const close = async () => { if (!shift) return; setBusy(true); try { if (blocked) { setRefused(true); setBusy(false); return; } const rep = await closeShift(); setReport({ title: 'تقفيل الوردية ' + (shift.label || ''), rep, id: shift.id }); reload(); } catch (e: any) { toast('فشل قفل الوردية: ' + (serverBlockMessage(String(e.message)) || e.message), true); reloadBusy(); } setBusy(false); };
  const hm = (d: string) => new Date(d).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  return (
    <>
      {shift && blocked && !showRefusal && <div className="shift-hint" role="status">{hint}</div>}
      {shift && showRefusal && <div className="shift-blocked" role="alert">{why}</div>}
      <div className="shift-bar">
        {shift ? (<>
          <span className="shift-on">{'وردية مفتوحة: ' + (shift.label || '#' + shift.id) + ' · من ' + hm(shift.opened_at)}</span>
          <button className="btn small warn" disabled={!canShift || busy} title={canShift ? undefined : 'الأدمن قفل الصلاحية دي'} onClick={close}>قفل الوردية</button>
        </>) : (<>
          <input className="mini-in wide" list="shiftNames" placeholder="اسم الوردية (صباحية / مسائية...)" maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} />
          <button className="btn small" disabled={!canShift || busy} title={canShift ? undefined : 'الأدمن قفل الصلاحية دي'} onClick={open}>فتح وردية</button>
          <span className="muted">مفيش وردية مفتوحة — الحسابات مش بتتسجل في وردية</span>
        </>)}
        <button className="btn small ghost" onClick={() => setAudit(true)}>سجل العمليات</button>
        <datalist id="shiftNames">{cfg.shifts.map((n) => <option key={n} value={n} />)}</datalist>
      </div>
      {past.filter((s) => s.report).map((s) => (
        <button key={s.id} className="shift-past" onClick={() => setReport({ title: s.label || 'وردية #' + s.id, rep: s.report as ShiftReport, id: s.id })}>
          {(s.label || 'وردية #' + s.id) + ' · ' + new Date(s.opened_at).toLocaleDateString('ar-EG') + ' · ' + s.report!.sessions + ' جلسة · إجمالي ' + s.report!.total + ' جنيه'}
        </button>))}
      {report && <ShiftReportModal title={report.title} rep={report.rep} shiftId={report.id} onClose={() => setReport(null)} />}
      {audit && <AuditModal onClose={() => setAudit(false)} />}
    </>
  );
}
