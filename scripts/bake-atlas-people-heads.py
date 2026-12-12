"""Fit a closed 3D head to each portrait, preserving its hair, hat, ears and glasses.

The rim comes from the portrait's segmented silhouette, facial relief from 468
inferred points. The unseen back is reconstructed as a rounded painted surface.
"""
import argparse
from pathlib import Path
import tempfile
import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import vision
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter1d,gaussian_filter
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]/"content/people/atlas"
ROWS,SIDES=56,80

def fit(image, points, categories):
    h,w=image.shape[:2]
    landmarks=np.array([[p.x*w,p.y*h,-p.z*w] for p in points[:468]])
    x,y,z=landmarks.T
    chin=y[152];height=chin-y[10];scale=.218/max(1,height)
    face_width=max(x)-min(x);center=(x[234]+x[454])*.5
    mask=np.isin(categories,[1,3,5]).astype(np.uint8)
    # Limit accessories to the head. Clothes below the chin belong to the rig.
    py,px=np.indices(mask.shape)
    mask[(abs(px-center)>face_width*.99)|(py>chin+height*.52)]=0
    hull=cv2.convexHull(landmarks[:,:2].astype(np.int32))
    cv2.fillConvexPoly(mask,hull,1)
    _,labels=cv2.connectedComponents(mask)
    mask=(labels==labels[int(y[1]),int(x[1])]).astype(np.uint8)
    # Skin below the jaw is the photographed neck. Join the generated neck there.
    mask[(py>chin+2)&(categories!=1)&(categories!=5)]=0
    ys,xs=np.where(mask)
    if len(xs)<100:raise ValueError("no head silhouette")
    first,last=int(min(ys)),int(max(ys))
    aset=np.arange(first,last+1)
    widths=[np.where(mask[j])[0] for j in aset]
    ok=np.array([len(q)>0 for q in widths])
    lo=np.interp(aset,aset[ok],[q.min() for q in widths if len(q)])
    hi=np.interp(aset,aset[ok],[q.max() for q in widths if len(q)])
    smoothing=max(3.,face_width*.023)
    lo=gaussian_filter1d(lo,smoothing);hi=gaussian_filter1d(hi,smoothing)
    faces=LinearNDInterpolator(landmarks[:,:2],.128+(z-z[1])*scale)
    face_mask=np.zeros((h,w),np.uint8);cv2.fillConvexPoly(face_mask,hull,1)
    blend=cv2.distanceTransform(face_mask,cv2.DIST_L2,5)
    def sample_grid(ny,nx):
        row=np.linspace(first,last,ny)
        left=np.interp(row,aset,lo)[:,None];right=np.interp(row,aset,hi)[:,None]
        rad=np.maximum(1,(right-left)*.5);mid=(left+right)*.5
        theta=np.linspace(-np.pi,np.pi,nx)[None,:]
        u=mid+rad*np.sin(theta)*.985
        v=np.broadcast_to(row[:,None],u.shape)
        return rad,np.broadcast_to(np.cos(theta),u.shape),u,v
    rad,cos,u,v=sample_grid(ROWS+1,SIDES+1)
    depth=rad*scale*cos*np.where(cos>0,.87,1.01)-.009
    fitted=faces(u,v)
    mix=np.clip(blend[v.astype(int),u.astype(int)]/(face_width*.17),0,1)*np.clip(cos*2.5,0,1)
    depth=np.where(np.isfinite(fitted),depth*(1-mix)+np.nan_to_num(fitted)*mix,depth)
    depth=.18*depth+.82*gaussian_filter(depth,(1.35,.85),mode=("nearest","wrap"))
    coords=np.stack([(u-center)*scale,(chin-v)*scale-.034,depth],axis=-1)
    # Collapse the polar rings to close both ends of the volume.
    for j in [0,-1]:
        coords[j,:,0]=np.mean(coords[j,:,0]);coords[j,:,2]=np.mean(coords[j,:,2])
    rad,cos,u,v=sample_grid(384,640)
    front=cv2.remap(image,u.astype("float32"),v.astype("float32"),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(float)
    # Back-facing texels use colour from the outer hair/hat edge at that height.
    row=np.linspace(first,last,384);mid=(np.interp(row,aset,lo)+np.interp(row,aset,hi))[:,None]*.5
    edge=mid+rad*np.where(u<mid,-.86,.86)
    back=cv2.remap(image,edge.astype("float32"),v.astype("float32"),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(float)
    upper=mask.astype(bool)&(py<y[10]+.12*height)
    hair=upper&np.isin(categories,[1,5])
    tint=np.median(image[hair if hair.sum()>150 else upper],axis=0)
    back=.28*cv2.GaussianBlur(back,(0,0),12,20)+.72*tint
    mix=np.clip((.18-cos)*2.8,0,1)[:,:,None]
    pixels=np.uint8(np.clip(front*(1-mix)+back*mix,0,255))
    return np.round(coords*10000).astype("<i2"),Image.fromarray(pixels)

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("ids",nargs="*")
    parser.add_argument("--remaining",action="store_true")
    args=parser.parse_args();temp=Path(tempfile.gettempdir());out=ROOT/"heads";out.mkdir(exist_ok=True)
    opt=lambda file:mp.tasks.BaseOptions(model_asset_path=str(temp/file))
    f=vision.FaceLandmarkerOptions(base_options=opt("slime-face-landmarker.task"),num_faces=1,min_face_detection_confidence=.3)
    s=vision.ImageSegmenterOptions(base_options=opt("slime-segmenter.tflite"),output_category_mask=True)
    pics=[ROOT/"portraits"/(k+".webp") for k in args.ids] if args.ids else sorted((ROOT/"portraits").glob("*.webp"))
    with vision.FaceLandmarker.create_from_options(f) as det,vision.ImageSegmenter.create_from_options(s) as seg:
        for pic in pics:
            data=out/(pic.stem+".bin");tex=out/(pic.stem+".webp")
            if args.remaining and data.exists() and tex.exists():continue
            rgb=np.asarray(Image.open(pic).convert("RGB"));im=mp.Image(image_format=mp.ImageFormat.SRGB,data=rgb)
            res=det.detect(im)
            if not res.face_landmarks:print("REVIEW",pic.stem,flush=True);continue
            segment=seg.segment(im)
            mask=segment.category_mask.numpy_view().squeeze()
            coords,paint=fit(rgb,res.face_landmarks[0],mask)
            coords.tofile(data);paint.save(tex,quality=94,method=4)
            print(pic.stem,flush=True)
if __name__=="__main__":main()
