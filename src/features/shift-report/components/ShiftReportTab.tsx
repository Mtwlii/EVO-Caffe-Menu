'use client';
import { useEffect, useMemo, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { who } from '@/features/attendance-expenses/lib/ops';
import { buildReport, pickTime, staffIn, type Basis, type Filters, type RawData, type Scope } from '../lib/report';
import { loadRaw } from '../services/load';
import { T } from '@/shared/i18n';

const ymd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const H = Array.from({ length: 12 }, (_, i) => i + 1);
const M = Array.from({ length: 12 }, (_, i) => i * 5);
const p2 = (n: number) => String(n).padStart(2, '0');
const money = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en-US');
const clock = (s: string) => new Date(s).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: true });
const hm = (m: number) => Math.floor(m / 60) + ':' + p2(m % 60);

interface Pt { date: string; h: number; m: number; ap: 'AM' | 'PM' }
function PtPick({ v, set }: { v: Pt; set: (p: Pt) => void }) {
  return (
    <div className="rep-pt">
      <input type="date" className="mini-in" value={v.date} onChange={(e) => set({ ...v, date: e.target.value })} />
      <select className="mini-in" value={v.h} onChange={(e) => set({ ...v, h: +e.target.value })}>{H.map((x) => <option key={x} value={x}>{x}</option>)}</select>
      <select className="mini-in" value={v.m} onChange={(e) => set({ ...v, m: +e.target.value })}>{M.concat(v.m % 5 ? [v.m] : []).sort((a, b) => a - b).map((x) => <option key={x} value={x}>{p2(x)}</option>)}</select>
      <select className="mini-in" value={v.ap} onChange={(e) => set({ ...v, ap: e.target.value as 'AM' | 'PM' })}><option value="AM">AM</option><option value="PM">PM</option></select>
    </div>
  );
}
function Seg<T extends string>({ opts, v, set }: { opts: [T, string][]; v: T; set: (x: T) => void }) {
  return <div className="rep-seg">{opts.map(([id, l]) => <button key={id} className={'btn ' + (v === id ? '' : 'ghost')} onClick={() => set(id)}>{l}</button>)}</div>;
}

