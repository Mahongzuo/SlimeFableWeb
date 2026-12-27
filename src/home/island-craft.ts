import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {Palette,turned} from './island-art';

const {sin,cos,PI}=Math;
const bronze=0x894622,gold=0xea9c37,jade=0x237972,blue=0x294957,oak=0x623627,stone=0x737872;

class Craft extends Palette {
  block(tint:number,x:number,y:number,z:number,w:number,h:number,d:number,r=.024,angle=0){
    this.add(new RoundedBoxGeometry(w,h,d,1,r).rotateZ(angle).translate(x,y,z),tint);
  }
  ring(tint:number,x:number,y:number,z:number,r:number,width:number,flat=false,n=32){
    this.add(new T.TorusGeometry(r,width,7,n).rotateX(flat?PI/2:0).translate(x,y,z),tint);
  }
  mesh(name:string){
    const m=new T.Mesh(this.geometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.65,side:T.DoubleSide}));
    m.name=name;m.castShadow=m.receiveShadow=true;
    return m;
  }
}

// Brass clockwork around an amber drop. Trim and enamel share one draw.
export function timeJewel(){
  const g=new Craft();
  g.profile(0xffaa18,0,0,[[0,-.155],[.06,-.097],[.091,-.038],[.097,.012],[.076,.065],[.028,.134],[0,.168]],20);
  for(const sign of [-1,1]){
    g.ring(bronze,0,0,sign*.023,.194,.013);
    g.ring(0xffc753,0,0,sign*.034,.19,.007);
    for(let k=0;k<12;k++){
      const a=k*PI/6;
      g.add(new T.SphereGeometry(1,7,5).scale(.009,k%3?.014:.027,.009).translate(0,.178,sign*.022).rotateZ(a),k%3?gold:0xfff1a2);
    }
  }
  for(let k=0;k<4;k++){
    g.add(new T.SphereGeometry(1,10,6).scale(.026,.047,.026).translate(0,.21,0).rotateZ(k*PI/2),0xe08916);
    g.add(new T.SphereGeometry(.014,9,6).translate(0,.209,.021).rotateZ(k*PI/2),0xffef89);
  }
  g.add(new T.TorusGeometry(.161,.006,6,40).rotateY(.92).rotateX(.36),0xffd962);
  g.ball(0xfff8b9,-.042,.038,.069,.012,.019,.01,-.4);
  return g.geometry();
}

export function strawKeeper(coat=jade){
  const g=new Craft();
  g.profile(oak,0,0,[[0,-.1],[.099,-.1],[.075,1.93],[0,1.93]]);
  g.rod(oak,[-.81,1.5,0],[.81,1.5,0],.045);
  g.add(turned([[0,.884],[.365,.884],[.36,.96],[.263,1.18],[.314,1.54],[.234,1.65],[0,1.665]])
    .scale(1,.99,.73),coat);
  for(let i=0;i<20;i++){
    const a=i*2.4;
    g.rod(i%2?0xb9782d:0xdeaf4b,[.238*sin(a),1.05,.167*cos(a)],[.36*sin(a),.74+.085*cos(i*5),.25*cos(a)],.029,.012,6);
  }
  for(const s of [-1,1]){
    g.rod(coat,[.155*s,1.51,0],[.664*s,1.46,0],.14,.106,16);
    g.rod(0xf1bd61,[.57*s,1.47,0],[.626*s,1.465,0],.117,.114,16);
    for(let j=0;j<8;j++)g.rod(j%2?0xb67324:0xe1ae48,[.61*s,1.46,0],[s*(.84+.052*cos(3*j)),1.45+.12*sin(j*2.4),.101*cos(j*2.4)],.024,.012,6);
  }
  g.ball(0xdda554,0,1.87,0,.278,.272,.258,0,24);
  g.profile(0xbd7725,0,0,[[0,2.012],[.446,1.998],[.466,2.025],[.282,2.097],[.229,2.247],[.161,2.28],[0,2.296]],36);
  for(let i=0;i<4;i++)g.ring(i%2?0xa5561c:0xe5a343,0,2.038+i*.016,0,.427-i*.041,.012,true);
  g.profile(0xa43821,0,0,[[.28,2.09],[.294,2.102],[.274,2.162],[.255,2.16]]);
  g.ball(0xfad35a,-.241,2.115,.177,.059);
  for(const side of [-1,1]){
    for(const x of [-.103,.103]){
      g.ball(0x311e21,x,1.884,.237*side,.03,.042,.019);
      g.ball(0xffe6b7,x+.008,1.902,.253*side,.009);
      g.ball(0xc75232,x*1.44,1.817,.21*side,.044,.023,.013);
    }
    for(let i=-2;i<=2;i++)g.ball(oak,i*.023,1.78+i*i*.006,side*.242,.013,.008,.009);
    g.block(0xb52f1c,.127,1.51,.2*side,.126,.322,.046,.02,.46);
  }
  g.ring(0xc53d25,0,1.656,0,.224,.066,true);
  g.ring(0xe76636,0,1.606,0,.229,.044,true);
  return g.geometry();
}

