'use client';
import { useEffect, useMemo, useState } from 'react';
import { matches } from '../lib/normalize';
import { loadChoices, type Choice } from '../services/choices';

/** Staff add-order picker: search box + scrollable list of every drink (user request). Used under each room, on tables and in quick sale. */
export function DrinkPicker({ onPick, disabled, resetKey }: { onPick: (c: Choice, qty: number) => void; disabled?: boolean; resetKey?: unknown }) {
  const [all, setAll] = useState<Choice[]>([]);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Choice | null>(null);
  const [qty, setQty] = useState('1');
  useEffect(() => { loadChoices().then(setAll); }, []);
  useEffect(() => { setSel(null); setQ(''); setQty('1'); }, [resetKey]);
  const list = useMemo(() => all.filter((c) => matches(c.name + ' ' + c.category, q)), [all, q]);
  const add = () => { if (!sel) return; const n = Math.min(Math.max(parseInt(qty, 10) || 1, 1), 100); onPick(sel, n); setSel(null); setQty('1'); };
  return (
    <div className="picker">
      <input className="mini-in picker-q" type="search" placeholder="ابحث عن مشروب..." aria-label="بحث في المشروبات" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="picker-list" role="listbox" aria-label="المشروبات">
        {list.map((c) => (
          <button type="button" role="option" aria-selected={sel === c} key={c.category + c.name + c.price} className={'picker-item' + (sel === c ? ' on' : '')} onClick={() => setSel(c)}>
            <span>{c.name}</span><span className="muted">{c.price}</span>
          </button>))}
        {!list.length && <div className="muted picker-empty">مفيش نتيجة</div>}
      </div>
      <div className="r-add">
        <span className="picker-sel">{sel ? sel.name + ' — ' + sel.price : 'اختار صنف من القائمة'}</span>
        <input className="mini-in" inputMode="numeric" aria-label="العدد" value={qty} onChange={(e) => setQty(e.target.value)} />
        <button className="btn small" disabled={disabled || !sel} onClick={add}>ضيف</button>
      </div>
    </div>
  );
}
