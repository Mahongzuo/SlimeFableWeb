import {clamp,smooth} from './types';

// Positions match the water study at t=4 s. Distances are measured in local
// body radii. A bubble's lifetime is independent of camera or solver frame rate.
//       x      y      z      r    seed   rise (s)  refill delay (s)
const paths=[
  [ .348,-.460, .025,.110, .20,  2.83,.29],
  [ .109,-.249, .160,.053,3.15,  2.43,.22],
  [-.260,-.446, .140,.069,1.65,  4.26,.36],
  [-.120,-.580,-.320,.032,3.70,  4.59,.21],
  [ .510,-.210,-.250,.022,4.80,  3.14,.31],
  [-.550,-.300, .380,.026,2.00,  4.73,.24],
  [-.020, .052,-.280,.021,5.60,  2.48,.28],
  [ .600,-.320,-.250,.023,2.60,  3.90,.19],
  [ .690,-.190, .050,.017,1.60,  1.82,.38],
  [-.310,-.480, .480,.022,4.30,  4.50,.24],
  [-.060, .090,-.390,.027,1.60,  3.55,.29],
].map(([x,y,z,r,seed,rise,delay])=>{
  const bottom=-.77+r*.25;
  // Start bursting before the crown narrows over off-axis bubbles.
  const top=.79-r-.64*(x*x+z*z);
  const burst=.15+.50*r;
  const period=rise+burst+delay;
  const offset=rise*(y+.037*Math.sin(seed)-bottom)/(top-bottom);
  return {x,z,r,seed,rise,burst,period,offset,bottom,top};
});

export const dewMainCount=paths.length;
export const dewBubbleCount=dewMainCount+5*2;

interface BubblePosition {set(x:number,y:number,z:number,radius:number):unknown}
interface BubbleLife {set(opacity:number,burst:number):unknown}

/** A closed-form clock makes pause, repeated reflection draws and skipped frames
 * safe. A new horizontal offset is picked only while a bubble is invisible. */
export function sampleDewBubble(index:number,time:number,position:BubblePosition,life:BubbleLife){
  const {x,z,r,seed,rise,burst,period,offset,bottom,top}=paths[index];
  const clock=time-4+offset;
  const cycle=Math.floor(clock/period),age=clock-period*cycle;
  const up=Math.min(1,age/rise);
  const birth=smooth(age/.26);
  const pop=clamp((age-rise)/burst,0,1);
  const wobble=seed+1.96*(time-4);
  const shift=cycle*(seed+.81);
  // Vary the lane and size at each refill. The noisiest movement is lateral,
  // so the visible ascent remains monotone until the air pocket ruptures.
  const px=x+.071*Math.sin(shift)+.031*Math.cos(wobble)-.013*Math.cos(seed);
  const pz=z+.063*Math.sin(shift*1.41)+.022*Math.sin(seed+(time-4)*1.53);
  const y=bottom+(top-bottom)*up+.035*pop;
  const radius=r*(1+.085*Math.sin(shift*1.7))*(.25+.75*birth)*(1+.62*smooth(pop));
  position.set(px,y,pz,radius);
  life.set(birth*(1-smooth((pop-.18)/.82)),pop);
}
