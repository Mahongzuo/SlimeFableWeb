import {WORLD} from './map';
import {SEA_LEVEL} from '../home/layout';
import type {MeadowArea} from '../home/foliage/meadow-field';

const [west,south]=WORLD.min,[east,north]=WORLD.max,margin=12;
export const coastalBands:MeadowArea[]=[
  {min:[west-margin,south-margin],max:[west,north+margin]},
  {min:[east,south-margin],max:[east+margin,north+margin]},
  {min:[west,south-margin],max:[east,south]},
  {min:[west,north],max:[east,north+margin]},
];
const {sin,cos,min,max,hypot,abs}=Math;
const fade=(a:number,b:number,v:number)=>{
  const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t);
};

// Same half-metre field drives blade growth and the colour of the soil below.
// Work in world space so a bend crosses band corners without changing phase.
export function shoreCover(x:number,z:number,y:number,extent:number,beach:number,slope:number){
  const d=hypot(max(0,west-x,x-east),max(0,south-z,z-north));
  if(d>=margin||y<=SEA_LEVEL+.21)return 0;
  const bank=sin(.42*z+.29*x+1.4*cos(.38*x-.21*z));
  const tuft=cos(1.24*z-.73*x+1.1*sin(1.3*x+.43*z));
  const broken=sin(3.65*x+1.83*z)*cos(.85*x-2.4*z);
  const reach=min(9.4,extent*(.47-.13*beach+.14*bank+.075*tuft)+.37*broken);
  const width=min(2.45,.4+.14*extent);
  const cover=1-fade(max(.12,reach-width),min(margin,reach+width),d);
  const dry=fade(.21,.52+beach*.22,y-SEA_LEVEL);
  const crag=1-.90*fade(.54,1.18,slope)*fade(.05,1.5,d);
  const patch=1-fade(.52,.97,tuft*.41+broken*.34+bank*.28)*fade(.25,2,d)*.86;
  // Keep the mill race open all the way down the west bank.
  const creek=x<=west?fade(.84,1.38,abs(z+7.1+.15*max(0,west-x-2))):1;
  return cover*dry*crag*patch*creek;
}
