export const STEPS: [string, string, string][] = [['new', 'وصلنا طلبك', '📥'], ['accepted', 'الطلب اتقبل', '✔️'], ['preparing', 'بيتحضّر دلوقتي', '👨‍🍳'], ['ready', 'جاهز، استلم', '✅']];
/** Index of the current step, -1 when unknown. */
export const stepIndex = (status: string) => STEPS.findIndex((s) => s[0] === status);
/** Link params must look like a uuid + key before we call the DB. */
export const validLink = (id: string, key: string) => /^[0-9a-f-]{36}$/i.test(id) && /^[\w-]{8,128}$/.test(key);
