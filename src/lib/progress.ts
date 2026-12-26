import type { GarageEntry, Tier } from './types.ts';

export const TIERS: Tier[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const TIER_POINTS: Record<Tier, number> = { common: 10, uncommon: 25, rare: 60, epic: 150, legendary: 400 };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Consecutive days with a scan, ending today (or yesterday, so a streak survives until midnight). */
export function streak(times: number[], now: Date): number {
  const days = new Set(times.map((t) => dayKey(new Date(t))));
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Points count each model once, so rescanning the same car does not farm score. */
export function points(entries: Pick<GarageEntry, 'modelId'>[], tierOf: (id: string) => Tier | undefined): number {
  return [...new Set(entries.map((e) => e.modelId))].reduce((sum, id) => {
    const t = tierOf(id);
    return sum + (t ? TIER_POINTS[t] : 0);
  }, 0);
}
