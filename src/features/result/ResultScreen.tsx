import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { findModel } from '../../lib/catalogue';
import { certainty } from '../../lib/ml/decode';
import type { CarModel, GarageEntry } from '../../lib/types';
import { hide, toJpeg } from '../../platform/photo';
import { Button, Panel, T } from '../../ui/kit';
import { color, safe } from '../../ui/theme';
import type { Scan } from '../scanner/ScannerScreen';
import { CarDetails } from './CarDetails';
import { ModelPicker } from './ModelPicker';

export function ResultScreen({ scan, onSave, onClose }: { scan: Scan; onSave(e: GarageEntry): Promise<void>; onClose(): void }) {
  const guesses = useMemo(() => scan.reading.matches.map((m) => findModel(m.id)).filter((m): m is CarModel => !!m), [scan]);
  const sure = certainty(scan.reading.matches[0]?.p ?? 0);
  const [car, setCar] = useState<CarModel | null>(sure === 'unsure' ? null : (guesses[0] ?? null));
  const [picking, setPicking] = useState(sure !== 'strong');
  const [variant, setVariant] = useState<string>();
  const [year, setYear] = useState<number>();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ratio = scan.photo.width / scan.photo.height;
  const [photo, setPhoto] = useState(() => {
    hide(scan.photo, scan.hide);
    return toJpeg(scan.photo);
  });

  function choose(m: CarModel) {
    setCar(m);
    setVariant(undefined);
    setYear(undefined);
    setPicking(false);
  }
  function blurAt(e: GestureResponderEvent) {
    // On the web a press arrives as a click, which has page coordinates but no locationX.
    const { clientX, clientY } = e.nativeEvent as unknown as MouseEvent;
    const area = (e.currentTarget as unknown as HTMLElement).getBoundingClientRect();
    const w = 0.2, h = (w * scan.photo.width) / scan.photo.height / 2;
    const x = Math.min(1 - w, Math.max(0, (clientX - area.left) / area.width - w / 2));
    const y = Math.min(1 - h, Math.max(0, (clientY - area.top) / area.height - h / 2));
    hide(scan.photo, [{ x, y, w, h }]);
    setPhoto(toJpeg(scan.photo));
  }
  async function save() {
    if (!car || saving) return;
    setSaving(true);
    try {
      await onSave({ uid: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, modelId: car.id, at: Date.now(), photo, variant, year });
    } catch {
      setSaving(false);
      setError('Could not save. This device may be out of space, or private browsing may be on.');
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[s.page, { paddingTop: safe('top', 16) }]}>
        <Pressable onPress={blurAt} aria-label="Scanned photo. Tap a spot to blur it."
          style={[s.photo, { aspectRatio: ratio, maxWidth: 440 * ratio }]}>
          <View pointerEvents="none" style={{ flex: 1 }}><Image source={{ uri: photo }} style={{ flex: 1 }} resizeMode="cover" /></View>
        </Pressable>
        <T kind="small" style={{ color: color.onGreenSoft }}>
          {scan.hide.length ? 'Number plates and faces we found are blurred.' : 'We found no number plate or face to blur.'} Missed one? Tap it in the photo.
        </T>

        <Panel>
          {picking ? (
            <>
              <T kind="head" heading>{sure === 'unsure' ? 'Which one is it?' : car ? `Looks like a ${car.model}. Is that right?` : 'Which one is it?'}</T>
              <T kind="small">{sure === 'unsure' ? 'The scan was not clear enough to decide. These are the closest matches.' : 'Tap to confirm, or pick another.'}</T>
              <ModelPicker guesses={guesses.slice(0, 5)} selected={car?.id} onPick={choose} />
            </>
          ) : (
            <Pressable role="button" onPress={() => setPicking(true)} style={s.wrong}>
              <T kind="small">Not this car?</T>
              <T kind="small" style={{ fontWeight: '700', color: color.ink }}>Change it</T>
            </Pressable>
          )}
          {car && !picking && <CarDetails car={car} variant={variant} year={year} onVariant={setVariant} onYear={setYear} />}
        </Panel>
      </ScrollView>
      <View style={[s.bar, { paddingBottom: safe('bottom', 14) }]}>
        {error && <T style={{ color: color.cream }}>{error}</T>}
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button label={car && !picking ? 'Discard' : 'Scan again'} kind="quiet" onPress={onClose} style={{ flex: 1 }} />
          {car && !picking && <Button label={saving ? 'Saving' : 'Add to garage'} onPress={save} style={{ flex: 2 }} />}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, gap: 12, paddingBottom: 24, width: '100%', maxWidth: 560, alignSelf: 'center' },
  photo: { width: '100%', alignSelf: 'center', borderRadius: 10, overflow: 'hidden', backgroundColor: color.greenDeep },
  wrong: { flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, alignItems: 'center', marginVertical: -8 },
  bar: { padding: 14, gap: 10, backgroundColor: color.greenDeep, width: '100%' },
});
