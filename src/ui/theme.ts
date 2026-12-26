import type { ViewStyle } from 'react-native';
import type { Tier } from '../lib/types';

/** Phone-HUD palette: night navy, hold-ring pink, waypoint aqua. */
export const color = {
  night: '#12121F',
  navy: '#22233A',
  navyLight: '#34365466',
  glass: 'rgba(132, 128, 142, 0.34)',
  box: 'rgba(26, 25, 36, 0.9)',
  line: 'rgba(255, 255, 255, 0.24)',
  white: '#FFFFFF',
  dim: '#B4B3C6',
  pink: '#FA9ED4',
  aqua: '#4DF0D0',
  red: '#FF5A52',
  outline: '#1B1524',
};
export const display = '"Barlow Condensed", Figtree, "Arial Narrow", sans-serif';
export const body = 'Figtree, system-ui, -apple-system, "Segoe UI", sans-serif';

export const tierColor: Record<Tier, string> = {
  common: '#D5D4E2',
  uncommon: '#4DF0D0',
  rare: '#63B8FF',
  epic: '#FA9ED4',
  legendary: '#FFD25E',
};

/** Styles react-native-web understands but React Native's types do not. */
export const web = (s: Record<string, unknown>) => s as unknown as ViewStyle;

export const safe = (side: 'top' | 'bottom', extra: number) => `calc(env(safe-area-inset-${side}) + ${extra}px)` as unknown as number;

/** One-shot entrance; index.html turns all motion off for people who ask for less of it. */
export const enter = (delay = 0) =>
  web({
    animationKeyframes: [{ from: { opacity: 0, transform: 'translateY(10px)' }, to: { opacity: 1, transform: 'none' } }],
    animationDuration: '260ms',
    animationDelay: `${delay}ms`,
    animationFillMode: 'both',
    animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  });
