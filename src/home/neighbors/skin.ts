import * as T from 'three';
import type {Neighbor} from './roster';
export type V=[number,number,number];
const pi=Math.PI, {sin,cos}=Math;
const ink=0x322738, ivory=0xffedca, brass=0xe5a454, wood=0x9c5331, leather=0x663f36;
const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide});
const lacquer=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.1,side:T.DoubleSide});
const tmp=new T.Vector3(),c=new T.Color();
// All pieces enter a single indexed skin in bind space. Profile rows carry their own colour and depth.
export class Loom{
  xyz:number[]=[]; color:number[]=[]; indices:number[]=[]; joints:number[]=[]; weights:number[]=[];
  j=0;
  constructor(readonly fine=true){}
  point(x:number,y:number,z:number,tint:number,k=1){
    this.xyz.push(x,y,z); c.setHex(tint).multiplyScalar(k);this.color.push(c.r,c.g,c.b);
    this.joints.push(this.j,0,0,0);this.weights.push(1,0,0,0);
  }
  stitch(start:number,n:number){
    for(let a=0;a<n;a++){
      const u=start+a,v=start+(a+1)%n;
      this.indices.push(u,v,u+n,v,v+n,u+n);
    }
  }
  tube(x:number,z:number,rows:number[][],pleat=0,n=this.fine?20:9){
    let prev=-1;
    for(const [y,w,d,tint,shift=0] of rows){
      const base=this.xyz.length/3;
      for(let i=0;i<n;i++){
        const a=i*2*pi/n,f=1+pleat*cos(a*10);
        this.point(x+sin(a)*w*f,y,z+cos(a)*d*f+shift,tint,1+pleat*2*cos(a*10));
      }
      if(prev>=0)this.stitch(prev,n);prev=base;
    }
  }
  ball(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,roll=0,n=this.fine?12:6,pitch=0){
    if(!this.fine)n=Math.min(n,5);
    const m=Math.ceil(n*(this.fine?.64:.45));
    for(let k=0;k<=m;k++){
      const lat=(k/m-.5)*pi,base=this.xyz.length/3;
      for(let i=0;i<n;i++){
        const a=i*2*pi/n;
        tmp.set(w*cos(lat)*sin(a),h*sin(lat),d*cos(lat)*cos(a));
        const yy=tmp.y*cos(pitch)-tmp.z*sin(pitch);
        this.point(x+tmp.x*cos(roll)-yy*sin(roll),y+yy*cos(roll)+tmp.x*sin(roll),z+tmp.z*cos(pitch)+tmp.y*sin(pitch),tint,.93+.07*sin(lat));
      }
      if(k)this.stitch(base-n,n);
    }
  }
  thread(points:V[],radius:number,tint:number,taper=0,n=this.fine?7:4){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const steps=points.length===2?1:(points.length-1)*(this.fine?3:1);
    const f=curve.computeFrenetFrames(steps,false);
    for(let k=0;k<=steps;k++){
      const p=curve.getPointAt(k/steps),r=radius*(1-taper*k/steps),base=this.xyz.length/3;
      for(let i=0;i<n;i++){
        const a=i*2*pi/n;
        tmp.copy(p).addScaledVector(f.normals[k],r*cos(a)).addScaledVector(f.binormals[k],r*sin(a));
        this.point(tmp.x,tmp.y,tmp.z,tint);
      }
      if(k)this.stitch(base-n,n);
    }
  }
  ring(x:number,y:number,z:number,r:number,t:number,tint:number,axis='y'){
    this.thread(Array.from({length:13},(_,i):V=>{
      const a=i*pi/6;return axis==='x'?[x,y+r*cos(a),z+r*sin(a)]:axis==='z'?[x+r*sin(a),y+r*cos(a),z]:[x+r*sin(a),y,z+r*cos(a)];
    }),t,tint);
  }
  finish(skin=false){
    const g=new T.BufferGeometry();
    g.setIndex(this.indices);g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3));g.computeVertexNormals();
    if(skin){
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4));
    }
    return g;
  }
  mesh(){return new T.Mesh(this.finish(),lacquer)}
}
const roots:[number,...V][]=[
 [-1,0,.78,0],[0,0,.96,0],[1,0,1.36,0],
 [1,.205,1.26,0],[3,.226,1.009,0],[4,.23,.784,0],
 [1,-.205,1.26,0],[6,-.226,1.009,0],[7,-.23,.784,0],
 [0,.097,.79,0],[9,.097,.432,0],[10,.097,.096,0],
 [0,-.097,.79,0],[12,-.097,.432,0],[13,-.097,.096,0],
 [2,0,1.516,.148],[2,0,1.443,.143],[0,0,.905,0],[2,0,1.646,-.11]
];
function sculpt(p:Neighbor,b:Loom,season:number){
  const {style:i,coat:k,trim:t}=p,near=b.fine;
  const elder=[3,19,20,23].includes(i),young=[8,11,21].includes(i);
  const bun=[1,5,6,9,13,15,16,18].includes(i);
  const hair=elder?0xa49a8a:[0x372432,0x512938,0x372e3c,0x673c32,0x252636,0x533038][i%6];
  const skin=[0xcf8660,0xffc798,0xf2af82,0xd28a62,0xeaa079,0xffc293,0xffc99e,0xf5ac7e][i%8];
  const pants=[0x253a50,0x5c3940,0x303d43,0x443354][i%4];
  const ball=b.ball.bind(b),line=b.thread.bind(b);
  b.j=0;
  ball(0,.827,0,.183,.134,.146,pants);
  b.j=1;
  b.tube(0,0,[[1.25,.08,.08,skin],[1.43,.072,.071,skin]]);
  b.tube(0,0,[[.86,.182,.146,k],[.967,.164,.135,k],[1.06,.173,.142,k],[1.18,.201,.15,k],[1.244,.216,.128,k],[1.298,.179,.105,k],[1.326,.084,.078,t]]);
  b.tube(0,0,[[1.299,.115,.092,ivory],[1.336,.09,.087,ivory],[1.347,.081,.081,t]]);
  b.j=17;
  const hem=(bun?.55:young?.7:.67)+.026*(i%4);
  b.tube(0,0,[[hem,.232,.188,t],[hem+.018,.23,.187,t],[hem+.021,.23,.186,k],[.82,.212,.168,k],[.943,.176,.143,k]],.033,near?40:12);
  b.tube(0,0,[[.917,.19,.154,t],[.93,.19,.155,leather],[.967,.18,.149,leather],[.976,.179,.15,t]]);
  ball(.078,.944,.14,.043,.038,.018,brass);
  if(near)for(let j=-2;j<=2;j++)ball(j*.048,hem+.04,.19-j*j*.004,.009,.009,.006,t,0,6);
  if([7,16,19,20].includes(i)){
    const fabric=i===7?0xffcc91:i===19?ivory:i===16?0x6f6638:leather;
    for(const [y,width,depth,shade] of [[.556,.18,.219,t],[.58,.183,.219,fabric],[.712,.174,.206,fabric],[.91,.14,.171,fabric],[.934,.142,.17,t]]){
      const start=b.xyz.length/3;
      for(let j=0;j<=16;j++){
        const a=(j-8)/8;
        b.point(a*width,y,depth-.07*a*a+.003*Math.sin(j*2),shade,1+.05*Math.cos(j*2));
        if(j>0&&y>.556){
          const r=start+j;b.indices.push(r-18,r-17,r-1,r-17,r,r-1);
        }
      }
    }
    line([[-.105,.654,.19],[-.095,.622,.2],[0,.609,.216],[.095,.622,.2],[.105,.654,.19]],.006,t);
    
    line([[-.123,.886,.129],[0,.868,.184],[.123,.886,.129]],.008,t);
    if(i===7)for(let v=0;v<6;v++)ball(.074+.029*sin(v*5),.76+.037*cos(v*4),.181,.008,.012,.006,wood);
  }
  ball(-.18,.867,.045,.071,.094,.082,leather);
  ball(-.192,.899,.058,.075,.047,.082,wood);
  ball(-.218,.88,.128,.015,.014,.012,brass);
  b.j=1;
  if([0,3,4,8,10,14,21,22].includes(i)){
    b.tube(0,0,[[1.237,.234,.142,t],[1.252,.232,.144,t],[1.29,.202,.14,k],[1.356,.095,.1,k]]);
    ball(-.102,1.24,.143,.043,.052,.027,t);
    line([[-.098,1.241,.144],[-.131,1.19,.135],[-.145,1.114,.108]],.026,t,.35);
  }
  if(i===20||i===16||i===17||i===19)for(const s of [-1,1]){
    line([[s*.125,.968,.098],[s*.132,1.18,.121],[s*.144,1.294,.074],[s*.134,1.291,-.063],[s*.118,.966,-.112]],.021,leather);
    ball(s*.123,1.139,.132,.023,.03,.012,brass);
  }
  line([[.067,1.335,.058],[.114,1.283,.094],[.032,1.189,.148],[-.129,1.04,.105],[-.156,.976,.063]],.023,t);
  line([[-.073,1.335,.05],[-.111,1.283,.095],[-.006,1.203,.145]],.017,ivory);
  if(near){
    for(let u=0;u<3;u++){
      const x=-.048*u,y=1.175-u*.052,z=.164-.011*u;
      ball(x,y,z,.032,.007,.008,ivory);ball(x+.029,y,z,.01,.011,.011,brass);
    }
    const petal=[0xff9d9f,0x9ada9d,0xffa540,0xf4faff][season];
    for(let u=0;u<5;u++)ball(.128+.021*sin(1.257*u),1.216+.021*cos(1.257*u),.122,.012,.018,.008,petal,-1.257*u,8);
    ball(.128,1.216,.128,.013,.013,.01,brass);
  }
  if(i===2||p.group===1){
    ball(0,1.123,-.164,.183,.193,.085,leather);ball(0,1.207,-.19,.193,.092,.079,wood);
    line([[.135,1.16,-.2],[.16,1.307,0],[.069,1.182,.154],[-.139,.996,.119]],.023,wood);
    ball(0,1.17,-.261,.022,.02,.012,brass);
  }
  for(const s of [-1,1]){
    const arm=s>0?3:6,leg=s>0?9:12,x=s*.097;
    b.j=leg;
    b.tube(x,0,[[.414,.079,.081,pants],[.52,.091,.099,pants],[.72,.098,.115,pants],[.82,.088,.095,pants]]);
    ball(x,.437,0,.078,.079,.078,pants);
    b.j=leg+1;
    b.tube(x,0,[[.061,.059,.069,leather],[.242,.073,.079,leather],[.249,.077,.082,t],[.267,.077,.081,wood],[.282,.066,.075,pants],[.347,.081,.088,pants],[.44,.074,.076,pants]]);
    if(near)for(let u=0;u<3;u++)line([[x-.042,.147+u*.03,.055],[x,.14+u*.03,.081],[x+.042,.153+u*.03,.055]],.006,i===20?wood:t);
    b.j=leg+2;
    b.tube(x,.041,[[.005,.068,.136,ink],[.029,.073,.144,ink],[.04,.073,.145,ivory],[.051,.07,.139,leather]]);
    ball(x,.067,.048,.071,.053,.138,leather);
    b.j=arm;
    ball(.199*s,1.224,0,.091,.094,.102,k);
    b.tube(.219*s,0,[[.998,.085,.086,k],[1.058,.094,.098,k],[1.122,.084,.087,k],[1.207,.074,.093,k],[1.254,.066,.081,k]]);
    ball(.226*s,1.019,0,.083,.081,.082,k);
    b.j=arm+1;
    const rolled=i===6||i===20||i===7||i===0,low=rolled?.932:.818;
    b.tube(.227*s,0,[[.77,.046,.047,skin],[1.025,.062,.064,skin]]);
    b.tube(.227*s,0,[[low,.047,.047,t],[low,.078,.078,t],[low+.02,.084,.084,t],[low+.028,.081,.081,ivory],[low+.044,.083,.082,rolled?ivory:k],[1.02,.086,.085,k]]);
    if(rolled)b.tube(.228*s,0,[[.798,.051,.051,leather],[.82,.056,.055,leather],[.827,.057,.056,brass],[.835,.052,.054,leather]]);
    b.j=arm+2;
    ball(.23*s,.751,.005,.045,.067,.055,skin);
    ball(.197*s,.753,.042,.021,.048,.025,skin,-s*.42);
    if(near)for(let v=0;v<4;v++){
      ball(.223*s,.709,.042-.025*v,.034,.027,.013,i===6&&v===0?leather:skin,.34*s,9);
      ball(.196*s,.709,.041-.025*v,.012,.017,.012,skin,0,7);
    }
  }
  b.j=2;
  const w=(young?.188:elder?.167:bun?.166:.172)+.005*(i%3),jaw=w*(elder?.86:young?.82:.73);
  b.tube(0,0,[[1.383,.028,.037,skin,.041],[1.398,jaw*.72,.094,skin,.031],[1.441,jaw,.131,skin,.021],[1.482,w*.947,.152,skin,.01],[1.54,w,.159,skin],[1.61,w*.986,.158,skin],[1.666,w*.81,.134,skin],[1.696,.084,.077,skin],[1.7,0,0,skin]],0,near?36:14);
  for(const s of [-1,1]){
    ball(s*w,1.485,0,.039,.055,.031,skin,.1*s);
    if(near){
      ball(s*(w+.009),1.486,.023,.019,.032,.012,0xd38469);
      if(bun||i===7){ball(s*(w+.016),1.436,.018,.013,.014,.013,brass);ball(s*(w+.016),1.411,.017,.009,.019,.01,t)}
      ball(.097*s,1.482,.132,.029,.008,.006,0xef9278,-s*.13,10);
    }
    const eyeY=1.516+(young?-.007:0);
    b.j=15;
    if(near){
      ball(.071*s,eyeY,.149,.036,.034,.012,ivory,-.025*s,16);
      ball(.067*s,eyeY,.158,.026,.033,.011,ink,0,16);
      ball(.067*s,eyeY-.009,.166,.019,.021,.006,i%2?0x94492d:0x427168);
      ball(.067*s,eyeY+.003,.171,.014,.024,.005,0x281e2a);
      ball(.067*s-.008,eyeY+.015,.176,.008,.009,.004,0xffffff);
      ball(.067*s+.009,eyeY-.012,.176,.004,.004,.003,ivory);
      line([[.036*s,eyeY+.015,.165],[.068*s,eyeY+.036,.163],[.098*s,eyeY+.023,.148],[.111*s,eyeY+.025,.14]],.006,ink,.5);
    }else ball(.067*s,eyeY,.153,.024,.032,.012,ink);
    b.j=2;
    line([[.037*s,1.581,.157],[.073*s,1.587,.148],[.109*s,1.566,.119]],elder?.012:.007,hair,.52);
    if(elder||i===7)line([[.108*s,1.51,.129],[.126*s,1.505,.109]],.003,wood,.8);
    if(i===13||i===3||i===17){
      b.ring(.069*s,1.516,.183,.05,.004,brass,'z');line([[.115*s,1.523,.18],[w*s,1.526,.018]],.004,brass);
      line([[0,1.526,.183],[.021*s,1.52,.183]],.004,brass);
    }
  }
  ball(0,1.479,.161,.017,.014,.015,0xe39471);
  b.j=16;
  ball(0,1.442,.153,.024,.005,.005,0x813636);
  line([[-.039,1.452,.149],[0,1.441,.156],[.039,1.452,.149]],.004,0x833832);
  b.j=2;
  ball(0,1.581,-.056,w+.022,.165,.158,hair,0,near?24:10);
  ball(0,1.655,-.006,w+.01,.097,.174,hair,0,near?24:10);
  for(const s of [-1,1]){
    ball(s*(w-.017),1.564,.026,.04,.094,.081,hair,.14*s);
    if(elder){
      ball(s*.051,1.443,.148,.05,.017,.021,hair,-.21*s);
      if(i===20||i===23)ball(.025*s,1.392,.109,.054,.06,.033,hair,-s*.23);
    }
  }
  if(i===5||i===13||i===18||i===15){
    for(const s of [-1,1])for(let h=0;h<(i===13?4:3);h++)
      ball(.102*s,1.528-h*.071,-.11,.052-h*.005,.071,.052,h===2?t:hair,.18*s);
  }
  const fringe=i%4;
  for(let h=-3;h<=3;h++){
    const x=h*.041,drop=.033*Math.abs(h)/3+(fringe===2?.02*sin(h*3):.011*cos(h));
    ball(x,1.654-drop,.135-x*x*3.1,.044,.056+.014*sin(i+h),.036,hair,.43-.2*fringe,near?14:7);
    if(near)ball(x-.008,1.676-drop,.164-x*x*3.1,.005,.024,.004,elder?0xdacaac:0x83504b,.43-.2*fringe);
  }
  b.j=18;
  if(i===20||i===3||i===2||i===17){
    b.tube(0,0,[[1.638,.187,.176,t],[1.665,.188,.175,i===20?leather:k],[1.701,.129,.14,hair]]);
    if(i===2||i===17)ball(0,1.652,.155,.192,.016,.091,k);
  }else if(bun){
    for(const s of (i===9||i===18?[-1,1]:[i===6?1:-1])){
      ball(s*.09,1.73,-.085,.096,.098,.094,hair,0,near?18:8);
      b.ring(s*.092,1.719,-.085,.097,.009,t);
      line([[s*.012,1.682,-.108],[s*.223,1.801,-.08]],.009,wood);
      ball(s*.219,1.797,-.08,.022,.021,.022,brass);
      line([[s*.219,1.792,-.08],[s*.224,1.704,-.075]],.004,t);
      ball(s*.224,1.69,-.075,.012,.024,.012,k);
    }
  }else if(i===12||i===22||i===0){
    b.tube(0,0,[[1.638,.302,.29,wood],[1.655,.304,.29,t],[1.722,.165,.158,0xd9ad65],[1.805,.018,.019,0xb07844],[1.814,0,0,wood]]);
    if(near)for(let u=0;u<5;u++)b.ring(0,1.657+u*.013,0,.29-u*.026,.003,0x966032);
  }else{
    const hat=i===7?0x932a42:i===20?leather:k;
    b.tube(0,0,[[1.628,w+.029,.189,t],[1.643,w+.032,.192,hat],[1.69,w+.029,.186,hat],[1.768,.125,.14,hat],[1.793,0,0,hat]]);
    ball(.138,1.664,.132,.042,.03,.032,t,.45);
    if(i===7||young)for(const s of [-1,1])ball(.147+s*.034,1.716,.144,.036,.075,.022,hat,-s*.76);
    if(i===4||i===14||i===19)b.tube(0,0,[[1.767,.134,.141,hat],[1.83,.165,.16,hat],[1.854,.081,.084,hat],[1.857,0,0,hat]]);
    if(i===23||i===10)ball(0,1.787,-.02,.054,.057,.055,t);
  }
}
export function makeSkin(p:Neighbor,fine:boolean,season:number){
  const b=new Loom(fine);sculpt(p,b,season);
  const mesh=new T.SkinnedMesh(b.finish(true),cloth);
  const bones:T.Bone[]=[];
  for(const [parent,x,y,z] of roots){
    const a=new T.Bone(),[,px,py,pz]=roots[parent]??[0,0,0,0];
    a.position.set(x-px,y-py,z-pz);(bones[parent]??mesh).add(a);bones.push(a);
  }
  mesh.bind(new T.Skeleton(bones));mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.36);
  mesh.scale.set(p.build*p.height/1.78,p.height/1.78,p.height/1.78);
  mesh.name='neighbor-'+p.id;
  return {mesh,bones};
}
