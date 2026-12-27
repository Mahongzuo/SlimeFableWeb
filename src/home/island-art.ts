import * as T from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const {sin,cos,PI}=Math;
const tau=PI*2;
type XYZ=[number,number,number];

// A single indexed, shaded surface per instance type. Colour is multiplied by
// seasonal/rarity tints in the existing batches, including scorched crops.
export class Palette {
  private p:number[]=[];
  private rgb:number[]=[];
  private faces:number[]=[];
  private color=new T.Color();
  point(x:number,y:number,z:number,tint:number,light=1){
    this.p.push(x,y,z);
    this.color.setHex(tint).multiplyScalar(light);
    this.rgb.push(this.color.r,this.color.g,this.color.b);
    return this.p.length/3-1;
  }
  quad(a:number,b:number,c:number,d:number){this.faces.push(a,b,c,a,c,d);}
  add(geo:T.BufferGeometry,tint=0xffffff){
    const offset=this.p.length/3,p=geo.attributes.position,c=geo.attributes.color;
    for(let i=0;i<p.count;i++){
      this.point(p.getX(i),p.getY(i),p.getZ(i),tint);
      if(c){
        const j=this.rgb.length-3;
        this.rgb[j]*=c.getX(i);this.rgb[j+1]*=c.getY(i);this.rgb[j+2]*=c.getZ(i);
      }
    }
    for(let i=0;i<(geo.index?.count??p.count);i++)this.faces.push(offset+(geo.index?.getX(i)??i));
  }
  ball(color:number,x:number,y:number,z:number,w:number,h=w,d=w,tilt=0,n=10){
    this.add(new T.SphereGeometry(1,n,Math.max(3,n/2|0)).scale(w,h,d).rotateZ(tilt).translate(x,y,z),color);
  }
  profile(color:number,x:number,z:number,points:number[][],n=24){
    this.add(turned(points,n).translate(x,0,z),color);
  }
  rod(color:number,start:XYZ,end:XYZ,r:number,tip=r,n=10){
    const a=new T.Vector3(...start),b=new T.Vector3(...end),axis=b.clone().sub(a);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize());
    a.lerp(b,.5);
    this.add(new T.CylinderGeometry(tip,r,axis.length(),n).applyQuaternion(q).translate(a.x,a.y,a.z),color);
  }
  // Folded blades taper into a ridge. The paler midrib is part of the surface.
  leaf(base:XYZ,angle:number,reach:number,rise:number,width:number,bow:number,tint=0xffffff,petal=false,compact=false){
    const [x,y,z]=base,s=sin(angle),c=cos(angle);
    // Dense shrubs use three columns instead of five, preserving the folded silhouette.
    const rows=compact?3:5,half=compact?1:2,stride=half*2+1;
    for(let row=0;row<=rows;row++){
      const u=row/rows,arc=sin(u*PI),w=width*(.045+.955*arc**(petal?.51:.87))*(.66+.58*u);
      for(let k=-half;k<=half;k++){
        const f=k/half,r=reach*u+.15*w*(1-f*f),cross=w*f;
        const lift=rise*u+arc*bow+width*arc*(f*f*.27+(k===0?.13:0))+.07*cross;
        const id=this.point(x+c*r-s*cross,y+lift,z+s*r+c*cross,tint,
          (.39+.62*u)*(k===0?1.36:1)*(petal?1.24:1));
        if(row&&k>-half)this.quad(id-stride-1,id-stride,id,id-1);
      }
    }
  }
  geometry(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    // Give the home watercolour normal map usable coordinates on vertical and horizontal surfaces.
    const uv:number[]=[];
    for(let i=0;i<this.p.length;i+=3)uv.push(this.p[i]+.31*this.p[i+2],this.p[i+2]+this.p[i+1]);
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(this.faces);geo.computeVertexNormals();
    return geo;
  }
}

export function turned(points:number[][],n=24){
  return new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),n);
}

