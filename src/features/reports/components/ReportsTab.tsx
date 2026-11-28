'use client';
import { useCallback, useEffect, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { who } from '@/features/attendance-expenses';
import { downloadCsv } from '@/shared/lib/csv';
import { barPct, monthStart, presetRange, totals, ymd, type Dashboard } from '../lib/dash';
import { downloadFullBackup } from '@/features/backups';
import { loadCancelledTabs, loadDashboard, type CancelledTab } from '../services/dashboard';
import { currency, locale } from '@/shared/lib/format';

const Table = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => (
  <div className="dash-t"><div className="dash-r dash-h">{head.map((h) => <span key={h}>{h}</span>)}</div>{rows.map((r, i) => <div className="dash-r" key={i}>{r.map((c, j) => <span key={j}>{String(c)}</span>)}</div>)}</div>
);

/** Admin reports: revenue, item cost, expenses, profit per day / item / hour / room / cashier. All numbers come from the `dashboard` RPC. */
export function ReportsTab() {
  const { toast, role } = useAdmin();
  const [d1, setD1] = useState(ymd(monthStart(new Date()))); const [d2, setD2] = useState(ymd(new Date()));
  const [cx, setCx] = useState<CancelledTab[]>([]);
  const [d, setD] = useState<Dashboard | null>(null); const [err, setErr] = useState('');
  const run = useCallback((a: string, b: string) => { setD(null); setErr(''); loadDashboard(a, b).then(setD).catch((e) => setErr(e.message)); loadCancelledTabs(a, b).then((x) => setCx(x || [])).catch(() => setCx([])); }, []);
  useEffect(() => { run(d1, d2); /* first load only */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const t = d ? totals(d.days || []) : null; const mx = d ? Math.max(...(d.days || []).map((x) => Number(x.revenue)), 1) : 1; const hm = d ? Math.max(...(d.hours || []).map((x) => Number(x.revenue)), 1) : 1;
  const backup = () => downloadFullBackup().then(() => toast('اتحملت النسخة')).catch((e) => toast('فشل: ' + e.message, true));
  return (
    <div className="room ops-sec"><div className="r-title">التقارير: المبيعات والأرباح</div>
      <div className="row"><div className="cur">من</div><input className="mini-in" type="date" value={d1} onChange={(e) => setD1(e.target.value)} /><div className="cur">إلى</div><input className="mini-in" type="date" value={d2} onChange={(e) => setD2(e.target.value)} />
        <button className="btn small ghost" onClick={() => { const n = ymd(new Date()); setD1(n); setD2(n); run(n, n); }}>النهارده</button>
        <button className="btn small ghost" onClick={() => { const a = ymd(monthStart(new Date())), b = ymd(new Date()); setD1(a); setD2(b); run(a, b); }}>الشهر ده</button>
        {([['آخر 7 أيام', 6], ['الشهر اللي فات', -1], ['السنة دي', -2], ['آخر 12 شهر', -3]] as [string, number][]).map(([l, k]) => <button key={l} className="btn small ghost" onClick={() => { const [a, b] = presetRange(k, new Date()); setD1(a); setD2(b); run(a, b); }}>{l}</button>)}
        <button className="btn small" onClick={() => run(d1, d2)}>اعرض</button></div>
      {err && <div className="muted">{'تعذر التحميل: ' + err}</div>}
      {!d && !err && <div className="muted">بيحمّل...</div>}
      {d && t && <div>
        <div className="dash-cards">{([['الإيراد', t.revenue], ['تكلفة الأصناف', t.cost], ['المصروفات', t.expenses], ['إيرادات تانية', t.income], ['صافي الربح', t.profit], ['هامش الربح', t.margin === null ? '—' : t.margin + '%']] as [string, number | string][]).map((c, i) => (
          <div className={'dash-card' + (c[0] === 'صافي الربح' ? ' hi' : '')} key={c[0]}><div className="dash-k">{c[0]}</div><div className="dash-v">{typeof c[1] === 'number' ? Math.round(c[1]) + ' ' + currency() : c[1]}</div></div>))}</div>
        <div className="muted">{'اليوم التجاري بتوقيت ' + d.tz + ' ويبدأ الساعة ' + d.day_start_hour + ':00. التكلفة بتتحسب من الوصفات أو تكلفة الصنف، والأصناف بدون تكلفة بتتحسب صفر.'}</div>
        <div className="name">يوم بيوم</div>
        <div className="dash-t"><div className="dash-r dash-h">{['اليوم', 'غرف', 'مبيعات', 'مصروفات', 'إيرادات تانية', 'تكلفة', 'ربح'].map((h) => <span key={h}>{h}</span>)}</div>
          {(d.days || []).map((x) => <div className="dash-r" key={x.day}>{[x.day, x.rooms, x.sales, x.expenses, x.income || 0, Math.round(x.cost), Math.round(x.profit)].map((v, i) => <span key={i}>{String(v)}</span>)}<i className="dash-bar" style={{ width: barPct(x.revenue, mx) + '%' }} /></div>)}</div>
        <div className="name">المصروفات حسب التصنيف</div>
        {(d.expense_cats || []).length ? <Table head={['التصنيف', 'عدد', 'المبلغ']} rows={(d.expense_cats || []).map((x) => [x.cat, x.n, x.amount])} /> : <div className="muted">مفيش مصروفات في الفترة دي</div>}
        <div className="name">الإيرادات التانية حسب التصنيف</div>
        {(d.income_cats || []).length ? <Table head={['التصنيف', 'عدد', 'المبلغ']} rows={(d.income_cats || []).map((x) => [x.cat, x.n, x.amount])} /> : <div className="muted">مفيش إيرادات تانية في الفترة دي</div>}
        <div className="name">أعلى الأصناف مبيعاً</div>
        <Table head={['الصنف', 'العدد', 'الإيراد', 'التكلفة']} rows={(d.top_items || []).map((x) => [x.name, x.qty, x.revenue, Math.round(x.cost)])} />
        <div className="name">أوقات الذروة (الإيراد حسب الساعة)</div>
        <div className="dash-t">{(d.hours || []).map((x) => <div className="dash-r" key={x.hr}><span>{String(x.hr).padStart(2, '0') + ':00'}</span><span>{x.n + ' عملية'}</span><span>{x.revenue + ' ' + currency()}</span><i className="dash-bar" style={{ width: barPct(x.revenue, hm) + '%' }} /></div>)}</div>
        <div className="name">حسب الغرفة</div>
        <Table head={['الغرفة', 'جلسات', 'دقائق', 'الإيراد']} rows={(d.rooms || []).map((x) => [x.name, x.sessions, x.minutes, x.amount])} />
        <div className="name">{'ترابيزات اتقفلت من غير دفع (' + cx.length + ')'}</div>
        {cx.length ? <Table head={['الترابيزة', 'الوقت', 'اتقفلت بواسطة', 'السبب', 'المبلغ']} rows={cx.map((x) => [x.table_no + (x.customer ? ' - ' + x.customer : ''), new Date(x.closed_at).toLocaleString(locale()), who(x.closed_by || ''), x.reason, x.unpaid_total + ' ' + currency()])} /> : <div className="muted">مفيش</div>}
        <div className="name">حسب الكاشير</div>
        <Table head={['الكاشير', 'عمليات', 'الإيراد']} rows={(d.cashiers || []).map((x) => [who(x.who), x.n, x.amount])} />
        <button className="btn small ghost" onClick={() => downloadCsv('report-' + d1 + '_' + d2 + '.csv', [['اليوم', 'غرف', 'مبيعات', 'إيراد', 'مصروفات', 'إيرادات تانية', 'تكلفة', 'ربح'], ...(d.days || []).map((x) => [x.day, x.rooms, x.sales, x.revenue, x.expenses, x.income || 0, x.cost, x.profit])])}>تصدير CSV</button>
        {role === 'admin' && <button className="btn small ghost" onClick={backup}>نسخة احتياطية كاملة (JSON)</button>}
      </div>}
    </div>
  );
}
