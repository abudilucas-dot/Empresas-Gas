import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";

test("P45 has no coincident faces or inverted conversion normals", () => {
  const bytes = gunzipSync(readFileSync(new URL("../dist/assets/models/p45.glb.gz", import.meta.url)));
  assert.equal(bytes.readUInt32LE(0), 0x46546c67);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const jsonLength = bytes.readUInt32LE(12);
  const model = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
  const binary = bytes.subarray(28 + jsonLength);
  function attribute(index) {
    const accessor = model.accessors[index], view = model.bufferViews[accessor.bufferView];
    const components = accessor.type === "VEC3" ? 3 : 1;
    const size = accessor.componentType === 5123 ? 2 : 4;
    const read = accessor.componentType === 5126 ? "readFloatLE" : size === 2 ? "readUInt16LE" : "readUInt32LE";
    return Array.from({ length: accessor.count }, (_, vertex) => Array.from({ length: components }, (_, axis) =>
      binary[read]((view.byteOffset ?? 0) + (accessor.byteOffset ?? 0) + vertex * (view.byteStride ?? components * size) + axis * size)));
  }
  const surfaces = new Set();
  assert(model.nodes.some((node) => node.extras.viewerPart === "handle"));
  for (const mesh of model.meshes) for (const primitive of mesh.primitives) {
    const positions = attribute(primitive.attributes.POSITION);
    const normals = attribute(primitive.attributes.NORMAL);
    const indices = attribute(primitive.indices).flat();
    for (let offset = 0; offset < indices.length; offset += 3) {
      const ids = indices.slice(offset, offset + 3), [a, b, c] = ids.map((id) => positions[id]);
      const key = [a, b, c].map((point) => point.join(",")).sort().join(";");
      assert(!surfaces.has(key), "Duplicate surface would cause flickering shading");
      surfaces.add(key);
      const u = b.map((value, axis) => value - a[axis]), v = c.map((value, axis) => value - a[axis]);
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const normal = [0, 1, 2].map((axis) => ids.reduce((sum, id) => sum + normals[id][axis], 0) / 3);
      assert(cross.reduce((sum, value, axis) => sum + value * normal[axis], 0) >= -1e-10, "Normals must agree with face winding");
    }
  }
});
