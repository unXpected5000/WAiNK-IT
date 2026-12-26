import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { catalogue, findModel, fullName } from '../../lib/catalogue';
import { points, streak } from '../../lib/progress';
import type { GarageEntry } from '../../lib/types';
import { Button, CarHeader, Panel, Progress, T, TierBadge } from '../../ui/kit';
import { color, safe } from '../../ui/theme';
import { CarDetails } from '../result/CarDetails';

interface Props {
  entries: GarageEntry[];
  onScan(): void;
  onChange(e: GarageEntry): void;
  onRemove(uid: string): void;
}

export function GarageScreen({ entries, onScan, onChange, onRemove }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const open = entries.find((e) => e.uid === openId);
  const car = open && findModel(open.modelId);
  const models = new Set(entries.map((e) => e.modelId)).size;
  const days = streak(entries.map((e) => e.at), new Date());

  if (open && car) {
    return (
      <ScrollView key={open.uid} contentContainerStyle={[s.page, { paddingTop: safe('top', 16) }]}>
        <Button label="Back to garage" kind="quiet" onPress={() => { setOpenId(null); setConfirm(false); }} style={{ alignSelf: 'flex-start' }} />
        <Image source={{ uri: open.photo }} style={s.big} resizeMode="contain" accessibilityLabel={`Your photo of the ${fullName(car)}`} />
        <T kind="small" style={{ color: color.dim }}>
          Scanned {new Date(open.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
        </T>
        <CarDetails car={car} variant={open.variant} year={open.year} onVariant={(variant) => onChange({ ...open, variant })} onYear={(year) => onChange({ ...open, year })} />
        {confirm ? (
          <Button label="Tap again to remove for good" kind="danger" onPress={() => { setConfirm(false); setOpenId(null); onRemove(open.uid); }} />
        ) : (
          <Button label="Remove from garage" kind="quiet" onPress={() => setConfirm(true)} />
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={[s.page, { paddingTop: safe('top', 16) }]}>
      <T kind="title" heading >Garage</T>
      {entries.length ? (
        <>
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row' }}>
              <T kind="label" style={{ flex: 1 }}>Models scanned</T>
              <T kind="label">{models} of {catalogue.models.length}</T>
            </View>
            <Progress value={models / catalogue.models.length} label="Models scanned" />
          </View>
          <T style={{ color: color.dim }}>
            {points(entries, (id) => findModel(id)?.tier).toLocaleString('en-IN')} points{days > 1 ? `, ${days} days in a row` : ''}
          </T>
          <View style={s.grid}>
            {entries.map((e) => {
              const m = findModel(e.modelId);
              if (!m) return null;
              return (
                <Pressable key={e.uid} role="button" onPress={() => setOpenId(e.uid)} style={s.card}>
                  <Image source={{ uri: e.photo }} style={s.thumb} accessibilityLabel="" />
                  <CarHeader small make={m.make} model={m.model} />
                  <View style={{ padding: 10 }}><TierBadge tier={m.tier} /></View>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : (
        <Panel title="Nothing parked here yet">
          <T>Scan a parked car and it joins your collection.</T>
          <Button label="Scan a car" onPress={onScan} />
        </Panel>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 110, width: '100%', maxWidth: 760, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { flexGrow: 1, flexBasis: 150, maxWidth: 240, backgroundColor: color.glass, borderRadius: 3, overflow: 'hidden' },
  thumb: { width: '100%', aspectRatio: 4 / 3 },
  big: { width: '100%', aspectRatio: 1, maxHeight: 420 },
});
