import data from '../data/catalogue.json' with { type: 'json' };
import type { CarModel, Variant } from './types.ts';

export const catalogue = data as unknown as {
  updated: string;
  source: string;
  sourceUrl: string;
  models: CarModel[];
};

const byId = new Map(catalogue.models.map((m) => [m.id, m]));
export const findModel = (id: string): CarModel | undefined => byId.get(id);
export const fullName = (m: CarModel) => `${m.make} ${m.model}`;

export type Stat = 'ps' | 'nm' | 'kmpl' | 'range';
const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;

/** Where a value sits between nothing and the best in the catalogue, and where the average car sits (both 0..1). */
export function standing(stat: Stat, value: number): { share: number; average: number } {
  const each = catalogue.models.map((m) => m.variants.map((v) => v[stat]).filter((n): n is number => !!n)).filter((n) => n.length).map(mean);
  // A handful of supercars would flatten everyone else, so the bar tops out at the 95th percentile.
  const top = each.sort((a, b) => a - b)[Math.floor(each.length * 0.95)]!;
  return { share: Math.min(1, value / top), average: Math.min(1, mean(each) / top) };
}

/** Collection progress within one body type. */
export function bodyCount(body: string | undefined, ids: string[]): { body: string; have: number; of: number } | null {
  if (!body) return null;
  const same = new Set(catalogue.models.filter((m) => m.body === body).map((m) => m.id));
  return { body, have: new Set(ids.filter((id) => same.has(id))).size, of: same.size };
}

const plain = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function searchModels(query: string, limit = 30): CarModel[] {
  const q = plain(query);
  if (!q) return [];
  const score = (m: CarModel) =>
    plain(m.model).startsWith(q) ? 0 : plain(fullName(m)).startsWith(q) ? 1 : plain(fullName(m)).includes(q) ? 2 : 3;
  return catalogue.models
    .map((m) => [score(m), m] as const)
    .filter(([s]) => s < 3)
    .sort((a, b) => a[0] - b[0])
    .slice(0, limit)
    .map(([, m]) => m);
}

export function variantsByFuel(m: CarModel): [fuel: string, variants: Variant[]][] {
  const groups = new Map<string, Variant[]>();
  for (const v of m.variants) {
    const key = v.fuel ?? 'fuel not published';
    groups.set(key, [...(groups.get(key) ?? []), v]);
  }
  return [...groups];
}
