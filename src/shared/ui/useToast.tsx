'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
export function useToast() {
  const [t, setT] = useState<{ text: string; bad: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = useCallback((text: string, bad = false) => { setT({ text, bad }); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setT(null), 2200); }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const node = t ? <div className={'toast' + (t.bad ? ' bad' : '')}>{t.text}</div> : null;
  return { toast, toastNode: node };
}
