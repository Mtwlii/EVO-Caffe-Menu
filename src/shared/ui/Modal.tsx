'use client';
import { useEffect } from 'react';
import { T } from '@/shared/i18n';

/** Admin/cashier overlay: always has a visible close button (top corner, stays visible while the content scrolls), closes on Esc and on a tap outside the box.
 *  Every admin overlay goes through this so none can be opened without a way out. The box scrolls when its content is taller than the screen. */
export function Modal({ onClose, className = '', children }: { onClose: () => void; className?: string; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="bill-ov" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={'bill-box ' + className} role="dialog" aria-modal="true">
        <button type="button" className="modal-x" aria-label={T('إغلاق')} onClick={onClose}>×</button>
        {children}
      </div>
    </div>
  );
}
