'use client';
import { nameLabel } from '@/features/menu/lib/dbMenu';
import { useEffect, useState } from 'react';
import { currency } from '@/shared/lib/format';
import { placeLabel, validatePlace } from '../lib/place';
import { count, sendOrder, total, whatsappUrl } from '../services/sendOrder';
import type { useCart } from '../hooks/useCart';
import type { PlaceType } from '../types';
import { T } from '@/shared/i18n';

type CartApi = ReturnType<typeof useCart>;
export type SheetView =
  | { v: 'none' }
  | { v: 'detail'; name: string; prices: number[]; desc: string }
  | { v: 'cart' } | { v: 'details' }
  | { v: 'done'; mode: 'auto' | 'failed'; trackUrl: string | null };

function Head({ title, onBack, onClose }: { title: string; onBack?: () => void; onClose: () => void }) {
  return (
    <div className="sheet-head">
      {onBack && <button className="sheet-back-btn" aria-label={T('رجوع')} onClick={onBack}>→</button>}
      <strong>{title}</strong>
      <button className="sheet-x" aria-label={T('إغلاق')} onClick={onClose}>×</button>
    </div>
  );
}

function Stepper({ q, onMinus, onPlus }: { q: number; onMinus: () => void; onPlus: () => void }) {
  return (<div className="stepper"><button className="q-btn" onClick={onPlus}>+</button><span className="q-n on">{q}</span><button className="q-btn" onClick={onMinus}>−</button></div>);
}

