export const TABLE_COUNT = 15;
export type TableId = number; // 1..15, fixed
export interface TableState {
  id: TableId;
  customerName?: string; // optional, shown next to the number and printed on the receipt when set
}
export const TABLE_IDS: TableId[] = Array.from({ length: TABLE_COUNT }, (_, i) => i + 1);
export const isValidTable = (n: number): n is TableId => Number.isInteger(n) && n >= 1 && n <= TABLE_COUNT;
export const tableLabel = (t: TableState) => (t.customerName?.trim() ? `${t.id} - ${t.customerName.trim()}` : String(t.id));
