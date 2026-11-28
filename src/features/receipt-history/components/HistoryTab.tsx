'use client';
import { useMemo, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { ReceiptModal, stamp, type ReceiptData } from '@/features/receipts';
import { tableLabel } from '@/features/tables';
import { matches, saleReceipt, saleTitle, sessionReceipt, type HRow } from '../lib/history';
import { loadHistory, LIMIT, type HistoryData } from '../services/history';

const ymd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

/** Receipt history: any past day or range, search, and reprint. Rebuilt from stored rows, so it works for every receipt ever recorded. */
export function HistoryTab() {
  const { cfg, toast, typeLabel, tierLabel } = useAdmin();
  const [d1, setD1] = useState(ymd(new Date())); const [d2, setD2] = useState(ymd(new Date()));
  const [data, setData] = useState<HistoryData | null>(null); const [busy, setBusy] = useState(false);
  const [q, setQ] = useState(''); const [rc, setRc] = useState<ReceiptData | null>(null);
  const run = (a = d1, b = d2) => {
    if (!a || !b || b < a) return toast('التاريخ غلط', true);
    setBusy(true); loadHistory(a, b).then(setData).catch((e) => toast('تعذر التحميل: ' + e.message, true)).finally(() => setBusy(false));
  };
  const preset = (days: number) => { const e = new Date(), s = new Date(); s.setDate(s.getDate() - days); setD1(ymd(s)); setD2(ymd(e)); run(ymd(s), ymd(e)); };
  const rows = useMemo<HRow[]>(() => {
    if (!data) return [];
    const out: HRow[] = data.sales.map((s) => {
      const title = saleTitle(s, (x) => tableLabel({ id: Number(x.label) || 0, customerName: x.customer_name || undefined }));
      return { key: 's' + s.id, at: s.at, title, summary: (s.customer_name ? s.customer_name + ' · ' : '') + (s.sale_items || []).map((x) => x.qty + '×' + x.name).join('، '), total: s.total, voided: !!s.voided_at, receipt: saleReceipt(s, title, stamp) };
    });
    data.sessions.forEach((s) => {
      const room = data.rooms[s.room_id] || 'غرفة ' + s.room_id;
      const segs = data.segs.filter((g) => g.session_id === s.id), items = data.items.filter((g) => g.session_id === s.id);
      out.push({ key: 'r' + s.id, at: s.ended_at || s.started_at, title: room, summary: items.filter((x) => !x.voided_at).map((x) => x.qty + '×' + x.name).join('، '), total: s.amount || 0, voided: false, receipt: sessionReceipt(s, room, s.room_type ? typeLabel(s.room_type) : '', segs, items, tierLabel, stamp) });
    });
    return out.sort((a, b) => (a.at < b.at ? 1 : -1));
  }, [data, typeLabel, tierLabel]);
  const shown = rows.filter((r) => matches(r, q));
  const sum = shown.filter((r) => !r.voided).reduce((a, r) => a + r.total, 0);
  return (
    <div className="room ops-sec"><div className="r-title">سجل الإيصالات وإعادة الطباعة</div>
      <div className="row"><div className="cur">من</div><input className="mini-in" type="date" value={d1} onChange={(e) => setD1(e.target.value)} /><div className="cur">إلى</div><input className="mini-in" type="date" value={d2} onChange={(e) => setD2(e.target.value)} />
        <button className="btn small ghost" onClick={() => preset(0)}>النهارده</button><button className="btn small ghost" onClick={() => preset(1)}>أمس واليوم</button><button className="btn small ghost" onClick={() => preset(6)}>آخر 7 أيام</button>
        <button className="btn small" disabled={busy} onClick={() => run()}>اعرض</button></div>
      <input className="mini-in wide" placeholder="بحث: اسم عميل، صنف، غرفة، ترابيزة" value={q} onChange={(e) => setQ(e.target.value)} />
      {busy && <div className="muted">بيحمّل...</div>}
      {data && <div className="muted">{shown.length + ' إيصال · الإجمالي ' + sum + ' جنيه (من غير الملغي)'}{(data.sales.length >= LIMIT || data.sessions.length >= LIMIT) ? ' · العرض أول ' + LIMIT + ' بس، ضيّق التاريخ' : ''}</div>}
      {shown.map((r) => (
        <div className={'row' + (r.voided ? ' oos' : '')} key={r.key}>
          <div className="cur">{stamp(new Date(r.at)) + ' · ' + r.title + (r.summary ? ' · ' + r.summary : '') + (r.voided ? ' · ملغي' : '')}</div>
          <div className="name">{r.total + ' جنيه'}</div>
          <button className="btn small ghost" onClick={() => setRc(r.receipt)}>إعادة طباعة</button>
        </div>))}
      {data && !shown.length && <div className="muted">مفيش إيصالات في الفترة دي</div>}
      {rc && <ReceiptModal data={rc} cfg={cfg} onClose={() => setRc(null)} />}
    </div>
  );
}
