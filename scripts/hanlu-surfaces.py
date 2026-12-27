"""Remove duplicate surfaces from the authored Ninglu GLB (numpy, shapely >= 2.1).

After reimporting the courtyard run with --fix, then run without arguments to
check the shipped geometry. No geometry processing is needed at game startup.
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import struct

import numpy as np
import shapely as sh

MODEL = Path(__file__).resolve().parents[1] / 'public/models/companions/ninglu-courtyard.glb'
AXES = [(1, 2), (2, 0), (0, 1)]
# Model units, before the 0.72 world scale. Ignore float32 edge slivers.
AREA = 1e-7
PLANE = 1e-5
RECESS = .00501


def load(data):
    size, = struct.unpack_from('<I', data, 12)
    doc = json.loads(data[20:20 + size])
    raw = data[28 + size:]
    views = [raw[v['byteOffset']:v['byteOffset'] + v['byteLength']] for v in doc['bufferViews']]

    def array(index):
        a = doc['accessors'][index]
        assert not a.get('byteOffset') and 'byteStride' not in doc['bufferViews'][a['bufferView']]
        dtype = {5126: '<f4', 5123: '<u2'}[a['componentType']]
        return np.frombuffer(views[a['bufferView']], dtype).reshape(a['count'], -1)

    parts = []
    for node in doc['nodes']:
        assert set(node) == {'name', 'mesh'}
        p, = doc['meshes'][node['mesh']]['primitives']
        attributes = p['attributes']
        assert list(attributes) == ['POSITION', 'NORMAL', 'TEXCOORD_0']
        vertices = np.hstack([array(a) for a in attributes.values()])
        parts.append((node['name'], p, vertices, array(p['indices']).reshape(-1, 3)))
    return doc, views, parts


def overlaps(parts):
    """Intersect parallel triangles in their widest projection, including across nodes."""
    faces = np.concatenate([vertices[idx] for _, _, vertices, idx in parts]).astype(float)
    xyz = faces[:, :, :3]
    normals = np.cross(xyz[:, 1] - xyz[:, 0], xyz[:, 2] - xyz[:, 0])
    area = np.linalg.norm(normals, axis=1)
    normals /= np.maximum(area[:, None], 1e-12)
    major = abs(normals).argmax(axis=1)
    swatch = np.floor(faces[:, :, 6:] * 8) @ [1, 8]
    assert (swatch == swatch[:, :1]).all(), 'triangle crosses palette cells'
    glass = np.concatenate([np.full(len(idx), name.endswith(('_Shell', '_Walls', '_Trim')))
                            for name, _, _, idx in parts]) & (swatch[:, 0] == 33)

    def priority(i):
        # Keep the solid lattice over glass, stone skirting over plaster,
        # and the continuous upward floor over the bottoms of furniture.
        return (not glass[i], normals[i, 1] > .99, swatch[i, 0] == 60, area[i], i)

    for axis, axes in enumerate(AXES):
        ids = np.flatnonzero((major == axis) & (area > AREA))
        polygons = sh.polygons(xyz[ids][:, :, axes])
        a, b = sh.STRtree(polygons).query(polygons)
        keep = a < b
        a, b = a[keep], b[keep]
        dot = (normals[ids[a]] * normals[ids[b]]).sum(axis=1)
        # Opposite, separated faces can be the two sides of thin trim.
        keep = abs(dot) > .99999999
        a, b, dot = a[keep], b[keep], dot[keep]
        distances = np.einsum('ijk,ik->ij', xyz[ids[b]] - xyz[ids[a], :1], normals[ids[a]])
        gap = abs(distances).max(axis=1)
        keep = (gap < PLANE) | ((dot > 0) & (gap < RECESS) &
                               ~glass[ids[a]] & ~glass[ids[b]] & (np.ptp(distances, axis=1) < PLANE))
        a, b, gap, offset = a[keep], b[keep], gap[keep], distances[keep].mean(axis=1)
        areas = sh.area(sh.intersection(polygons[a], polygons[b]))
        for k in np.flatnonzero(areas > AREA):
            i, j = ids[a[k]], ids[b[k]]
            behind = priority(i) < priority(j) if gap[k] < PLANE else offset[k] > 0
            yield (i, j, axes) if behind else (j, i, axes)


def trim(parts, pairs):
    faces = np.concatenate([v[idx] for _, _, v, idx in parts]).astype(float)
    cutters = defaultdict(list)
    for i, j, axes in pairs:
        cutters[i].append(sh.Polygon(faces[j][:, axes]))
    changed = {}
    for i, masks in cutters.items():
        face = faces[i]
        axis = abs(np.cross(face[1, :3]-face[0, :3], face[2, :3]-face[0, :3])).argmax()
        uv = face[:, AXES[axis]]
        rest = sh.Polygon(uv).difference(sh.union_all(masks))
        triangles = sh.get_parts(sh.constrained_delaunay_triangles(rest))
        xy = sh.get_coordinates(triangles[sh.area(triangles) > 1e-10]).reshape(-1, 4, 2)[:, :3]
        # Lift cuts back to the original plane with the same winding, normals and atlas UVs.
        basis = np.linalg.inv(uv[1:] - uv[0])
        flip = np.linalg.det((xy[:, 1:] - xy[:, :1]) @ basis) < 0
        xy[flip] = xy[flip, ::-1]
        result = face[0] + (xy - uv[0]) @ basis @ (face[1:] - face[0])
        changed[i] = result.astype('<f4')

    start = 0
    for _, primitive, vertices, indices in parts:
        end = start + len(indices)
        keep = np.array([i not in changed for i in range(start, end)])
        if not keep.all():
            new = [changed[i + start] for i in np.flatnonzero(~keep)]
            rows = np.concatenate([vertices[indices[keep]], *new]).reshape(-1, 8)
            unique, idx = np.unique(rows, axis=0, return_inverse=True)
            assert len(unique) < 65536
            yield primitive, unique, idx.astype('<u2').reshape(-1, 3)
        start = end


def encode(doc, views, parts, pairs):
    def put(index, array):
        acc = doc['accessors'][index]
        views[acc['bufferView']] = array.tobytes()
        acc['count'] = len(array)
        if 'min' in acc:
            acc['min'], acc['max'] = array.min(axis=0).tolist(), array.max(axis=0).tolist()

    for p, v, idx in trim(parts, pairs):
        # The two floors and the two bedrooms originally share index accessors.
        k = p['indices']
        if sum(other['indices'] == k for _, other, _, _ in parts) > 1:
            old = doc['accessors'][k]
            p['indices'] = len(doc['accessors'])
            doc['accessors'].append(dict(old, bufferView=len(views)))
            doc['bufferViews'].append(doc['bufferViews'][old['bufferView']].copy())
            views.append(b'')
        put(p['indices'], idx.reshape(-1, 1))
        for key, arr in zip(p['attributes'].values(), (v[:, :3], v[:, 3:6], v[:, 6:])):
            put(key, arr)
    buf = bytearray()
    for meta, view in zip(doc['bufferViews'], views):
        meta.update(byteOffset=len(buf), byteLength=len(view))
        buf.extend(view)
        buf.extend(bytes(-len(buf) % 4))
    doc['buffers'][0]['byteLength'] = len(buf)
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    return (struct.pack('<4sIII4s', b'glTF', 2, 28 + len(header) + len(buf), len(header), b'JSON') +
            header + struct.pack('<I4s', len(buf), b'BIN\0') + buf)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fix', action='store_true')
    args = parser.parse_args()
    doc, views, parts = load(MODEL.read_bytes())
    pairs = list(overlaps(parts))
    print(len(parts), 'meshes,', sum(len(i) for _, _, _, i in parts), 'triangles,', len(pairs), 'overlap pairs')
    if pairs and args.fix:
        # New triangles along curved ridge ends can reveal smaller planar patches.
        for _ in range(4):
            data = encode(doc, views, parts, pairs)
            doc, views, parts = load(data)
            pairs = list(overlaps(parts))
            print('after clipping:', len(pairs), 'remaining', pairs[:4])
            if not pairs:
                break
        if not pairs:
            MODEL.write_bytes(data)
    if pairs:
        raise SystemExit('Overlapping surfaces detected')
