'use client';
import { useCallback, useEffect, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { DrinkPicker } from '@/features/menu';
import { ReceiptModal, stamp, itemLabel, type ReceiptData } from '@/features/receipts';
import { useDiningTables } from '@/features/tables';
import { tabDiscount, tabTotal, type DiscKind } from '../lib/tab';
import { addTabCharge, addTabItem, cancelTab, closeTab, loadTables, openTab, voidTabItem } from '../services/tabs';
import type { TabItem, TableTab } from '../types';
import { currency, currencyV } from '@/shared/lib/format';
import { T, TV } from '@/shared/i18n';

function TableCard({ n, tab, items, reload, onBill }: { n: number; tab?: TableTab; items: TabItem[]; reload: () => void; onBill: (r: ReceiptData) => void }) {
  const { toast, can } = useAdmin();
  const [name, setName] = useState(tab?.customer_name || '');
  const [dk, setDk] = useState<DiscKind>(''); const [dv, setDv] = useState('');
  const [busy, setBusy] = useState(false);
  const [chAmt, setChAmt] = useState(''); const [chWhy, setChWhy] = useState(''); const [cancelWhy, setCancelWhy] = useState<string | null>(null);
  const [voidFor, setVoidFor] = useState<number | null>(null); const [why, setWhy] = useState('');
  const total = tabTotal(items), disc = tabDiscount(total, dk, parseInt(dv, 10) || 0);
  const run = async (f: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await f(); if (ok) toast(ok); reload(); }
    catch (e: any) { toast(T('فشل: ') + (e.offline ? T('محتاج نت') : e.message), true); }
    setBusy(false);
  };
  const open = () => run(() => openTab(n, name), T('اتفتحت ترابيزة ') + n + (name.trim() ? T(' باسم ') + name.trim() : ''));
  const close = async () => {
    if (!tab) return;
    setBusy(true);
    try {
      const r = await closeTab(tab.id, dk || null, parseInt(dv, 10) || 0, '');
      const tt: ReceiptData['totals'] = r.discount ? [[TV('المجموع'), r.total + r.discount + ' ' + currencyV()], [TV('الخصم'), '− ' + r.discount + ' ' + currencyV()]] : [];
      tt.push([TV('الإجمالي'), r.total + ' ' + currencyV(), 'total']);
      onBill({ place: T('ترابيزة ') + tab.table_no, customerName: tab.customer_name || undefined,
        meta: [[TV('من'), stamp(new Date(tab.opened_at))], [TV('إلى'), stamp(new Date(r.at))]],
        lines: items.filter((i) => !i.voided_at).map((i) => [itemLabel(i.qty, i.name), i.qty * i.price + ' ' + currency()] as [string, string]),
        totals: tt });
      toast(T('ترابيزة ') + tab.table_no + T(' اتقفلت واتسجلت في المبيعات'));
      reload();
    } catch (e: any) { toast(T('فشل الإنهاء: ') + (e.offline ? T('محتاج نت') : e.message), true); }
    setBusy(false);
  };
  return (
    <div className="room">
      <div className="r-top">
        <span className="r-name">{T('ترابيزة ') + n + (tab?.customer_name ? ' - ' + tab.customer_name : '')}</span>
        <span className={'r-state ' + (tab ? 'busy' : 'free')}>{tab ? T('مشغولة') : T('فاضية')}</span>
      </div>
      {!tab ? (<>
        <div className="r-add">
          <input className="mini-in wide" maxLength={40} placeholder={T('اسم العميل (اختياري)')} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn small" disabled={busy || !can('sale')} onClick={open}>{T('افتح ترابيزة')}</button>
        </div>
      </>) : (<>
        <div className="r-bill">{T('الطلبات: ') + total + ' ' + currency() + (disc ? T(' − خصم ') + disc + ' = ' + (total - disc) : '') + T(' · مفتوحة من ') + stamp(new Date(tab.opened_at))}</div>
        <div className="r-add">
          <input className="mini-in wide" maxLength={40} placeholder={T('اسم العميل (اختياري)')} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn small ghost" disabled={busy || !can('sale')} onClick={open}>{T('حفظ الاسم')}</button>
        </div>
        <div className="r-items">
          {items.map((x) => (
            <div className={'r-item' + (x.voided_at ? ' voided' : '')} key={x.id}>
              <span>{x.qty + ' × ' + x.name + ' = ' + x.qty * x.price + ' ' + currency() + (x.source === 'order' ? T(' (من المنيو)') : '') + (x.voided_at ? T(' · ملغي: ') + (x.void_reason || '') : '')}</span>
              {!x.voided_at && voidFor !== x.id && <button className="btn small ghost danger" disabled={busy || !can('void')} onClick={() => { setVoidFor(x.id); setWhy(''); }}>{T('إلغاء')}</button>}
              {voidFor === x.id && (<>
                <input className="mini-in wide" placeholder={T('سبب الإلغاء (مطلوب)')} maxLength={120} aria-label={T('سبب الإلغاء')} value={why} onChange={(e) => setWhy(e.target.value)} />
                <button className="btn small ghost danger" disabled={busy} onClick={() => { const r = why.trim(); if (r.length < 2) return toast(T('اكتب سبب الإلغاء'), true); run(() => voidTabItem(x.id, r), T('اتلغى: ') + x.name).then(() => setVoidFor(null)); }}>{T('تأكيد الإلغاء')}</button>
              </>)}
            </div>))}
          {!items.length && <div className="muted">{T('مفيش أصناف على الترابيزة')}</div>}
        </div>
        <div className="r-add">
          <input className="mini-in" inputMode="numeric" placeholder={T('مبلغ')} aria-label={T('مبلغ إضافي')} value={chAmt} onChange={(e) => setChAmt(e.target.value)} />
          <input className="mini-in wide" maxLength={50} placeholder={T('السبب (مطلوب)')} aria-label={T('سبب المبلغ الإضافي')} value={chWhy} onChange={(e) => setChWhy(e.target.value)} />
          <button className="btn small ghost" disabled={busy || !can('charge')} onClick={() => { const a = parseInt(chAmt, 10) || 0, w = chWhy.trim(); if (a < 1 || a > 2000) return toast(T('المبلغ من 1 لـ 2000'), true); if (w.length < 2) return toast(T('اكتب السبب'), true); run(() => addTabCharge(tab.id, a, w), T('اتضاف ') + a + ' ' + currency() + ': ' + w).then(() => { setChAmt(''); setChWhy(''); }); }}>{T('إضافة مبلغ')}</button>
        </div>
        <DrinkPicker resetKey={tab.id + ':' + items.length} disabled={busy || !can('add_items')} onPick={(c, q) => run(() => addTabItem(tab.id, c.name, c.price, q), T('اتضاف: ') + c.name)} />
        <div className="r-adj">
          <select className="mini-s" aria-label={T('الخصم')} value={dk} onChange={(e) => setDk(e.target.value as DiscKind)}><option value="">{T('بدون خصم')}</option><option value="amount">{T('خصم جنيه')}</option><option value="percent">{T('خصم %')}</option></select>
          <input className="mini-in" inputMode="numeric" placeholder="0" aria-label={T('قيمة الخصم')} value={dv} onChange={(e) => setDv(e.target.value)} />
        </div>
        <button className="btn" disabled={busy || !can('sale') || !items.filter((i) => !i.voided_at).length} onClick={close}>{T('إنهاء وتحصيل')}</button>
        {cancelWhy === null ? <button className="btn small ghost danger" disabled={busy || !can('cancel')} onClick={() => setCancelWhy('')}>{T('إلغاء الحساب بدون دفع')}</button> : (
          <div className="r-add">
            <input className="mini-in wide" maxLength={120} placeholder={T('سبب الإلغاء بدون دفع (مطلوب)')} aria-label={T('سبب الإلغاء بدون دفع')} value={cancelWhy} onChange={(e) => setCancelWhy(e.target.value)} />
            <button className="btn small ghost danger" disabled={busy} onClick={() => { const r = cancelWhy.trim(); if (r.length < 2) return toast(T('اكتب سبب الإلغاء'), true); run(() => cancelTab(tab.id, r), T('ترابيزة ') + tab.table_no + T(' اتقفلت من غير دفع: ') + r); }}>{T('تأكيد الإلغاء')}</button>
            <button className="btn small ghost" onClick={() => setCancelWhy(null)}>{T('رجوع')}</button>
          </div>)}
      </>)}
    </div>
  );
}

