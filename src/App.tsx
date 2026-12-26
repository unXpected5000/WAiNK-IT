import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GarageScreen } from './features/garage/GarageScreen';
import { ResultScreen } from './features/result/ResultScreen';
import { ScannerScreen, type Scan } from './features/scanner/ScannerScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import type { GarageEntry } from './lib/types';
import { startEngine } from './platform/recogniser';
import { clearEntries, listEntries, removeEntry, saveEntries } from './platform/storage';
import { bodyCount, findModel, fullName } from './lib/catalogue';
import { TIER_POINTS } from './lib/progress';
import { T, Tip } from './ui/kit';
import { color, safe, web } from './ui/theme';

type Tab = 'Scan' | 'Garage' | 'Settings';

export function App() {
  const [tab, setTab] = useState<Tab>('Scan');
  const [scan, setScan] = useState<Scan | null>(null);
  const [entries, setEntries] = useState<GarageEntry[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  const refresh = async () => setEntries(await listEntries());

  useEffect(() => {
    startEngine();
    refresh().catch(() => undefined); // storage blocked: scanning still works, saving reports its own error
  }, []);

  if (scan) {
    return (
      <View style={s.app}>
        <ResultScreen scan={scan} onClose={() => setScan(null)} onSave={async (e) => {
          const isNew = !entries.some((x) => x.modelId === e.modelId);
          await saveEntries([e]);
          await refresh();
          const car = findModel(e.modelId);
          const count = bodyCount(car?.body, [...entries.map((x) => x.modelId), e.modelId]);
          if (car) setToast(`${fullName(car)} added to your garage.${isNew ? ` +${TIER_POINTS[car.tier]} points.` : ''}${count ? ` ${count.body}: ${count.have} / ${count.of}` : ''}`);
          setScan(null);
          setTab('Garage');
        }} />
      </View>
    );
  }
  return (
    <View style={s.app}>
      {tab === 'Scan' && <ScannerScreen onScan={setScan} />}
      {tab === 'Garage' && (
        <GarageScreen entries={entries} onScan={() => setTab('Scan')}
          onChange={(e) => void saveEntries([e]).then(refresh)}
          onRemove={(uid) => void removeEntry(uid).then(refresh)} />
      )}
      {tab === 'Settings' && (
        <SettingsScreen entries={entries} onImport={async (list) => { await saveEntries(list); await refresh(); }} onClear={() => void clearEntries().then(refresh)} />
      )}
      {toast && <View aria-live="polite" pointerEvents="none" style={[s.toast, { bottom: safe('bottom', 76) }]}><Tip>{toast}</Tip></View>}
      <View role="tablist" style={[s.tabs, { paddingBottom: safe('bottom', 0) }]}>
        {(['Scan', 'Garage', 'Settings'] as const).map((t) => (
          <Pressable key={t} role="tab" aria-selected={t === tab} onPress={() => setTab(t)} style={s.tab}>
            <T kind="label" style={{ color: t === tab ? color.white : color.dim }}>{t}</T>
            <View style={[s.mark, t === tab && s.markOn]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: color.night },
  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: color.night },
  tab: { flex: 1, height: 60, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 0, height: 3, backgroundColor: color.pink, ...web({ transition: 'width 220ms ease-out' }) },
  markOn: { width: 36 },
  toast: { position: 'absolute', left: 14, right: 14 },
});
