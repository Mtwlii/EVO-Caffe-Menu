export interface ReceiptData {
  place: string;
  /** Optional customer name: printed under the place when present (user request, M3). */
  customerName?: string;
  meta?: [string, string][];
  lines: [string, string, 'sub'?][];
  totals: [string, string, 'total'?][];
}