function rotor(){
  const g=new Craft();
  for(let k=0;k<6;k++){
    const a=k*PI/3;
    for(let j=0;j<=8;j++){
      const f=j/8,r=.043+.319*f,w=.017+.069*sin(PI*f)**.54,angle=a+.77*f;
      for(let i=-1;i<=1;i++){
        const id=g.point(r*sin(angle)+i*w*cos(angle),r*cos(angle)-i*w*sin(angle),.036*i*f+.037*sin(PI*f),
          i===0?0xffc160:k%2?0xc9641f:jade,.56+.49*f);
        if(j&&i>-1)g.quad(id-4,id-3,id,id-1);
      }
    }
  }
  g.ring(bronze,0,0,-.024,.247,.014);
  g.ball(bronze,0,0,0,.084,.084,.064);
  g.ball(0xffd260,0,0,.054,.05);
  return g.mesh('copper-rotor-fx');
}

export function windTotem(group:T.Group,keeper:boolean){
  const wheels:T.Mesh[]=[];
  const g=new Craft();
  if(keeper){
    g.add(strawKeeper());
    g.rod(oak,[.777,1.48,0],[.82,1.935,0],.021);
    g.ring(gold,.78,1.35,0,.082,.012);
    g.profile(0xeda740,.78,0,[[0,1.085],[.108,1.085],[.076,1.13],[.056,1.232],[0,1.263]],16);
    g.ball(bronze,.78,1.073,0,.032);
  }else{
    g.profile(oak,0,0,[[0,-.095],[.158,-.095],[.098,.51],[.077,2.33],[0,2.33]]);
    g.profile(blue,0,0,[[.127,.01],[.31,.01],[.31,.114],[.22,.18],[.18,.36],[.13,.399]]);
    for(const side of [-1,1])g.rod(jade,[0,1.49,0],[.78*side,1.888,0],.058,.043);
    for(const y of [.149,.392,1.44,1.54,2.11])g.ring(gold,0,y,0,y<.2?.25:y<.4?.15:.09,.023,true);
  }
  for(const x of keeper?[.82]:[-.78,0,.78]){
    const wheel=rotor(),y=keeper?1.935:x?1.888:2.327;
    g.rod(bronze,[x,y,-.08],[x,y,.176],.048);
    g.ball(gold,x,y,-.091,.057);
    wheel.position.set(x,y,.17);
    if(keeper)wheel.scale.setScalar(.77);
    group.add(wheel);wheels.push(wheel);
  }
  group.add(g.mesh('wind-totem'));
  let last=0;
  return (t:number,stage:number)=>{
    const dt=Math.min(.08,Math.max(0,t-last));last=t;
    wheels.forEach((wheel,i)=>{
      const active=i<stage;
      wheel.rotation.z+=dt*(active?5.6:.28+.16*sin(t+i));
      const mat=wheel.material as T.MeshStandardMaterial;
      mat.emissive.setHex(active?0x743706:0);
    });
  };
}

