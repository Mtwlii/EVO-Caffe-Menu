export interface TableTab {
  id: string;
  table_no: number;
  customer_name: string | null;
  opened_at: string;
  opened_by?: string;
  closed_at?: string | null;
  sale_id?: number | null;
}
export interface TabItem {
  id: number; tab_id: string; name: string; price: number; qty: number;
  source: 'manual' | 'order'; created_at?: string; voided_at?: string | null; void_reason?: string | null;
}
export interface CloseTabReport { sale_id: number; table: string; total: number; discount: number; customer: string | null; at: string }
