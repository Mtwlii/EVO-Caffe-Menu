import assert from 'node:assert/strict';
import { createQueue } from './queue';
const mem = () => { const m: Record<string, string> = {}; return { getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => { m[k] = v; }, removeItem: (k: string) => { delete m[k]; } }; };
(async () => {
  const calls: string[] = []; let mode: 'ok' | 'off' | 'bad' = 'off';
  const q = createQueue(mem(), async (r) => { calls.push(r); if (mode === 'off') { const e: any = new Error('offline'); e.offline = true; throw e; } if (mode === 'bad' && r === 'b') throw new Error('session closed'); });
  q.enqueue({ rpc: 'a', args: {}, label: 'A' }); q.enqueue({ rpc: 'b', args: {}, label: 'B' }); q.enqueue({ rpc: 'c', args: {}, label: 'C' });
  let r = await q.flush(); assert.deepEqual(r, { done: 0, conflicts: 0, offline: true }); assert.equal(q.list().length, 3);
  mode = 'bad'; r = await q.flush();
  assert.deepEqual(r, { done: 2, conflicts: 1, offline: false }); assert.equal(q.list().length, 0);
  assert.equal(q.conflicts()[0].what, 'B'); assert.equal(q.conflicts()[0].err, 'session closed');
  assert.deepEqual(calls, ['a', 'a', 'b', 'c']); // order kept; a retried once after the offline stop
  q.clearConflicts(); assert.equal(q.conflicts().length, 0);
  console.log('offline queue ok');
})();
