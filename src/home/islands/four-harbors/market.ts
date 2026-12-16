import {MarketKit} from './market-kit';
import type {DataTexture} from 'three';
import {stampShade} from './market-stone';
import {marketCrowd} from './market-people';
import type {Vec} from '../../../slime/types';

const pi=Math.PI,{sin,cos}=Math;
const oak=0x663b29,wood=0xad683a,light=0xd49756,cream=0xffedc3,stone=0xd6b893;
const gold=0xe5a43e,ink=0x214654,verdigris=0x287d78,red=0xc44737;
const colours=[red,0x218684,0xe89a31,0x4869a7,0xd45d6b,0x55905a];

// Both aisles leave the old postal stall (392,2), workshop (389,21),
// quay bell (428,-22) and the ship's full stair width clear.
export const stalls=[
  [399,2,0,0],[405,2,0,1],[413,2,0,2],[419,2,0,3],
  [399,23,pi,4],[406,24,pi,5],[412,24,pi,0],[419,23,pi,1],
  [393,-13,0,2],[399,-13,0,3],[411,-13,0,5],[417,-13,0,4],
  [427,10,-pi/2,3],[427,16,-pi/2,2],
] as const;

function lantern(b:MarketKit,x:number,y:number,z:number){
  b.part('post',oak,x,y+.27,z,.024,.29);
  b.part('hip',gold,x,y+.184,z,.205,.125,.205);
  b.part('lamp',0xffc16a,x,y,z,.307,.38,.307);
  b.part('post',oak,x,y-.174,z,.12,.07);
  b.part('ball',gold,x,y-.26,z,.083,.14,.083);
}

function bouquet(b:MarketKit,x:number,y:number,z:number,n:number){
  b.part('vase',n%2?0xb76242:0x28637d,x,y+.23,z,.23,.46);
  b.part('post',cream,x,y+.424,z,.248,.051);
  for(let i=0;i<8;i++){
    const a=i*2.4,u=x+.24*cos(a),v=z+.24*sin(a);
    b.part('foliage',i%2?0x63953c:0x3d733d,u,y+.54,v,.21,.53,.165,-a,0,-.73);
    b.part('ball',[0xffc446,0xfff0c0,0xe96b74,0xa080d6][(n+(i%3===0?1:0))%4],u,y+.75+.08*cos(i),v,.19,.18,.19);
  }
}

