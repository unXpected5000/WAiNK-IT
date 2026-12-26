export type Tier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type Generation = [name: string, from: number, to: number | null];

export interface Variant {
  name: string;
  fuel?: string;
  gearbox?: string;
  price?: number;
  region?: string;
  cc?: number;
  ps?: number;
  nm?: number;
  kmpl?: number;
  kmkg?: number;
  kwh?: number;
  range?: number;
  seats?: number;
  airbags?: number;
  ncap?: number;
}

export interface CarModel {
  id: string;
  make: string;
  model: string;
  body?: string;
  current: boolean;
  years?: [number, number | null];
  tier: Tier;
  badges: string[];
  tags: string[];
  generations?: Generation[];
  variants: Variant[];
}

export interface Match {
  id: string;
  /** Share of the model's belief, 0..1. */
  p: number;
}

export type Certainty = 'strong' | 'likely' | 'unsure';

export interface GarageEntry {
  uid: string;
  modelId: string;
  at: number;
  /** JPEG data URL, already blurred before it reaches storage. */
  photo: string;
  variant?: string;
  year?: number;
}
