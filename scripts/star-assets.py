"""Run with Blender 4.5 in background from the repository root."""

import bpy, math, random
from pathlib import Path
from math import pi, cos, sin
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
root = Path(__file__).resolve().parents[1]
out = root / "public/models/star"
out.mkdir(parents=True, exist_ok=True)
art = root / "art/star"
art.mkdir(parents=True, exist_ok=True)
mats = {}


def mat(c):
    if c not in mats:
        m = bpy.data.materials.new(c)
        m.use_nodes = True
        rgb = tuple((int(c[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)
        m.diffuse_color = rgb
        n = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
        n.inputs["Base Color"].default_value = rgb
        n.inputs["Roughness"].default_value = 0.38
        if c == gold:
            n.inputs["Metallic"].default_value = 0.48
        mats[c] = m
    return mats[c]


cream = "FFF2D1"
mint = "40BBA9"
gold = "F5B049"
dark = "18475D"
wood = "995837"
red = "E65A45"
light = "FFDB78"


def finish(c, p, s=(1, 1, 1), r=(0, 0, 0), smooth=True, bevel=0, name="piece"):
    o = bpy.context.object
    o.name = name
    o.parent = parent
    o.location = p
    o.rotation_euler = r
    o.scale = s
    o.data.materials.append(mat(c))
    if smooth:
        for f in o.data.polygons:
            f.use_smooth = True
    if bevel:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        a = o.modifiers.new("rounded", "BEVEL")
        a.width = bevel
        a.segments = 3
        o.modifiers.new("normals", "WEIGHTED_NORMAL")
    return o


def ball(c, p, s, name="piece", n=18):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n, ring_count=max(6, n // 2))
    return finish(c, p, s, name=name)


def box(c, p, s, r=(0, 0, 0), b=0.04, name="piece"):
    bpy.ops.mesh.primitive_cube_add(size=2)
    return finish(c, p, s, r, False, b, name)


def cone(c, z, a, b, h, x=0, y=0, n=36):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=a, radius2=b, depth=h)
    return finish(c, (x, y, z), smooth=False, bevel=0.025)


def ring(c, p, a, b, front=False):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=a, minor_radius=b, major_segments=48, minor_segments=8
    )
    return finish(c, p, r=(pi / 2 if front else 0, 0, 0))


def group(name, x):
    global parent
    parent = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(parent)
    parent.location.x = x


def export(name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in [parent, *parent.children_recursive]:
        o.select_set(True)
    x = parent.location.x
    parent.location.x = 0
    bpy.ops.export_scene.gltf(
        filepath=str(out / (name + ".glb")),
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )
    parent.location.x = x


group("Starbud", 0)
# Rounded enamel hull, seamed bands, a recessed porthole and four swept landing feet.
cone(dark, 0.75, 0.76, 0.52, 0.68)
ring(gold, (0, 0, 0.45), 0.73, 0.065)
ball(cream, (0, 0, 2.88), (1.31, 1.31, 2.27), n=48)
cone(mint, 1.34, 0.89, 1.15, 0.45)
ring(gold, (0, 0, 1.54), 1.13, 0.058)
cone(mint, 4.92, 1.12, 0.22, 1.42)
ball(mint, (0, 0, 5.52), (0.32, 0.32, 0.33))
ring(gold, (0, 0, 4.23), 1.10, 0.058)
cone(gold, 5.94, 0.055, 0.034, 0.55)
ball(light, (0, 0, 6.24), (0.14,) * 3)
for i in range(4):
    a = pi / 4 + i * pi / 2
    x = cos(a)
    y = sin(a)
    o = ball(mint, (1.16 * x, 1.16 * y, 1.37), (0.36, 0.22, 1.32))
    o.rotation_euler = (0, -0.48, a)
    cone(dark, 0.22, 0.23, 0.15, 0.39, 1.69 * x, 1.69 * y)
    cone(gold, 0.075, 0.29, 0.27, 0.13, 1.69 * x, 1.69 * y)
ball(dark, (0, -1.275, 3.05), (0.60, 0.13, 0.60), n=32)
ring(gold, (0, -1.34, 3.05), 0.65, 0.096, True)
for i in range(10):
    a = 2 * pi * i / 10
    ball(cream, (0.65 * cos(a), -1.424, 3.05 + 0.65 * sin(a)), (0.033,) * 3)
for a in [0, pi / 2]:
    box(gold, (0, -1.21, 1.99), (0.045, 0.04, 0.23), r=(0, a, 0))
for i in [-1, 1]:
    box(gold, (i * 0.43, -1.14, 2), (0.15, 0.04, 0.035))
ball(mint, (0, -1.39, 3.01), (0.42, 0.11, 0.34), "Passenger")
for i in [-1, 1]:
    ball(dark, (i * 0.145, -1.499, 3.05), (0.035, 0.019, 0.052), "PassengerEye")
ball(cream, (-0.19, -1.476, 3.19), (0.061, 0.014, 0.038), "PassengerShine")
export("starbud")
group("Observatory", 9)
cone(wood, 0.21, 2.35, 2.32, 0.42)
cone(cream, 1.43, 2.05, 1.98, 2.4)
ring(gold, (0, 0, 2.6), 2, 0.11)
ball(mint, (0, 0, 2.59), (2.01, 2.01, 1.87), n=36)
ring(gold, (0, 0, 2.62), 2, 0.055, True)
box(wood, (0, -2, 1.12), (0.53, 0.12, 0.95), b=0.1)
for x in [-1.15, 1.15]:
    ball(dark, (x, -1.65, 1.54), (0.36, 0.18, 0.4))
    ring(gold, (x, -1.77, 1.54), 0.32, 0.046, True)
for i in range(3):
    box(wood, (0, -2.35 - i * 0.34, 0.32 - i * 0.12), (0.77, 0.18, 0.09))
for z, a, h, c in [(4.55, 0.23, 0.34, gold), (4.93, 0.034, 0.61, dark)]:
    cone(c, z, a, a, h)
ball(gold, (0, 0, 5.28), (0.13,) * 3)
export("observatory")
group("Windmill", 19)
cone(cream, 2.85, 2.1, 1.35, 5.7)
cone(wood, 0.25, 2.17, 2.1, 0.5)
cone(red, 6.78, 1.86, 0.05, 2.24)
ring(wood, (0, 0, 5.7), 1.8, 0.085)
box(wood, (0, -1.96, 1), (0.48, 0.12, 1))
ball(wood, (0, -1.96, 1.91), (0.48, 0.13, 0.4))
for x in [-1, 1]:
    box(dark, (x, -1.4, 3), (0.23, 0.13, 0.38))
ball(gold, (0, -1.94, 5.25), (0.36,) * 3)
for i in range(4):
    a = pi / 4 + i * pi / 2
    for d, w, h, c in [(1.8, 0.08, 1.8, wood), (2.25, 0.29, 1.29, cream)]:
        box(
            c,
            (d * sin(a), -1.99 if c == wood else -1.89, 5.25 + d * cos(a)),
            (w, 0.044, h),
            (0, a, 0),
            name="Sail",
        )
    for d in [1.15, 1.94, 2.73, 3.48]:
        box(
            wood,
            (d * sin(a), -1.95, 5.25 + d * cos(a)),
            (0.31, 0.025, 0.026),
            (0, a, 0),
            name="Sail",
        )
export("windmill")
group("SnowCabin", 29)
box(wood, (0, 0, 1.35), (2.2, 1.65, 1.35))
for s in [-1, 1]:
    box("673D35", (s * 1.21, 0, 3.28), (1.53, 2, 0.18), (0, s * 0.53, 0))
    box("E5F6FF", (s * 1.21, 0, 3.5), (1.55, 2.04, 0.14), (0, s * 0.53, 0), 0.12)
    box(light, (s * 1.33, -1.67, 1.52), (0.43, 0.05, 0.44))
    for a in [0, pi / 2]:
        box(wood, (s * 1.33, -1.73, 1.52), (0.028, 0.03, 0.46), (0, a, 0))
box(dark, (0, -1.67, 1), (0.46, 0.07, 1))
box(wood, (1.45, 0.51, 3.8), (0.24, 0.26, 0.83))
export("cabin")
bpy.ops.wm.save_as_mainfile(filepath=str(art / "star-travel.blend"))
