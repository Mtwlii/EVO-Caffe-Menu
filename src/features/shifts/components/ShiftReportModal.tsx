'use client';
import { useEffect, useState } from 'react';
import { BillModal, ReceiptModal, stamp, type ReceiptData } from '@/features/receipts';
import { useAdmin } from '@/features/admin-shell/context';
import { shiftReportLines, type ShiftReport } from '../lib/report';
import { shiftStockJson } from '../services/shifts';
import { T, TV } from '@/shared/i18n';

export function ShiftReportModal({ title, rep, shiftId, copy, onClose }: { copy?: boolean; title: string; rep: ShiftReport; shiftId?: number | null; onClose: () => void }) {
  const { role, cfg, tierLabelV } = useAdmin();
  const [full, setFull] = useState<ShiftReport>(rep);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  useEffect(() => { if (role === 'admin' && shiftId && !rep.stock_counts) shiftStockJson(shiftId).then((x) => setFull({ ...rep, ...x })).catch(() => {}); }, [role, shiftId, rep]);
  const lines = shiftReportLines(full, tierLabelV);
  if (receipt) return <ReceiptModal data={receipt} cfg={cfg} onClose={onClose} />;
  return <BillModal title={title} lines={lines} onClose={onClose} extra={
    <button className="btn ghost" onClick={() => setReceipt({ copy, place: title, meta: [[TV('التاريخ'), stamp()]], lines: lines.filter((l) => l[2] !== 'total') as ReceiptData['lines'], totals: lines.filter((l) => l[2] === 'total') as ReceiptData['totals'] })}>{TV('اطبع التقرير')}</button>} />;
}
