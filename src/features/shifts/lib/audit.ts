import type { AuditRow } from '../services/shifts';
import { currency } from '@/shared/lib/format';
export const AUDIT_AR: Record<string, string> = { start: 'بدء جلسة', close: 'إنهاء وتحصيل', item_add: 'إضافة صنف', item_void: 'إلغاء صنف', deposit: 'مقدم', carry_over: 'نقل للوردية الجاية', shift_carry: 'اتنقلت عند قفل الوردية', move: 'نقل لغرفة تانية', pause: 'إيقاف مؤقت', resume: 'استئناف', controllers: 'تغيير فردي/زوجي', vip: 'تغيير VIP' };
const totalsTxt = (d: any) => (d.total_before != null ? ' · الإجمالي ' + d.total_before + ' ← ' + d.total_after + ' (' + (d.mode === 'from_now' ? 'من دلوقتي' : 'الجلسة كلها') + ')' : '');
export function auditText(a: AuditRow, tierLabel: (c: number) => string): string {
  const d = a.detail || {};
  switch (a.action) {
    case 'item_add': return d.qty + ' × ' + d.name + ' (' + (d.source === 'order' ? 'طلب' : 'يدوي') + ')';
    case 'item_void': return d.qty + ' × ' + d.name + ' · السبب: ' + (d.reason || '');
    case 'deposit': return d.amount + ' ' + currency();
    case 'close': return 'الإجمالي ' + d.total + (d.discount ? ' · خصم ' + d.discount : '') + (d.service ? ' · خدمة ' + d.service : '');
    case 'controllers': return tierLabel(d.from) + ' ← ' + tierLabel(d.to) + totalsTxt(d);
    case 'move': return 'غرفة ' + d.from_room + ' ← غرفة ' + d.to_room + totalsTxt(d);
    case 'vip': return (d.from ? 'VIP' : 'عادي') + ' ← ' + (d.to ? 'VIP' : 'عادي') + totalsTxt(d);
    case 'shift_carry': return 'من وردية ' + d.from_shift + ' · متراكم ' + d.accrued + (d.deposit ? ' · مقدم ' + d.deposit : '');
    default: return '';
  }
}