export function CartSheet({ api, view, setView, toast }: { api: CartApi; view: SheetView; setView: (v: SheetView) => void; toast: (t: string) => void }) {
  const { cart, info, setInfo, add, setNote, clear } = api;
  const close = () => setView({ v: 'none' });
  useEffect(() => { if (view.v === 'none') return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  const [p, setP] = useState<number | null>(null);
  const [q, setQ] = useState(1);
  const [note, setDetailNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  if (view.v === 'none') return null;

  let content: React.ReactNode = null;
  if (view.v === 'detail') {
    const price = p ?? view.prices[0];
    content = (<>
      <Head title={nameLabel(view.name)} onClose={close} />
      {view.desc && <div className="d-desc">{view.desc}</div>}
      <div className="d-row"><span className="d-lbl">{T('السعر')}</span><div className="d-price">{price} {currency()}</div></div>
      {view.prices.length > 1 && <div className="d-prices">{view.prices.map((x) => <button key={x} className={'chip' + (x === price ? ' on' : '')} onClick={() => setP(x)}>{x} {currency()}</button>)}</div>}
      <div className="d-row"><span className="d-lbl">{T('الكمية')}</span><Stepper q={q} onMinus={() => q > 1 && setQ(q - 1)} onPlus={() => setQ(q + 1)} /></div>
      <input placeholder={T('ملاحظة على الصنف (اختياري) مثال: بدون سكر')} aria-label={T('ملاحظة على الصنف')} maxLength={80} value={note} onChange={(e) => setDetailNote(e.target.value)} />
      <button className="send" onClick={() => { add(view.name, price, q, note); close(); toast(T('تمت إضافة ') + nameLabel(view.name)); }}>{T('أضف إلى الطلب ·')} {q * price} {currency()}</button>
    </>);
  } else if (view.v === 'cart') {
    content = (<>
      <Head title={T('طلبك')} onClose={close} />
      <div className="sheet-lines">
        {Object.entries(cart).map(([k, l]) => (
          <div className="line" key={k}>
            <div className="line-top">
              <div className="l-info"><div className="l-name">{nameLabel(l.name)}</div><div className="l-sub">{l.price} {currency()}</div></div>
              <Stepper q={l.qty} onMinus={() => add(l.name, l.price, -1, l.note)} onPlus={() => add(l.name, l.price, 1, l.note)} />
              <div className="l-sum">{l.qty * l.price}</div>
            </div>
            <input className="l-note" placeholder={T('ملاحظة على الصنف')} defaultValue={l.note} maxLength={80} aria-label={T('ملاحظة على ') + l.name} onBlur={(e) => setNote(k, e.target.value)} />
          </div>
        ))}
      </div>
      <div className="sheet-total"><span>{T('الإجمالي')}</span><span className="t-val">{total(cart)} {currency()}</span></div>
      <button className="send" onClick={() => setView({ v: 'details' })}>{T('متابعة')}</button>
      <button className="clear" onClick={() => { clear(); close(); }}>{T('مسح الطلب')}</button>
    </>);
  } else if (view.v === 'details') {
    const submit = async () => {
      const e = validatePlace(info.type, info.num); setErr(e); if (e) return;
      setSending(true);
      const r = await sendOrder(cart, info);
      setSending(false);
      setView({ v: 'done', mode: r.ok ? 'auto' : 'failed', trackUrl: r.ok && r.tracked && r.id ? `/order?id=${r.id}&key=${r.key}` : null });
    };
    content = (<>
      <Head title={T('بيانات الطلب')} onBack={() => setView({ v: 'cart' })} onClose={close} />
      <div className="sheet-total"><span>{count(cart)}  {T('صنف')}</span><span className="t-val">{total(cart)} {currency()}</span></div>
      <div className="place">
        <div className="seg">{(['طاولة', 'غرفة'] as PlaceType[]).map((t) => <button key={t} className={info.type === t ? 'on' : ''} onClick={() => { setInfo({ type: t }); setErr(null); }}>{placeLabel(t)}</button>)}</div>
        <input inputMode="numeric" autoComplete="off" placeholder={T('رقم {0} (مطلوب)', placeLabel(info.type))} aria-label={T('رقم الطاولة أو الغرفة')} value={info.num} onChange={(e) => { setInfo({ num: e.target.value }); setErr(null); }} />
      </div>
      {err && <div className="place-err">{err}</div>}
      <input placeholder={T('الاسم (اختياري)')} aria-label={T('الاسم')} maxLength={40} value={info.who} onChange={(e) => setInfo({ who: e.target.value })} />
      <input placeholder={T('ملاحظات على الطلب (اختياري)')} aria-label={T('ملاحظات')} maxLength={120} value={info.note} onChange={(e) => setInfo({ note: e.target.value })} />
      <button className="send" disabled={sending || !info.num.trim()} onClick={submit}>{sending ? T('جاري الإرسال...') : T('أرسل الطلب')}</button>
    </>);
  } else if (view.v === 'done') {
    const { mode, trackUrl } = view;
    content = (<>
      <Head title={T('جهزنا طلبك')} onClose={close} />
      <div className="done-mark"><svg className="ico" viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg></div>
      <div className="done-t">{mode === 'auto' ? T('طلبك وصل للكافيه') : T('مقدرناش نبعت الطلب تلقائي. ابعته من واتساب')}</div>
      <div className="done-s">{placeLabel(info.type)}  {T('رقم')} {info.num.trim()} · {count(cart)}  {T('صنف ·')} {total(cart)} {currency()}</div>
      {mode === 'failed' && <button className="send" onClick={() => window.open(whatsappUrl(cart, info), '_blank', 'noopener')}>{T('ابعت على واتساب')}</button>}
      {trackUrl && <button className="send" onClick={() => { location.href = trackUrl; }}>{T('تابع حالة طلبك')}</button>}
      <button className="clear strong" onClick={() => { clear(); setInfo({ note: '' }); close(); }}>{mode === 'failed' ? T('بعتّه، طلب جديد') : T('طلب جديد')}</button>
      <button className="clear" onClick={close}>{T('رجوع للمنيو (الطلب يفضل محفوظ)')}</button>
    </>);
  }
  return (<div className="sheet"><div className="sheet-back" onClick={close} /><div className="sheet-body" role="dialog" aria-modal="true">{content}</div></div>);
}
