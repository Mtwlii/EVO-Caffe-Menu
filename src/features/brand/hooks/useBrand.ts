'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { DEFAULT_BRAND, getBrand, subscribeBrand, type Brand } from '../lib/brand';
import { syncPublicConfig } from '../services/publicConfig';
/** Brand for public pages. First render uses the defaults (same as the server), then the cached/fresh config swaps in. */
export function useBrand(): Brand {
  useEffect(() => { syncPublicConfig(); }, []);
  return useSyncExternalStore(subscribeBrand, getBrand, () => DEFAULT_BRAND);
}