function stall(b:MarketKit,n:number){
  const c=colours[n];
  for(const s of [-1,1]){
    for(const f of [-1,1]){
      b.part('post',oak,s*2.05,1.349,f*1.29,.092,2.698);
      b.part('post',gold,s*2.05,.46,f*1.29,.105,.13);
      b.beam(wood,[s*2.05,2.13,f*1.29],[s*1.46,2.71,f*1.29],.065);
    }
    b.part('box',wood,0,2.71,s*1.29,4.56,.145,.154);
    b.part('box',wood,s*2.05,2.57,0,.143,.12,3.34);
    b.part('post',oak,s*2.05,3.116,0,.083,1.05);
    b.part('ball',gold,s*2.05,3.69,0,.19,.26,.19);
    lantern(b,1.71*s,2.246,1.3);
    bouquet(b,2.27*s,0,1.04,n+(s+1)/2);
  }
  b.part('box',oak,0,3.453,0,4.86,.131,.132);
  for(let i=-4;i<=4;i++)b.part('canvas',i%2?cream:c,i*.55,2.67,0,.55,1,1);
  b.part('box',wood,0,.454,.99,3.92,.908,.84);
  b.part('box',oak,0,.97,.99,4.14,.124,1.01);
  b.part('box',c,0,.52,1.437,3.64,.67,.063);
  for(let j=-3;j<=3;j++){
    b.part('box',cream,j*.5,.52,1.484,.177,.177,.04,0,0,pi/4);
    b.part('box',gold,j*.5,.52,1.516,.092,.092,.026,0,0,pi/4);
  }
  b.part('box',oak,0,.523,-1.1,3.97,1.046,.49);
  b.part('box',light,0,1.097,-1.1,4.04,.102,.59);
  for(let i=0;i<9;i++){
    const x=(i-4)*.412;
    b.part('vase',i%2?0x927157:c,x,1.377,-1.1,.165,.458);
    b.part('post',cream,x,1.644,-1.1,.1,.09);
    b.part('post',wood,x,1.704,-1.1,.086,.038);
  }
  for(let j=-1;j<=1;j++){
    const x=j*1.226;
    if(n===4){
      for(const s of [-1,1])bouquet(b,x+s*.286,1.032,1,j+1);
      continue;
    }
    b.part('box',light,x,1.129,1,1.18,.194,.804);
    b.part('box',oak,x,1.23,1,1.10,.023,.733);
    for(let i=0;i<4;i++)for(let k=0;k<3;k++){
      const col=[0xe23925,0xf3ab1e,0x85b83e,0x9f5176,0xffcd60];
      const u=x+(i-1.5)*.26,v=1+(k-1)*.23;
      if(n===1){
        if(k===0)b.part('ball',j===1?0xcd7c37:0xe8a652,u,1.31,1,.23,.21,.73,0,-.1);
      }else if(n===3){
        if(i===0){
          b.part('ball',0x83c0cc,x,1.334,v,.84,.21,.196);
          b.part('flag',ink,x-.43,1.334,v,.29,.18,.14,0,0,-pi/2);
          b.part('ball',0x222b39,x+.264,1.405,v+.032,.052);
        }
      }else if(n===5){
        if(i===0)b.part('post',col[(k+j+2)%5],x,1.346,v,.118,1.09,.118,0,0,pi/2);
      }else{
        b.part('ball',col[(j+1+n)%5],u,1.315+.027*sin(i*7+j+k),v,.255,.242,.24);
        if(i<3&&k<2)b.part('ball',col[(j+1+n)%5],u+.12,1.497,v+.112,.237);
      }
    }
  }
  b.hit(0,.13,4.32,2.97,1.17);
  b.hit(0,0,4.88,3.57,.84,2.64);
  for(const s of [-1,1])for(const d of [-1,1])b.hit(2.05*s,1.29*d,.2,.2,1.47,1.17);
}

