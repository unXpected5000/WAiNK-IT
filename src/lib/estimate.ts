// Heuristic price estimates. Everything here returns a range and must be shown as an estimate.
import type { CarModel, Variant } from './types.ts';

export type Range = [low: number, high: number];

const roundTo = (n: number, step: number) => Math.round(n / step) * step;
const tidy = ([lo, hi]: Range): Range => {
  const step = hi > 5e6 ? 50_000 : hi > 5e5 ? 10_000 : 5_000;
  return [roundTo(lo, step), roundTo(hi, step)];
};

export function priceSpan(prices: (number | undefined)[]): Range | null {
  const known = prices.filter((p): p is number => p !== undefined);
  return known.length ? [Math.min(...known), Math.max(...known)] : null;
}

/**
 * Maharashtra road tax as a [low, high] share of ex-showroom, including the 2% cess.
 * Anchored on the three Maharashtra rows of CarUnbox road-tax-by-state.csv
 * (petrol 8 lakh: 11.22%, diesel 14 lakh: 14.28%, EV 14 lakh: 0%).
 * Other slabs are approximations, so they carry a wider band.
 */
export function roadTaxRate(fuel: string | undefined, price: number): Range {
  if (fuel === 'electric') return price > 3e6 ? [0, 0.062] : [0, 0];
  const slab = price < 1e6 ? 0 : price < 2e6 ? 1 : 2;
  if (fuel === 'diesel') return ([[0.13, 0.134], [0.14, 0.145], [0.15, 0.155]] as Range[])[slab]!;
  if (fuel === 'cng') return ([[0.07, 0.085], [0.08, 0.095], [0.09, 0.105]] as Range[])[slab]!;
  return ([[0.11, 0.114], [0.12, 0.125], [0.13, 0.135]] as Range[])[slab]!;
}

/** On-road = ex-showroom + road tax + registration + first-year insurance + 1% TCS above 10 lakh. */
export function onRoadEstimate(price: number, fuel?: string): Range {
  const [taxLo, taxHi] = roadTaxRate(fuel, price);
  const tcs = price > 1e6 ? 0.01 : 0;
  return tidy([price * (1 + taxLo + 0.035 + tcs) + 600, price * (1 + taxHi + 0.058 + tcs) + 1500]);
}

// Share of ex-showroom kept at each age (docs/VEHICLE_DATA.md, depreciation-curve-v1).
const CURVE: [age: number, lo: number, hi: number][] = [[0, 0.85, 0.95], [1, 0.72, 0.82], [3, 0.58, 0.68], [5, 0.45, 0.55]];

export function usedShare(age: number, fuel?: string): Range {
  let lo: number, hi: number;
  if (age >= 5) {
    // Beyond the anchored data: lose 10-15% a year, so the band keeps widening.
    lo = 0.45 * 0.85 ** (age - 5);
    hi = 0.55 * 0.9 ** (age - 5);
  } else {
    const i = CURVE.findIndex(([a]) => a > age);
    const [a0, l0, h0] = CURVE[i - 1]!;
    const [a1, l1, h1] = CURVE[i]!;
    const t = (age - a0) / (a1 - a0);
    lo = l0 + (l1 - l0) * t;
    hi = h0 + (h1 - h0) * t;
  }
  return fuel === 'electric' ? [lo * 0.85, hi * 0.95] : [lo, hi];
}

/** Null when we have no maker price to start from. We never guess one. */
export function usedEstimate(model: CarModel, year: number, now: number, variant?: Variant): Range | null {
  const span = variant?.price ? ([variant.price, variant.price] as Range) : priceSpan(model.variants.map((v) => v.price));
  if (!span) return null;
  const [lo, hi] = usedShare(Math.max(0, now - year), variant?.fuel);
  return tidy([span[0] * lo, span[1] * hi]);
}

export function inr(n: number): string {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return `₹${n.toLocaleString('en-IN')}`;
}
export const inrRange = ([a, b]: Range) => (a === b ? inr(a) : `${inr(a)} – ${inr(b)}`);

/** Claimed efficiency for one variant, or null when the maker does not publish it. */
export function mileage(v: Variant): string | null {
  if (v.fuel === 'electric') {
    if (!v.range) return null;
    return v.kwh ? `${v.range} km range · ${(v.range / v.kwh).toFixed(1)} km/kWh` : `${v.range} km range`;
  }
  if (v.kmkg) return `${v.kmkg} km/kg`;
  return v.kmpl ? `${v.kmpl} kmpl` : null;
}

export function modelYears(m: CarModel, now: number): number[] {
  const from = m.years?.[0] ?? m.generations?.[0]?.[1] ?? now - 15;
  const to = m.years?.[1] ?? now;
  return Array.from({ length: to - from + 1 }, (_, i) => to - i);
}
