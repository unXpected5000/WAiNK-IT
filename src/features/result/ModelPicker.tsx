import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { fullName, searchModels } from '../../lib/catalogue';
import type { CarModel } from '../../lib/types';
import { T } from '../../ui/kit';
import { body, color } from '../../ui/theme';

/** The scanner's best guesses, plus search for when none of them is right. */
export function ModelPicker({ guesses, selected, onPick }: { guesses: CarModel[]; selected?: string; onPick(m: CarModel): void }) {
  const [query, setQuery] = useState('');
  const list = query.trim() ? searchModels(query, 8) : guesses;
  return (
    <View style={{ gap: 8 }}>
      {list.map((m) => (
        <Pressable key={m.id} role="button" aria-pressed={m.id === selected} onPress={() => { setQuery(''); onPick(m); }} style={[s.item, m.id === selected && s.on]}>
          <T style={{ fontWeight: '600' }}>{fullName(m)}</T>
        </Pressable>
      ))}
      {query.trim() && !list.length ? <T kind="small">No car by that name. Try just the model, like Creta.</T> : null}
      <TextInput value={query} onChangeText={setQuery} placeholder="Not here? Search all cars" placeholderTextColor={color.inkSoft} aria-label="Search all cars" autoCorrect={false} style={s.input} />
    </View>
  );
}

const s = StyleSheet.create({
  item: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 6, borderWidth: 1, borderColor: color.creamDim },
  on: { backgroundColor: color.marigold, borderColor: color.marigold },
  // 16px stops iOS zooming the page on focus
  input: { fontFamily: body, fontSize: 16, minHeight: 48, borderWidth: 1, borderColor: color.inkSoft, borderRadius: 6, paddingHorizontal: 14, color: color.ink, backgroundColor: '#fff' },
});
