'use client';
import { useEffect, useState } from 'react';
import { useBrand } from '@/features/brand';
import { rpc } from '@/shared/lib/supabase';
import { STEPS, stepIndex, validLink } from '../lib/steps';
import '../order.css';
import { T } from '@/shared/i18n';

/** Customer order tracking: /order?id=<uuid>&key=<edit key>. Polls the public RPC get_order_status every 15s (anon, no login). */
export function OrderStatus() {
  useBrand(); // public currency, locale, direction and theme
  const [status, setStatus] = useState<string | null>(null); const [bad, setBad] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search); const id = q.get('id') || '', key = q.get('key') || '';
    if (!validLink(id, key)) { setBad(true); return; }
    let stop = false, t: ReturnType<typeof setInterval>;
    const check = () => rpc<string>('get_order_status', { p_id: id, p_edit_key: key }).then((s) => { if (stop || typeof s !== 'string') return; setStatus(s); if (s === 'ready') clearInterval(t); }).catch(() => {});
    t = setInterval(check, 15000); check();
    return () => { stop = true; clearInterval(t); };
  }, []);
  const idx = status ? stepIndex(status) : -1;
  return (
    <div className="ot">
      <h1>{T('حالة طلبك')}</h1><div className="sub">{T('بنحدّث الحالة تلقائي كل شوية')}</div>
      {!bad && <div className="steps">{STEPS.map((s, i) => <div key={s[0]} className={'step' + (i <= idx ? ' on' : '')}><div className="dot">{s[2]}</div><div className="t">{s[1]}</div></div>)}</div>}
      <div className="msg">{bad ? <span className="err">{T('رابط المتابعة ده مش صالح.')}</span> : status === 'ready' ? T('بالهناء والشفاء ☕') : ''}</div>
      <a className="back" href="/">{T('رجوع للمنيو')}</a>
    </div>
  );
}
