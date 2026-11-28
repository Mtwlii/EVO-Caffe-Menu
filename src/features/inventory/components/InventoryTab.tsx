'use client';
import { useCallback, useEffect, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { BillModal } from '@/features/receipts';
import { downloadCsv } from '@/shared/lib/csv';
import { MOVE_KIND, fq, lowItems, num, parseBulk, recipeCost, stockValue, type RecipeLine, type StockItem } from '../lib/stock';
import { bulkStock, countStock, listStock, loadCosts, loadMenuLite, loadCountRows, loadMoves, loadRecipes, moveStock, saveItem, setMenuCost, setRecipe, type CountRow, type Move } from '../services/stock';
import { currency, locale } from '@/shared/lib/format';
import { T } from '@/shared/i18n';

type Menu = { id: number; name: string; prices: number[] };

function ItemRow({ i, admin, canEdit, reload }: { i: StockItem; admin: boolean; canEdit?: boolean; reload: () => void }) {
  const { toast, can } = useAdmin();
  const [q, setQ] = useState(''); const [note, setNote] = useState(''); const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ name: i.name, unit: i.unit, min: fq(i.min_level), cost: fq(i.cost) });
  const err = (e: any) => toast(T('فشل: ') + e.message, true);
  const mv = (k: 'in' | 'out' | 'waste') => async () => { const v = num(q); if (!(v > 0)) return toast(T('اكتب الكمية'), true); try { await moveStock(i.id, v, k, note); toast(T('اتسجل')); setQ(''); setNote(''); reload(); } catch (e) { err(e); } };
  const save = async (active: boolean) => { try { await saveItem({ id: i.id, name: f.name.trim() || i.name, unit: f.unit.trim() || i.unit, min: num(f.min) || 0, active, cost: num(f.cost) || 0 }); toast(T('اتحفظ')); setEdit(false); reload(); } catch (e) { err(e); } };
  const ok = can('stock_move');
  return (
    <div className={'row' + (i.low ? ' oos' : '')}>
      <div className="cur">{i.name + (admin ? T(' · الحد الأدنى ') + fq(i.min_level) + ' ' + i.unit + T(' · تكلفة الوحدة ') + fq(i.cost) : ' (' + i.unit + ')') + (i.low ? T(' · ⚠ منخفض') : '')}</div>
      {admin && <div className="name">{fq(i.qty) + ' ' + i.unit}</div>}
      <input className="price-in" inputMode="decimal" placeholder={T('الكمية')} value={q} onChange={(e) => setQ(e.target.value)} />
      <input className="m-in" maxLength={80} placeholder={T('سبب (للصادر/الهالك)')} value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn small" disabled={!ok} onClick={mv('in')}>{T('وارد')}</button><button className="btn small ghost" disabled={!ok} onClick={mv('out')}>{T('صادر')}</button><button className="btn small ghost danger" disabled={!ok} onClick={mv('waste')}>{T('هالك')}</button>
      {canEdit && !edit && <><button className="btn small ghost" onClick={() => setEdit(true)}>{T('تعديل')}</button>
        <button className="btn small ghost danger" onClick={() => window.confirm(T('إيقاف ') + i.name + T('؟ الوصفات المرتبطة هتفضل لكن مش هتتحسب.')) && save(false)}>{T('إيقاف')}</button></>}
      {canEdit && edit && <>
        <input className="m-in" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /><input className="mini-in" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} />
        <input className="price-in" inputMode="decimal" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} />{admin && <input className="price-in" inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} />}
        <button className="btn small" onClick={() => save(true)}>{T('حفظ')}</button><button className="btn small ghost" onClick={() => setEdit(false)}>{T('إلغاء')}</button></>}
    </div>
  );
}

function NewItem({ reload, admin }: { reload: () => void; admin?: boolean }) {
  const { toast } = useAdmin();
  const [f, setF] = useState({ name: '', unit: '', min: '', cost: '' });
  const go = async () => { if (!f.name.trim()) return; try { await saveItem({ id: null, name: f.name, unit: f.unit, min: num(f.min) || 0, active: true, cost: num(f.cost) || 0 }); toast(T('اتضاف')); setF({ name: '', unit: '', min: '', cost: '' }); reload(); } catch (e: any) { toast(T('فشل: ') + e.message, true); } };
  return (
    <div className="row"><div className="cur">{T('صنف مخزون جديد')}</div>
      <input className="m-in" maxLength={80} placeholder={T('الاسم (مثال: لبن)')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <input className="mini-in" maxLength={20} placeholder={T('الوحدة')} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} />
      <input className="price-in" inputMode="decimal" placeholder={T('الحد الأدنى')} value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} />
      {admin && <input className="price-in" inputMode="decimal" placeholder={T('تكلفة الوحدة')} value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} />}
      <button className="btn small" onClick={go}>{T('إضافة')}</button></div>
  );
}

