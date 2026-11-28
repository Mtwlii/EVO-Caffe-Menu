/** Sliding-window limiter, per key and global. In-memory (one instance); the DB also caps order creation (migration 034), so this is the first, cheap layer.
 *  The key map is pruned and size-capped so a flood of fake IPs cannot grow memory. */
export function createLimiter(o: { max: number; windowMs?: number; globalMax?: number; maxKeys?: number }) {
  const win = o.windowMs ?? 60000, maxKeys = o.maxKeys ?? 5000, globalMax = o.globalMax ?? o.max * 10;
  const hits = new Map<string, number[]>(); let all: number[] = [];
  return {
    /** true = allowed (and counted). */
    take(key: string, now = Date.now()): boolean {
      all = all.filter((t) => now - t < win);
      if (all.length >= globalMax) return false;
      const recent = (hits.get(key) || []).filter((t) => now - t < win);
      if (recent.length >= o.max) { hits.set(key, recent); return false; }
      if (!hits.has(key) && hits.size >= maxKeys) {
        for (const [k, v] of hits) if (!v.some((t) => now - t < win)) hits.delete(k);
        if (hits.size >= maxKeys) return false;
      }
      recent.push(now); hits.set(key, recent); all.push(now); return true;
    },
    size: () => hits.size,
  };
}
/** Client address for rate limiting: the LAST x-forwarded-for entry (the one our own proxy appended; the first entries are client-controlled and spoofable). */
export const clientKey = (xff: string | null) => (xff || '').split(',').map((x) => x.trim()).filter(Boolean).pop() || 'direct';
