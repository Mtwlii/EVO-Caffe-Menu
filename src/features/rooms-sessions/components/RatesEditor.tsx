'use client';
import { useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { digits, rkey, type Rates } from '../lib/billing';
import { saveRates } from '../services/rooms';
import { currency } from '@/shared/lib/format';
import { T } from '@/shared/i18n';

/** Live seed prices: 40 for 2 controllers, 60 for 4. Shown (and saved) when the rate row is missing,
 *  so the inputs are never blank while the room card bills with a number. */
const DEFAULT_RATE: Record<number, number> = { 2: 40, 4: 60 };

export function RatesEditor({ rates, reload }: { rates: Rates; reload: () => void }) {
  const { typeIds, typeLabel, tierLabel, toast, can } = useAdmin();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const cur = (t: string, c: number, vip: boolean) => vals[rkey(t, c, vip)] ?? String(rates[rkey(t, c, vip)] ?? DEFAULT_RATE[c]);
  const cell = (t: string, c: number, vip: boolean) => {
    const k = rkey(t, c, vip);
    return (
      <div className="rate-row" key={k}>
        <span>{typeLabel(t) + ' · ' + tierLabel(c) + (vip ? ' · VIP' : '')}</span>
        <input className="mini-in" inputMode="numeric" aria-label={T('سعر ') + typeLabel(t) + ' ' + tierLabel(c) + (vip ? ' VIP' : '')} value={cur(t, c, vip)} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} />
        <span className="muted">{T('جنيه/ساعة')}</span>
      </div>);
  };
  const save = async () => {
    const rows = typeIds.flatMap((t) => [false, true].flatMap((vip) => [2, 4].map((c) => {
      const d = digits(cur(t, c, vip)); return { room_type: t, controllers: c, vip, hourly_price: d.length ? d[0] : DEFAULT_RATE[c] };
    })));
    if (rows.some((r) => !(r.hourly_price >= 0 && r.hourly_price <= 2000))) return toast(T('السعر لازم يكون بين 0 و 2000'), true);
    setBusy(true);
    try { await saveRates(rows); toast(T('الأسعار اتحفظت')); setVals({}); reload(); } catch (e: any) { toast(T('فشل حفظ الأسعار: ') + e.message, true); }
    setBusy(false);
  };
  if (!can('rates_edit')) return null;
  return (
    <div className="room rates">
      <div className="r-title">{T('أسعار الساعة')}</div>
      <div className="muted small-note">{T('الافتراضي: ') + tierLabel(2) + ' ' + DEFAULT_RATE[2] + T(' و ') + tierLabel(4) + ' ' + DEFAULT_RATE[4] + ' ' + currency() + T('/ساعة. عدّل واضغط حفظ.')}</div>
      {typeIds.flatMap((t) => [2, 4].map((c) => cell(t, c, false)))}
      <div className="r-title r-vip-title">{T('أسعار VIP (غرفة VIP)')}</div>
      {typeIds.flatMap((t) => [2, 4].map((c) => cell(t, c, true)))}
      <button className="btn small" disabled={busy} onClick={save}>{T('حفظ الأسعار')}</button>
    </div>
  );
}