/** Physical count tied to the open shift. Cashiers count blind (no expected quantity shown). */
function Count({ items, admin, reload }: { items: StockItem[]; admin: boolean; reload: () => void }) {
  const { toast, can } = useAdmin();
  const [v, setV] = useState<Record<number, string>>({}); const [res, setRes] = useState<[string, string, 'sub'?][] | null>(null); const [busy, setBusy] = useState(false);
  const go = async () => {
    const lines = items.filter((i) => (v[i.id] || '').trim() !== '').map((i) => ({ item_id: i.id, actual: num(v[i.id]) }));
    if (!lines.length || lines.some((l) => !(l.actual >= 0))) return toast(T('اكتب الكميات الفعلية'), true);
    setBusy(true);
    try {
      const r = await countStock(lines); setV({});
      if (!admin) toast(T('اتسجل الجرد (') + r.length + T(' صنف). الأدمن هيشوف الفروق.'));
      else setRes(r.map((x) => { const d = Number(x.diff); return [items.find((i) => i.id === x.item_id)?.name || '?', T('المتوقع ') + fq(x.expected) + T(' · الفعلي ') + fq(x.actual) + (d ? T(' · فرق ') + (d > 0 ? '+' : '') + fq(d) : T(' · مظبوط')), d ? 'sub' : undefined]; }));
      reload();
    } catch (e: any) { toast(T('فشل: ') + e.message, true); }
    setBusy(false);
  };
  if (!items.length) return null;
  return (
    <div className="ops-emp"><div className="name">{T('جرد فعلي عند قفل الوردية (اكتب الكمية الموجودة فعلاً)')}</div>
      {items.map((i) => <div className="row" key={i.id}><div className="cur">{i.name + ' (' + i.unit + ')'}</div><input className="price-in" inputMode="decimal" placeholder={T('الفعلي')} value={v[i.id] || ''} onChange={(e) => setV({ ...v, [i.id]: e.target.value })} /></div>)}
      <button className="btn small" disabled={busy || !can('stock_count')} onClick={go}>{T('سجّل الجرد')}</button>
      {res && <BillModal title={T('نتيجة الجرد')} lines={res} onClose={() => setRes(null)} />}
    </div>
  );
}

