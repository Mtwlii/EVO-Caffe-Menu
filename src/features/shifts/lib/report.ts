import type { BillLine } from '@/features/receipts';
import { currencyV } from '@/shared/lib/format';
import { TV } from '@/shared/i18n';

export interface ShiftReport {
  sessions: number; time_amount: number; items_amount: number; discount_amount: number; service_amount: number; total: number;
  deposits_received?: number; collected_at_close?: number; sales_count?: number; sales_total?: number; expenses?: number; other_income?: number; expected_cash?: number;
  expenses_list?: { reason: string; category?: string | null; by?: string; amount: number }[]; income_list?: { note: string; category?: string | null; by?: string; amount: number }[]; stock_counts?: { item: string; expected: number; actual: number; unit: string; diff: number }[];
  handed_over?: { room: string; minutes: number; controllers?: number; subtotal: number; deposit?: number; paused?: boolean }[];
  carried_in?: { count: number; total: number };
}
/** Lines of the shift closing report, same content/order as live showShiftReport. */
export function shiftReportLines(rep: ShiftReport, tierLabel: (c: number) => string): BillLine[] {
  const lines: BillLine[] = [
    [TV('جلسات متقفلة'), String(rep.sessions)], [TV('وقت البلايستيشن'), rep.time_amount + ' ' + currencyV()], [TV('المشروبات والأصناف'), rep.items_amount + ' ' + currencyV()],
    [TV('الخصومات'), '− ' + rep.discount_amount + ' ' + currencyV()], [TV('الخدمة'), '+ ' + rep.service_amount + ' ' + currencyV()], [TV('إجمالي فواتير الوردية'), rep.total + ' ' + currencyV(), 'total'],
    [TV('مقدمات استلمتها الوردية'), (rep.deposits_received || 0) + ' ' + currencyV()], [TV('باقي الفواتير المتقفلة'), (rep.collected_at_close != null ? rep.collected_at_close : rep.total) + ' ' + currencyV()],
  ];
  (rep.stock_counts || []).forEach((c, i) => { if (!i) lines.push([TV('جرد المخزون (المتوقع / الفعلي):'), '', 'sub']); lines.push([c.item, c.expected + ' / ' + c.actual + ' ' + c.unit + (Number(c.diff) ? TV(' · فرق ') + c.diff : TV(' · مظبوط'))]); });
  if (rep.sales_count) lines.push([TV('مبيعات بدون غرف (') + rep.sales_count + ')', '+ ' + rep.sales_total + ' ' + currencyV()]);
  if (rep.other_income) {
    lines.push([TV('إيرادات تانية'), '+ ' + rep.other_income + ' ' + currencyV()]);
    (rep.income_list || []).forEach((x, i) => { if (!i) lines.push([TV('تفاصيل الإيرادات التانية:'), '', 'sub']); lines.push([(x.category ? '[' + x.category + '] ' : '') + x.note + ' · ' + String(x.by || '').split('@')[0], '+ ' + x.amount + ' ' + currencyV()]); });
  }
  if (rep.expenses != null) {
    lines.push([TV('مصروفات الوردية'), '− ' + rep.expenses + ' ' + currencyV()]);
    (rep.expenses_list || []).forEach((x, i) => { if (!i) lines.push([TV('تفاصيل المصروفات:'), '', 'sub']); lines.push([(x.category ? '[' + x.category + '] ' : '') + x.reason + ' · ' + String(x.by || '').split('@')[0], '− ' + x.amount + ' ' + currencyV()]); });
    lines.push([TV('النقدية المتوقعة في الدرج'), rep.expected_cash + ' ' + currencyV(), 'total']);
  }
  if (rep.carried_in && rep.carried_in.count) lines.push([TV('جلسات جاية من وردية قبلها وخلصت هنا (') + rep.carried_in.count + ')', rep.carried_in.total + ' ' + currencyV() + TV(' (محسوبة في إجمالي الفواتير)')]);
  (rep.handed_over || []).forEach((h, i) => { if (!i) lines.push([TV('جلسات اتنقلت للوردية الجاية (مش داخلة في الإجمالي):'), '', 'sub']); lines.push([h.room + ' · ' + h.minutes + TV(' دقيقة · ') + tierLabel(h.controllers || 2) + (h.paused ? TV(' · متوقفة') : ''), TV('متراكم ') + h.subtotal + ' ' + currencyV() + (h.deposit ? TV(' · مقدم ') + h.deposit : '')]); });
  return lines;
}
