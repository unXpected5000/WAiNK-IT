# Plan — WAiNK-IT

WAiNK-inspired real-life car scanner, **Indian vehicles first**.
Developed on Windows; targets iOS (owner's iPhone) and Android.
No API keys, no cloud AI, no training on the dev laptop.
Background and sources: `RESEARCH.md`, `MODELS_AND_DATA.md`, `VEHICLE_DATA.md`.

## Product definition

Point phone at a parked car → hold to scan → result card:

- Make, model, generation/model-year band, body type, rarity tier
- **Detailed Indian vehicle info:** fuel type (petrol/diesel/CNG/hybrid/
  electric), claimed mileage (ARAI kmpl, km/kg for CNG, km/kWh + range
  for EV), variant (or possible variants to pick from — see below),
  transmission, seats, engine/battery basics where known
- **Prices, always labelled estimates with a last-updated date:**
  new ex-showroom (and on-road estimate for Maharashtra by default),
  used/resale estimate range for the car's age band
- Tags where applicable (e.g. `bs6`, `ev`, `cng`, `7-seater`, `awd`,
  `discontinued`, `facelift`) — tags are data, shown as chips
- Save to local garage/collection: photo (plate/face blurred), date,
  coarse location only if user opts in, streaks, rarity tiers, badges

Honesty rules: a photo usually cannot prove exact variant, fuel or year.
The card shows *possible* variants/fuels ranked by evidence (badge OCR,
body details, generation) and lets the user tap to confirm. Prices show
"estimate · data updated <date>" — never a fake-precise figure.

## Architecture (locked, see CLAUDE.md)

Expo + React Native + TypeScript · VisionCamera · fast-tflite on-device
classifier · ML Kit OCR (Android) / Apple Vision OCR (iOS) · SQLite +
bundled JSON vehicle catalogue · no backend, no accounts in MVP.

Recognition fusion: classifier top-k + badge OCR match + catalogue
constraints → confidence → result card or top-3 picker.

## Web app (done 2026-12-26)

The owner asked for launch-by-link on any camera device, so the web version
covers most of M1 to M4 without native builds:

- [x] Live camera, hold to scan, result card, garage, tiers, streaks, backup
- [x] On-device recognition of 331 Indian-market models, no training
- [x] Plate and face blur before saving, plus tap to blur
- [x] Prices, on-road and used estimates, fuel, mileage, variants, tags
- [x] Accuracy measured on public photos (`assets/models/MODEL_CARD.md`)
- [ ] Tested on a real iPhone
- [ ] Accuracy measured on the owner's own street photos
- [ ] Name decision, then publish
- [ ] Check hand-written sale years in `src/data/manual.json`

The phases below describe the original native plan.

## Phases

### M0 — Repo + research + plan ✅ (this commit)
Private repo, README/CLAUDE/docs, architecture and data decisions.

### M1 — App shell with mock recogniser (Expo Go, free, iPhone-testable)
- Scanner screen: camera placeholder/live preview where Expo Go allows,
  frame guide, hold-to-scan animation, scanning HUD (original design)
- Result card UI with full Indian vehicle info layout (fuel, mileage,
  year band, variant picker, new/used price estimate, tags)
- Garage/collection list + detail, streak/rarity placeholders
- Bundled sample catalogue (~30 popular Indian models) from
  `VEHICLE_DATA.md` schema; mock recogniser returns catalogue entries
- Exit criteria: owner can tap through scan → card → garage on iPhone

### M2 — Real on-device recognition, Android dev build (free, Windows)
- `npx expo run:android` development build; VisionCamera capture +
  frame sampling; fast-tflite running a pretrained classifier
  (Stanford-Cars EfficientNet/MobileNet converted to `.tflite`) —
  pipeline proof, known Indian-coverage limits
- ML Kit OCR for badge text; fusion + top-3 picker; confidence display
- Plate/face blur before saving photo (ML Kit detection + blur overlay)
- Measure accuracy on owner's own labelled photo set; record method in
  model card. No invented numbers.
- Exit criteria: scan real cars in a parking lot, get sane top-3 +
  badge-OCR corrections, save to garage offline

### M3 — Indian catalogue + prices v1
- Import CC BY 4.0 `india-new-car-prices` CSV (1,856 variants, maker
  ex-showroom prices, fuel/gearbox/mileage/range/specs) into the bundled
  catalogue with attribution; add generation/year bands + tags for top
  models manually (see `VEHICLE_DATA.md`)
- On-road estimate: ex-showroom + Maharashtra road tax/registration/
  insurance heuristics, labelled estimate
- Used/resale estimate: depreciation curve by age band + fuel/brand
  adjustments, shown as range (formula + sources in `VEHICLE_DATA.md`)
- Data refresh path: updated catalogue JSON shipped with app updates;
  optional no-key fetch of a static JSON from this repo (GitHub raw)
  with bundled fallback — decision at M3, privacy note: fetch reveals
  only that the app checked for data updates
- Exit criteria: result card shows fuel/mileage/variants/prices/tags for
  top ~100 Indian models with per-record last-updated dates

### M4 — Indian recognition coverage
Pick based on M2 measurements (cheapest first):
1. Embedding kNN reference set for top ~40 Indian models
   (reference photos → embeddings shipped in app; add model = add photos)
2. And/or classifier-head fine-tune on free Colab/Kaggle GPU with a
   curated, licence-checked Indian dataset; export quantised `.tflite`
- Exit criteria: measured top-1/top-3 accuracy on held-out owner photos
  recorded in model card; common Navi Mumbai cars recognised reliably

### M5 — iOS native build
- Owner enrols in Apple Developer Program ($99/year) when ready
- EAS Build iOS dev build → install on owner's iPhone → Vision OCR path
  + CoreML delegate; TestFlight for friends
- Exit criteria: same scan flow working on iPhone, offline

### M6 — Polish / optional public release prep
- Streaks, rarity tiers, collection badges, share card (blurred photo)
- Licence audit before any public release (model weights, data
  attribution, original branding) — see RESEARCH.md §7
- Play Store ($25 one-time) / App Store only if owner decides

## Risks / open questions

- Indian model recognition accuracy from a single photo — mitigated by
  OCR badges + top-3 picker + kNN/fine-tune phases; never overclaim.
- Variant/fuel/year often not visible — UI must present possibilities,
  not false certainty.
- Price data freshness — per-record `updated_at`, estimate labelling,
  refresh via app updates or static JSON (no keys either way).
- iOS cost gate ($99/year) — deferred until M5 by design.