export function tideLamps(group:T.Group){
  const g=new Craft(),glass=new T.MeshStandardMaterial({color:0xffe5aa,roughness:.22});
  const lens=turned([[0,1.21],[.141,1.23],[.193,1.325],[.197,1.615],[.146,1.711],[0,1.73]],28);
  for(const x of [-1.06,1.06]){
    g.profile(stone,x,0,[[0,-.14],[.359,-.14],[.351,.107],[.307,.168],[.255,.191],[.21,.308],[.166,.334],[.129,1.032],[.268,1.156],[0,1.156]]);
    g.profile(blue,x,0,[[0,1.12],[.238,1.12],[.281,1.177],[.263,1.235],[0,1.235]]);
    g.profile(jade,x,0,[[0,1.694],[.326,1.694],[.374,1.742],[.261,1.758],[.128,1.849],[.055,1.969],[0,1.969]],8);
    for(let j=0;j<8;j++){
      const a=j*PI/4,dx=cos(a),dz=sin(a);
      g.rod(bronze,[x+.202*dx,1.21,.202*dz],[x+.202*dx,1.726,.202*dz],.017);
      g.rod(gold,[x+.355*dx,1.736,.355*dz],[x+.104*dx,1.866,.104*dz],.013);
    }
    for(const [y,r] of [[.231,.242],[.354,.17],[1.044,.156],[1.203,.27],[1.46,.2],[1.688,.233]])
      g.ring(gold,x,y,0,r,.016,true);
    g.ball(gold,x,1.984,0,.069,.107,.069);
    const m=new T.Mesh(lens,glass);m.name='tide-lens';m.position.x=x;group.add(m);
  }
  const towers=g.mesh('tide-beacons');
  towers.position.z=-.254;group.add(towers);
  for(const c of group.children)if(c.name==='tide-lens')c.position.z=towers.position.z;
  return (_t:number,stage:number)=>glass.emissive.setHex(stage>1?0xffb241:stage?0x21aacc:0x592800);
}

export function vaultArch(){
  const g=new Craft();
  for(const sign of [-1,1]){
    const x=sign*.956;
    g.block(stone,x,.238,0,.46,.74,1.199,.045);
    g.block(blue,x,.083,0,.474,.16,1.272);
    g.block(jade,x,.558,0,.468,.085,1.263);
    for(const z of [-.605,.605]){
      g.ring(gold,x,.337,z,.116,.017);
      g.block(blue,x,.337,z,.132,.132,.051,.014,PI/4);
    }
  }
  g.block(blue,0,.754,0,2.396,.308,1.243,.041);
  g.block(stone,0,.925,0,2.407,.11,1.286,.042);
  for(const s of [-1,1]){
    for(let i=-8;i<=8;i++){
      const f=i/8;
      g.block(i%2?0x48857c:0x70a296,1.078*f,.777-.091*f*f,s*.631,.119,.126,.058,.017,-.17*f);
    }
    g.block(bronze,0,.771,.666*s,.221,.225,.052,.02,PI/4);
    g.ring(gold,0,.771,.698*s,.093,.014);
  }
  return g.mesh('tide-vault');
}

export function spire(){
  const g=new Craft();
  g.profile(0x7f8781,0,0,[[0,-.24],[1.448,-.24],[1.448,.16],[1.364,.235],[1.332,.358],[1.273,.465],
    [1.178,.571],[1.072,2.613],[1.146,2.799],[1.25,2.954],[1.268,3.11],[0,3.11]],56);
  for(let i=0;i<16;i++){
    const a=i*PI/8;
    g.add(turned([[.054,.435],[.134,.556],[.098,2.574],[.141,2.76],[.112,2.849]],12)
      .rotateZ(.049).translate(1.19,0,0).rotateY(a),i%2?0x989689:0x64746e);
    g.add(new T.SphereGeometry(1,12,8).scale(.082,.295,.17).translate(1.117,2.62,0).rotateY(a),jade);
    g.add(new T.SphereGeometry(1,10,6).scale(.064,.143,.064).translate(1.276,2.977,0).rotateY(a),gold);
  }
  for(const [y,r] of [[.223,1.38],[.451,1.28],[2.833,1.19],[3.092,1.268],[3.291,1.296]])
    g.ring(gold,0,y,0,r,.038,true,56);
  g.profile(blue,0,0,[[0,3.064],[1.224,3.064],[1.326,3.226],[1.326,3.303],[0,3.303]],56);
  g.profile(0xb4ac8e,0,0,[[0,3.26],[1.285,3.26],[1.323,3.346],[1.323,3.405],[1.279,3.44],[0,3.44]],56);
  return g.mesh('spire-carvings');
}

