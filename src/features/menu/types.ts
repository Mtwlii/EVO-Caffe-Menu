export interface MenuItem { name: string; desc: string; prices: number[]; hl: boolean; oos?: boolean }
export interface MenuExtra { name: string; price: number }
export interface MenuSection { id: string; num: string; en: string; ar: string; items: MenuItem[]; extras: MenuExtra[] }
