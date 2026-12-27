import {onLocale,tx} from '../i18n/locale';
import {paintWaymark,signPalette,type DistrictInk} from './sign-paint';

export function waymarkTexture(T:any, title:string, sub:string, key:DistrictInk, short=false, reverse=false){
  const c=document.createElement('canvas');
  c.width=short?768:1024;c.height=short?192:512;
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
  const brush=c.getContext('2d')!;
  const update=()=>{
    const arrow=title.includes('→');
    const label=tx(title.replace('→','').trim());
    paintWaymark(brush,arrow?(reverse?'← '+label:label+' →'):label,sub?tx(sub):'',key,title.charCodeAt(0));
    t.needsUpdate=true;
  };
  update();
  const unbind=onLocale(update);
  t.addEventListener('dispose',()=>{unbind();});
  return t;
}

/** Keep painted highlights and timber shading in a single indexed draw per assembly.
 * Uses the scene's own THREE instance, including for the atlas renderer. */
function joinery(T:any){
  const pos:number[]=[],norm:number[]=[],colour:number[]=[],indices:number[]=[];
  const tint=new T.Color();
  const add=(g:any,color:number,x:number,y:number,z:number,ang=0,slope=0)=>{
    const base=pos.length/3;
    if(ang)g.rotateZ(ang);
    if(slope)g.rotateX(slope);
    g.translate(x,y,z);
    const p=g.attributes.position,n=g.attributes.normal;
    tint.setHex(color);
    for(let i=0;i<p.count;i++){
      pos.push(p.getX(i),p.getY(i),p.getZ(i));
      norm.push(n.getX(i),n.getY(i),n.getZ(i));
      colour.push(tint.r,tint.g,tint.b);
    }
    if(g.index)for(const k of g.index.array)indices.push(base+k);
    else for(let i=0;i<p.count;i++)indices.push(base+i);
    g.dispose();
  };
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,tilt=0,slope=0)=>
    add(new T.BoxGeometry(w,h,d),color,x,y,z,tilt,slope);
  const peg=(x:number,y:number,z:number,r:number,h:number,top:number,color:number,sides=10)=>
    add(new T.CylinderGeometry(top,r,h,sides,1,true),color,x,y,z);
  const gem=(x:number,y:number,z:number,r:number,color:number,stretch=1)=>
    add(new T.SphereGeometry(r,12,8).scale(1,stretch,1),color,x,y,z);
  function build(){
    const geo=new T.BufferGeometry();
    for(const [name,a] of [['position',pos],['normal',norm],['color',colour]] as const)
      geo.setAttribute(name,new T.Float32BufferAttribute(a,3));
    geo.setIndex(indices);
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.7}));
    m.castShadow=m.receiveShadow=true;
    return m;
  }
  return {box,peg,gem,build};
}

const oak=0x8b4b2e, dark=0x4d3026,brass=0xeda94a,light=0xffdc88;

/** One continuous turned profile, including the buried stone foot and the collar. */
export function waymarkLeg(T:any,height:number,r:number,key:DistrictInk){
  const {peg,build}=joinery(T), [, , , ,paint]=signPalette(key);
  const bottom=-height/2;
  const profile:[number,number,number][]=[
    [0,1.48,0],[.21,1.48,0x73675b],[.244,1.29,0xbaa68c],[.28,1.29,0x928378],
    [.292,1.04,0xd1bca0],[.318,1.04,dark],[.333,1.10,brass],[.386,1.10,paint],
    [.4,1,brass],[.76,.86,oak],[.78,1.01,dark],[.794,1.01,brass],
    [.88,1.01,paint],[.9,1.1,light],[.927,1.1,dark],[.956,.85,oak],[1,.85,dark],
  ];
  for(let i=1;i<profile.length;i++){
    const [a,ra]=profile[i-1],[b,rb,color]=profile[i];
    peg(0,bottom+height*(a+b)*.5,0,ra*r,(b-a)*height,rb*r,color,12);
  }
  return build();
}

