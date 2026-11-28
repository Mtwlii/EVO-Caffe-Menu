export function stamp(d: Date = new Date()): string {
  return d.toLocaleDateString('ar-EG') + ' ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
}

/** Receipt row label for an item: a manual charge ("إضافة: reason") prints as is, other items as "qty × name". */
export const itemLabel = (qty: number, name: string) => (qty === 1 && name.startsWith('إضافة: ') ? name : qty + ' × ' + name);