// Weld the UV seam before displacing. Triplanar stone materials sample world
// position. A narrow mineral vein and a shaded foot also read on plain toon.
export function riverStone(detail=2,moss=false){
  const seed=new T.IcosahedronGeometry(1,detail);
  seed.deleteAttribute('normal');seed.deleteAttribute('uv');
  const g=mergeVertices(seed),p=g.attributes.position,colors:number[]=[],uv:number[]=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const ledge=y+.12*x-.16*z+.04*sin(7*x+3*z);
    const r=.97+.062*cos(6*z+3*x)*sin(4*y+2*x)+.04*sin(7*x+5*z)-.024*cos(16*ledge);
    const h=(y-.13*y*y*y)*r;
    p.setXYZ(i,r*x+.09*y,h,z*r);
    const l=.74+.22*y+.18*Math.exp(-((ledge-.19)**2)*105)+.05*cos(17*ledge);
    const cover=moss?Math.min(1,Math.max(0,(ledge+.13*sin(7*z+4*x)-.37)*4)):0;
    colors.push(l*(1.03-.61*cover),l*(1-.22*cover),l*(.96+.05*y-.68*cover));uv.push(x,z);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();return g;
}

export function shrub(){
  const b=new Palette();
  for(let j=0;j<7;j++){
    const a=2.4*j,r=j===0?0:.54,h=j===0?.52:.18+.13*sin(j*4);
    const base:XYZ=[r*cos(a),h,r*sin(a)];
    // Overlapping sprays fill out the base. No exposed ellipsoid underneath.
    b.rod(0x57412a,[0,-.66,0],base,.034,.018,5);
    for(let k=0;k<6;k++){
      const turn=a+k*1.047+.46;
      b.leaf([base[0],h-.27,base[2]],turn,.346,-.36+.08*sin(k),.18,.097,0x255538,false,true);
    }
    for(let k=0;k<5;k++){
      const turn=a+k*1.257;
      b.leaf([base[0],h-.164,base[2]],turn,.458,-.145+.08*cos(k),.206,.114,k%2?0x41763e:0x235c3b,false,true);
    }
    for(let k=0;k<6;k++)b.leaf(base,a+k*2.4,.32+.12*sin(k+1),.106+.19*cos(k),.142,.154,
      [0x749a41,0x468357,0x98b846,0x537a39][(k+j)%4],false,true);
  }
  return b.geometry();
}

export function reeds(){
  const b=new Palette();
  b.rod(0x9ea64a,[0,-.04,0],[0,1.135,0],.023,.009);
  for(let i=0;i<6;i++)b.leaf([0,.016*i,0],2.4*i,.18+.087*cos(i),.36+.083*i,.032,.16,
    [0x628333,0x86a74d,0x477a47][i%3]);
  return b.geometry();
}

export function daisy(petals=10,center=0xffb621){
  const b=new Palette();
  for(let i=0;i<petals;i++)b.leaf([0,0,0],i*tau/petals,.166+.009*sin(4*i),.046+.026*cos(i*5),.054,-.032,0xffffff,true);
  b.ball(center,0,.018,0,.059,.04,.059,0,14);
  for(let i=0;i<10;i++)b.ball(0xffde6e,.044*cos(i*tau/10),.046,.044*sin(i*tau/10),.011,.014,.011,0,6);
  return b.geometry();
}

export function cropBody(type:string){
  const b=new Palette(),tall=type==='tall',flower=type==='flower',bush=type==='bush',weed=type==='weed';
  if(type==='stipe'){
    b.profile(0xffefca,0,0,[[0,-.02],[.084,0],[.08,.087],[.048,.2],[0,.21]],16);
    b.profile(0xffffff,0,0,[[.057,.127],[.084,.121],[.053,.164]],16);
    for(let k=0;k<4;k++)b.leaf([0,0,0],k*2.4,.141,.042,.044,.022,0x73934c);
    return b.geometry();
  }
  if(tall||flower||bush)b.rod(0xd0cdac,[0,-.014,0],[0,tall?.736:flower?.508:.49,0],.023,.012,8);
  const count=weed?6:bush?14:flower?5:8;
  for(let i=0;i<count;i++){
    const f=i/count,a=2.4*i;
    if(tall||flower||bush){
      b.leaf([0,.054+f*(tall?.59:.41),0],a,(.25-.086*f)*(flower?.72:1),
        tall?.08+.18*f:.048+.06*sin(i),tall?.038:.077,tall?.087:.055);
    }else if(type==='leafy'){
      b.leaf([0,.016+.018*f,0],a,.27-.1*f,.112+.156*f,.149,-.018);
    }else if(type==='vine'){
      b.leaf([0,.023,0],a+.88,.26+.055*sin(i),.079+.045*sin(4*i),.116,.064);
    }else b.leaf([0,weed?0:.065,0],a,.213-.157*f,.11+.24*f,weed?.024:.059,.074);
  }
  return b.geometry();
}