export function marketCrate(seed:boolean,index:number){
  const g=new Craft();
  g.block(oak,0,.029,0,.536,.059,.51,.01);
  for(const sign of [-1,1]){
    for(let i=0;i<2;i++){
      g.block(i?0xb87637:0x9e512e,0,.074+.087*i,sign*.24,.537,.079,.031,.007);
      g.block(0xc58644,sign*.246,.074+.087*i,0,.031,.079,.443,.007);
    }
    for(const z of [-.204,.204])g.block(bronze,sign*.203,.122,z,.046,.182,.046,.006);
  }
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const x=(i-1)*.141,z=(j-1)*.14,h=.16+.014*cos(i*3+j);
    if(seed){
      g.ball(0xcc954d,x,h,z,.069,.127,.069,.12*cos(i));
      g.ring(oak,x,h+.108,z,.044,.009,true,12);
      g.ball(0xe8b76e,x,h+.131,z,.04,.025,.042);
    }else{
      g.ball([0xc43c20,0xf7a72b,0x77a334][index],x,h+.031,z,.074,.074,.071,.17*sin(j),12);
      g.rod(oak,[x,h+.084,z],[x+.009,h+.129,z],.007);
      g.leaf([x,h+.107,z],i*4+j,.064,.02,.026,.018,0x39753c);
    }
  }
  return g.geometry();
}

export function weathercock(){
  const g=new Craft();
  g.rod(bronze,[-.803,-.116,0],[.84,-.116,0],.032);
  g.ball(gold,0,-.132,0,.095);
  g.ball(0xd17c26,0,.047,0,.293,.198,.124,.28,18);
  g.ball(gold,.207,.216,0,.137,.211,.11,-.42,14);
  g.ball(gold,.296,.356,0,.126,.116,.111,0,16);
  g.rod(gold,[.74,-.116,0],[.942,-.116,0],.095,.006);
  g.rod(0xe47520,[.39,.34,0],[.531,.318,0],.052,.008);
  for(let i=-1;i<=1;i++)g.ball(0xb62c20,.273+i*.065,.472-.018*i*i,0,.044,.061,.032);
  for(let i=0;i<5;i++)g.ball(i%2?jade:blue,-.30-.039*i,.244-.044*i,0,.059,.238,.043,.45+i*.21);
  for(const s of [-1,1]){
    g.ball(oak,.327,.379,.104*s,.022);
    g.ball(0xb4441f,-.058,.062,.119*s,.18,.086,.035,-.24);
    for(let i=0;i<3;i++)g.ball(gold,-.132+.076*i,.07,.149*s,.014,.052,.014,.6);
    g.ball(jade,-.696,-.116+.057*s,0,.135,.045,.038,-s*.42);
  }
  return g.geometry();
}

export function lanternTrim(r=.19){
  const g=new Craft();
  for(let i=0;i<8;i++){
    const a=i*PI/4,x=cos(a)*r,z=sin(a)*r;
    g.rod(blue,[x,-.178,z],[x,.178,z],.012);
  }
  for(const side of [-1,1]){
    g.ring(bronze,0,.153*side,0,r,.018,true);
    g.ring(gold,0,.112*side,0,r,.009,true);
  }
  g.ring(bronze,0,0,0,r,.009,true);
  return g.mesh('lantern-filigree-fx');
}

export function stumpCrown(){
  const g=new Craft();
  g.profile(0xbb8345,0,0,[[0,.289],[.38,.289],[.377,.31],[.354,.317],[0,.317]],36);
  for(let i=0;i<5;i++)g.add(new T.TorusGeometry(.043+i*.061,.005,4,24).rotateX(PI/2)
    .scale(1,1,.93).translate(.037,.318,.009),i%2?0x85502b:0xd19755);
  for(let k=0;k<6;k++){
    const a=k*PI/3;
    g.rod(k%2?0x71422c:0x674731,[.675*cos(a),-.324,.675*sin(a)],[.412*cos(a),.134,.412*sin(a)],.142,.046);
  }
  return g.geometry();
}

