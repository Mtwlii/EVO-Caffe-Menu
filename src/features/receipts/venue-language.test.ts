import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { saleReceipt, sessionReceipt } from '@/features/receipt-history/lib/history';
import { setDeviceLang, setVenueLang, DV } from '@/shared/i18n';

const fmt = () => 'T';
const sale = { id: 7, at: '2026-11-01T10:00:00Z', kind: 'takeaway', label: '', total: 18, sale_items: [{ name: 'شاي', qty: 2, price: 10 }] } as const;
const ses = { id: 'a', room_id: 1, started_at: '2026-11-01T10:00:00Z', ended_at: '2026-11-01T11:00:00Z', amount: 40, time_amount: 30, items_amount: 10 };
const seg = [{ id: 1, session_id: 'a', controllers: 2, started_at: '2026-11-01T10:00:00Z', ended_at: '2026-11-01T11:00:00Z' }];
const dump = (x: unknown) => JSON.stringify(x);

test('receipts follow the venue language, never the device language', () => {
  setVenueLang('ar'); setDeviceLang('en', false);
  const a = dump(saleReceipt(sale as never, 'تيك أواي', fmt)) + dump(sessionReceipt(ses as never, 'غرفة 1', 'PS5', seg as never, [{ session_id: 'a', name: 'ماء', price: 10, qty: 1 }] as never, (c) => DV(c === 2 ? 'فردي' : 'زوجي'), fmt));
  assert.ok(a.includes('جنيه'));
  assert.ok(!/EGP|Total|From|Single|So far/.test(a), a);
  setVenueLang('en'); setDeviceLang('ar', false);
  const b = dump(saleReceipt(sale as never, 'Takeaway', fmt));
  assert.ok(b.includes('EGP') && b.includes('Total') && !/جنيه|الإجمالي/.test(b), b);
  setVenueLang('ar'); setDeviceLang(null, false);
});

test('receipt-building code uses venue helpers only (TV / currencyV / DV)', () => {
  const files = ['rooms-sessions/components/RoomCard.tsx', 'table-tabs/components/TablesTab.tsx', 'orders-board/components/OrdersTab.tsx', 'receipt-history/lib/history.ts', 'quick-sale/components/QuickSaleTab.tsx', 'shifts/components/ShiftReportModal.tsx'];
  const bad: string[] = [];
  for (const f of files) readFileSync('src/features/' + f, 'utf8').split('\n').forEach((l, i) => {
    if (/meta:|tt\.push|totals\.push|lines\.push|const tt:|const totals:|setRc\(|setReceipt\(/.test(l) && (/\bT\(/.test(l) || /\bcurrency\(\)/.test(l))) bad.push(f + ':' + (i + 1));
  });
  assert.deepEqual(bad, []);
});

import { EN } from '@/shared/i18n/en';
import { DATA } from '@/shared/i18n/en/data';
test('no English text contains Arabic letters (no mixed strings)', () => {
  const bad = [...Object.entries(EN), ...Object.entries(DATA)].filter(([k, v]) => /[\u0600-\u06FF]/.test(v) && !/^(العربية)$/.test(k)).map(([k]) => k);
  assert.deepEqual(bad, []);
});
test('default footer and subtitle read in the venue language', () => {
  setVenueLang('en'); assert.equal(DV('شكراً لزيارتكم'), 'Thank you for visiting'); assert.equal(DV('Thank you'), 'Thank you');
  setVenueLang('ar'); assert.equal(DV('شكراً لزيارتكم'), 'شكراً لزيارتكم');
});
