import {mountHeadland} from './headland';
import {Build,ivory,iron,bronze} from './build';
import {approach,lamp} from './coast';
import {pools,deck} from './sites';

const slate=0x35434e,wood=0xa87955;
function castle(b:Build){
  const y=10.4;
  // The Blender shelf has a 54 x 42 m walking plane. Only its stepped skirt extends below it.
  b.hit(62,6.29,-8,54,8.22,42);
  b.floor(62,y,-8,54,42);
  if(b.ctx)mountHeadland(b);
  b.ramp(62,13,42.1,y,deck+.18,10,ivory);
  b.part('deck',ivory,64.5,2.46,45.1,5,.24,6);
  b.floor(64.5,deck+.18,45.1,5,6);
  b.part('deck',ivory,34,2.46,45.1,56,.24,6);
  b.floor(34,deck+.18,45.1,56,6);
  for(let x=7;x<26;x+=3)for(const z of [42.55,47.65])b.part('stem',0x574339,x,-2,z,.3,8.7,.3);
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const z=21+j*7;
      lamp(b,62+6*s,deck,z);
      const h=y+(deck+.18-y)*(z-13)/29.1;
      b.part('stem',iron,62+4.82*s,h+1.4,z,.073,2.8,.073);
      b.part('globe',0xffdc97,62+4.82*s,h+2.92,z,.23,.32,.23);
    }
    b.hit(62+s*12,19,4,16,17.2,1);
    b.hit(62+s*20,19,-7,1,17.2,21);
    for(const z of [4,-18])b.hit(62+s*20,21.4,z,7.25,22,7.25);
    b.hit(62+s*11.71,11.22,7.92,15.42,1.64,.33);
    b.hit(62+s*13,10.98,10,2.6,1.16,.72);
    b.hit(62+s*13,10.98,-5,2.6,1.16,.72);
    b.hit(62+s*15,12.62,-16.72,5.8,4.44,1.28);
    for(const z of [-2,-12])b.hit(62+s*9,18.75,z,1.17,16.7,1.17);
    // Stop at the face of the layered ledges, keeping the ramp open.
    for(const x of [71,77,83,88]){
      b.hit(62+s*(x-62),4.16,15,5.8,3.52,4);
    }
    for(let i=0;i<7;i++)b.hit(62+s*28.7,4.1,-26+i*6,3.4,3.4,6);
  }
  b.hit(62,19,-18,39,17.2,1);
  b.hit(62,23.64,4,8,7.92,1);
  b.hit(62,11.13,-13,10.5,1.46,2);
}
function bathHall(b:Build){
  const y=3.9;
  approach(b,40,deck+.17);
  b.ramp(0,24,40,y,deck+.17,12,wood);
  // Tile by pool boundaries, leaving real openings in the planking.
  const zs=[...new Set([-28,24,...pools.flatMap(([,z,,d])=>[z-d/2,z+d/2])])].sort((a,c)=>a-c);
  for(let i=1;i<zs.length;i++){
    const z=(zs[i]+zs[i-1])/2,d=zs[i]-zs[i-1];
    let left=-60;
    const plank=(right:number)=>{
      const x=(left+right)/2,w=right-left;
      b.box(i%2?0x986545:0x946043,x,3.12,z,w,1.56,d,true);
      b.floor(x,y,z,w,d);
    };
    for(const [x,pz,w,pd] of pools)if(Math.abs(z-pz)<pd/2){plank(x-w/2);left=x+w/2;}
    plank(20);
  }
  for(const [x,z,w,d] of pools){
    b.pool(x,3.64,z,w,d);
    for(const s of [-1,1]){
      b.box(ivory,x,3.94,z+s*(d/2+.09),w+.36,.08,.18);
      b.box(ivory,x+s*(w/2+.09),3.94,z,.18,.08,d);
      b.part('stem',ivory,x+.45*s,3.84,z+d/2-.2,.045,1.75,.045);
    }
    for(let j=0;j<4;j++)b.box(ivory,x,3.05+j*.29,z+d/2-.2,.9,.045,.08);
  }
  // An open aisle leads from the front doors to the ramp, platform and chute.
  b.ramp(-57,-14,12,11.5,y,3,wood);
  b.box(wood,-50.5,11.25,-16,16,.5,4,true);
  b.ramp(-44,-14,7,11.5,3.46,2.45,0x82a8ae);
  // Bridge the north-west pool with dry feet and a suspended crossbeam.
  for(const z of [-17.6,-14.3]){
    b.box(iron,-49.3,10.8,z,17.4,.38,.23);
    for(const x of [-57,-53.2,-40.9]){
      b.box(iron,x,7.25,z,.19,6.7,.19,true);
      b.beam(iron,[x,9.2,z],[x+(x< -50?1.84:-1.84),10.63,z],.078);
    }
  }
  for(const z of [-28,24]){
    for(let i=0;i<=20;i++){
      const x=-60+4*i;
      if(i%2===0||(z===24&&x===0))continue;
      b.box(iron,x,10.4,z,.24,13,.26);
    }
    for(const [x,w] of z===24?[[-32,56],[12,16]]:[[-20,80]]){
      b.part('glass',0x87bcce,x,10.4,z,w,13,.065);
      b.hit(x,10.4,z,w,13,.25);
      for(let j=1;j<7;j++)b.box(0x675746,x,y+1.85*j,z,w,.1,.15);
      for(let j=1;j<w;j+=2)b.box(0x826b53,x-w/2+j,10.4,z,.075,13,.1);
    }
  }
  for(const x of [-60,20]){
    b.part('glass',0x7cbbcd,x,10.4,-2,.09,13,52);
    b.hit(x,10.4,-2,.3,13,52);
    for(let i=0;i<7;i++)b.box(ivory,x,y+2*i,-2,.25,.17,52);
  }
  for(const x of [-60,20])for(let j=1;j<26;j++)b.box(iron,x,10.4,-28+2*j,.16,13,.095);
  // Clerestory, air vents, and a sea-facing gallery.
  for(const z of [-15,11]){
    b.box(0xebe0c4,-20,23.45,z,80,1.4,3.6);
    b.box(slate,-20,24.24,z,81,.22,4.3);
    for(let j=0;j<26;j++)b.box(iron,-57.5+j*3,23.45,z+1.85,1.34,.77,.12);
  }
  for(let i=0;i<=10;i++){
    const x=-60+i*8;
    b.box(iron,x,16.94,-2,.24,.36,52);
    for(const z of [-28,-2,24]){
      if(z===-2&&x===-44)continue;
      b.box(iron,x,10.4,z,.33,12.99,.34,true);
      b.box(ivory,x,4.6,z,.5,1.4,.52);
      b.part('globe',0xffdea6,x,15.1,z+.62,.31,.36,.31);
    }
    for(const z of [-15,11])for(const s of [-1,1]){
      b.beam(iron,[x,17,z+s*13],[x,22.5,z],.14);
      b.beam(iron,[x,17,z],[x,19.73,z+s*6.5],.095);
    }
  }
  for(const z of [-15,11])for(const s of [-1,1]){
    b.part('glass',0xa9d3dc,-20,19.75,z+s*6.5,80,.1,Math.hypot(13,5.5),s*Math.atan2(5.5,13));
    for(let j=0;j<8;j++)b.box(slate,-20,17+5.5*j/8,z+s*13*(1-j/8),80,.12,.14);
  }
  for(const z of [-15,11])b.box(slate,-20,22.65,z,81,.48,.66);
  for(let j=0;j<11;j++){
    const x=-58+7.6*j;
    b.box(iron,x,17.6,24,.29,2.6,.31);
    b.box(ivory,x,18.97,24,.53,.2,.54);
  }
}
export function cliffHouse(b:Build){
  castle(b);bathHall(b);
  b.box(wood,-33,3.01,27,54,1.78,6,true);
  for(let j=0;j<19;j++){
    const x=-59.8+j*2.97;
    b.part('stem',iron,x,4.52,29.84,.068,1.24,.068);
    if(j%3===0)lamp(b,x,3.9,29.58);
  }
  for(const h of [4.25,4.68,5.13])b.box(ivory,-33,h,29.84,54,.074,.074);
  b.hit(-33,4.42,29.84,54,1.12,.17);
  for(const x of [-53,-39,-25,-11,9,16])for(const z of [22.87,-26.81])b.hit(x,4.47,z,2.61,1.14,.73);
  for(const x of [-54,-36,-17,14])b.hit(x,4.67,20.84,1.74,1.54,.16);
  for(const x of [-50,-42,-34,-26,-18,-10,-6,6,12])b.hit(x,4.41,22.09,1.21,1.02,1.21);
  for(const x of [46,56,68,78])for(const z of [2.38,-10.8])b.hit(x,10.92,z,1.22,1.04,1.22);
  for(const s of [-1,1])b.hit(31.38,3.2,45.1+2.76*s,50.2,1.24,.18);
  b.hit(-9.5,4.41,27.15,2.42,1.02,1.86);
  for(let j=0;j<12;j++){
    const x=-58+j*4.2;
    b.box(slate,x,3.13,30.21,.35,2.02,.52);
    b.hit(-57.5+4*j,4.41,27.15,2.42,1.02,1.86);
    b.box(ivory,x,14.12,24.2,3.55,.15,.55);
  }
}
