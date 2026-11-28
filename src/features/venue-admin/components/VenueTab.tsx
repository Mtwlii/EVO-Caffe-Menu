'use client';
import { useCallback, useEffect, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { addTable, archiveTable, restoreTable, tableError, useDiningTables } from '@/features/tables';
import { createRoom, loadAllRooms, patchRoom, roomError, type VRoom } from '../services/venue';
import { T } from '@/shared/i18n';

/** Admin only: add, edit, archive and restore tables and rooms. Archive keeps every past receipt; a table or room with an open account cannot be archived. */
export function VenueTab() {
  const { toast, typeIds, typeLabel } = useAdmin();
  const dt = useDiningTables();
  const [rooms, setRooms] = useState<VRoom[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [newNo, setNewNo] = useState('');
  const [n, setN] = useState({ name: '', code: '', type: typeIds[0], vip: false });
  const [edit, setEdit] = useState<Record<number, Partial<VRoom>>>({});
  const reloadRooms = useCallback(() => { loadAllRooms().then(setRooms).catch((e) => toast(T('تعذر تحميل الغرف: ') + e.message, true)); }, [toast]);
  useEffect(reloadRooms, [reloadRooms]);
  const go = async (f: () => Promise<unknown>, ok: string, err: (e: any) => string) => {
    setBusy(true);
    try { await f(); toast(ok); dt.reload(); reloadRooms(); } catch (e: any) { toast(T('فشل: ') + err(e), true); }
    setBusy(false);
  };
  const tables = dt.all || [];
  const activeT = tables.filter((t) => t.active), archT = tables.filter((t) => !t.active);
  const activeR = (rooms || []).filter((r) => r.active), archR = (rooms || []).filter((r) => !r.active);
  return (
    <div>
      <div className="room ops-sec"><div className="r-title">{T('الترابيزات (') + activeT.length + T(' شغالة)')}</div>
        <div className="r-add">
          <input className="mini-in" inputMode="numeric" placeholder={T('الرقم (فاضي = التالي)')} aria-label={T('رقم الترابيزة')} value={newNo} onChange={(e) => setNewNo(e.target.value)} />
          <button className="btn small" disabled={busy} onClick={() => go(() => addTable(parseInt(newNo, 10) || undefined).then(() => setNewNo('')), T('الترابيزة اتضافت'), tableError)}>{T('أضف ترابيزة')}</button>
        </div>
        <div className="tbl-grid">{activeT.map((t) => (
          <button key={t.no} className="tbl-btn" disabled={busy} title={T('أرشفة')} onClick={() => confirm(T('أرشفة ترابيزة ') + t.no + T('؟ الإيصالات القديمة هتفضل زي ما هي.')) && go(() => archiveTable(t.no), T('ترابيزة ') + t.no + T(' اتأرشفت'), tableError)}>{t.no + ' ✕'}</button>))}</div>
        <div className="muted small-note">{T('دوس على رقم لأرشفته. مينفعش لو عليها حساب مفتوح.')}</div>
        {archT.length > 0 && (<><div className="name">{T('الأرشيف')}</div>
          <div className="tbl-grid">{archT.map((t) => <button key={t.no} className="tbl-btn" disabled={busy} onClick={() => go(() => restoreTable(t.no), T('ترابيزة ') + t.no + T(' رجعت'), tableError)}>{t.no + ' ↩'}</button>)}</div></>)}
      </div>
      <div className="room ops-sec"><div className="r-title">{T('الغرف (') + activeR.length + T(' شغالة)')}</div>
        <div className="r-add">
          <input className="mini-in wide" maxLength={40} placeholder={T('اسم الغرفة')} aria-label={T('اسم الغرفة الجديدة')} value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} />
          <input className="mini-in" maxLength={10} placeholder={T('الكود')} aria-label={T('كود الغرفة')} value={n.code} onChange={(e) => setN({ ...n, code: e.target.value })} />
          <select className="mini-s" aria-label={T('نوع الغرفة')} value={n.type} onChange={(e) => setN({ ...n, type: e.target.value })}>{typeIds.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</select>
          <label className="chk"><input type="checkbox" checked={n.vip} onChange={(e) => setN({ ...n, vip: e.target.checked })} />VIP</label>
          <button className="btn small" disabled={busy} onClick={() => { if (!n.name.trim()) return toast(T('اكتب اسم الغرفة'), true); go(() => createRoom({ name: n.name.trim(), code: n.code.trim() || null, room_type: n.type, vip: n.vip, sort: (rooms || []).length + 1 }).then(() => setN({ ...n, name: '', code: '' })), T('الغرفة اتضافت'), roomError); }}>{T('أضف غرفة')}</button>
        </div>
        {activeR.map((r) => { const e = { name: r.name, code: r.code || '', room_type: r.room_type, vip: r.vip, ...edit[r.id] }; const set = (p: Partial<VRoom>) => setEdit({ ...edit, [r.id]: { ...edit[r.id], ...p } });
          return (
            <div className="r-set" key={r.id}>
              <input className="mini-in wide" aria-label={T('اسم ') + r.name} value={e.name} onChange={(x) => set({ name: x.target.value })} />
              <input className="mini-in" aria-label={T('كود ') + r.name} value={e.code || ''} onChange={(x) => set({ code: x.target.value })} />
              <select className="mini-s" aria-label={T('نوع ') + r.name} value={e.room_type} onChange={(x) => set({ room_type: x.target.value })}>{typeIds.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</select>
              <label className="chk"><input type="checkbox" checked={!!e.vip} onChange={(x) => set({ vip: x.target.checked })} />VIP</label>
              <button className="btn small ghost" disabled={busy} onClick={() => go(() => patchRoom(r.id, { name: String(e.name).trim().slice(0, 40) || r.name, code: String(e.code || '').trim().slice(0, 10) || null, room_type: e.room_type, vip: !!e.vip }), T('اتحفظت: ') + r.name, roomError)}>{T('حفظ')}</button>
              <button className="btn small ghost danger" disabled={busy} onClick={() => confirm(T('أرشفة ') + r.name + T('؟ الإيصالات القديمة هتفضل زي ما هي.')) && go(() => patchRoom(r.id, { active: false }), r.name + T(' اتأرشفت'), roomError)}>{T('أرشفة')}</button>
            </div>); })}
        {archR.length > 0 && (<><div className="name">{T('الأرشيف')}</div>
          {archR.map((r) => <div className="row" key={r.id}><div className="cur">{r.name + ' · ' + typeLabel(r.room_type)}</div><button className="btn small ghost" disabled={busy} onClick={() => go(() => patchRoom(r.id, { active: true }), r.name + T(' رجعت'), roomError)}>{T('استرجاع')}</button></div>)}</>)}
        <div className="muted small-note">{T('أسعار الساعة (فردي / زوجي / VIP) من تبويب «غرف البلايستيشن». أنواع الغرف (فور / فايف أو أي نوع جديد) من الإعدادات.')}</div>
      </div>
    </div>
  );
}
