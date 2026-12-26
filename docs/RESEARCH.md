# Research — WAiNK-IT (WAiNK-inspired real-life car scanner)

Wide internet check done 2026-12-26. Sources linked inline; treat
fan-guide/app-marketing claims as reported, not verified, where noted.

## 1. What WAiNK does in GTA VI

WAiNK is the in-game phone scanner: on foot, aim at a parked car, hold to
scan, and a card shows make/model, **Access** (Unlocked/Locked/Key Cloner),
**Security** (Alarmed or not), **Tracker** (None/Standard/Advanced),
**Sell Value** and **Cost to Register**, with extra pages for specs/stats.
It also scans landmarks/collectibles, and scanned vehicle models count
toward collection progress/trophies.
Sources: https://neonatlasguide.com/gameplay/gta-6-waink-app-car-scanner/ ·
https://guidedistrict.com/en/gta-6/vehicles/waink/ ·
https://leonidaguide.site/beginner-tips/gta-6-waink-app-how-to-use-scan-cars-locations

Real-life translation: the collectible loop (scan → identify → value →
garage/collection) transfers directly. Lock/alarm/tracker status does
**not** — no phone can read that from a photo, and pretending to would be
both fake and creepy. WAiNK-IT keeps: identification, value estimate,
rarity, collection log. It drops the theft mechanics entirely.

## 2. Existing real-life clones (what we're up against / can learn from)

- **CarDex – Scan & Collect Cars** (iOS + Android, since Jun 2026):
  scan → make/model + estimated value → garage, rarity, trading,
  leaderboards. Positions itself as "the real-life WAiNK" while stating it
  is independent of Rockstar. https://www.trycardex.com/waink-app-real-life
- **WAiNK In Public** (fan website, Dec 2026): phone-browser scanner,
  hold-to-scan ~3s, make/model + value + rarity tiers/streaks/bounties,
  leaderboard. Reported to blur faces/plates on-device before upload —
  i.e. identification happens server-side. Coverage:
  https://gta6smash.com/news/gta-6-waink-in-public-real-life-car-scanner-rules/ ·
  https://newgta6.com/news/gta-6-waink-app-real-life-waink-in-public-scan-cars
- Several unofficial App Store apps using the WAiNK name appeared after
  GTA VI launch; none is Rockstar's. One reported variant runs on-device
  via Apple Intelligence. https://stringers.io/en/apps/ios_6838003720.html

Takeaway: demand is proven and the loop is validated, but the visible
clones lean on cloud AI (API cost, privacy trade-off) and/or Rockstar's
name. WAiNK-IT's differentiators: **fully on-device, no account, no API
cost, original branding, tuned for Indian cars.**

## 3. Can we build it with simple coding, no API keys, no training?

Yes — this is the recommended route. Three on-device building blocks,
all free and keyless:

1. **Pretrained car classifier (the "brain").** Fine-grained car
   make/model classifiers already exist as downloadable weights, e.g.
   EfficientNet-B3/B0 and ResNet50 fine-tuned on Stanford Cars (196
   make/model/year classes) on Hugging Face:
   https://huggingface.co/twincar-group2/twincar-classifier ·
   https://huggingface.co/Dmustache/autosnap-car-model ·
   https://huggingface.co/kikogazda/TwinCar-196
   Convert to `.tflite` (quantised, a few MB) and run it in React Native
   via `react-native-vision-camera` frame processors +
   `react-native-fast-tflite` (CoreML delegate on iOS, GPU on Android):
   https://swmansion.com/blog/on-device-ai-ml-in-react-native-137918d0331b/ ·
   https://npm.io/package/react-native-fast-tflite
   Caveat: these weights are trained on Stanford Cars — see licence and
   coverage limits in `MODELS_AND_DATA.md`. They prove the pipeline; they
   are not the final Indian-car brain.