// The two existing lodges use the same 0.36 roof pitch. Close the gables
// below the ridge and keep the front of the treehouse fully traversable.
export function lodgeTrim(tree:boolean){
  const g=new Craft(),w=tree?1.68:2.2,d=tree?1.08:1.805,peak=tree?3.55:3.65,base=tree?2.62:2.685;
  const roof=new T.Shape();
  roof.moveTo(-w,base-.051);roof.lineTo(w,base-.051);roof.lineTo(w,peak-.36*w);
  roof.lineTo(0,peak);roof.lineTo(-w,peak-.36*w);roof.closePath();
  g.add(new T.ExtrudeGeometry(roof,{depth:2*d-.056,bevelEnabled:false}).translate(0,0,-d+.028),0x975c35);
  for(const s of [-1,1]){
    g.block(oak,0,base,s*d,w*2+.17,.152,.19);
    g.block(0x58372b,0,base+.391,s*d,.117,.787,.115);
    for(const side of [-1,1]){
      g.block(oak,side*w,base*.5,s*d,.168,base,.167);
      g.block(bronze,side*w,.353,s*d,.207,.091,.207);
      g.block(oak,side*w*.5,peak-.182*w-.139,s*d,w*1.08,.103,.129,.019,-side*.346);
      g.rod(0x69402a,[side*w,base-.477,s*d],[side*(w-.52),base,s*d],.061);
    }
    g.ring(gold,0,base+.358,s*(d+.076),.162,.021);
    g.ball(jade,0,base+.358,s*(d+.07),.086,.126,.051);
    if(!tree){
      g.block(0x63584e,0,-.11,s*1.711,4.02,.77,.204);
      g.block(0x63584e,s*2.06,-.11,0,.259,.77,3.162);
      g.block(oak,0,.352,s*d,4.365,.123,.094);
      for(const dz of [-.75,.75]){
        g.block(blue,s*2.21,1.56,dz,.073,.864,.818);
        for(const i of [-1,0,1])g.block(0xefbd73,s*2.252,1.562,dz+.232*i,.036,.668,.191);
        for(const dh of [-.414,0,.414])g.block(oak,s*2.27,1.56+dh,dz,.122,.086,1.01);
      }
      g.block(oak,s*.593,1.187,-1.906,.126,1.98,.174);
      g.block(0xc08842,s*.235,1.103,-1.961,.403,1.702,.045);
      for(const y of [.47,1.695])g.block(oak,s*.225,y,-2.009,.46,.104,.063);
      g.ring(gold,s*.105,1.12,-2.013,.066,.016);
      const x=s*1.5;
      g.block(0xedaf5c,x,1.643,-1.95,.808,.774,.036);
      for(const dx of [-.48,.48])g.block(oak,x+dx,1.65,-1.951,.092,1.016,.146);
      for(const y of [1.178,2.109])g.block(oak,x,y,-1.963,1.142,.114,.216);
    }
  }
  if(!tree)g.block(oak,0,2.156,-1.925,1.515,.171,.257);
  const m=g.mesh('lodge-joinery-fx');m.userData.skipHeightBake=m.userData.walkThrough=true;
  return m;
}

