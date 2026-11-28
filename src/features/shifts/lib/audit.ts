import type { AuditRow } from '../services/shifts';
import { currency } from '@/shared/lib/format';
import { T } from '@/shared/i18n';
export const AUDIT_AR: Record<string, string> = { start: T('بدء جلسة'), close: T('إنهاء وتحصيل'), item_add: T('إضافة صنف'), item_void: T('إلغاء صنف'), deposit: T('مقدم'), carry_over: T('نقل للوردية الجاية'), shift_carry: T('اتنقلت عند قفل الوردية'), move: T('نقل لغرفة تانية'), pause: T('إيقاف مؤقت'), resume: T('استئناف'), controllers: T('تغيير فردي/زوجي'), vip: T('تغيير VIP') };
const totalsTxt = (d: any) => (d.total_before != null ? T(' · الإجمالي ') + d.total_before + ' ← ' + d.total_after + ' (' + (d.mode === 'from_now' ? T('من دلوقتي') : T('الجلسة كلها')) + ')' : '');
export function auditText(a: AuditRow, tierLabel: (c: number) => string): string {
  const d = a.detail || {};
  switch (a.action) {
    case 'item_add': return d.qty + ' × ' + d.name + ' (' + (d.source === 'order' ? T('طلب') : T('يدوي')) + ')';
    case 'item_void': return d.qty + ' × ' + d.name + T(' · السبب: ') + (d.reason || '');
    case 'deposit': return d.amount + ' ' + currency();
    case 'close': return T('الإجمالي ') + d.total + (d.discount ? T(' · خصم ') + d.discount : '') + (d.service ? T(' · خدمة ') + d.service : '');
    case 'controllers': return tierLabel(d.from) + ' ← ' + tierLabel(d.to) + totalsTxt(d);
    case 'move': return T('غرفة ') + d.from_room + T(' ← غرفة ') + d.to_room + totalsTxt(d);
    case 'vip': return (d.from ? 'VIP' : T('عادي')) + ' ← ' + (d.to ? 'VIP' : T('عادي')) + totalsTxt(d);
    case 'shift_carry': return T('من وردية ') + d.from_shift + T(' · متراكم ') + d.accrued + (d.deposit ? T(' · مقدم ') + d.deposit : '');
    default: return '';
  }
}
