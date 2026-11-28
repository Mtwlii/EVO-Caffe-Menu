'use client';
import { useState } from 'react';
import { changePassword } from '../services/auth';
import { T } from '@/shared/i18n';

export function AccountTab({ toast }: { toast: (t: string, bad?: boolean) => void }) {
  const [o, setO] = useState(''); const [n, setN] = useState(''); const [n2, setN2] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const go = async () => {
    setErr(null);
    if (n.length < 8) return setErr(T('الباسورد الجديد 8 حروف على الأقل'));
    if (n !== n2) return setErr(T('الباسورد الجديد مش متطابق'));
    setBusy(true);
    try { await changePassword(o, n); setO(''); setN(''); setN2(''); toast(T('الباسورد اتغيّر')); } catch (e: any) { setErr(T('فشل: ') + e.message); }
    setBusy(false);
  };
  return (
    <div className="room set-form">
      <div className="r-title">{T('تغيير الباسورد')}</div>
      <label>{T('الباسورد الحالي')} <input type="password" autoComplete="current-password" dir="ltr" value={o} onChange={(e) => setO(e.target.value)} /></label>
      <label>{T('الباسورد الجديد (8 حروف على الأقل)')} <input type="password" autoComplete="new-password" dir="ltr" value={n} onChange={(e) => setN(e.target.value)} /></label>
      <label>{T('أكّد الباسورد الجديد')} <input type="password" autoComplete="new-password" dir="ltr" value={n2} onChange={(e) => setN2(e.target.value)} /></label>
      {err && <div className="err">{err}</div>}
      <button className="btn" disabled={busy} onClick={go}>{T('غيّر الباسورد')}</button>
    </div>
  );
}
