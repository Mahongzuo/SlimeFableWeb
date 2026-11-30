"""Bake palette-coloured floor paint onto one mipmapped surface in a sports GLB."""
import copy
import io
import json
import struct

import numpy as np
import shapely
from PIL import Image, ImageDraw
from shapely.geometry import Polygon


def pool_shell_face(role, points):
    """Keep the plinth shell and the faces looking into the basin opening."""
    low, high = points.min(axis=0), points.max(axis=0)
    nx, ny, nz = np.cross(points[1]-points[0], points[2]-points[0])
    if role == 'Deck':
        # Shallow deck boxes are inside the chamfered plinth or overlap the basin wall.
        if abs(ny) < 1.e-5 and abs(high[1]) < 1.e-5 and (abs(low[1]+.26) < 1.e-5 or abs(low[1]+.16) < 1.e-5):
            return None
        return points
    fixed_x = abs(high[0] - low[0]) < 1.e-5
    fixed_z = abs(high[2] - low[2]) < 1.e-5
    if not (fixed_x or fixed_z):
        return points
    x, y, z = low
    if fixed_z and abs(abs(z)-7.5) < 1.e-5 and np.all((abs(points[:,0])>12.42)&(abs(points[:,0])<12.46)):
        return None  # The thin wall trim ends against the adjacent wall.
    if abs(y + 1.6) > 1.e-5:
        return points
    if x >= 7.49999 and high[0] <= 10.20001 and z >= -10.50001 and high[2] <= -7.49999:
        # The steps were individually closed boxes. Only the .16 m front riser
        # is exposed between consecutive treads. The basin walls close the sides.
        if fixed_x and .29 < high[2]-z < .31:
            return None
        if fixed_z and high[0]-x > 2.6:
            if nz <= 0:
                return None
            points[:,1] = np.maximum(points[:,1], high[1]-.16)
            return points
    if abs(high[1]) > 1.e-5:
        return points
    if fixed_x and abs(abs(x)-12.5) < 1.e-5:
        if nx*x < 0 and high[2]-z > 15:
            points[:,2] = np.clip(points[:,2], -7.5, 7.5)
            return points
    elif fixed_z and abs(abs(z)-7.5) < 1.e-5:
        if nz*z < 0 and high[0]-x > 2:
            return points
    elif fixed_x and high[2]-z > 2.9:
        if (abs(x-7.5) < 1.e-5 and nx > 0) or (abs(x-10.2) < 1.e-5 and nx < 0):
            return points
    return None


