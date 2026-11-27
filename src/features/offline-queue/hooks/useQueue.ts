'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Conflict, QItem } from '../lib/queue';
import { QUEUE_EVENT, queue } from '../services/queue';

/** Reactive view of the offline queue. Tries to send the queue when the browser comes back online and every 15 s while something is waiting. */
export function useQueue(onFlushed?: () => void) {
  const [state, setState] = useState<{ items: QItem[]; conflicts: Conflict[]; offline: boolean }>({ items: [], conflicts: [], offline: false });
  const sync = useCallback(() => setState((s) => ({ ...s, items: queue.list(), conflicts: queue.conflicts() })), []);
  const flush = useCallback(async () => {
    if (!queue.list().length) return;
    const r = await queue.flush(); setState((s) => ({ ...s, offline: r.offline })); if (r.done || r.conflicts) onFlushed?.();
  }, [onFlushed]);
  useEffect(() => {
    sync(); setState((s) => ({ ...s, offline: typeof navigator !== 'undefined' && !navigator.onLine }));
    const on = () => { setState((s) => ({ ...s, offline: false })); flush(); }, off = () => setState((s) => ({ ...s, offline: true }));
    window.addEventListener(QUEUE_EVENT, sync); window.addEventListener('online', on); window.addEventListener('offline', off);
    const t = setInterval(flush, 15000); flush();
    return () => { window.removeEventListener(QUEUE_EVENT, sync); window.removeEventListener('online', on); window.removeEventListener('offline', off); clearInterval(t); };
  }, [sync, flush]);
  return state;
}
