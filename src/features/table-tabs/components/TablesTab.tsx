'use client';
import { useCallback, useEffect, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { DrinkPicker } from '@/features/menu';
import { ReceiptModal, stamp, type ReceiptData } from '@/features/receipts';
import { TABLE_IDS } from '@/features/tables';
import { tabDiscount, tabTotal, type DiscKind } from '../lib/tab';
import { addTabItem, closeTab, loadTables, openTab, voidTabItem } from '../services/tabs';
import type { TabItem, TableTab } from '../types';

function TableCard({ n, tab, items, reload, onBill }: { n: number; tab?: TableTab; items: TabItem[]; reload: () => void; onBill: (r: ReceiptData) => void }) {
  const { toast, can } = useAdmin();
  const [name, setName] = useState(tab?.customer_name || '');
  const [dk, setDk] = useState<DiscKind>(''); const [dv, setDv] = useState('');
  const [busy, setBusy] = useState(false);
  const [voidFor, setVoidFor] = useState<number | null>(null); const [why, setWhy] = useState('');
  const total = tabTotal(items), disc = tabDiscount(total, dk, parseInt(dv, 10) || 0);
  const run = async (f: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await f(); if (ok) toast(ok); reload(); }
    catch (e: any) { toast('فشل: ' + (e.offline ? 'محتاج نت' : e.message), true); }
    setBusy(false);
  };
  const open = () => run(() => openTab(n, name), 'اتفتحت ترابيزة ' + n + (name.trim() ? ' باسم ' + name.trim() : ''));
  const close = async () => {
    if (!tab) return;
    setBusy(true);
    try {
      const r = await closeTab(tab.id, dk || null, parseInt(dv, 10) || 0, '');
      const tt: ReceiptData['totals'] = r.discount ? [['المجموع', r.total + r.discount + ' جنيه'], ['الخصم', '− ' + r.discount + ' جنيه']] : [];
      tt.push(['الإجمالي', r.total + ' جنيه', 'total']);
      onBill({ place: 'ترابيزة ' + tab.table_no, customerName: tab.customer_name || undefined,
        meta: [['من', stamp(new Date(tab.opened_at))], ['إلى', stamp(new Date(r.at))]],
        lines: items.filter((i) => !i.voided_at).map((i) => [i.qty + ' × ' + i.name, i.qty * i.price + ' جنيه'] as [string, string]),
        totals: tt });
      toast('ترابيزة ' + tab.table_no + ' اتقفلت واتسجلت في المبيعات');
      reload();
    } catch (e: any) { toast('فشل الإنهاء: ' + (e.offline ? 'محتاج نت' : e.message), true); }
    setBusy(false);
  };
  return (
    <div className="room">
      <div className="r-top">
        <span className="r-name">{'ترابيزة ' + n + (tab?.customer_name ? ' - ' + tab.customer_name : '')}</span>
        <span className={'r-state ' + (tab ? 'busy' : 'free')}>{tab ? 'مفتوحة' : 'فاضية'}</span>
      </div>
      {!tab ? (<>
        <div className="r-add">
          <input className="mini-in wide" maxLength={40} placeholder="اسم العميل (اختياري)" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn small" disabled={busy || !can('sale')} onClick={open}>افتح ترابيزة</button>
        </div>
      </>) : (<>
        <div className="r-bill">{'الطلبات: ' + total + ' جنيه' + (disc ? ' − خصم ' + disc + ' = ' + (total - disc) : '') + ' · مفتوحة من ' + stamp(new Date(tab.opened_at))}</div>
        <div className="r-add">
          <input className="mini-in wide" maxLength={40} placeholder="اسم العميل (اختياري)" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn small ghost" disabled={busy || !can('sale')} onClick={open}>حفظ الاسم</button>
        </div>
        <div className="r-items">
          {items.map((x) => (
            <div className={'r-item' + (x.voided_at ? ' voided' : '')} key={x.id}>
              <span>{x.qty + ' × ' + x.name + ' = ' + x.qty * x.price + ' جنيه' + (x.source === 'order' ? ' (من المنيو)' : '') + (x.voided_at ? ' · ملغي: ' + (x.void_reason || '') : '')}</span>
              {!x.voided_at && voidFor !== x.id && <button className="btn small ghost danger" disabled={busy || !can('void')} onClick={() => { setVoidFor(x.id); setWhy(''); }}>إلغاء</button>}
              {voidFor === x.id && (<>
                <input className="mini-in wide" placeholder="سبب الإلغاء (مطلوب)" maxLength={120} aria-label="سبب الإلغاء" value={why} onChange={(e) => setWhy(e.target.value)} />
                <button className="btn small ghost danger" disabled={busy} onClick={() => { const r = why.trim(); if (r.length < 2) return toast('اكتب سبب الإلغاء', true); run(() => voidTabItem(x.id, r), 'اتلغى: ' + x.name).then(() => setVoidFor(null)); }}>تأكيد الإلغاء</button>
              </>)}
            </div>))}
          {!items.length && <div className="muted">مفيش أصناف على الترابيزة</div>}
        </div>
        <DrinkPicker resetKey={tab.id + ':' + items.length} disabled={busy || !can('add_items')} onPick={(c, q) => run(() => addTabItem(tab.id, c.name, c.price, q), 'اتضاف: ' + c.name)} />
        <div className="r-adj">
          <select className="mini-s" aria-label="الخصم" value={dk} onChange={(e) => setDk(e.target.value as DiscKind)}><option value="">بدون خصم</option><option value="amount">خصم جنيه</option><option value="percent">خصم %</option></select>
          <input className="mini-in" inputMode="numeric" placeholder="0" aria-label="قيمة الخصم" value={dv} onChange={(e) => setDv(e.target.value)} />
        </div>
        <button className="btn" disabled={busy || !can('sale') || !items.filter((i) => !i.voided_at).length} onClick={close}>إنهاء وتحصيل</button>
      </>)}
    </div>
  );
}

/** Tables board: 15 fixed tables, one open bill each, auto-opened by a menu order (migration 021). */
export function TablesTab() {
  const { cfg, toast } = useAdmin();
  const [tabs, setTabs] = useState<TableTab[] | null>(null);
  const [items, setItems] = useState<TabItem[]>([]);
  const [bill, setBill] = useState<ReceiptData | null>(null);
  const load = useCallback(() => {
    loadTables().then((d) => { setTabs(d.tabs); setItems(d.items); }).catch((e) => toast('تعذر تحميل الترابيزات: ' + (e.offline ? 'مفيش نت' : e.message), true));
  }, [toast]);
  useEffect(load, [load]);
  if (!tabs) return <div className="muted">جاري التحميل...</div>;
  return (
    <div>
      <p className="muted">الطلبات بتتجمّع على الترابيزة، ولما العميل يمشي اقفلها فتتسجل في المبيعات. الطلب الجاي من المنيو على ترابيزة معيّنة بيفتحها لوحده.</p>
      {TABLE_IDS.map((n) => { const t = tabs.find((x) => x.table_no === n); return <TableCard key={n + ':' + (t?.id || '')} n={n} tab={t} items={t ? items.filter((i) => i.tab_id === t.id) : []} reload={load} onBill={setBill} />; })}
      {bill && <ReceiptModal data={bill} cfg={cfg} onClose={() => setBill(null)} />}
    </div>
  );
}
