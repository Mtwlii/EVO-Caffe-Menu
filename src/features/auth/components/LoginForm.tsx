'use client';
import { useState } from 'react';
import { signIn } from '../services/auth';

export function LoginForm({ onDone }: { onDone: () => void }) {
  const [user, setUser] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr(null);
    try { await signIn(user, pw); onDone(); } catch (e: any) { setErr('دخول فاشل: ' + (e?.message === 'offline' ? 'مفيش اتصال' : e?.message)); }
    setBusy(false);
  };
  return (
    <section className="card">
      <h2>تسجيل الدخول</h2>
      <label>اسم المستخدم أو الإيميل <input type="text" autoComplete="username" dir="ltr" autoCapitalize="off" value={user} onChange={(e) => setUser(e.target.value)} /></label>
      <label>الباسورد <input type="password" autoComplete="current-password" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} /></label>
      {err && <div className="err">{err}</div>}
      <button className="btn" disabled={busy || !user || !pw} onClick={submit}>دخول</button>
    </section>
  );
}
