# WAiNK-IT

**Status: planning / pre-MVP.** Private repo.

WAiNK-IT is a real-life car scanner app inspired by the WAiNK scanner in GTA VI,
built for **Indian vehicles first**: point your phone at a parked car, hold
to scan, and get a game-style card — make/model, generation/year band, fuel
type (petrol/diesel/CNG/hybrid/electric), claimed ARAI mileage, variant
(or possible variants), tags, estimated new ex-showroom/on-road and
used/resale prices, rarity tier — then add it to your personal
garage/collection log.

## Name / IP note

Title chosen by the owner: **WAiNK-IT** (repo: `waink-it`).
WAiNK, GTA and all related names/art belong to Rockstar Games / Take-Two.
For this **private repo / personal use** the WAiNK-IT title is fine, with
original UI/art only. A **public release would need a rename** away from
Rockstar's WAiNK (and no Rockstar art/UI/sounds ever). See `docs/RESEARCH.md`.

## Core rules

- **No API keys, no cloud AI.** Recognition runs 100% on-device
  (pretrained model + OCR). No per-scan cost, works offline.
- **No training required for the MVP.** We start from pretrained weights;
  optional fine-tuning later happens on free cloud GPUs (Colab/Kaggle),
  not on the dev laptop. See `docs/MODELS_AND_DATA.md`.
- **Privacy first.** Photos stay on the phone. Licence plates and faces are
  blurred before any photo is saved/shared. No plate-owner lookup, ever.
- **Estimates are labelled estimates.** Value = local lookup table +
  heuristics (model, year band, condition), shown as a range, never as a
  real valuation.

## Platforms

- Developed on **Windows** (Claude Code + Expo/React Native, TypeScript).
- **Android**: buildable/testable locally on Windows for free.
- **iOS**: UI testable free via Expo Go on iPhone; native dev builds /
  TestFlight need EAS cloud builds (Mac in the cloud) + Apple Developer
  Program ($99/year). Details in `docs/PLAN.md`.

## Docs

- [`CLAUDE.md`](CLAUDE.md) — instructions for Claude Code on the Windows laptop.
- [`docs/PLAN.md`](docs/PLAN.md) — phased plan, MVP → v1.
- [`docs/RESEARCH.md`](docs/RESEARCH.md) — wide internet research, options, sources.
- [`docs/MODELS_AND_DATA.md`](docs/MODELS_AND_DATA.md) — models, datasets, licences, Indian-car gap.
- [`docs/VEHICLE_DATA.md`](docs/VEHICLE_DATA.md) — Indian catalogue, specs, prices, tags, schema, update path.
