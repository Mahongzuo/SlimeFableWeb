// A small sea otter floating on its back. Local +Z faces the observer.
// Bake the coloured parts of each rigid joint into a single draw call.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function buildOtter(root) {
  const fur = new T.MeshStandardMaterial({vertexColors:true,roughness:.76});
  const glass = new T.MeshStandardMaterial({vertexColors:true,roughness:.19});
  const shine = new T.MeshBasicMaterial({vertexColors:true});
  const pieces = new Map();
  function joint(parent,x,y,z){
    const part = new T.Group();
    part.position.set(x,y,z);
    parent.add(part);
    return part;
  }
  function place(part,shape,shade,material=fur){
    const p=shape.attributes.position, colors=[];
    for(let i=0;i<p.count;i++){
      const c=typeof shade==='function'?shade(p.getX(i),p.getY(i),p.getZ(i)):new T.Color(shade);
      colors.push(c.r,c.g,c.b);
    }
    shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    if(!pieces.has(part))pieces.set(part,new Map());
    const layers=pieces.get(part);
    if(!layers.has(material))layers.set(material,[]);
    layers.get(material).push(shape);
  }
  function bean(parent,xyz,size,shade,rot=0,mat=fur,steps=16){
    const g=new T.SphereGeometry(1,steps,Math.max(8,steps*2/3|0));
    place(parent,g,shade,mat);
    g.scale(...size);g.rotateZ(rot);g.translate(...xyz);
  }
  function thread(parent,points,radius,color){
    const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    place(parent,new T.TubeGeometry(curve,10,radius,5,false),color);
  }
  function coat(low,high){
    const a=new T.Color(low),b=new T.Color(high);
    return (x,y,z)=>a.clone().lerp(b,T.MathUtils.smoothstep(.7*y+.3*z,-.85,.92))
      .multiplyScalar(.975+.025*Math.sin(56*x+24*y+34*z));
  }
  const body=joint(root,0,.036,0);
  body.rotation.y=Math.PI;
  const cocoa=coat(0x47252a,0x99512e);
  bean(body,[0,0,-.06],[.239,.181,.49],cocoa,0,fur,36);
  bean(body,[0,.096,-.09],[.18,.103,.335],coat(0xbd7542,0xf0b77c),0,fur,30);
  const head=joint(body,0,.266,.287);
  // A continuous mask lightens towards the cheeks. The crown stays chestnut.
  bean(head,[0,.015,0],[.292,.245,.252],(x,y,z)=>{
    const edge=.18-.52*x*x+.05*Math.cos(8*x)-.39*(1-z);
    const mask=T.MathUtils.smoothstep(edge-y,-.065,.061);
    const c=new T.Color(0x703522).lerp(new T.Color(0xbd7441),.52+.47*y);
    return c.lerp(new T.Color(0xffddaa),mask*.98).multiplyScalar(.98+.02*Math.sin(70*x+23*y+51*z));
  },0,fur,64);
  const eyes=[], arms=[], feet=[];
  for(const side of [-1,1]){
    bean(head,[side*.246,.13,-.002],[.074,.076,.049],0x6c3123,-side*.32);
    bean(head,[side*.253,.132,.032],[.042,.046,.024],0xdc895d,-side*.32);
    const eye=joint(head,side*.124,.042,.217);
    eyes.push(eye);eye.scale.x=1.11;
    eye.rotation.y=side*.34;
    bean(eye,[0,0,0],[.040,.049,.024],0x291821,0,glass,24);
    bean(eye,[0,-.017,.016],[.027,.022,.009],0x7d4220,0,glass);
    bean(eye,[0,.006,.014],[.032,.035,.014],0x160e14,0,glass);
    bean(eye,[-.011,.020,.029],[.0115,.012,.004],0xfffbec,0,shine,12);
    bean(eye,[.013,-.012,.028],[.005,.005,.003],0xffe4b2,0,shine,10);
    bean(head,[side*.116,.114,.201],[.035,.012,.013],0x683424,-.18*side);
    bean(head,[side*.179,-.024,.184],[.047,.019,.018],0xf69a7c,.16*side);
    bean(head,[side*.047,-.043,.228],[.094,.067,.069],0xffebc7,0,fur,28);
    for(let i=0;i<3;i++){
      const x=.078+.018*(i%2),y=-.038-.014*i;
      bean(head,[side*x,y,.292-.005*(i%2)],[.004,.004,.004],0x9e653f,0,fur,8);
      thread(head,[[side*.10,y,.279],[side*.193,y+.012-i*.007,.264],[side*(.324-i*.014),y+.021-i*.023,.21]],.0023,0xffecd3);
    }
    thread(head,[[0,-.068,.294],[side*.035,-.086,.286],[side*.068,-.073,.285]],.0053,0x552527);
    const arm=joint(body,side*.184,.065,.099);
    arms.push(arm);
    bean(arm,[side*.013,.035,-.073],[.077,.072,.146],cocoa);
    bean(arm,[-side*.029,.101,-.14],[.079,.068,.089],0x602f26);
    for(let i=0;i<3;i++)bean(arm,[side*(-.092+.009*Math.abs(i-1)),.117,-.178+i*.033],[.032,.036,.024],0x743c2c);
    const foot=joint(body,.118*side,-.006,-.412);
    feet.push(foot);
    bean(foot,[side*.021,.039,-.077],[.086,.06,.119],0x572721);
    for(let i=0;i<3;i++)bean(foot,[side*(i*.038-.021),.069,-.155],[.031,.035,.057-i*.006],0x683127);
  }
  bean(head,[0,-.017,.29],[.049,.033,.028],0x361e22,0,glass,26);
  bean(head,[-.011,-.003,.315],[.014,.004,.003],0xc58764,0,shine);
  thread(head,[[0,-.041,.301],[0,-.054,.295],[0,-.069,.294]],.004,0x552527);
  const tail=joint(body,0,-.06,-.351);
  bean(tail,[0,0,-.211],[.082,.066,.298],cocoa);
  // Fluted turquoise shell cradled between the forepaws.
  const shell=joint(body,0,.203,-.07);
  for(let i=-3;i<=3;i++){
    const angle=i*.305;
    bean(shell,[Math.sin(angle)*.059,.005,Math.cos(angle)*.052-.028],[.024,.022,.078-Math.abs(i)*.006],
      coat(0x227978,i%2?0x8fe4d3:0x52c8b5),0,fur,12);
    pieces.get(shell).get(fur).at(-1).translate(-Math.sin(angle)*.059,-.005,-Math.cos(angle)*.052+.028)
      .rotateY(angle).translate(Math.sin(angle)*.059,.005,Math.cos(angle)*.052-.028);
  }
  bean(shell,[0,.015,-.028],[.035,.033,.035],0xffe2a1,0,glass);
  for(const [group,layers] of pieces){
    for(const [mat,list] of layers){
      const mesh=new T.Mesh(mergeGeometries(list),mat);
      for(const geo of list)geo.dispose();
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
    }
  }
  return (t,travel,cheer)=>{
    const paddle=Math.sin(t*(3.3+travel*2.7));
    const clap=(1-Math.cos(t*14))*.5*cheer;
    const blink=Math.min(1,Math.abs((t+1.9)%3.67-1.44)*13);
    body.rotation.x=.05*Math.sin(t*2.2)+.14*cheer;
    head.rotation.set(-.61+.078*Math.cos(t*2.05),Math.PI+.22*Math.sin(t*1.8),.09*Math.sin(t*2.53),'YXZ');
    tail.rotation.y=.35*paddle;
    for(let i=0;i<2;i++){
      const side=2*i-1;
      eyes[i].scale.y= .06+1.04*blink;
      arms[i].rotation.z=side*(.29+.05*paddle-.83*clap);
      arms[i].rotation.x=.16+.14*Math.sin(t*2.2)+.58*cheer;
      feet[i].rotation.set(.31+side*.35*paddle,side*.25,side*.11);
    }
    shell.rotation.y=.07*paddle;
  };
}
