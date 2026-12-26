import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { catalogue, variantsByFuel } from '../../lib/catalogue';
import { inr, inrRange, mileage, modelYears, onRoadEstimate, priceSpan, usedEstimate, type Range } from '../../lib/estimate';
import type { CarModel, Variant } from '../../lib/types';
import { T, TierBadge } from '../../ui/kit';
import { color } from '../../ui/theme';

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
  const generation = year ? car.generations?.filter(([, a, b]) => year >= a && year <= (b ?? now)) : car.generations;

  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 8 }}>
        <T style={{ color: color.inkSoft }}>{car.make}</T>
        <T kind="title" heading>{car.model}</T>
        <View style={s.wrap}>
          <TierBadge tier={car.tier} />
          {[car.body, ...car.tags].filter(Boolean).map((t) => <T key={t} kind="small" style={s.tag}>{t}</T>)}
        </View>
      </View>

      <View style={s.rows}>
        <Row label="New, ex-showroom" value={span ? inrRange(span) : car.current ? 'Maker does not publish it' : car.years?.[1] ? 'No longer sold new' : 'Not in our price data'} />
        {road && <Row label="On-road in Maharashtra, estimate" value={inrRange(road)} />}
        <Row label={year ? `Used ${year} model, estimate` : 'Used, estimate'} value={used ? inrRange(used) : !span ? 'No price data to work from' : 'Set the year below'} />
        <Row label="Sold in India, approximate" value={generation?.length ? generation.map(([n, a, b]) => `${n} ${a}–${b ?? 'now'}`).join('\n') : car.years ? `${car.years[0]}–${car.years[1] ?? 'now'}` : 'Current model'} />
      </View>

      <View style={{ gap: 8 }}>
        <T kind="head" heading>Model year</T>
        <T kind="small">A photo cannot prove the year. Pick it if you know it.</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {modelYears(car, now).map((y) => (
            <Pressable key={y} role="button" aria-pressed={y === year} onPress={() => onYear(y === year ? undefined : y)} style={[s.year, y === year && s.on]}>
              <T>{y}</T>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {groups.length > 0 && (
        <View style={{ gap: 8 }}>
          <T kind="head" heading>Possible variants</T>
          <T kind="small">Tap the one you know it is. Fuel and trim are rarely visible from outside.</T>
          {groups.map(([fuel, list]) => {
            const m = priceSpan(list.map((v) => v.price));
            const expanded = open === fuel;
            return (
              <View key={fuel} style={s.group}>
                <Pressable role="button" aria-expanded={expanded} onPress={() => setOpen(expanded ? null : fuel)} style={s.groupHead}>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontWeight: '600' }}>{cap(fuel)}</T>
                    <T kind="small">{list.length} variant{list.length > 1 ? 's' : ''}{m ? `, ${inrRange(m)}` : ''}</T>
                  </View>
                  <T style={{ fontWeight: '600' }}>{expanded ? 'Hide' : 'Show'}</T>
                </Pressable>
                {expanded && list.map((v, i) => (
                  <Pressable key={`${v.name}${i}`} role="button" aria-pressed={v.name === variant} onPress={() => onVariant(v.name === variant ? undefined : v.name)} style={[s.variant, v.name === variant && s.on]}>
                    <T style={{ flex: 1 }}>{v.name}{v.gearbox ? ` (${v.gearbox})` : ''}</T>
                    <T>{v.price ? inr(v.price) : 'No price'}</T>
                  </Pressable>
                ))}
              </View>
            );
          })}
        </View>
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
    <View style={{ gap: 4 }}>
      <T kind="head" heading>{v.name}</T>
      <View style={s.rows}>{rows.filter(([, x]) => x).map(([k, x]) => <Row key={k} label={k} value={x!} />)}</View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <T kind="small" style={{ flex: 1 }}>{label}</T>
      <T style={{ flex: 1.2, textAlign: 'right', fontWeight: '600' }}>{value}</T>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  tag: { borderWidth: 1, borderColor: color.creamDim, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3 },
  rows: { borderTopWidth: 1, borderColor: color.creamDim },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: color.creamDim, alignItems: 'baseline' },
  year: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 6, borderWidth: 1, borderColor: color.creamDim },
  on: { backgroundColor: color.marigold, borderColor: color.marigold },
  group: { borderWidth: 1, borderColor: color.creamDim, borderRadius: 6, overflow: 'hidden' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  variant: { flexDirection: 'row', gap: 12, padding: 12, minHeight: 44, borderTopWidth: 1, borderColor: color.creamDim },
});