// Four sloping faces, turned-up corners, exposed rafters and a ridge cap.
// Each strip has a single set of edges. No stacked roof planes.
export function pavilion(w:number,d:number,h:number,red=false){
  const g=new Craft();
  const tile=red?0x9d3e27:0x314955,light=red?0xc96539:0x4f6b70;
  const ridge=Math.max(.048,(w-d)*.5);
  function at(side:number,u:number,v:number):[number,number,number]{
    const across=w*.5*(1-v)+ridge*v,depth=d*.5*(1-v)+.042*v;
    const t=2*u-1,y=h*(.1+.9*v**1.6+.126*t**4*(1-v)**2);
    if(side%2)return [side===1?across:-across,y,(side===1?t:-t)*depth];
    return [(side===0?t:-t)*across,y,side===0?-depth:depth];
  }
  for(let side=0;side<4;side++){
    const n=Math.ceil((side%2?d:w)/.149);
    for(let j=0;j<=7;j++){
      for(let k=0;k<=2*n;k++){
        const [x,y,z]=at(side,k/(2*n),j/7);
        const id=g.point(x,y+(k%2?0:.023*(1-j/7)),z,k%2?tile:light,.74+.26*j/7);
        if(k&&j)g.quad(id-2*n-2,id-1,id,id-2*n-1);
      }
    }
    for(let k=0;k<n;k++){
      const a=at(side,k/n,0),b=at(side,(k+1)/n,0);
      g.rod(tile,a,b,.042,.042,8);
    }
    for(let j=0;j<7;j++)g.rod(light,at(side,0,j/7),at(side,0,(j+1)/7),.045,.045,8);
  }
  g.block(oak,0,.057*h,0,w*.96,.111*h,d*.96,.019);
  g.rod(light,[-ridge-.08,h,0],[ridge+.08,h,0],.082,.082,12);
  for(const x of [-ridge-.056,ridge+.056])g.ball(gold,x,h+.021,0,.045,.085,.045);
  return g.geometry();
}

