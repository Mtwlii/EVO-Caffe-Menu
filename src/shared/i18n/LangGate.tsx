'use client';
import { useEffect, useState } from 'react';
import { dirOf, getLang } from './index';

/** Renders the page only after the browser knows this device's language, so the server (always Arabic) and the client never disagree on text. */
export function LangGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { const l = getLang(); document.documentElement.lang = l; document.documentElement.dir = dirOf(l); setReady(true); }, []);
  return ready ? <>{children}</> : null;
}
