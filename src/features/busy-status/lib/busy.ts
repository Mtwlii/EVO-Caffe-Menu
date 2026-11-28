import { T, getLang } from '@/shared/i18n';
export interface BusyRoom { id: number; name: string; carried?: boolean }
export interface Busy { tables: number[]; rooms: BusyRoom[] }
export const EMPTY_BUSY: Busy = { tables: [], rooms: [] };

/** Total busy tables + rooms (carried-over rooms still count as busy on the board). */
export const busyCount = (b: Busy) => b.tables.length + b.rooms.length;
/** What stops a shift from closing: every open table, and every open room that is not carried over. */
export const blockers = (b: Busy): Busy => ({ tables: b.tables, rooms: b.rooms.filter((r) => !r.carried) });
export const isBlocked = (b: Busy) => { const x = blockers(b); return x.tables.length + x.rooms.length > 0; };
const AR = '٠١٢٣٤٥٦٧٨٩';
export const arNum = (n: number) => (getLang() === 'ar' ? String(n).replace(/\d/g, (d) => AR[Number(d)]) : String(n));
/** Closing can offer "carry the open rooms to the next shift" only when rooms are the ONLY blocker (open table tickets still block). */
export const canOfferCarry = (b: Busy): boolean => { const x = blockers(b); return x.tables.length === 0 && x.rooms.length > 0; };
/** Text of the carry-over confirmation. */
export const carryMessage = (b: Busy): string => T('فيه غرف لسه شغالة: ') + blockers(b).rooms.map((r) => r.name).join(T('، ')) + T('. تنقلهم للوردية الجاية وتقفل؟ الحساب هيتحسب في الوردية اللي بتخلص فيها، والمقدم يفضل في وردية استلامه.');
/** Header text, e.g. "٣ مشغول" (0 -> "كله فاضي"). */
export const busyLabel = (b: Busy) => (busyCount(b) ? arNum(busyCount(b)) + T(' مشغول') : T('كله فاضي'));
/** Arabic message that lists what is still open. Empty string when nothing blocks. */
export function blockMessage(b: Busy): string {
  const x = blockers(b); const parts: string[] = [];
  if (x.tables.length) parts.push(T('ترابيزات: ') + x.tables.join(T('، ')));
  if (x.rooms.length) parts.push(T('غرف: ') + x.rooms.map((r) => r.name).join(T('، ')));
  return parts.length ? T('مينفعش تقفل الوردية، لسه مفتوح: ') + parts.join(' · ') + T('. اقفل أو الغي (بسبب) كل حساب الأول.') : '';
}
/** Neutral standing hint shown while accounts are open (not an error): the red refusal is only for when close shift is pressed. */
export function hintMessage(b: Busy): string {
  const x = blockers(b); const parts: string[] = [];
  if (x.tables.length) parts.push(T('ترابيزات: ') + x.tables.join(T('، ')));
  if (x.rooms.length) parts.push(T('غرف: ') + x.rooms.map((r) => r.name).join(T('، ')));
  return parts.length ? T('فيه حسابات مفتوحة: ') + parts.join(' · ') + T('. لازم تتقفل أو تتلغي (بسبب) قبل قفل الوردية.') : '';
}
/** Turns the server error from close_shift into the same Arabic message. */
export function serverBlockMessage(err: string): string {
  const m = /tables \[([^\]]*)\] rooms \[([^\]]*)\]/.exec(err || '');
  if (!m) return '';
  const t = m[1] ? m[1].split(',') : [], r = m[2] ? m[2].split(',') : [];
  return blockMessage({ tables: t.map(Number), rooms: r.map((name, i) => ({ id: i, name })) });
}
