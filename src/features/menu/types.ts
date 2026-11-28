/** name/desc are the canonical (data) text that orders, stock and sales key on. en/descEn are the optional English display text. */
export interface MenuItem { name: string; desc: string; prices: number[]; hl: boolean; oos?: boolean; en?: string; descEn?: string }
export interface MenuExtra { name: string; price: number; en?: string }
export interface MenuSection { id: string; num: string; en: string; ar: string; items: MenuItem[]; extras: MenuExtra[] }
