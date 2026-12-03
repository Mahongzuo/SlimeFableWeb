"""Build the island hand sculpts and props in wrist space. Dimensions below are mm.
Called by locomotion-bake.py on fresh VFX assets, before GLB serialization.
"""

import numpy as np
from scipy.spatial.transform import Rotation

GOLD = "efb854"
LIGHT = "fff0b2"
DARK = "29223b"
ICE = "65eaff"
WHITE = "efffff"
BLUE = "437ed8"
RED = "d61649"


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def frame(distal, forward):
    x = -unit(np.asarray(distal, float))
    y = unit(np.cross(forward, x))
    return Rotation.from_matrix(np.stack([x, y, np.cross(x, y)], axis=-1))


def carry(model, key, posed):
    # Keep the original stride timing and shoulder motion. The unarmed sprint
    # swings across the chest and rolls the wrist inward by almost a half turn.
    swing = posed["RightArm"].apply([-1, 0, 0])[:, 2]
    run = key == "run"
    air = key in ("jump", "forward", "vault", "dodge")
    # Set the forearm and wrist together. The two casters lift their props
    # above the skirt and tunic, leaving the free hand to counter-swing.
    caster = model != "Phoebe"
    spread = (0.36 if air else 0) + (0.19 if caster else 0)
    lift = {"Phoebe": 0, "Florolo": 0.95, "Qgirl": 1.55}[model]
    for name, aim in (
        ("RightArm", lambda s: ([-0.42 - spread, -1, (-0.36 if run else -0.14) + 0.46 * s], [0, 0, 1])),
        (
            "RightForeArm",
            lambda s: ([-0.26 - spread, -1, (0.42 if run else 0.23) + lift + 0.35 * s], [-0.28, 0, 1]),
        ),
        (
            "RightHand",
            lambda s: ([-0.22 - spread, -1, lift + 0.23 * s], [-0.84 if caster else -0.46, 0, 1]),
        ),
    ):
        posed[name] = Rotation.from_quat([frame(*aim(s)).as_quat() for s in swing])


