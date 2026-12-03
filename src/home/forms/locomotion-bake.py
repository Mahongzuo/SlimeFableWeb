"""Bake the island movement clips into the three game-ready GLBs.
Usage: python src/home/forms/locomotion-bake.py <VFX/Characters/GameReady>
Requires NumPy and SciPy. Source downloads stay outside the game; no network at runtime.
Adobe game-use FAQ: https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html
Xbot credit: https://github.com/mrdoob/three.js/blob/r170/examples/webgl_animation_skinning_additive_blending.html
Mixamo movement exports: https://github.com/MisterYI/deevid-mixamo-assets
"""
import argparse
from hand_props import attach, pose_tracks
import hashlib
import json
import struct
import tempfile
from pathlib import Path
from urllib.request import urlopen
import numpy as np
from scipy.spatial.transform import Rotation, Slerp

PACK = "https://raw.githubusercontent.com/MisterYI/deevid-mixamo-assets/13066bbd431c855fdc154d1e32d7a37c0b8ee013/anim/"
XBOT = "https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/Xbot.glb"
MOVES = {'jump': 'Unarmed_Jump', 'forward': 'Forward_Jump', 'vault': 'Jumping_Over_Into_Combat', 'run': 'Sprint', 'dodge': 'Standing_Dodge_Forward'}
# Source seconds at compression, extension, apex, descent, contact and recovery.
JUMP_MARKS = {"jump": [.64,.82,1.08,1.18,1.50,2.03],
              "forward": [.66,.80,.96,1.02,1.27,1.65],
              "vault": [1.66,1.82,2.12,2.24,2.66,2.97]}
PHYSICS_MARKS = [.43,.60,.82,.90,1.14,1.50]
SHA256 = {
    XBOT: "002f8d269de68e5dce3d25195caf390d1aa359bbfaae3fcf4c8dc78ec36c3ba5",
    PACK + "Unarmed_Jump.glb": "ed60872d512e21261704c158509576303fc27b1b99c61ab2c7a3eb3c4c2429ff",
    PACK + "Forward_Jump.glb": "b696c49428990ad249938a2c112853d404ca8fedd9e42d36d83bcc2659dcc6de",
    PACK + "Jumping_Over_Into_Combat.glb": "ed724fa57910d6e3dfc6cf70d3a59cd2e305ab25b95fd94bb6064d2698b08927",
    PACK + "Sprint.glb": "b137982f4f3b08dc3158afde8f8e0955da84f997fd35eb93361e251f93299dfc",
    PACK + "Standing_Dodge_Forward.glb": "0be64df11ef5ebd72be89ec9865daa3516796abd276db2288e96c4bdfd6e06d1",
}
ID = Rotation.identity()
IDENTITY = [0, 0, 0, 1]
END = {"Hips": "Spine", "Spine": "Spine1", "Spine1": "Spine2"}
for side in ("Left", "Right"):
    END.update({side + arm: side + child for arm, child in
                [("Arm", "ForeArm"), ("ForeArm", "Hand"), ("UpLeg", "Leg"), ("Leg", "Foot")]})

def source(url):
    name = url.split("/")[-1]
    cache = Path(tempfile.gettempdir()) / "island-mixamo" / name
    cache.parent.mkdir(exist_ok=True)
    if not cache.exists():
        cache.write_bytes(urlopen(url, timeout=45).read())
    data = cache.read_bytes()
    if hashlib.sha256(data).hexdigest() != SHA256[url]:
        raise ValueError(f"Input does not match the referenced export: {name}")
    return data

def glb(data):
    length = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20+length])
    return doc, bytearray(data[28+length:])

def rotations(doc, binary, animation):
    def values(index):
        a = doc["accessors"][index]
        v = doc["bufferViews"][a["bufferView"]]
        width = {"SCALAR": 1, "VEC4": 4}[a["type"]]
        return np.frombuffer(binary, dtype="<f4", count=a["count"]*width,
                             offset=v.get("byteOffset", 0)+a.get("byteOffset", 0)).reshape((-1, width))
    tracks = {}
    for ch in animation["channels"]:
        if ch["target"]["path"] != "rotation":
            continue
        node = doc["nodes"][ch["target"]["node"]]["name"].split(":")[-1]
        samp = animation["samplers"][ch["sampler"]]
        tracks[node] = (values(samp["input"]).ravel(), values(samp["output"]))
    return tracks

class Skeleton:
    def __init__(self, nodes):
        parents = {child: i for i, n in enumerate(nodes) for child in n.get("children", [])}
        self.bones = {}
        self.parents = {}
        self.names = []
        self.index = {}
        def visit(i, base, position, scale, parent):
            node = nodes[i]
            name = node.get("name", "").split(":")[-1]
            local = Rotation.from_quat(node.get("rotation", IDENTITY))
            world = base * local
            point = position + base.apply(scale * node.get("translation", [0, 0, 0]))
            self.index[name] = i
            self.names.append(name)
            self.bones[name] = (local, world, point)
            self.parents[name] = parent
            for child in node.get("children", []):
                visit(child, world, point, scale * node.get("scale", [1, 1, 1]), name)
        for i in range(len(nodes)):
            if i not in parents:
                visit(i, ID, np.zeros(3), np.ones(3), None)

def align(a, b):
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    axis = np.cross(a, b)
    dot = np.dot(a, b)
    if np.linalg.norm(axis) < 1e-7:
        return ID if dot > 0 else Rotation.from_rotvec(np.pi * np.cross(a, [0,0,1]))
    return Rotation.from_rotvec(axis/np.linalg.norm(axis) * np.arctan2(np.linalg.norm(axis), dot))

