import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import type { Tier } from '../lib/types';
import { Glyph, Logo, type GlyphName } from './art';
import { body, color, display, enter, tierColor, web } from './theme';

export function T({ children, style, kind = 'body', heading }: { children: ReactNode; style?: StyleProp<TextStyle>; kind?: 'title' | 'head' | 'label' | 'body' | 'small'; heading?: boolean }) {
  return <Text role={heading ? 'heading' : undefined} style={[s[kind], style]}>{children}</Text>;
}

export function Button({ label, onPress, kind = 'primary', style }: { label: string; onPress(): void; kind?: 'primary' | 'quiet' | 'danger'; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable role="button" onPress={onPress} style={({ pressed }) => [s.button, s[kind], pressed && { transform: [{ scale: 0.97 }] }, style]}>
      <T kind="label" style={{ color: kind === 'quiet' ? color.white : color.outline }}>{label}</T>
    </Pressable>
  );
}

/** HUD prompt: outlined capitals with a round button glyph. */
export function Prompt({ label, glyph, onPress, disabled, flip }: { label: string; glyph: GlyphName; onPress(): void; disabled?: boolean; flip?: boolean }) {
  return (
    <Pressable role="button" onPress={onPress} disabled={disabled} style={[s.prompt, flip && { flexDirection: 'row-reverse' }, disabled && { opacity: 0.5 }]}>
      <T kind="label" style={s.hudText}>{label}</T>
      <View style={s.promptDot}><Glyph name={glyph} tint={color.outline} /></View>
    </Pressable>
  );
}

/** Card header: maker dimmed above the model, with a faded monogram behind (never a real maker's logo). */
export function CarHeader({ make, model, small }: { make: string; model: string; small?: boolean }) {
  return (
    <View style={[s.header, small && { paddingVertical: 8, paddingHorizontal: 10 }]}>
      {!small && <Text aria-hidden style={s.monogram}>{make[0]}{model[0]}</Text>}
      <T kind="label" style={{ color: color.dim, fontSize: small ? 15 : 22 }}>{make}</T>
      <T kind="title" heading={!small} style={small && { fontSize: 20, lineHeight: 22 }}>{model}</T>
    </View>
  );
}

export function Row({ label, value, glyph, tint = color.aqua, muted, index = 0 }: { label: string; value: string; glyph?: GlyphName; tint?: string; muted?: boolean; index?: number }) {
  return (
    <View style={[s.row, index > 0 && s.rowLine, enter(120 + index * 70)]}>
      <T kind="label" style={s.rowLabel}>{label}</T>
      <T kind="label" style={[s.rowValue, muted && { color: color.dim }]}>{value}</T>
      {glyph && <View style={s.rowDot}><Glyph name={glyph} size={17} tint={muted ? color.dim : tint} /></View>}
    </View>
  );
}

/** A figure with a bar, and a tick where the average car sits. */
export function StatBar({ label, value, share, average, index = 0 }: { label: string; value: string; share: number; average: number; index?: number }) {
  return (
    <View style={[{ paddingVertical: 8, gap: 5 }, enter(120 + index * 70)]}>
      <View style={{ flexDirection: 'row' }}>
        <T kind="label" style={{ flex: 1 }}>{label}</T>
        <T kind="label">{value}</T>
      </View>
      <View style={s.stat}>
        <View style={[s.statFill, { width: `${share * 100}%` }]} />
        <View style={[s.statTick, { left: `${average * 100}%` }]} />
      </View>
    </View>
  );
}

export function TierBadge({ tier }: { tier: Tier }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Glyph name="tier" size={14} tint={tierColor[tier]} />
      <T kind="label" style={{ fontSize: 16, color: tierColor[tier] }}>{tier}</T>
    </View>
  );
}

export function Panel({ title, children, style }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.panel, style]}>
      {title && <View style={s.panelHead}><T kind="head" heading>{title}</T></View>}
      <View style={s.panelBody}>{children}</View>
    </View>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <View role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} style={s.track}>
      <View style={[s.bar, { width: `${value * 100}%` }]} />
    </View>
  );
}

/** Dark help box, like the in-world tips. */
export function Tip({ children }: { children: ReactNode }) {
  return (
    <View style={[s.tip, enter()]}>
      <Logo size={26} />
      <T style={{ flexShrink: 1 }}>{children}</T>
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: display, fontWeight: '600', fontSize: 34, lineHeight: 36, color: color.white, textTransform: 'uppercase' },
  head: { fontFamily: display, fontWeight: '600', fontSize: 23, lineHeight: 27, color: color.white, textTransform: 'uppercase' },
  label: { fontFamily: display, fontWeight: '600', fontSize: 20, lineHeight: 24, color: color.white, textTransform: 'uppercase' },
  body: { fontFamily: body, fontSize: 16, lineHeight: 23, color: color.white },
  small: { fontFamily: body, fontSize: 14, lineHeight: 20, color: color.dim },
  button: { minHeight: 50, paddingHorizontal: 20, borderRadius: 3, alignItems: 'center', justifyContent: 'center', ...web({ transition: 'transform 120ms' }) },
  primary: { backgroundColor: color.pink },
  quiet: { backgroundColor: 'rgba(255,255,255,0.14)' },
  danger: { backgroundColor: color.red },
  hudText: web({ textShadow: `0 0 3px ${color.outline}, 0 0 3px ${color.outline}, 0 1px 2px ${color.outline}` }) as TextStyle,
  prompt: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  promptDot: { width: 34, height: 34, borderRadius: 17, backgroundColor: color.white, borderWidth: 2, borderColor: color.outline, alignItems: 'center', justifyContent: 'center' },
  header: { backgroundColor: color.navy, paddingVertical: 12, paddingHorizontal: 16, overflow: 'hidden' },
  monogram: { position: 'absolute', right: 6, top: -26, fontFamily: display, fontWeight: '700', fontStyle: 'italic', fontSize: 118, lineHeight: 130, color: 'rgba(255,255,255,0.08)', textTransform: 'uppercase' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, paddingVertical: 6 },
  rowLine: { borderTopWidth: 1, borderColor: color.line },
  rowLabel: { flexShrink: 0 },
  rowValue: { flex: 1, textAlign: 'right' },
  rowDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: color.outline, alignItems: 'center', justifyContent: 'center' },
  panel: { backgroundColor: color.glass, borderRadius: 3, overflow: 'hidden', ...web({ backdropFilter: 'blur(14px)' }) },
  panelHead: { backgroundColor: color.navy, paddingHorizontal: 16, paddingVertical: 10 },
  panelBody: { padding: 16, gap: 12 },
  track: { height: 8, backgroundColor: 'rgba(255,255,255,0.2)' },
  bar: { height: 8, backgroundColor: color.pink, ...web({ transition: 'width 300ms ease-out' }) },
  stat: { height: 5, backgroundColor: 'rgba(255,255,255,0.28)' },
  statFill: {
    height: 5, backgroundColor: color.white,
    ...web({ transformOrigin: 'left', animationKeyframes: [{ from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } }], animationDuration: '600ms', animationDelay: '150ms', animationFillMode: 'both', animationTimingFunction: 'ease-out' }),
  },
  statTick: { position: 'absolute', top: -3, width: 3, height: 11, marginLeft: -1, backgroundColor: color.white, borderWidth: 1, borderColor: color.outline },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: color.box, borderRadius: 3, paddingHorizontal: 14, paddingVertical: 10, maxWidth: 420 },
});
