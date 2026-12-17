# Prepares a fast-neural-style model for the test page: any input size (its layers allow it),
# weights stored as float16 and cast back to float32 when loaded (half the file, same model).
import sys
import numpy as np
import onnx
from onnx import helper, numpy_helper, TensorProto

source, target = sys.argv[1], sys.argv[2]
model = onnx.load(source)
graph = model.graph
for tensor in [graph.input[0], graph.output[0]]:
    dims = tensor.type.tensor_type.shape.dim
    dims[2].dim_param = "height"
    dims[3].dim_param = "width"
weights = {w.name for w in graph.initializer}
inputs = [i for i in graph.input if i.name not in weights]
del graph.input[:]
graph.input.extend(inputs)
casts = []
for index, weight in enumerate(list(graph.initializer)):
    if weight.data_type != TensorProto.FLOAT:
        continue
    name = weight.name
    weight.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(weight).astype(np.float16), name + "__fp16"))
    casts.append(helper.make_node("Cast", [name + "__fp16"], [name], to=TensorProto.FLOAT, name=f"weight_cast_{index}"))
for node in reversed(casts):
    graph.node.insert(0, node)
onnx.checker.check_model(model)
onnx.save(model, target)
print("saved", target, [i.name for i in graph.input], [o.name for o in graph.output])