class Sculpt:
    def __init__(self):
        self.p = []
        self.c = []
        self.faces = []

    def loft(self, rings, colors, flat=False):
        n = len(rings[0])
        start = len(self.p)
        for ring, color in zip(rings, colors):
            self.p.extend(ring)
            self.c.extend([np.power(np.array(list(bytes.fromhex(color))) / 255, 2.2)] * n)
        faces = []
        for j in range(len(rings) - 1):
            for i in range(n):
                a = start + j * n + i
                b = start + j * n + (i + 1) % n
                faces.extend([(a, b, a + n), (b, b + n, a + n)])
        end = start + (len(rings) - 1) * n
        for i in range(1, n - 1):
            faces.extend([(start, start + i + 1, start + i), (end, end + i, end + i + 1)])
        if flat:
            # Split crystal facets to catch separate bands of light.
            points = self.p[start:]
            paint = self.c[start:]
            del self.p[start:], self.c[start:]
            for face in faces:
                k = len(self.p)
                for i in face:
                    self.p.append(points[i - start])
                    self.c.append(paint[i - start])
                self.faces.append((k, k + 1, k + 2))
        else:
            self.faces.extend(faces)

    def tube(self, rows, color, n=12, axis=(0, 0, 1), flat=False):
        centers = np.array([r[:3] for r in rows], float)
        tangent = unit(np.gradient(centers, axis=0))
        angle = np.arange(n) * 2 * np.pi / n
        rings = []
        for t, p, row in zip(tangent, centers, rows):
            u = unit(np.cross(axis, t))
            v = np.cross(t, u)
            rings.append(p + np.outer(np.cos(angle) * row[3], u) + np.outer(np.sin(angle) * row[-1], v))
        self.loft(rings, [color] * len(rows) if isinstance(color, str) else color, flat)

    def shaft(self, rows, color, n=12, flat=False):
        self.tube([(0, 0, z, r) for z, r in rows], color, n, (0, 1, 0), flat)

    def gem(self, x, y, z, r, h, colors):
        self.tube(
            [
                (x, y, z - h, 0.15),
                (x, y, z - 0.14 * h, r),
                (x, y, z + 0.24 * h, 0.86 * r),
                (x, y, z + h, 0.15),
            ],
            colors,
            6,
            (0, 1, 0),
            True,
        )

    def glove(self, model):
        # Back of hand faces +Y. Four individually curled fingers wrap the shaft,
        # with a crossing thumb on the palm side. The cuff encloses the sleeve seam.
        skin = "ffd9c8" if model != "Qgirl" else "514253"
        leather = "252034" if model != "Qgirl" else "372c3e"
        trim = {"Phoebe": "398bc3", "Florolo": RED, "Qgirl": ICE}[model]
        self.tube(
            [
                (-32, 27, 0, 5, 27),
                (-22, 26, 0, 21, 46),
                (7, 23, 0, 26, 52),
                (36, 12, 0, 35, 49),
                (65, 0, 0, 41, 43),
                (81, 0, 0, 40, 42),
            ],
            leather,
        )
        self.tube(
            [
                (48, 4, 0, 43, 48),
                (54, 3, 0, 48, 50),
                (62, 2, 0, 48, 50),
                (64, 2, 0, 47, 49),
                (84, 0, 0, 57, 60),
                (88, 0, 0, 56, 59),
            ],
            [GOLD, GOLD, trim, leather, leather, GOLD],
            16,
        )
        for i, z in enumerate([35, 11, -13, -35]):
            r = [13, 14, 13, 11][i]
            k = [0, 2, 0, -3][i]
            self.tube(
                [
                    (-10, 27, z, 11),
                    (-24 - k, 23, z, r),
                    (-32 - k, 12, z, r),
                    (-33 - k, -6, z, r),
                    (-25 - k, -21, z, r),
                    (-12, -28, z, r * 0.92),
                    (-5, -27, z, r * 0.65),
                    (-2, -26, z, 2),
                ],
                [leather, leather, skin, skin, skin, skin, skin, skin],
            )
        self.tube(
            [
                (38, 9, 32, 15),
                (35, -9, 38, 18),
                (26, -25, 40, 16),
                (12, -38, 34, 14),
                (-1, -42, 24, 13),
                (-9, -41, 20, 9),
                (-12, -40, 19, 3),
            ],
            [leather, leather, skin, skin, skin, skin, skin],
            axis=(0, 0, 1),
        )
        self.gem(12, 48, 0, 10, 19, [GOLD, trim, trim, LIGHT])

    def baton(self):
        # Tapered ivory baton, lacquer grip, ruby finial and a pair of petal guards.
        self.shaft([(-104, 10), (-78, 23), (-57, 21), (51, 18), (72, 12)], DARK)
        self.shaft([(-109, 8), (-96, 24), (-84, 23)], GOLD)
        self.gem(0, 0, -123, 21, 31, [RED, RED, "ff5977", LIGHT])
        self.shaft([(64, 17), (78, 24), (86, 14), (102, 10)], GOLD)
        self.shaft([(99, 10), (362, 6), (469, 3)], ["ffdaba", WHITE, WHITE])
        self.gem(0, 0, 469, 10, 18, [GOLD, LIGHT, LIGHT, WHITE])
        for s in (-1, 1):
            self.tube(
                [(0, 0, 74, 8), (s * 18, 0, 88, 12), (s * 25, 0, 109, 9), (s * 16, 0, 134, 1)],
                [GOLD, RED, "ff355e", LIGHT],
                7,
                (0, 1, 0),
                True,
            )

    def moon(self):
        self.shaft(
            [(-160, 12), (-135, 20), (80, 20), (104, 15), (116, 15), (300, 12), (319, 11), (353, 26)],
            [DARK, DARK, DARK, DARK, BLUE, BLUE, DARK, DARK],
        )
        for z, r in [(-146, 25), (80, 24), (112, 19), (303, 19), (344, 32)]:
            self.shaft([(z - 8, r - 3), (z, r), (z + 7, r - 2)], GOLD)
        self.gem(0, 0, -181, 24, 39, [BLUE, ICE, WHITE, GOLD])

        # Double crescent, with a suspended six-point ice star in the opening.
        for s in (-1, 1):
            self.tube(
                [
                    (0, 0, 339, 16),
                    (65 * s, 0, 361, 27),
                    (108 * s, 0, 422, 26),
                    (115 * s, 0, 483, 16),
                    (88 * s, 0, 538, 7),
                    (68 * s, 0, 559, 0.5),
                ],
                [GOLD, "899de7", BLUE, ICE, WHITE, WHITE],
                8,
                (0, 1, 0),
                True,
            )
            self.tube(
                [(0, -12, 341, 8), (63 * s, -19, 365, 9), (109 * s, -17, 424, 6), (119 * s, -9, 484, 1)],
                [GOLD, LIGHT, GOLD, LIGHT],
                6,
                (0, 1, 0),
                True,
            )
            self.gem(145 * s, 0, 468, 12, 35, [BLUE, ICE, WHITE, WHITE])
        self.gem(0, 0, 464, 43, 101, [BLUE, "35bcff", ICE, WHITE])
        for angle in np.arange(4) * np.pi / 2 + np.pi / 4:
            d = np.array([np.cos(angle), 0, np.sin(angle)])
            self.tube(
                [(*([0, 0, 464] + d * t), r) for t, r in [(21, 9), (40, 14), (76, 0.4)]],
                [BLUE, ICE, WHITE],
                6,
                (0, 1, 0),
                True,
            )
        self.gem(0, 0, 595, 16, 32, [BLUE, ICE, WHITE, WHITE])
        self.p = [
            (x * 1.15, y * 1.15, 339 + (z - 339) * 1.15) if z > 343 else (x, y, z) for x, y, z in self.p
        ]
        self.p = list(Rotation.from_euler("z", -55, degrees=True).apply(self.p))


