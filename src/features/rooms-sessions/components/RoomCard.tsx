'use client';
import { useEffect, useMemo, useState } from 'react';
import { DrinkPicker } from '@/features/menu';
import { ReceiptModal, BillModal, stamp, itemLabel, type ReceiptData } from '@/features/receipts';
import { useAdmin } from '@/features/admin-shell/context';
import { isQueued, useQueue } from '@/features/offline-queue';
import { digits, fmtDur, needsControllerConfirm, rkey, sessionTotals, type AdjKind, type Rates, type Segment, type SessionItem } from '../lib/billing';
import { timeBreakdown, timeReceiptLines } from '../lib/receipt';
import * as svc from '../services/rooms';
import type { CloseReport, Room, RoomSession } from '../services/rooms';
import { currency, currencyV } from '@/shared/lib/format';
import { T, TV } from '@/shared/i18n';

function Adj({ label, kind, val, setKind, setVal, disabled }: { label: string; kind: AdjKind; val: string; setKind: (k: AdjKind) => void; setVal: (v: string) => void; disabled?: boolean }) {
  return (<>
    <select className="mini-s" disabled={disabled} value={kind} onChange={(e) => setKind(e.target.value as AdjKind)}><option value="">{T('بدون ') + label}</option><option value="amount">{label + ' ' + currency()}</option><option value="percent">{label + ' %'}</option></select>
    <input className="mini-in" disabled={disabled} inputMode="numeric" placeholder="0" aria-label={label} value={val} onChange={(e) => setVal(e.target.value)} />
  </>);
}