export function facilityDetails(kind:string){
  const g=new Craft(),cream=0xf3cf87;
  if(kind==='fishpond'||kind==='hotspring'){
    const pond=kind==='fishpond',w=pond?3.6:3.4,h=pond?.46:.56,t=pond?.34:.38;
    for(const side of [-1,1]){
      for(let i=0;i<8;i++)g.block(i%2?0x97937c:0x77796b,(i-3.5)*w/8,h+.036,side*(1.5-t/2),w/8-.009,.091,t+.037);
      for(let i=0;i<6;i++)g.block(i%2?0x77796b:0x97937c,side*(w-t)/2,h+.036,(i-2.5)*(2.94-2*t)/6,t+.038,.091,(2.94-2*t)/6-.011);
    }
    for(let j=0;j<4;j++){
      const x=.77+.34*cos(j*2.4),z=-.61+.267*sin(j*2.4),y=pond?.405:.48;
      for(let k=0;k<6;k++)g.leaf([x,y,z],k*PI/3,.17,.008,.101,.014,0x339264);
      if(j%2)for(let k=0;k<9;k++)g.leaf([x,y+.018,z],2.4*k,.113-.006*k,.116,.047,-.032,0xf792ac,true);
    }
    if(pond){
      for(const h of [.61,.803])g.block(bronze,-1.3,h,1.15,.568,.052,.446);
      g.block(oak,-1.3,.876,1.15,.598,.074,.478);
      g.ring(gold,-1.3,.909,1.15,.075,.016);
    }
  }else if(kind==='beehive'){
    for(let i=0;i<3;i++)g.block(oak,0,.399+i*.161,.462,.267,.036,.033,.01);
    g.block(bronze,0,.372,.523,.517,.032,.145,.01);
    for(const s of [-1,1])g.block(bronze,s*.407,.603,.462,.064,.514,.047,.008);
  }else if(kind==='keg'){
    for(let i=0;i<16;i++){
      const a=i*PI/8;
      g.rod(oak,[.421*sin(a),.168,.421*cos(a)],[.46*sin(a),1.112,.46*cos(a)],.009);
    }
    g.rod(gold,[0,.586,.39],[0,.586,.572],.047);
    g.rod(bronze,[0,.596,.562],[0,.487,.562],.029);
    g.block(gold,0,.634,.548,.156,.041,.045);
  }else if(kind==='kiln'){
    for(let i=0;i<=10;i++){
      const a=i*PI/10;
      g.block(i%2?0x87412e:0xbd653e,-.18+.347*cos(a),.947+.347*sin(a),.776,.124,.097,.19,.014,a);
    }
    g.block(oak,-.18,.743,.846,.864,.105,.297);
    for(const x of [-.204,.204])g.block(bronze,x-.18,.857,.809,.115,.241,.141);
  }else if(kind==='loom'){
    for(let i=0;i<33;i++){
      const x=(i-16)*.036;
      g.rod([0xcf5944,cream,0xd9938b,0xe2a243][(i>>2)%4],[x,.782,.043],[x,1.551,-.305],.012,.012,5);
    }
    for(const y of [.768,1.12])g.rod(oak,[-.798,y,y<1?.459:-.113],[.798,y,y<1?.459:-.113],.047);
    for(const x of [-.725,.725])g.rod(bronze,[x,.148,.493],[x,1.438,-.35],.045);
  }else if(kind==='preserver'){
    for(const s of [-1,1])g.ring(bronze,.489*s,.832,0,.103,.027);
    for(const y of [.373,.877])g.ring(gold,0,y,0,y<.4?.495:.477,.015,true);
  }else if(kind==='glider-tower'){
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      for(let j=-5;j<5;j++){
        const sample=(k:number):[number,number,number]=>[1.023*sin(a)*cos(k*.259),2.72+1.023*sin(k*.259),1.023*cos(a)*cos(k*.259)];
        g.rod(cream,sample(j),sample(j+1),.023,.023,6);
      }
    }
    g.ring(bronze,0,1.731,0,.285,.051,true);
    for(let j=0;j<4;j++){
      const a=j*PI/2,x=.62*cos(a),z=.62*sin(a);
      g.rod(gold,[x,1.806,z],[x,1.953,z],.059,.066);
      g.rod(bronze,[x,.96,z],[.285*cos(a),1.731,.285*sin(a)],.014);
    }
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      g.rod(oak,[.63*cos(a),.357,.63*sin(a)],[.69*cos(a),1.01,.69*sin(a)],.026);
    }
    for(let i=0;i<5;i++)g.ring(i%2?0xbd7b32:bronze,0,.412+i*.121,0,.639+.012*i,.059,true);
  }else if(kind==='observatory'){
    for(const h of [.378,1.914,2.027])g.ring(gold,0,h,0,h<1?1.091:1.047,.033,true,48);
    for(let j=0;j<10;j++){
      const a=j*PI/5;
      for(const [z,w,h,color] of [[1.04,.392,.821,bronze],[1.077,.312,.728,blue],[1.104,.038,.726,gold]])
        g.add(new RoundedBoxGeometry(w,h,.057,2,.025).translate(0,1.21,z).rotateY(a),color);
    }
  }else if(kind==='coop'||kind==='barn'||kind==='museum'){
    const coop=kind==='coop',barn=kind==='barn';
    const x=coop?1.195:barn?1.87:.95,z=coop?.95:barn?1.32:.72;
    for(const side of [-1,1]){
      for(const front of [-1,1]){
        if(coop)g.block(oak,side*x,.82,z*front,.161,1.277,.16);
        g.block(bronze,side*x,coop?.286:.361,z*front,.255,.178,.253);
        g.block(0xce8b48,side*x,coop?1.316:barn?2.027:1.654,z*front,.286,.106,.295);
      }
      if(coop){
        g.block(blue,.731*side,.941,.987,.443,.464,.078);
        for(const dx of [-.195,0,.195])g.block(bronze,.731*side+dx,.941,1.037,.039,.489,.038);
        for(const yy of [.696,1.183])g.block(bronze,.731*side,yy,1.03,.528,.064,.088);
      }
      if(barn)for(const h of [.551,.872])g.block(oak,1.854*side,h,0,.126,.109,2.67);
    }
    if(coop)g.ring(gold,0,1.196,1.017,.104,.019);
  }else if(kind==='waystone'){
    for(const side of [-1,1]){
      const x=.383*side;
      g.rod(bronze,[x,1.381,0],[x,2.155,0],.012);
      g.profile(jade,x,0,[[0,1.626],[.136,1.626],[.086,1.792],[0,1.837]]);
      g.ring(gold,x,1.642,0,.131,.014,true);
      g.block(0xe59038,x,1.394,0,.107,.302,.027);
    }
    for(const y of [.34,2.037])g.ring(gold,0,y,0,y<1?.185:.151,.029,true);
  }else return;
  return g.geometry();
}
