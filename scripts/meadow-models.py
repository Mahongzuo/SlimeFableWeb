"""Blender 5.2 background asset maker. Coordinates in metres, game Y up, +Z front."""

import bpy, math, random
from math import sin, cos, pi
from mathutils import Vector as V, Euler
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / "public/models/meadow"
out.mkdir(parents=True, exist_ok=True)
src = root / "art/meadow"
src.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = random.Random(52)
mat = bpy.data.materials.new("Orchard • satin")
mat.use_nodes = True
nodes = mat.node_tree.nodes
bs = nodes.get("Principled BSDF")
vc = nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Paint"
mat.node_tree.links.new(vc.outputs[0], bs.inputs["Base Color"])
bs.inputs["Roughness"].default_value = 0.58


def col(s):
    return tuple((int(s[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(x * (1 - t) + y * t for x, y in zip(a, b))


def reset():
    global vs, fs, cs
    vs = []
    fs = []
    cs = []


reset()


def save(name, p=(0, 0, 0)):
    x, y, z = p
    m = bpy.data.meshes.new(name)
    m.from_pydata([(a - x, z - c, b - y) for a, b, c in vs], [], fs)
    m.update()
    colors = m.color_attributes.new(name="Paint", type="FLOAT_COLOR", domain="POINT")
    colors.data.foreach_set("color", [v for c in cs for v in (*c, 1)])
    m.color_attributes.active_color = colors
    for f in m.polygons:
        f.use_smooth = True
    m.materials.append(mat)
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    o.location = (x, -z, y)
    reset()
    return o


def export(name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.context.collection.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(out / (name + ".glb")),
        use_selection=True,
        export_animations=False,
        export_apply=True,
        export_vertex_color="ACTIVE",
        export_yup=True,
    )


def group(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children[name]


def grid(n, h, fun, cap=True):
    start = len(vs)
    for j in range(h):
        for i in range(n):
            v, c = fun(i * 2 * pi / n, j, j / (h - 1))
            vs.append(v)
            cs.append(c)
            a = start + j * n + i
            b = start + j * n + (i + 1) % n
            if j:
                fs.append((a - n, a, b, b - n))
    if cap:
        fs.extend([tuple(range(start, start + n)), tuple(reversed(range(start + (h - 1) * n, start + h * n)))])


def prof(p, rings, c, n=16, rot=(0, 0, 0), aspect=1):
    M = Euler(rot).to_matrix()
    C = col(c) if isinstance(c, str) else None

    def f(a, j, t):
        y, r = rings[j][:2]
        return V(p) + M @ V((r * cos(a), y, r * sin(a) * aspect)), C or col(c[j])

    grid(n, len(rings), f)


def ball(p, s, c, n=10, h=6, rot=(0, 0, 0)):
    if isinstance(s, (int, float)):
        s = (s,) * 3
    prof(
        p,
        [(s[1] * sin(a), s[0] * cos(a)) for a in [((j / h) - 0.5) * 3.04 for j in range(h + 1)]],
        c,
        n,
        rot,
        s[2] / s[0],
    )


def rod(a, b, r, c, n=9, r2=None):
    v = V(b) - V(a)
    prof(
        a,
        [(0, r), (0.04 * v.length, r), (0.96 * v.length, r2 or r), (v.length, r2 or r)],
        c,
        n,
        V((0, 1, 0)).rotation_difference(v).to_euler(),
    )


def box(p, s, c, d=0.025, rot=(0, 0, 0)):
    M = Euler(rot).to_matrix()
    d = min(d, min(s) * 0.46)
    a, b, e = [v / 2 - d for v in s]
    # independent face grids give flat centres and smooth bevels
    for ax in range(3):
        for sign in (-1, 1):
            start = len(vs)
            for j in range(6):
                for i in range(6):
                    u, v = (ax + 1) % 3, (ax + 2) % 3
                    q = [0] * 3
                    q[ax] = sign
                    q[u] = [-1, -0.414, 0, 0, 0.414, 1][i]
                    q[v] = [-1, -0.414, 0, 0, 0.414, 1][j]
                    w = [1] * 3
                    w[ax] = sign
                    w[u] = 1 if i > 2 else -1
                    w[v] = 1 if j > 2 else -1
                    vs.append(V(p) + M @ (V((a * w[0], b * w[1], e * w[2])) + V(q).normalized() * d))
                    cs.append(col(c))
                    k = start + 6 * j + i
                    if i * j:
                        fs.append((k - 7, k - 6, k, k - 1)[::sign])


def leaf(p, a, L, W, rise, bend, c="569b3d", tip="afdb4d", curl=0, ruffle=0):
    # curved, closed lenticular leaf with central ridge and rolled margins
    D = V((cos(a), 0, sin(a)))
    S = V((-sin(a), 0, cos(a)))
    Y = V((0, 1, 0))

    def f(b, j, t):
        w = (0.045 + 0.955 * sin(pi * t) ** 0.69) * W * (0.77 + 0.44 * t)
        u = cos(b)
        k = sin(b)
        x = L * t - curl * t**3 - 0.2 * w * u * u
        y = (
            rise * t
            + bend * sin(pi * t)
            + w * (0.35 * u * u + 0.12 * k + 0.13 * (1 - abs(u)) ** 6 + ruffle * sin(17 * t + 3 * b) * u * u)
        )
        color = mix(col(c), col(tip), t * 0.85 + 0.14 * abs(u))
        color = mix(color, col("ddec87"), 0.22 * (1 - abs(u)) ** 8)
        return V(p) + D * x + S * (u * w) + Y * y, color

    # section at angle zero points sideways, positive angle upwards
    grid(10, 9, f)


def flower(p):
    for i in range(5):
        a = i * 2 * pi / 5
        ball(
            V(p) + V((0.04 * cos(a), 0.04 * sin(a), 0)),
            (0.028, 0.04, 0.013),
            "ffdd35",
            6,
            3,
            (0, 0, a - pi / 2),
        )
    ball((p[0], p[1], p[2] + 0.02), 0.023, "e98b17", 6, 3)


def ear(p, angle, giant=False):
    M = Euler((0.13, 0, angle)).to_matrix()

    def at(x, y, z):
        return V(p) + M @ V((x, y, z))

    prof(
        p,
        [(0, 0.065), (0.12, 0.106), (0.37, 0.098), (0.49, 0.037), (0.51, 0.01)],
        "ed961c",
        14,
        (0.13, 0, angle),
    )
    for j in range(8):
        r = [0.079, 0.098, 0.104, 0.104, 0.101, 0.094, 0.079, 0.048][j]
        for i in range(10):
            a = 2 * pi * (i + 0.13 * sin(j)) / 10
            ball(
                at(r * cos(a), 0.072 + j * 0.057, r * sin(a)),
                (0.045, 0.037, 0.045),
                rng.choice(["ffce31", "ffe055", "ffb91e", "ffda3b"]),
                8 if giant else 6,
                5 if giant else 4,
            )
    for i in range(4):
        leaf(p, i * 1.57, 0.18, 0.095, 0.26 + 0.07 * (i % 2), 0.07, "418633", "a9d745")
    for i in range(3):
        rod(at(0, 0.47, 0), at(0.03 * (i - 1), 0.56, 0.02 * i), 0.009, "ffe898", 5, 0.002)


def crop(k, t):
    dead = t == 6
    g = t == 7
    if t == 0:
        for i in [-1, 1]:
            ball(
                (i * 0.055, 0.047, 0),
                (0.045, 0.028, 0.033),
                {"corn": "f8c445", "tomato": "ffe6a3", "cabbage": "996348"}[k],
            )
    elif t == 1 or t == 2:
        # Upright blades, cupped rosette and a branched seedling read differently even before fruit.
        if k == "corn":
            for i in range(2 if t == 1 else 5):
                leaf(
                    (0, 0.015 + i * 0.013, 0),
                    i * 3.07,
                    0.11 + 0.025 * i,
                    0.042 + 0.005 * i,
                    0.17 + 0.065 * i,
                    0.072,
                    "488839",
                    "bce951",
                )
        elif k == "cabbage":
            for i in range(2 if t == 1 else 7):
                leaf(
                    (0, 0.014, 0),
                    i * (3.14 if t == 1 else 2.4),
                    0.14 if t == 1 else 0.26,
                    0.11 if t == 1 else 0.15,
                    0.10 if t == 1 else 0.15 + 0.018 * i,
                    0.012,
                    "438949",
                    "b2e86a",
                    0.038,
                    0.05,
                )
        else:
            h = 0.082 if t == 1 else 0.285
            rod((0, 0, 0), (0, h, 0), 0.014, "639c38", 7, 0.009)
            for i in range(2 if t == 1 else 6):
                a = i * (3.14 if t == 1 else 2.4)
                p = (0, h if t == 1 else h * (0.34 + i * 0.12), 0)
                leaf(p, a, 0.15 if t == 1 else 0.22, 0.057, 0.05, 0.032, "357739", "98d347", 0, 0.14)
                if t == 2:
                    for j in [-1, 1]:
                        leaf(p, a + j * 0.51, 0.13, 0.044, 0.06, 0.019, "338143", "8acc48", 0, 0.14)
    elif k == "corn":
        h = 0.65 if t == 3 else 1.23 if t == 4 else 1.46
        rod((0, 0, 0), (0, h, 0), 0.055, "65a537", 10, 0.027)
        for i in range(8):
            leaf(
                (0, h * (0.08 + 0.102 * i), 0),
                i * 2.93,
                0.35 if i < 6 else 0.21,
                0.082,
                0.05 + i * 0.033 if not dead else -0.3,
                0.16,
                "377f39",
                "a5d641",
                0,
                0.06,
            )
        if t >= 4:
            for i in [-2, -1, 0, 1, 2]:
                end = (i * 0.087, h + 0.34 - abs(i) * 0.05, 0.04 * sin(i))
                rod((0, h - 0.04, 0), end, 0.009, "dca32a", 6)
                for j in range(4):
                    f = 0.34 + 0.19 * j
                    ball(
                        (end[0] * f + 0.019 * (-1) ** j, h + (end[1] - h) * f, end[2] * f),
                        (0.021, 0.046, 0.015),
                        "ffe16b",
                        6,
                        3,
                        (0, 0, -i * 0.2),
                    )
            if t == 4:
                for i in range(4):
                    leaf((0, 0.44, 0), i * 1.57, 0.09, 0.078, 0.38, 0.01)
            else:
                start = len(vs)
                ear((0, 0.39, 0.045), -0.48, g)
                if g:
                    for i in range(start, len(vs)):
                        vs[i] = V((0, 0.25, 0.08)) + (vs[i] - V((0, 0.39, 0.045))) * 2.05
                else:
                    ear((0, 0.71, -0.018), 0.55)
    elif k == "cabbage":
        if t in (5, 7):
            # Wrap each leaf around the heart, with a lifted lip and a pale rib.
            R = 0.35 if g else 0.241
            y = R + 0.126
            ball((0, y, 0), (R * 0.78, R * 0.8, R * 0.78), "b8d957", 16, 10)
            for layer in range(3):
                count = 5 + layer
                for i in range(count):
                    a = i * 2 * pi / count + layer * 0.68

                    def wrap(b, j, t):
                        u = cos(b)
                        w = sin(pi * t) ** 0.55
                        polar = 0.25 + t * ([2.82, 2.48, 1.94][layer] + 0.12 * sin(i * 4)) - 0.18 * u * u * w
                        angle = a + u * (0.05 + 0.91 * w) + 0.52 * t * t
                        r = R * (
                            0.91
                            + 0.105 * layer
                            + 0.06 * u
                            + 0.035 * sin(b) * w
                            + 0.095 * t**5
                            + 0.019 * sin(7 * u + i) * t
                        )
                        v = V((r * sin(polar) * cos(angle), y - r * cos(polar), r * sin(polar) * sin(angle)))
                        c = mix(
                            col(["88af32", "549d37", "318449"][layer]),
                            col(["e8f587", "c7e861", "a8d84f"][layer]),
                            t,
                        )
                        return v, mix(c, col("fff8aa"), 0.37 * (1 - abs(u)) ** 5 + 0.16 * t**5)

                    grid(14, 13, wrap)
        for j in range(3 if t >= 4 else 2):
            for i in range(7):
                a = i * 2 * pi / 7 + j * 0.51
                leaf(
                    (0, 0.015 + j * 0.045, 0),
                    a,
                    [0.49, 0.39, 0.31][j],
                    [0.19, 0.205, 0.16][j],
                    -0.05 if dead else [0.19, 0.38, 0.49][j],
                    [0.08, -0.055, -0.075][j],
                    ["317d44", "549938", "85b637"][j],
                    ["82c54b", "b0db58", "d1ea6d"][j],
                    [0, 0.065, 0.155 if t != 4 else 0.06][j],
                    0.085,
                )
        if dead:
            ball((0, 0.36, 0), (0.275, 0.265, 0.275), "adc950", 22, 14)
            for i in range(8):
                a = 2.4 * i
                ball(
                    (0.115 * cos(a), 0.405 + 0.023 * sin(i * 3), 0.115 * sin(a)),
                    (0.163, 0.227, 0.135),
                    ["bada56", "a4ce47", "c3dd65"][i % 3],
                    15,
                    10,
                    (0.16, a, 0.18),
                )
            for i in range(7):
                leaf((0, 0.14, 0), i * 2.4, 0.43, 0.15, 0.434, -0.075, "74ad38", "e0ed85", 0.4, 0.055)
    else:
        rod((0, 0, 0), (0, 0.87, 0), 0.033, "538c38", 8, 0.014)
        for i in range(6):
            a = i * 2.4
            y = 0.12 + i * 0.112
            x = 0.29 * cos(a)
            z = 0.29 * sin(a)
            rod((0, y, 0), (x, y + 0.21, z), 0.016, "528c35", 7, 0.008)
            for j in [-1, 0, 1]:
                leaf(
                    (x * 0.77, y + 0.16, z * 0.77),
                    a + j,
                    0.19,
                    0.077,
                    -0.17 if dead else 0.055,
                    0.07,
                    "2a753c",
                    "84bd3b",
                    0,
                    0.2,
                )
            leaf(
                (x * 0.45, y + 0.107, z * 0.45), a + 1.23, 0.23, 0.101, 0.05, 0.084, "27793e", "a0d54d", 0, 0.13
            )
            leaf(
                (x * 0.45, y + 0.107, z * 0.45), a - 1.23, 0.23, 0.101, 0.05, 0.084, "27793e", "a0d54d", 0, 0.13
            )
            flower((x, y + 0.243, z + 0.054))
            if t >= 4:
                for j in range(2):
                    pt = (x + 0.092 * j, y + 0.082 - 0.108 * j, z + 0.06 * j)
                    r = 0.067 if t == 4 else 0.103
                    rod((x, y + 0.2, z), (pt[0], pt[1] + r * 0.8, pt[2]), 0.009, "497329", 6)
                    ball(
                        pt,
                        (r, r * 0.9, r),
                        ("86b632" if j else "ffc742") if t == 4 else ("ff6724" if i == 5 else "f83c26"),
                        12,
                        7,
                    )
                    for q in range(5):
                        leaf(
                            (pt[0], pt[1] + r * 0.9, pt[2]),
                            q * 1.257,
                            0.064,
                            0.015,
                            -0.023,
                            0.009,
                            "347734",
                            "639330",
                        )
    if dead:
        for i, c in enumerate(cs):
            cs[i] = mix(col("815132"), col("c8a050"), sum(c) / 3)
            vs[i].y *= 0.7
    save(k + str(t))


group("Garden")
for k in ["corn", "cabbage", "tomato"]:
    for t in range(7 + (k != "tomato")):
        crop(k, t)
ear((0, 0, 0), -0.42, True)
save("pickedCorn")
ball((0, 0, 0), (0.18, 0.164, 0.18), "ff4225", 22, 12)
for i in range(5):
    leaf((0, 0.16, 0), i * 1.257, 0.12, 0.028, -0.033, 0.014, "358331", "79bd37")
save("pickedTomato")
prof(
    (0, 0, 0),
    [(-0.04, 0.37), (0.006, 0.37), (0.054, 0.26), (0.069, 0.13), (0.039, 0.06)],
    ["835235", "a46a41", "c68451", "bd7948", "74462d"],
    18,
    aspect=0.91,
)
for i in range(12):
    a = i * 2.4
    r = rng.uniform(0.18, 0.33)
    ball((r * cos(a), 0.032, r * sin(a) * 0.9), rng.uniform(0.012, 0.037), "d59b63", 6, 3)
save("mound")
# Non-destructive reductions. Keep the painted masters underneath the modifiers.
for o in list(bpy.context.collection.objects):
    tris = len(o.data.loop_triangles)
    low = o.copy()
    low.name = o.name + "Far"
    bpy.context.collection.objects.link(low)
    for obj, limit in [(o, 7600 if o.name.endswith("7") else 3500), (low, 850 if o.name != "mound" else 180)]:
        if tris > limit:
            mod = obj.modifiers.new("Game silhouette", "DECIMATE")
            mod.ratio = limit / tris
            mod.use_collapse_triangulate = True
export("garden")
group("Kitchen")
cream = "fff1c9"
mint = "7bc9ac"
teal = "227c71"
dark = "344450"
gold = "f9b544"
wood = "c48246"
red = "ef603a"


def bowl(p, r, h, c):
    prof(
        p,
        [
            (0, r * 0.46),
            (0.02 * h, r * 0.49),
            (0.26 * h, r * 0.68),
            (0.78 * h, r * 0.98),
            (0.94 * h, r),
            (h, r * 0.98),
            (h, r * 0.9),
            (0.9 * h, r * 0.89),
            (0.32 * h, r * 0.59),
            (0.2 * h, 0.01),
        ],
        [c, c, c, c, cream, cream, cream, cream, cream, cream],
        32,
    )


def star(p, r, c):
    for i in range(5):
        a = i * 1.257
        ball(
            (p[0] + r * 0.35 * sin(a), p[1] + r * 0.35 * cos(a), p[2]),
            (r * 0.32, r * 0.63, 0.012),
            c,
            8,
            4,
            (0, 0, -a),
        )


for x in [-0.64, 0.64]:
    for z in [-0.29, 0.29]:
        ball((x, 0.105, z), (0.099, 0.099, 0.052), dark)
        ball((x, 0.105, z + 0.043), (0.052, 0.052, 0.019), gold)
box((0, 0.51, 0), (1.6, 0.76, 0.86), mint, 0.08)
for x in [-0.38, 0.38]:
    box((x, 0.505, 0.431), (0.716, 0.607, 0.047), "c5edd5", 0.038)
    box((x, 0.506, 0.46), (0.63, 0.526, 0.022), cream)
    for u in [-0.1, 0.1]:
        rod((x + u, 0.675, 0.467), (x + u, 0.675, 0.521), 0.024, teal)
    box((x, 0.675, 0.52), (0.25, 0.044, 0.045), wood)
    star((x, 0.432, 0.482), 0.078, gold)
box((0, 0.896, 0), (1.68, 0.096, 0.98), cream, 0.043)
for x in [-1, 1]:
    box((x * 1.035, 0.894, 0), (0.388, 0.088, 0.96), "e3a75c", 0.037)
    rod((x * 0.765, 0.52, 0), (x * 1.13, 0.85, 0), 0.037, teal)
box((0, 1.006, 0), (0.97, 0.12, 0.76), "94bc51", 0.046)
box((0, 1.076, 0), (0.85, 0.029, 0.67), dark)
for i in range(9):
    box((-0.36 + i * 0.044, 1.004, 0.38), (0.014, 0.054, 0.006), dark)
rod((0.342, 1, 0.37), (0.342, 1, 0.437), 0.079, dark, 24)
rod((0.342, 1, 0.436), (0.342, 1, 0.458), 0.061, teal, 24)
box((0.342, 1.032, 0.462), (0.008, 0.039, 0.009), cream)
for x in [-0.19, 0.19]:
    for z in [-0.15, 0.15]:
        box((x, 1.111, z), (0.1, 0.088, 0.042), dark)
for i, (x, z, h, c) in enumerate(
    [
        (-1.07, -0.27, 0.37, red),
        (-0.84, -0.31, 0.27, gold),
        (-1.13, 0.03, 0.2, teal),
        (-0.88, 0.04, 0.19, cream),
    ]
):
    prof((x, 0.94, z), [(0, 0.08), (0.019, 0.09), (h * 0.7, 0.083), (h * 0.83, 0.045), (h, 0.041)], c, 20)
    prof((x, 0.94 + h, z), [(0, 0.047), (0.044, 0.048), (0.053, 0.041)], wood, 18)
    prof((x, 0.94, z), [(h * 0.21, 0.091), (h * 0.52, 0.089)], cream if i != 3 else mint, 20)
    star((x, 0.94 + h * 0.37, z + 0.089), 0.026, red if i == 3 else gold)
box((0.934, 0.945, 0.02), (0.5, 0.016, 0.81), "e88060")
for i in range(3):
    bowl((0.978, 0.956 + i * 0.048, -0.21), 0.198, 0.114, teal if i % 2 == 0 else mint)
bowl((1.042, 0.957, 0.164), 0.111, 0.139, "408ea1")
box((-0.856, 0.958, 0.305), (0.58, 0.032, 0.245), wood)
for i in range(3):
    box((-0.995 + i * 0.12, 0.977, 0.3), (0.075, 0.004, 0.191), "d99e60")
save("cart")
prof(
    (0, 1.145, 0),
    [
        (0, 0.19),
        (0.028, 0.225),
        (0.09, 0.305),
        (0.23, 0.364),
        (0.254, 0.383),
        (0.279, 0.38),
        (0.28, 0.342),
        (0.23, 0.333),
        (0.06, 0.223),
        (0.048, 0.012),
    ],
    [teal, teal, teal, mint, cream, cream, cream, cream, cream, cream],
    48,
)
for x in [-0.401, 0.401]:
    box((x, 1.375, 0), (0.18, 0.055, 0.169), cream)
save("pot")
prof(
    (0, 1.145, 0),
    [
        (0, 0.21),
        (0.018, 0.25),
        (0.088, 0.34),
        (0.126, 0.365),
        (0.14, 0.365),
        (0.14, 0.347),
        (0.119, 0.34),
        (0.038, 0.24),
        (0.035, 0.005),
    ],
    [teal, teal, mint, cream, cream, dark, dark, dark, dark],
    40,
)
rod((0.31, 1.244, 0), (0.67, 1.31, 0), 0.032, wood, 16, 0.049)
save("pan")
box((0, 0.034, 0), (0.92, 0.068, 0.86), wood, 0.033)
for x in [-0.37, 0.37]:
    for z in [-0.32, 0.32]:
        box((x, -0.52, z), (0.085, 1.08, 0.085), teal)
save("step")
box((0, 0, 0), (0.025, 0.091, 0.19), "acbfc2")
rod((0, 0.03, -0.09), (0, 0.03, -0.245), 0.021, wood)
save("prep")

prof(
    (0, 1.422, 0),
    [(0, 0.323), (0.014, 0.35), (0.035, 0.342), (0.087, 0.261), (0.118, 0.15), (0.126, 0.02)],
    teal,
    48,
)
prof((0, 1.543, 0), [(0, 0.041), (0.037, 0.04), (0.061, 0.068), (0.083, 0.058), (0.089, 0.013)], gold, 24)
save("lid", (0, 1.422, 0))
rod((0, 0, 0), (0, 0.51, 0), 0.017, wood, 12, 0.028)
ball((0, 0.012, 0), (0.065, 0.083, 0.018), "af6531")
save("spoon")
box((0, 0, 0), (0.39, 0.038, 0.28), mint)
save("tray")
for soup in [True, False]:
    bowl((0, 0, 0), 0.205, 0.14 if soup else 0.066, teal)
    if soup:
        ball((0, 0.101, 0), (0.174, 0.012, 0.174), "f6b640", 24)
    for i in range(22):
        a = i * 2.4
        r = 0.028 * math.sqrt(i)
        x = r * cos(a)
        z = r * sin(a)
        y = (0.112 if soup else 0.062) + 0.049 - r * 0.31
        ball(
            (x, y, z),
            (0.041, 0.028, 0.034),
            (["ffcc33", "ffdda4", "ffbe29"] if soup else ["f43e1a", "ffda37", "ffaf22"])[i % 3],
            8,
            4,
            (0, a, 0.25),
        )
        if i % 3 == 0:
            rod((x, y + 0.025, z), (x + 0.021, y + 0.033, z), 0.009, "57ab36", 7)
    save("soup" if soup else "eggs")
export("kitchen")
group("Poultry")
for i in range(3):
    k = "bird" + str(i)
    s = [0.65, 0.84, 1][i]
    c = ["ffda50", "efb658", "fff1d3"][i]
    h = 0.25 * s + 0.075
    neck = h + 0.135 * s
    z = 0.147 * s
    ball((0, h, 0), (0.196 * s, 0.18 * s, 0.235 * s), c, 18, 11)
    for a in [-1, 1]:
        ball(
            (a * 0.167 * s, h, 0.006),
            (0.064 * s, 0.097 * s, 0.145 * s),
            "edac4b" if i < 2 else "f4ce93",
            12,
            7,
            (0.38, 0, 0),
        )
        if i:
            ball(
                (a * 0.058 * s, h + 0.124 * s, -0.201 * s),
                (0.059 * s, 0.152 * s, 0.055 * s),
                "c58041" if i == 1 else "cb7040",
                11,
                7,
                (-0.69, 0, -a * 0.32),
            )
    save(k)
    r = [0.201, 0.168, 0.14][i] * s
    ball((0, neck, z), (r, r, r), c, 20, 12)
    for a in [-1, 1]:
        x = a * r * 0.5
        ball((x, neck + 0.012, z + r * 0.86), 0.022 * s, "382735")
        ball((x + 0.005 * s, neck + 0.02 * s, z + r * 0.86 + 0.016 * s), 0.007 * s, "ffffff")
        ball(
            (a * r * 0.65, neck - 0.027 * s, z + r * 0.74),
            (0.026 * s, 0.012 * s, 0.008 * s),
            "ff9774",
            10,
            5,
            (0, a * 0.71, 0),
        )
    for j in range(i + 1):
        ball(
            (0, neck + r * 0.92, z - j * 0.046 * s),
            (0.034 * s, (0.025 + 0.032 * i) * s, 0.044 * s),
            red if i else gold,
            11,
            6,
            (-0.28, 0, 0),
        )
    if i == 2:
        ball((0, neck - 0.083, z + r * 0.85), (0.032, 0.053, 0.024), red)
    ball((0, neck - 0.017 * s, z + r), (0.047 * s, 0.026 * s, 0.066 * s), "f88a19", 12, 6)
    save(k + "head", (0, neck - 0.063 * s, z - 0.035 * s))
    for j, a in enumerate([-1, 1]):
        x = a * 0.071 * s
        rod((x, 0.029, 0), (x, h - 0.108 * s, 0), 0.016 * s, "e68a2b")
        for u in [-1, 0, 1]:
            rod((x, 0.024, 0), (x + u * 0.036 * s, 0.015, 0.073 * s), 0.012 * s, "ff9f21", 7, 0.008)
        save(k + "leg" + str(j), (x, h - 0.108 * s, 0))
box((0, 0.075, 0), (4.32, 0.15, 3.16), "ba8a52", 0.067)
box((0, 0.15, 0), (4.22, 0.045, 3.04), "a7b751")
for x in [-2, 2]:
    for z in [-1.43, 0, 1.43]:
        box((x, 0.46, z), (0.13, 0.69, 0.13), wood)
    for y in [0.32, 0.59]:
        box((x, y, 0), (0.078, 0.086, 2.87), "f6ce86")
for x in [-1.32, 1.32]:
    for y in [0.32, 0.59]:
        box((x, y, 1.426), (1.35, 0.086, 0.078), "f6ce86")
    box((x * 0.48, 0.46, 1.426), (0.115, 0.69, 0.115), wood)
for y in [0.32, 0.59]:
    box((0, y, -1.43), (4, 0.086, 0.078), wood)
for x in [-0.92, 0.92]:
    for z in [-1.24, -0.29]:
        box((x, 0.81, z), (0.125, 1.35, 0.125), wood)
box((0, 0.48, -0.77), (2.13, 0.11, 1.19), wood)
for i in range(13):
    x = (i - 6) * 0.15
    box((x, 1, -1.3), (0.149, 0.94, 0.08), "c17445")
    if abs(x) > 0.31:
        box((x, 1, -0.244), (0.148, 0.94, 0.071), ["f5be66", "ffd489"][i % 2])
for x in [-0.959, 0.959]:
    box((x, 1, -0.76), (0.07, 0.95, 0.99), "e89c47")
for x in [-0.535, 0.535]:
    box((x, 1.13, -0.196), (0.29, 0.3, 0.036), teal)
    box((x, 1.13, -0.17), (0.035, 0.31, 0.028), cream)
    box((x, 1.13, -0.165), (0.31, 0.034, 0.028), cream)
for a in [-1, 1]:
    for j in range(9):
        box(
            (a * 0.56, 1.591, -1.47 + j * 0.18),
            (1.32, 0.13, 0.192),
            ["ba5142", "db6344", "ed8050"][j % 3],
            0.041,
            (0, 0, -a * 0.39),
        )
box((0, 1.86, -0.752), (0.16, 0.14, 1.66), red)
box((0, 1.5, -0.037), (0.71, 0.18, 0.086), cream)
star((0, 1.5, 0.015), 0.071, gold)
# Ramp surface meets the house sill and grass. Recess the supporting board below the treads.
slope = math.atan2(0.362, 0.71)
box((0, 0.325, 0.175), (0.57, 0.044, 0.798), wood, 0.012, (slope, 0, 0))
for j in range(7):
    z = -0.14 + j * 0.10
    box((0, 0.166 + (0.53 - z) * 0.362 / 0.71, z), (0.55, 0.016, 0.038), "f0be76", 0.006, (slope, 0, 0))
for x in [-1.51, 1.51]:
    box((x, 0.262, 0.76), (0.67, 0.18, 0.36), wood)
    box((x, 0.356, 0.76), (0.57, 0.015, 0.28), "60c4ec" if x > 0 else gold)
for j in range(35):
    a = j * 2.4
    ball((1.51 + 0.25 * cos(a), 0.235, -0.57 + 0.19 * sin(a)), (0.08, 0.035, 0.042), "efb449", 7, 4, (0, -a, 0))
save("coop")
ball((0, 0, 0), (0.061, 0.082, 0.061), cream, 12, 7)
save("egg")
export("poultry")
# Spread the editable masters on a contact sheet, after exporting reusable local origins.
for c in bpy.data.collections:
    for j, o in enumerate(c.objects):
        if c.name == "Garden":
            o.location.x += (j % 8) * 2.6
            o.location.y += 4 + (j // 8) * 3
        elif c.name == "Poultry":
            o.location.x += 6 + (int(o.name[4]) * 1.4 if o.name.startswith("bird") else 0)
            o.location.y -= 3 if o.name.startswith("bird") else 0
        else:
            if o.name in ["tray", "soup", "eggs", "spoon"]:
                o.location.x += 2 + j * 0.5
bpy.ops.wm.save_as_mainfile(filepath=str(src / "Meadow.blend"))
