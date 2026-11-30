interface Contact { x:number; y:number; startX:number; startY:number; moved:boolean; paired:boolean }
type XY = [number, number];
interface StudioPointerHost {
  active(): boolean;
  aim(x:number,y:number): void;
  begin(e:PointerEvent): void;
  drag(dx:number,dy:number): void;
  end(e:PointerEvent,moved:boolean): void;
  cancel(): void;
  pan(dx:number,dy:number): void;
  zoom(ratio:number): void;
  orbit(dx:number,dy:number): void;
}

/** A tap commits on release. Seeing a second finger cancels the entire one-finger draft. */
export function bindStudioPointer(canvas:HTMLElement, host:StudioPointerHost) {
  const contacts=new Map<number,Contact>();
  const controller=new AbortController();
  const options={signal:controller.signal};
  const pair=():[XY,number]=>{
    const [a,b]=contacts.values();
    return [[(a.x+b.x)/2,(a.y+b.y)/2],Math.hypot(a.x-b.x,a.y-b.y)];
  };
  canvas.addEventListener('pointerdown',e=>{
    if(!host.active() || (e.button!==0 && e.button!==2))return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    contacts.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,paired:false});
    if(contacts.size>1){
      for(const p of contacts.values())p.paired=true;
      host.cancel();return;
    }
    host.aim(e.clientX,e.clientY);
    if(e.button===0)host.begin(e);
  },options);
  canvas.addEventListener('pointermove',e=>{
    if(!host.active())return;
    const p=contacts.get(e.pointerId);
    if(!p){host.aim(e.clientX,e.clientY);return;}
    const old=contacts.size===2?pair():null;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(Math.hypot(p.x-p.startX,p.y-p.startY)>=5)p.moved=true;
    if(old){
      const [mid,distance]=pair();
      host.pan(mid[0]-old[0][0],mid[1]-old[0][1]);
      if(distance>2 && old[1]>2)host.zoom(old[1]/distance);
    }else if(!p.paired && p.moved){
      if(e.buttons===2)host.orbit(dx,dy);
      else{host.aim(p.x,p.y);host.drag(dx,dy);}
    }
  },options);
  canvas.addEventListener('pointerup',e=>{
    const p=contacts.get(e.pointerId);
    if(p && host.active() && !p.paired && contacts.size===1 && e.button===0){
      host.aim(e.clientX,e.clientY);
      host.end(e,p.moved);
    }
    contacts.delete(e.pointerId);
  },options);
  const reset=()=>{contacts.clear();host.cancel();};
  canvas.addEventListener('pointercancel',reset,options);
  canvas.addEventListener('lostpointercapture',e=>{if(contacts.has(e.pointerId))reset();},options);
  window.addEventListener('blur',reset,options);
  return {reset,dispose:()=>{reset();controller.abort();}};
}
