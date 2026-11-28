'use client';
import { getLang } from '@/shared/i18n';
import { useEffect, useMemo, useState } from 'react';
import { matches } from '../lib/normalize';
import { loadChoices, type Choice } from '../services/choices';
import { T } from '@/shared/i18n';

/** Staff add-order picker: search box + scrollable list of every drink (user request). Used under each room, on tables and in quick sale.
 *  Tapping a drink opens its qty + "أضف" right under it, and the last add is confirmed above the list (visible add cue). */
export function DrinkPicker({ onPick, disabled, resetKey }: { onPick: (c: Choice, qty: number) => void; disabled?: boolean; resetKey?: unknown }) {
  const [all, setAll] = useState<Choice[]>([]);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Choice | null>(null);
  const [qty, setQty] = useState('1');
  const [last, setLast] = useState('');
  useEffect(() => { loadChoices().then(setAll); }, []);
  useEffect(() => { setSel(null); setQ(''); setQty('1'); }, [resetKey]);
  useEffect(() => { if (!last) return; const t = setTimeout(() => setLast(''), 4000); return () => clearTimeout(t); }, [last]);
  const list = useMemo(() => all.filter((c) => matches(c.name + ' ' + (c.en || '') + ' ' + c.category, q)), [all, q]);
  const add = (c: Choice) => {
    if (disabled) return;
    const n = Math.min(Math.max(parseInt(qty, 10) || 1, 1), 100);
    onPick(c, n);
    setLast(choiceLabel(c) + ' × ' + n + T(' اتضاف ✓'));
    setSel(null); setQty('1');
  };
  return (
    <div className="picker">
      <input className="mini-in picker-q" type="search" placeholder={T('ابحث عن مشروب...')} aria-label={T('بحث في المشروبات')} value={q} onChange={(e) => setQ(e.target.value)} />
      {last && <div className="picker-ok" role="status">{last}</div>}
      <div className="picker-list" role="listbox" aria-label={T('المشروبات')}>
        {list.map((c) => (
          <div key={c.category + c.name + c.price}>
            <button type="button" role="option" aria-selected={sel === c} className={'picker-item' + (sel === c ? ' on' : '')} onClick={() => setSel(sel === c ? null : c)}>
              <span>{choiceLabel(c)}</span><span className="muted">{c.price}</span>
            </button>
            {sel === c && (
              <div className="picker-add">
                <span className="muted">{choiceLabel(c)}</span>
                <input className="mini-in picker-qty" inputMode="numeric" aria-label={T('عدد ') + choiceLabel(c)} value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
                <button type="button" className="btn small" disabled={disabled} onClick={() => add(c)}>{T('أضف ✓')}</button>
              </div>)}
          </div>))}
        {!list.length && <div className="muted picker-empty">{T('مفيش نتيجة')}</div>}
      </div>
      <div className="muted small-note">{T('دوس على المشروب وهتلاقي زرار "أضف" تحته على طول')}</div>
    </div>
  );
}

const choiceLabel = (c: Choice) => (getLang() === 'en' && c.en) || c.name;
