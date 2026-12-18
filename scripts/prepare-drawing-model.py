# Builds the drawing styles' models (src/styles/models/sketch.onnx, ink.onnx) from the author's own
# weights: "Informative Drawings" (Caroline Chan, Fredo Durand, Phillip Isola, 2022), MIT licence.
# Not part of any build; run by hand, with the Python packages numpy and onnx:
#
#   python scripts/prepare-drawing-model.py <netG_A_latest.pth> <target.onnx>
#
# The weights: model.zip, linked in https://github.com/carolineec/informative-drawings (README).
#   sketch.onnx  from model/anime_style/netG_A_latest.pth
#   ink.onnx     from model/opensketch_style/netG_A_latest.pth
# Never model/contour_style: trained on drawings for non-commercial use only (CC BY-NC-SA).
#
# The network is written out here as ONNX, layer by layer as in the author's model.py (Generator
# with 3 residual blocks): RGB 0..1 in, grey 0..1 out (1 = paper), any size. The weights are stored
# as float16 and cast back to float32 when loaded (half the file). A .pth file is a Python pickle,
# which could run code: only its names and raw numbers are read here, nothing is executed.
import pickletools
import sys
import zipfile

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper

SHAPES = {
    "model0.1": (64, 3, 7, 7),
    "model1.0": (128, 64, 3, 3),
    "model1.3": (256, 128, 3, 3),
    **{f"model2.{block}.conv_block.{conv}": (256, 256, 3, 3) for block in range(3) for conv in (1, 5)},
    "model3.0": (256, 128, 3, 3),  # transposed: input channels first
    "model3.3": (128, 64, 3, 3),
    "model4.1": (1, 64, 7, 7),
}


def read_weights(path):
    archive = zipfile.ZipFile(path)
    pickle = next(name for name in archive.namelist() if name.endswith("data.pkl"))
    folder = pickle[: -len("data.pkl")] + "data/"
    storages, name = {}, None
    for _, argument, _ in pickletools.genops(archive.read(pickle)):
        if not isinstance(argument, str):
            continue
        if argument.endswith((".weight", ".bias")):
            name = argument
        elif argument.isdigit() and name and name not in storages:
            storages[name] = argument
    weights = {}
    for layer, shape in SHAPES.items():
        bias = shape[1] if layer.startswith("model3") else shape[0]
        for part, wanted in (("weight", shape), ("bias", (bias,))):
            key = f"{layer}.{part}"
            weights[key] = np.frombuffer(archive.read(folder + storages.pop(key)), np.float32).reshape(wanted)
    if storages:
        raise SystemExit(f"weights this script does not know: {list(storages)}")
    return weights


def build(weights):
    nodes, initializers, count = [], [], 0

    def constant(name, values):
        initializers.append(numpy_helper.from_array(values, name))
        return name

    def weight(name):
        constant(f"{name}__fp16", weights[name].astype(np.float16))
        nodes.append(helper.make_node("Cast", [f"{name}__fp16"], [name], to=TensorProto.FLOAT))
        return name

    def step(kind, inputs, **attributes):
        nonlocal count
        count += 1
        nodes.append(helper.make_node(kind, inputs, [f"x{count}"], name=f"{kind}_{count}", **attributes))
        return f"x{count}"

    def reflect(x, size):
        return step("Pad", [x, f"pad{size}"], mode="reflect")

    def conv(x, layer, **attributes):
        kind = "ConvTranspose" if layer.startswith("model3") else "Conv"
        return step(kind, [x, weight(f"{layer}.weight"), weight(f"{layer}.bias")], **attributes)

    def norm(x, channels):
        # The author's normalisation has no weights of its own.
        return step("InstanceNormalization", [x, f"ones{channels}", f"zeros{channels}"], epsilon=1e-5)

    for size in (1, 3):
        constant(f"pad{size}", np.array([0, 0, size, size] * 2, np.int64))
    for channels in (64, 128, 256):
        constant(f"ones{channels}", np.ones(channels, np.float32))
        constant(f"zeros{channels}", np.zeros(channels, np.float32))

    halve = dict(kernel_shape=[3, 3], strides=[2, 2], pads=[1] * 4)
    x = step("Relu", [norm(conv(reflect("input", 3), "model0.1", kernel_shape=[7, 7]), 64)])
    x = step("Relu", [norm(conv(x, "model1.0", **halve), 128)])
    x = step("Relu", [norm(conv(x, "model1.3", **halve), 256)])
    for block in range(3):
        y = conv(reflect(x, 1), f"model2.{block}.conv_block.1", kernel_shape=[3, 3])
        y = step("Relu", [norm(y, 256)])
        y = norm(conv(reflect(y, 1), f"model2.{block}.conv_block.5", kernel_shape=[3, 3]), 256)
        x = step("Add", [x, y])
    x = step("Relu", [norm(conv(x, "model3.0", output_padding=[1, 1], **halve), 128)])
    x = step("Relu", [norm(conv(x, "model3.3", output_padding=[1, 1], **halve), 64)])
    x = conv(reflect(x, 3), "model4.1", kernel_shape=[7, 7])
    nodes.append(helper.make_node("Sigmoid", [x], ["output"]))

    value = helper.make_tensor_value_info
    graph = helper.make_graph(
        nodes,
        "informative-drawings",
        [value("input", TensorProto.FLOAT, [1, 3, "height", "width"])],
        [value("output", TensorProto.FLOAT, [1, 1, "height_out", "width_out"])],
        initializers,
    )
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 17)])
    model.ir_version = 8
    onnx.checker.check_model(model)
    return model


onnx.save(build(read_weights(sys.argv[1])), sys.argv[2])
print("saved", sys.argv[2])