/** Tables board: the active tables (admin adds/archives them, migration 024), one open bill each, auto-opened by a menu order (migration 021). */
export function TablesTab() {
  const { cfg, toast } = useAdmin();
  const dt = useDiningTables();
  const [tabs, setTabs] = useState<TableTab[] | null>(null);
  const [items, setItems] = useState<TabItem[]>([]);
  const [bill, setBill] = useState<ReceiptData | null>(null);
  const load = useCallback(() => {
    loadTables().then((d) => { setTabs(d.tabs); setItems(d.items); }).catch((e) => toast(T('تعذر تحميل الترابيزات: ') + (e.offline ? T('مفيش نت') : e.message), true));
  }, [toast]);
  useEffect(load, [load]);
  if (!tabs) return <div className="muted">{T('جاري التحميل...')}</div>;
  return (
    <div>
      <p className="muted">{T('الطلبات بتتجمّع على الترابيزة، ولما العميل يمشي اقفلها فتتسجل في المبيعات. الطلب الجاي من المنيو على ترابيزة معيّنة بيفتحها لوحده.')}</p>
      <div className="cards-grid">
      {dt.active.map((n) => { const t = tabs.find((x) => x.table_no === n); return <TableCard key={n + ':' + (t?.id || '')} n={n} tab={t} items={t ? items.filter((i) => i.tab_id === t.id) : []} reload={load} onBill={setBill} />; })}
      </div>
      {bill && <ReceiptModal data={bill} cfg={cfg} onClose={() => setBill(null)} />}
    </div>
  );
}
