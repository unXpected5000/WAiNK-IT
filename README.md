# WAiNK-IT

**Status: working web app, not yet published.** Private repo.

WAiNK-IT is a real-life car scanner app inspired by the WAiNK scanner in GTA VI,
built for **Indian vehicles first**: point your phone at a parked car, hold
to scan, and get a game-style card — make/model, generation/year band, fuel
type (petrol/diesel/CNG/hybrid/electric), claimed ARAI mileage, variant
(or possible variants), tags, estimated new ex-showroom/on-road and
used/resale prices, rarity tier — then add it to your personal
garage/collection log.

## Launch it from a link

The app is a static website, so it opens in Safari on iPhone, Chrome on
Android, or any modern browser with a camera. No install, account or key.
It needs iOS 16.4 or newer. The first visit downloads about 85 MB; after that it works offline.

To publish:

1. Merge to `main`.
2. Settings > Pages > Source: **GitHub Actions**. On a free GitHub plan this
   needs a public repo; private repos need GitHub Pro or higher. Either way
   **the site itself is public**, so read the name note below first.
3. Actions > Web app > Run workflow. Later pushes to `main` publish themselves.

The link will be `https://unxpected5000.github.io/WAiNK-IT/`. Because every
URL is relative, `dist/` also works on any other HTTPS static host.

## Develop

Needs Node 22 or newer.

```bash
npm install
npm test
npm run build
npx serve dist
```

Cameras work on `localhost` and HTTPS only. Use `npm run build`, not
`expo start`: the models and worker are added by the build step.

## Name / IP note

Title chosen by the owner: **WAiNK-IT** (repo: `waink-it`).
WAiNK, GTA and all related names/art belong to Rockstar Games / Take-Two.
On 2026-12-26 the owner chose to keep the title for the public link too. The
look is inspired by the in-game app, but the logo, icons and code are original
and the fonts (Barlow Condensed, Figtree) are openly licensed. The risk stays:
Rockstar / Take-Two could object to the name or the resemblance and have the
site taken down. Changing `expo.name` in `app.json` renames the app. An app
store listing would still need a rename. See `docs/RESEARCH.md`.

## Core rules

- **No API keys, no cloud AI.** Recognition runs 100% on-device
  (pretrained model). No per-scan cost, works offline.
- **No training required for the MVP.** We start from pretrained weights;
  optional fine-tuning later happens on free cloud GPUs (Colab/Kaggle),
  not on the dev laptop. See `docs/MODELS_AND_DATA.md`.
- **Privacy first.** Photos stay on the phone. Licence plates and faces are
  blurred before any photo is saved/shared. No plate-owner lookup, ever.
- **Estimates are labelled estimates.** Value = local lookup table +
  heuristics (model, year band, condition), shown as a range, never as a
  real valuation.

## Platforms

- **Web (current):** one link for iOS, Android and desktop.
- Developed on **Windows** (Claude Code + Expo/React Native, TypeScript).
- Native builds, below, are optional later steps.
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
