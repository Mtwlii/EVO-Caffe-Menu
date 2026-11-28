'use client';
import { useState } from 'react';
import { BillModal, ReceiptModal, type ReceiptData } from '@/features/receipts';
import type { AppConfig } from '@/features/settings';
import { currency } from '@/shared/lib/format';
import { T } from '@/shared/i18n';
import type { CloseReport } from '../services/rooms';

export interface ClosedBill { title: string; rep: CloseReport; receipt: ReceiptData }

const billLines = (rep: CloseReport) => [
  [T('الوقت (') + rep.minutes + T(' دقيقة)'), rep.time_amount + ' ' + currency()], [T('المشروبات والأصناف'), rep.items_amount + ' ' + currency()],
  ...(rep.discount_amount ? [[T('خصم على وقت الجهاز'), '− ' + rep.discount_amount + ' ' + currency()]] : []), ...(rep.service_amount ? [[T('الخدمة'), '+ ' + rep.service_amount + ' ' + currency()]] : []),
  [T('الإجمالي'), rep.total + ' ' + currency(), 'total'],
  ...(rep.deposit ? [[T('مدفوع مقدم'), '− ' + rep.deposit + ' ' + currency()], rep.remaining < 0 ? [T('مستحق للعميل (استرداد)'), Math.abs(rep.remaining) + ' ' + currency(), 'total'] : [T('الباقي المطلوب'), rep.remaining + ' ' + currency(), 'total']] : []),
] as [string, string, ('total' | 'sub')?][];

/** What the cashier sees right after "finish and collect": the bill, then the printable receipt. Owned by the rooms board so it survives the reload that closing triggers. */
export function CloseBill({ data, cfg, onDone }: { data: ClosedBill; cfg: AppConfig; onDone: () => void }) {
  const [showReceipt, setShowReceipt] = useState(false);
  if (showReceipt) return <ReceiptModal data={data.receipt} cfg={cfg} onClose={onDone} />;
  return <BillModal title={T('حساب ') + data.title} lines={billLines(data.rep)} onClose={onDone} extra={<button className="btn ghost" onClick={() => setShowReceipt(true)}>{T('اطبع الإيصال')}</button>} />;
}