def data(doc, binary, index):
    a = doc["accessors"][index]
    v = doc["bufferViews"][a["bufferView"]]
    dtype = {5126: "<f4", 5121: "u1", 5123: "<u2"}[a["componentType"]]
    width = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
    return np.frombuffer(
        binary, dtype, count=a["count"] * width, offset=v.get("byteOffset", 0) + a.get("byteOffset", 0)
    ).reshape(-1, width)


def pose_tracks(doc, binary, rig, clip, posed):
    carry(doc["nodes"][0]["name"], clip["name"][6:].lower(), posed)
    for ch in clip["channels"]:
        name = doc["nodes"][ch["target"]["node"]]["name"].split(":")[-1]
        if name not in ("RightArm", "RightForeArm", "RightHand"):
            continue
        q = (posed[rig.parents[name]].inv() * posed[name]).as_quat()
        for i in range(1, len(q)):
            if q[i - 1] @ q[i] < 0:
                q[i] *= -1
        data(doc, binary, clip["samplers"][ch["sampler"]]["output"])[:] = q


def trim(doc, binary, rig, offset, scale):
    # Terminate the original sleeve inside the new cuff. Rigid seam weights keep
    # the joint closed even when the combat clip twists the wrist.
    prim = doc["meshes"][0]["primitives"][0]
    attr = prim["attributes"]
    p, j, w = [data(doc, binary, attr[k]) for k in ("POSITION", "JOINTS_0", "WEIGHTS_0")]
    hand = doc["skins"][0]["joints"].index(rig.index["RightHand"])
    _, rot, origin = rig.bones["RightHand"]
    local = rot.inv().apply(p - origin)
    near = (
        (np.linalg.norm(local[:, 1:], axis=1) < 0.145)
        & (local[:, 0] < 0.045)
        & ((j == hand) & (w > 0)).any(axis=1)
    )
    cut = near & (local[:, 0] < -0.009)
    faces = data(doc, binary, prim["indices"]).reshape(-1, 3)
    kept = faces[~cut[faces].all(axis=1)]
    faces[: len(kept)] = kept
    doc["accessors"][prim["indices"]]["count"] = kept.size
    end = offset + np.array([0.068, 0, 0]) * scale
    t = np.clip((0.027 - local[near, 0]) / 0.036, 0, 1)[:, None]
    cap = np.tile(end, (len(t), 1))
    cap[:, 1:] += np.tanh(local[near, 1:] / 0.055) * 0.023 * scale
    local[near] += t * (cap - local[near])
    p[near] = origin + rot.apply(local[near])
    j[cut] = [hand, 0, 0, 0]
    w[cut] = [65535, 0, 0, 0]
    doc["accessors"][attr["POSITION"]].update(min=p.min(0).tolist(), max=p.max(0).tolist())


