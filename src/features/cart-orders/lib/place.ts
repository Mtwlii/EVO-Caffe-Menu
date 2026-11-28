import { isValidTable } from '@/features/tables';
import type { PlaceType } from '../types';
import { T } from '@/shared/i18n';
/** Tables are a dynamic list (admin adds/archives); the database rejects an unknown or archived number. Rooms keep free codes (as in live). */
export function validatePlace(type: PlaceType, num: string): string | null {
  const v = num.trim();
  if (!v) return T('اكتب رقم الطاولة أو الغرفة الأول');
  if (type === 'طاولة' && !isValidTable(Number(v))) return T('رقم الطاولة مش صح');
  return null;
}

/** The place word for the screen (the stored value stays 'طاولة' / 'غرفة', it is data the server and Telegram key on). */
export const placeLabel = (t: PlaceType): string => (t === 'غرفة' ? T('غرفة') : T('طاولة'));