2. **Built-in platform ML for OCR/detection (no training at all).**
   - Android/iOS: **Google ML Kit** — free, on-device, offline; text
     recognition, image labelling, object detection/tracking, face
     detection (useful for blur). https://developers.google.com/ml-kit/guides
   - iOS: **Apple Vision** — `VNRecognizeTextRequest` (OCR),
     `VNClassifyImageRequest` (general classification),
     `VNGenerateImageFeaturePrintRequest` (image embeddings for
     similarity/kNN), face detection; runs on the Neural Engine, offline,
     no per-request cost. https://www.bitcot.com/vision-framework-in-swift-for-ios-development/ ·
     https://blakecrosley.com/blog/vision-framework-built-in
   Badge text ("CRETA", "SWIFT", "THAR") read by OCR + matched against a
   local catalogue is a surprisingly strong signal in India, where model
   badges are large and Latin-script.
3. **Local data tables (plain coding).** Car catalogue (make/model/body/
   segment/years), indicative value bands, rarity tiers — JSON in the
   app. Value = band × age/condition heuristics, shown as a range
   labelled "estimate". No API, no scraping at runtime.

**Fusion logic (simple code, big win):** classifier top-k + OCR badge
match + body-type sanity check → confidence score → if low, show top-3
candidates and let the user tap the right one (which also builds our
labelled test set). This is how the MVP feels smart without any training.

## 4. The Indian-car problem (the real challenge)

Stanford Cars (16,185 images, 196 classes, mostly US-market 2010–2012
models; non-commercial research licence) has no Maruti Suzuki, Tata,
Mahindra or India-spec Hyundai/Kia models — i.e. most cars Aadit will
actually scan in Navi Mumbai. https://mralbu.github.io/ai-datasets/d/stanford-cars/
CompCars is larger but China-market and licence-restricted. Indian
vehicle datasets exist but are mostly vehicle-*type* (car/bike/truck/
rickshaw), not make/model: e.g. Bharatiya Vehicle Dataset work
https://mail.etasr.com/index.php/ETASR/article/download/12979/5877/71529
and small Kaggle sets (e.g. Swift vs WagonR, 4,000 images)
https://github.com/ajayrawatsap/Identify-a-Car-Model-with-Deep-Learning
A 450M vision-language model fine-tuned for Indian make/model (369
classes) exists on Hugging Face but at ~0.9 GB it is a server/edge model,
not a phone model, and reports weak long-tail accuracy:
https://huggingface.co/sanskar003/MakeModel-VLM-450M

Solutions, cheapest first (detail in `MODELS_AND_DATA.md`):
1. **OCR-badge-first** identification for Indian models (no training).
2. **Embedding kNN:** use a pretrained backbone (or Apple Vision feature
   prints) to embed photos; ship a small reference set of labelled
   embeddings for the top ~40 Indian models; nearest-neighbour match.
   Adding a model = adding reference photos, no training run.
3. **Transfer learning on free cloud GPU:** freeze the backbone, train
   only a new classifier head on a curated Indian dataset in a free
   Colab/Kaggle notebook (T4-class GPU, hours not days). This is the
   standard recipe in the Indian-vehicle literature above. The laptop
   only downloads the finished `.tflite`.

## 5. Options compared

| Route | Cost | Training | Accuracy ceiling | Verdict |
|---|---|---|---|---|
| Cloud vision API (keys) | per-scan ₹, needs account/backend | none | high | **Rejected** — owner said no API keys; privacy + running cost |
| Simple coding: pretrained model + OCR + local tables | ₹0 | none | medium; weak on Indian models until kNN/fine-tune | **MVP route** |
| Embedding kNN reference set | ₹0 | none (collect reference photos) | medium-high for covered models | **Phase 2** |
| Fine-tune head on Colab/Kaggle free GPU | ₹0 | hours, cloud | highest on-device | **Phase 3, if needed** |
| Train from scratch | hardware we don't have | days-weeks | — | **Never** |
| On-phone VLM (450M+) | ₹0 but ~1 GB model | none | unproven on phone, slow | Watch-list only |

