'use client';
import { useEffect, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { ReceiptModal, stamp, type ReceiptData } from '@/features/receipts';
import { api } from '@/shared/lib/supabase';
import { currency, currencyV } from '@/shared/lib/format';
import { T, TV } from '@/shared/i18n';

interface OrderRow { id: string; status: string; created_at: string; summary: { type?: string; num?: string | number; who?: string; total?: number; items?: { name: string; qty: number; price: number }[] } | null }
const STATUS_AR: Record<string, string> = { new: T('جديد'), accepted: T('اتقبل'), preparing: T('بيتحضّر'), ready: T('جاهز') };

/** Recent menu orders (from the customer site / Telegram) + receipt. Status actions come in M4. */
export function OrdersTab() {
  const { cfg, toast } = useAdmin();
  const [rows, setRows] = useState<OrderRow[] | null>(null);
  const [rc, setRc] = useState<ReceiptData | null>(null);
  useEffect(() => { api<OrderRow[]>('/rest/v1/orders?select=id,status,summary,created_at&order=created_at.desc&limit=30').then(setRows).catch((e) => toast(T('فشل تحميل الطلبات: ') + e.message, true)); }, [toast]);
  const print = (o: OrderRow) => {
    const sm = o.summary || {};
    setRc({ place: (sm.type || '') + TV(' رقم ') + (sm.num || ''), customerName: sm.who, meta: [[TV('التاريخ'), stamp(new Date(o.created_at))]],
      lines: (sm.items || []).map((x) => [x.qty + ' × ' + x.name, x.qty * x.price + ' ' + currency()]), totals: [[T('الإجمالي'), (sm.total || 0) + ' ' + currency(), 'total']] });
  };
  return (
    <div>
      {rows && !rows.length && <div className="muted">{T('مفيش طلبات لسه')}</div>}
      {(rows || []).map((o) => { const sm = o.summary || {}; return (
        <div className="room" key={o.id}>
          <div className="r-top"><span className="r-name">{(sm.type || '') + ' ' + (sm.num || '') + (sm.who ? ' · ' + sm.who : '')}</span><span className="r-state busy">{STATUS_AR[o.status] || o.status}</span></div>
          <div className="muted small-note">{stamp(new Date(o.created_at)) + ' · ' + (sm.total || 0) + ' ' + currency()}</div>
          <button className="btn small ghost" onClick={() => print(o)}>{T('اطبع الإيصال')}</button>
        </div>); })}
      {rc && <ReceiptModal data={rc} cfg={cfg} onClose={() => setRc(null)} />}
    </div>
  );
}
