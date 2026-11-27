/** Offline queue. Every item is one RPC call that failed because there was no network. The DB functions take an op id (p_op), so replaying is safe. */
export interface QItem { rpc: string; args: Record<string, unknown>; label: string; at: number }
export interface Conflict { what: string; err: string; at: number }
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const Q = 'evo-queue', C = 'evo-conflicts';
const read = <T,>(s: Store, k: string): T[] => { try { const v = JSON.parse(s.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

export function createQueue(store: Store, call: (rpc: string, args: Record<string, unknown>) => Promise<unknown>, onChange: () => void = () => {}) {
  const write = (k: string, v: unknown[]) => { try { store.setItem(k, JSON.stringify(v)); } catch {} onChange(); };
  let flushing = false;
  return {
    list: () => read<QItem>(store, Q),
    conflicts: () => read<Conflict>(store, C),
    clearConflicts: () => { store.removeItem(C); onChange(); },
    enqueue(it: Omit<QItem, 'at'> & { at?: number }) { write(Q, [...read<QItem>(store, Q), { ...it, at: it.at || Date.now() }]); },
    /** Replays in order. Stops quietly when the network is still down. A refusal from the server (session closed elsewhere, shift closed, permission off) is dropped from the queue and kept as a visible conflict, never retried forever. */
    async flush(): Promise<{ done: number; conflicts: number; offline: boolean }> {
      if (flushing) return { done: 0, conflicts: 0, offline: false };
      flushing = true; let done = 0, conflicts = 0, offline = false;
      try {
        for (;;) {
          const q = read<QItem>(store, Q); if (!q.length) break;
          const it = q[0];
          try { await call(it.rpc, it.args); write(Q, q.slice(1)); done++; }
          catch (e: any) {
            if (e && e.offline) { offline = true; break; }
            write(Q, q.slice(1)); write(C, [...read<Conflict>(store, C), { what: it.label, err: String(e?.message || e), at: it.at }].slice(-30)); conflicts++;
          }
        }
      } finally { flushing = false; }
      return { done, conflicts, offline };
    },
  };
}
