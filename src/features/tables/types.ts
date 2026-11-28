/** Seed only (migration 024). The real list is dynamic: the admin adds and archives tables. */
export const DEFAULT_TABLE_COUNT = 15;
export const MAX_TABLE_NO = 999;
export type TableId = number;
export interface TableState {
  id: TableId;
  customerName?: string; // optional, shown next to the number and printed on the receipt when set
}
export const DEFAULT_TABLE_IDS: TableId[] = Array.from({ length: DEFAULT_TABLE_COUNT }, (_, i) => i + 1);
/** Shape check only; whether the table exists and is active is decided by the database. */
export const isValidTable = (n: number): n is TableId => Number.isInteger(n) && n >= 1 && n <= MAX_TABLE_NO;
export interface DiningTable { no: number; active: boolean; archived_at?: string | null }
export const tableLabel = (t: TableState) => (t.customerName?.trim() ? `${t.id} - ${t.customerName.trim()}` : String(t.id));
