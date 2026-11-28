'use client';
import { useMemo, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { ReceiptModal, stamp, type ReceiptData } from '@/features/receipts';
import { ShiftReportModal, type ShiftReport } from '@/features/shifts';
import { countBy, pick, saleReceipt, sessionReceipt, type HKind, type HRow } from '../lib/history';
import { loadHistory, type HistoryData } from '../services/history';
import { currency } from '@/shared/lib/format';
import { T, TV } from '@/shared/i18n';

const ymd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const ago = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0') + ':00');
const G = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 8 } as const;
type Pick = HKind | 'shift' | null;

/** Read-only receipt history as a guided choice: day, then type (table / room / takeaway / app order / shift), then the number, then the receipts to reprint (marked as a copy). Nothing here writes. */
export function HistoryTab() {
  const { cfg, toast, typeLabel, tierLabel, tierLabelV } = useAdmin();
  const [day, setDay] = useState(ago(0));
  const [h1, setH1] = useState('00:00'); const [h2, setH2] = useState('23:00');
  const [data, setData] = useState<HistoryData | null>(null); const [busy, setBusy] = useState(false);
  const [dev, setDev] = useState('');
  const [kind, setKind] = useState<Pick>(null); const [no, setNo] = useState<number | null>(null);
  const [rc, setRc] = useState<ReceiptData | null>(null); const [sh, setSh] = useState<{ title: string; rep: ShiftReport; id: number } | null>(null);
  const run = (d = day, a = h1, b = h2) => {
    if (!d) return toast(T('اختار اليوم'), true);
    setKind(null); setNo(null); setBusy(true);
    loadHistory(d, d, a, b === '23:00' ? '23:59' : b.slice(0, 3) + '59').then(setData).catch((e) => toast(T('تعذر التحميل: ') + e.message, true)).finally(() => setBusy(false));
  };
  const setD = (d: string) => { setDay(d); run(d); };
  const rows = useMemo<HRow[]>(() => {
    if (!data) return [];
    const out: HRow[] = data.sales.map((s) => {
      const k: HKind = s.kind; const n = k === 'table' ? Number(s.label) || 0 : 0;
      const title = k === 'order' ? T('طلب تطبيق') : k === 'table' ? T('ترابيزة ') + n : T('تيك أواي');
      return { kind: k, no: n, key: 's' + s.id, at: s.at, title, summary: (s.customer_name ? s.customer_name + ' · ' : '') + (s.sale_items || []).map((x) => x.qty + '×' + x.name).join(T('، ')), total: s.total, voided: !!s.voided_at, receipt: saleReceipt(s, title, stamp) };
    });
    data.sessions.forEach((s) => {
      const room = data.rooms[s.room_id] || T('غرفة ') + s.room_id;
      const segs = data.segs.filter((g) => g.session_id === s.id), items = data.items.filter((g) => g.session_id === s.id);
      out.push({ kind: 'room', no: s.room_id, key: 'r' + s.id, at: s.ended_at || s.started_at, title: room, summary: (s.cancelled ? T('اتلغت بدون دفع: ') + (s.cancel_reason || '') + ' · ' : '') + items.filter((x) => !x.voided_at).map((x) => x.qty + '×' + x.name).join(T('، ')), total: s.amount || 0, voided: !!s.cancelled, receipt: sessionReceipt(s, room, s.room_type ? typeLabel(s.room_type) : '', segs, items, tierLabelV, stamp, data.rates, (g) => (g.room_id != null ? data.rooms[g.room_id] || TV('غرفة ') + g.room_id : room) + ' (' + typeLabel(g.room_type || s.room_type || '') + ')') });
    });
    return out.sort((a, b) => (a.at < b.at ? 1 : -1));
  }, [data, typeLabel, tierLabelV]);
  // current + archived tables, plus any number that only appears on old receipts
  const tableList = useMemo(() => { const m = new Map<number, boolean>(); (data?.tables || []).forEach((t) => m.set(t.no, t.active)); rows.forEach((r) => { if (r.kind === 'table' && r.no && !m.has(r.no)) m.set(r.no, false); }); return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([no, active]) => ({ no, active })); }, [data, rows]);
  const shifts = (data?.shifts || []).filter((x) => x.report);
  const list = kind && kind !== 'shift' ? pick(rows, kind, kind === 'table' || kind === 'room' ? no : null) : [];
  const needNo = (kind === 'table' || kind === 'room') && no === null;
  const Btn = ({ on, label, n, f }: { on?: boolean; label: string; n?: number; f: () => void }) => <button style={{ width: 'auto' }} className={'btn small' + (on ? '' : ' ghost')} onClick={f}>{label + (n !== undefined ? ' (' + n + ')' : '')}</button>;
  return (
    <div className="room ops-sec"><div className="r-title">{T('سجل الإيصالات (عرض وإعادة طباعة فقط)')}</div>
      <div className="name">{T('1) اختار اليوم')}</div>
      <div className="row"><Btn on={day === ago(0)} label={T('النهارده')} f={() => setD(ago(0))} /><Btn on={day === ago(1)} label={T('أمس')} f={() => setD(ago(1))} /><Btn on={day === ago(2)} label={T('قبل أمس')} f={() => setD(ago(2))} />
        <input className="mini-in" type="date" aria-label={T('اليوم')} value={day} max={ago(0)} onChange={(e) => setD(e.target.value)} /></div>
      <div className="row"><div className="cur">{T('من الساعة')}</div>
        <select className="mini-s" aria-label={T('من الساعة')} value={h1} onChange={(e) => setH1(e.target.value)}>{HOURS.map((h) => <option key={h}>{h}</option>)}</select>
        <div className="cur">{T('إلى')}</div>
        <select className="mini-s" aria-label={T('إلى الساعة')} value={h2} onChange={(e) => setH2(e.target.value)}>{HOURS.map((h) => <option key={h}>{h}</option>)}</select>
        <button className="btn small" disabled={busy} onClick={() => run()}>{T('اعرض')}</button></div>
      {busy && <div className="muted">{T('بيحمّل...')}</div>}
      {data && !busy && (<>
        <div className="name">{T('2) اختار النوع')}</div>
        <div style={G}>
          <Btn on={kind === 'table'} label={T('ترابيزة')} n={countBy(rows, 'table')} f={() => { setKind('table'); setNo(null); }} />
          <Btn on={kind === 'room'} label={T('غرفة')} n={countBy(rows, 'room')} f={() => { setKind('room'); setNo(null); }} />
          <Btn on={kind === 'takeaway'} label={T('تيك أواي')} n={countBy(rows, 'takeaway')} f={() => { setKind('takeaway'); setNo(null); }} />
          <Btn on={kind === 'order'} label={T('طلبات التطبيق')} n={countBy(rows, 'order')} f={() => { setKind('order'); setNo(null); }} />
          <Btn on={kind === 'shift'} label={T('الورديات')} n={shifts.length} f={() => { setKind('shift'); setNo(null); }} />
        </div>
        {kind === 'table' && (<><div className="name">{T('3) اختار رقم الترابيزة')}</div>
          <div style={G}>{tableList.map((t) => <Btn key={t.no} on={no === t.no} label={t.no + (t.active ? '' : T(' (أرشيف)'))} n={countBy(rows, 'table', t.no)} f={() => setNo(t.no)} />)}</div></>)}
        {kind === 'room' && (<><div className="name">{T('3) اختار نوع الجهاز ثم الغرفة (الحالية والمؤرشفة)')}</div>
          <div className="row"><Btn on={!dev} label={T('كل الأجهزة')} f={() => { setDev(''); setNo(null); }} />{cfg.room_types.map((t) => <Btn key={t.id} on={dev === t.id} label={t.label} f={() => { setDev(t.id); setNo(null); }} />)}</div>
          <div style={G}>{data.roomList.filter((r) => !dev || (r.room_type || '') === dev).map((r) => <Btn key={r.id} on={no === r.id} label={r.name + (r.active === false ? T(' (أرشيف)') : '')} n={countBy(rows, 'room', r.id)} f={() => setNo(r.id)} />)}</div></>)}
        {kind && kind !== 'shift' && !needNo && (<>
          <div className="name">{T('الإيصالات (') + list.length + T(') · الإجمالي ') + list.filter((r) => !r.voided).reduce((a, r) => a + r.total, 0) + ' ' + currency()}</div>
          {list.map((r) => (
            <div className={'row' + (r.voided ? ' oos' : '')} key={r.key}>
              <div className="cur">{stamp(new Date(r.at)) + ' · ' + r.title + (r.summary ? ' · ' + r.summary : '') + (r.voided ? T(' · ملغي') : '')}</div>
              <div className="name">{r.total + ' ' + currency()}</div>
              <button className="btn small ghost" onClick={() => setRc(r.receipt)}>{T('إعادة طباعة (نسخة)')}</button>
            </div>))}
          {!list.length && <div className="muted">{T('مفيش إيصالات هنا في اليوم ده')}</div>}</>)}
        {kind === 'shift' && (<>
          <div className="name">{T('الورديات اللي اتقفلت في اليوم ده (مقفولة، عرض وطباعة بس)')}</div>
          {shifts.map((x) => <div className="row" key={x.id}><div className="cur">{T('وردية ') + (x.label || '#' + x.id) + T(' · اتقفلت ') + stamp(new Date(x.closed_at))}</div>
            <button className="btn small ghost" onClick={() => setSh({ title: x.label || T('وردية #') + x.id, rep: x.report as ShiftReport, id: x.id })}>{T('عرض')}</button></div>)}
          {!shifts.length && <div className="muted">{T('مفيش ورديات اتقفلت في اليوم ده')}</div>}</>)}
      </>)}
      {sh && <ShiftReportModal copy title={sh.title} rep={sh.rep} shiftId={sh.id} onClose={() => setSh(null)} />}
      {rc && <ReceiptModal data={rc} cfg={cfg} onClose={() => setRc(null)} />}
    </div>
  );
}
