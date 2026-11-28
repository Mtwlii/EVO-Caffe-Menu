import type { BillLine } from '@/features/receipts';
import { currency } from '@/shared/lib/format';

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
    ['جلسات متقفلة', String(rep.sessions)], ['وقت البلايستيشن', rep.time_amount + ' ' + currency()], ['المشروبات والأصناف', rep.items_amount + ' ' + currency()],
    ['الخصومات', '− ' + rep.discount_amount + ' ' + currency()], ['الخدمة', '+ ' + rep.service_amount + ' ' + currency()], ['إجمالي فواتير الوردية', rep.total + ' ' + currency(), 'total'],
    ['مقدمات استلمتها الوردية', (rep.deposits_received || 0) + ' ' + currency()], ['باقي الفواتير المتقفلة', (rep.collected_at_close != null ? rep.collected_at_close : rep.total) + ' ' + currency()],
  ];
  (rep.stock_counts || []).forEach((c, i) => { if (!i) lines.push(['جرد المخزون (المتوقع / الفعلي):', '', 'sub']); lines.push([c.item, c.expected + ' / ' + c.actual + ' ' + c.unit + (Number(c.diff) ? ' · فرق ' + c.diff : ' · مظبوط')]); });
  if (rep.sales_count) lines.push(['مبيعات بدون غرف (' + rep.sales_count + ')', '+ ' + rep.sales_total + ' ' + currency()]);
  if (rep.other_income) {
    lines.push(['إيرادات تانية', '+ ' + rep.other_income + ' ' + currency()]);
    (rep.income_list || []).forEach((x, i) => { if (!i) lines.push(['تفاصيل الإيرادات التانية:', '', 'sub']); lines.push([(x.category ? '[' + x.category + '] ' : '') + x.note + ' · ' + String(x.by || '').split('@')[0], '+ ' + x.amount + ' ' + currency()]); });
  }
  if (rep.expenses != null) {
    lines.push(['مصروفات الوردية', '− ' + rep.expenses + ' ' + currency()]);
    (rep.expenses_list || []).forEach((x, i) => { if (!i) lines.push(['تفاصيل المصروفات:', '', 'sub']); lines.push([(x.category ? '[' + x.category + '] ' : '') + x.reason + ' · ' + String(x.by || '').split('@')[0], '− ' + x.amount + ' ' + currency()]); });
    lines.push(['النقدية المتوقعة في الدرج', rep.expected_cash + ' ' + currency(), 'total']);
  }
  if (rep.carried_in && rep.carried_in.count) lines.push(['جلسات جاية من وردية قبلها وخلصت هنا (' + rep.carried_in.count + ')', rep.carried_in.total + ' ' + currency() + ' (محسوبة في إجمالي الفواتير)']);
  (rep.handed_over || []).forEach((h, i) => { if (!i) lines.push(['جلسات اتنقلت للوردية الجاية (مش داخلة في الإجمالي):', '', 'sub']); lines.push([h.room + ' · ' + h.minutes + ' دقيقة · ' + tierLabel(h.controllers || 2) + (h.paused ? ' · متوقفة' : ''), 'متراكم ' + h.subtotal + ' ' + currency() + (h.deposit ? ' · مقدم ' + h.deposit : '')]); });
  return lines;
}
