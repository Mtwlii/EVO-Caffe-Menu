'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '@/shared/lib/supabase';
import { EMPTY_BUSY, busyCount, busyLabel, type Busy } from '../lib/busy';
import { T } from '@/shared/i18n';

interface Ctx { busy: Busy; reload: () => void; loaded: boolean }
const BusyContext = createContext<Ctx>({ busy: EMPTY_BUSY, reload: () => {}, loaded: false });
export const useBusy = () => useContext(BusyContext);

/** Live busy state: open table tickets and open room sessions. Refreshes on every write (evo:changed), on tab change and every 15 s. Read-only. */
export function BusyProvider({ children, tab, enabled = true }: { children: React.ReactNode; tab: string; enabled?: boolean }) {
  const [busy, setBusy] = useState<Busy>(EMPTY_BUSY); const [loaded, setLoaded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const load = useCallback(() => {
    if (!enabled) return; // no session yet (login screen): anon reads would only return 401
    Promise.all([
      api<{ table_no: number }[]>('/rest/v1/table_tabs?closed_at=is.null&select=table_no&order=table_no'),
      api<{ room_id: number; carried_over?: boolean }[]>('/rest/v1/room_sessions?ended_at=is.null&select=room_id,carried_over'),
      api<{ id: number; name: string }[]>('/rest/v1/rooms?select=id,name&order=sort,id'),
    ]).then(([t, s, r]) => {
      const nm = new Map((r || []).map((x) => [x.id, x.name]));
      setBusy({ tables: (t || []).map((x) => x.table_no), rooms: (s || []).map((x) => ({ id: x.room_id, name: nm.get(x.room_id) || T('غرفة ') + x.room_id, carried: !!x.carried_over })) }); setLoaded(true);
    }).catch(() => {});
  }, [enabled]);
  const reload = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(load, 300); }, [load]);
  useEffect(() => { load(); const i = setInterval(load, 15000); window.addEventListener('evo:changed', reload); return () => { clearInterval(i); window.removeEventListener('evo:changed', reload); }; }, [load, reload]);
  useEffect(reload, [tab, enabled, reload]);
  return <BusyContext.Provider value={{ busy, reload, loaded }}>{children}</BusyContext.Provider>;
}

/** Header badge visible from every tab: red when something is busy. */
export function BusyBadge() {
  const { busy, loaded } = useBusy();
  if (!loaded) return null;
  const n = busyCount(busy);
  const tip = n ? T('ترابيزات: ') + (busy.tables.join(T('، ')) || '—') + T(' · غرف: ') + (busy.rooms.map((r) => r.name).join(T('، ')) || '—') : T('مفيش حاجة مفتوحة');
  return <span className={'busy-badge' + (n ? ' on' : '')} title={tip} role="status" aria-label={busyLabel(busy)}><i className="busy-dot" />{busyLabel(busy)}</span>;
}
