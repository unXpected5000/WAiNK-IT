"""Turn catalogue model names into text embeddings the app compares photos against. No training.

Re-run after `npm run catalogue` changes the model list.
Writes assets/models/labels.json (ids) and labels.bin (int8, one row per id, 512 columns).
"""
import json, pathlib
import numpy as np, open_clip, torch

ROOT = pathlib.Path(__file__).parent.parent
models = json.loads((ROOT / "src/data/catalogue.json").read_text())["models"]
clip, _, _ = open_clip.create_model_and_transforms("ViT-B-16", pretrained="laion2b_s34b_b88k")
clip.eval()
tok = open_clip.get_tokenizer("ViT-B-16")
PROMPTS = ["a photo of a {}.", "a photo of a {} car, parked on a street.", "a {}."]
GATE_CAR = ["the exterior of a car", "a photo of a car parked on a street", "the front of a car", "the rear of a car", "the side of a car"]
GATE_OTHER = ["a motorcycle or scooter", "an auto rickshaw", "a truck", "a bus", "a bicycle", "a person", "a face", "an animal",
              "a room indoors", "a building", "an empty road", "the interior of a car", "a car dashboard and steering wheel",
              "a document or page of text", "a computer or phone screen", "food", "a plant or tree", "the sky", "a wall", "a blurry dark photo",
              "a hand", "furniture", "clothes", "a toy"]


@torch.no_grad()
def embed(texts):
    e = torch.cat([clip.encode_text(tok(texts[i:i + 128])) for i in range(0, len(texts), 128)])
    return torch.nn.functional.normalize(e, dim=-1).numpy()


rows, ids = [], []
for m in models:
    name = f"{m['make']} {m.get('query', m['model'])}"
    names = [name] + ([name.replace("Maruti Suzuki", "Suzuki")] if "Maruti" in name else [])
    e = embed([p.format(n) for n in names for p in PROMPTS]).mean(0)
    rows.append(e / np.linalg.norm(e))
    ids.append(m["id"])
E = np.vstack([np.stack(rows), embed(GATE_CAR), embed(GATE_OTHER)])
scale = float(np.abs(E).max() / 127)
np.round(E / scale).astype("int8").tofile(ROOT / "assets/models/labels.bin")
(ROOT / "assets/models/labels.json").write_text(json.dumps(
    {"dim": E.shape[1], "scale": scale, "ids": ids, "gateCar": len(GATE_CAR), "gateOther": GATE_OTHER}))
print(E.shape, scale)