/** Cashier-visible, read-only shift report: pick scope, device type, open/close basis, from-to, employee and whether to include unsettled bills, then OK (prints). Nothing here writes. */
export function ShiftReportTab() {
  const { cfg, toast } = useAdmin();
  const now = new Date(); const ago = new Date(now.getTime() - 8 * 3600000);
  const pt = (d: Date): Pt => ({ date: ymd(d), h: d.getHours() % 12 || 12, m: Math.floor(d.getMinutes() / 5) * 5, ap: d.getHours() >= 12 ? 'PM' : 'AM' });
  const [from, setFrom] = useState<Pt>(() => pt(ago)); const [to, setTo] = useState<Pt>(() => pt(now));
  const [scope, setScope] = useState<Scope>('ps'); const [type, setType] = useState(''); const [basis, setBasis] = useState<Basis>('close');
  const [staff, setStaff] = useState(''); const [temp, setTemp] = useState(false);
  const [raw, setRaw] = useState<RawData | null>(null); const [f, setF] = useState<Filters | null>(null); const [busy, setBusy] = useState(false);
  const [people, setPeople] = useState<string[]>([]);
  useEffect(() => { document.body.classList.remove('print-report'); return () => document.body.classList.remove('print-report'); }, []);
  const ok = async () => {
    const a = pickTime(from.date, from.h, from.m, from.ap), b = pickTime(to.date, to.h, to.m, to.ap);
    if (!(b > a)) return toast(T('وقت النهاية لازم يبقى بعد البداية'), true);
    setBusy(true);
    try { const d = await loadRaw(a, b); setRaw(d); setPeople(staffIn(d)); setF({ scope, type: scope === 'ps' ? type : '', basis, from: a, to: b, staff, temp }); }
    catch (e: any) { toast(T('تعذر تحميل التقرير: ') + e.message, true); } finally { setBusy(false); }
  };
  const rep = useMemo(() => (raw && f ? buildReport(raw, f) : null), [raw, f]);
  const print = () => { document.body.classList.add('print-report'); const off = () => { document.body.classList.remove('print-report'); window.removeEventListener('afterprint', off); }; window.addEventListener('afterprint', off); window.print(); };
  const tl = (id: string) => cfg.room_types.find((x) => x.id === id)?.label || id || '-';
  const staffList = Array.from(new Set([...people, ...(staff ? [staff] : [])]));
  return (
    <div className="rep">
      <div className="room rep-form">
        <div className="r-title">{T('تقرير الوردية')}</div>
        <div className="rep-row"><b>{T('القسم')}</b><Seg opts={[['ps', T('كل البلايستيشن')], ['cafe', T('الكافيه فقط')]]} v={scope} set={setScope} /></div>
        {scope === 'ps' && <div className="rep-row"><b>{T('نوع الجهاز')}</b><Seg opts={[['', T('الكل')], ...cfg.room_types.map((t) => [t.id, t.label] as [string, string])]} v={type} set={setType} /></div>}
        <div className="rep-row"><b>{T('نوع التقرير')}</b><Seg opts={[['open', T('حسب وقت فتح الفاتورة')], ['close', T('حسب وقت قفل الفاتورة')]]} v={basis} set={setBasis} /></div>
        <div className="rep-row"><b>{T('من')}</b><PtPick v={from} set={setFrom} /></div>
        <div className="rep-row"><b>{T('إلى')}</b><PtPick v={to} set={setTo} /></div>
        <div className="rep-row"><b>{T('الموظف')}</b><select className="mini-in" value={staff} onChange={(e) => setStaff(e.target.value)}><option value="">{T('كل الموظفين')}</option>{staffList.map((s) => <option key={s} value={s}>{who(s)}</option>)}</select>{!raw && <small className="muted">  {T('القايمة بتتملي بعد أول تقرير')}</small>}</div>
        <div className="rep-row"><b>{T('الفواتير المؤقتة / الطوارئ')}</b><Seg opts={[['n', T('لا')], ['y', T('اعرضها')]]} v={temp ? 'y' : 'n'} set={(x) => setTemp(x === 'y')} /></div>
        <button className="btn" disabled={busy} onClick={ok}>{busy ? '...' : T('موافق')}</button>
      </div>
      {rep && f && (
        <div className="rep-print">
          <div className="rep-actions"><button className="btn" onClick={print}>{T('طباعة التقرير')}</button></div>
          <h2>{T('تقرير الوردية -')} {f.scope === 'ps' ? T('البلايستيشن') : T('الكافيه')}</h2>
          <div className="rep-meta">
            <span>{T('من:')} {clock(new Date(f.from).toISOString())}</span><span>{T('إلى:')} {clock(new Date(f.to).toISOString())}</span>
            <span>{f.basis === 'open' ? T('حسب وقت الفتح') : T('حسب وقت القفل')}</span>
            {f.scope === 'ps' && <span>{T('الجهاز:')} {f.type ? tl(f.type) : T('الكل')}</span>}
            <span>{T('الموظف:')} {f.staff ? who(f.staff) : T('الكل')}</span>
          </div>
          <div className="dash-cards">
            <div className="dash-card hi"><div className="dash-k">{T('الإجمالي')}</div><div className="dash-v">{money(f.scope === 'ps' ? rep.totals.rooms : rep.totals.sales)}</div></div>
            <div className="dash-card"><div className="dash-k">{T('عدد الفواتير')}</div><div className="dash-v">{f.scope === 'ps' ? rep.roomLines.length : rep.saleLines.length - rep.totals.voidedCount}</div></div>
            {f.scope === 'cafe' && <div className="dash-card"><div className="dash-k">{T('ملغي (')}{rep.totals.voidedCount})</div><div className="dash-v">{money(rep.totals.voidedTotal)}</div></div>}
          </div>
          {f.scope === 'ps' ? (
            <table className="rep-t"><thead><tr><th>{T('الغرفة')}</th><th>{T('النوع')}</th><th>{T('فتح')}</th><th>{T('قفل')}</th><th>{T('العملاء')}</th><th>{T('المدة')}</th><th>{T('المبلغ')}</th><th>{T('الموظف')}</th></tr></thead>
              <tbody>{rep.roomLines.map((r) => <tr key={r.id}><td>{r.name}</td><td>{tl(r.type)}</td><td>{clock(r.start)}</td><td>{r.end ? clock(r.end) : ''}</td><td>{r.clients}{r.customer ? ' · ' + r.customer : ''}</td><td>{hm(r.minutes)}</td><td>{money(r.amount)}</td><td>{who(r.staff)}</td></tr>)}
                {!rep.roomLines.length && <tr><td colSpan={8} className="muted">{T('مفيش فواتير في الفترة دي')}</td></tr>}</tbody></table>
          ) : (
            <table className="rep-t"><thead><tr><th>#</th><th>{T('المكان')}</th><th>{T('العميل')}</th><th>{T('فتح')}</th><th>{T('قفل')}</th><th>{T('المبلغ')}</th><th>{T('الموظف')}</th></tr></thead>
              <tbody>{rep.saleLines.map((s) => <tr key={s.id} className={s.voided ? 'rep-void' : ''}><td>{s.id}</td><td>{s.place}</td><td>{s.customer}</td><td>{clock(s.open)}</td><td>{clock(s.at)}</td><td>{money(s.amount)}{s.voided ? T(' (ملغي)') : ''}</td><td>{who(s.staff)}</td></tr>)}
                {!rep.saleLines.length && <tr><td colSpan={7} className="muted">{T('مفيش فواتير في الفترة دي')}</td></tr>}</tbody></table>
          )}
          {f.scope === 'ps' && rep.byType.length > 0 && <><h3>{T('حسب نوع الجهاز')}</h3><table className="rep-t"><tbody>{rep.byType.map((x) => <tr key={x.type}><td>{tl(x.type)}</td><td>{x.n}  {T('فاتورة')}</td><td>{hm(x.minutes)}</td><td>{money(x.amount)}</td></tr>)}</tbody></table></>}
          {rep.byStaff.length > 0 && <><h3>{T('حسب الموظف')}</h3><table className="rep-t"><tbody>{rep.byStaff.map((x) => <tr key={x.staff}><td>{who(x.staff) || '-'}</td><td>{x.n}  {T('فاتورة')}</td><td>{money(x.amount)}</td></tr>)}</tbody></table></>}
          {f.temp && <><h3>{T('فواتير مؤقتة / طوارئ')}</h3>
            <table className="rep-t"><thead><tr><th>{T('النوع')}</th><th>{T('المكان')}</th><th>{T('من')}</th><th>{T('الموظف')}</th><th>{T('المبلغ')}</th><th>{T('السبب')}</th></tr></thead>
              <tbody>{rep.temp.map((x, i) => <tr key={i}><td>{x.kind === 'cancelled' ? T('ملغية بدون دفع') : x.kind === 'room' ? T('جلسة مفتوحة') : T('حساب مفتوح')}</td><td>{x.place}</td><td>{clock(x.since)}</td><td>{who(x.staff)}</td><td>{x.amount == null ? '-' : money(x.amount)}</td><td>{x.reason}</td></tr>)}
                {!rep.temp.length && <tr><td colSpan={6} className="muted">{T('مفيش فواتير مؤقتة')}</td></tr>}</tbody></table>
            <small className="muted">{T('دي مش داخلة في الإجمالي.')}</small></>}
        </div>
      )}
    </div>
  );
}
