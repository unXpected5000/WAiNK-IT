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