export function cropFruit(style:string,id=''){
  const b=new Palette();
  if(id==='sunflower')return daisy(15,0x71320d).rotateX(1.16).translate(0,.73,.018);
  if(id==='mushroom'){
    b.profile(0xffffff,0,0,[[0,.193],[.117,.184],[.17,.178],[.18,.2],[.151,.266],[.093,.31],[0,.321]],26);
    for(let i=0;i<12;i++){
      const a=i*2.4,r=.041+.009*i,h=r<.093?.321-r*.118:.31-(r-.093)*.76;
      b.ball(0xffce9f,r*cos(a),h,r*sin(a),.016,.008,.014,0,7);
    }
    return b.geometry();
  }
  if(id==='lavender'||id==='wisteria'){
    for(let i=0;i<18;i++){
      const a=i*2.4,r=.058-i*.002;
      b.ball(0xffffff,r*cos(a),.425+.015*i,r*sin(a),r*.78,r,r*.81,.4,8);
    }
  }else if(id==='rose'||id==='lotus'||id==='nightbloom'){
    for(let i=0;i<16;i++){
      const f=i/16;
      b.leaf([0,.479+.047*f,0],i*2.4,.193-.14*f,.086+.072*f,.098-.04*f,-.042,0xffffff,true);
    }
    b.ball(0xffaa28,0,.588,0,.052);
  }else if(style==='flower')return daisy(11).translate(0,.502,0);
  if(style==='flower')return b.geometry();
  if(style==='leafy'){
    for(let i=0;i<7;i++)b.leaf([0,.083,0],i*2.4,.137-.015*i,.206+.03*cos(i),.091,.046);
  }else if(style==='tall'){
    if(id==='ginkgo'){
      for(let k=0;k<11;k++)b.leaf([0,.6+k*.021,0],k*2.4,.218,.113,.101,.046,0xffffff,true);
      return b.geometry();
    }
    for(let i=0;i<10;i++){
      const a=i*2.4,h=.655+.022*i;
      b.add(new T.SphereGeometry(1,7,5).scale(.025,.051,.024).rotateZ(-.53).translate(.028,h,0).rotateY(a));
      b.rod(0xfff6bd,[.04*cos(a),h,-.04*sin(a)],[.099*cos(a),h+.105,-.099*sin(a)],.004,.001,4);
    }
  }else if(style==='vine'){
    if(id==='strawberry'||id==='cucumber'){
      for(let i=0;i<3;i++){
        const a=i*2.12;
        const x=.19*cos(a),z=.19*sin(a);
        b.ball(0xffffff,x,.121,z,.067,.076,id==='cucumber'?.17:.066,.41,12);
        if(id==='strawberry')for(let k=0;k<8;k++){
          b.ball(0xffcc74,x+.064*sin(2.4*k),.113+.023*cos(k),z+.064*cos(k*2.4),.005,.008,.005,0,5);
        }
      }
    }else{
      const g=new T.SphereGeometry(1,32,12),p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const y=p.getY(i),r=.19*(1+.072*cos(8*Math.atan2(p.getX(i),p.getZ(i))));
        p.setXYZ(i,p.getX(i)*r,.145*(y-.17*y**7),p.getZ(i)*r);
      }
      b.add(g.translate(.089,.157,.068));
      b.rod(0x786945,[.089,.252,.068],[.071,.336,.083],.035,.023,9);
    }
  }else if(style==='bush'){
    for(let j=0;j<4;j++){
      const a=2.4*j,x=.146*cos(a),z=.146*sin(a),h=.171+j*.074;
      if(id==='grape'||id==='blueberry'||id==='coffee'){
        for(let k=0;k<5;k++)b.ball(0xffffff,x+.038*cos(k*2.4),h+.023*k,z+.038*sin(k*2.4),.037,.042,.037,0,8);
      }else b.ball(0xffffff,x,h,z,id==='chili'?.033:.074,id==='eggplant'||id==='chili'?.117:.067,id==='chili'?.035:.074,.4*sin(a),12);
    }
  }else b.profile(0xffffff,0,0,[[0,-.03],[.066,.006],[.129,.075],[.123,.13],[.074,.161],[0,.178]],16);
  return b.geometry();
}
