/** Arabic-Indic digits to ASCII. */
export const toAscii = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
/** "30/40" -> [30,40]. Each 1..2000, up to 4 sizes (same rule as live and the DB). */
export const parsePrices = (t: string): number[] => (toAscii(t).match(/\d+/g) || []).map(Number).filter((n) => n > 0 && n <= 2000).slice(0, 4);
export const validCatId = (id: string) => /^[a-z0-9_-]{1,40}$/.test(id);
