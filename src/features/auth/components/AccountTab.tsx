'use client';
import { useState } from 'react';
import { changePassword } from '../services/auth';

export function AccountTab({ toast }: { toast: (t: string, bad?: boolean) => void }) {
  const [o, setO] = useState(''); const [n, setN] = useState(''); const [n2, setN2] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const go = async () => {
    setErr(null);
    if (n.length < 8) return setErr('الباسورد الجديد 8 حروف على الأقل');
    if (n !== n2) return setErr('الباسورد الجديد مش متطابق');
    setBusy(true);
    try { await changePassword(o, n); setO(''); setN(''); setN2(''); toast('الباسورد اتغيّر'); } catch (e: any) { setErr('فشل: ' + e.message); }
    setBusy(false);
  };
  return (
    <div className="room set-form">
      <div className="r-title">تغيير الباسورد</div>
      <label>الباسورد الحالي <input type="password" autoComplete="current-password" dir="ltr" value={o} onChange={(e) => setO(e.target.value)} /></label>
      <label>الباسورد الجديد (8 حروف على الأقل) <input type="password" autoComplete="new-password" dir="ltr" value={n} onChange={(e) => setN(e.target.value)} /></label>
      <label>أكّد الباسورد الجديد <input type="password" autoComplete="new-password" dir="ltr" value={n2} onChange={(e) => setN2(e.target.value)} /></label>
      {err && <div className="err">{err}</div>}
      <button className="btn" disabled={busy} onClick={go}>غيّر الباسورد</button>
    </div>
  );
}
