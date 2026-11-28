import { getSession, rpc } from '@/shared/lib/supabase';
import { createQueue } from '../lib/queue';

const EVT = 'evo-queue-change';
const notify = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVT)); };
export const QUEUE_EVENT = EVT;
const dummy = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
export const queue = createQueue(typeof localStorage === 'undefined' ? dummy : localStorage, (fn, args) => rpc(fn, args), notify, { who: () => String(getSession()?.user?.email || '').toLowerCase() });

export type Queued = { queued: true };
/** Calls the RPC; when there is no network, stores it in the offline queue and returns { queued: true }. Other errors still throw. */
export async function callOrQueue<T>(fn: string, args: Record<string, unknown>, label: string): Promise<T | Queued> {
  try { return await rpc<T>(fn, args); }
  catch (e: any) { if (e && e.offline) { queue.enqueue({ rpc: fn, args, label }); return { queued: true }; } throw e; }
}
export const isQueued = (r: unknown): r is Queued => !!r && typeof r === 'object' && (r as Queued).queued === true;