// A four-faced clock above a ring of flowers, topped by a little gold sail.
function clock(b:MarketKit){
  b.place(407,13);
  b.part('post',stone,0,.255,0,2.96,.51);
  b.part('post',cream,0,.551,0,3.04,.082);
  b.part('post',0x514433,0,.615,0,2.87,.052);
  for(let i=0;i<48;i++){
    const a=i*pi/24,x=sin(a),z=cos(a);
    b.part('foliage',i%2?0x48743b:0x6d9745,2.4*x,.85,2.4*z,.91,.77,.98,a);
    for(let j=0;j<3;j++)b.part('ball',[cream,0xff8685,gold][(i>>2)%3],
      2.57*x+j*.14*z,1.133+.125*sin(4*i+j),2.57*z-j*.14*x,.26);
  }
  b.part('post',ink,0,.94,0,2.04,.6);
  b.part('post',gold,0,1.29,0,2.09,.1);
  b.part('box',stone,0,2.733,0,2.67,2.786,2.67);
  b.part('post',cream,0,4.24,0,2.15,.228);
  b.part('hip',verdigris,0,4.89,0,2.92,1.072,2.92);
  b.part('post',gold,0,4.36,0,2.97,.117);
  b.part('box',ink,0,6.244,0,2.97,2.51,2.97);
  for(let i=0;i<4;i++){
    const a=i*pi/2;b.place(407,13,a);
    b.part('box',ink,0,2.7,1.36,1.77,2.36,.124);
    b.part('box',verdigris,0,2.689,1.446,1.49,2.056,.077);
    b.part('box',gold,0,2.656,1.5,.625,.625,.086,0,0,pi/4);
    b.part('box',cream,0,2.656,1.557,.33,.33,.05,0,0,pi/4);
    b.part('post',cream,1.29,2.722,1.29,.202,2.76);
    b.part('post',gold,1.465,6.08,1.465,.109,2.819);
    b.part('post',gold,0,6.26,1.52,1.107,.133,1.107,0,pi/2);
    b.part('post',cream,0,6.26,1.61,1.012,.062,1.012,0,pi/2);
    for(let j=0;j<12;j++){
      const t=j*pi/6;
      b.part('box',ink,.84*sin(t),6.26+.84*cos(t),1.66,.071,j%3?.149:.25,.041,0,0,-t);
    }
    b.part('box',ink,-.229,6.39,1.70,.095,.639,.039,0,0,1.06);
    b.part('box',ink,.274,6.47,1.75,.071,.758,.04,0,0,-.93);
    b.part('ball',gold,0,6.26,1.79,.22);
    lantern(b,1.83,3.935,1.83);
  }
  b.place(407,13);
  b.part('post',gold,0,7.58,0,2.64,.17);
  b.part('hip',verdigris,0,8.294,0,2.61,1.268,2.61);
  b.part('post',ink,0,9.434,0,.895,1.012);
  for(let i=0;i<8;i++){
    const a=i*pi/4+pi/8;
    b.beam(gold,[sin(a)*2.61,7.687,cos(a)*2.61],[sin(a),8.95,cos(a)],.045);
    b.part('post',cream,.87*sin(a),9.441,.87*cos(a),.074,1.043);
  }
  b.part('post',gold,0,10,0,1.38,.132);
  b.part('spire',verdigris,0,11.02,0,1.36,1.92,1.36);
  b.part('post',gold,0,12.16,0,.052,1.69);
  b.part('ball',gold,0,11.91,0,.34);
  b.part('ball',gold,0,12.27,0,1.61,.24,.32);
  b.part('flag',gold,-.33,12.73,0,.72,.82,.14);
  b.part('flag',gold,.31,12.648,0,.53,.54,.124);
  b.hit(0,0,4.41,4.41,1.2);
  for(const s of [-1,1]){
    b.hit(0,s*2.54,2.99,.91,.98);b.hit(s*2.54,0,.91,2.99,.98);
  }
  b.hit(0,0,3.14,3.14,6.49,1.2);
  b.hit(0,0,1.86,1.86,3.5,7.69);
}

function garden(b:MarketKit,n:number){
  b.part('post',stone,0,.3,0,1.86,.6);
  b.part('post',cream,0,.662,0,1.94,.124);
  b.part('post',0x54422e,0,.745,0,1.725,.042);
  if(n===0)b.part('vase',verdigris,0,1.08,0,.59,.68);
  else b.part('post',oak,0,2.135,0,.218,2.74);
  for(let j=0;j<22;j++){
    const a=pi*j/11,x=sin(a),z=cos(a);
    b.part('foliage',j%2?0x568648:0x749837,1.37*x,.95,1.37*z,.87,.65,.853,a);
    b.part('ball',n%2?0xff9681:0xffda65,1.51*x,1.195+.124*sin(j*7),1.51*z,.264);
  }
  if(n===0){
    bouquet(b,0,1.42,0,1);b.hit(0,0,3.3,3.3,1.18);
    for(let i=0;i<7;i++)bouquet(b,.88*sin(i*.9),.738,.88*cos(i*.9),i%4);
    return;
  }
  // Branch forks, broad shaded boughs, sunlit tips and citrus.
  for(let i=0;i<10;i++){
    const a=2.4*i+n,x=sin(a),z=cos(a),r=1.92-i*.129,y=3.58+(.25+.094*sin(n*4))*i+.42*sin(a*3);
    b.beam(oak,[0,1.68+i*.158,0],[x*r,y,z*r],.108);
    b.part('canopy',i<5?0x3d693c:0x58823c,r*x,y,r*z,3.14,2.02,2.68,a,.21);
    for(let j=0;j<8;j++){
      const h=a+2.4*j,u=r*x+sin(h)*1.31,v=r*z+cos(h)*1.31;
      b.part('canopy',[0x57843a,0x87a83e,0x6a983f,0x558744][(j+i)%4],
        u,y+.455+.59*cos(j*5),v,1.57,1.38,1.31,h,.48);
      if(j%2===0)b.part('ball',0xffb343,u,y-.254+.56*cos(j*5),v,.217);
    }
  }
  b.hit(0,0,3.3,3.3,1.08);b.hit(0,0,.49,.49,2.8,1.08);
}

