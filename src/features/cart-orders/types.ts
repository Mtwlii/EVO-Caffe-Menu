export interface CartLine { name: string; price: number; note: string; qty: number }
export type Cart = Record<string, CartLine>;
export type PlaceType = 'طاولة' | 'غرفة';
export interface OrderInfo { type: PlaceType; num: string; who: string; note: string }
export const lineKey = (n: string, p: number, note: string) => `${n}|${p}|${note}`;
