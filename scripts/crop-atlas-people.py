"""Cut one approved four-person sheet and derive a painted 3D facial surface per sitter."""
import argparse
import json
import pathlib
import tempfile
import numpy as np
from PIL import Image
import mediapipe as mp
from mediapipe.tasks.python import vision

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "content/people/atlas"

def geometry(rgb, points):
    coords = np.array([(p.x, -p.y, -p.z) for p in points[:468]])
    # Local face axes remove the original tilt and turn so the mesh looks forward.
    across = coords[263] - coords[33]
    across /= np.linalg.norm(across)
    up = coords[10] - coords[152]
    front = np.cross(across, up)
    front /= np.linalg.norm(front)
    up = np.cross(front, across)
    local = (coords - coords[152]) @ np.array([across, up, front]).T
    local *= .235 / local[10, 1]
    local[:, 2] += .084
    local[:, 1] += 1.467
    local[:, 0] -= (local[234, 0] + local[454, 0]) / 2
    colors = []
    for p in points[:468]:
        x,y = int(p.x*rgb.shape[1]), int(p.y*rgb.shape[0])
        c = np.median(rgb[max(0,y-2):y+3,max(0,x-2):x+3],axis=(0,1)).astype(int)
        colors.append(int(c[0]*65536+c[1]*256+c[2]))
    return {"xyz":np.round(local*10000).astype(int).ravel().tolist(), "color":colors}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sheet", type=pathlib.Path)
    parser.add_argument("ids", nargs=4)
    parser.add_argument("--model",type=pathlib.Path,default=pathlib.Path(tempfile.gettempdir())/"slime-face-landmarker.task")
    args = parser.parse_args()
    picture = Image.open(args.sheet).convert("RGB")
    options = vision.FaceLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=str(args.model)),num_faces=1,min_face_detection_confidence=.35)
    for directory in ("portraits","thumbs","faces"):
        (OUT/directory).mkdir(parents=True,exist_ok=True)
    edges = vision.FaceLandmarksConnections.FACE_LANDMARKS_TESSELATION
    index = [v for k in range(0,len(edges),3) for v in (edges[k].start, edges[k].end, edges[k+1].end)]
    (OUT/"face-index.json").write_text(json.dumps(index,separators=(",",":")),encoding="utf-8")
    w,h=picture.size
    with vision.FaceLandmarker.create_from_options(options) as detector:
        for i,person in enumerate(args.ids):
            col,row=i%2,i//2
            face=picture.crop((col*w//2,row*h//2,(col+1)*w//2,(row+1)*h//2))
            face.save(OUT/"portraits"/(person+".webp"),quality=91,method=6)
            face.resize((112,112),Image.Resampling.LANCZOS).save(OUT/"thumbs"/(person+".webp"),quality=83)
            pixels=np.asarray(face)
            result=detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=pixels))
            if not result.face_landmarks:
                print("Review facial mesh:",person,flush=True)
                continue
            mesh=geometry(pixels,result.face_landmarks[0])
            (OUT/"faces"/(person+".json")).write_text(json.dumps(mesh,separators=(",",":")),encoding="utf-8")
            print(person,face.size,len(mesh["color"]),flush=True)

if __name__=="__main__":
    main()
