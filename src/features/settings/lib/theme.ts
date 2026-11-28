import { T } from '@/shared/i18n';
export interface Theme { primary?: string; accent?: string; bg?: string; surface?: string; text?: string }
export const THEME_KEYS = ['primary', 'accent', 'bg', 'surface', 'text'] as const;
export const PRESETS: (Required<Theme> & { n: string })[] = [
  { n: T('نيلي (افتراضي)'), primary: '#22d3ee', accent: '#f472b6', bg: '#080c15', surface: '#121a2c', text: '#eaf0ff' },
  { n: T('دهبي'), primary: '#f5c800', accent: '#d9774a', bg: '#17100b', surface: '#221810', text: '#f7eddc' },
  { n: T('زمردي'), primary: '#34d399', accent: '#fbbf24', bg: '#06120e', surface: '#0e1f19', text: '#e9fff6' },
  { n: T('وردي'), primary: '#fb7185', accent: '#fbbf24', bg: '#140a0e', surface: '#22121a', text: '#fff1f4' },
  { n: T('بنفسجي'), primary: '#818cf8', accent: '#f472b6', bg: '#0b0b1a', surface: '#15152b', text: '#eef0ff' },
  { n: T('فاتح'), primary: '#0891b2', accent: '#f59e0b', bg: '#f1f5f9', surface: '#ffffff', text: '#0f172a' },
];
export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const ADMIN: Record<string, string> = { primary: '--a-cyan', accent: '--a-accent', bg: '--a-bg', surface: '--a-surface', text: '--a-text' };
const SITE: Record<string, string> = { primary: '--brand', accent: '--accent', bg: '--bg', surface: '--surface', text: '--text' };
/** CSS variables to set (value) or clear (null) for a theme. Same variable names as live (admin: --a-*, customer menu: --brand ...). */
export function themeVars(th: Theme | undefined, target: 'admin' | 'site'): Record<string, string | null> {
  const map = target === 'admin' ? ADMIN : SITE, out: Record<string, string | null> = {}, t = th || {};
  THEME_KEYS.forEach((k) => { out[map[k]] = isHex(t[k]) ? (t[k] as string) : null; });
  if (target === 'site') {
    const p = t.primary, s = t.surface, x = t.text;
    out['--brand-deep'] = isHex(p) ? `color-mix(in srgb, ${p} 82%, #000)` : null; out['--line-strong'] = isHex(p) ? `color-mix(in srgb, ${p} 35%, transparent)` : null;
    out['--surface-2'] = isHex(s) ? `color-mix(in srgb, ${s} 88%, #fff)` : null;
    out['--text-soft'] = isHex(x) ? `color-mix(in srgb, ${x} 72%, ${isHex(t.bg) ? t.bg : '#000'})` : null; out['--line'] = isHex(x) ? `color-mix(in srgb, ${x} 12%, transparent)` : null;
  }
  return out;
}
export function applyTheme(th: Theme | undefined, target: 'admin' | 'site') {
  if (typeof document === 'undefined') return;
  const r = document.documentElement.style, v = themeVars(th, target);
  Object.keys(v).forEach((k) => (v[k] ? r.setProperty(k, v[k] as string) : r.removeProperty(k)));
  const m = document.querySelector('meta[name=theme-color]'); if (m && isHex(th?.bg)) m.setAttribute('content', th!.bg as string);
}