/** A double-pitched roof with kicked eaves. The two printed faces remain clear. */
export function waymarkFrame(T:any,width:number,height:number,depth:number,key:DistrictInk,style:'road'|'habitat'|'city'|'hanging'='road'){
  const [, , , ,paint,edge]=signPalette(key);
  const {box,peg,gem,build}=joinery(T);
  const y=height/2,w=width/2,d=depth/2;
  const k=style==='city'?1.32:style==='habitat'?.68:1;
  const cap=style!=='hanging';
  const roofHalf=w+(style==='city'?.04:.115)*k;
  const frame=d+.017*k;
  for(const side of [-1,1]){
    box(side*(w+.024*k),0,0,.048*k,height,frame*2,dark);
    for(const end of [-1,1]){
      box(side*(w+.050*k),end*y*.77,0,.018*k,.085*k,frame*2+.01,brass);
      box(side*(w+.024*k),end*y*.77,0,.052*k,.052*k,frame*2+.016,paint);
    }
  }
  if(style!=='city'){
    box(0,-y-.024*k,0,width+.146*k,.048*k,depth+.025*k,dark);
    box(0,-y-.053*k,0,width+.072*k,.01*k,depth+.008*k,brass);
  }
  box(0,y+.025*k,0,width+.133*k,.05*k,depth+.031*k,oak);
  if(cap){
    box(0,y+.081*k,0,width+.08*k,.062*k,depth+.024*k,dark);
    box(0,y+.125*k,0,width-.06*k,.05*k,depth*.67,oak);
    const up=(x:number)=>k*.078*Math.pow(Math.abs(x/roofHalf),4);
    const eave=y+.069*k;
    const pitch=.42;
    const reach=frame+.084*k;
    const segments=style==='city'?21:13;
    // Each eave course follows a curved beam. Leave real shadow gaps between adjacent tiles.
    const step=roofHalf*2/segments;
    for(let i=0;i<segments;i++){
      const x=-roofHalf+(i+.5)*step;
      const dy=up(x);
      const tilt=Math.atan2(up(x+step*.5)-up(x-step*.5),step);
      const width=(step-.002*k)/Math.cos(tilt);
      for(const dir of [-1,1]){
        const z=dir*reach*.55;
        const rise=reach*.45*Math.tan(pitch);
        box(x,eave+dy+rise,z,width,.052*k,reach*.90/Math.cos(pitch),
          i%4===2?edge:paint,tilt,dir*pitch);
        box(x,eave+dy+.007*k,dir*(reach+.006*k),width,.026*k,.018*k,edge,tilt);
        box(x,eave+dy-.016*k,dir*(reach-.023*k),width,.018*k,.039*k,brass,tilt);
      }
    }
    const crest=eave+reach*Math.tan(pitch);
    box(0,crest,0,roofHalf*2,.066*k,.104*k,paint);
    box(0,crest+.041*k,0,roofHalf*2-.065*k,.016*k,.065*k,brass);
    for(const side of [-1,1]){
      box(side*(roofHalf-.063*k),crest+.061*k,0,.207*k,.060*k,.125*k,paint,side*.43);
      gem(side*(roofHalf+.022*k),crest+.105*k,0,.039*k,brass);
    }
    // Gilt mount and a translucent-looking droplet in the silhouette of the ridge.
    peg(0,crest+.078*k,0,.098*k,.058*k,.074*k,brass);
    gem(0,crest+.136*k,0,.072*k,0x69d4bd,1.06);
    peg(0,crest+.217*k,0,.049*k,.070*k,.002*k,0x69d4bd);
    for(const side of [-1,1])gem(-.022*k,crest+.166*k,side*.062*k,.011*k,0xfff7cb);
  }
  if(style==='road'){
    for(const side of [-1,1]){
      box(side*.486,-y-.159,0,.337,.058,.085,oak,side*-.76);
      // Two small hanging knots, well outside the printed field.
      for(const [start,end,ra,rb,color] of [[.058,.127,.009,.009,brass],[.127,.18,.021,.024,0xd84a34],
        [.18,.194,.024,.024,light],[.194,.288,.016,.035,0xb93b2d]]){
        peg(side*.774,-y-(start+end)*.5,0,rb,end-start,ra,color);
      }
      gem(side*.774,-y-.112,0,.021,brass);
    }
  }
  const m=build();m.name='waymark-frame-fx';m.userData.skipHeightBake=true;
  return m;
}