function tea(b:MarketKit,c:number){
  b.part('post',oak,0,1.605,0,.071,3.21);
  b.part('ball',gold,0,3.23,0,.185,.306,.185);
  for(let i=0;i<12;i++){
    const a=pi*i/6;
    b.part('gore',i%2?cream:c,0,2.804,0,2.13,.782,2.13,a);
    b.beam(wood,[0,3.125,0],[2.12*sin(a),2.38,2.12*cos(a)],.028);
  }
  b.part('post',wood,0,.827,0,.835,.094);
  b.part('post',oak,0,.37,0,.193,.74);
  b.part('post',oak,0,.068,0,.46,.136);
  b.hit(0,0,1.48,1.48,.875);b.hit(0,0,.15,.15,1.54,.875);
  for(let j=0;j<3;j++){
    const a=j*pi*2/3,x=sin(a),z=cos(a);
    b.part('post',cream,x*.48,.973,z*.48,.1,.198);
    b.part('post',0x80492f,x*.48,1.076,z*.48,.083,.009);
    b.part('post',wood,x*1.28,.444,z*1.28,.353,.129);
    b.part('post',oak,x*1.28,.19,z*1.28,.155,.38);
    b.part('box',wood,x*1.59,.698,z*1.59,.574,.524,.103,a);
    b.hit(x*1.28,z*1.28,.64,.64,.52);
  }
  b.hit(0,0,3.55,3.55,.65,2.45);
}

function bench(b:MarketKit){
  for(const s of [-1,1]){
    b.part('box',stone,s*.93,.24,0,.235,.48,.745);
    b.part('box',oak,s*.93,.74,-.28,.091,.98,.098);
  }
  for(let j=0;j<3;j++)b.part('box',wood,0,.52,.23*j-.214,2.66,.08,.207);
  for(let j=0;j<2;j++)b.part('box',light,0,.89+.221*j,-.188,2.66,.191,.093);
  b.hit(0,0,2.66,.68,.56);b.hit(0,-.233,2.66,.16,.65,.56);
}

function arcade(b:MarketKit){
  // Open colonnade facing the passenger quay. Each bay is walkable.
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){
      const x=407.6+i*5,z=-29+2.35*s;
      b.place(x,z);
      b.part('box',stone,0,.284,0,.91,.568,.91);
      b.part('post',cream,0,1.612,0,.271,2.088);
      b.part('post',gold,0,2.671,0,.293,.061);
      b.part('box',stone,0,2.827,0,.71,.252,.71);
      b.hit(0,0,.841,.841,2.96);
      if(i<2){
        b.part('arch',cream,2.5,2.953,0,2.24,1.68,2.05);
        lantern(b,2.5,4.142,0);
      }
    }
    b.place(407.6,-29);
    b.part('box',wood,0,4.96,2.35*s,21.84,.368,.427);
    b.part('box',gold,0,5.179,2.35*s,22.18,.07,.53);
    b.part('box',verdigris,0,5.948,1.76*s,22.42,.231,3.824,0,s*.401);
    for(let j=-17;j<=17;j++)b.beam(ink,[j*.641,6.832,0],[j*.641,5.355,3.52*s],.064);
  }
  b.part('post',gold,0,6.84,0,.132,22.83,.132,0,0,pi/2);
  b.hit(0,0,22.42,6.98,1.57,5.17);
  for(const x of [400.1,405.1,410.1,415.1]){
    b.place(x,-30.66);bench(b);
  }
}

