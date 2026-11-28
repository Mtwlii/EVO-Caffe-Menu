'use client';
import { useCallback, useEffect, useState } from 'react';
import { setCurrency, setLocale } from '@/shared/lib/format';
import { AccountTab, LoginForm, fetchRole, hasSession, signOut, type Role } from '@/features/auth';
import { SettingsTab, applyTheme, loadConfig, permOn, mergeConfig, type AppConfig } from '@/features/settings';
import { RoomsTab } from '@/features/rooms-sessions';
import { TablesTab } from '@/features/table-tabs';
import { useLabelSwap } from '../hooks/useLabelSwap';
import { AdminContext, type AdminCtx } from '../context';
import { QuickSaleTab } from '@/features/quick-sale';
import { OrdersTab } from '@/features/orders-board';
import { MenuEditorTab } from '@/features/menu-editor';
import { InventoryTab } from '@/features/inventory';
import { OpsTab } from '@/features/attendance-expenses';
import { ReportsTab } from '@/features/reports';
import { VenueTab } from '@/features/venue-admin';
import { HistoryTab } from '@/features/receipt-history';
import { ShiftReportTab } from '@/features/shift-report';
import { BusyBadge, BusyProvider } from '@/features/busy-status';
import { OfflineBanner } from '@/features/offline-queue';
import { StaffTab } from '@/features/staff';
import { isConfigured } from '@/shared/lib/supabase';
import { useToast } from '@/shared/ui/useToast';
import { T, D, DV, dirOf, getLang, setVenueLang } from '@/shared/i18n';
import { LangSwitch } from '@/shared/i18n/LangSwitch';

type TabId = 'menu' | 'rooms' | 'tables' | 'orders' | 'sale' | 'ops' | 'stock' | 'dash' | 'history' | 'shiftrep' | 'venue' | 'staff' | 'settings' | 'account';
const TABS: { id: TabId; label: string; admin?: boolean; perm?: string; soon?: string }[] = [
  { id: 'menu', label: T('المنيو'), perm: 'menu_edit' }, { id: 'rooms', label: T('غرف البلايستيشن') }, { id: 'tables', label: T('الترابيزات') }, { id: 'orders', label: T('الطلبات') },
  { id: 'sale', label: T('بيع سريع') }, { id: 'ops', label: T('الحضور والمالية') }, { id: 'stock', label: T('المخزون') },
  { id: 'dash', label: T('التقارير'), perm: 'reports_view' }, { id: 'history', label: T('سجل الإيصالات'), perm: 'reprint' }, { id: 'shiftrep', label: T('تقرير الوردية') }, { id: 'venue', label: T('الغرف والترابيزات'), admin: true }, { id: 'staff', label: T('الموظفين'), admin: true }, { id: 'settings', label: T('الإعدادات'), admin: true }, { id: 'account', label: T('حسابي') },
];

export function AdminShell() {
  const { toast, toastNode } = useToast();
  const [view, setView] = useState<'boot' | 'login' | 'app'>('boot');
  const [role, setRole] = useState<Role | null>(null);
  const [tab, setTab] = useState<TabId>('staff');
  const [rev, setRev] = useState(0);
  const [cfg, setCfgRaw] = useState<AppConfig>(mergeConfig(null));
  /** every config change also sets the shared currency word and display locale, so all screens and receipts follow it at once */
  const setCfg = useCallback((c: AppConfig) => { setCurrency(c.currency); setLocale(c.locale); if (typeof document !== 'undefined') { document.documentElement.dir = dirOf(getLang()); document.documentElement.lang = getLang(); } if (setVenueLang(c.lang) && typeof window !== 'undefined') window.location.reload(); setCfgRaw(c); }, []);

  const boot = useCallback(async () => {
    if (!hasSession()) return setView('login');
    try {
      const r = await fetchRole(); setCfg(await loadConfig()); setRole(r); setTab(r === 'admin' ? 'staff' : 'rooms'); setView('app');
    } catch (e: any) { if (e?.offline) toast(T('مفيش اتصال'), true); else signOut(); setView('login'); }
  }, [toast, setCfg]);
  useEffect(() => { boot(); }, [boot]);
  useEffect(() => { applyTheme(cfg.theme as any, 'admin'); document.title = cfg.brand.name + ' Admin'; }, [cfg]);
  useEffect(() => { document.body.classList.toggle('role-staff', role === 'staff'); document.body.classList.toggle('role-admin', role === 'admin'); }, [role]);

  const ctx: AdminCtx | null = role ? {
    role, cfg, toast, can: (p) => role === 'admin' || permOn(cfg.cashier_perms, p),
    typeLabel: (id) => cfg.room_types.find((x) => x.id === id)?.label || id, tierLabel: (c) => D((cfg.tiers as Record<string, string>)[String(c)] || String(c)), tierLabelV: (c) => DV((cfg.tiers as Record<string, string>)[String(c)] || String(c)), typeIds: cfg.room_types.map((x) => x.id),
  } : null;
  useLabelSwap(String(cfg.labels || ''), cfg.currency, view === 'app');
  const out = () => { signOut(); setRole(null); setView('login'); };
  const tabs = TABS.filter((t) => role === 'admin' || (!t.admin && (!t.perm || permOn(cfg.cashier_perms, t.perm))));
  const cur = TABS.find((t) => t.id === tab)!;
  return (
    <BusyProvider tab={tab} enabled={view === 'app'}>
      <header className="adm-head"><div className="adm-brand"><h1>{cfg.brand.name} <small>ADMIN{process.env.NEXT_PUBLIC_TRIAL === '1' ? T(' (نسخة تجريبية)') : ''}</small></h1></div><LangSwitch />{view === 'app' && <BusyBadge />}{view === 'app' && <button className="btn ghost" onClick={out}>{T('خروج')}</button>}</header>
      <main>
        {!isConfigured() && <section className="card"><h2>{T('الإعداد ناقص')}</h2><p>{T('NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_ANON_KEY مش متظبطين (شوف .env.example).')}</p></section>}
        {isConfigured() && view === 'login' && <LoginForm onDone={boot} />}
        {isConfigured() && view === 'app' && ctx && (
          <AdminContext.Provider value={ctx}>
          <OfflineBanner onFlushed={() => setRev((x) => x + 1)} />
          <section key={rev}>
            <div className="tabs">{tabs.map((t) => <button key={t.id} className={t.id === tab ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
            {tab === 'menu' && <MenuEditorTab />}
            {tab === 'stock' && <InventoryTab />}
            {tab === 'ops' && <OpsTab />}
            {tab === 'dash' && <ReportsTab />}
            {tab === 'history' && <HistoryTab />}
            {tab === 'shiftrep' && <ShiftReportTab />}
            {tab === 'venue' && <VenueTab />}
            {tab === 'rooms' && <RoomsTab />}
            {tab === 'tables' && <TablesTab />}
            {tab === 'sale' && <QuickSaleTab />}
            {tab === 'orders' && <OrdersTab />}
            {tab === 'staff' && <StaffTab toast={toast} />}
            {tab === 'settings' && <SettingsTab toast={toast} onSaved={setCfg} />}
            {tab === 'account' && <AccountTab toast={toast} />}
            {cur.soon && <div className="room"><div className="r-title">{cur.label}</div><p className="muted">{T('القسم ده لسه بيتبني في المرحلة')} {cur.soon}  {T('من الخطة.')}</p></div>}
          </section>
          </AdminContext.Provider>
        )}
      </main>
      {toastNode}
    </BusyProvider>
  );
}
