import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { catalogue, standing, variantsByFuel, type Stat } from '../../lib/catalogue';
import { inr, inrRange, mileage, modelYears, onRoadEstimate, priceSpan, usedEstimate, type Range } from '../../lib/estimate';
import type { CarModel, Variant } from '../../lib/types';
import type { GlyphName } from '../../ui/art';
import { CarHeader, Panel, Prompt, Row, StatBar, T } from '../../ui/kit';
import { color, tierColor, web } from '../../ui/theme';

const now = new Date().getFullYear();
const cap = (t: string) => (t === 'cng' ? 'CNG' : t[0]!.toUpperCase() + t.slice(1));

/** Price, fuel, variant and year detail. The photo cannot prove a variant or year, so the user sets them. */
export function CarDetails({ car, variant, year, onVariant, onYear }: { car: CarModel; variant?: string; year?: number; onVariant(v?: string): void; onYear(y?: number): void }) {
  const [open, setOpen] = useState<string | null>(null);
  const groups = variantsByFuel(car);
  const chosen = car.variants.find((v) => v.name === variant);
  const pool = chosen ? [chosen] : car.variants;
  const span = priceSpan(pool.map((v) => v.price));
  const priced = pool.filter((v) => v.price !== undefined);
  const roads = priced.map((v) => onRoadEstimate(v.price!, v.fuel));
  const road: Range | null = roads.length ? [Math.min(...roads.map((r) => r[0])), Math.max(...roads.map((r) => r[1]))] : null;
  const used = year ? usedEstimate(car, year, now, chosen) : null;
  const generation = year ? car.generations?.filter(([, a, b]) => year >= a && year <= (b ?? now)) : undefined;
  const fuels = chosen ? [chosen.fuel] : [...new Set(car.variants.map((v) => v.fuel))];
  const fuelText = fuels.filter(Boolean).map((f) => cap(f!)).join(' / ');
  const spec = (f: (v: Variant) => number | undefined, unit: string) => {
    const r = priceSpan(pool.map(f));
    return r ? `${r[0] === r[1] ? r[0] : `${r[0]}–${r[1]}`} ${unit}` : null;
  };
  const claimed = chosen
    ? mileage(chosen)
    : spec((v) => v.kmpl, 'kmpl') ?? spec((v) => v.kmkg, 'km/kg') ?? spec((v) => v.range, 'km range');
  const boxes = [...new Set(pool.map((v) => v.gearbox).filter(Boolean))].join(' / ');
  const sold = car.years ?? (car.generations?.length ? [car.generations[0]![1], car.generations.at(-1)![2]] : null);

  type Line = { label: string; value: string | null; glyph: GlyphName; tint?: string };
  const stats = ([['Power', 'ps', 'PS'], ['Torque', 'nm', 'Nm'], ['Mileage', 'kmpl', 'kmpl'], ['Range', 'range', 'km']] as [string, Stat, string][]).flatMap(([label, key, unit]) => {
    const best = priceSpan(pool.map((v) => v[key]))?.[1];
    return best ? [{ label, value: spec((v) => v[key], unit)!, ...standing(key, best) }] : [];
  });
  const pages: { name: string; lines: Line[] }[] = [
    { name: 'Identity', lines: [
      { label: 'Rarity', value: car.tier, glyph: 'tier', tint: tierColor[car.tier] },
      { label: 'Fuel', value: fuelText || null, glyph: 'fuel' },
      { label: 'Body', value: car.body ?? null, glyph: 'body' },
      { label: year ? 'Year' : 'Sold', value: year ? `${year}${generation?.[0] ? ` (${generation.map(([n]) => n).join(', ')})` : ''}` : sold ? `${sold[0]}–${sold[1] ?? 'now'}` : 'Now', glyph: 'year' },
    ] },
    { name: 'Value, estimated', lines: [
      { label: 'New', value: span ? inrRange(span) : car.current ? 'Not published' : car.years?.[1] ? 'No longer sold' : null, glyph: 'price', tint: color.pink },
      { label: 'On-road MH', value: road && inrRange(road), glyph: 'road', tint: color.pink },
      { label: year ? `Used ${year}` : 'Used', value: used ? inrRange(used) : span ? 'Set year' : null, glyph: 'used', tint: color.pink },
      { label: 'Variants', value: car.variants.length ? (chosen ? chosen.name : `${car.variants.length} possible`) : null, glyph: 'gears', tint: color.pink },
    ] },
    { name: 'Specs', lines: [
      ...(stats.length ? [] : [{ label: 'Power', value: null, glyph: 'power' } as Line]),
      ...(claimed && !stats.some((x) => x.label === 'Mileage' || x.label === 'Range') ? [{ label: 'Mileage', value: claimed, glyph: 'gauge' } as Line] : []),
      { label: 'Gearbox', value: boxes || null, glyph: 'gears' },
      { label: 'Seats', value: spec((v) => v.seats, ''), glyph: 'seats' },
    ] },
  ];
  const [page, setPage] = useState(0);
  const turn = (by: number) => setPage((p) => (p + by + pages.length) % pages.length);
  const touchX = useRef<number | null>(null);

  return (
    <View style={{ gap: 14 }}>
      <View style={s.pager}>
        <T kind="label" style={{ flex: 1, color: color.dim }}>{pages[page]!.name}</T>
        <View role="tablist" style={{ flexDirection: 'row' }}>
          {pages.map((p, i) => (
            <Pressable key={p.name} role="tab" aria-label={p.name} aria-selected={i === page} onPress={() => setPage(i)} style={s.dotHit}>
              <View style={[s.dot, i === page && s.dotOn]} />
            </Pressable>
          ))}
        </View>
        <Prompt label="Next" glyph="next" onPress={() => turn(1)} />
      </View>
      <View style={s.card}
        onTouchStart={(e) => { touchX.current = e.nativeEvent.touches[0]?.pageX ?? null; }}
        onTouchEnd={(e) => {
          const from = touchX.current, to = e.nativeEvent.changedTouches[0]?.pageX;
          touchX.current = null;
          if (from !== null && to !== undefined && Math.abs(to - from) > 50) turn(to < from ? 1 : -1);
        }}>
        <CarHeader make={car.make} model={car.model} />
        <View key={page} style={{ paddingHorizontal: 16 }}>
          {page === 2 && stats.map((x, i) => <StatBar key={x.label} index={i} {...x} />)}
          {page === 2 && stats.length > 0 && <T kind="small" style={{ paddingBottom: 8 }}>The tick marks the average car.</T>}
          {pages[page]!.lines.map((l, i) => <Row key={l.label} index={i} label={l.label} value={l.value ?? 'Not known'} muted={!l.value} glyph={l.glyph} tint={l.tint} />)}
        </View>
      </View>

      {car.tags.length > 0 && <View style={s.wrap}>{car.tags.map((t) => <T key={t} kind="label" style={s.tag}>{t}</T>)}</View>}

      <Panel title="Set the year">
        <T kind="small">A photo cannot prove the year. Pick it if you know it.</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {modelYears(car, now).map((y) => (
            <Pressable key={y} role="button" aria-pressed={y === year} onPress={() => onYear(y === year ? undefined : y)} style={[s.year, y === year && s.on]}>
              <T kind="label" style={y === year && s.onText}>{y}</T>
            </Pressable>
          ))}
        </ScrollView>
      </Panel>

      {groups.length > 0 && (
        <Panel title="Possible variants">
          <T kind="small">Tap the one you know it is. Fuel and trim are rarely visible from outside.</T>
          {groups.map(([fuel, list]) => {
            const m = priceSpan(list.map((v) => v.price));
            const expanded = open === fuel;
            return (
              <View key={fuel} style={s.group}>
                <Pressable role="button" aria-expanded={expanded} onPress={() => setOpen(expanded ? null : fuel)} style={s.groupHead}>
                  <View style={{ flex: 1 }}>
                    <T kind="label">{cap(fuel)}</T>
                    <T kind="small">{list.length} variant{list.length > 1 ? 's' : ''}{m ? `, ${inrRange(m)}` : ''}</T>
                  </View>
                  <T kind="label" style={{ color: color.pink }}>{expanded ? 'Hide' : 'Show'}</T>
                </Pressable>
                {expanded && list.map((v, i) => (
                  <Pressable key={`${v.name}${i}`} role="button" aria-pressed={v.name === variant} onPress={() => onVariant(v.name === variant ? undefined : v.name)} style={[s.variant, v.name === variant && s.on]}>
                    <T style={[{ flex: 1 }, v.name === variant && s.onText]}>{v.name}{v.gearbox ? ` (${v.gearbox})` : ''}</T>
                    <T style={v.name === variant && s.onText}>{v.price ? inr(v.price) : 'No price'}</T>
                  </Pressable>
                ))}
              </View>
            );
          })}
        </Panel>
      )}

      {chosen && <Specs v={chosen} />}
      <T kind="small">
        Prices are estimates, not a valuation. Data updated {catalogue.updated}. Source: CarUnbox (CC BY 4.0). Years and rarity are our own approximate notes.
      </T>
    </View>
  );
}

