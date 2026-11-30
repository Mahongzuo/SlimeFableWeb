"""Bake sRGB diffuse atlases using the shipping islands' actual WebGL materials.

Start the built game locally, then run this script with its URL. The capture is
headless and excludes the sky, water passes, lighting, fog and display grading.
"""
import argparse
import base64
import io
import json
import zlib
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'src/home/islands/horizon-albedo.generated.json'
SIZE = 512

CAPTURE = """async ([id,size])=>{
 const app=__app,T=app.ctx.THREE,r=app.renderer;
 const north=id==='cangque';
 const i=north?__ocean.islands.cangque:__ocean.islands.outer.find(i=>i.map.id===id);
 const proxy=i.skyline.mesh, center=proxy.position;
 const start=performance.now();
 do {
   i.update(center.x,center.z,1);
   if((north?i.manifest&&i.districts.has('0_0'):i.horizonReady)&&!i.queue.length&&!i.pending.size)break;
   if(performance.now()-start>150000)throw Error(id+' detail streaming timed out');
   await new Promise(done=>setTimeout(done,24));
 }while(true);
 i.skyline.coverage.value=1;
 const include=north?[i.horizon,i.forest.group,...Array.from(i.ground.values(),g=>g.mesh),
    ...Array.from(i.districts.values(),d=>d.group)]:[i.root];
 const scene=new T.Scene(), materials=new Set();
 for(const obj of include){
   scene.attach(obj);
   obj.traverse(mesh=>{
     if(!mesh.isMesh)return;
     const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
     if(mats.some(m=>!m.isMeshStandardMaterial)){mesh.visible=false;return;}
     mesh.frustumCulled=false;
     mats.forEach(m=>materials.add(m));
   });
 }
 for(const m of materials){
   const compile=m.onBeforeCompile, key=m.customProgramCacheKey();
   m.customProgramCacheKey=()=>key+'/bake-diffuse';m.transparent=false;
   m.onBeforeCompile=(s,r)=>{
     compile.call(m,s,r);
     const ambient=s.fragmentShader.includes('float visibility=siteAO;')?'mix(.62,1.,visibility)':'1.';
     s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>',
        'gl_FragColor=vec4(sRGBTransferOETF(vec4(diffuseColor.rgb*'+ambient+',1.)).rgb,1.);');
   };m.needsUpdate=true;
 }
 proxy.geometry.computeBoundingBox();
 const {min,max}=proxy.geometry.boundingBox;
 const w=max.x-min.x,h=max.z-min.z;
 const camera=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,1,5000);
 const target=proxy.localToWorld(new T.Vector3((min.x+max.x)/2,0,(min.z+max.z)/2));
 camera.up.set(-Math.sin(proxy.rotation.y),0,-Math.cos(proxy.rotation.y));
 camera.position.copy(target);camera.position.y+=2000;camera.lookAt(target);camera.layers.enableAll();
 const rt=new T.WebGLRenderTarget(size,size,{samples:0});
 function render(subject){
   r.setRenderTarget(rt);r.setClearColor(0,0);r.clear();r.render(subject,camera);
   const pixels=new Uint8Array(size*size*4);r.readRenderTargetPixels(rt,0,0,size,size,pixels);
   const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
   canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),size,size),0,0);
   return canvas.toDataURL().split(',')[1];
 }
 const heights=new T.Scene(),shell=new T.Mesh(proxy.geometry,new T.ShaderMaterial({
   vertexShader:'varying float h;void main(){h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying float h;void main(){float n=floor(max(0.,h)*32.+.5);gl_FragColor=vec4(floor(n/256.)/255.,mod(n,256.)/255.,0.,1.);}'
 }));
 shell.position.copy(proxy.position);shell.rotation.copy(proxy.rotation);heights.add(shell);
 const height=render(heights),views=[];
 // A slanted orthographic view sees tree crowns, façades and rocks from the sea.
 // Shearing the projection preserves a common map grid at sea level.
 for(const [dx,dz] of [[0,0],[2,0],[-2,0],[0,2],[0,-2]]){
   camera.updateProjectionMatrix();
   const m=camera.projectionMatrix.elements;
   m[8]+=2*dx/w;m[12]+=2000*2*dx/w;m[9]-=2*dz/h;m[13]-=2000*2*dz/h;
   views.push({dx,dz,png:render(scene)});
 }
 return {height,views,bounds:[min.x,min.z,max.x,max.z]};
}"""

def atlas(browser,url,name):
    page=browser.new_page()
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    errors=[]
    page.on('console',lambda m:errors.append(m.text) if 'Shader Error' in m.text else None)
    page.goto(url,wait_until='domcontentloaded')
    page.wait_for_function('window.__slime?.ready && window.__ocean?.islands',timeout=150000)
    page.evaluate('__app.renderer.setAnimationLoop(null)')
    resolution=SIZE*3
    shot=page.evaluate(CAPTURE,[name,resolution])
    page.close()
    if errors: raise RuntimeError(errors[0])
    # GL readback starts at the bottom (-camera.up, positive local Z).
    def unpack(png):
        return np.asarray(Image.open(io.BytesIO(base64.b64decode(png))))[::-1]
    elevation=unpack(shot['height'])
    height=(elevation[:,:,0].astype(float)*256+elevation[:,:,1])/32
    z,x=np.ogrid[:resolution,:resolution]
    x0,z0,x1,z1=shot['bounds']
    total=np.zeros((resolution,resolution,3),np.float32)
    weight=np.zeros((resolution,resolution),np.float32)
    for view in shot['views']:
        px=np.rint(x+height*view['dx']*resolution/(x1-x0)).astype(int)
        pz=np.rint(z+height*view['dz']*resolution/(z1-z0)).astype(int)
        valid=(px>=0)&(px<resolution)&(pz>=0)&(pz<resolution)
        rgba=unpack(view['png'])[pz.clip(0,resolution-1),px.clip(0,resolution-1)]
        w=valid*(rgba[:,:,3]>0)*(2 if view['dx']==view['dz']==0 else 1)
        total+=rgba[:,:,:3]*w[:,:,None];weight+=w
    empty=weight==0
    if (~empty).mean()<.035: raise ValueError(name+' has insufficient material coverage')
    nearest=distance_transform_edt(empty,return_distances=False,return_indices=True)
    rgb=np.rint(total/np.maximum(weight[:,:,None],1)).astype(np.uint8)
    image=Image.fromarray(rgb[nearest[0],nearest[1]]).resize((SIZE,SIZE),Image.Resampling.BOX)
    indexed=image.quantize(colors=128,dither=Image.Dither.NONE)
    stream=zlib.compress(np.asarray(indexed).tobytes(),9)
    print(name,round(100*(~empty).mean(),1),'% coverage,',len(stream),'index bytes',flush=True)
    return dict(size=SIZE,bounds=shot['bounds'],palette=base64.b64encode(bytes(indexed.getpalette())).decode(),
                indices=base64.b64encode(stream).decode())


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url',default='http://127.0.0.1:5180/')
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
        result={name:atlas(browser,args.url,name) for name in ['cangque','atlantis','four-harbors']}
        browser.close()
    OUTPUT.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8')
