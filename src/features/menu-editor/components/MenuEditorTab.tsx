'use client';
import { useCallback, useEffect, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { matches } from '@/features/menu/lib/normalize';
import { parsePrices, validCatId } from '../lib/prices';
import { addCat, addItem, del, loadMenuAdmin, patch, swapSort, type Cat, type Item } from '../services/menu';
import { T, getLang } from '@/shared/i18n';

type Menu = { cats: Cat[]; items: Item[] };
type Act = (p: Promise<unknown>, ok: string) => Promise<void>;

function ItemRow({ it, rows, ri, act }: { it: Item; rows: Item[]; ri: number; act: Act }) {
  const { toast, can } = useAdmin();
  const [name, setName] = useState(it.name); const [nameEn, setNameEn] = useState(it.name_en || ''); const [dsEn, setDsEn] = useState(it.descr_en || ''); const [pr, setPr] = useState(it.prices.join('/')); const [ds, setDs] = useState(it.descr || ''); const [im, setIm] = useState(it.image_url || '');
  const [oos, setOos] = useState(!!it.out_of_stock); const [hd, setHd] = useState(!!it.hidden); const [hi, setHi] = useState(!!it.highlight);
  const sub = it.kind === 'sub';
  const save = () => {
    const ps = sub ? [] : parsePrices(pr);
    if (!sub && !ps.length) return toast(T('السعر لازم بين 1 و 2000'), true);
    if (!name.trim()) return toast(T('الاسم مطلوب'), true);
    if (!sub && im.trim() && !/^https:\/\//.test(im.trim())) return toast(T('رابط الصورة لازم https'), true);
    act(patch('menu_items', it.id, { name: name.trim(), name_en: nameEn.trim(), descr_en: sub ? '' : dsEn.trim(), descr: sub ? '' : ds.trim(), prices: ps, image_url: sub ? '' : im.trim(), hidden: hd, out_of_stock: sub ? false : oos, highlight: it.kind === 'item' ? hi : false, updated_at: new Date().toISOString() }), T('اتحفظ: ') + name.trim());
  };
  const chk = (label: string, v: boolean, set: (b: boolean) => void) => <label className="chk"><input type="checkbox" checked={v} onChange={(e) => set(e.target.checked)} />{label}</label>;
  return (
    <div className={'row' + (it.out_of_stock ? ' oos' : '')}>
      {sub && <div className="cur">{T('عنوان فرعي')}</div>}{it.kind === 'extra' && <div className="cur">{T('إضافة')}</div>}
      <input className="m-in" aria-label={T('اسم الصنف')} value={name} onChange={(e) => setName(e.target.value)} />
      <input className="m-in" dir="ltr" placeholder={T('الاسم بالانجليزي (اختياري)')} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
      {!sub && <><input className="price-in" dir="ltr" aria-label={T('السعر')} placeholder="30/40" value={pr} onChange={(e) => setPr(e.target.value)} />
        <input className="m-in" placeholder={T('وصف (اختياري)')} value={ds} onChange={(e) => setDs(e.target.value)} />
        <input className="m-in" dir="ltr" placeholder={T('وصف بالانجليزي (اختياري)')} value={dsEn} onChange={(e) => setDsEn(e.target.value)} />
        <input className="m-in" dir="ltr" placeholder={T('رابط صورة https (اختياري)')} value={im} onChange={(e) => setIm(e.target.value)} /></>}
      {!sub && chk(T('خلصان'), oos, setOos)}{chk(T('مخفي'), hd, setHd)}{it.kind === 'item' && chk(T('مميز'), hi, setHi)}
      <button className="btn small" onClick={save}>{T('حفظ')}</button>
      <button className="btn small ghost" onClick={() => ri > 0 && act(swapSort('menu_items', it, rows[ri - 1]), T('اتحرك'))}>↑</button>
      <button className="btn small ghost" onClick={() => ri < rows.length - 1 && act(swapSort('menu_items', it, rows[ri + 1]), T('اتحرك'))}>↓</button>
      <button className="btn small ghost danger" disabled={!can('menu_delete')} onClick={() => window.confirm(T('حذف "') + it.name + T('"؟')) && act(del('menu_items', it.id), T('اتحذف'))}>{T('حذف')}</button>
    </div>
  );
}

function NewItem({ cat, rows, act }: { cat: Cat; rows: Item[]; act: Act }) {
  const { toast, can } = useAdmin();
  const [n, setN] = useState(''); const [nEn, setNEn] = useState(''); const [p, setP] = useState(''); const [k, setK] = useState('item');
  const go = () => {
    const ps = k === 'sub' ? [] : parsePrices(p);
    if (!n.trim() || (k !== 'sub' && !ps.length)) return toast(T('الاسم والسعر مطلوبين'), true);
    act(addItem({ category_id: cat.id, kind: k, name: n.trim(), name_en: nEn.trim(), prices: ps, sort: rows.reduce((a, r) => Math.max(a, r.sort), 0) + 10 }), T('اتضاف: ') + n.trim()).then(() => { setN(''); setNEn(''); setP(''); });
  };
  return (
    <div className="row"><div className="cur">{T('صنف جديد في ') + catName(cat)}</div>
      <input className="m-in" placeholder={T('اسم الصنف')} value={n} onChange={(e) => setN(e.target.value)} />
      <input className="m-in" dir="ltr" placeholder={T('الاسم بالانجليزي (اختياري)')} value={nEn} onChange={(e) => setNEn(e.target.value)} />
      <input className="price-in" dir="ltr" placeholder="30/40" value={p} onChange={(e) => setP(e.target.value)} />
      <select className="mini-s" value={k} onChange={(e) => setK(e.target.value)}><option value="item">{T('صنف')}</option><option value="extra">{T('إضافة')}</option><option value="sub">{T('عنوان فرعي')}</option></select>
      <button className="btn small" onClick={go}>{T('إضافة')}</button></div>
  );
}

function CatBox({ c, ci, cats, items, q, act }: { c: Cat; ci: number; cats: Cat[]; items: Item[]; q: string; act: Act }) {
  const { toast, can } = useAdmin();
  const [ar, setAr] = useState(c.name_ar); const [en, setEn] = useState(c.name_en || ''); const [nav, setNav] = useState(c.nav_ar || ''); const [hid, setHid] = useState(!!c.hidden);
  const rows = items.filter((i) => i.category_id === c.id);
  const shown = rows.filter((i) => !q || matches(i.name, q));
  if (q && !shown.length) return null;
  return (
    <div className="group"><h3>{catName(c) + (c.hidden ? T(' (مخفي)') : '')}</h3>
      <div className="row">
        <input className="m-in" aria-label={T('اسم القسم')} value={ar} onChange={(e) => setAr(e.target.value)} />
        <input className="m-in" placeholder={T('اسم التبويب (اختياري)')} value={nav} onChange={(e) => setNav(e.target.value)} />
        <input className="m-in" dir="ltr" value={en} onChange={(e) => setEn(e.target.value)} />
        <label className="chk"><input type="checkbox" checked={hid} onChange={(e) => setHid(e.target.checked)} />{T('مخفي')}</label>
        <button className="btn small" onClick={() => act(patch('menu_categories', c.id, { name_ar: ar.trim() || c.name_ar, name_en: en.trim(), nav_ar: nav.trim(), hidden: hid }), T('اتحفظ القسم'))}>{T('حفظ القسم')}</button>
        <button className="btn small ghost" onClick={() => ci > 0 && act(swapSort('menu_categories', c, cats[ci - 1]), T('اتحرك'))}>↑</button>
        <button className="btn small ghost" onClick={() => ci < cats.length - 1 && act(swapSort('menu_categories', c, cats[ci + 1]), T('اتحرك'))}>↓</button>
        <button className="btn small ghost danger" disabled={!can('menu_delete')} onClick={() => window.confirm(T('حذف قسم "') + catName(c) + T('" وكل أصنافه؟')) && act(del('menu_categories', c.id), T('اتحذف القسم'))}>{T('حذف القسم')}</button>
      </div>
      {shown.map((it) => <ItemRow key={it.id + ':' + it.name + it.prices.join()} it={it} rows={rows} ri={rows.indexOf(it)} act={act} />)}
      {!q && <NewItem cat={c} rows={rows} act={act} />}
      {void toast}
    </div>
  );
}

/** Menu editor (admin): live menu_categories / menu_items CRUD. The customer menu reads the same tables. */
export function MenuEditorTab() {
  const { toast, can } = useAdmin();
  const [m, setM] = useState<Menu | null>(null); const [q, setQ] = useState('');
  const [cId, setCId] = useState(''); const [cAr, setCAr] = useState(''); const [cEn, setCEn] = useState('');
  const reload = useCallback(() => loadMenuAdmin().then(setM).catch((e) => toast(T('فشل تحميل المنيو: ') + e.message, true)), [toast]);
  useEffect(() => { reload(); }, [reload]);
  const act: Act = async (p, ok) => { try { await p; toast(ok); await reload(); } catch (e: any) { toast(T('فشل: ') + e.message, true); } };
  if (!m) return <div className="muted">{T('بيحمّل...')}</div>;
  const addC = () => {
    const id = cId.trim().toLowerCase();
    if (!validCatId(id) || !cAr.trim()) return toast(T('كود إنجليزي (حروف وأرقام) واسم عربي مطلوبين'), true);
    act(addCat({ id, name_ar: cAr.trim(), name_en: cEn.trim(), sort: m.cats.reduce((a, c) => Math.max(a, c.sort), 0) + 10 }), T('اتضاف القسم')).then(() => { setCId(''); setCAr(''); setCEn(''); });
  };
  return (
    <div>
      <input className="m-in" type="search" placeholder={T('ابحث في المنيو')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="muted">{m.items.length + T(' صنف')}</div>
      <div className="row"><div className="name">{T('إضافة قسم جديد')}</div>
        <input className="m-in" dir="ltr" placeholder={T('كود (انجليزي: shisha)')} value={cId} onChange={(e) => setCId(e.target.value)} />
        <input className="m-in" placeholder={T('الاسم بالعربي')} value={cAr} onChange={(e) => setCAr(e.target.value)} />
        <input className="m-in" dir="ltr" placeholder={T('الاسم بالانجليزي (اختياري)')} value={cEn} onChange={(e) => setCEn(e.target.value)} />
        <button className="btn small" onClick={addC}>{T('إضافة القسم')}</button></div>
      {m.cats.map((c, ci) => <CatBox key={c.id + c.name_ar + c.sort} c={c} ci={ci} cats={m.cats} items={m.items} q={q} act={act} />)}
    </div>
  );
}

const catName = (c: { name_ar: string; name_en?: string }) => (getLang() === 'en' && c.name_en) || c.name_ar;
