import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions, type TextStyle } from 'react-native';
import { APP_NAME } from '../../config';
import type { Box, Reading } from '../../lib/ml/decode';
import { Camera, type CameraHandle, type CameraProblem } from '../../platform/Camera';
import { fromFile } from '../../platform/photo';
import type { Outline } from '../../platform/photo';
import { outline, recognise, startEngine, useEngine } from '../../platform/recogniser';
import { pickFile } from '../../platform/storage';
import { Logo, Ring } from '../../ui/art';
import { Button, Panel, Prompt, T, Tip } from '../../ui/kit';
import { color, safe, web } from '../../ui/theme';

const HOLD_MS = 1200;
const FIT = 'Fit the whole car in the frame';
// Room kept clear of the guide for the title, and for the hint, controls and tabs.
const ABOVE = 76;
const BELOW = 246;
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
  const [phase, setPhase] = useState<'idle' | 'holding' | 'reading'>('idle');
  const [mask, setMask] = useState<Outline | null>(null);
  const holding = useRef(0);
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      holding.current = 0;
      clearTimeout(timer.current);
    };
  }, []);

  const ready = engine.status === 'ready';
  const busy = phase === 'reading';

  async function read(photo: HTMLCanvasElement) {
    setPhase('reading');
    setNote(null);
    try {
      const { reading, hide } = await recognise(photo, (url) => { if (alive.current && url) setMask(url); });
      if (!alive.current) return;
      if (reading.isCar) onScan({ photo, reading, hide });
      else setNote(`That looks more like ${reading.looksLike}. Fit the whole car in the frame and try again.`);
    } catch (e) {
      if (alive.current) setNote(`Scan failed: ${e instanceof Error ? e.message : 'unknown error'}. Try again.`);
    } finally {
      if (alive.current) {
        setPhase('idle');
        setMask(null);
        camera.current?.freeze(false);
      }
    }
  }

  /** Keep the silhouette on the car while the button is held. */
  async function follow(hold: number) {
    while (holding.current === hold) {
      const frame = camera.current?.capture();
      if (!frame) return;
      const url = await outline(frame);
      if (holding.current === hold && url) setMask(url);
    }
  }

  function press() {
    if (phase !== 'idle' || !ready || !live) return;
    setNote(null);
    setPhase('holding');
    holding.current = Date.now();
    void follow(holding.current);
    timer.current = setTimeout(() => {
      holding.current = 0;
      const photo = camera.current?.capture();
      if (photo) {
        camera.current?.freeze(true);
        navigator.vibrate?.(30);
        void read(photo);
      } else {
        setPhase('idle');
        setNote('The camera is still starting. Try again in a second.');
      }
    }, HOLD_MS);
  }
  function release() {
    if (!holding.current) return; // already scanning: a late release must not cancel it
    clearTimeout(timer.current);
    holding.current = 0;
    setMask(null);
    setPhase('idle');
    setNote('Keep holding until the ring fills.');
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

  const share = engine.status === 'loading' && engine.total ? Math.min(1, engine.loaded / engine.total) : 0;
  const pct = Math.min(99, Math.floor(share * 100));
  const active = phase !== 'idle';
  const hint = note ?? (busy ? 'WAiNKing it' : problem || !ready ? null : FIT);

  return (
    <View style={s.fill}>
      {!problem && (
        <View style={[s.feed, active && s.feedScan]}>
          <Camera ref={camera} guide={guide} onReady={() => setLive(true)} onProblem={setProblem} />
        </View>
      )}
      <View style={[s.top, { paddingTop: safe('top', 14) }]}>
        <Logo size={34} wink />
        <T kind="head" heading style={[s.shadow, { textTransform: 'none' }]}>{APP_NAME}</T>
      </View>

      {!problem && (
        <View style={[s.guide, { top: guide.top }]} pointerEvents="none">
          {active && mask && <Shine side={side} mask={mask} />}
          <View style={[{ width: side, height: side }, s.frame, active && s.frameLocked]}>
            {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <View key={c} style={[s.corner, s[c], active && { borderColor: color.pink }]} />)}
          </View>
        </View>
      )}

      {problem && (
        <View style={s.centre}>
          <Panel title="No live camera" style={{ maxWidth: 420, marginHorizontal: 20 }}>
            <T>{PROBLEMS[problem]}</T>
          </Panel>
        </View>
      )}

      <View style={[s.bottom, { paddingBottom: safe('bottom', 76) }]}>
        <View aria-live="polite">{hint && <Tip key={hint}>{hint === FIT ? <>Fit the whole <T style={{ color: color.pink }}>car</T> in the frame</> : hint}</Tip>}</View>

        {engine.status === 'loading' && (
          <View style={s.dock} role="progressbar" aria-valuenow={pct} aria-label="Scanner download">
            <View style={s.dial}>
              <Ring size={104} value={share} spin={share === 1 || !engine.total} ms={200} />
              <View style={s.dialCentre}><T kind="head" style={s.shadow}>{share === 1 || !engine.total ? '' : `${pct}%`}</T></View>
            </View>
            <View style={{ flexShrink: 1 }}>
              <T kind="head" style={s.shadow}>{share === 1 ? 'Starting up' : 'Loading scanner'}</T>
              <T kind="small" style={[s.shadow, { color: color.white }]}>{engine.total ? `${Math.round(engine.total / 1e6)} MB, first visit only` : 'Connecting'}</T>
            </View>
          </View>
        )}
        {engine.status === 'failed' && (
          <Panel title="Scanner did not load" style={{ width: '100%', maxWidth: 420 }}>
            <T>{engine.message}</T>
            <Button label="Try again" onPress={startEngine} />
          </Panel>
        )}
        {ready && (problem ? (
          <Button label={busy ? 'WAiNKing it' : 'Use a photo'} onPress={() => { if (!busy) void usePhoto(); }} />
        ) : (
          <View style={s.dock}>
            <View style={s.wing}><Prompt label="Use a photo" glyph="camera" flip onPress={usePhoto} disabled={active} /></View>
            <Pressable role="button" aria-label="Hold to scan" onPressIn={press} onPressOut={release} aria-disabled={busy || !live}
              style={[s.dial, s.push, phase === 'holding' && { transform: [{ scale: 1.08 }] }, !live && { opacity: 0.5 }]}>
              <Ring size={104} value={phase === 'holding' ? 1 : 0} spin={busy} ms={phase === 'holding' ? HOLD_MS : 150} />
              <View style={s.dialCentre}><Logo size={62} wink={busy} /></View>
            </Pressable>
            <View style={s.wing} aria-hidden>
              <T kind="label" style={[s.shadow, { textTransform: 'none' }]}>WAiNK IT</T>
              <T kind="small" style={[s.shadow, { color: color.white }]}>{busy ? 'Hang on' : 'Press and hold'}</T>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const cut = (url: string) => web({ maskImage: `url(${url})`, WebkitMaskImage: `url(${url})`, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' });

/** A pale, mostly clear aqua to pink tint that flows across the car, a soft glint, and a rough line around it. */
function Shine({ side, mask }: { side: number; mask: Outline }) {
  return (
    <View testID="shine" style={{ position: 'absolute', top: 0, width: side, height: side }}>
      <View style={[s.paint, { opacity: 0.3 }, cut(mask.fill)]} />
      <View style={[s.glint, cut(mask.fill)]} />
      <View style={[s.paint, { opacity: 0.95 }, cut(mask.edge)]} />
    </View>
  );
}

const arm = 30;
const line = 3;
const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.night, overflow: 'hidden' },
  feed: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, ...web({ transition: 'filter 350ms', filter: 'none' }) },
  feedScan: web({ filter: 'saturate(0.25) brightness(1.12) contrast(1.05)' }),
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  shadow: web({ textShadow: `0 0 4px ${color.outline}, 0 1px 3px ${color.outline}` }) as TextStyle,
  centre: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  guide: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  frame: web({ transition: 'transform 350ms cubic-bezier(0.2, 0.9, 0.3, 1.2)' }),
  frameLocked: { transform: [{ scale: 0.93 }] },
  corner: { position: 'absolute', width: arm, height: arm, borderColor: color.white, ...web({ transition: 'border-color 200ms', filter: `drop-shadow(0 0 1px ${color.outline})` }) },
  tl: { top: 0, left: 0, borderTopWidth: line, borderLeftWidth: line, borderTopLeftRadius: 5 },
  tr: { top: 0, right: 0, borderTopWidth: line, borderRightWidth: line, borderTopRightRadius: 5 },
  bl: { bottom: 0, left: 0, borderBottomWidth: line, borderLeftWidth: line, borderBottomLeftRadius: 5 },
  br: { bottom: 0, right: 0, borderBottomWidth: line, borderRightWidth: line, borderBottomRightRadius: 5 },
  paint: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    ...web({
      backgroundImage: 'linear-gradient(155deg, #8FF0EC, #A9CCFF 28%, #FFB3E1 55%, #A9CCFF 80%, #8FF0EC)',
      backgroundSize: '100% 170%',
      animationKeyframes: [{ from: { backgroundPosition: '0 100%' }, to: { backgroundPosition: '0 0' } }],
      animationDuration: '1900ms', animationIterationCount: 'infinite', animationTimingFunction: 'linear', animationDirection: 'alternate',
    }),
  },
  glint: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    ...web({
      mixBlendMode: 'screen',
      backgroundImage: 'linear-gradient(110deg, transparent 42%, rgba(190,245,255,0.2) 47%, rgba(255,255,255,0.4) 50%, rgba(255,200,235,0.2) 53%, transparent 58%)',
      backgroundSize: '300% 100%', backgroundRepeat: 'no-repeat',
      animationKeyframes: [{ from: { backgroundPosition: '100% 0' }, to: { backgroundPosition: '0% 0' } }],
      animationDuration: '1100ms', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out',
    }),
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  dock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, width: '100%', maxWidth: 460 },
  wing: { flex: 1 },
  dial: { width: 104, height: 104, alignItems: 'center', justifyContent: 'center' },
  push: web({ transition: 'transform 200ms' }),
  dialCentre: { position: 'absolute' },
});
