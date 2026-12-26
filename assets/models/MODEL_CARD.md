# Model card

All models run in the browser through ONNX Runtime Web (WebAssembly, one thread). Nothing was trained for this app.

| File | What | Source | Licence | Input |
|---|---|---|---|---|
| `clip-b16-q4.onnx.part0-3` (57 MB) | Car recognition: CLIP ViT-B/16 image encoder, 4-bit weights | [laion/CLIP-ViT-B-16-laion2B-s34B-b88K](https://huggingface.co/laion/CLIP-ViT-B-16-laion2B-s34B-b88K) | MIT | 224x224 RGB, CLIP mean/std |
| `labels.bin`, `labels.json` | Text embeddings for our 331 catalogue models, plus "is it a car" prompts | `ml/build_labels.py` | Ours | n/a |
| `plate-yolov9t-256.onnx` (8 MB) | Number plate finder, used only to blur | [open-image-models](https://github.com/ankandrew/open-image-models) | MIT | 256x256 letterboxed, 0..1 |
| `face-ultraface-320.onnx` (1 MB) | Face finder, used only to blur | [Ultra-Light-Fast-Generic-Face-Detector-1MB](https://github.com/Linzaer/Ultra-Light-Fast-Generic-Face-Detector-1MB) RFB-320 | MIT | 320x240, (v-127)/128 |
| `outline-lraspp-320.onnx` (3.5 MB) | Car silhouette, used only for the scan effect | torchvision [LR-ASPP MobileNetV3](https://pytorch.org/vision/stable/models/lraspp.html), `COCO_WITH_VOC_LABELS_V1`, via `ml/export_outline.py` | BSD 3-Clause | 320x320 RGB, ImageNet mean/std |

The model file is split into parts so a dropped mobile download retries one part, not all 57 MB.

## How recognition works

The photo embedding is compared with the text embedding of every catalogue model name (zero-shot). To support a new
car, add it to the catalogue, then run `python ml/build_labels.py`. No training.

## Measured accuracy (2026-12-26)

Shipped files, 331 possible answers:

| Passed the car check | Top 1 | Top 3 | Top 5 |
|---|---|---|---|
| 181 of 240 photos | 75.7% | 86.2% | 88.4% |

The other 59 were mostly interior or detail shots, rejected by the car check. A 61-photo sample run through the built
app in Chromium gave 46 top-1 and 56 top-5, in line with the table.

By the app's own confidence (this sets the thresholds in `src/lib/ml/decode.ts`):

| Confidence | Photos | Correct |
|---|---|---|
| 0.8 and up ("strong") | 85 | 99% |
| 0.6 to 0.8 ("likely", asks to confirm) | 39 | 85% |
| below 0.6 ("unsure", asks which one) | 57 | 35% |

**Read these with care.** The photos were a random sample (up to 8 per listing) of 29 models sold in India, from the
public `Unit293/car_models_3887` set. They are mostly clean press photos, often of export versions, so expect lower accuracy on Indian streets.
The confidence thresholds were chosen on this same set. That dataset is scraped, so it was used only for measuring; no images or anything derived from them ship here.
Next step: measure on the owner's own street photos.

## Tried and rejected

| Option | Result (same photos; car check differs slightly) |
|---|---|
| ViT-B/16 full precision | 85% top 1, 91% top 3, but about 345 MB |
| ViT-B/16, 8-bit dynamic | 73% top 1: faster, but loses too much |
| ViT-B/16, 4-bit (shipped) | 81% top 1, 91% top 3 under the looser comparison setup |
| ViT-B/32, 8-bit | 70% top 1, 87% top 3 at 96 MB |
| TinyCLIP 40M/32, 8-bit | 56% top 1, 76% top 3 |
| U²-Netp for the outline | Cleaner edge, but about 1.6 s per frame in the browser against 0.13 s for LR-ASPP |
| Badge OCR (tesseract.js) | Read a model badge correctly in 4 of 181 photos; not worth the download |