function Recipes({ items, menu }: { items: StockItem[]; menu: Menu[] }) {
  const { toast } = useAdmin();
  const [rs, setRs] = useState<RecipeLine[]>([]); const [costs, setCosts] = useState<Record<number, number>>({});
  const [mi, setMi] = useState(''); const [sz, setSz] = useState(''); const [si, setSi] = useState(''); const [q, setQ] = useState(''); const [mc, setMc] = useState(''); const [cv, setCv] = useState('');
  const load = useCallback(() => { Promise.all([loadRecipes(), loadCosts()]).then(([r, c]) => { setRs(r || []); const m: Record<number, number> = {}; (c || []).forEach((x) => { m[x.menu_item_id] = x.cost; }); setCosts(m); }).catch((e) => toast(T('فشل: ') + e.message, true)); }, [toast]);
  useEffect(load, [load]);
  const act = items.filter((i) => i.active);
  const groups: Record<string, RecipeLine[]> = {}; rs.forEach((r) => { (groups[r.menu_item_id + '|' + (r.size_idx || 0)] ||= []).push(r); });
  const run = async (p: Promise<unknown>, ok: string) => { try { await p; toast(ok); load(); } catch (e: any) { toast(T('فشل: ') + e.message, true); } };
  const cur = menu.find((m) => String(m.id) === (mi || String(menu[0]?.id)));
  const add = () => {
    const v = num(q); if (!(v > 0)) return toast(T('الكمية مطلوبة'), true);
    const mid = Number(mi || menu[0]?.id), item = Number(si || act[0]?.id);
    const keep = (groups[mid + '|' + (Number(sz) || 0)] || []).filter((r) => r.item_id !== item).map((r) => ({ item_id: r.item_id, qty: Number(r.qty) }));
    run(setRecipe(mid, sz ? Number(sz) : null, [...keep, { item_id: item, qty: v }]), T('اتحفظت الوصفة')).then(() => setQ(''));
  };
  return (
    <div>
      {Object.keys(groups).map((k) => { const [mid, s] = k.split('|').map(Number); const m = menu.find((x) => x.id === mid); const g = groups[k]; return (
        <div className="row" key={k}><div className="cur">{(m ? m.name : '?') + (s ? T(' · مقاس ') + s : T(' · كل المقاسات')) + ' ← ' + g.map((r) => { const it = items.find((i) => i.id === r.item_id); return fq(r.qty) + ' ' + (it ? it.unit + ' ' + it.name : '?'); }).join(' + ') + T(' · تكلفة ') + recipeCost(g, items) + ' ' + currency()}</div>
          <button className="btn small ghost danger" onClick={() => run(setRecipe(mid, s || null, []), T('اتحذفت'))}>{T('حذف')}</button></div>); })}
      {!rs.length && <div className="muted">{T('مفيش وصفات. اربط صنف المنيو بمكوناته من المخزون.')}</div>}
      {act.length > 0 && menu.length > 0 && <>
        <div className="row"><div className="cur">{T('وصفة لصنف من المنيو (بتتربط بالصنف نفسه، مش بالاسم)')}</div>
          <select className="mini-s" value={mi} onChange={(e) => { setMi(e.target.value); setSz(''); }}>{menu.map((m) => <option key={m.id} value={m.id}>{m.name + ' (' + m.prices.join('/') + ')'}</option>)}</select>
          <select className="mini-s" value={sz} onChange={(e) => setSz(e.target.value)}><option value="">{T('كل المقاسات')}</option>{cur && cur.prices.length > 1 && cur.prices.map((p, i) => <option key={i} value={i + 1}>{T('مقاس ') + (i + 1) + ' (' + p + ')'}</option>)}</select>
          <select className="mini-s" value={si} onChange={(e) => setSi(e.target.value)}>{act.map((i) => <option key={i.id} value={i.id}>{i.name + ' (' + i.unit + ')'}</option>)}</select>
          <input className="price-in" inputMode="decimal" placeholder={T('الكمية للوحدة')} value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn small" onClick={add}>{T('أضف مكون')}</button></div>
        <div className="row"><div className="cur">{T('تكلفة صنف بدون وصفة (جنيه للقطعة)')}</div>
          <select className="mini-s" value={mc} onChange={(e) => setMc(e.target.value)}>{menu.map((m) => <option key={m.id} value={m.id}>{m.name + (costs[m.id] != null ? ' · ' + costs[m.id] : '')}</option>)}</select>
          <input className="price-in" inputMode="decimal" placeholder={T('التكلفة')} value={cv} onChange={(e) => setCv(e.target.value)} />
          <button className="btn small" onClick={() => { const v = num(cv); if (!(v >= 0)) return toast(T('اكتب التكلفة'), true); run(setMenuCost(Number(mc || menu[0].id), v), T('اتحفظت التكلفة')); }}>{T('احفظ')}</button></div></>}
    </div>
  );
}


/** Opening balance / bulk entry: paste the whole stock list once, then consumption can be tracked. */
function BulkStock({ reload }: { reload: () => void }) {
  const { toast, can } = useAdmin();
  const [txt, setTxt] = useState(''); const [mode, setMode] = useState<'set' | 'add'>('set'); const [busy, setBusy] = useState(false);
  const { lines, bad } = parseBulk(txt);
  const go = async () => {
    if (!lines.length) return toast(T('الصق الأصناف الأول: اسم، كمية، وحدة، حد أدنى، تكلفة'), true);
    if (bad.length) return toast(T('سطور مش مفهومة: ') + bad.join(T('، ')), true);
    setBusy(true);
    try { const r = await bulkStock(lines, mode); toast(T('اتسجل ') + r.items + T(' صنف') + (mode === 'set' ? T(' كرصيد') : T(' وارد'))); setTxt(''); reload(); }
    catch (e: any) { toast(T('فشل: ') + (e.offline ? T('محتاج نت') : e.message), true); }
    setBusy(false);
  };
  return (
    <details className="adv">
      <summary>{T('إدخال البضاعة كلها مرة واحدة (رصيد افتتاحي)')}</summary>
      <p className="muted small-note">{T('سطر لكل صنف: الاسم، الكمية، الوحدة، الحد الأدنى، التكلفة. الوحدة والحد الأدنى والتكلفة اختيارية. تقدر تلصق من إكسل على طول.')}</p>
      <textarea rows={6} dir="auto" maxLength={8000} aria-label={T('أصناف المخزون بالجملة')} placeholder={T('لبن، 24، علبة، 6، 12\nسكر، 10، كيلو، 2، 40\nشاي، 5، علبة')} value={txt} onChange={(e) => setTxt(e.target.value)} />
      <div className="row">
        <select className="mini-s" aria-label={T('طريقة الإدخال')} value={mode} onChange={(e) => setMode(e.target.value as 'set' | 'add')}>
          <option value="set">{T('الكمية = الموجود فعلاً (اضبط الرصيد)')}</option>
          <option value="add">{T('ضيف على الرصيد اللي موجود (وارد)')}</option>
        </select>
        <button className="btn small" disabled={busy || !can('stock_move')} onClick={go}>{T('سجّل')}</button>
      </div>
      <div className="muted small-note">{lines.length ? T('جاهز: ') + lines.length + T(' صنف') + (bad.length ? T(' · سطور فيها مشكلة: ') + bad.join(T('، ')) : '') : T('مفيش سطور لحد دلوقتي')}</div>
    </details>
  );
}

