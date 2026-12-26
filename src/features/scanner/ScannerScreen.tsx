import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { APP_NAME } from '../../config';
import type { Box, Reading } from '../../lib/ml/decode';
import { Camera, type CameraHandle, type CameraProblem } from '../../platform/Camera';
import { fromFile } from '../../platform/photo';
import { recognise, startEngine, useEngine } from '../../platform/recogniser';
import { pickFile } from '../../platform/storage';
import { Button, Panel, T } from '../../ui/kit';
import { color, safe } from '../../ui/theme';

const HOLD_MS = 900;
// Room kept clear of the guide for the title, and for the hint, controls and tabs.
const ABOVE = 76;
const BELOW = 244;
const PROBLEMS: Record<CameraProblem, string> = {
  denied: 'Camera access is off for this page. On iPhone, tap the page menu in the address bar, open Website Settings and allow Camera, then reload. You can also use a photo.',
  missing: 'No camera found on this device. Use a photo instead.',
  unsupported: 'This browser blocks the live camera, which is common inside other apps. Open the link in Safari or Chrome, or use a photo.',
  busy: 'The camera could not start. Close other apps that use it and reload, or use a photo.',
};

export interface Scan {
  photo: HTMLCanvasElement;
  reading: Reading;
  hide: Box[];
}

