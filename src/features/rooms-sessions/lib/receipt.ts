import { segRate, type Rates, type Segment } from './billing';
import { currencyV } from '@/shared/lib/format';
import { TV } from '@/shared/i18n';

export interface TimeGroup { room_id: number | null; room_type: string; controllers: number; vip: boolean; minutes: number; rate: number; amount: number }
export interface TimeBreakdown { groups: TimeGroup[]; minutes: number; amount: number }

/** Splits a session's time into one group per tier (فردي / زوجي / VIP), oldest first, using the same repricing
 *  rule as timeCostOf / the DB (a segment is billed at the next segment's tier when that switch repriced the past).
 *  Consecutive segments with the same tier merge (pauses do not create extra lines).
 *  `targetAmount` (the stored time_amount) makes the group amounts add up to the billed number exactly; if current
 *  rates differ from the ones used back then, line rates are derived from the amounts. */
export function timeBreakdown(segs: Segment[], type: string, rates: Rates, until: number, targetAmount?: number, totalMinutes?: number): TimeBreakdown {
  const desc = (segs || []).slice().sort((a, b) => b.id - a.id);
  const eff = new Map<number, { c: number; v: boolean }>();
  let ec = 0, ev = false, prevRp = false;
  desc.forEach((g, i) => { if (i === 0 || !prevRp) { ec = g.controllers; ev = !!g.vip; } eff.set(g.id, { c: ec, v: ev }); prevRp = !!g.reprices_prior; });
  const raw: { c: number; v: boolean; mins: number; amt: number; rid: number | null; ty: string; rate: number }[] = [];
  desc.slice().reverse().forEach((g) => {
    const e = eff.get(g.id)!;
    const end = g.ended_at ? new Date(g.ended_at).getTime() : until;
    const mins = Math.max(0, (end - new Date(g.started_at).getTime()) / 60000);
    const ty = g.room_type || type, rid = g.room_id ?? null;
    const rate = segRate(g, e.c, e.v, type, rates);
    const amt = (mins / 60) * rate;
    const last = raw[raw.length - 1];
    if (last && last.c === e.c && last.v === e.v && last.ty === ty && last.rid === rid && last.rate === rate) { last.mins += mins; last.amt += amt; } else raw.push({ c: e.c, v: e.v, mins, amt, rid, ty, rate });
  });
  let sumRaw = raw.reduce((a, x) => a + x.amt, 0);
  const target = targetAmount ?? Math.round(sumRaw);
  if (sumRaw === 0 && target > 0) { // no usable rates (changed/removed since): split the billed amount by time
    const tm = raw.reduce((a, x) => a + x.mins, 0);
    raw.forEach((x) => { x.amt = tm > 0 ? (x.mins / tm) * target : 0; }); sumRaw = target;
  }
  const scale = sumRaw > 0 ? target / sumRaw : 1;
  // The printed rate is the configured / frozen one. It is only derived from the amount when no rate exists at all (rate removed long ago).
  const groups: TimeGroup[] = raw.map((x) => ({ room_id: x.rid, room_type: x.ty, controllers: x.c, vip: x.v, minutes: Math.round(x.mins), amount: Math.round(x.amt * scale), rate: x.rate > 0 ? x.rate : x.mins > 0 ? Math.round(((x.amt * scale) / x.mins) * 60) : 0 }));
  const diff = target - groups.reduce((a, x) => a + x.amount, 0);
  if (groups.length && diff) groups[groups.length - 1].amount += diff;
  return { groups, minutes: totalMinutes ?? groups.reduce((a, x) => a + x.minutes, 0), amount: target };
}

/** Receipt rows for the time part: one row per tier (time, rate, amount); with 2+ tiers a total-time row follows. */
export function timeReceiptLines(b: TimeBreakdown, tier: (c: number) => string, place?: (g: TimeGroup) => string): [string, string][] {
  const moved = !!place && new Set(b.groups.map((g) => g.room_id + '|' + g.room_type)).size > 1; // after a room move: say which room each part was billed in
  const rows = b.groups.map((g) => [(moved ? place!(g) + ' · ' : '') + tier(g.controllers) + (g.vip ? ' · VIP' : '') + ' · ' + g.minutes + TV(' د × ') + g.rate + TV('/ساعة'), g.amount + ' ' + currencyV()] as [string, string]);
  if (b.groups.length > 1) rows.push([TV('إجمالي الوقت (') + b.minutes + TV(' دقيقة)'), b.amount + ' ' + currencyV()]);
  if (!b.groups.length) rows.push([TV('الوقت (') + b.minutes + TV(' دقيقة)'), b.amount + ' ' + currencyV()]);
  return rows;
}