export function RoomCard({ room, ses, today = 0, freeRooms = [], names = {}, segs, items, rates, reload }: { room: Room; ses?: RoomSession; today?: number; freeRooms?: Room[]; names?: Record<number, string>; segs: Segment[]; items: SessionItem[]; rates: Rates; reload: () => void }) {
  const { role, can, typeIds, typeLabel, tierLabel, tierLabelV, toast, cfg } = useAdmin();
  const type = room.room_type || typeIds[0];
  const sSegs = useMemo(() => (ses ? segs.filter((g) => g.session_id === ses.id) : []), [segs, ses]);
  const { items: queued } = useQueue();
  // items added while offline show on the card right away (marked pending) until the queue sends them
  const sItems = useMemo(() => (ses ? [...items.filter((x) => x.session_id === ses.id), ...queued.filter((q) => q.rpc === 'add_session_item' && q.args.p_session === ses.id).map((q, i) => ({ id: -1 - i, session_id: ses.id, name: String(q.args.p_name) + T(' (مستني النت)'), price: Number(q.args.p_price), qty: Number(q.args.p_qty), source: 'manual' }) as unknown as SessionItem)] : []), [items, ses, queued]);
  const openSeg = sSegs.find((g) => !g.ended_at);
  const curSeg = sSegs.length ? sSegs[sSegs.length - 1] : null;
  const isVip = ses ? !!(curSeg && curSeg.vip) : !!room.vip;
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!ses) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [ses]);
  const [dk, setDk] = useState<AdjKind>(''); const [dv, setDv] = useState(''); const [sk, setSk] = useState<AdjKind>(''); const [sv, setSv] = useState('');
  const [chAmt, setChAmt] = useState(''); const [chWhy, setChWhy] = useState('');
  const [ctl, setCtl] = useState(2); const [dep, setDep] = useState(ses?.deposit_amount ? String(ses.deposit_amount) : '');
  const [edit, setEdit] = useState({ name: room.name, code: room.code || '', type });
  const [busy, setBusy] = useState(false);
  const [cname, setCname] = useState(ses?.client_name || '');
  const [moveTo, setMoveTo] = useState<number | null>(null); const [moving, setMoving] = useState(false);
  const [preview, setPreview] = useState<ReceiptData | null>(null);
  const [cancelWhy, setCancelWhy] = useState<string | null>(null);
  const [voidFor, setVoidFor] = useState<number | null>(null); const [why, setWhy] = useState('');
  const [bill, setBill] = useState<{ rep: CloseReport; receipt: ReceiptData } | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const run = async (f: () => Promise<unknown>, ok: string, fail: string) => { setBusy(true); try { const r = await f(); if (isQueued(r)) toast(T('أوفلاين: اتحفظ وهيتسجّل لما النت يرجع'), true); else if (ok) toast(ok); reload(); } catch (e: any) { toast(fail + ': ' + (e.offline ? T('محتاج نت') : e.message), true); } setBusy(false); };
  const gate = (p: string) => ({ disabled: busy || !can(p), title: can(p) ? undefined : T('الأدمن قفل الصلاحية دي') });

  const totals = ses ? sessionTotals(sSegs, sItems, ses.room_type || type, rates, { kind: dk, val: digits(dv)[0] || 0 }, { kind: sk, val: digits(sv)[0] || 0 }, now) : null;
  const ms = sSegs.reduce((a, g) => a + (g.ended_at ? new Date(g.ended_at).getTime() : now) - new Date(g.started_at).getTime(), 0);
  const deposit = ses?.deposit_amount || 0;

  const placeOf = (g: { room_id: number | null; room_type: string }) => (g.room_id != null ? names[g.room_id] || TV('غرفة ') + g.room_id : room.name) + ' (' + typeLabel(g.room_type || type) + ')';
  /** Running account as a receipt marked preview: nothing is saved or changed. */
  const makePreview = () => {
    if (!ses || !totals) return;
    const endAt = Date.now(); const m = Math.round(ms / 60000);
    const lines: ReceiptData['lines'] = timeReceiptLines(timeBreakdown(sSegs, ses.room_type || type, rates, endAt, Math.round(totals.timeCost), m), tierLabelV, placeOf);
    sItems.filter((x) => !x.voided_at).forEach((x) => lines.push([itemLabel(x.qty, x.name), x.qty * x.price + ' ' + currencyV()]));
    const tt: ReceiptData['totals'] = totals.discount || totals.service ? [[TV('المجموع'), Math.round(totals.timeCost) + totals.itemsCost + ' ' + currencyV()]] : [];
    if (totals.discount) tt.push([TV('خصم على وقت الجهاز'), '− ' + totals.discount + ' ' + currencyV()]);
    if (totals.service) tt.push([TV('الخدمة'), '+ ' + totals.service + ' ' + currencyV()]);
    tt.push([TV('الإجمالي حتى الآن'), totals.total + ' ' + currencyV(), 'total']);
    if (deposit) { tt.push([TV('مدفوع مقدم'), '− ' + deposit + ' ' + currencyV()]); tt.push([TV('الباقي'), totals.total - deposit + ' ' + currencyV(), 'total']); }
    setPreview({ preview: true, place: room.name + ' (' + typeLabel(type) + ')', meta: [[TV('من'), stamp(new Date(ses.started_at))], [TV('لحد دلوقتي'), stamp(new Date(endAt))], ...(ses.client_name ? [[TV('العميل'), ses.client_name] as [string, string]] : []), ...((ses.clients || 1) > 1 ? [[TV('عدد العملاء'), String(ses.clients)] as [string, string]] : [])], lines, totals: tt });
  };
  const rateNote = (toId: number) => { const to = freeRooms.find((x) => x.id === toId); if (!to || !openSeg) return ''; const tt = to.room_type || typeIds[0]; if (tt === type) return ''; const c = openSeg.controllers, v = !!openSeg.vip; return T('السعر هيتغير: ') + typeLabel(type) + ' ' + (rates[rkey(type, c, v)] || 0) + ' ← ' + typeLabel(tt) + ' ' + (rates[rkey(tt, c, v)] || 0) + ' ' + currency() + T('/ساعة. الوقت اللي فات يفضل بسعر الغرفة القديمة.'); };
  const closeNow = async () => {
    if (!ses) return;
    setBusy(true);
    const rcItems = sItems.filter((x) => !x.voided_at); const rcSegs = sSegs.slice(); const startedAt = new Date(ses.started_at);
    try {
      const res = await svc.closeSession({ p_session_id: ses.id, p_discount_kind: dk || null, p_discount_value: digits(dv)[0] || 0, p_service_kind: sk || null, p_service_value: digits(sv)[0] || 0 });
      const tt0 = totals!; const dep0 = ses.deposit_amount || 0;
      const rep: CloseReport = isQueued(res) ? { minutes: Math.round(ms / 60000), time_amount: tt0.timeCost, items_amount: tt0.itemsCost, discount_amount: tt0.discount, service_amount: tt0.service, total: tt0.total, deposit: dep0, remaining: tt0.total - dep0 } : res;
      if (isQueued(res)) toast(T('أوفلاين: الحساب اتحسب على الجهاز وهيتسجّل لما النت يرجع'), true);
      const endAt = Date.now();
      const lines: ReceiptData['lines'] = timeReceiptLines(timeBreakdown(rcSegs, ses.room_type || type, rates, endAt, rep.time_amount, rep.minutes), tierLabelV, placeOf);
      rcItems.forEach((x) => lines.push([itemLabel(x.qty, x.name), x.qty * x.price + ' ' + currencyV()]));
      const tt: ReceiptData['totals'] = rep.discount_amount || rep.service_amount ? [[TV('المجموع'), rep.time_amount + rep.items_amount + ' ' + currencyV()]] : [];
      if (rep.discount_amount) tt.push([TV('خصم على وقت الجهاز'), '− ' + rep.discount_amount + ' ' + currencyV()]);
      if (rep.service_amount) tt.push([TV('الخدمة'), '+ ' + rep.service_amount + ' ' + currencyV()]);
      tt.push([TV('الإجمالي'), rep.total + ' ' + currencyV(), 'total']);
      if (rep.deposit) { tt.push([TV('مدفوع مقدم'), '− ' + rep.deposit + ' ' + currencyV()]); tt.push(rep.remaining < 0 ? [TV('مستحق للعميل (استرداد)'), Math.abs(rep.remaining) + ' ' + currencyV(), 'total'] : [TV('الباقي'), rep.remaining + ' ' + currencyV(), 'total']); }
      setBill({ rep, receipt: { place: room.name + ' (' + typeLabel(type) + ')', meta: [[TV('من'), stamp(startedAt)], [TV('إلى'), stamp(new Date(endAt))], ...(ses.client_name ? [[TV('العميل'), ses.client_name] as [string, string]] : []), ...((ses.clients || 1) > 1 ? [[TV('عدد العملاء'), String(ses.clients)] as [string, string]] : []), ...(rcSegs.some((g) => g.vip) ? [[TV('النوع'), 'VIP'] as [string, string]] : [])], lines, totals: tt } });
      reload();
    } catch (e: any) { toast(T('فشل الإنهاء: ') + e.message, true); }
    setBusy(false);
  };

  const billLines = (rep: CloseReport) => [
    [T('الوقت (') + rep.minutes + T(' دقيقة)'), rep.time_amount + ' ' + currency()], [T('المشروبات والأصناف'), rep.items_amount + ' ' + currency()],
    ...(rep.discount_amount ? [[T('خصم على وقت الجهاز'), '− ' + rep.discount_amount + ' ' + currency()]] : []), ...(rep.service_amount ? [[T('الخدمة'), '+ ' + rep.service_amount + ' ' + currency()]] : []),
    [T('الإجمالي'), rep.total + ' ' + currency(), 'total'],
    ...(rep.deposit ? [[T('مدفوع مقدم'), '− ' + rep.deposit + ' ' + currency()], rep.remaining < 0 ? [T('مستحق للعميل (استرداد)'), Math.abs(rep.remaining) + ' ' + currency(), 'total'] : [T('الباقي المطلوب'), rep.remaining + ' ' + currency(), 'total']] : []),
  ] as [string, string, ('total' | 'sub')?][];

  return (
    <div className={'room' + (isVip ? ' is-vip' : '')}>
      <div className="r-top">
        <span className="r-name">{room.name + ' (' + typeLabel(type) + ')' + (isVip ? ' ⭐ VIP' : '')}</span>
        <span className="r-today" title={T('جلسات اتفتحت النهارده')}>{T('عداد النهارده: ') + today}</span>
        {ses && ses.carried_from_shift != null && <span className="r-carried" title={T('الجلسة بدأت في وردية قبل الحالية، وحسابها هيتحسب في الوردية اللي بتخلص فيها')}>{T('جاية من وردية سابقة')}</span>}
        <span className={'r-state ' + (ses ? (ses.paused_at ? 'paused' : 'busy') : 'free')}>{ses ? (ses.paused_at ? T('متوقفة') : T('مشغولة')) : T('فاضية')}</span>
      </div>
      <label className="chk r-vipchk" title={!can('vip') ? T('الأدمن قفل الصلاحية دي') : ses?.paused_at ? T('كمّل الجلسة الأول') : undefined}>
        <input type="checkbox" checked={isVip} disabled={busy || !can('vip') || !!ses?.paused_at} aria-label={'VIP ' + room.name}
          onChange={(e) => { const want = e.target.checked; run(() => (ses ? svc.setSessionVip(ses.id, want) : svc.setRoomVip(room.id, want)), (want ? T('VIP شغّال') : T('VIP اتقفل')) + (ses ? T(' · الإجمالي اتحدّث') : ''), T('فشل تغيير VIP')); }} />VIP
      </label>
      {(role === 'admin' || can('rooms_edit')) && <div className="r-set">
        <input className="mini-in wide" aria-label={T('اسم الغرفة')} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
        <input className="mini-in" placeholder={T('الكود')} aria-label={T('كود الغرفة اللي الزبون يكتبه')} value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value })} />
        {role === 'admin' && <select className="mini-s" value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value })}>{typeIds.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</select>}
        <button className="btn small ghost" disabled={busy} onClick={() => run(() => svc.patchRoom(room.id, { name: edit.name.trim().slice(0, 40) || room.name, code: edit.code.trim().slice(0, 10) || null, ...(role === 'admin' ? { room_type: edit.type } : {}) }), T('الغرفة اتحفظت'), T('فشل حفظ الغرفة'))}>{T('حفظ')}</button>
      </div>}
      <div className="muted small-note">{T('السعر دلوقتي') + (isVip ? ' (VIP)' : '') + ': ' + tierLabel(2) + ' ' + (rates[rkey(type, 2, isVip)] || 0) + ' / ' + tierLabel(4) + ' ' + (rates[rkey(type, 4, isVip)] || 0) + ' ' + currency() + T(' في الساعة · كود الطلب: ') + (room.code || '—')}</div>

      {ses && totals ? (<>
        {needsControllerConfirm(ses) && (
          <div className="r-pending" role="alert" style={{ background: '#fff3bf', color: '#5c4400', border: '2px solid #f0b400', borderRadius: 10, padding: 10, margin: '6px 0' }}>
            <div><b>{T('⚠ الغرفة اتفتحت من طلب عميل')}</b></div>
            <div className="small-note">{T('الكاشير يحدد: فردي ولا زوجي؟ (لحد ما تختار بيتحسب فردي)')}</div>
            <div className="row">{[2, 4].map((c) => <button key={c} className="btn small" disabled={busy || !can('tier')} onClick={() => run(() => svc.confirmControllers(ses.id, c), T('اتأكد: ') + tierLabel(c), T('فشل التأكيد'))}>{tierLabel(c)}</button>)}</div>
          </div>)}
        <div className="r-add r-clients">
          <span className="muted">{T('العملاء:')}</span>
          <button className="btn small ghost" aria-label={T('شيل عميل')} disabled={busy || !can('start') || (ses.clients || 1) <= 1} onClick={() => run(() => svc.setClients(ses.id, (ses.clients || 1) - 1, cname.trim() || null), '', T('فشل التعديل'))}>−</button>
          <b className="r-cnt">{ses.clients || 1}</b>
          <button className="btn small ghost" aria-label={T('ضيف عميل')} disabled={busy || !can('start') || (ses.clients || 1) >= 50} onClick={() => run(() => svc.setClients(ses.id, (ses.clients || 1) + 1, cname.trim() || null), '', T('فشل التعديل'))}>+</button>
          <input className="mini-in wide" maxLength={40} placeholder={T('اسم العميل (اختياري)')} aria-label={T('اسم العميل')} value={cname} onChange={(e) => setCname(e.target.value)} onBlur={() => { if ((cname.trim() || null) !== (ses.client_name || null)) run(() => svc.setClients(ses.id, ses.clients || 1, cname.trim() || null), '', T('فشل حفظ الاسم')); }} />
        </div>
        <div className="r-timer">{fmtDur(ms) + (openSeg ? ' · ' + tierLabel(openSeg.controllers) + (openSeg.vip ? ' · VIP' : '') : T(' · ⏸ متوقفة') + (isVip ? ' · VIP' : ''))}</div>
        <div className="r-paybox" aria-label={T('الحساب')}>
          <div><small>{T('حساب الجهاز')}</small><b>{Math.round(totals.timeCost)}</b></div>
          <div><small>{T('حساب الأصناف')}</small><b>{totals.itemsCost}</b></div>
          {totals.discount ? <div><small>{T('خصم')}</small><b>{'−' + totals.discount}</b></div> : null}
          {totals.service ? <div><small>{T('خدمة')}</small><b>{'+' + totals.service}</b></div> : null}
          <div className="tot"><small>{T('الإجمالي')}</small><b>{totals.total}</b></div>
        </div>
        <div className="r-bill muted">{T('الوقت: ') + Math.round(totals.timeCost) + T(' + الأصناف: ') + totals.itemsCost + (totals.discount ? T(' − خصم ') + totals.discount : '') + (totals.service ? T(' + خدمة ') + totals.service : '') + ' = ' + totals.total + ' ' + currency() + (deposit ? T(' · مدفوع مقدم ') + deposit + T(' · الباقي ') + Math.max(totals.total - deposit, 0) : '')}</div>
        <button className="btn small ghost" {...gate('tier')} disabled={busy || !can('tier') || !openSeg} onClick={() => { const to = openSeg && openSeg.controllers === 2 ? 4 : 2; run(() => svc.switchControllers(ses.id, to), T('اتحولت لـ ') + tierLabel(to), T('فشل التحويل')); }}>{T('حوّل لـ ') + tierLabel(openSeg && openSeg.controllers === 2 ? 4 : 2)}</button>
        <button className="btn small ghost" {...gate('pause')} onClick={() => run(() => svc.pauseResume(ses.id, !!ses.paused_at), ses.paused_at ? T('الجلسة كملت') : T('الجلسة متوقفة، الوقت مش بيتحسب'), T('فشل'))}>{ses.paused_at ? T('كمّل الجلسة ▶') : T('إيقاف مؤقت ⏸')}</button>
        <div className="r-add">
          <span className="muted">{T('مقدم:')}</span>
          <input className="mini-in" inputMode="numeric" placeholder={T('مقدم')} aria-label={T('الدفع المقدم')} value={dep} onChange={(e) => setDep(e.target.value)} />
          <button className="btn small ghost" {...gate('deposit')} onClick={() => { const v = digits(dep)[0] || 0; run(() => svc.setDeposit(ses.id, v), T('المقدم اتحفظ: ') + v + ' ' + currency(), T('فشل حفظ المقدم')); }}>{T('سجّل المقدم')}</button>
        </div>
        <button className="btn small ghost" disabled={busy || !can('carry_over') || !!ses.carried_over} title={can('carry_over') ? undefined : T('الأدمن قفل الصلاحية دي')} onClick={() => run(() => svc.carryOver(ses.id), T('الجلسة هتتنقل عند قفل الوردية'), T('فشل النقل'))}>{ses.carried_over ? T('هينتقل للوردية الجاية ✓') : T('نقل للوردية الجاية')}</button>

        <div className="r-items">
          {sItems.map((x) => (
            <div className={'r-item' + (x.voided_at ? ' voided' : '')} key={x.id}>
              <span>{x.qty + ' × ' + x.name + ' = ' + x.qty * x.price + ' ' + currency() + (x.source === 'order' ? T(' (من المنيو)') : '') + (x.voided_at ? T(' · ملغي: ') + (x.void_reason || '') + (x.voided_by ? T(' (بواسطة ') + String(x.voided_by).split('@')[0] + ')' : '') : '')}</span>
              {!x.voided_at && voidFor !== x.id && <button className="btn small ghost danger" {...gate('void')} onClick={() => { setVoidFor(x.id); setWhy(''); }}>{T('إلغاء')}</button>}
              {voidFor === x.id && (<>
                <input className="mini-in wide" placeholder={T('سبب الإلغاء (مطلوب)')} maxLength={120} aria-label={T('سبب الإلغاء')} value={why} onChange={(e) => setWhy(e.target.value)} />
                <button className="btn small ghost danger" disabled={busy} onClick={() => { const r = why.trim(); if (r.length < 2) return toast(T('اكتب سبب الإلغاء'), true); run(() => svc.voidItem(x.id, r), T('اتلغى: ') + x.name, T('فشل الإلغاء')).then(() => setVoidFor(null)); }}>{T('تأكيد الإلغاء')}</button>
              </>)}
            </div>))}
          {!sItems.length && <div className="muted">{T('مفيش أصناف على الجلسة لحد دلوقتي')}</div>}
        </div>
        <div className="r-add">
          <input className="mini-in" inputMode="numeric" placeholder={T('مبلغ')} aria-label={T('مبلغ إضافي')} value={chAmt} onChange={(e) => setChAmt(e.target.value)} />
          <input className="mini-in wide" maxLength={50} placeholder={T('السبب (مطلوب)')} aria-label={T('سبب المبلغ الإضافي')} value={chWhy} onChange={(e) => setChWhy(e.target.value)} />
          <button className="btn small ghost" disabled={busy || !can('charge')} onClick={() => { const a = digits(chAmt)[0] || 0, w = chWhy.trim(); if (a < 1 || a > 2000) return toast(T('المبلغ من 1 لـ 2000'), true); if (w.length < 2) return toast(T('اكتب السبب'), true); run(() => svc.addCharge(ses.id, a, w), T('اتضاف ') + a + ' ' + currency() + ': ' + w, T('فشل الإضافة')).then(() => { setChAmt(''); setChWhy(''); }); }}>{T('إضافة مبلغ')}</button>
        </div>
        <DrinkPicker resetKey={ses.id + ':' + sItems.length} disabled={busy || !can('add_items')} onPick={(c, q) => run(() => svc.addItem(ses.id, c.name, c.price, q), T('اتضاف: ') + c.name, T('فشل الإضافة'))} />

        <div className="r-adj"><Adj label={T('خصم على الوقت')} kind={dk} val={dv} setKind={setDk} setVal={setDv} disabled={!can('discount')} /><Adj label={T('خدمة')} kind={sk} val={sv} setKind={setSk} setVal={setSv} /></div>
        <button className="btn small ghost" onClick={makePreview}>{T('اطبع حساب مبدئي')}</button>
        {moveTo === null ? <button className="btn small ghost" disabled={busy || !can('move')} title={can('move') ? undefined : T('الأدمن قفل الصلاحية دي')} onClick={() => setMoveTo(0)}>{T('نقل لغرفة تانية ⇄')}</button> : (
          <div className="r-move">
            <div className="muted small-note">{T('اختار غرفة فاضية. الجلسة بتكمل بنفس الأصناف والوقت والعملاء.')}</div>
            <select className="mini-s" aria-label={T('الغرفة الجديدة')} value={moveTo} onChange={(e) => setMoveTo(Number(e.target.value))}>
              <option value={0}>{T('— اختار الغرفة —')}</option>{freeRooms.map((x) => <option key={x.id} value={x.id}>{x.name + ' (' + typeLabel(x.room_type || typeIds[0]) + ')'}</option>)}</select>
            {!freeRooms.length && <div className="muted">{T('مفيش غرفة فاضية دلوقتي')}</div>}
            {moveTo ? <div className="muted small-note">{rateNote(moveTo)}</div> : null}
            <button className="btn small" disabled={busy || moving || !moveTo} onClick={() => { setMoving(true); run(() => svc.moveSession(ses.id, moveTo!), T('الجلسة اتنقلت لـ ') + (names[moveTo!] || ''), T('فشل النقل')).finally(() => { setMoving(false); setMoveTo(null); }); }}>{T('تأكيد النقل')}</button>
            <button className="btn small ghost" onClick={() => setMoveTo(null)}>{T('رجوع')}</button>
          </div>)}
        <button className="btn" {...gate('close')} onClick={closeNow}>{T('إنهاء وتحصيل')}</button>
        {cancelWhy === null ? <button className="btn small ghost danger" disabled={busy || !can('cancel')} onClick={() => setCancelWhy('')}>{T('إلغاء الجلسة بدون دفع')}</button> : (
          <div className="r-add">
            <input className="mini-in wide" maxLength={120} placeholder={T('سبب الإلغاء (مطلوب)')} aria-label={T('سبب إلغاء الجلسة')} value={cancelWhy} onChange={(e) => setCancelWhy(e.target.value)} />
            <button className="btn small ghost danger" disabled={busy} onClick={() => { const r = cancelWhy.trim(); if (r.length < 2) return toast(T('اكتب سبب الإلغاء'), true); if (!confirm(T('إلغاء جلسة ') + room.name + T(' بدون دفع؟'))) return; run(() => svc.cancelSession(ses.id, r), T('الجلسة اتلغت بدون دفع'), T('فشل الإلغاء')).then(() => setCancelWhy(null)); }}>{T('تأكيد الإلغاء')}</button>
            <button className="btn small ghost" onClick={() => setCancelWhy(null)}>{T('رجوع')}</button>
          </div>)}
      </>) : (<>
        <div className="r-start">
          <select className="mini-s r-ctl" aria-label={T('فردي / زوجي')} value={ctl} onChange={(e) => setCtl(Number(e.target.value))}>{[2, 4].map((c) => <option key={c} value={c}>{tierLabel(c)}</option>)}</select>
          <button className="btn" {...gate('start')} onClick={() => run(() => svc.startSession(room.id, ctl), T('بدأت الجلسة: ') + room.name, T('فشل البدء'))}>{T('▶ بدء جلسة')}</button>
        </div>
        <button className="btn small ghost danger adm-only" disabled={busy} onClick={() => confirm(T('حذف ') + room.name + T('؟')) && run(() => svc.patchRoom(room.id, { active: false }), T('اتحذفت'), T('فشل الحذف'))}>{T('حذف الغرفة')}</button>
      </>)}

      {preview && <ReceiptModal data={preview} cfg={cfg} onClose={() => setPreview(null)} />}
      {bill && !receipt && <BillModal title={TV('حساب ') + room.name} lines={billLines(bill.rep)} onClose={() => setBill(null)} extra={<button className="btn ghost" onClick={() => setReceipt(bill.receipt)}>{TV('اطبع الإيصال')}</button>} />}
      {receipt && <ReceiptModal data={receipt} cfg={cfg} onClose={() => { setReceipt(null); setBill(null); }} />}
    </div>
  );
}
