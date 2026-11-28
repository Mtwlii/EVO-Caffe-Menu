'use client';
import { getLang, setDeviceLang } from './index';

/** One tap switches this device between Arabic and English (remembered on the device, reloads to redraw everything). */
export function LangSwitch({ className = '' }: { className?: string }) {
  const en = getLang() === 'en';
  return <button type="button" className={'lang-switch ' + className} lang={en ? 'ar' : 'en'} aria-label={en ? 'العربية' : 'English'} onClick={() => setDeviceLang(en ? 'ar' : 'en')}>{en ? 'العربية' : 'English'}</button>;
}
