// Original artwork, drawn as SVG. Keyframes live in public/index.html.
import { useId } from 'react';
import { color } from './theme';

/** Our mark: a car face, one headlight open and one winking. */
export function Logo({ size, wink = false }: { size: number; wink?: boolean }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden style={{ display: 'block' }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5BE7F2" />
          <stop offset="0.5" stopColor="#7C8CFF" />
          <stop offset="1" stopColor="#FF7CC8" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="50" fill={`url(#${id})`} />
      <g fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round">
        <path d="M27 34c5-9 12-13 23-13s18 4 23 13" />
        <circle cx="31" cy="51" r="9.5" />
        {wink && <circle className="eye-open" cx="69" cy="51" r="9.5" />}
        <path className={wink ? 'eye-shut' : undefined} d="M58 50c4 7 18 7 22 0" />
        <path d="M38 74c7 5 17 5 24 0" />
      </g>
    </svg>
  );
}

/** Thick outlined arc. `value` 0..1 fills it clockwise; `spin` turns a part-arc while working. */
export function Ring({ size, value, spin, ms = 0 }: { size: number; value: number; spin?: boolean; ms?: number }) {
  const r = 42, len = 2 * Math.PI * r;
  const shown = spin ? 0.3 : value;
  const arc = (stroke: string, width: number) => (
    <circle cx="50" cy="50" r={r} fill="none" stroke={stroke} strokeWidth={width} strokeDasharray={len} strokeDashoffset={len * (1 - shown)}
      style={{ transition: `stroke-dashoffset ${ms}ms linear`, opacity: shown > 0.001 ? 1 : 0 }} />
  );
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className={spin ? 'spin' : undefined} style={{ display: 'block', transform: 'rotate(-90deg)' }}>
      <circle cx="50" cy="50" r="48" fill="none" stroke="#fff" strokeOpacity="0.45" />
      <circle cx="50" cy="50" r="36" fill="none" stroke="#fff" strokeOpacity="0.45" />
      {arc(color.outline, 13)}
      {arc(color.pink, 10)}
    </svg>
  );
}

const GLYPHS = {
  fuel: 'M5 20V5h8v15M4 20h10M7 9h4M13 11h3v6a2 2 0 0 0 4 0V9l-3-3',
  body: 'M3 16v-3l3-1 3-5h7l3 5 2 1v3M3 16h18M7 16a2 2 0 1 0 0 .1M17 16a2 2 0 1 0 0 .1',
  tier: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.600 3 1.300-6.200L3 9.500l6.300-.7z',
  year: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  price: 'M7 4h10M7 9h10M7 4c8 0 8 9 0 9l8 8',
  road: 'M8 3L4 21M16 3l4 18M12 4v3M12 11v3M12 18v3',
  used: 'M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4M12 8v5l3 2',
  power: 'M13 3L6 13h5l-1 8 7-10h-5z',
  gauge: 'M4 18a9 9 0 1 1 16 0M12 15l4-5',
  gears: 'M6 5v14M12 5v14M18 5v7H6',
  seats: 'M8 4v9h7l2 7M8 13l-2 7M8 4a1.500 1.500 0 1 0-.1 0',
  camera: 'M3 8h4l2-3h6l2 3h4v11H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  back: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10',
  next: 'M9 5l7 7-7 7',
} as const;
export type GlyphName = keyof typeof GLYPHS;

export function Glyph({ name, size = 18, tint = color.white }: { name: GlyphName; size?: number; tint?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tint} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ display: 'block' }}>
      <path d={GLYPHS[name]} />
    </svg>
  );
}
