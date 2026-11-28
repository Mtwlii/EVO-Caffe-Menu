'use client';
import { useEffect, useState } from 'react';
import { useAdmin } from '@/features/admin-shell/context';
import { auditText, AUDIT_AR } from '../lib/audit';
import { loadAudit, type AuditRow } from '../services/shifts';
import { locale } from '@/shared/lib/format';
import { T } from '@/shared/i18n';
import { Modal } from '@/shared/ui/Modal';

export function AuditModal({ onClose }: { onClose: () => void }) {
  const { tierLabel, toast } = useAdmin();
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  useEffect(() => { loadAudit().then(setRows).catch((e) => { toast(T('فشل تحميل السجل: ') + e.message, true); onClose(); }); }, [toast, onClose]);
  return (
    <Modal onClose={onClose} className="audit-box">
      <h3>{T('سجل العمليات')}</h3>
      {rows && !rows.length && <div className="muted">{T('مفيش عمليات متسجلة')}</div>}
      {(rows || []).map((a, i) => (
        <div className="audit-row" key={i}>
          <span className="a-t">{new Date(a.at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}</span>
          <span className="a-r">{(a.room_name || '') + ' · ' + (AUDIT_AR[a.action] || a.action)}</span>
          <span className="a-d">{auditText(a, tierLabel) + (a.actor && a.actor !== 'system' ? ' · ' + a.actor.split('@')[0] : '')}</span>
        </div>))}
      <button className="btn" onClick={onClose}>{T('تم')}</button>
    </Modal>
  );
}
