/** Status buttons under a group order message: callback_data is `s:<order id>:<edit key>:<a|p|r>`. */
export type OrderStatus = 'accepted' | 'preparing' | 'ready';
export const CODE_TO_STATUS: Record<string, OrderStatus> = { a: 'accepted', p: 'preparing', r: 'ready' };
export const STATUS_LABEL: Record<string, string> = { accepted: 'مقبول', preparing: 'بيتحضّر 👨‍🍳', ready: 'جاهز ✅' };

export interface StatusCallback { id: string; key: string; status: OrderStatus }

/** Returns the order and status carried by a callback, or null when it is not one of our status buttons. */
export function parseStatusCallback(data: unknown): StatusCallback | null {
  const s = String(data ?? '');
  if (!s.startsWith('s:') || s.length > 120) return null;
  const p = s.split(':');
  const id = (p[1] || '').trim(), key = (p[2] || '').trim(), status = CODE_TO_STATUS[(p[3] || '').trim()];
  if (!id || !key || !status) return null;
  return { id, key, status };
}

export const statusLine = (status: string) => 'الحالة: ' + (STATUS_LABEL[status] || status);

/** Replaces the existing "الحالة: ..." line in the group message, or adds one at the end. */
export function withStatusLine(text: string, status: string): string {
  const t = String(text ?? ''), line = statusLine(status);
  const hit = /(^|\n)الحالة: [^\n]*/;
  return hit.test(t) ? t.replace(hit, (_m, lead: string) => lead + line) : t.replace(/\s+$/, '') + '\n\n' + line;
}
