import { isValidTable } from '@/features/tables';
import type { PlaceType } from '../types';
/** Tables are fixed 1..15. Rooms keep free codes (as in live). */
export function validatePlace(type: PlaceType, num: string): string | null {
  const v = num.trim();
  if (!v) return 'اكتب رقم الطاولة أو الغرفة الأول';
  if (type === 'طاولة' && !isValidTable(Number(v))) return 'رقم الطاولة من 1 لـ 15';
  return null;
}