def attach(doc, binary, rig):
    model = doc["nodes"][0]["name"]
    scale = {"Phoebe": 1, "Florolo": 0.91, "Qgirl": 0.92}[model]
    offset = np.array([-0.078 * scale, 0, 0.020 if model == "Phoebe" else 0])
    trim(doc, binary, rig, offset, scale)

    def put(values, kind):
        arr = np.array(values, dtype="<u2" if kind == "SCALAR" else "<f4")
        binary.extend(bytes(-len(binary) % 4))
        doc["bufferViews"].append(dict(buffer=0, byteOffset=len(binary), byteLength=arr.nbytes))
        binary.extend(arr.tobytes())
        a = dict(
            bufferView=len(doc["bufferViews"]) - 1,
            componentType=5123 if kind == "SCALAR" else 5126,
            count=len(arr),
            type=kind,
        )
        if kind == "VEC3":
            a.update(min=arr.min(0).tolist(), max=arr.max(0).tolist())
        doc["accessors"].append(a)
        return len(doc["accessors"]) - 1

    mat = len(doc["materials"])
    doc["materials"].append(
        dict(name="Enamel", pbrMetallicRoughness=dict(metallicFactor=0.16, roughnessFactor=0.44))
    )

    def add(name, mesh, size):
        p = np.asarray(mesh.p) * size * 0.001
        faces = np.asarray(mesh.faces)
        a, b, c = p[faces].transpose(1, 0, 2)
        n = np.zeros_like(p)
        normal = unit(np.cross(b - a, c - a))
        for i in range(3):
            np.add.at(n, faces[:, i], normal)
        assert np.isfinite(unit(n)).all() and len(p) < 65536
        attrs = dict(POSITION=put(p, "VEC3"), NORMAL=put(unit(n), "VEC3"), COLOR_0=put(mesh.c, "VEC3"))
        prim = dict(attributes=attrs, material=mat, indices=put(faces.flatten(), "SCALAR"))
        doc["nodes"][rig.index["RightHand"]].setdefault("children", []).append(len(doc["nodes"]))
        doc["nodes"].append(dict(name=name, translation=offset.tolist(), mesh=len(doc["meshes"])))
        doc["meshes"].append(dict(name=name, primitives=[prim]))

    grip = Sculpt()
    grip.glove(model)
    add("ClosedGrip", grip, scale)
    prop = Sculpt()
    if model == "Florolo":
        prop.baton()
        add("RoseBaton", prop, 1)
    if model == "Qgirl":
        prop.moon()
        add("FrostCrescent", prop, 1)
        # Centre of the suspended crystal after the crown's 1.15 enlargement.
        doc["nodes"][-1]["children"] = [len(doc["nodes"])]
        doc["nodes"].append(dict(name="FrostFocus", translation=[0, 0, (339 + (464-339)*1.15)/1000]))
