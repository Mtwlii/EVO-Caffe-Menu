'use client';
import { useCallback, useEffect, useState } from 'react';
import { ShiftBar } from '@/features/shifts';
import { useAdmin } from '@/features/admin-shell/context';
import { useQueue } from '@/features/offline-queue';
import { addRoom, loadRooms, type RoomsData } from '../services/rooms';
import { RatesEditor } from './RatesEditor';
import { RoomCard } from './RoomCard';
import { locale } from '@/shared/lib/format';

export function RoomsTab() {
  const { toast, typeIds, typeLabel } = useAdmin();
  const [d, setD] = useState<RoomsData | null>(null);
  const { items: queued } = useQueue();
  const [only, setOnly] = useState('');
  const [n, setN] = useState({ name: '', code: '', type: typeIds[0] });
  const reload = useCallback(() => { loadRooms().then(setD).catch((e) => toast('فشل تحميل الغرف: ' + (e.offline ? 'مفيش نت' : e.message), true)); }, [toast]);
  useEffect(reload, [reload]);
  if (!d) return <div className="muted">جاري التحميل...</div>;
  const closed = queued.filter((q) => q.rpc === 'close_room_session').map((q) => q.args.p_session_id); // closed offline: hide until sent
  const open = d.open.filter((x) => !closed.includes(x.id));
  const add = async () => {
    if (!n.name.trim()) return toast('اكتب اسم الغرفة', true);
    try { await addRoom({ name: n.name.trim(), code: n.code.trim() || null, room_type: n.type, sort: d.rooms.length + 1 }); toast('الغرفة اتضافت'); setN({ ...n, name: '', code: '' }); reload(); } catch (e: any) { toast('فشل الإضافة: ' + e.message, true); }
  };
  return (
    <div>
      <p className="muted">ابدأ جلسة لما الزبون يدخل، واقفلها لما يخلص. الحساب بالدقيقة على سعر الساعة.</p>
      {d.cachedAt && <p className="muted">{'أوفلاين: معروض من آخر نسخة محفوظة (' + new Date(d.cachedAt).toLocaleTimeString(locale()) + ')'}</p>}
      <ShiftBar shift={d.shift} past={d.past} reload={reload} />
      <RatesEditor rates={d.rates} reload={reload} />
      <div className="rep-seg r-types" role="tablist">
        <button className={'btn small ' + (only ? 'ghost' : '')} style={{ width: 'auto' }} onClick={() => setOnly('')}>{'الكل (' + d.rooms.length + ')'}</button>
        {typeIds.filter((t) => d.rooms.some((r) => (r.room_type || typeIds[0]) === t)).map((t) => {
          const rs = d.rooms.filter((r) => (r.room_type || typeIds[0]) === t); const busyN = rs.filter((r) => open.some((x) => x.room_id === r.id)).length;
          return <button key={t} className={'btn small ' + (only === t ? '' : 'ghost')} style={{ width: 'auto' }} onClick={() => setOnly(t)}>{typeLabel(t) + ' (' + busyN + '/' + rs.length + ')'}</button>;
        })}
      </div>
      {d.rooms.filter((r) => !only || (r.room_type || typeIds[0]) === only).map((r) => <RoomCard key={r.id + ':' + (open.find((x) => x.room_id === r.id)?.id || '')} room={r} ses={open.find((x) => x.room_id === r.id)} today={d.today?.[r.id] || 0} freeRooms={d.rooms.filter((x) => x.id !== r.id && !open.some((o) => o.room_id === x.id))} names={Object.fromEntries(d.rooms.map((x) => [x.id, x.name]))} segs={d.segs} items={d.items} rates={d.rates} reload={reload} />)}
      <div className="room adm-only">
        <div className="r-title">ضيف غرفة جديدة</div>
        <div className="r-add">
          <input className="mini-in wide" placeholder="اسم الغرفة" maxLength={40} value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} />
          <input className="mini-in" placeholder="الكود" maxLength={10} value={n.code} onChange={(e) => setN({ ...n, code: e.target.value })} />
          <select className="mini-s" value={n.type} onChange={(e) => setN({ ...n, type: e.target.value })}>{typeIds.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</select>
          <button className="btn small" onClick={add}>إضافة</button>
        </div>
      </div>
    </div>
  );
}
