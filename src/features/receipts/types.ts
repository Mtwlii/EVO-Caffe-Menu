export interface ReceiptData {
  place: string;
  /** Reprint of an old receipt: prints a clear COPY banner so it cannot pass as the original. */
  copy?: boolean;
  /** Running account printed before closing: banner says it is not final. */
  preview?: boolean;
  /** Optional customer name: printed under the place when present (user request, M3). */
  customerName?: string;
  meta?: [string, string][];
  lines: [string, string, 'sub'?][];
  totals: [string, string, 'total'?][];
}
