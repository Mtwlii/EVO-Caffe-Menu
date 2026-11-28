'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/shared/lib/supabase';
import { useAdmin } from '@/features/admin-shell/context';
import { useBusy } from '@/features/busy-status';
import { DrinkPicker } from '@/features/menu';
import { isQueued } from '@/features/offline-queue';
import { ReceiptModal, stamp, type ReceiptData } from '@/features/receipts';
import { TablePicker, tableLabel, useDiningTables, type TableId } from '@/features/tables';
import { addLine, cartTotal, changeQty, discountOf, validateSale, type CartLine, type DiscKind } from '../lib/sale';
import { createSale, loadSales, voidSale, type Sale } from '../services/sales';
import { currency, currencyV } from '@/shared/lib/format';
import { T, TV } from '@/shared/i18n';

export function QuickSaleTab() {
  const { cfg, toast, can } = useAdmin();
  const dt = useDiningTables(); const { busy: bz } = useBusy();
  const [kind, setKind] = useState<'takeaway' | 'table'>('takeaway');
  const [table, setTable] = useState<TableId | null>(null);
  const [name, setName] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [disc, setDisc] = useState<DiscKind>('');
  const [dv, setDv] = useState('');
  const [note, setNote] = useState('');
  const [cn, setCn] = useState(''); const [cp, setCp] = useState('');
  const [busy, setBusy] = useState(false);
  const [rc, setRc] = useState<ReceiptData | null>(null);
  const [sales, setSales] = useState<Sale[] | null>(null);
  const [reset, setReset] = useState(0);
  const [noShift, setNoShift] = useState(false); // stays on screen until a shift is open (a toast is easy to miss)
  const checkShift = useCallback(() => { api<unknown[]>('/rest/v1/shifts?closed_at=is.null&select=id&limit=1').then((r) => setNoShift(Array.isArray(r) && r.length === 0)).catch(() => {}); }, []);
  useEffect(checkShift, [checkShift]);
  const load = useCallback(() => { loadSales().then(setSales).catch((e) => toast(T('تعذر تحميل المبيعات: ') + e.message, true)); }, [toast]);
  useEffect(load, [load]);
  const total = cartTotal(cart), dsum = discountOf(total, disc, parseInt(dv, 10) || 0);

  const submit = async () => {
    const err = validateSale(kind, table, cart, dt.active); if (err) return toast(err, true);
    const snap = cart, snapTotal = total, snapDisc = dsum, snapName = name.trim();
    setBusy(true);
    try {
      const res = await createSale({ kind, table, customer: name, lines: cart, disc, discVal: parseInt(dv, 10) || 0, note });
      if (isQueued(res)) toast(T('أوفلاين: البيع اتحفظ وهيتسجّل لما النت يرجع'), true); else toast(T('اتسجل البيع'));
      const tt: [string, string, 'total'?][] = snapDisc ? [[TV('المجموع'), snapTotal + ' ' + currencyV()], [TV('الخصم'), '− ' + snapDisc + ' ' + currencyV()]] : [];
      tt.push([TV('الإجمالي'), snapTotal - snapDisc + ' ' + currencyV(), 'total']);
      setRc({ place: kind === 'table' ? TV('ترابيزة ') + table : TV('تيك أواي'), customerName: snapName || undefined, meta: [[TV('الوقت'), stamp()]], lines: snap.map((l) => [l.qty + ' × ' + l.name, l.qty * l.price + ' ' + currencyV()]), totals: tt });
      setCart([]); setName(''); setDv(''); setNote(''); setTable(null); setReset((x) => x + 1); load();
    } catch (e: any) { if (/no open shift/i.test(String(e.message))) setNoShift(true); else toast(T('فشل: ') + e.message, true); }
    setBusy(false);
  };
  const addCustom = () => {
    const pr = parseInt(cp, 10);
    if (!cn.trim() || !(pr >= 0) || pr > 2000) return toast(T('الاسم والسعر (حتى 2000)'), true);
    setCart((c) => addLine(c, { key: 'c|' + cn.trim() + '|' + pr, name: cn.trim(), price: pr })); setCn(''); setCp('');
  };
  const void_ = async (s: Sale) => {
    const r = window.prompt(T('سبب الإلغاء؟')); if (!r || r.trim().length < 2) return;
    try { await voidSale(s.id, r.trim()); toast(T('اتلغى')); load(); } catch (e: any) { toast(T('فشل: ') + e.message, true); }
  };
  const kl = (s: Sale) => (s.kind === 'order' ? T('طلب تطبيق') : s.kind === 'table' ? T('ترابيزة ') + tableLabel({ id: Number(s.label) || 0, customerName: s.customer_name || undefined }) : T('تيك أواي'));
  return (
    <div>
      <div className="ops-sec"><h3>{T('بيع سريع (تيك أواي / ترابيزة)')}</h3>
        <div className="row">
          <select className="mini-s" aria-label={T('النوع')} value={kind} onChange={(e) => setKind(e.target.value as 'takeaway' | 'table')}><option value="takeaway">{T('تيك أواي')}</option><option value="table">{T('ترابيزة')}</option></select>
        </div>
        {kind === 'table' && <TablePicker busy={bz.tables} tables={dt.active} table={table} name={name} onTable={setTable} onName={setName} />}
        {kind === 'takeaway' && <input className="mini-in" maxLength={40} placeholder={T('اسم العميل (اختياري)')} value={name} onChange={(e) => setName(e.target.value)} />}
        <div className="ops-emp">
          {cart.map((l) => (
            <div className="row cart-row" key={l.key}>
              <div className="cur">{l.name + ' · ' + l.price + ' ' + currency()}</div>
              <button className="btn small ghost" onClick={() => setCart((c) => changeQty(c, l.key, -1))}>−</button><div className="name">{l.qty}</div>
              <button className="btn small ghost" onClick={() => setCart((c) => changeQty(c, l.key, 1))}>+</button><div className="name">{l.qty * l.price + ' ' + currency()}</div>
            </div>))}
          {!cart.length && <div className="muted">{T('السلة فاضية. اختار أصناف من تحت.')}</div>}
        </div>
        <div className="bill-row total"><span>{T('الإجمالي: ') + (total - dsum) + ' ' + currency()}</span></div>
        <div className="row">
          <select className="mini-s" aria-label={T('الخصم')} value={disc} onChange={(e) => setDisc(e.target.value as DiscKind)}><option value="">{T('بدون خصم')}</option><option value="percent">{T('خصم %')}</option><option value="amount">{T('خصم جنيه')}</option></select>
          <input className="price-in" inputMode="numeric" placeholder={T('قيمة الخصم')} value={dv} onChange={(e) => setDv(e.target.value)} />
          <input className="m-in" maxLength={120} placeholder={T('ملاحظة')} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <button className="btn" disabled={busy || !can('sale')} onClick={submit}>{T('تأكيد البيع')}</button>
        {noShift && <div className="noshift" role="alert">{T('افتح وردية الأول')} <button className="btn small ghost" style={{ width: 'auto' }} onClick={checkShift}>{T('تحديث')}</button></div>}
        <div className="row">
          <input className="m-in" maxLength={60} placeholder={T('صنف خارج المنيو (الاسم)')} value={cn} onChange={(e) => setCn(e.target.value)} />
          <input className="price-in" inputMode="numeric" placeholder={T('السعر')} value={cp} onChange={(e) => setCp(e.target.value)} />
          <button className="btn small ghost" disabled={!can('add_items')} onClick={addCustom}>{T('أضف')}</button>
        </div>
        <DrinkPicker resetKey={reset} onPick={(c, n) => setCart((x) => addLine(x, { key: c.name, name: c.name, price: c.price, id: c.id, size: c.size }, n))} />
      </div>
      <div className="ops-sec"><h3>{T('مبيعات الوردية')}</h3>
        {(sales || []).map((s) => (
          <div className={'row' + (s.voided_at ? ' oos' : '')} key={s.id}>
            <div className="cur">{stamp(new Date(s.at)) + ' · ' + kl(s) + ' · ' + (s.sale_items || []).map((x) => x.qty + '×' + x.name).join(T('، ')) + (s.voided_at ? T(' · ملغي: ') + s.void_reason : '')}</div>
            <div className="name">{s.total + ' ' + currency()}</div>
            {!s.voided_at && can('void') && <button className="btn small ghost danger" onClick={() => void_(s)}>{T('إلغاء')}</button>}
          </div>))}
        {sales && !sales.length && <div className="muted">{T('مفيش مبيعات')}</div>}
      </div>
      {rc && <ReceiptModal data={rc} cfg={cfg} onClose={() => setRc(null)} />}
    </div>
  );
}
