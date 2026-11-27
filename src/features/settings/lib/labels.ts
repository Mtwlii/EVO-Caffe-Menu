/** Text overrides (live: "labels" setting). One rule per line: old=>new. The currency word 'جنيه' is swapped for cfg.currency too. */
export function parseSwaps(labels: string, currency: string): [string, string][] {
  const out: [string, string][] = [];
  String(labels || '').split('\n').forEach((l) => { const i = l.indexOf('=>'); if (i > 0) out.push([l.slice(0, i).trim(), l.slice(i + 2).trim()]); });
  if (currency && currency !== 'جنيه') out.push(['جنيه', currency]);
  return out.filter((x) => x[0]);
}
export function swapText(t: string, swaps: [string, string][]): string {
  for (const [a, b] of swaps) if (t.indexOf(a) >= 0) t = t.split(a).join(b);
  return t;
}
