import * as T from 'three';
import {portalAngles, portalRadius} from './layout';

// One mipmapped mask in the existing paving. Red is slate, green brass,
// blue pale stone. Canvas +Y follows world +Z so every marker faces its door.
let cached: T.Texture | undefined;
export function courtInlay(): T.Texture {
  if (cached) return cached;
  if (typeof document === 'undefined') return new T.DataTexture(new Uint8Array(4),1,1);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1536;
  const c=canvas.getContext('2d')!;
  c.scale(canvas.width/20,canvas.height/20);
  c.translate(10,10);
  const slate='#f00', brass='#0f0', pearl='#00f', floor='#000', tau=Math.PI*2;
  c.fillStyle=floor;
  c.fillRect(-10,-10,20,20);
  function disc(x:number,y:number,r:number,paint:string){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=paint;c.fill();
  }
  function ring(r:number,w:number,paint:string){
    c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=paint;c.lineWidth=w;c.stroke();
  }
  function diamond(x:number,l:number,w:number,paint:string){
    c.beginPath();c.moveTo(x-l,0);c.lineTo(x,-w);c.lineTo(x+l,0);c.lineTo(x,w);
    c.closePath();c.fillStyle=paint;c.fill();
  }
  function repeat(n:number,draw:(i:number)=>void){
    c.save();
    for(let i=0;i<n;i++){draw(i);c.rotate(tau/n);}
    c.restore();
  }

  // A quiet outer border and six threshold stones set into the same courses.
  ring(9.24,.38,slate);ring(9.12,.032,brass);ring(8.96,.05,slate);
  ring(5.96,.13,slate);ring(5.96,.034,brass);
  for(const angle of portalAngles){
    c.save();c.rotate(angle*Math.PI/180);
    disc(portalRadius,0,1.69,slate);disc(portalRadius,0,1.59,pearl);
    diamond(5.96,.43,.22,slate);diamond(5.96,.32,.15,brass);
    diamond(5.96,.16,.078,slate);
    diamond(3.67,.41,.07,slate);disc(4.33,0,.064,slate);
    c.restore();
  }

  // Water-lily dial. Leave the walking surface between dial and doors open.
  disc(0,0,3.09,slate);ring(3.16,.046,slate);ring(3.01,.034,brass);
  ring(2.66,.036,brass);disc(0,0,2.55,pearl);
  repeat(72,i=>{
    const major=i%6===0;
    c.fillStyle=major?brass:pearl;
    c.fillRect(major ? 2.72 : 2.84,-.018,major ? .22 : .10,.036);
    if(major)diamond(2.8,.104,.065,brass);
  });
  repeat(8,()=>{
    c.beginPath();c.moveTo(.62,0);
    c.bezierCurveTo(1.13,-.53,1.52,-.62,2.43,0);
    c.bezierCurveTo(1.52,.62,1.13,.53,.62,0);
    c.fillStyle=slate;c.fill();
    diamond(1.61,.68,.115,brass);
    diamond(1.54,.45,.052,pearl);
    c.save();c.rotate(Math.PI/8);
    diamond(1.91,.53,.17,slate);disc(1.94,0,.065,brass);
    c.restore();
  });
  disc(0,0,.92,slate);ring(.85,.036,brass);
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;map.anisotropy=4;
  return cached=map;
}