def bake_sports_floor(source, output):
    glb = source.read_bytes()
    json_size = struct.unpack_from('<I', glb, 12)[0]
    doc = json.loads(glb[20:20 + json_size])
    binary = bytearray(glb[28 + json_size:])

    def view_bytes(index):
        view = doc['bufferViews'][index]
        start = view.get('byteOffset', 0)
        return binary[start:start + view['byteLength']]

    def array(index):
        a = doc['accessors'][index]
        dtype = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        cols = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(view_bytes(a['bufferView']), dtype=dtype,
                             count=a['count']*cols, offset=a.get('byteOffset', 0)).reshape(-1, cols)

    def append_view(data, target=None):
        binary.extend(b'\0' * (-len(binary) % 4))
        view = dict(buffer=0, byteOffset=len(binary), byteLength=len(data))
        if target:
            view['target'] = target
        doc['bufferViews'].append(view)
        binary.extend(data)
        return len(doc['bufferViews']) - 1

    def accessor(values, kind):
        indices = kind == 'SCALAR'
        arr = np.array(values, dtype='<u4' if indices else '<f4')
        item = dict(bufferView=append_view(arr.tobytes(), 34963 if indices else 34962),
                    componentType=5125 if indices else 5126, count=len(arr), type=kind)
        if kind == 'VEC3':
            item.update(min=arr.min(axis=0).tolist(), max=arr.max(axis=0).tolist())
        doc['accessors'].append(item)
        return len(doc['accessors']) - 1

    image = Image.open(io.BytesIO(view_bytes(doc['images'][0]['bufferView']))).convert('RGB')
    layers = {}
    hosts = {}
    for node in doc['nodes']:
        if 'mesh' not in node:
            continue
        role = node['name'].split('_')[-1]
        if role not in ('Court', 'Pitch', 'Ground', 'Deck', 'Basin'):
            continue
        mesh = doc['meshes'][node['mesh']]
        prim, = mesh['primitives']
        pos = array(prim['attributes']['POSITION'])
        pool_shell = output.stem == 'swim' and role in ('Deck', 'Basin')
        trimmed = pos.copy() if pool_shell and role == 'Basin' else None
        uv = array(prim['attributes']['TEXCOORD_0'])
        triangles = array(prim['indices']).reshape(-1, 3)
        keep = []
        for ids in triangles:
            points = pos[ids]
            if pool_shell:
                points = pool_shell_face(role, points)
                if points is None:
                    continue
                if trimmed is not None:
                    trimmed[ids] = points
            y = points[:, 1]
            level = -1.6 if role == 'Basin' and y.max() < -1.56 else 0.
            in_paint = y.min() >= level - .00001 and y.max() <= level + .031
            if in_paint and np.ptp(y) < .00001 and np.cross(points[1]-points[0], points[2]-points[0])[1] > 1.e-8:
                u, v = uv[ids].mean(axis=0)
                color = image.getpixel((int(u*image.width), int(v*image.height)))
                layers.setdefault(level, []).append((round(float(y[0]), 5), points[:, [0, 2]], color))
                if role in ('Ground', 'Deck') or level == -1.6:
                    hosts[level] = mesh
            elif not (in_paint and role in ('Pitch', 'Court')):
                keep.append(ids)
        if len(keep) == len(triangles):
            continue
        if keep:
            prim['indices'] = accessor(np.asarray(keep).ravel(), 'SCALAR')
            if trimmed is not None:
                prim['attributes']['POSITION'] = accessor(trimmed, 'VEC3')
        else:
            # Keep the source node (and its name) as the host of the baked primitive.
            mesh['primitives'] = []
            hosts[0.] = mesh

    sampler = len(doc['samplers'])
    doc['samplers'].append(dict(minFilter=9987, magFilter=9729, wrapS=33071, wrapT=33071))
    for level, faces in layers.items():
        coords = np.concatenate([p for _, p, _ in faces])
        lo, hi = coords.min(axis=0), coords.max(axis=0)
        span = hi - lo
        # Bound the five always-loaded courts' texture memory. Supersample narrow
        # markings before mip generation; retain a two-texel gutter at the rim.
        longest = 2048 if output.stem == 'football' else 1024
        scale = (longest - 4) / max(span)
        size = np.ceil(span * scale).astype(int) + 4
        def pixels(points):
            return (points - lo) * scale + 2

        paint = Image.new('RGB', tuple((size * 4).tolist()), min(faces, key=lambda f: f[0])[2])
        draw = ImageDraw.Draw(paint)
        for _, points, color in sorted(faces, key=lambda f: f[0]):
            draw.polygon([tuple(p) for p in pixels(points)*4], fill=color)
        png = io.BytesIO()
        paint.resize(tuple(size.tolist()), Image.Resampling.LANCZOS).save(png, format='PNG')
        image_id = len(doc['images'])
        doc['images'].append(dict(bufferView=append_view(png.getvalue()), mimeType='image/png'))
        tex = len(doc['textures'])
        doc['textures'].append(dict(source=image_id, sampler=sampler))
        material = copy.deepcopy(doc['materials'][0])
        material['name'] = f'Painted floor {level:g}'
        material['pbrMetallicRoughness']['baseColorTexture'] = {'index': tex}
        mat = len(doc['materials'])
        doc['materials'].append(material)

        # Preserve the chamfered perimeter, the open pool and stair bay; tessellate
        # the union only once. Paint triangles never enter the depth buffer.
        footprint = shapely.union_all([Polygon(p) for _, p, _ in faces], grid_size=.00001).simplify(.00001)
        verts = []
        for tri in shapely.constrained_delaunay_triangles(footprint).geoms:
            points = np.array(tri.exterior.coords[:3])
            if tri.exterior.is_ccw:
                points = points[::-1]
            verts.extend(points)
        xz = np.array(verts)
        attrs = {'POSITION': accessor(np.column_stack((xz[:,0], np.full(len(xz),level), xz[:,1])), 'VEC3'),
                 'NORMAL': accessor(np.tile([0,1,0], (len(xz),1)), 'VEC3'),
                 'TEXCOORD_0': accessor(pixels(xz) / size, 'VEC2')}
        host = hosts[level]
        # An empty former paint group takes precedence over the structural base.
        if level == 0.:
            host = next((m for m in doc['meshes'] if not m['primitives']), host)
        host['primitives'].append({'attributes': attrs, 'material': mat, 'mode': 4})

    binary.extend(b'\0' * (-len(binary) % 4))
    doc['buffers'][0]['byteLength'] = len(binary)
    header = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    output.write_bytes(struct.pack('<4sIIII', b'glTF', 2, 28+len(header)+len(binary), len(header), 0x4E4F534A)
                       + header + struct.pack('<I4s', len(binary), b'BIN\0') + binary)
