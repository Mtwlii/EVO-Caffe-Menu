'use client';
import { useEffect, useMemo, useState } from 'react';
import { CartSheet, count, total, useCart, type SheetView } from '@/features/cart-orders';
import { currency } from '@/shared/lib/format';
import { useBrand } from '@/features/brand';
import { STEAM } from '../data/logo';
import { SPRITE } from '../data/sprite';
import { matches } from '../lib/normalize';
import { itemDescOf, itemLabel, secSub, secTitle } from '../lib/dbMenu';
import { cachedMenu, fetchLiveMenu } from '../services/liveMenu';
import type { MenuItem, MenuSection } from '../types';
import { T } from '@/shared/i18n';
import { LangSwitch } from '@/shared/i18n/LangSwitch';

function ItemRow({ item, api, open, cat }: { item: MenuItem; api: ReturnType<typeof useCart>; open: (i: MenuItem) => void; cat?: string }) {
  const cls = cat ? 'f-card' : 'item';
  return (
    <div className={cls + (item.hl && !cat ? ' highlight-item' : '') + (item.prices.length > 1 ? ' dual' : '') + (item.oos ? ' oos' : '')}>
      {cat && <span className="f-cat">{cat}</span>}
      <div className="item-left tap" onClick={() => open(item)}>
        <div className="item-name">{itemLabel(item)}{item.hl && <span className="badge"><svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.200l2.600 5.600 6.100.7-4.500 4.200 1.200 6L12 16.600 6.600 19.700l1.200-6L3.300 9.500l6.100-.7z" /></svg>{T('مميز')}</span>}</div>
        {itemDescOf(item) && <div className="item-desc">{itemDescOf(item)}</div>}
        {item.oos && <span className="oos-badge">{T('خلص')}</span>}
      </div>
      <div className="item-price">{item.prices[0]}{item.prices[1] && <span className="price-unit">/{item.prices[1]}</span>}</div>
      <div className="qty">
        {item.prices.map((p) => {
          const q = api.qtyOf(item.name, p);
          return (
            <div className={'qty-c' + (q > 0 ? ' on' : '')} key={p}>
              {item.prices.length > 1 && <span className="qty-p">{p}</span>}
              <button className="q-btn q-minus" aria-label={T('إنقاص')} onClick={(e) => { e.stopPropagation(); api.quickMinus(item.name, p); }}>−</button>
              <span className="q-n">{q}</span>
              <button className="q-btn q-plus" aria-label={T('إضافة ') + itemLabel(item)} onClick={(e) => { e.stopPropagation(); api.add(item.name, p, 1); }}>+</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MenuPage() {
  const api = useCart();
  const brand = useBrand(); const CONTACT = brand.contact;
  const [menu, setMenu] = useState<MenuSection[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { const c = cachedMenu(); if (c) setMenu(c); fetchLiveMenu().then((m) => { if (m) setMenu(m); setLoaded(true); }); }, []);
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [view, setView] = useState<SheetView>({ v: 'none' });
  const [toastText, setToast] = useState<string | null>(null);
  const [showTop, setShowTop] = useState(false);
  useEffect(() => { const f = () => setShowTop(window.scrollY > 900); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  useEffect(() => { if (toastText) { const t = setTimeout(() => setToast(null), 1800); return () => clearTimeout(t); } }, [toastText]);
  useEffect(() => { document.body.classList.toggle('searching', !!q.trim()); document.body.classList.toggle('sheet-open', view.v !== 'none'); document.body.classList.toggle('has-cart', count(api.cart) > 0); });

  const open = (i: MenuItem) => setView({ v: 'detail', name: i.name, prices: i.prices, desc: itemDescOf(i) });
  const n = count(api.cart);
  const searching = !!q.trim();
  const sections = useMemo(() => menu.map((s) => ({ ...s, items: s.items.filter((i) => matches(i.name + ' ' + i.desc + ' ' + (i.en || '') + ' ' + (i.descEn || ''), q)), extras: searching ? s.extras.filter((e) => matches(e.name + ' ' + (e.en || ''), q)) : s.extras })), [menu, q, searching]);
  const featured = useMemo(() => { const seen = new Set<string>(); const out: { cat: string; item: MenuItem }[] = []; menu.forEach((s) => s.items.forEach((i) => { if (i.hl && !seen.has(i.name)) { seen.add(i.name); out.push({ cat: secTitle(s), item: i }); } })); return out; }, [menu]);
  const visible = sections.filter((s) => (tab === 'all' || s.id === tab) && (!searching || s.items.length || s.extras.length));
  const anyHit = !searching || sections.some((s) => s.items.length || s.extras.length);
  const extras = (s: typeof sections[number]) => s.extras.length > 0 && (
    <>
      {!searching && <div className="sub-group"><span className="sub-group-label">{T('إضافات')}</span><div className="sub-group-line" /></div>}
      <div className="extras-grid">{s.extras.map((e) => (
        <div className="extra-pill" key={e.name}><span>{itemLabel(e)}</span><span className="item-price">{e.price}</span>
          <div className="qty"><div className={'qty-c' + (api.qtyOf(e.name, e.price) ? ' on' : '')}>
            <button className="q-btn q-minus" aria-label={T('إنقاص')} onClick={() => api.quickMinus(e.name, e.price)}>−</button>
            <span className="q-n">{api.qtyOf(e.name, e.price)}</span>
            <button className="q-btn q-plus" aria-label={T('إضافة ') + itemLabel(e)} onClick={() => api.add(e.name, e.price, 1)}>+</button></div></div>
        </div>))}</div>
    </>);
  const links: [string, string, string, string][] = [
    ['phone', CONTACT.phone && 'tel:+' + CONTACT.phone.replace(/\D/g, ''), T('اتصل'), '<path d="M6 4h3l1.5 4-2 1.3a10 10 0 005.2 5.2L15 12.5l4 1.5v3c0 1-1 2-2.2 2C10 19 5 14 5 6.200 5 5 5.500 4 6 4z"/>'],
    ['whatsapp', CONTACT.whatsapp && 'https://wa.me/' + CONTACT.whatsapp, T('واتساب'), '<path d="M4 20l1.2-4A8 8 0 1112 20a8 8 0 01-3.800-1zM9 9c0 3 3 6 6 6l1-1.500-2-1-1 .8c-1-.4-2-1.400-2.400-2.400l.8-1-1-2z"/>'],
    ['map', CONTACT.map, T('الموقع'), '<path d="M12 21s6-5.400 6-10.500a6 6 0 10-12 0C6 15.600 12 21 12 21zM12 8.500a2 2 0 100 4 2 2 0 000-4z"/>'],
    ['instagram', CONTACT.instagram, T('انستجرام'), '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.800"/><circle cx="16.800" cy="7.200" r=".6"/>'],
    ['facebook', CONTACT.facebook, T('فيسبوك'), '<path d="M14 21v-8h2.600l.4-3H14V8.200c0-.9.400-1.500 1.600-1.500H17V4.100C16.600 4 15.800 4 15 4c-2.200 0-3.600 1.300-3.600 3.700V10H9v3h2.400v8z"/>'],
    ['tiktok', CONTACT.tiktok, T('تيك توك'), '<path d="M14 4v10.500a3.500 3.500 0 11-3.500-3.500M14 4c.4 2.400 2 3.800 4.500 4"/>'],
  ];
  const active = links.filter((l) => l[1]);
  const chip = ([k, href, label, svg]: [string, string, string, string]) => (
    <a key={k} className={'c-btn c-' + k} href={href} target="_blank" rel="noopener"><svg className="ico" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} /><span>{label}</span></a>);
  const quick = active.filter((l) => ['phone', 'whatsapp', 'map'].includes(l[0]));

  return (
    <>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs dangerouslySetInnerHTML={{ __html: SPRITE }} /></svg>
      <LangSwitch className="floating" />
      <section className="hero">
        <div className="hero-bg" aria-hidden="true" />
        <div className="hero-content">
          <svg className="steam" viewBox="0 0 120 70" aria-hidden="true" dangerouslySetInnerHTML={{ __html: STEAM }} />
          <div className="hero-badge">{T('القائمة الكاملة')}</div>
          {brand.logo_url ? <img className="hero-logo" src={brand.logo_url} alt={brand.name} /> : <div className="hero-logo brand-name" role="img" aria-label={brand.name}>{brand.name}</div>}
          {CONTACT.tagline && <div className="hero-sub">{CONTACT.tagline}</div>}
          <div className="hero-divider" />
          <div className="hero-tagline">{T('اكتشف التجربة الكاملة')}</div>
        </div>
        <div className="scroll-hint"><div className="scroll-dot" /><span>{T('اسحب لأسفل')}</span></div>
      </section>

      <nav className="nav-wrap" id="mainNav">
        <div className="search-row">
          <svg className="ico" aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.2" /><path d="M15.2 15.4l5 4.8" /></svg>
          <input id="q" type="search" placeholder={T('ابحث في المنيو')} autoComplete="off" aria-label={T('ابحث في المنيو')} value={q} onChange={(e) => setQ(e.target.value)} />
          <span id="qEmpty" hidden={anyHit}>{T('مفيش نتيجة')}</span>
        </div>
        <div className="nav-tabs" id="navTabs">
          <button className={'nav-tab' + (tab === 'all' ? ' active' : '')} onClick={() => { setTab('all'); setQ(''); }}><svg className="ico" aria-hidden="true"><use href="#i-all" /></svg>{T('الكل')}</button>
          {menu.map((s) => (
            <button key={s.id} className={'nav-tab' + (tab === s.id ? ' active' : '')} onClick={() => { setTab(s.id); setQ(''); }}>
              <svg className="ico" aria-hidden="true"><use href={'#i-' + s.id} /></svg>{s.ar === 'مشروبات غازية' ? T('غازية') : secTitle(s)}
            </button>))}
        </div>
      </nav>

      {tab === 'all' && !searching && featured.length > 0 && (
        <section className="featured">
          <div className="featured-title">{T('اختيارات ') + brand.name}</div><div className="featured-sub">{T('الأصناف المميزة في المنيو')}</div>
          <div className="featured-row">{featured.map(({ cat, item }) => (<ItemRow key={item.name} item={item} api={api} open={open} cat={cat} />))}</div>
        </section>)}

      <div className="menu-body">
        {tab === 'all' ? (
          <section className="section active" id="all">
            {visible.map((s) => (<div className="all-section-block" key={s.id}><div className="all-section-title"><svg className="ico" aria-hidden="true"><use href={'#i-' + s.id} /></svg>{secTitle(s)}</div>
              <div className="items-list">{s.items.map((i) => <ItemRow key={i.name + i.prices.join()} item={i} api={api} open={open} />)}</div>{extras(s)}</div>))}
          </section>
        ) : visible.map((s) => (
          <section className="section active" id={s.id} key={s.id}>
            <div className="sec-header"><div className="sec-num">{s.num}</div><div className="sec-title-wrap"><div className="sec-title-en">{secSub(s)}</div><div className="sec-title-ar">{secTitle(s)}</div></div></div>
            <div className="items-list">{s.items.map((i) => <ItemRow key={i.name + i.prices.join()} item={i} api={api} open={open} />)}</div>{extras(s)}
          </section>))}
      </div>

      {loaded && menu.length === 0 && <div className="menu-empty" role="status">{T('المنيو لسه متضافش. تقدر تضيف الأصناف من لوحة الإدارة (المنيو).')}</div>}

      <footer className="footer">
        {brand.logo_url ? <img className="footer-logo" src={brand.logo_url} alt={brand.name} /> : <div className="footer-logo brand-name" role="img" aria-label={brand.name}>{brand.name}</div>}
        {CONTACT.qr && <img className="qr" src={CONTACT.qr} alt={T('QR code لفتح المنيو')} width={110} height={110} />}
        {CONTACT.tagline && <div className="footer-sub">{CONTACT.tagline}</div>}
        <div className="footer-copy">{CONTACT.footer || '© ' + brand.name}</div>
        <div className="contact">
          <div className="c-line">{CONTACT.address}</div><div className="c-line">{CONTACT.hours}</div><div className="c-line c-en" dir="ltr">{CONTACT.hoursEn}</div>
          <div className="c-row">{active.map(chip)}</div>
        </div>
      </footer>

      {quick.length > 0 && <div className="quickbar">{quick.map(chip)}</div>}
      <button className={'to-top' + (showTop ? ' show' : '')} aria-label={T('للأعلى')} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><svg className="ico" viewBox="0 0 24 24"><path d="M6 14l6-6 6 6" /></svg></button>
      {n > 0 && <button className="cart-bar" onClick={() => setView({ v: 'cart' })}><span className="cb-n">{n}</span><span>{T('عرض الطلب')}</span><span className="cb-t">{total(api.cart)} {currency()}</span></button>}
      <CartSheet api={api} view={view} setView={setView} toast={setToast} />
      {toastText && <div className="toast">{toastText}</div>}
    </>
  );
}