def bake(doc, binary, target, source_rig, tracks, key, url):
    duration = max(ts[-1] for ts, _ in tracks.values())
    times = np.linspace(0, duration, round(duration * 24) + 1)
    source_times = times
    if key in JUMP_MARKS:
        times = np.linspace(0, PHYSICS_MARKS[-1], 37)
        source_times = np.interp(times, PHYSICS_MARKS, JUMP_MARKS[key])
    sampled = {}
    for name, (ts, qs) in tracks.items():
        if name not in source_rig.bones: continue
        rotation = Rotation.from_quat(qs)
        sampled[name] = Slerp(ts, rotation)(source_times.clip(ts[0],ts[-1])) if len(ts)>1 else rotation[0]
    def accessor(data, kind):
        while len(binary) % 4: binary.append(0)
        start = len(binary)
        binary.extend(np.asarray(data, dtype="<f4").tobytes())
        view = len(doc["bufferViews"])
        doc["bufferViews"].append({"buffer":0,"byteOffset":start,"byteLength":len(binary)-start})
        a = {"bufferView":view,"componentType":5126,"type":kind,"count":len(data)}
        if kind == "SCALAR": a.update(min=[float(data[0])],max=[float(data[-1])])
        doc["accessors"].append(a)
        return len(doc["accessors"])-1
    time_input = accessor(times, "SCALAR")
    clip = {"name":"Mixamo"+key.capitalize(),"samplers":[],"channels":[],
            "extras":{"source":url,"movement":"in-place","frameRate":24}}
    def add(name, channel, data):
        i = len(clip["samplers"])
        clip["samplers"].append({"input":time_input,"output":accessor(data, "VEC4" if channel=="rotation" else "VEC3"),"interpolation":"LINEAR"})
        clip["channels"].append({"sampler":i,"target":{"node":target.index[name],"path":channel}})
    # Compose source rotations in model space first. Re-aim A-pose limbs by their
    # actual child direction, then write the result relative to each target parent.
    source_pose = {}
    for name in source_rig.names:
        parent = source_rig.parents[name]
        source_pose[name] = source_pose.get(parent, ID) * sampled.get(name, source_rig.bones[name][0])
    target_pose, target_points = {}, {}
    for name in target.names:
        parent = target.parents[name]
        local, rest, point = target.bones[name]
        parent_pose = target_pose.get(parent, ID)
        parent_rest = target.bones[parent][1] if parent else ID
        if parent:
            offset = parent_rest.inv().apply(point - target.bones[parent][2])
            target_points[name] = target_points[parent] + parent_pose.apply(offset)
        else: target_points[name] = point
        if name not in sampled:
            target_pose[name] = parent_pose * local
            continue
        _, source_rest, source_point = source_rig.bones[name]
        aligned = rest
        child = END.get(name)
        if child in target.bones and child in source_rig.bones:
            aligned = align(target.bones[child][2]-point, source_rig.bones[child][2]-source_point) * rest
        posed = source_pose[name] * source_rest.inv() * aligned
        values = (parent_pose.inv() * posed).as_quat()
        if values.ndim == 1: values = np.tile(values,(len(times),1))
        for i in range(1,len(values)):
            if np.dot(values[i-1], values[i]) < 0: values[i] *= -1
        add(name, "rotation", values)
        target_pose[name] = posed
    pose_tracks(doc,binary,target,clip,target_pose)
    # Keep each sole's bind clearance on planted frames. In flight the game
    # supplies all world lift; the tucked knees remain free to rise off the ground.
    hip = np.tile(doc["nodes"][target.index["Hips"]]["translation"], (len(times),1))
    contacts = np.array([target_points[n][:,1]-target.bones[n][2][1] for n in ("LeftFoot","LeftToeBase","RightFoot","RightToeBase")])
    correction = -contacts.min(axis=0)
    if key in JUMP_MARKS:
        planted = np.maximum(np.clip((.68-times)/.11,0,1), np.clip((times-1.03)/.12,0,1))
        correction *= planted
    hip[:,1] += correction
    add("Hips","translation",hip)
    doc["animations"].append(clip)

def main():
    parser=argparse.ArgumentParser();parser.add_argument("originals",type=Path)
    args=parser.parse_args()
    xbot, xb = glb(source(XBOT))
    moves=[(Skeleton(xbot["nodes"]),rotations(xbot,xb,a),a["name"],XBOT)
           for a in xbot["animations"] if a["name"] in ("idle","walk")]
    for name, asset in MOVES.items():
        url = PACK + asset + ".glb"
        doc, data = glb(source(url))
        moves.append((Skeleton(doc["nodes"]), rotations(doc,data,doc["animations"][0]),name,url))
    for model in ("Phoebe","Qgirl","Florolo"):
        p = args.originals / (model+".glb")
        doc, binary = glb(p.read_bytes()); rig = Skeleton(doc["nodes"])
        if any(a["name"].startswith("Mixamo") for a in doc["animations"]):
            raise ValueError("Expected the VFX GameReady original")
        for src,clip,name,url in moves:
            bake(doc,binary,rig,src,clip,name,url)
        attach(doc,binary,rig)
        doc["buffers"][0]["byteLength"] = len(binary)
        metadata=json.dumps(doc,separators=(",",":"),ensure_ascii=False).encode()
        metadata+=b" "*(-len(metadata)%4);binary+=b"\0"*(-len(binary)%4)
        output=struct.pack("<4sIIII",b"glTF",2,28+len(metadata)+len(binary),len(metadata),0x4e4f534a)+metadata+struct.pack("<II",len(binary),0x004e4942)+binary
        dest=Path(__file__).resolve().parents[3]/"public"/"forms"/p.name
        dest.write_bytes(output)
        print(model, len(output),hashlib.sha256(output).hexdigest()[:16])

if __name__ == "__main__": main()