## 6. Platforms: Windows dev, iOS + Android targets

- **Expo/React Native from Windows** is the pragmatic stack: one
  TypeScript codebase, Android builds locally for free, iOS builds in
  the cloud with EAS Build (`eas build -p ios` compiles on Expo's Macs).
- **iOS reality check:** Expo Go on the iPhone is free for UI work, but
  native modules (VisionCamera, fast-tflite, ML Kit) need a development
  build. From Windows that means EAS cloud build + signing, which needs
  the **Apple Developer Program at $99/year**; TestFlight/App Store also
  need it. EAS free plan includes a limited number of iOS builds/month.
  https://expo.dev/blog/apple-developer-program-explained-free-vs-paid ·
  https://expo.dev/articles/testing-and-previewing/test-ios-app-without-mac
- **Android:** local dev builds on Windows are free; Google Play
  publishing is a one-time $25 if/when we publish.
- Flutter was the alternative (good ML Kit plugins:
  https://pub.dev/packages/google_ml_kit) but React Native matches the
  owner's existing React/TypeScript skills and Sleet codebase habits.

**Sequencing call:** build cross-platform, prove native ML on Android
first (free, local, fast iteration), keep iOS UI honest via Expo Go,
then do the EAS iOS dev build once the owner enrols in the Apple
Developer Program. The owner's iPhone is the primary *target* device;
Android-first is purely a build-cost/iteration decision.

## 7. Legal / IP / privacy guardrails

- Title WAiNK-IT (owner-chosen) is fine for this private repo/personal
  use with original design/art. Don't ship Rockstar art/UI/sounds, and
  a public release would need a rename away from Rockstar's WAiNK —
  existing public clones using the WAiNK name are exposed to takedown.
- Model/dataset licences must be checked before any public release —
  Stanford-Cars-derived weights are research/non-commercial. Fine for a
  private prototype; a public launch needs licence-clean weights (our
  own fine-tune from an Apache/MIT backbone on properly-licensed data).
- Plates/faces: blur before saving/sharing; no owner lookup; photos stay
  on-device in MVP. This is also a selling point vs cloud clones.
- Value figures: labelled estimates only.

## 8. Indian vehicle data: prices, specs, tags (owner requirement)

The card must show Indian-model detail: fuel type
(petrol/diesel/CNG/hybrid/electric), claimed ARAI mileage (kmpl, km/kg
for CNG, km/kWh + range for EV), generation/model years, variant, tags,
and estimated new (ex-showroom/on-road) + used/resale prices, kept
updated without API keys.

- **Clean source found:** `india-new-car-prices` by CarUnbox — CC BY 4.0,
  1,856 variants / 224 models / 24 brands from maker-published data,
  with ex-showroom price, fuel, gearbox, mileage, battery/range and
  specs per variant, plus a road-tax-by-state file. Credit "Source:
  CarUnbox". https://dev.to/carunbox_in/a-free-csv-of-every-new-car-price-in-india-straight-from-the-carmakers-5lf
- **Avoid:** scraping CarWale/CarDekho (terms prohibit scraping,
  data-mining and commercial reuse) and paid scraper APIs (keys/cost).
  https://apis.io/api-terms/cardekho/cardekho-terms-of-service/ ·
  https://apis.io/api-terms/carwale/carwale-terms-of-service/
- **Update path, no keys:** bundled catalogue → refresh via app updates
  (re-import CSV) → optional static `catalogue.json` fetched from this
  repo (GitHub raw, no key/account; bundled fallback offline).
- **Used-price estimate:** depreciation-curve heuristics anchored on
  reported Indian retention (~79/67/59% of on-road at 1/3/5 years) with
  IRDAI IDV schedule as floor reference; always a labelled range.
  https://toffeetools.com/used-car-price-calculator
- **Variant limits:** fuel/variant/year are often not visible in a
  photo. Show possible variants grouped by fuel, use badge OCR to
  narrow, let the user confirm. Full schema + rules: `VEHICLE_DATA.md`.
