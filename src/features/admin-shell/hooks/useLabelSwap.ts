'use client';
import { useEffect } from 'react';
import { parseSwaps, swapText } from '@/features/settings/lib/labels';

/** Applies the admin's text overrides to everything shown in the admin page (text and placeholders). Observer is paused while we write, so a rule whose new text contains the old one cannot loop. */
export function useLabelSwap(labels: string, currency: string, active: boolean) {
  useEffect(() => {
    const swaps = parseSwaps(labels, currency);
    if (!active || !swaps.length) return;
    let obs: MutationObserver | null = null;
    const run = (root: Node) => {
      obs?.disconnect();
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n: Node | null;
      while ((n = w.nextNode())) { const v = swapText(n.nodeValue || '', swaps); if (v !== n.nodeValue) n.nodeValue = v; }
      if (root instanceof Element) root.querySelectorAll('[placeholder]').forEach((e) => { const p = e.getAttribute('placeholder') || '', v = swapText(p, swaps); if (v !== p) e.setAttribute('placeholder', v); });
      obs?.observe(document.body, { childList: true, subtree: true, characterData: true });
    };
    obs = new MutationObserver(() => run(document.body));
    run(document.body);
    return () => obs?.disconnect();
  }, [labels, currency, active]);
}