export function ScannerScreen({ onScan }: { onScan(s: Scan): void }) {
  const engine = useEngine();
  const { width, height } = useWindowDimensions();
  const space = height - ABOVE - BELOW;
  const side = Math.max(140, Math.min(width * 0.92, space));
  const guide = { side, top: Math.max(8, ABOVE + (space - side) / 2) };
  const camera = useRef<CameraHandle>(null);
  const [live, setLive] = useState(false);
  const [problem, setProblem] = useState<CameraProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const fill = useRef(new Animated.Value(0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  useEffect(() => {
    if (!busy) return;
    sweep.setValue(0);
    const loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: false }));
    loop.start();
    return () => loop.stop();
  }, [busy, sweep]);

  const ready = engine.status === 'ready';

  async function read(photo: HTMLCanvasElement) {
    setBusy(true);
    setNote(null);
    try {
      const { reading, hide } = await recognise(photo);
      if (!alive.current) return;
      if (reading.isCar) onScan({ photo, reading, hide });
      else setNote(`That looks more like ${reading.looksLike}. Fit the whole car in the frame and try again.`);
    } catch (e) {
      if (alive.current) setNote(`Scan failed: ${e instanceof Error ? e.message : 'unknown error'}. Try again.`);
    } finally {
      if (alive.current) setBusy(false);
      fill.setValue(0);
    }
  }

  function press() {
    if (busy || !ready || !live) return;
    setNote(null);
    Animated.timing(fill, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => {
      if (!finished) return;
      const photo = camera.current?.capture();
      if (photo) void read(photo);
      else setNote('The camera is still starting. Try again in a second.');
    });
  }
  function release() {
    if (busy) return;
    fill.stopAnimation((v) => {
      if (v > 0 && v < 1) setNote('Keep holding until the ring fills.');
      if (v < 1) fill.setValue(0);
    });
  }
  async function usePhoto() {
    const file = await pickFile('image/*');
    if (!file) return;
    try {
      await read(await fromFile(file));
    } catch {
      setNote('That photo could not be opened. Try a JPEG or PNG.');
    }
  }

  const pct = engine.status === 'loading' && engine.total ? Math.min(99, Math.floor((engine.loaded / engine.total) * 100)) : 0;
  const hint = note ?? (busy ? 'Reading the car' : problem ? null : 'Fit the whole car in the frame');

  return (
    <View style={s.fill}>
      {!problem && <Camera ref={camera} guide={guide} onReady={() => setLive(true)} onProblem={setProblem} />}
      <View style={[s.top, { paddingTop: safe('top', 14) }]}>
        <T kind="head" heading style={s.brand}>{APP_NAME}</T>
      </View>

      {!problem && (
        <View style={[s.guide, { top: guide.top }]} pointerEvents="none">
          <View style={{ width: side, height: side }}>
            {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <View key={c} style={[s.corner, s[c]]} />)}
            {busy && <Animated.View style={[s.sweep, { top: sweep.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />}
          </View>
        </View>
      )}

      {problem && (
        <View style={s.centre}>
          <Panel style={{ maxWidth: 420, marginHorizontal: 20 }}>
            <T kind="head" heading>No live camera</T>
            <T>{PROBLEMS[problem]}</T>
          </Panel>
        </View>
      )}

      <View style={[s.bottom, { paddingBottom: safe('bottom', 88) }]}>
        <View aria-live="polite">{hint && <T style={s.hint}>{hint}</T>}</View>
        {engine.status === 'loading' && (
          <View style={s.load} role="progressbar" aria-valuenow={pct} aria-label="Scanner download">
            <T kind="small" style={{ color: color.cream }}>
              {engine.total && engine.loaded >= engine.total ? 'Starting the scanner' : `Getting the scanner ready ${pct}%`}
            </T>
            <View style={s.track}><View style={[s.bar, { width: `${pct}%` }]} /></View>
            <T kind="small" style={{ color: color.onGreenSoft }}>
              {engine.total ? `${Math.round(engine.total / 1e6)} MB, only on your first visit` : 'Connecting'}
            </T>
          </View>
        )}
        {engine.status === 'failed' && (
          <View style={s.load}>
            <T kind="small" style={{ color: color.cream }}>The scanner did not load: {engine.message}</T>
            <Button label="Try again" onPress={startEngine} />
          </View>
        )}
        {ready && (
          <View style={s.controls}>
            {problem ? <Button label={busy ? 'Reading the car' : 'Use a photo'} onPress={() => { if (!busy) void usePhoto(); }} /> : <Pressable role="button" onPress={usePhoto} disabled={busy} style={s.side}><T kind="small" style={s.sideText}>Use a photo</T></Pressable>}
            {!problem && (
              <Pressable role="button" aria-label="Hold to scan" onPressIn={press} onPressOut={release} disabled={busy || !live} style={[s.ring, (busy || !live) && { opacity: 0.55 }]}>
                <Animated.View style={[s.ringFill, { transform: [{ scale: fill.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }] }]} />
                <T style={s.ringText}>{busy ? 'Wait' : 'Hold'}</T>
              </Pressable>
            )}
            {!problem && <View style={s.side} />}
          </View>
        )}
      </View>
    </View>
  );
}

const arm = 34;
const line = 4;
const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.greenDeep, overflow: 'hidden' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  brand: { color: color.cream, backgroundColor: 'rgba(8,40,35,0.8)', paddingHorizontal: 14, paddingTop: 4, borderRadius: 6 },
  centre: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  guide: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  corner: { position: 'absolute', width: arm, height: arm, borderColor: color.marigold },
  tl: { top: 0, left: 0, borderTopWidth: line, borderLeftWidth: line },
  tr: { top: 0, right: 0, borderTopWidth: line, borderRightWidth: line },
  bl: { bottom: 0, left: 0, borderBottomWidth: line, borderLeftWidth: line },
  br: { bottom: 0, right: 0, borderBottomWidth: line, borderRightWidth: line },
  sweep: { position: 'absolute', left: 0, right: 0, height: 3, backgroundColor: color.marigold },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  hint: { color: color.cream, backgroundColor: 'rgba(8,40,35,0.85)', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 6, textAlign: 'center', maxWidth: 420, overflow: 'hidden' },
  load: { width: '100%', maxWidth: 420, backgroundColor: 'rgba(8,40,35,0.9)', borderRadius: 8, padding: 14, gap: 8 },
  track: { height: 8, borderRadius: 4, backgroundColor: color.greenLine, overflow: 'hidden' },
  bar: { height: 8, backgroundColor: color.marigold },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  side: { width: 108, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  sideText: { color: color.cream, backgroundColor: 'rgba(8,40,35,0.85)', paddingHorizontal: 10, paddingVertical: 10, borderRadius: 6, overflow: 'hidden' },
  ring: { width: 92, height: 92, borderRadius: 46, borderWidth: 4, borderColor: color.cream, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,40,35,0.5)' },
  ringFill: { position: 'absolute', width: 78, height: 78, borderRadius: 39, backgroundColor: color.vermilion },
  ringText: { color: '#fff', fontWeight: '700' },
});
