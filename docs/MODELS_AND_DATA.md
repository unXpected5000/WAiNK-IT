# Models & data — WAiNK-IT

Goal: on-device car recognition for **Indian vehicles**, no API keys,
no training on the dev laptop. Research context: `RESEARCH.md`.
Vehicle catalogue/prices: `VEHICLE_DATA.md`.

**In use (2026-12-26):** zero-shot CLIP ViT-B/16 (LAION, MIT), a plate
finder and a face finder (both MIT). Sources, licences and measured accuracy:
`assets/models/MODEL_CARD.md`. The candidates below are the earlier research.

## Candidate pretrained models (pipeline proof / backbone)

| Model | Classes | Format path | Licence notes |
|---|---|---|---|
| EfficientNet-B3 fine-tuned on Stanford Cars (HF `twincar-group2/twincar-classifier`) | 196 make/model/year | PyTorch → ONNX → TFLite, or re-export via TF/Keras equivalent | Code MIT; weights trained on Stanford Cars (research/educational) — prototype only |
| EfficientNetB0 Stanford Cars (HF `Dmustache/autosnap-car-model`) | 196 | Keras `.keras` → TFLite directly | Same Stanford Cars caveat |
| ResNet50 Stanford Cars (HF `kikogazda/TwinCar-196`) | 196 | PyTorch → ONNX → TFLite | MIT project; dataset terms still apply |
| MobileNetV3 / EfficientNet-Lite ImageNet backbone (TF/Keras applications) | ImageNet 1000 (generic) | Native TFLite export, quantise int8 | Apache-2.0 weights — licence-clean backbone for our own head/kNN |
| YOLO-family detector (car bounding box) | COCO vehicles | ONNX/TFLite export | Check exact variant licence (some are AGPL) before shipping |
| MakeModel-VLM-450M (Indian make/model VLM, HF `sanskar003`) | 369 Indian classes | ~0.9 GB bf16 — server/edge only | Not phone-viable today; watch-list / teacher-model idea only |

Sources: https://huggingface.co/twincar-group2/twincar-classifier ·
https://huggingface.co/Dmustache/autosnap-car-model ·
https://huggingface.co/kikogazda/TwinCar-196 ·
https://huggingface.co/sanskar003/MakeModel-VLM-450M

Runtime: `react-native-fast-tflite` inside VisionCamera frame processors
(CoreML delegate iOS, GPU delegate Android); model as bundled asset,
Metro `assetExts` includes `tflite`. Native modules ⇒ Expo development
build required (not Expo Go). https://npm.io/package/react-native-fast-tflite ·
https://swmansion.com/blog/on-device-ai-ml-in-react-native-137918d0331b/

## Datasets

| Dataset | Coverage | Licence / use |
|---|---|---|
| Stanford Cars | 16,185 imgs, 196 classes, US-market ~2010–2012 | Non-commercial research — prototype/benchmark only https://mralbu.github.io/ai-datasets/d/stanford-cars/ |
| CompCars | Large, China-market make/model | Licence-restricted; check before any use |
| Kaggle Indian sets (e.g. Swift vs WagonR 4k imgs; used-car listings with variant/fuel/km/price) | Narrow but India-real | Per-dataset licence; verify each https://github.com/ajayrawatsap/Identify-a-Car-Model-with-Deep-Learning · https://www.kaggle.com/datasets/raghavpurohit07/used-car-listings-in-india |
| Bharatiya Vehicle Dataset (research) | Indian vehicle *types*, not make/model | Research; useful for detector/type stage https://mail.etasr.com/index.php/ETASR/article/download/12979/5877/71529 |
| Owner's own photos (Navi Mumbai streets/parking) | Exactly our distribution | Ours — the gold test set; label via in-app top-3 corrections |
| `india-new-car-prices` CSV (CarUnbox) | 1,856 variants / 224 models / 24 brands: ex-showroom price, fuel, gearbox, mileage, range, specs | **CC BY 4.0** with credit "Source: CarUnbox" — catalogue/prices, see VEHICLE_DATA.md https://dev.to/carunbox_in/a-free-csv-of-every-new-car-price-in-india-straight-from-the-carmakers-5lf |

Never commit datasets or scraped images to this repo. Link + licence
note here instead. Do not scrape CarDekho/CarWale for redistribution:
their terms prohibit scraping/data-mining and commercial reuse
(https://apis.io/api-terms/cardekho/cardekho-terms-of-service/ ·
https://apis.io/api-terms/carwale/carwale-terms-of-service/).
Maker-published prices via the CC BY dataset above are the clean path.

## The Indian-car gap and the three fixes

Stanford-Cars-style models know zero Maruti/Tata/Mahindra/India-spec
models. Fixes in cost order (plan phases M2→M4):

1. **Badge OCR first (no training).** ML Kit (Android) / Apple Vision
   (iOS) text recognition reads model badges; match against catalogue
   aliases. Strong in India: big Latin-script badges (CRETA, SWIFT,
   THAR, NEXON…). ML Kit is free/on-device/offline:
   https://developers.google.com/ml-kit/guides
2. **Embedding kNN (no training).** Frozen backbone (MobileNetV3/
   EfficientNet-Lite, or Apple Vision feature prints on iOS) embeds the
   photo; compare with shipped reference embeddings for top ~40 Indian
   models (multiple angles each). New model = new reference photos.
   Store embeddings as a small JSON/binary asset; cosine similarity in
   plain TypeScript is fast enough at this scale.
3. **Classifier-head fine-tune on free cloud GPU (light training).**
   Freeze backbone, train only the head (optionally last block) on a
   curated Indian dataset in a free Colab/Kaggle notebook (T4-class).
   This transfer-learning recipe is standard in Indian-vehicle research
   and runs in hours. Export quantised `.tflite`; laptop never trains.
   Only licence-clean data if the app may go public.

## Conversion checklist (per model)

- [ ] Record source, licence, classes, input size/normalisation in
      `assets/models/MODEL_CARD.md`
- [ ] Export TFLite (float16 first; int8 quantise if size/latency needs)
- [ ] Verify top-k outputs match the source model on 20 test photos
- [ ] Measure latency on owner's iPhone (M5) and an Android device (M2)
- [ ] Measure top-1/top-3 on held-out owner photo set; record method
      and date — no borrowed accuracy claims
- [ ] Unknown/low-confidence threshold → top-3 picker, never a forced
      single answer
