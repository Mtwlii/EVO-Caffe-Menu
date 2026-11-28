import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_TABLE_IDS, type DiningTable } from './types';
import { loadDiningTables } from './services';

/** Live tables list. `active` is what staff can pick today, `all` includes archived (for history). Falls back to the seed 1..15 until loaded or on error. */
export function useDiningTables() {
  const [all, setAll] = useState<DiningTable[] | null>(null);
  const reload = useCallback(() => { loadDiningTables().then((d) => setAll(d || [])).catch(() => {}); }, []);
  useEffect(reload, [reload]);
  const active = all ? all.filter((t) => t.active).map((t) => t.no) : DEFAULT_TABLE_IDS;
  return { all, active, loaded: all !== null, reload };
}