export function InventoryTab() {
  const { role, toast, can } = useAdmin(); const admin = role === 'admin'; const canEdit = admin || can('stock_edit'); const seeLog = admin || can('stock_reports');
  const [items, setItems] = useState<StockItem[] | null>(null); const [menu, setMenu] = useState<Menu[]>([]); const [moves, setMoves] = useState<Move[]>([]); const [counts, setCounts] = useState<CountRow[]>([]);
  const reload = useCallback(() => {
    listStock().then((r) => setItems(r || [])).catch((e) => toast(T('تعذر التحميل: ') + e.message, true));
    if (seeLog) { loadMoves().then((m) => setMoves(m || [])).catch(() => {}); loadCountRows().then((c) => setCounts(c || [])).catch(() => {}); }
  }, [seeLog, toast]);
  useEffect(() => { reload(); if (admin) loadMenuLite().then((m) => setMenu(m || [])).catch(() => {}); }, [reload, admin]);
  if (!items) return <div className="muted">{T('بيحمّل...')}</div>;
  const act = items.filter((i) => i.active), low = lowItems(items);
  return (
    <div>
      <div className="ops-sec"><h3>{T('المخزون')}</h3>
        {low.length > 0 && <div className="bill-row total">{T('⚠ تحت الحد الأدنى: ') + low.map((i) => i.name + (admin ? ' (' + fq(i.qty) + ' ' + i.unit + ')' : '')).join(T('، '))}</div>}
        {act.map((i) => <ItemRow key={i.id + ':' + i.qty + i.name} i={i} admin={admin} canEdit={canEdit} reload={reload} />)}
        {!act.length && <div className="muted">{T('مفيش أصناف مخزون لسه')}</div>}
        {admin && act.length > 0 && <div className="cur">{T('قيمة المخزون بالتكلفة: ') + stockValue(items) + ' ' + currency()}</div>}
        {canEdit && <NewItem reload={reload} admin={admin} />}
        <BulkStock reload={reload} />
        <Count items={act} admin={admin} reload={reload} />
      </div>
      {admin && <div className="ops-sec"><h3>{T('الوصفات والتكلفة (خصم تلقائي عند البيع)')}</h3><Recipes items={items} menu={menu} /></div>}
      {seeLog && <div className="ops-sec"><h3>{T('سجل الحركات وفروق الجرد')}</h3>
        {counts.filter((c) => Number(c.diff) !== 0).slice(0, 20).map((c) => { const i = items.find((x) => x.id === c.item_id); return <div className="cur" key={'c' + c.id}>{new Date(c.at).toLocaleString(locale()) + T(' · جرد · ') + (i?.name || '?') + T(' · المتوقع ') + fq(c.expected) + T(' · الفعلي ') + fq(c.actual) + T(' · فرق ') + (Number(c.diff) > 0 ? '+' : '') + fq(c.diff)}</div>; })}
        {moves.map((m) => { const i = items.find((x) => x.id === m.item_id); return <div className="cur" key={m.id}>{new Date(m.at).toLocaleString(locale()) + ' · ' + (MOVE_KIND[m.kind] || m.kind) + ' · ' + (i?.name || '?') + ' ' + (Number(m.delta) > 0 ? '+' : '') + fq(m.delta) + ' ' + (i?.unit || '') + (m.note ? ' · ' + m.note : '')}</div>; })}
        {!moves.length && <div className="muted">{T('مفيش حركات')}</div>}
        {moves.length > 0 && <button className="btn small ghost" onClick={() => downloadCsv('stock-moves.csv', [[T('الوقت'), T('النوع'), T('الصنف'), T('الكمية'), T('بواسطة'), T('ملاحظة')], ...moves.map((m) => [m.at, MOVE_KIND[m.kind] || m.kind, items.find((x) => x.id === m.item_id)?.name, m.delta, m.actor, m.note])])}>{T('تصدير CSV')}</button>}
      </div>}
    </div>
  );
}
