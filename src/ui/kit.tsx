import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import type { Tier } from '../lib/types';
import { body, chevrons, color, display, tierColor } from './theme';

export function T({ children, style, kind = 'body', heading }: { children: ReactNode; style?: StyleProp<TextStyle>; kind?: 'title' | 'head' | 'body' | 'small'; heading?: boolean }) {
  return (
    <Text role={heading ? 'heading' : undefined} style={[s[kind], style]}>
      {children}
    </Text>
  );
}

export function Button({ label, onPress, kind = 'primary', style }: { label: string; onPress(): void; kind?: 'primary' | 'quiet' | 'danger'; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable role="button" onPress={onPress} style={({ pressed }) => [s.button, s[kind], pressed && { opacity: 0.75 }, style]}>
      <Text style={[s.buttonText, kind === 'danger' && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function TierBadge({ tier }: { tier: Tier }) {
  const c = tierColor[tier];
  return (
    <View style={[s.tier, { backgroundColor: c.bg }]}>
      <Text style={[s.tierText, { color: c.fg }]}>{tier[0]!.toUpperCase() + tier.slice(1)}</Text>
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.panel, style]}>
      <View style={[s.stripe, chevrons]} />
      <View style={s.panelBody}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: display, fontWeight: '700', fontSize: 40, lineHeight: 42, color: color.ink },
  head: { fontFamily: display, fontWeight: '600', fontSize: 24, lineHeight: 28, color: color.ink },
  body: { fontFamily: body, fontSize: 16, lineHeight: 23, color: color.ink },
  small: { fontFamily: body, fontSize: 14, lineHeight: 20, color: color.inkSoft },
  button: { minHeight: 50, paddingHorizontal: 20, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: color.marigold },
  quiet: { backgroundColor: color.creamDim },
  danger: { backgroundColor: color.vermilion },
  buttonText: { fontFamily: display, fontWeight: '600', fontSize: 20, color: color.ink },
  tier: { alignSelf: 'flex-start', borderRadius: 4, paddingHorizontal: 10, paddingTop: 3, paddingBottom: 1 },
  tierText: { fontFamily: display, fontWeight: '600', fontSize: 17 },
  panel: { backgroundColor: color.cream, borderRadius: 10, overflow: 'hidden' },
  stripe: { height: 10 },
  panelBody: { padding: 18, gap: 14 },
});
