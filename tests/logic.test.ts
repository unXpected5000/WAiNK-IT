import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bodyCount, catalogue, findModel, searchModels, standing, variantsByFuel } from '../src/lib/catalogue.ts';
import { inr, mileage, modelYears, onRoadEstimate, usedEstimate, usedShare } from '../src/lib/estimate.ts';
import { certainty, classify, decodeFaces, decodePlates, keepLargest, pad, refineOutline, roughEdge, type Labels } from '../src/lib/ml/decode.ts';
import { points, streak } from '../src/lib/progress.ts';

test('on-road range contains the source dataset Maharashtra examples', () => {
  for (const [price, fuel, actual] of [[800000, 'petrol', 932618], [1400000, 'diesel', 1678239], [1400000, 'electric', 1492220]] as const) {
    const [lo, hi] = onRoadEstimate(price, fuel);
    assert.ok(lo <= actual && actual <= hi, `${fuel}: ${lo}..${hi} should contain ${actual}`);
  }
});

test('used share follows the documented anchors and always falls with age', () => {
  assert.deepEqual(usedShare(1), [0.72, 0.82]);
  assert.deepEqual(usedShare(5), [0.45, 0.55]);
  for (let a = 0; a < 25; a++) {
    assert.ok(usedShare(a + 1)[0] < usedShare(a)[0] && usedShare(a + 1)[1] < usedShare(a)[1], `age ${a}`);
    assert.ok(usedShare(a)[0] < usedShare(a)[1]);
  }
});

test('no maker price means no used estimate', () => {
  assert.equal(usedEstimate(findModel('hindustan-ambassador')!, 2000, 2026), null);
  assert.ok(usedEstimate(findModel('hyundai-creta')!, 2023, 2026));
});

test('formats Indian prices and mileage units', () => {
  assert.equal(inr(1090700), '₹10.91 L');
  assert.equal(inr(23500000), '₹2.35 Cr');
  assert.equal(mileage({ name: 'a', fuel: 'cng', kmkg: 26.6 }), '26.6 km/kg');
  assert.equal(mileage({ name: 'a', fuel: 'electric', range: 400, kwh: 50 }), '400 km range · 8.0 km/kWh');
  assert.equal(mileage({ name: 'a', fuel: 'petrol' }), null);
});

test('year picker spans sale years', () => {
  const years = modelYears(findModel('tata-nano')!, 2026);
  assert.equal(years[0], 2018);
  assert.equal(years.at(-1), 2009);
});

test('search ignores accents, spaces and case', () => {
  assert.equal(searchModels('wagon r')[0]?.id, 'maruti-suzuki-wagonr');
  assert.ok(searchModels('skoda').length > 3);
  assert.deepEqual(searchModels('  '), []);
});

test('fuel grouping keeps every variant', () => {
  for (const m of catalogue.models) assert.equal(variantsByFuel(m).flatMap(([, v]) => v).length, m.variants.length);
});

test('streak counts consecutive days and survives until midnight', () => {
  const now = new Date(2026, 11, 26, 9);
  const day = (n: number) => new Date(2026, 11, 26 - n, 20).getTime();
  assert.equal(streak([], now), 0);
  assert.equal(streak([day(1), day(2)], now), 2);
  assert.equal(streak([day(0), day(0), day(1), day(3)], now), 2);
  assert.equal(streak([day(2)], now), 0);
});

test('points count each model once', () => {
  const tier = (id: string) => findModel(id)?.tier;
  assert.equal(points([{ modelId: 'hindustan-ambassador' }, { modelId: 'hindustan-ambassador' }], tier), 400);
});

test('classifier ranks, and rejects things that are not cars', () => {
  const labels: Labels = { dim: 2, scale: 1 / 127, ids: ['a', 'b'], gateCar: 1, gateOther: ['a dog'] };
  const m = new Int8Array([127, 0, 0, 127, 127, 0, 0, 127]);
  const car = classify(new Float32Array([1, 0]), m, labels);
  assert.equal(car.matches[0]?.id, 'a');
  assert.ok(car.isCar);
  const dog = classify(new Float32Array([0, 1]), m, labels);
  assert.equal(dog.isCar, false);
  assert.equal(dog.looksLike, 'a dog');
});

