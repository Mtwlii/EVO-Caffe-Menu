import { isValidTable } from '@/features/tables';
import type { PlaceType } from '../types';
/** Tables are a dynamic list (admin adds/archives); the database rejects an unknown or archived number. Rooms keep free codes (as in live). */
export function validatePlace(type: PlaceType, num: string): string | null {
  const v = num.trim();
  if (!v) return 'اكتب رقم الطاولة أو الغرفة الأول';
  if (type === 'طاولة' && !isValidTable(Number(v))) return 'رقم الطاولة مش صح';
  return null;
}
