import type { ViewStyle } from 'react-native';
import type { Tier } from '../lib/types';

/** Truck-art paint: bottle green, marigold, vermilion on cream. */
export const color = {
  green: '#0E3B35',
  greenDeep: '#082823',
  greenLine: '#2C5D55',
  marigold: '#F6A919',
  vermilion: '#D93A22',
  cream: '#FFF4DE',
  creamDim: '#EADBBC',
  ink: '#1C2B27',
  inkSoft: '#56645D',
  onGreenSoft: '#B5CBC3',
};
export const display = 'Khand, "Arial Narrow", sans-serif';
export const body = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const tierColor: Record<Tier, { bg: string; fg: string }> = {
  common: { bg: '#5F7A72', fg: '#FFFFFF' },
  uncommon: { bg: '#1F7A4D', fg: '#FFFFFF' },
  rare: { bg: '#1C5FA8', fg: '#FFFFFF' },
  epic: { bg: '#8A2F8F', fg: '#FFFFFF' },
  legendary: { bg: '#F6A919', fg: '#1C2B27' },
};

/** Painted tailboard chevrons. */
export const chevrons = {
  backgroundImage: `repeating-linear-gradient(120deg, ${color.vermilion} 0 14px, ${color.marigold} 14px 28px)`,
} as unknown as ViewStyle;

export const safe = (side: 'top' | 'bottom', extra: number) => `calc(env(safe-area-inset-${side}) + ${extra}px)` as unknown as number;
