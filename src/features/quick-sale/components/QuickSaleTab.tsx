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
import { currency } from '@/shared/lib/format';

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
  const load = useCallback(() => { loadSales().then(setSales).catch((e) => toast('تعذر تحميل المبيعات: ' + e.message, true)); }, [toast]);
  useEffect(load, [load]);
  const total = cartTotal(cart), dsum = discountOf(total, disc, parseInt(dv, 10) || 0);

  const submit = async () => {
    const err = validateSale(kind, table, cart, dt.active); if (err) return toast(err, true);
    const snap = cart, snapTotal = total, snapDisc = dsum, snapName = name.trim();
    setBusy(true);
    try {
      const res = await createSale({ kind, table, customer: name, lines: cart, disc, discVal: parseInt(dv, 10) || 0, note });
      if (isQueued(res)) toast('أوفلاين: البيع اتحفظ وهيتسجّل لما النت يرجع', true); else toast('اتسجل البيع');
      const tt: [string, string, 'total'?][] = snapDisc ? [['المجموع', snapTotal + ' ' + currency()], ['الخصم', '− ' + snapDisc + ' ' + currency()]] : [];
      tt.push(['الإجمالي', snapTotal - snapDisc + ' ' + currency(), 'total']);
      setRc({ place: kind === 'table' ? 'ترابيزة ' + table : 'تيك أواي', customerName: snapName || undefined, meta: [['الوقت', stamp()]], lines: snap.map((l) => [l.qty + ' × ' + l.name, l.qty * l.price + ' ' + currency()]), totals: tt });
      setCart([]); setName(''); setDv(''); setNote(''); setTable(null); setReset((x) => x + 1); load();
    } catch (e: any) { if (/no open shift/i.test(String(e.message))) setNoShift(true); else toast('فشل: ' + e.message, true); }
    setBusy(false);
  };
  const addCustom = () => {
    const pr = parseInt(cp, 10);
    if (!cn.trim() || !(pr >= 0) || pr > 2000) return toast('الاسم والسعر (حتى 2000)', true);
    setCart((c) => addLine(c, { key: 'c|' + cn.trim() + '|' + pr, name: cn.trim(), price: pr })); setCn(''); setCp('');
  };
  const void_ = async (s: Sale) => {
    const r = window.prompt('سبب الإلغاء؟'); if (!r || r.trim().length < 2) return;
    try { await voidSale(s.id, r.trim()); toast('اتلغى'); load(); } catch (e: any) { toast('فشل: ' + e.message, true); }
  };
  const kl = (s: Sale) => (s.kind === 'order' ? 'طلب تطبيق' : s.kind === 'table' ? 'ترابيزة ' + tableLabel({ id: Number(s.label) || 0, customerName: s.customer_name || undefined }) : 'تيك أواي');
  return (
    <div>
      <div className="ops-sec"><h3>بيع سريع (تيك أواي / ترابيزة)</h3>
        <div className="row">
          <select className="mini-s" aria-label="النوع" value={kind} onChange={(e) => setKind(e.target.value as 'takeaway' | 'table')}><option value="takeaway">تيك أواي</option><option value="table">ترابيزة</option></select>
        </div>
        {kind === 'table' && <TablePicker busy={bz.tables} tables={dt.active} table={table} name={name} onTable={setTable} onName={setName} />}
        {kind === 'takeaway' && <input className="mini-in" maxLength={40} placeholder="اسم العميل (اختياري)" value={name} onChange={(e) => setName(e.target.value)} />}
        <div className="ops-emp">
          {cart.map((l) => (
            <div className="row cart-row" key={l.key}>
              <div className="cur">{l.name + ' · ' + l.price + ' ' + currency()}</div>
              <button className="btn small ghost" onClick={() => setCart((c) => changeQty(c, l.key, -1))}>−</button><div className="name">{l.qty}</div>
              <button className="btn small ghost" onClick={() => setCart((c) => changeQty(c, l.key, 1))}>+</button><div className="name">{l.qty * l.price + ' ' + currency()}</div>
            </div>))}
          {!cart.length && <div className="muted">السلة فاضية. اختار أصناف من تحت.</div>}
        </div>
        <div className="bill-row total"><span>{'الإجمالي: ' + (total - dsum) + ' ' + currency()}</span></div>
        <div className="row">
          <select className="mini-s" aria-label="الخصم" value={disc} onChange={(e) => setDisc(e.target.value as DiscKind)}><option value="">بدون خصم</option><option value="percent">خصم %</option><option value="amount">خصم جنيه</option></select>
          <input className="price-in" inputMode="numeric" placeholder="قيمة الخصم" value={dv} onChange={(e) => setDv(e.target.value)} />
          <input className="m-in" maxLength={120} placeholder="ملاحظة" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <button className="btn" disabled={busy || !can('sale')} onClick={submit}>تأكيد البيع</button>
        {noShift && <div className="noshift" role="alert">افتح وردية الأول <button className="btn small ghost" style={{ width: 'auto' }} onClick={checkShift}>تحديث</button></div>}
        <div className="row">
          <input className="m-in" maxLength={60} placeholder="صنف خارج المنيو (الاسم)" value={cn} onChange={(e) => setCn(e.target.value)} />
          <input className="price-in" inputMode="numeric" placeholder="السعر" value={cp} onChange={(e) => setCp(e.target.value)} />
          <button className="btn small ghost" disabled={!can('add_items')} onClick={addCustom}>أضف</button>
        </div>
        <DrinkPicker resetKey={reset} onPick={(c, n) => setCart((x) => addLine(x, { key: c.name, name: c.name, price: c.price, id: c.id, size: c.size }, n))} />
      </div>
      <div className="ops-sec"><h3>مبيعات الوردية</h3>
        {(sales || []).map((s) => (
          <div className={'row' + (s.voided_at ? ' oos' : '')} key={s.id}>
            <div className="cur">{stamp(new Date(s.at)) + ' · ' + kl(s) + ' · ' + (s.sale_items || []).map((x) => x.qty + '×' + x.name).join('، ') + (s.voided_at ? ' · ملغي: ' + s.void_reason : '')}</div>
            <div className="name">{s.total + ' ' + currency()}</div>
            {!s.voided_at && can('void') && <button className="btn small ghost danger" onClick={() => void_(s)}>إلغاء</button>}
          </div>))}
        {sales && !sales.length && <div className="muted">مفيش مبيعات</div>}
      </div>
      {rc && <ReceiptModal data={rc} cfg={cfg} onClose={() => setRc(null)} />}
    </div>
  );
}
