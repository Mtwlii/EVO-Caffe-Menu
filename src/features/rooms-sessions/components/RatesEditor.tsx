'use client';
import { useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { digits, rkey, type Rates } from '../lib/billing';
import { saveRates } from '../services/rooms';

export function RatesEditor({ rates, reload }: { rates: Rates; reload: () => void }) {
  const { typeIds, typeLabel, tierLabel, toast } = useAdmin();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const cell = (t: string, c: number, vip: boolean) => {
    const k = rkey(t, c, vip);
    return (
      <div className="rate-row" key={k}>
        <span>{typeLabel(t) + ' · ' + tierLabel(c) + (vip ? ' · VIP' : '')}</span>
        <input className="mini-in" inputMode="numeric" aria-label={'سعر ' + typeLabel(t) + ' ' + tierLabel(c) + (vip ? ' VIP' : '')} value={vals[k] ?? (rates[k] != null ? String(rates[k]) : '')} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} />
        <span className="muted">جنيه/ساعة</span>
      </div>);
  };
  const save = async () => {
    const rows = typeIds.flatMap((t) => [false, true].flatMap((vip) => [2, 4].map((c) => { const k = rkey(t, c, vip); const d = digits(vals[k] ?? String(rates[k] ?? '')); return { room_type: t, controllers: c, vip, hourly_price: d.length ? d[0] : 0 }; })));
    if (rows.some((r) => !(r.hourly_price >= 0 && r.hourly_price <= 2000))) return toast('السعر لازم يكون بين 0 و 2000', true);
    setBusy(true);
    try { await saveRates(rows); toast('الأسعار اتحفظت'); setVals({}); reload(); } catch (e: any) { toast('فشل حفظ الأسعار: ' + e.message, true); }
    setBusy(false);
  };
  return (
    <div className="room rates adm-only">
      <div className="r-title">أسعار الساعة</div>
      {typeIds.flatMap((t) => [2, 4].map((c) => cell(t, c, false)))}
      <div className="r-title r-vip-title">أسعار VIP (غرفة VIP)</div>
      {typeIds.flatMap((t) => [2, 4].map((c) => cell(t, c, true)))}
      <button className="btn small" disabled={busy} onClick={save}>حفظ الأسعار</button>
    </div>
  );
}
