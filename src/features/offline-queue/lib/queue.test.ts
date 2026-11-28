import assert from 'node:assert/strict';
import { createQueue } from './queue';
const mem = () => { const m: Record<string, string> = {}; return { getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => { m[k] = v; }, removeItem: (k: string) => { delete m[k]; } }; };
(async () => {
  const calls: string[] = []; let mode: 'ok' | 'off' | 'bad' = 'off';
  const q = createQueue(mem(), async (r) => { calls.push(r); if (mode === 'off') { const e: any = new Error('offline'); e.offline = true; throw e; } if (mode === 'bad' && r === 'b') throw new Error('session closed'); }, () => {}, { allow: ['a', 'b', 'c'] });
  q.enqueue({ rpc: 'a', args: {}, label: 'A' }); q.enqueue({ rpc: 'b', args: {}, label: 'B' }); q.enqueue({ rpc: 'c', args: {}, label: 'C' });
  let r = await q.flush(); assert.deepEqual(r, { done: 0, conflicts: 0, offline: true }); assert.equal(q.list().length, 3);
  mode = 'bad'; r = await q.flush();
  assert.deepEqual(r, { done: 2, conflicts: 1, offline: false }); assert.equal(q.list().length, 0);
  assert.equal(q.conflicts()[0].what, 'B'); assert.equal(q.conflicts()[0].err, 'session closed');
  assert.deepEqual(calls, ['a', 'a', 'b', 'c']); // order kept; a retried once after the offline stop
  q.clearConflicts(); assert.equal(q.conflicts().length, 0);
  // hardening: replay only allowed RPCs, only for the user who queued them, never when too old
  const calls2: string[] = []; let user = 'a@x'; let t = 1000;
  const q2 = createQueue(mem(), async (r) => { calls2.push(r); }, () => {}, { who: () => user, now: () => t, maxAgeMs: 500, allow: ['ok1', 'ok2'] });
  q2.enqueue({ rpc: 'ok1', args: {}, label: 'mine' });
  user = 'b@x'; q2.enqueue({ rpc: 'ok2', args: {}, label: 'bs' });
  user = 'a@x'; q2.enqueue({ rpc: 'set_cashier_perms', args: { p: {} }, label: 'tampered' });
  const r2 = await q2.flush();
  assert.deepEqual(calls2, ['ok1']);                                   // b's item did not run under a's session
  assert.equal(r2.done, 1); assert.equal(r2.conflicts, 1); assert.match(q2.conflicts()[0].err, /not allowed to replay/);
  assert.equal(q2.list().length, 1); assert.equal(q2.list()[0].label, 'bs');
  user = 'b@x'; t = 5000; const r3 = await q2.flush();                   // b is back, but the item is stale
  assert.equal(r3.done, 0); assert.equal(r3.conflicts, 1); assert.match(q2.conflicts()[1].err, /too old/); assert.equal(q2.list().length, 0);
  console.log('offline queue ok');
})();
