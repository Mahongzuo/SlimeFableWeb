import type {Game} from '../game/game';
import type {Mood} from '../slime/face';
import {L,tx} from '../i18n/locale';

export function snapshot(c:any){
  const pos=c.position.clone(),up=c.up.clone(),q=c.quaternion.clone(),fov=c.fov;
  return ()=>{
    c.position.copy(pos);c.up.copy(up);c.quaternion.copy(q);c.fov=fov;
    c.updateProjectionMatrix();c.updateMatrixWorld();
  };
}

export class Orbit {
  yaw=0;
  pitch=.2;
  distance=2.4;
  lift=0;
  constructor(public g:Game){this.front();}
  front(){
    const {stars,slime}=this.g;
    const dir=stars.active?stars.body?.forward:slime.forward;
    this.yaw=Math.atan2(dir?.[0]??0,dir?.[2]??-1);
    this.pitch=.2;
    this.distance=stars.active?3.5:slime.humanoid?4:2.4;
    if(typeof window!=='undefined'&&innerWidth<innerHeight*.56)this.distance*=1.16;
    this.lift=0;
  }
  turn(dx:number,dy:number){
    this.yaw-=dx*.009;
    this.pitch=Math.max(-.15,Math.min(1.42,this.pitch+dy*.008));
  }
  zoom(step:number){this.distance=Math.min(14,Math.max(1.15,this.distance*step));}
  frame(c:any){
    const {slime,stars}=this.g, w=stars.active?stars.walker:undefined;
    const target=w?w.ground.point(w.n,w.alt):c.position.clone().fromArray(slime.position);
    if(w)c.up.copy(w.n);else c.up.set(0,1,0);
    const human=w?stars.field?.fight.human:slime.humanoid;
    const height=(human?.96:.39)+this.lift;
    target.addScaledVector(c.up,height);
    const offset=c.position.clone().setFromSphericalCoords(this.distance,Math.PI*.5-this.pitch,this.yaw);
    offset.y=Math.max(.12-height,offset.y);
    if(w)offset.applyQuaternion(w.q);
    c.position.copy(target).add(offset);
    if(!w){
      const hit=slime.world?.cast(target.toArray(),c.position.toArray(),.1,true);
      if(hit)c.position.copy(target).addScaledVector(offset,Math.max(.72/this.distance,hit.t-.05));
    }
    c.fov=44;
    c.lookAt(target);c.updateProjectionMatrix();c.updateMatrixWorld();
  }
}

/** The browser may discard WebGL pixels after presenting a frame. Copy them
 * synchronously in the same draw, without changing preserveDrawingBuffer. */
export function shoot(source:HTMLCanvasElement,stamp:boolean,done:(ok:boolean)=>void){
  try{
    const w=source.width,h=source.height;
    if(!w||!h)return done(false);
    const png=document.createElement('canvas');
    png.width=w;png.height=h;
    const ink=png.getContext('2d')!;
    ink.drawImage(source,0,0);
    if(stamp){
      const scale=Math.max(1,Math.min(w,h)*.034);
      ink.font='bold '+scale+'px Georgia, serif';
      const name=tx(L('史莱姆寓言','SlimeFable')),width=ink.measureText(name).width;
      ink.translate(w-scale*1.08,h-scale*.92);
      ink.rotate(-.038);
      ink.fillStyle='#9d402fee';
      ink.beginPath();ink.roundRect(-width-scale*1.1,-scale*1.36,width+scale*1.64,scale*1.9,scale*.26);ink.fill();
      ink.strokeStyle='#ffd8ae';ink.lineWidth=scale*.045;ink.stroke();
      ink.fillStyle='#fff9da';ink.textAlign='right';ink.fillText(name,-scale*.26,-scale*.07);
    }
    png.toBlob(blob=>{
      if(!blob)return done(false);
      try{
        const a=document.createElement('a'),url=URL.createObjectURL(blob);
        setTimeout(()=>URL.revokeObjectURL(url),30_000);
        a.download='SlimeFable-'+Date.now()+'.png';a.href=url;
        document.body.append(a);
        try{a.click();}finally{a.remove();}
      }catch{return done(false);}
      done(true);
    },'image/png');
  }catch{done(false);}
}

/** Take the camera only during a draw. Nothing is written to gameplay zoom,
 * heading, the planet walker, or the atlas sector's coordinate system. */
export function loanCamera(game:Game,orbit:Orbit,mood:()=>Mood|undefined,drawn:(canvas:HTMLCanvasElement)=>void){
  const {slime,stars,atlas}=game,ctx=(game as any).app.ctx;
  function pose(){
    const expression=mood();
    if(!expression)return;
    const body=stars.active?stars.body:undefined;
    const face=body?.face??slime.face;
    face.pulse(expression,.18,110);
    face.update(1/60,[0,0,0],true,false,false);
    face.blink=0;(body?.actor??slime.renderer).setFace(face);
  }
  if(stars.active){
    const trip=stars as any,frame=ctx.starFrame,surface=trip.surfaceFrame;
    let restore:(()=>void)|undefined;
    trip.surfaceFrame=function(dt:number){
      surface.call(trip,dt);
      restore=snapshot(stars.camera);orbit.frame(stars.camera);pose();
    };
    ctx.starFrame=(dt:number)=>{
      try{
        const result=frame(dt);
        if(restore)drawn(ctx.renderer.domElement);
        return result;
      }finally{restore?.();restore=undefined;}
    };
    return ()=>{trip.surfaceFrame=surface;ctx.starFrame=frame;};
  }
  const render=slime.renderCombat;
  slime.renderCombat=function(draw){
    const restore=snapshot(ctx.camera);
    try{
      orbit.frame(ctx.camera);pose();
      render.call(slime,draw);
      drawn(atlas.active?(atlas as any).stage.renderer.domElement:ctx.renderer.domElement);
    }finally{restore();}
  };
  return ()=>{slime.renderCombat=render;};
}
