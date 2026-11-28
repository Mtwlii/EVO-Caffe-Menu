'use client';
import { useCallback, useEffect, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { isQueued } from '@/features/offline-queue';
import { getSession } from '@/shared/lib/supabase';
import { downloadCsv } from '@/shared/lib/csv';
import { toAscii } from '@/features/menu-editor/lib/prices';
import { advanceBalances, codeNames, dayKey, expenseTotal, liveTotal, fmtT, hours, localInput, monthRange, summarizeAttendance, who, type Adv, type Att } from '../lib/ops';
import * as S from '../services/ops';
import { currency } from '@/shared/lib/format';

const amt = (v: string) => parseInt(toAscii(v).replace(/\D/g, ''), 10);
type Run = (p: Promise<unknown>, ok: string, then?: () => void) => Promise<void>;

function Attendance({ month, admin, me }: { month: string; admin: boolean; me: string }) {
  const { toast, can } = useAdmin();
  const [rows, setRows] = useState<Att[] | null>(null); const [names, setNames] = useState<string[]>([]);
  const [addEmail, setAddEmail] = useState(''); const [addIn, setAddIn] = useState(''); const [addOut, setAddOut] = useState('');
  const load = useCallback(() => { S.loadAttendance(admin ? monthRange(month) : null).then(setRows).catch((e) => toast('تعذر التحميل: ' + e.message, true)); }, [admin, month, toast]);
  useEffect(load, [load]);
  useEffect(() => { if (admin) S.staffNames().then((n) => { setNames(n || []); setAddEmail((n || [])[0] || ''); }).catch(() => {}); }, [admin]);
  const run: Run = async (p, ok, then) => { try { await p; toast(ok); (then || load)(); } catch (e: any) { toast('فشل: ' + e.message, true); } };
  if (!rows) return <div className="muted">بيحمّل...</div>;
  const mine = rows.find((r) => r.staff_email === me && !r.check_out);
  const sum = summarizeAttendance(rows);
  return (
    <div>
      <div className="row"><div className="cur">{mine ? 'انت حاضر من ' + fmtT(mine.check_in) : 'انت مش مسجل حضور'}</div>
        <button className="btn small" disabled={!!mine || !can('attendance')} onClick={() => run(S.checkIn(), 'اتسجل حضورك')}>تسجيل حضور</button>
        <button className="btn small warn" disabled={!mine || !can('attendance')} onClick={() => run(S.checkOut(), 'اتسجل انصرافك')}>تسجيل انصراف</button></div>
      {!admin && rows.slice(0, 10).map((r) => <div className="cur" key={r.id}>{dayKey(r.check_in) + ' · ' + fmtT(r.check_in) + ' → ' + fmtT(r.check_out)}</div>)}
      {admin && sum.map((e) => (
        <div className="ops-emp" key={e.email}><div className="name">{who(e.email) + ' · ' + e.days + ' يوم · ' + e.total.toFixed(1) + ' ساعة في الشهر'}</div>
          {e.rows.map((r) => <Rec key={r.id + (r.check_out || '')} r={r} run={run} />)}</div>))}
      {admin && !rows.length && <div className="muted">مفيش تسجيلات الشهر ده</div>}
      {admin && rows.length > 0 && <button className="btn small ghost" onClick={() => downloadCsv('attendance-' + month + '.csv', [['الموظف', 'اليوم', 'حضور', 'انصراف', 'ساعات'], ...rows.map((r) => [who(r.staff_email), dayKey(r.check_in), fmtT(r.check_in), r.check_out ? fmtT(r.check_out) : '', hours(r.check_in, r.check_out).toFixed(2)])])}>تصدير CSV</button>}
      {admin && names.length > 0 && <div className="row"><div className="cur">إضافة حضور نسيه الموظف</div>
        <select className="mini-s" value={addEmail} onChange={(e) => setAddEmail(e.target.value)}>{names.map((n) => <option key={n} value={n}>{who(n)}</option>)}</select>
        <input className="mini-in" type="datetime-local" value={addIn} onChange={(e) => setAddIn(e.target.value)} /><input className="mini-in" type="datetime-local" value={addOut} onChange={(e) => setAddOut(e.target.value)} />
        <button className="btn small" onClick={() => { if (!addIn) return toast('اكتب وقت الحضور', true); run(S.attendanceSet({ id: null, email: addEmail, in: new Date(addIn).toISOString(), out: addOut ? new Date(addOut).toISOString() : null, note: 'manual' }), 'اتضاف'); }}>إضافة</button></div>}
    </div>
  );
}
function Rec({ r, run }: { r: Att; run: Run }) {
  const [i1, setI1] = useState(localInput(r.check_in)); const [i2, setI2] = useState(localInput(r.check_out));
  return (
    <div className="row ops-rec"><div className="cur">{dayKey(r.check_in) + ' · ' + (r.check_out ? hours(r.check_in, r.check_out).toFixed(1) + ' س' : 'لسه موجود') + (r.edited_by ? ' · معدّل' : '')}</div>
      <input className="mini-in" type="datetime-local" value={i1} onChange={(e) => setI1(e.target.value)} /><input className="mini-in" type="datetime-local" value={i2} onChange={(e) => setI2(e.target.value)} />
      <button className="btn small ghost" onClick={() => run(S.attendanceSet({ id: r.id, email: null, in: new Date(i1).toISOString(), out: i2 ? new Date(i2).toISOString() : null, note: null }), 'اتعدل')}>حفظ التعديل</button></div>
  );
}

function Expenses({ admin }: { admin: boolean }) {
  const { toast, can, cfg } = useAdmin();
  const [shift, setShift] = useState<{ id: number; label?: string } | null | undefined>(undefined); const [rows, setRows] = useState<S.Expense[]>([]);
  const [am, setAm] = useState(''); const [rs, setRs] = useState(''); const [cat, setCat] = useState(''); const [codes, setCodes] = useState<S.Code[]>([]);
  useEffect(() => { S.loadCodes().then((c) => setCodes(c || [])).catch(() => {}); }, []);
  const load = useCallback(async () => { try { const sh = await S.openShift(); setShift(sh); setRows(sh ? (await S.loadExpenses(sh.id)) || [] : []); } catch (e: any) { toast('تعذر التحميل: ' + e.message, true); } }, [toast]);
  useEffect(() => { load(); }, [load]);
  if (shift === undefined) return <div className="muted">بيحمّل...</div>;
  if (!shift) return <div className="muted">مفيش وردية مفتوحة. افتح وردية من صفحة الغرف الأول.</div>;
  const add = async () => { const v = amt(am); if (!(v > 0) || rs.trim().length < 2) return toast('المبلغ والسبب مطلوبين', true); try { const res = await S.logExpense(v, rs.trim(), cat); if (isQueued(res)) toast('أوفلاين: المصروف اتحفظ وهيتسجّل لما النت يرجع', true); else toast('اتسجل المصروف'); setAm(''); setRs(''); setCat(''); load(); } catch (e: any) { toast('فشل: ' + e.message, true); } };
  const vd = async (x: S.Expense) => { const r = window.prompt('سبب إلغاء المصروف؟'); if (!r || r.trim().length < 2) return; try { await S.voidExpense(x.id, r.trim()); toast('اتلغى'); load(); } catch (e: any) { toast('فشل: ' + e.message, true); } };
  return (
    <div>
      <div className="row"><div className="cur">{'مصروف جديد في الوردية ' + (shift.label || '#' + shift.id) + (admin || !cfg.expense_cap ? '' : ' · الحد ' + cfg.expense_cap + ' ' + currency() + ' للمرة')}</div>
        <input className="price-in" inputMode="numeric" placeholder="المبلغ" value={am} onChange={(e) => setAm(e.target.value)} />
        {codeNames(codes, 'expense').length > 0 && <select className="mini-s" aria-label="تصنيف المصروف" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">بدون تصنيف</option>{codeNames(codes, 'expense').map((n) => <option key={n}>{n}</option>)}</select>}
        <input className="m-in" maxLength={120} placeholder="السبب (مثال: ثلج، منظفات)" value={rs} onChange={(e) => setRs(e.target.value)} />
        <button className="btn small" disabled={!can('expense')} onClick={add}>سجّل المصروف</button></div>
      {rows.map((x) => <div className={'row' + (x.voided_at ? ' oos' : '')} key={x.id}><div className="cur">{fmtT(x.at) + ' · ' + who(x.actor) + (x.category ? ' · [' + x.category + ']' : '') + ' · ' + x.reason + (x.voided_at ? ' · ملغي: ' + x.void_reason : '')}</div><div className="name">{x.amount + ' ' + currency()}</div>
        {admin && !x.voided_at && <button className="btn small ghost danger" onClick={() => vd(x)}>إلغاء</button>}</div>)}
      <div className="bill-row total"><span>{'إجمالي مصروفات الوردية: ' + expenseTotal(rows) + ' ' + currency() + ' (بيتخصم من النقدية المتوقعة عند قفل الوردية)'}</span></div>
    </div>
  );
}

function Income({ admin }: { admin: boolean }) {
  const { toast, can } = useAdmin();
  const [shift, setShift] = useState<{ id: number; label?: string } | null | undefined>(undefined); const [rows, setRows] = useState<S.Income[]>([]);
  const [am, setAm] = useState(''); const [nt, setNt] = useState(''); const [cat, setCat] = useState(''); const [codes, setCodes] = useState<S.Code[]>([]);
  useEffect(() => { S.loadCodes().then((c) => setCodes(c || [])).catch(() => {}); }, []);
  const load = useCallback(async () => { try { const sh = await S.openShift(); setShift(sh); setRows(sh ? (await S.loadIncome(sh.id)) || [] : []); } catch (e: any) { toast('تعذر التحميل: ' + e.message, true); } }, [toast]);
  useEffect(() => { load(); }, [load]);
  if (shift === undefined) return <div className="muted">بيحمّل...</div>;
  if (!shift) return <div className="muted">مفيش وردية مفتوحة. افتح وردية من صفحة الغرف الأول.</div>;
  const add = async () => { const v = amt(am); if (!(v > 0) || nt.trim().length < 2) return toast('المبلغ والبيان مطلوبين', true); try { const res = await S.logIncome(v, nt.trim(), cat); if (isQueued(res)) toast('أوفلاين: الإيراد اتحفظ وهيتسجّل لما النت يرجع', true); else toast('اتسجل الإيراد'); setAm(''); setNt(''); setCat(''); load(); } catch (e: any) { toast('فشل: ' + e.message, true); } };
  const vd = async (x: S.Income) => { const r = window.prompt('سبب إلغاء الإيراد؟'); if (!r || r.trim().length < 2) return; try { await S.voidIncome(x.id, r.trim()); toast('اتلغى'); load(); } catch (e: any) { toast('فشل: ' + e.message, true); } };
  return (
    <div>
      <div className="row"><div className="cur">{'إيراد تاني في الوردية ' + (shift.label || '#' + shift.id)}</div>
        <input className="price-in" inputMode="numeric" placeholder="المبلغ" value={am} onChange={(e) => setAm(e.target.value)} />
        {codeNames(codes, 'income').length > 0 && <select className="mini-s" aria-label="تصنيف الإيراد" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">بدون تصنيف</option>{codeNames(codes, 'income').map((n) => <option key={n}>{n}</option>)}</select>}
        <input className="m-in" maxLength={120} placeholder="البيان (مثال: بيع دراع، رسوم بطولة)" value={nt} onChange={(e) => setNt(e.target.value)} />
        <button className="btn small" disabled={!can('income')} onClick={add}>سجّل الإيراد</button></div>
      {rows.map((x) => <div className={'row' + (x.voided_at ? ' oos' : '')} key={x.id}><div className="cur">{fmtT(x.at) + ' · ' + who(x.actor) + (x.category ? ' · [' + x.category + ']' : '') + ' · ' + x.note + (x.voided_at ? ' · ملغي: ' + x.void_reason : '')}</div><div className="name">{x.amount + ' ' + currency()}</div>
        {admin && !x.voided_at && <button className="btn small ghost danger" onClick={() => vd(x)}>إلغاء</button>}</div>)}
      <div className="bill-row total"><span>{'إجمالي الإيرادات التانية في الوردية: ' + liveTotal(rows) + ' ' + currency() + ' (بتتضاف للنقدية المتوقعة عند قفل الوردية)'}</span></div>
    </div>
  );
}

function Codes() {
  const { toast } = useAdmin();
  const [codes, setCodes] = useState<S.Code[]>([]); const [kind, setKind] = useState<'expense' | 'income'>('expense'); const [nm, setNm] = useState('');
  const load = useCallback(() => { S.loadCodes().then((c) => setCodes(c || [])).catch((e) => toast('تعذر التحميل: ' + e.message, true)); }, [toast]);
  useEffect(load, [load]);
  const run = async (p: Promise<unknown>, ok: string) => { try { await p; toast(ok); load(); } catch (e: any) { toast('فشل: ' + e.message, true); } };
  return (
    <div>
      <div className="row"><select className="mini-s" aria-label="نوع الكود" value={kind} onChange={(e) => setKind(e.target.value as 'expense' | 'income')}><option value="expense">كود مصروف</option><option value="income">كود إيراد</option></select>
        <input className="m-in" maxLength={40} placeholder="الاسم (مثال: كهرباء، إيجار، بطولات)" value={nm} onChange={(e) => setNm(e.target.value)} />
        <button className="btn small" onClick={() => { if (!nm.trim()) return toast('اكتب الاسم', true); run(S.saveCode(null, kind, nm.trim()), 'اتضاف الكود').then(() => setNm('')); }}>إضافة كود</button></div>
      {(['expense', 'income'] as const).map((k) => <div className="ops-emp" key={k}><div className="name">{k === 'expense' ? 'أكواد المصروفات' : 'أكواد الإيرادات التانية'}</div>
        {codes.filter((c) => c.kind === k).map((c) => <div className={'row' + (c.active ? '' : ' oos')} key={c.id}><div className="cur">{c.name + (c.active ? '' : ' (موقوف)')}</div>
          <button className="btn small ghost" onClick={() => run(S.saveCode(c.id, k, c.name, !c.active), c.active ? 'اتوقف' : 'اتفعّل')}>{c.active ? 'إيقاف' : 'تفعيل'}</button></div>)}
        {!codes.some((c) => c.kind === k) && <div className="muted">مفيش أكواد. التصنيف اختياري.</div>}</div>)}
    </div>
  );
}

function Advances({ month, admin, me }: { month: string; admin: boolean; me: string }) {
  const { toast, can } = useAdmin();
  const [rows, setRows] = useState<Adv[] | null>(null); const [names, setNames] = useState<string[]>([]);
  const [who_, setWho] = useState(''); const [am, setAm] = useState(''); const [nt, setNt] = useState(''); const [kind, setKind] = useState('advance');
  const load = useCallback(() => { S.loadAdvances().then(setRows).catch((e) => toast('تعذر التحميل: ' + e.message, true)); }, [toast]);
  useEffect(load, [load]);
  useEffect(() => { if (can('advance')) S.staffNames().then((n) => { setNames(n || []); setWho((n || [])[0] || ''); }).catch(() => {}); }, [can]);
  if (!rows) return <div className="muted">بيحمّل...</div>;
  const [from, to] = monthRange(month); const { bal, month: mm } = advanceBalances(rows, from, to);
  const give = async () => { const v = amt(am); if (!(v > 0)) return toast('اكتب المبلغ', true); try { await S.giveAdvance(who_, v, nt, kind); toast('اتسجل'); setAm(''); setNt(''); load(); } catch (e: any) { toast('فشل: ' + e.message, true); } };
  const vd = async (r: Adv) => { const x = window.prompt('سبب الإلغاء؟'); if (!x || x.trim().length < 2) return; try { await S.voidAdvance(r.id, x.trim()); toast('اتلغى'); load(); } catch (e: any) { toast('فشل: ' + e.message, true); } };
  const live = rows.filter((r) => !r.voided_at);
  return (
    <div>
      {can('advance') && names.length > 0 && <div className="row"><div className="cur">تسجيل سلفة</div>
        <select className="mini-s" value={who_} onChange={(e) => setWho(e.target.value)}>{names.map((n) => <option key={n} value={n}>{who(n)}</option>)}</select>
        <input className="price-in" inputMode="numeric" placeholder="المبلغ" value={am} onChange={(e) => setAm(e.target.value)} /><input className="m-in" maxLength={100} placeholder="ملاحظة" value={nt} onChange={(e) => setNt(e.target.value)} />
        <select className="mini-s" value={kind} onChange={(e) => setKind(e.target.value)}><option value="advance">سلفة</option>{admin && <option value="repay">خصم من المرتب (سداد)</option>}</select>
        <button className="btn small" onClick={give}>سجّل</button></div>}
      {!admin && <div className="cur">{'رصيد سلفك: ' + (bal[me] || 0) + ' ' + currency()}</div>}
      {admin && <div className="ops-emp"><div className="name">أرصدة السلف (السلف − المسدد) وصافي حركة الشهر</div>
        {Object.keys(bal).sort().map((e) => <div className="cur" key={e}>{who(e) + ' · الرصيد ' + bal[e] + ' ' + currency() + ' · الشهر ' + (mm[e] || 0) + ' ' + currency()}</div>)}
        {!Object.keys(bal).length && <div className="muted">مفيش سلف مسجلة</div>}</div>}
      {admin && Object.keys(bal).length > 0 && <button className="btn small ghost" onClick={() => downloadCsv('advances-' + month + '.csv', [['الموظف', 'رصيد السلف المتبقي', 'صافي الشهر'], ...Object.keys(bal).sort().map((e) => [who(e), bal[e], mm[e] || 0])])}>تصدير CSV</button>}
      {live.slice(0, 40).map((r) => <div className="row" key={r.id}><div className="cur">{dayKey(r.at) + ' · ' + who(r.staff_email) + ' · ' + (r.kind === 'repay' ? 'سداد ' : 'سلفة ') + r.amount + ' ' + currency() + (r.note ? ' · ' + r.note : '') + ' · بواسطة ' + who(r.actor)}</div>
        {admin && <button className="btn small ghost danger" onClick={() => vd(r)}>إلغاء</button>}</div>)}
    </div>
  );
}

export function OpsTab() {
  const { role, can } = useAdmin(); const admin = role === 'admin'; const me = getSession()?.user?.email || '';
  const [month, setMonth] = useState(dayKey(new Date()).slice(0, 7));
  return (
    <div>
      {admin && <div className="row"><div className="cur">الشهر</div><input className="mini-in" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></div>}
      <div className="room ops-sec"><div className="r-title">الحضور والانصراف</div><Attendance month={month} admin={admin} me={me} /></div>
      <div className="room ops-sec"><div className="r-title">مصروفات الوردية</div><Expenses admin={admin} /></div>
      <div className="room ops-sec"><div className="r-title">إيرادات تانية</div><Income admin={admin} /></div>
      {(admin || can('codes_edit')) && <div className="room ops-sec"><div className="r-title">أكواد المصروفات والإيرادات</div><Codes /></div>}
      <div className="room ops-sec"><div className="r-title">السلف</div><Advances month={month} admin={admin} me={me} /></div>
    </div>
  );
}
