import * as T from 'three';
import {Build,bronze,green,ivory} from './build';
import {deck,quay,radius,siteInfo,palace,type GlassId} from './sites';
import {SEA_LEVEL} from '../../layout';

const extent=180,step=2,n=1+2*extent/step;
export function bedHeight(id:GlassId,x:number,z:number){
  const d=Math.hypot(x,z)-radius(id,Math.atan2(z,x));
  const uneven=Math.sin(.39*x+.16*z)*.54+Math.cos(.34*z-.19*x)*.44;
  if(d<=-6)return deck;
  if(d<=0)return -d*.4;
  // A broad dive shelf in front of each pier gives way to the ocean floor.
  const basin=-d*(id===palace?.185:.26)-Math.max(0,d-89)*.85;
  const bank=Math.hypot((x-25)*.88,z-119);
  const reef=-5.9-.005*bank*bank;
  const blend=T.MathUtils.smoothstep(bank,16,32);
  return T.MathUtils.lerp(Math.max(basin,reef),basin,blend)+uneven*Math.min(1,d/6);
}
export function coast(b:Build){
  const [cx,cz]=siteInfo[b.id].center;
  const pos:number[]=[],colors:number[]=[],index:number[]=[],values:number[]=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=-extent+i*step,z=-extent+j*step,y=bedHeight(b.id,x,z);
    const h=y-Math.max(0,Math.max(Math.abs(x),Math.abs(z))-160)*6;
    values.push(h);pos.push(x,h,z);
    const c=new T.Color(h< -14?0x315766:h<-.1?0xadad84:h<deck?0xb6a275:b.id===palace?0x779552:0x72864c);
    c.multiplyScalar(.91+.072*Math.cos(x*.36+z*.07)+.06*Math.sin(z*.84-x*.2));
    colors.push(c.r,c.g,c.b);
    const a=i+j*n;
    if(i&&j)index.push(a-n-1,a-1,a-n,a-n,a-1,a);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(index);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.97}));
  if(b.id===palace)mesh.name='Palace grounds';else b.finishSurface?.(mesh.material,'ground');
  mesh.receiveShadow=true;b.root.add(mesh);
  b.ground.push({min:[cx-extent,cz-extent],max:[cx+extent,cz+extent],height:SEA_LEVEL,grid:{width:n,height:n,values}});
  for(let i=0;i<188;i++){
    const a=(i+.21*Math.sin(i*63))*Math.PI/94,r=radius(b.id,a)-1.8;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(z>0&&Math.abs(x)<21||i%11<3)continue;
    const h=.8+1.5*(1+Math.sin(i*3.71))*(b.id===palace?.48:1);
    b.part('stone',[0x464146,0x5e5b5c,0x383d46,0x635f5d][i%4],x,-.38,z,2.2+h*.3,h,2.6,.3,i,.4);
    for(let j=0;j<6;j++){
      const q=i*11+j*4.74,k=.23+.59*(.5+.5*Math.sin(7*q));
      b.part('stone',j%2?0x48474a:0x35333a,x+2.32*Math.cos(q),.02,z+2.34*Math.sin(q),1.4*k,.83*k,k,q,i,j);
    }
    if(h>1.65)b.hit(x,h*.35-.48,z,3.5,h,3.4);
  }
  // The landing and return gate share a level deck. A sloping stern doubles as a swim exit.
  if(b.id!==palace){
    // Open pilings carry the promenade out to the berth.
    for(let j=0;j<15;j++)for(const s of [-1,1]){
      b.part('stem',0x563a29,s*5.42,-4,37+2*j,.19,13,.19);
      b.beam(0x694330,[s*5.38,.3,37+j*2],[s*5.38,2.37,39+j*2],.094);
    }
    for(let j=0;j<115;j++){
      const x=j-78,z=36+Math.sin(.22*x)+.52*Math.cos(.9*x);
      if(Math.abs(x)<7||x>5)continue;
      for(let k=0;k<4;k++){
        const h=1+.56*Math.sin(j*13+k*3);
        b.part('stone',[0x574e46,0x645e5c,0x706555,0x493e37][(j+k)%4],x+.31*k,.54-.45*k,z-3+.92*k,1.22,h,1.51,.6,j,.27);
      }
    }
  }
  b.ramp(0,67,84,deck+.17,quay,12,0xc08b56);
  for(let i=0;i<42;i++)b.part('deck',i%3?0xaf744a:0xbc895c,0,quay-.14,84.25+i*.5,12,.28,.5);
  b.floor(0,quay,94.5,12,21);
  b.ramp(0,105,111,quay,-.95,12,0xad7852,false);
  for(const s of [-1,1]){
    for(let i=0;i<8;i++){
      const z=69+i*5;
      b.part('stem',0x62422c,5.74*s,-.7,z,.22,4.4,.22);
      b.part('stem',bronze,5.74*s,1.55,z,.25,.17,.25);
    }
    for(const z of [70,85,104]){
      const y=z===70?2.32:quay;
      lamp(b,5.58*s,y,z);
    }

  }
}
export function lamp(b:Build,x:number,y:number,z:number){
  b.part('stem',green,x,y+1.75,z,.085,3.5,.085);
  b.part('stem',bronze,x,y+.3,z,.21,.6,.21);
  b.part('globe',0xffe2a0,x,y+3.66,z,.26,.35,.26);
  b.part('spire',green,x,y+4.08,z,.36,.38,.36);
  b.hit(x,y+1.7,z,.33,3.4,.33);
}
export function approach(b:Build,front:number,height:number){
  b.ramp(0,front,67,height,deck+.17,12,b.id===palace?ivory:0x98633d,false);
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const z=front+(67-front)*(i+.5)/4;
    if(b.id!==palace&&s>0&&Math.abs(z-45)<3)continue;
    lamp(b,s*5.56,height+(deck+.17-height)*(i+.5)/4,z);
  }
}
