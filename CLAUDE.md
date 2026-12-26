# CLAUDE.md — WAiNK-IT

Instructions for Claude Code working on this repo (Windows laptop).
Read `README.md`, `docs/PLAN.md`, `docs/RESEARCH.md` and
`docs/MODELS_AND_DATA.md` before making architecture changes.

## What we are building

A WAiNK-inspired real-life car scanner for **Indian vehicles first**:
aim phone at a parked car → hold to scan → game-style result card
(make/model, generation/year band, body type, **fuel type**
(petrol/diesel/CNG/hybrid/electric), **claimed ARAI mileage** (kmpl /
km/kg / km/kWh + EV range), **variant or possible variants**, tags,
**estimated new ex-showroom/on-road price and used/resale range**,
rarity) → save to a local garage/collection log with streaks/tiers.
Title: **WAiNK-IT** (owner-chosen). Original UI and art only.
Data rules and schema: `docs/VEHICLE_DATA.md`.

## Web app (current delivery)

On 2026-12-26 the owner asked for the app to launch from a link on iOS or any
device with a camera. So the app ships as a static website (Expo web export)
hosted on GitHub Pages. This changes only *how* decision 1 below is delivered:

- Camera: `getUserMedia` instead of VisionCamera. Inference: ONNX Runtime Web
  instead of fast-tflite. Storage: IndexedDB instead of SQLite.
- All of that lives in `src/platform/` and `src/lib/ml/worker.ts`; everything
  else is shared React Native code, so a native build can come back later.
- `npm run build` writes `dist/` with relative URLs only. Check changes
  against a subpath (`/WAiNK-IT/`), not just `/`.
- Badge OCR was measured and dropped (see `assets/models/MODEL_CARD.md`).
- After changing the model list: `npm run catalogue`, then
  `python ml/build_labels.py`. A test fails if they disagree.
- On 2026-12-26 the owner chose to keep the name WAiNK-IT for the public link and asked for a look inspired by the
  in-game app. Match layout, colour and motion only; every logo, icon, font and line of code stays original or
  openly licensed. The trademark risk in decision 5 still stands.
- Scan effect: `outline-lraspp-320.onnx` finds the car, `refineOutline` sharpens it, `Shine` paints it. It is
  decoration, so its failure must never fail a scan.
- The app name comes from `expo.name` in `app.json`.

## Locked decisions (do not relitigate without the owner)

1. **Stack:** Expo + React Native + TypeScript. Camera via
   `react-native-vision-camera`; on-device inference via
   `react-native-fast-tflite` (TFLite model, CoreML delegate on iOS,
   GPU delegate on Android). Local storage: SQLite (expo-sqlite) + JSON
   seed data. No backend for MVP.
2. **No API keys, no cloud AI, no per-scan cost.** All recognition is
   on-device: pretrained classifier + badge/plate OCR (ML Kit on Android,
   Apple Vision on iOS where reachable). If a feature needs a key or a
   server, stop and ask the owner first.
3. **No model training on the dev laptop** (hardware is not powerful
   enough). MVP uses pretrained weights as-is. Any later fine-tuning runs
   on free Colab/Kaggle GPUs, classifier-head/transfer-learning only, and
   the resulting `.tflite` is committed/documented — training code lives in
   `ml/` as notebooks/scripts, never as a laptop build step.
4. **Privacy:** photos never leave the device in MVP. Blur licence plates
   and faces before saving/sharing any photo. Never implement plate-owner
   lookup, owner identification, or tracking of people. We identify *cars*,
   not owners.
5. **IP:** WAiNK-IT is the owner-chosen title for this private repo /
   personal use. Never use Rockstar/Take-Two logos, art, fonts, sounds
   or UI copies. A public release/store listing would need a rename
   away from Rockstar's WAiNK first — flag it before any public launch.
6. **Honest estimates:** value output is a labelled estimate range from a
   local table + heuristics, with per-record `updated_at` + `source`.
   Never present it as a real market valuation, and never invent model
   accuracy numbers — measure on our own test set and record the method.
7. **Indian catalogue data, licence-clean:** prices/specs come from the
   CC BY 4.0 `india-new-car-prices` dataset (credit "Source: CarUnbox")
   plus our own manual layer (generations, tags, badge aliases). Never
   scrape/redistribute CarWale/CarDekho data (terms prohibit it). Price
   refresh = re-import + app update, or optional no-key static JSON from
   this repo (owner approval first). See `docs/VEHICLE_DATA.md`.
8. **Variant honesty:** a photo often cannot prove variant/fuel/year.
   Show possible variants grouped by fuel and let the user confirm;
   year as generation band unless evidence narrows it.

## Platform / build constraints

- Dev machine is **Windows**; there is no Mac/Xcode.
  - UI work: Expo Go on the owner's iPhone (free) — but VisionCamera /
    fast-tflite are native modules and **do not run in Expo Go**.
  - Android dev build: local on Windows (`npx expo run:android`), free.
  - iOS dev build / TestFlight: EAS Build in the cloud
    (`eas build -p ios`); installing on a real iPhone needs the paid
    Apple Developer Program ($99/year). Do not attempt local iOS builds.
  - Order of work: cross-platform UI → Android native ML proof → iOS via
    EAS once the owner enrols. See `docs/PLAN.md`.
- Keep native-module additions minimal; every new native dependency must
  justify itself against the EAS-build cost/turnaround.

## Repo conventions

- TypeScript strict; functional components; small files by feature
  (`src/features/scanner`, `src/features/garage`, `src/lib/ml`, ...).
- Seed/reference data as versioned JSON in `src/data/` (car catalogue,
  value table) with a `source` + `updated` field per entry where practical.
- Model files: `assets/models/*.tflite` + a `MODEL_CARD.md` beside each
  (source, licence, classes, input size, measured accuracy + method).
  Do not commit datasets or scraped images; link them in
  `docs/MODELS_AND_DATA.md` instead.
- Tests: unit tests for value estimation, rarity scoring and OCR parsing
  (pure logic). ML accuracy is evaluated offline, not in CI.
- Commits: small, imperative, one concern each. Update `docs/PLAN.md`
  checkboxes as milestones land.

## Milestones (summary — full plan in docs/PLAN.md)

- [x] M0 Repo + docs
- [x] Web app: scan, result card, prices, blur, garage, offline
- [ ] M1 Expo app shell: scanner UI (hold-to-scan, frame guide, result
      card), garage list, settings — mock recogniser, Expo Go testable
- [ ] M2 Android dev build: VisionCamera + fast-tflite running a
      pretrained Stanford-Cars classifier on live frames / captured photo
- [ ] M3 OCR badge reading (ML Kit) + catalogue matching + value table +
      rarity tiers; plate blur before save
- [ ] M4 Indian-car coverage: embedding kNN reference set for top local
      models and/or Colab fine-tune of classifier head; measured accuracy
- [ ] M5 iOS: EAS dev build on owner's iPhone (needs Apple Developer
      enrolment), Vision OCR path, TestFlight
- [ ] M6 Polish: streaks, tiers, share card (blurred), offline polish

## Do-not list

- No cloud vision APIs / API keys. No backend accounts in MVP.
- No Rockstar art/UI/sounds in product; public release needs rename away from WAiNK. No plate-owner lookup. No face recognition.
- No training runs on the laptop; no committing datasets/weights without a
  licence check recorded in `docs/MODELS_AND_DATA.md`.
- No fake accuracy/value claims in UI or docs.