test('stat bars stay on the bar and rise with the value', () => {
  const weak = standing('ps', 67), strong = standing('ps', 5000);
  assert.ok(weak.share > 0 && weak.share < weak.average && weak.average < 1);
  assert.equal(strong.share, 1);
});

test('body counter counts each model once and only its own type', () => {
  const c = bodyCount('Hatchback', ['maruti-suzuki-swift', 'maruti-suzuki-swift', 'hyundai-creta'])!;
  assert.equal(c.have, 1);
  assert.ok(c.of > 10);
  assert.equal(bodyCount(undefined, []), null);
});

test('outline snaps to the edge in the photo, or gives up when there is no car', () => {
  // A bright car fills x < 32; the rough mask is blurry around that edge.
  const n = 64;
  const light = Float32Array.from({ length: n * n }, (_, i) => (i % n < 32 ? 0.9 : 0.1));
  const rough = Float32Array.from({ length: n * n }, (_, i) => Math.min(1, Math.max(0, (40 - (i % n)) / 16)));
  const row = [...refineOutline(rough, light, n)!].slice(32 * n, 33 * n);
  assert.ok(row[10]! > 250 && row[29]! > 200, 'inside is solid');
  assert.ok(row[34]! < 60 && row[60] === 0, 'outside is clear');
  assert.equal(refineOutline(rough.map((v) => v * 0.1), light, n), null);
});

test('only the biggest patch of the outline is kept', () => {
  assert.deepEqual([...keepLargest(new Uint8Array([255, 200, 0, 0, 90, 0, 255, 0, 0]), 3)], [255, 200, 0, 0, 90, 0, 0, 0, 0]);
});

test('rough edge draws only near the silhouette border', () => {
  const n = 64;
  const line = roughEdge(Uint8Array.from({ length: n * n }, (_, i) => (i % n < 32 ? 255 : 0)), n);
  for (let y = 0; y < n; y++) {
    const row = [...line.slice(y * n, (y + 1) * n)];
    assert.ok(Math.max(...row.slice(24, 40)) > 60, 'line is unbroken');
    assert.equal(Math.max(...row.slice(0, 24), ...row.slice(40)), 0);
  }
});

test('certainty bands', () => assert.deepEqual([0.9, 0.7, 0.3].map(certainty), ['strong', 'likely', 'unsure']));

test('plate boxes are mapped back out of the letterbox', () => {
  // 200x100 image in 256: scale 1.28, 64px bars top and bottom
  const [b] = decodePlates(new Float32Array([0, 0, 64, 128, 128, 0, 0.9, 0, 0, 0, 9, 9, 0, 0.05]), 200, 100, 256);
  assert.ok(b && Math.abs(b.x) < 1e-6 && Math.abs(b.y) < 1e-6 && Math.abs(b.w - 0.5) < 1e-6 && Math.abs(b.h - 0.5) < 1e-6);
});

test('overlapping faces merge and padding stays inside the image', () => {
  const faces = decodeFaces(new Float32Array([0.1, 0.9, 0.2, 0.8, 0.9, 0.1]), new Float32Array([0, 0, 0.2, 0.2, 0.01, 0, 0.21, 0.2, 0.5, 0.5, 0.6, 0.6]));
  assert.equal(faces.length, 1);
  const p = pad({ x: 0.9, y: 0, w: 0.1, h: 0.1 }, 0.5);
  assert.ok(p.x + p.w <= 1 && p.y === 0);
});

test('shipped label data matches the catalogue', () => {
  const labels = JSON.parse(readFileSync('assets/models/labels.json', 'utf8')) as Labels;
  assert.deepEqual([...labels.ids].sort(), catalogue.models.map((m) => m.id).sort());
  assert.equal(readFileSync('assets/models/labels.bin').length, (labels.ids.length + labels.gateCar + labels.gateOther.length) * labels.dim);
});
