import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GarageScreen } from './features/garage/GarageScreen';
import { ResultScreen } from './features/result/ResultScreen';
import { ScannerScreen, type Scan } from './features/scanner/ScannerScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import type { GarageEntry } from './lib/types';
import { startEngine } from './platform/recogniser';
import { clearEntries, listEntries, removeEntry, saveEntries } from './platform/storage';
import { T } from './ui/kit';
import { color, safe } from './ui/theme';

type Tab = 'Scan' | 'Garage' | 'Settings';

export function App() {
  const [tab, setTab] = useState<Tab>('Scan');
  const [scan, setScan] = useState<Scan | null>(null);
  const [entries, setEntries] = useState<GarageEntry[]>([]);
  const refresh = async () => setEntries(await listEntries());

  useEffect(() => {
    startEngine();
    refresh().catch(() => undefined); // storage blocked: scanning still works, saving reports its own error
  }, []);

  if (scan) {
    return (
      <View style={s.app}>
        <ResultScreen scan={scan} onClose={() => setScan(null)} onSave={async (e) => {
          await saveEntries([e]);
          await refresh();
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
      <View role="tablist" style={[s.tabs, { paddingBottom: safe('bottom', 0) }]}>
        {(['Scan', 'Garage', 'Settings'] as const).map((t) => (
          <Pressable key={t} role="tab" aria-selected={t === tab} onPress={() => setTab(t)} style={s.tab}>
            <T kind="head" style={{ color: t === tab ? color.marigold : color.cream, fontSize: 20 }}>{t}</T>
            <View style={[s.mark, t === tab && { backgroundColor: color.marigold }]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: color.green },
  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: color.greenDeep },
  tab: { flex: 1, height: 60, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 28, height: 3 },
});
