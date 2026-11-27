'use client';
import { useCallback, useEffect, useState } from 'react';
import { lineKey, type Cart, type OrderInfo } from '../types';

const EMPTY_INFO: OrderInfo = { type: 'طاولة', num: '', who: '', note: '' };

export function useCart() {
  const [cart, setCart] = useState<Cart>({});
  const [info, setInfoState] = useState<OrderInfo>(EMPTY_INFO);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { setCart(JSON.parse(localStorage.getItem('evo-cart2') || '{}')); } catch {}
    try { setInfoState({ ...EMPTY_INFO, ...JSON.parse(localStorage.getItem('evo-info') || '{}') }); } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem('evo-cart2', JSON.stringify(cart)); localStorage.setItem('evo-info', JSON.stringify(info)); } catch {}
  }, [cart, info, ready]);

  const add = useCallback((name: string, price: number, d: number, note = '') => {
    const n = note.trim(); const k = lineKey(name, price, n);
    setCart((c) => {
      const cur = c[k] ?? { name, price, note: n, qty: 0 };
      const qty = cur.qty + d; const next = { ...c };
      if (qty <= 0) delete next[k]; else next[k] = { ...cur, qty };
      return next;
    });
  }, []);
  const quickMinus = useCallback((name: string, price: number) => {
    setCart((c) => {
      const ks = Object.keys(c).filter((k) => c[k].name === name && c[k].price === price);
      if (!ks.length) return c;
      const k = ks[ks.length - 1]; const next = { ...c }; const qty = c[k].qty - 1;
      if (qty <= 0) delete next[k]; else next[k] = { ...c[k], qty };
      return next;
    });
  }, []);
  const setNote = useCallback((k: string, note: string) => {
    setCart((c) => {
      const l = c[k]; const nn = note.trim(); if (!l || nn === l.note) return c;
      const next = { ...c }; delete next[k]; const k2 = lineKey(l.name, l.price, nn);
      next[k2] = next[k2] ? { ...next[k2], qty: next[k2].qty + l.qty } : { ...l, note: nn };
      return next;
    });
  }, []);
  const qtyOf = (name: string, price: number) => Object.values(cart).reduce((a, l) => a + (l.name === name && l.price === price ? l.qty : 0), 0);
  const clear = useCallback(() => setCart({}), []);
  const setInfo = useCallback((p: Partial<OrderInfo>) => setInfoState((i) => ({ ...i, ...p })), []);
  return { cart, info, setInfo, add, quickMinus, setNote, qtyOf, clear };
}
