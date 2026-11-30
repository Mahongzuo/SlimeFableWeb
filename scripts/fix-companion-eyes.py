"""Soften the two starter animals' eye meshes in place, without rebaking their rigs."""
import hashlib
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / 'public/models/companions'
CATALOG = ROOT / 'src/home/ecology/catalog.generated.json'
REVISION = 'soft-eye-v2'

def adjust(path, material_name, scale, inset):
    data = path.read_bytes()
    magic, version, total, json_length, json_type = struct.unpack_from('<4sIIII', data)
    assert (magic, version, total, json_type) == (b'glTF', 2, len(data), 0x4e4f534a)
    end = 20 + json_length
    original = json.loads(data[20:end])
    asset = original['asset']
    if asset.get('extras', {}).get('slimefableEyeRevision') == REVISION:
        return data

    bin_length, bin_type = struct.unpack_from('<II', data, end)
    assert bin_type == 0x004e4942 and end + 8 + bin_length == total
    payload = bytearray(data[end + 8:])
    eye_index = next(i for i, material in enumerate(original['materials']) if material['name'] == material_name)
    accessor_ids = {p['attributes']['POSITION'] for m in original['meshes'] for p in m['primitives']
                    if p.get('material') == eye_index}
    assert len(accessor_ids) == 1
    accessor = original['accessors'][accessor_ids.pop()]
    assert accessor['type'] == 'VEC3' and accessor['componentType'] == 5126 and 'sparse' not in accessor
    view = original['bufferViews'][accessor['bufferView']]
    offset = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    stride = view.get('byteStride', 12)
    points = [struct.unpack_from('<3f', payload, offset + i * stride) for i in range(accessor['count'])]

    def midpoint(group):
        return tuple((min(axis) + max(axis)) / 2 for axis in zip(*group))

    centers = {side: midpoint([p for p in points if (p[0] > 0) == side]) for side in (False, True)}
    edited = []
    for i, p in enumerate(points):
        cx, cy, cz = centers[p[0] > 0]
        # The head faces +Z. Recess the forward surface and pull the lateral bulge toward the head.
        q = (cx + (p[0] - cx) * scale - (inset * .45 if p[0] > 0 else -inset * .45),
             cy + (p[1] - cy) * scale, cz + (p[2] - cz) * scale - inset)
        struct.pack_into('<3f', payload, offset + i * stride, *q)
        edited.append(struct.unpack_from('<3f', payload, offset + i * stride))
    accessor['min'] = list(map(min, zip(*edited)))
    accessor['max'] = list(map(max, zip(*edited)))
    material = original['materials'][eye_index]
    material['pbrMetallicRoughness']['roughnessFactor'] = .55
    coat = material['extensions']['KHR_materials_clearcoat']
    coat.update(clearcoatFactor=.06, clearcoatRoughnessFactor=.50)
    asset.setdefault('extras', {})['slimefableEyeRevision'] = REVISION

    header = json.dumps(original, ensure_ascii=False, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    total = 28 + len(header) + len(payload)
    result = struct.pack('<4sIIII', b'glTF', 2, total, len(header), json_type) + header
    result += struct.pack('<II', len(payload), bin_type) + payload
    path.write_bytes(result)
    return result

if __name__ == '__main__':
    rows = json.loads(CATALOG.read_text(encoding='utf-8'))
    for name, material, scale, inset in [
        ('orange-tabby', 'Eye_Gold', .75, .00135),
        ('lop-eared-rabbit', 'Eye_Dark', .65, .00205),
    ]:
        for suffix in ('', '-far'):
            filename = name + suffix + '.glb'
            data = adjust(MODELS / filename, material, scale, inset)
            for row in rows:
                if row.get('model') == '/models/companions/' + filename:
                    row['bytes'] = len(data)
                    row['sha256'] = hashlib.sha256(data).hexdigest()
    CATALOG.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