// Sagging strings of pennants and warm glass bulbs keep the open lanes legible.
function festoon(b:MarketKit,points:number[][]){
  b.place(0,0);
  for(const [i,[x,z]] of points.entries()){
    b.part('post',oak,x,2.836,z,.088,5.672);
    b.part('vase',stone,x,.39,z,.301,.78);
    b.part('post',gold,x,.817,z,.323,.074);
    b.part('ball',gold,x,5.744,z,.253,.344,.253);
    b.hit(x,z,.47,.47,5.68);
    if(!i)continue;
    const [u,v]=points[i-1],dx=x-u,dz=z-v,count=Math.ceil(Math.hypot(dx,dz)/.842);
    const at=(t:number):Vec=>[u+dx*t,5.46-4.5*t*(1-t),v+dz*t];
    for(let j=0;j<count;j++){
      const [a,h,d]=at((j+.5)/count);
      b.beam(oak,at(j/count),at((j+1)/count),.022);
      if(j%3===0)b.part('lamp',0xffcf79,a,h-.12,d,.207);
      else b.part('flag',colours[(j+i)%6],a,h-.323,d,.895,.654,.064,-Math.atan2(dz,dx),.12,pi);
    }
  }
}

export function buildMarket(cx:number,cz:number){
  const b=new MarketKit(cx,cz);
  clock(b);arcade(b);
  for(const [x,z,a,n] of stalls){b.place(x,z,a);stall(b,n);}
  const gardens=[[424.5,34],[396,30.8],[418,31],[430,25],[428,3],[426,-12],[404.8,-13],[389,-20],[418,-23]];
  gardens.forEach(([x,z],i)=>{b.place(x,z);garden(b,i);});
  for(const [x,z,c] of [[390,15,red],[391.7,32.9,verdigris],[403,31,red],[411,32,verdigris],[421,14,red],
    [425,29,gold],[397,-20,verdigris],[409,-20,gold],[390,-27,red]]){
    b.place(x,z);tea(b,c);
  }
  for(const [x,z,a] of [[431,7,pi/2],[396,34,0],[418,34,0],[430,21.66,pi],[430,-12,pi/2],
    [421,-31,pi/2],[405,-16.5,pi],[423,3,-pi/2],[422,25,0]]){
    b.place(x,z,a);bench(b);
  }
  festoon(b,[[396.12,22.2],[396,3],[409,3],[422,3],[423,22],[416,26.6],[403,26.6],[396.6,26.6]]);
  festoon(b,[[389,-11],[402,-10.8],[421,-11],[421,-26]]);
  b.finish();return b;
}

export function eastMarket(cx:number,cz:number,shade?:DataTexture|null){
  const b=buildMarket(cx,cz);
  if(shade)stampShade(shade,b.boxes,cx,cz,b.lamps);
  const people=marketCrowd(b.root,stalls);
  return {
    root:b.root,boxes:b.boxes,
    update(x:number,z:number,t:number,day:number,q:number){
      b.root.visible=Math.hypot(x-407,z)<245;
      if(!b.root.visible)return;
      people.update(x,z,t,q,b.setDaylight(day));
    },
    dispose(){people.dispose();b.dispose();},
  };
}

// Match the entry cut through the meadow to the paved path on the terrain.
export function trimEntry(cover:Uint8Array,n:number,x:number,z:number){
  const step=128/(n-1);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=x+i*step-377,v=z+j*step-34;
    if(u>=6&&u<10&&z+j*step>=-1&&z+j*step<10)cover[j*n+i]=0;
    if(Math.hypot(u,v)<5.1||u>=0&&u<10&&Math.abs(v+.7*u)<3.65)cover[j*n+i]=0;
  }
}
