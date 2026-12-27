export type PadMode='walk'|'build'|'panel';
export function stick(value:number|undefined,dead=.18){
  if(!value||!Number.isFinite(value))return 0;
  return Math.sign(value)*Math.max(0,Math.min(1,(Math.abs(value)-dead)/(1-dead)));
}
export function readPad(gamepad:Pick<Gamepad,'axes'|'buttons'>){
  const held=new Set<number>();
  gamepad.buttons.forEach((button,index)=>{if(button.pressed||button.value>.5)held.add(index)});
  const [x,y,u,v]=[0,1,2,3].map(i=>stick(gamepad.axes[i]));
  return {x,y,u,v,held};
}
export type PadFrame=ReturnType<typeof readPad>;
export function keysFor(frame:PadFrame,mode:PadMode){
  const keys=new Set<string>();
  if(mode==='panel')return keys;
  const {x,y,held}=frame;
  if(x<-.15)keys.add('KeyA');if(x>.15)keys.add('KeyD');
  if(y<-.15)keys.add('KeyW');if(y>.15)keys.add('KeyS');
  const map:Record<number,string>=mode==='build'
    ? {4:'KeyQ',5:'KeyE',3:'KeyR'}
    : {0:'Space',2:'KeyF',3:'KeyE',6:'KeyC',10:'ShiftLeft',14:'KeyR',15:'KeyQ'};
  for(const button of held)if(map[button])keys.add(map[button]);
  return keys;
}
