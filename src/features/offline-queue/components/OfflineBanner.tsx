'use client';
import { useState } from 'react';
import { BillModal } from '@/features/receipts';
import { stamp } from '@/features/receipts';
import { useQueue } from '../hooks/useQueue';
import { queue } from '../services/queue';
import { T } from '@/shared/i18n';

export function OfflineBanner({ onFlushed }: { onFlushed?: () => void }) {
  const { items, conflicts, offline } = useQueue(onFlushed);
  const [open, setOpen] = useState(false);
  if (!offline && !items.length && !conflicts.length) return null;
  return (
    <div className="off-banner" role="status">
      <div className="ob-t">{offline ? T('مفيش نت. العمليات بتتحفظ على الجهاز') + (items.length ? ' · ' + items.length + T(' عملية مستنية تتسجّل') : '') + '.' : items.length ? items.length + T(' عملية اتعملت أوفلاين وبتتسجّل دلوقتي...') : ''}</div>
      {conflicts.length > 0 && <button className="btn small warn" onClick={() => setOpen(true)}>{conflicts.length + T(' عملية اتعارضت. اضغط للمراجعة')}</button>}
      {open && <BillModal title={T('عمليات مش اتسجلت (تعارض)')} lines={conflicts.map((c) => [stamp(new Date(c.at)) + ' · ' + c.what, c.err, 'sub'] as [string, string, 'sub'])} onClose={() => setOpen(false)} extra={<button className="btn ghost" onClick={() => { queue.clearConflicts(); setOpen(false); }}>{T('مسح القائمة')}</button>} />}
    </div>
  );
}
