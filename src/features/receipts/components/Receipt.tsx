'use client';
import { Modal } from '@/shared/ui/Modal';
import { createPortal } from 'react-dom';
import { useState } from 'react';
import type { AppConfig } from '@/features/settings';
import type { ReceiptData } from '../types';
import { billText, waPhone, waUrl } from '../lib/wa';
import { T, TV, DV, dirOf, getVenueLang } from '@/shared/i18n';

export function ReceiptPaper({ data, cfg }: { data: ReceiptData; cfg: AppConfig }) {
  const logo = cfg.receipt.logo && /^data:image\/png;base64,/.test(String(cfg.receipt.logo_img || '')) ? String(cfg.receipt.logo_img) : null;
  return (
    <div dir={dirOf(getVenueLang())} className={'receipt-paper' + (cfg.receipt.width === 58 ? ' w58' : '')}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logo && <img className="rc-logo" alt="" src={logo} />}
      {data.preview && <div className="rc-copy" style={{ textAlign: 'center', fontWeight: 900, border: '2px solid #000', padding: '2px 0', margin: '2px 0' }}>{TV('*** حساب مبدئي · مش نهائي ***')}</div>}
      {data.copy && <div className="rc-copy" style={{ textAlign: 'center', fontWeight: 900, border: '2px solid #000', padding: '2px 0', margin: '2px 0' }}>{TV('*** نسخة (إعادة طباعة) · مش الأصل ***')}</div>}
      <div className="rc-brand">{cfg.brand.name}</div>
      <div className="rc-sub">{DV(cfg.receipt.subtitle)}</div>
      {cfg.receipt.extra && <div className="rc-sub">{cfg.receipt.extra}</div>}
      <div className="rc-place">{data.place}</div>
      {data.customerName?.trim() && <div className="rc-place">{TV('الاسم: ') + data.customerName.trim()}</div>}
      {(data.meta || []).map((m, i) => <div className="rc-row" key={i}><span>{m[0]}</span><span>{m[1]}</span></div>)}
      <div className="rc-sep" />
      {data.lines.map((l, i) => <div className={'rc-row' + (l[2] === 'sub' ? ' rc-subline' : '')} key={i}><span>{l[0]}</span><span>{l[1]}</span></div>)}
      <div className="rc-sep" />
      {data.totals.map((l, i) => <div className={'rc-row' + (l[2] === 'total' ? ' rc-total' : '')} key={i}><span>{l[0]}</span><span>{l[1]}</span></div>)}
      <div className="rc-sep" />
      <div className="rc-thanks">{DV(cfg.receipt.footer)}</div>
    </div>
  );
}

/** Optional: type the customer's number and send the bill on WhatsApp (wa.me link, no API, nothing stored). */
function WhatsAppBill({ data, cfg }: { data: ReceiptData; cfg: AppConfig }) {
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState('');
  const thanks = DV(String(cfg.receipt.wa_thanks ?? ''));
  const send = () => {
    const p = waPhone(phone);
    if (!p) { setErr(T('رقم مش صح. مثال: 01012345678')); return; }
    setErr('');
    window.open(waUrl(p, billText(data, { brand: cfg.brand.name, thanks })), '_blank', 'noopener');
  };
  return (
    <div className="wa-box">
      <div className="name">{T('إرسال الحساب على واتساب (اختياري)')}</div>
      <div className="r-add">
        <input className="mini-in" inputMode="tel" dir="ltr" maxLength={20} placeholder="01xxxxxxxxx" aria-label={T('رقم العميل')} value={phone} onChange={(e) => { setPhone(e.target.value); setErr(''); }} />
        <button className="btn small ghost" onClick={send}>{T('واتساب')}</button>
      </div>
      {err && <div className="muted small-note">{err}</div>}
      <div className="muted small-note">{T('بيفتح واتساب برسالة الحساب جاهزة، وانت اللي بتدوس إرسال.')}</div>
    </div>
  );
}

export function ReceiptModal({ data, cfg, onClose }: { data: ReceiptData; cfg: AppConfig; onClose: () => void }) {
  // Printing hides every direct child of <body> except the overlay, so the overlay must BE a direct child of <body> (portal), not nested inside the app tree.
  // The print class is removed on afterprint (window.print() can return before the page is rendered on phones/tablets), with a timer as a fallback.
  const print = () => {
    const b = document.body; b.classList.add('print-receipt');
    const off = () => { b.classList.remove('print-receipt'); window.removeEventListener('afterprint', off); };
    window.addEventListener('afterprint', off); window.setTimeout(off, 60000);
    window.print();
  };
  if (typeof document === 'undefined') return null;
  return createPortal(
    <Modal onClose={onClose} className="receipt-box">
      <ReceiptPaper data={data} cfg={cfg} />
      {cfg.receipt.wa_on !== false && <WhatsAppBill data={data} cfg={cfg} />}
      <button className="btn" onClick={print}>{T('اطبع الإيصال')}</button>
      <button className="btn ghost" onClick={onClose}>{T('تم')}</button>
    </Modal>,
    document.body,
  );
}
