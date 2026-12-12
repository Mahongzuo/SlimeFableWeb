import * as T from 'three';
import type {SlimeContext} from '../slime/character';
import type {Vec} from '../slime/types';
/** Photograph the real palace and ridge from the eye height of the current garden window. */
export function gardenView(ctx:SlimeContext,position:Vec){
  const renderer=ctx.renderer as T.WebGLRenderer,cam=ctx.camera.clone() as T.PerspectiveCamera,w=480,h=245;
  cam.fov=55;cam.aspect=w/h;cam.position.set(position[0],position[1]+1.58,position[2]-.45);
  // The last window stands beside the red gate. Look along the wall, towards its eaves and the western ridge.
  if(position[2]<-2030)cam.lookAt(position[0]-100,position[1]+22,position[2]-12);
  else cam.lookAt(0,24,-2240);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  const surface=new T.WebGLRenderTarget(w,h),previous=renderer.getRenderTarget();surface.texture.colorSpace=T.SRGBColorSpace;
  try{
    renderer.setRenderTarget(surface);renderer.clear();renderer.render(ctx.scene,cam);
    const pixels=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(surface,0,0,w,h,pixels);
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ink=canvas.getContext('2d')!,frame=ink.createImageData(w,h);
    for(let y=0;y<h;y++)frame.data.set(pixels.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
    ink.putImageData(frame,0,0);return canvas.toDataURL('image/jpeg',.83);
  }finally{renderer.setRenderTarget(previous);surface.dispose();}
}
