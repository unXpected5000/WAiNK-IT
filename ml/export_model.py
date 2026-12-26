"""Export the pretrained CLIP image encoder to a 4-bit ONNX file. No training happens here.

Run on Colab/cloud:  pip install -r ml/requirements.txt && python ml/export_model.py
Writes assets/models/clip-b16-q4.onnx.partN (split so phones can resume a dropped download).
"""
import json, pathlib, tempfile
import onnx, open_clip, torch
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer
from onnxruntime.quantization.shape_inference import quant_pre_process

OUT = pathlib.Path(__file__).parent.parent / "assets/models"
PART = 15_000_000
torch.backends.mha.set_fastpath_enabled(False)
clip, _, _ = open_clip.create_model_and_transforms("ViT-B-16", pretrained="laion2b_s34b_b88k")


class ImageEncoder(torch.nn.Module):
    def __init__(self):
        super().__init__()
        self.visual = clip.visual

    def forward(self, x):
        return torch.nn.functional.normalize(self.visual(x), dim=-1)


with tempfile.TemporaryDirectory() as d:
    raw, prep, q4 = f"{d}/raw.onnx", f"{d}/prep.onnx", f"{d}/q4.onnx"
    torch.onnx.export(ImageEncoder().eval(), (torch.randn(1, 3, 224, 224),), raw, input_names=["pixel_values"],
                      output_names=["embed"], opset_version=17, dynamo=False)
    quant_pre_process(raw, prep, skip_symbolic_shape=True)
    q = MatMulNBitsQuantizer(onnx.load(prep), bits=4, block_size=32, is_symmetric=True, accuracy_level=4)
    q.process()
    onnx.save(q.model.model, q4)
    data = pathlib.Path(q4).read_bytes()

for old in OUT.glob("clip-b16-q4.onnx.part*"):
    old.unlink()
parts = []
for i in range(0, len(data), PART):
    name = f"clip-b16-q4.onnx.part{i // PART}"
    (OUT / name).write_bytes(data[i:i + PART])
    parts.append(name)
(OUT / "clip-b16-q4.json").write_text(json.dumps({"bytes": len(data), "parts": parts}, indent=2) + "\n")
print(len(data), parts)
