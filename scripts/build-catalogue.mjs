// Rebuilds src/data/catalogue.json from the CC BY 4.0 CarUnbox CSV + our manual layer.
// Usage: npm run catalogue [-- path/to/local.csv]
import { readFileSync, writeFileSync } from 'node:fs';
const URL_ = 'https://raw.githubusercontent.com/SouravAggarwal/india-new-car-prices/main/india-new-car-prices.csv';
const root = new URL('../', import.meta.url);
const manual = JSON.parse(readFileSync(new URL('src/data/manual.json', root), 'utf8'));
let csv;
if (process.argv[2]) csv = readFileSync(process.argv[2], 'utf8');
else { const r = await fetch(URL_); if (!r.ok) throw new Error(`CSV download failed: ${r.status}`); csv = await r.text(); }

function parse(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
const num = (s) => (s === '' || Number.isNaN(Number(s)) ? undefined : Number(s));
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const tierFor = (p) => (p < 12e5 ? 'common' : p < 25e5 ? 'uncommon' : p < 60e5 ? 'rare' : p < 2e7 ? 'epic' : 'legendary');
// Used only when the maker publishes no price.
const noPriceTier = { Lamborghini: 'legendary', BMW: 'epic', 'Mercedes-Benz': 'epic', 'Land Rover': 'epic', Nissan: 'rare' };
const gearbox = { at: 'automatic', dct: 'DCT', amt: 'AMT', cvt: 'CVT', ecvt: 'e-CVT', imt: 'iMT', single: 'single-speed' };
const updated = manual.updated;
const models = new Map();
for (const r of parse(csv)) {
  const key = `${r.brand}|${r.model}`;
  if (!models.has(key)) models.set(key, { id: slug(`${r.brand} ${r.model}`), make: r.brand, model: r.model, body: r.body || undefined, current: true, variants: [] });
  const m = models.get(key);
  m.body ??= r.body || undefined;
  m.variants.push({
    name: r.variant, fuel: r.fuel || undefined, gearbox: gearbox[r.transmission] ?? (r.transmission || undefined),
    price: num(r.ex_showroom_price_inr), region: r.price_region || undefined, cc: num(r.engine_cc), ps: num(r.power_ps), nm: num(r.torque_nm),
    kmpl: num(r.mileage_kmpl), kmkg: num(r.mileage_km_per_kg), kwh: num(r.battery_kwh), range: num(r.claimed_range_km),
    seats: num(r.seats), airbags: num(r.airbags), ncap: num(r.bharat_ncap_stars),
  });
}
for (const [make, model, body, from, to, tier] of manual.discontinued) {
  models.set(`${make}|${model}`, { id: slug(`${make} ${model}`), make, model, body, current: false, years: [from, to], tier: tier ?? 'uncommon', variants: [] });
}
const out = [];
for (const [key, m] of models) {
  const prices = m.variants.map((v) => v.price).filter(Boolean);
  m.tier ??= prices.length ? tierFor(Math.min(...prices)) : (noPriceTier[m.make] ?? 'uncommon');
  const q = manual.queryNames[key]; if (q) m.query = q;
  m.badges = manual.badgeAliases[key] ?? [m.model.toUpperCase()];
  if (manual.generations[key]) m.generations = manual.generations[key];
  const fuels = new Set(m.variants.map((v) => v.fuel));
  const tags = [];
  if (fuels.has('electric')) tags.push('EV'); if (fuels.has('cng')) tags.push('CNG option'); if (fuels.has('hybrid')) tags.push('Hybrid option');
  if (m.variants.some((v) => v.seats >= 7)) tags.push('7-seater'); if (!m.current) tags.push(m.years[1] ? 'Discontinued' : 'No price data');
  const ncap = Math.max(0, ...m.variants.map((v) => v.ncap ?? 0)); if (ncap) tags.push(`Bharat NCAP ${ncap}★`);
  m.tags = tags; out.push(m);
}
if (new Set(out.map((m) => m.id)).size !== out.length) throw new Error('duplicate ids');
writeFileSync(new URL('src/data/catalogue.json', root), JSON.stringify({
  version: updated, updated, source: 'CarUnbox india-new-car-prices (CC BY 4.0)', sourceUrl: 'https://carunbox.com', manualSource: manual.source, models: out,
}));
console.log(`${out.length} models, ${out.reduce((n, m) => n + m.variants.length, 0)} variants`);
