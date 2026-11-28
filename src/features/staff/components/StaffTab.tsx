'use client';
import { useCallback, useEffect, useState } from 'react';
import { USERNAME_RE, createStaff, deleteStaff, listStaff, resetStaffPassword, setStaffActive, type StaffUser } from '../services/staff';
import { T } from '@/shared/i18n';

type Toast = (t: string, bad?: boolean) => void;
function StaffCard({ u, toast, reload }: { u: StaffUser; toast: Toast; reload: () => void }) {
  const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<unknown>, ok: string, after?: () => void) => { setBusy(true); try { await f(); toast(ok); after?.(); } catch (e: any) { toast(T('فشل: ') + e.message, true); } setBusy(false); };
  return (
    <div className={'room' + (u.active ? '' : ' off')}>
      <div className="r-top"><span className="r-name" style={{ direction: 'ltr' }}>{u.username}</span><span className={'r-state ' + (u.active ? 'free' : 'paused')}>{u.active ? T('شغّال') : T('موقوف')}</span></div>
      <div className="r-add">
        <input className="mini-in wide" type="password" placeholder={T('باسورد جديد (8+)')} autoComplete="new-password" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} />
        <button className="btn small ghost" disabled={busy} onClick={() => pw.length < 8 ? toast(T('الباسورد 8 حروف على الأقل'), true) : run(() => resetStaffPassword(u.username, pw), T('الباسورد اتغيّر وتم تسجيل خروجه'), () => setPw(''))}>{T('غيّر الباسورد')}</button>
      </div>
      <div className="r-adj">
        <button className="btn small ghost" disabled={busy} onClick={() => run(() => setStaffActive(u.username, !u.active), u.active ? T('الحساب اتوقف') : T('الحساب اشتغل'), reload)}>{u.active ? T('إيقاف الحساب') : T('تشغيل الحساب')}</button>
        <button className="btn small ghost danger" disabled={busy} onClick={() => confirm(T('حذف ') + u.username + T(' نهائيًا؟')) && run(() => deleteStaff(u.username), T('اتحذف'), reload)}>{T('حذف الحساب')}</button>
      </div>
    </div>
  );
}

export function StaffTab({ toast }: { toast: Toast }) {
  const [rows, setRows] = useState<StaffUser[] | null>(null);
  const [u, setU] = useState(''); const [p, setP] = useState(''); const [busy, setBusy] = useState(false);
  const reload = useCallback(() => { listStaff().then(setRows).catch((e) => toast(T('فشل تحميل الموظفين: ') + e.message, true)); }, [toast]);
  useEffect(reload, [reload]);
  const add = async () => {
    const name = u.trim().toLowerCase();
    if (!USERNAME_RE.test(name)) return toast(T('اسم المستخدم: 3-20 حرف إنجليزي/أرقام'), true);
    if (p.length < 8) return toast(T('الباسورد 8 حروف على الأقل'), true);
    setBusy(true);
    try { await createStaff(name, p); setU(''); setP(''); toast(T('الكاشير اتضاف')); reload(); } catch (e: any) { toast(T('فشل: ') + e.message, true); }
    setBusy(false);
  };
  return (
    <div>
      <div className="room">
        <div className="r-title">{T('ضيف كاشير جديد')}</div>
        <p className="muted small-note">{T('الكاشير بيدخل باسم مستخدم وباسورد (مش إيميل).')}</p>
        <div className="r-add">
          <input className="mini-in wide" placeholder={T('اسم المستخدم')} maxLength={20} dir="ltr" autoComplete="off" autoCapitalize="off" value={u} onChange={(e) => setU(e.target.value)} />
          <input className="mini-in wide" type="password" placeholder={T('باسورد (8+)')} dir="ltr" autoComplete="new-password" value={p} onChange={(e) => setP(e.target.value)} />
          <button className="btn small" disabled={busy} onClick={add}>{T('إضافة')}</button>
        </div>
      </div>
      {rows && !rows.length && <div className="muted">{T('مفيش موظفين لسه. ضيف أول كاشير من فوق.')}</div>}
      {(rows || []).map((r) => <StaffCard key={r.username} u={r} toast={toast} reload={reload} />)}
    </div>
  );
}
