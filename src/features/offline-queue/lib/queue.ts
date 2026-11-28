/** Offline queue. Every item is one RPC call that failed because there was no network. The DB functions take an op id (p_op), so replaying is safe. */
export interface QItem { rpc: string; args: Record<string, unknown>; label: string; at: number; by?: string }
export interface Conflict { what: string; err: string; at: number }
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const Q = 'evo-queue', C = 'evo-conflicts';
const read = <T,>(s: Store, k: string): T[] => { try { const v = JSON.parse(s.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

/** Only these RPCs may ever be replayed from storage. A tampered queue entry naming any other function is refused. Every one takes an op id (p_op), so a replay is idempotent. */
export const REPLAYABLE = ['add_session_item', 'close_room_session', 'create_sale', 'log_expense', 'log_income', 'void_item'];
/** A queued write older than this is NOT replayed (it could land in a different shift): it becomes a visible conflict to re-enter by hand. */
export const MAX_AGE_MS = 12 * 3600 * 1000;
export interface QueueOpts { who?: () => string; allow?: string[]; maxAgeMs?: number; now?: () => number }

export function createQueue(store: Store, call: (rpc: string, args: Record<string, unknown>) => Promise<unknown>, onChange: () => void = () => {}, opts: QueueOpts = {}) {
  const now = opts.now || Date.now, maxAge = opts.maxAgeMs ?? MAX_AGE_MS;
  const write = (k: string, v: unknown[]) => { try { store.setItem(k, JSON.stringify(v)); } catch {} onChange(); };
  let flushing = false;
  return {
    list: () => read<QItem>(store, Q),
    conflicts: () => read<Conflict>(store, C),
    clearConflicts: () => { store.removeItem(C); onChange(); },
    enqueue(it: Omit<QItem, 'at' | 'by'> & { at?: number }) { write(Q, [...read<QItem>(store, Q), { ...it, at: it.at || now(), by: opts.who ? opts.who() : undefined }]); },
    /** Replays in order. Stops quietly when the network is still down. A refusal from the server (session closed elsewhere, shift closed, permission off) is dropped from the queue and kept as a visible conflict, never retried forever. */
    async flush(): Promise<{ done: number; conflicts: number; offline: boolean }> {
      if (flushing) return { done: 0, conflicts: 0, offline: false };
      flushing = true; let done = 0, conflicts = 0, offline = false;
      try {
        const me = opts.who ? opts.who() : '';
        for (;;) {
          const q = read<QItem>(store, Q); if (!q.length) break;
          // items queued by ANOTHER signed-in user wait for that user: they never run under someone else's permissions
          const idx = me ? q.findIndex((x) => !x.by || x.by === me) : 0; if (idx < 0) break;
          const it = q[idx]; const rest = [...q.slice(0, idx), ...q.slice(idx + 1)];
          const refuse = (!(opts.allow || REPLAYABLE).includes(it.rpc) ? 'not allowed to replay: ' + it.rpc : '') || (now() - it.at > maxAge ? 'too old, enter it again' : '');
          if (refuse) { write(Q, rest); write(C, [...read<Conflict>(store, C), { what: it.label, err: refuse, at: it.at }].slice(-30)); conflicts++; continue; }
          try { await call(it.rpc, it.args); write(Q, rest); done++; }
          catch (e: any) {
            if (e && e.offline) { offline = true; break; }
            write(Q, rest); write(C, [...read<Conflict>(store, C), { what: it.label, err: String(e?.message || e), at: it.at }].slice(-30)); conflicts++;
          }
        }
      } finally { flushing = false; }
      return { done, conflicts, offline };
    },
  };
}
