"""Export the car-outline model used by the scan effect. Pretrained, no training.

LR-ASPP MobileNetV3 from torchvision; the output is P(car) + P(bus) per pixel. Convolution weights are stored as
int8 and expanded when the app loads them, so the download is 3.5 MB and the maths stays full precision.
"""
import pathlib, tempfile
import numpy as np, onnx, torch
from onnx import helper, numpy_helper
from onnxruntime.quantization.shape_inference import quant_pre_process
from torchvision.models.segmentation import lraspp_mobilenet_v3_large

OUT = pathlib.Path(__file__).parent.parent / "assets/models/outline-lraspp-320.onnx"
net = lraspp_mobilenet_v3_large(weights="COCO_WITH_VOC_LABELS_V1").eval()


class CarMask(torch.nn.Module):
    def __init__(self):
        super().__init__()
        self.net = net

    def forward(self, x):
        p = self.net(x)["out"].softmax(1)
        return p[:, 7:8] + p[:, 6:7]


with tempfile.TemporaryDirectory() as d:
    torch.onnx.export(CarMask(), (torch.randn(1, 3, 320, 320),), f"{d}/a.onnx", input_names=["image"],
                      output_names=["mask"], opset_version=17, dynamo=False)
    quant_pre_process(f"{d}/a.onnx", f"{d}/b.onnx", skip_symbolic_shape=True)
    model = onnx.load(f"{d}/b.onnx")

graph = model.graph
weights = {i.name: i for i in graph.initializer}
for node in list(graph.node):
    name = node.input[1] if node.op_type == "Conv" else None
    if name not in weights:
        continue
    w = numpy_helper.to_array(weights[name]).astype("float32")
    if w.size < 2000:
        continue
    scale = np.abs(w).max(axis=(1, 2, 3)) / 127
    scale[scale == 0] = 1
    graph.initializer.remove(weights.pop(name))
    graph.initializer.extend([
        numpy_helper.from_array(np.round(w / scale[:, None, None, None]).astype("int8"), name + "_q"),
        numpy_helper.from_array(scale, name + "_s"),
        numpy_helper.from_array(np.zeros(len(scale), "int8"), name + "_z")])
    graph.node.insert(0, helper.make_node("DequantizeLinear", [name + "_q", name + "_s", name + "_z"], [name], axis=0))
onnx.save(model, OUT)
print(OUT.stat().st_size)
