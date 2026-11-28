'use client';
import { useEffect, useState } from 'react';
import { PRESETS, THEME_KEYS, applyTheme, isHex, type Theme } from '../lib/theme';
import { readFileAsDataUrl, toBwLogo } from '../lib/bwLogo';
import { PERMS, permOn } from '../lib/perms';
import { mergeConfig, textToShifts, textToTypes, typesToText, type AppConfig } from '../lib/config';
import { loadConfig, permHistory, saveCashierPerms, saveConfig } from '../services/settings';
import { safeImg, safeUrl } from '@/features/brand/lib/contact';
import { DEFAULT_CURRENCY, locale } from '@/shared/lib/format';
import { T } from '@/shared/i18n';

type Toast = (t: string, bad?: boolean) => void;
const CURS = ['جنيه', 'EGP', 'ج.م', 'ريال', 'درهم', 'دينار', 'USD', '$'];
const TZS = ['Africa/Cairo', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Kuwait', 'Asia/Amman', 'Europe/London', 'UTC'];
const SUBS = ['إيصال', 'فاتورة', 'حساب', 'Receipt'];
const LOCALES: [string, string][] = [['ar-EG', T('عربي (مصر) ١٢٣')], ['ar-SA', T('عربي (السعودية)')], ['ar-AE', T('عربي (الإمارات)')], ['ar-MA', T('عربي (المغرب) 123')], ['en-US', 'English (US) 123'], ['en-GB', 'English (UK) 123']];
const CONTACT_FIELDS: [keyof AppConfig['contact'], string, boolean?][] = [['address', T('العنوان')], ['hours', T('مواعيد العمل (عربي)')], ['hoursEn', 'Working hours (English)', true], ['phone', T('رقم التليفون (أرقام بس)'), true], ['whatsapp', T('رقم واتساب للطلبات (بكود الدولة، أرقام بس)'), true], ['map', T('رابط الخريطة (https)'), true], ['instagram', T('رابط انستجرام (https)'), true], ['facebook', T('رابط فيسبوك (https)'), true], ['tiktok', T('رابط تيك توك (https)'), true], ['tagline', T('سطر تحت اللوجو في الآخر')], ['footer', T('سطر الحقوق (فاضي = © اسم المكان)')], ['qr', T('صورة QR للمنيو (https أو /مسار)'), true]];
const FOOTS = ['شكراً لزيارتكم', 'نورتونا', 'نتمنى نشوفكم قريب', 'Thank you'];
const TIER_OPTS = ['فردي', 'زوجي', '2 يد', '4 يد', 'عادي', 'VIP'];

export function SettingsTab({ toast, onSaved }: { toast: Toast; onSaved?: (c: AppConfig) => void }) {
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [typesTxt, setTypesTxt] = useState(''); const [shiftsTxt, setShiftsTxt] = useState('');
  const [perms, setPerms] = useState<Record<string, boolean>>({});
  const [hist, setHist] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const loadHist = () => permHistory().then((rows) => setHist((rows || []).map((r) => {
    const f = r.detail.from || {}, t = r.detail.to || {}; const ch: string[] = [];
    PERMS.forEach(([k, label]) => { const a = permOn(f, k), b = permOn(t, k); if (a !== b) ch.push(label + (b ? ' ✓' : ' ✗')); });
    return new Date(r.at).toLocaleString(locale()) + ' · ' + String(r.actor).split('@')[0] + ' · ' + (ch.join(T('، ')) || T('بدون تغيير'));
  }))).catch(() => {});
  useEffect(() => { loadConfig().then((c) => { setCfg(c); setTypesTxt(typesToText(c.room_types)); setShiftsTxt(c.shifts.join('\n')); setPerms(c.cashier_perms); }); loadHist(); }, []);
  if (!cfg) return <div className="muted">{T('جاري التحميل...')}</div>;
  const set = (p: Partial<AppConfig>) => setCfg((c) => (c ? { ...c, ...p } : c));
  const setRc = (p: Partial<AppConfig['receipt']>) => setCfg((c) => (c ? { ...c, receipt: { ...c.receipt, ...p } } : c));

  const save = async () => {
    const types = textToTypes(typesTxt);
    if (!types.length) return toast(T('لازم نوع غرفة واحد على الأقل (مثال: vip|VIP)'), true);
    const logo = cfg.brand.logo_url.trim();
    if (/^https?:/.test(logo) && !/^https:/.test(logo)) return toast(T('رابط اللوجو لازم https'), true);
    for (const k of ['map', 'instagram', 'facebook', 'tiktok', 'qr'] as const) { const v = String(cfg.contact[k] || '').trim(); if (v && !(k === 'qr' ? safeImg(v) : safeUrl(v))) return toast(T('الرابط لازم يبدأ بـ https: ') + k, true); }
    if (cfg.cover_url.trim() && !safeImg(cfg.cover_url)) return toast(T('صورة الخلفية لازم https أو مسار جوه الموقع'), true);
    const value = mergeConfig({ ...cfg, brand: { name: cfg.brand.name.trim().slice(0, 40) || 'Cafe', logo_url: logo }, currency: cfg.currency.trim().slice(0, 12) || DEFAULT_CURRENCY, tz: cfg.tz.trim() || 'Africa/Cairo',
      day_start_hour: Math.max(0, Math.min(12, Number(cfg.day_start_hour) || 0)), expense_cap: Math.max(0, Math.min(100000, Number(cfg.expense_cap) || 0)),
      tiers: { '2': cfg.tiers['2'].trim().slice(0, 20) || 'فردي', '4': cfg.tiers['4'].trim().slice(0, 20) || 'زوجي' },
      receipt: { ...cfg.receipt, subtitle: cfg.receipt.subtitle.trim(), footer: cfg.receipt.footer.trim(), extra: cfg.receipt.extra.trim(), wa_thanks: String(cfg.receipt.wa_thanks ?? '').trim() }, room_types: types, shifts: textToShifts(shiftsTxt) }); // cashier_perms stay as saved: they change only through the audited set_cashier_perms path
    setBusy(true);
    try { await saveConfig(value); toast(T('الإعدادات اتحفظت')); onSaved?.(value); } catch (e: any) { toast(T('فشل الحفظ: ') + e.message, true); }
    setBusy(false);
  };
  const savePerms = async () => {
    setBusy(true);
    try { await saveCashierPerms(perms); set({ cashier_perms: perms }); toast(T('صلاحيات الكاشير اتحفظت')); loadHist(); } catch (e: any) { toast(T('فشل: ') + e.message, true); }
    setBusy(false);
  };
  const dl = (id: string, opts: string[]) => <datalist id={id}>{opts.map((o) => <option key={o} value={o} />)}</datalist>;
  return (
    <div className="room set-form">
      <div className="r-title">{T('الهوية والشكل')}</div>
      <label>{T('اسم المكان')} <input maxLength={40} value={cfg.brand.name} onChange={(e) => set({ brand: { ...cfg.brand, name: e.target.value } })} /></label>
      <label>{T('صورة خلفية المنيو (https أو /مسار، اختياري)')} <input dir="ltr" placeholder="https://..." value={cfg.cover_url} onChange={(e) => set({ cover_url: e.target.value })} /></label>
      <label>{T('رابط اللوجو (https، اختياري)')} <input dir="ltr" placeholder="https://..." value={cfg.brand.logo_url} onChange={(e) => set({ brand: { ...cfg.brand, logo_url: e.target.value } })} /></label>
      <label>{T('لو اتغيّر VIP أو فردي/زوجي أثناء الجلسة')} <select className="mini-s" value={cfg.reprice_elapsed ? 'all' : 'from_now'} onChange={(e) => set({ reprice_elapsed: e.target.value === 'all' })}><option value="all">{T('أعيد حساب الجلسة كلها')}</option><option value="from_now">{T('من الآن بس')}</option></select></label>
      <label>{T('لغة المكان (الإيصالات والتقارير وأول زيارة للمنيو)')} <select className="mini-s" value={cfg.lang} onChange={(e) => set({ lang: e.target.value as 'ar' | 'en' })}><option value="ar">العربية</option><option value="en">English</option></select></label>
      <label>{T('لغة رسائل التليجرام')} <select className="mini-s" value={cfg.tg_lang} onChange={(e) => set({ tg_lang: e.target.value as 'ar' | 'en' })}><option value="ar">العربية</option><option value="en">English</option></select></label>
      <p className="muted small-note">{T('كل شخص يختار لغته من زرار اللغة فوق على جهازه. الإعداد ده للغة الافتراضية والإيصالات ورسائل التليجرام.')}</p>
      <label>{T('لغة الأرقام والتواريخ')} <select className="mini-s" value={cfg.locale} onChange={(e) => set({ locale: e.target.value })}>{LOCALES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>{T('العملة')} <input className="mini-s" list="o-cur" value={cfg.currency} onChange={(e) => set({ currency: e.target.value })} /></label>
      <div className="set-colors">
        <label>{T('اسم الخيار الأول (2 يد)')} <input className="mini-s" list="o-tier" value={cfg.tiers['2']} onChange={(e) => set({ tiers: { ...cfg.tiers, '2': e.target.value } })} /></label>
        <label>{T('اسم الخيار التاني (4 يد)')} <input className="mini-s" list="o-tier" value={cfg.tiers['4']} onChange={(e) => set({ tiers: { ...cfg.tiers, '4': e.target.value } })} /></label>
      </div>
      <div className="r-title">{T('صفحة المنيو والتواصل (بتظهر للزبون)')}</div>
      {CONTACT_FIELDS.map(([k, lab, ltr]) => <label key={k}>{lab} <input dir={ltr ? 'ltr' : undefined} maxLength={k === 'address' || k === 'footer' ? 160 : 120} value={String(cfg.contact[k] ?? '')} onChange={(e) => set({ contact: { ...cfg.contact, [k]: e.target.value } })} /></label>)}
      <label className="chk"><input type="checkbox" checked={cfg.contact.autoOrder} onChange={(e) => set({ contact: { ...cfg.contact, autoOrder: e.target.checked } })} />  {T('الطلب من المنيو يتبعت تلقائي (تليجرام) والواتساب احتياطي')}</label>
      <div className="r-title">{T('الألوان')}</div>
      <div className="set-colors">
        {THEME_KEYS.map((k) => { const th = (cfg.theme || {}) as Theme; const lab = { primary: T('اللون الأساسي'), accent: T('لون التمييز'), bg: T('الخلفية'), surface: T('الكروت'), text: T('النص') }[k]; return <label key={k}>{lab} <input type="color" value={isHex(th[k]) ? (th[k] as string) : PRESETS[0][k]} onChange={(e) => { const nt = { ...th, ...Object.fromEntries(THEME_KEYS.map((x) => [x, th[x] || PRESETS[0][x]])), [k]: e.target.value }; set({ theme: nt }); applyTheme(nt, 'admin'); }} /></label>; })}
      </div>
      <div className="presets">
        <button type="button" className="preset" onClick={() => { set({ theme: {} }); applyTheme({}, 'admin'); toast(T('هترجع الألوان الأصلية (اضغط حفظ الإعدادات)')); }}>{T('الألوان الأصلية')}</button>
        {PRESETS.map((p) => <button type="button" key={p.n} className="preset" title={p.n} style={{ background: `linear-gradient(135deg,${p.bg} 0 50%,${p.primary} 50% 75%,${p.accent} 75%)` }} onClick={() => { const { n, ...th } = p; void n; set({ theme: th }); applyTheme(th, 'admin'); toast(T('اتختار: ') + p.n + T(' (اضغط حفظ)')); }}><span>{p.n}</span></button>)}
      </div>
      <div className="r-title">{T('الإيصال')}</div>
      <label>{T('عنوان فرعي')} <input className="mini-s" list="o-sub" value={cfg.receipt.subtitle} onChange={(e) => setRc({ subtitle: e.target.value })} /></label>
      <label>{T('سطر إضافي (عنوان / تليفون، اختياري)')} <input maxLength={80} placeholder={T('سيبه فاضي لو مش محتاجه')} value={cfg.receipt.extra} onChange={(e) => setRc({ extra: e.target.value })} /></label>
      <label>{T('رسالة الختام')} <input className="mini-s" list="o-foot" value={cfg.receipt.footer} onChange={(e) => setRc({ footer: e.target.value })} /></label>
      <label className="chk"><input type="checkbox" checked={cfg.receipt.wa_on !== false} onChange={(e) => setRc({ wa_on: e.target.checked })} />  {T('زر إرسال الحساب على واتساب بعد البيع (اختياري)')}</label>
      <label>{T('رسالة الواتساب الأخيرة')} <input className="mini-s" maxLength={80} placeholder={T('نورتنا، هستناك تنورنا تاني')} value={String(cfg.receipt.wa_thanks ?? '')} onChange={(e) => setRc({ wa_thanks: e.target.value })} /></label>
      <label className="chk"><input type="checkbox" checked={!!cfg.receipt.logo} onChange={(e) => setRc({ logo: e.target.checked && !!cfg.receipt.logo_img })} />  {T('لوجو على الإيصال وتقرير الوردية (أبيض وأسود)')}</label>
      {/^data:image\/png;base64,/.test(String(cfg.receipt.logo_img || '')) && <img alt="" src={String(cfg.receipt.logo_img)} style={{ background: '#fff', maxWidth: 200, maxHeight: 80, padding: 4, borderRadius: 6 }} />}
      <label>{T('رفع لوجو (PNG/JPG/SVG)')} <input type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const u = await toBwLogo(await readFileAsDataUrl(f)); setRc({ logo_img: u, logo: true }); toast(T('اللوجو اتجهز (اضغط حفظ)')); } catch (er: any) { toast(er.message, true); } }} /></label>
      <div><button type="button" className="btn ghost small" onClick={() => setRc({ logo: false, logo_img: '' })}>{T('شيل اللوجو')}</button></div>
      <label>{T('عرض ورق الطباعة')} <select value={String(cfg.receipt.width)} onChange={(e) => setRc({ width: Number(e.target.value) === 58 ? 58 : 80 })}><option value="80">{T('80 مم')}</option><option value="58">{T('58 مم')}</option></select></label>
      <div className="r-title">{T('التشغيل')}</div>
      <label>{T('أنواع الغرف (سطر لكل نوع: كود|الاسم)')} <textarea rows={3} dir="ltr" value={typesTxt} onChange={(e) => setTypesTxt(e.target.value)} /></label>
      <label>{T('الورديات (سطر لكل اسم)')} <textarea rows={3} value={shiftsTxt} onChange={(e) => setShiftsTxt(e.target.value)} /></label>
      <label>{T('المنطقة الزمنية للتقارير')} <input className="mini-s" list="o-tz" dir="ltr" value={cfg.tz} onChange={(e) => set({ tz: e.target.value })} /></label>
      <label>{T('اليوم التجاري يبدأ الساعة (0 إلى 12)')} <input type="number" min={0} max={12} className="mini-s" value={cfg.day_start_hour} onChange={(e) => set({ day_start_hour: Number(e.target.value) })} /></label>
      <label>{T('أقصى مبلغ مصروف للكاشير في المرة')} <input type="number" min={0} max={100000} className="mini-s" value={cfg.expense_cap} onChange={(e) => set({ expense_cap: Number(e.target.value) })} /></label>
      <details className="adv"><summary>{T('متقدم: تغيير نصوص في التطبيق (اختياري)')}</summary><label>{T('سطر: النص القديم=&gt;النص الجديد')}<textarea rows={3} maxLength={2000} value={String(cfg.labels || '')} onChange={(e) => set({ labels: e.target.value })} /></label></details>
      <p className="muted small-note">{T('توكن التليجرام في إعدادات الاستضافة مش هنا.')}</p>
      <button className="btn" disabled={busy} onClick={save}>{T('حفظ الإعدادات')}</button>

      <div className="r-title" style={{ marginTop: 18 }}>{T('صلاحيات الكاشير')}</div>
      <p className="muted">{T('اقفل أو افتح كل إجراء للكاشير. الأدمن دايماً مسموح له.')}</p>
      <div className="perms">{PERMS.map(([k, label]) => (
        <label className="chk perm-row" key={k}><input type="checkbox" checked={permOn(perms, k)} onChange={(e) => setPerms({ ...perms, [k]: e.target.checked })} />{label}</label>))}</div>
      <button className="btn small" disabled={busy} onClick={savePerms}>{T('حفظ الصلاحيات')}</button>
      <div className="perm-hist">{hist.map((h, i) => <div className="cur" key={i}>{h}</div>)}</div>
      {dl('o-cur', CURS)}{dl('o-tier', TIER_OPTS)}{dl('o-sub', SUBS)}{dl('o-foot', FOOTS)}{dl('o-tz', TZS)}
    </div>
  );
}
