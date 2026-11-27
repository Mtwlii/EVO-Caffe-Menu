/** Arabic-insensitive text for search (same rules as live): drop diacritics/tatweel, unify أإآ, ة/ه, ى/ي. */
export function norm(t: string): string {
  return t
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .trim();
}
export const matches = (haystack: string, query: string) => {
  const q = norm(query);
  return !q || norm(haystack).includes(q);
};