function Specs({ v }: { v: Variant }) {
  const rows: [string, string | undefined | null][] = [
    ['Claimed mileage', mileage(v)],
    ['Engine', v.cc ? `${v.cc} cc` : undefined],
    ['Battery', v.kwh ? `${v.kwh} kWh` : undefined],
    ['Power', v.ps ? `${v.ps} PS` : undefined],
    ['Torque', v.nm ? `${v.nm} Nm` : undefined],
    ['Seats', v.seats?.toString()],
    ['Airbags', v.airbags?.toString()],
    ['Price applies to', v.region],
  ];
  return (
    <Panel title={v.name}>
      <View style={{ marginVertical: -12 }}>{rows.filter(([, x]) => x).map(([k, x], i) => <Row key={k} index={i} label={k} value={x!} />)}</View>
    </Panel>
  );
}

const s = StyleSheet.create({
  pager: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: -8 },
  dotHit: { width: 28, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.45)', ...web({ transition: 'all 200ms' }) },
  dotOn: { width: 14, height: 14, backgroundColor: color.white },
  card: { backgroundColor: color.glass, borderRadius: 3, overflow: 'hidden', ...web({ backdropFilter: 'blur(14px)', touchAction: 'pan-y' }) },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { backgroundColor: color.navy, borderRadius: 3, paddingHorizontal: 10, paddingVertical: 3, fontSize: 17 },
  year: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)' },
  on: { backgroundColor: color.pink },
  onText: { color: color.outline },
  group: { backgroundColor: 'rgba(18,18,31,0.45)', borderRadius: 3, overflow: 'hidden' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  variant: { flexDirection: 'row', gap: 12, padding: 12, minHeight: 44, borderTopWidth: 1, borderColor: color.line },
});
