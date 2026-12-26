import { useState } from 'react';
import { Linking, ScrollView, StyleSheet } from 'react-native';
import { APP_NAME } from '../../config';
import { catalogue } from '../../lib/catalogue';
import type { GarageEntry } from '../../lib/types';
import { downloadBackup, pickFile, readBackup } from '../../platform/storage';
import { Button, Panel, T } from '../../ui/kit';
import { color, safe } from '../../ui/theme';

export function SettingsScreen({ entries, onImport, onClear }: { entries: GarageEntry[]; onImport(e: GarageEntry[]): Promise<void>; onClear(): void }) {
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function restore() {
    const file = await pickFile('application/json,.json');
    if (!file) return;
    try {
      const list = await readBackup(file);
      await onImport(list);
      setMessage(`Restored ${list.length} car${list.length === 1 ? '' : 's'}.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'That backup could not be restored');
    }
  }
  return (
    <ScrollView contentContainerStyle={[s.page, { paddingTop: safe('top', 16) }]}>
      <T kind="title" heading style={{ color: color.cream }}>Settings</T>
      <Panel>
        <T kind="head" heading>Keep it on your phone</T>
        <T>On iPhone, tap Share in Safari, then Add to Home Screen. On Android, open the Chrome menu and tap Add to Home screen.</T>
        <T kind="small">Do this before you start collecting. Safari can clear a website's saved data if you do not visit for a week, and the Home Screen version keeps its own separate garage.</T>
      </Panel>
      <Panel>
        <T kind="head" heading>Backup</T>
        <T>Your garage lives only on this device.</T>
        {entries.length > 0 && <Button label="Save a backup file" onPress={() => downloadBackup(entries)} />}
        <Button label="Restore from a backup" kind="quiet" onPress={restore} />
        {message && <T kind="small">{message}</T>}
      </Panel>
      <Panel>
        <T kind="head" heading>Privacy</T>
        <T>Scanning runs on your device. Photos are never uploaded. Number plates and faces are blurred automatically before anything is saved, but detection can miss some, so check the photo. There are no accounts and no owner lookup.</T>
        {entries.length > 0 && (confirm
          ? <Button label={`Tap again to delete all ${entries.length}`} kind="danger" onPress={() => { setConfirm(false); onClear(); }} />
          : <Button label="Delete my garage" kind="quiet" onPress={() => setConfirm(true)} />)}
      </Panel>
      <Panel>
        <T kind="head" heading>About</T>
        <T>{APP_NAME} is a personal fan project. It is not affiliated with or endorsed by Rockstar Games, Take-Two or any carmaker.</T>
        <T kind="small">Knows {catalogue.models.length} cars sold in India. Prices updated {catalogue.updated}; all of them are estimates.</T>
        <Button label="Price source: CarUnbox" kind="quiet" onPress={() => void Linking.openURL(catalogue.sourceUrl)} />
        <T kind="small">Prices and specs: CarUnbox, CC BY 4.0. Recognition: LAION CLIP ViT-B/16, MIT. Plate finder: open-image-models, MIT. Face finder: UltraFace, MIT. Typeface: Khand, OFL.</T>
      </Panel>
    </ScrollView>
  );
}

const s = StyleSheet.create({ page: { padding: 16, gap: 14, paddingBottom: 110, width: '100%', maxWidth: 560, alignSelf: 'center' } });
