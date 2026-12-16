import * as T from 'three';
import { blend, carve, cos, ink, milk, pi, sides, sin, tau, Form } from './studio';
import type { FourBehavior } from '../../home/ecology/four-behavior';
import { flex, leg } from './four-leg';
import { bird, intertidal } from './four-coast';

// Hip height, rib width, chest depth, neck rise, reach, muzzle length, wrist width.
const profiles:Record<string,[number,number,number,number,number,number,number,number]>={
  zebra:          [0xfff2d8,.48,.158,.179,.235,.142,.237,.033],
  gazelle:        [0xd68a43,.49,.118,.132,.212,.138,.161,.022],
  eland:          [0xc58651,.465,.162,.191,.206,.151,.206,.032],
  poitoudonkey:   [0x866253,.436,.157,.182,.206,.155,.236,.036],
  'highland-cow':[0xb35b2b,.39,.204,.212,.09,.128,.219,.048],
  sheep:          [0xf1d8ad,.365,.179,.175,.118,.148,.148,.034],
  megaloceros:    [0x9d5630,.49,.152,.169,.237,.141,.194,.029],
  lion:           [0xe0a248,.372,.151,.163,.092,.129,.143,.048],
  smilodon:       [0xcc853a,.35,.168,.176,.084,.127,.148,.054],
  elephant:       [0x8396a5,.474,.229,.235,.054,.148,.161,.078],
  'woolly-mammoth':[0x82503d,.455,.231,.25,.087,.16,.157,.079],
  rhino:          [0x7f8795,.383,.218,.211,.002,.141,.27,.061],
  'woolly-rhinoceros':[0x8a5940,.38,.231,.234,.009,.146,.275,.062],
  warthog:        [0x94604b,.338,.152,.158,.007,.128,.251,.036],
  'giant-ground-sloth':[0x986648,.429,.223,.245,.121,.111,.163,.059],
};
export const fourIds=new Set([...Object.keys(profiles),'ostrich','pigeon','lobster','long-spined-urchin']);
export type FourPose=(t:number,moving:boolean,motion?:FourBehavior)=>void;

const eyes=new Map<boolean,number>();
function eyeVertices(fine:boolean){
  if(!eyes.has(fine)){
    const form=new Form(fine);
    form.eye(1,0,0,0,1);
    const mesh=form.finish();
    eyes.set(fine,mesh.attributes.position.count*2);
    mesh.dispose();
  }
  return eyes.get(fine)!;
}

function fur(f:Form,c:number,x:number,y:number,z:number,w:number,l:number,lean=0){
  f.stem((x,y,z,u,v)=>blend(c,milk,.19*(1-v)),[[x,y,z,w*.72],[x+lean*.43,y-l*.45,z+.012,w],[x+lean,y-l,z+.027,.001]],.68,8);
}

export function fourPortrait(root:T.Group,id:string,fine:boolean):FourPose{
  if(id==='ostrich'||id==='pigeon')return bird(root,id,fine);
  if(!profiles[id])return intertidal(root,id,fine);
  const [c,h,w,d,rise,reach,nose,wrist]=profiles[id];
  const mammoth=id==='woolly-mammoth', elephant=mammoth||id==='elephant',rhino=id.includes('rhino');
  const lion=id==='lion',cat=lion||id==='smilodon',cow=id==='highland-cow',sheep=id==='sheep';
  const zebra=id==='zebra',donkey=id==='poitoudonkey',pig=id==='warthog',sloth=id==='giant-ground-sloth';
  const deer=id==='megaloceros',gazelle=id==='gazelle',eland=id==='eland',shag=cow||mammoth||sloth||id==='woolly-rhinoceros';
  const leather=(elephant||rhino)&&!shag, dark=blend(c,ink,.53),light=blend(c,milk,.51);
  const skin=leather?'leather':'pelt',face=sheep?0x674639:c;
  const body=carve(root,skin,f=>{
    f.body((x,y,z)=>{
      let base=c;
      if(zebra)base=blend(ink,milk,T.MathUtils.smoothstep(-sin(59*z+1.37*sin(y*13+z*5)+10*y),-.24,.1));
      if(gazelle&&y<-.018)base=y<-.071?milk:ink;
      if(eland&&y>-.06&&sin(64*z+y*7)>.81)base=light;
      if(id==='smilodon'&&sin(51*z+sin(43*y))*cos(55*y+12*x)>.58)base=dark;
      base=blend(base,dark,.24*Math.max(0,y/d)+.15*cos(z*12+x*13));
      return blend(base,gazelle||cat?milk:light,Math.max(0,-y/d-.33)*.93);
    },[[-.409,.018,.001,.001],[-.37,.011,w*.63,d*.71],[-.262,sloth?.062:.009,w,d],
      [-.114,0,w*.96,d*.92],[-.037,-.006,w*.98,d*.96],[.042,-.009,w,d],[.119,.008,w*.99,d*1.025],[.198,shag?.043:.012,w*.96,d*1.04],
      [.306,.022,w*.74,d*.83],[.366,.023,0,0]],zebra?64:40);
    if(sheep){
      const count=fine?114:38;
      for(let i=0;i<count;i++){
        const z=.67*((i+.5)/count-.5),a=i*2.4,k=Math.sqrt(1-(z/.405)**2);
        f.bulb(blend(c,milk,.23+.21*cos(i)),w*k*sin(a),.018+d*k*cos(a),z,.067,.068,.076,0,0,0,9);
      }
    }
    if(shag)for(const side of sides){
      // Two overlapping fringes spring from inside the coat. Sweep them
      // backwards over the flanks, with an uneven, scalloped lower edge.
      for(const layer of [0,1]){
        const count=fine?16:9;
        for(let j=0;j<count;j++){
          const u=(j+.45+.27*layer)/count,z=-.32+.6*u;
          const x=side*w*(1-.35*(z/.34)**4),y=.128+.023*sin(17*u)-.055*layer;
          const l=d*(.84+.47*layer+.14*cos(j*4.25)+.072*sin(7*j));
          const tip=x+side*(layer?.016:.037);
          f.stem((x,y,z,u,v)=>blend(c,dark,.044+.13*cos(j*5)+.35*v*v),[
            [x*.62,y,z,.012],[x*.96,y-.29*l,z-.009,.043],
            [tip,y-.61*l,z-.026,.039],[tip-side*.017,y-.91*l,z-.047,.018],
            [tip-side*.029,y-l,z-.063,.0001]],1.16,9);
        }
      }
    }
    if(pig||eland||deer)for(let j=0;j<16;j++)
      f.bulb(dark,0,d*.89-.05*cos(j*.19),-.215+j*.031,.027,.071,.034,0,0,-.62,9);
    if(rhino&&fine)for(const s of sides)for(const z of [-.155,.104,.164])
      f.stem(blend(c,dark,.29),[[s*w*.62,d*.69,z,.002],[s*w*.98,.047,z-.012,.014],[s*w*.95,-.048,z,.013],[s*w*.71,-.119,z+.036,.001]]);
  },fine);
  body.position.y=h;
  const pivot=new T.Group();
  body.add(pivot);
  pivot.position.set(0,.012,.193);
  const neck=elephant?null:carve(pivot,skin,f=>{
    const a=w*(cat?1.02:.92);
    f.stem((x,y,z)=>zebra&&sin(y*66-z*22)>0?ink:blend(c,light,.38*(z>.1?1:0)),
      [[0,0,0,a],[0,rise*.44,reach*.58,a*.92],[0,rise,reach,a*.69]],1.08,22);
    if(zebra||donkey)for(let j=0;j<14;j++){
      const u=j/13;
      f.bulb(zebra&&j%3===0?milk:ink,0,rise*(.48+.79*u),reach*u-.104,.033,.079,.038,0,0,-.43,10);
    }
    if(eland||deer)for(let i=0;i<6;i++)fur(f,dark,0,.14-i*.021,.21-i*.014,.034,.142);
  },fine);
  const eyeX=elephant?.116:cat?.094:gazelle?.085:.108;
  const eyeZ=cat?.098:elephant?.104:.082, eyeY=.032,er=gazelle?.024:cat?.029:.023;
  const radius=eyeX*(cat?1.41:elephant?1.34:1.15);
  // Form.eye has a fixed topology at each detail level. Derive its span once.
  const eyeEnd=eyeVertices(fine);
  const head=carve(pivot,skin,f=>{
    for(const s of sides)f.eye(s,eyeX,eyeY,eyeZ,er,cat?0xa58934:0x965825);
    const snout=rhino?.103:pig?.088:cat?.082:gazelle?.049:.074;
    f.body((x,y,z)=>{
      if(zebra&&sin(86*z+33*y-17*Math.abs(x))>.19)return ink;
      if(gazelle&&Math.abs(Math.abs(x)-(.08-z*.23))<.016)return ink;
      return blend(face,milk,Math.max(0,-y*4.3)+.13*cos(14*z));
    },[[-radius*1.2,.012,.001,.002],[-radius*.58,.025,radius*.91,radius*1.04],
      [.026,.021,radius,radius],[.101,.001,radius*.83,radius*.79],
      [nose,-.044,snout,snout*.86],[nose+.039,-.05,.001,.002]],36);
    if(lion){
      for(let j=0;j<22;j++){
        const a=j*tau/22,k=.165+.014*cos(5*a);
        f.stem(blend(0x72331d,0xc56429,.53+.34*cos(7*a)),
          [[.095*sin(a),.107*cos(a),-.032,.064],[k*sin(a),k*cos(a),-.013,.069],
           [.242*sin(a+.1),.248*cos(a+.1)-.022,-.088,.005]],1.31,12);
      }
    }
    for(const s of sides){
      const long=donkey||zebra||deer||eland||gazelle;
      const a=elephant?(mammoth?.073:.166):long?.047:cat?.054:.061;
      const b=elephant?(mammoth?.1:.205):donkey?.146:long?.091:cat?.052:.068;
      const x=(elephant?.191:sheep||cow?.151:cat?.115:radius*.96)*s;
      const y=elephant?.028:sheep||cow?.079:long?.154:.127;
      const tilt=-s*(sheep||cow?1.28:donkey?.29:elephant?.42:.69);
      f.bulb(elephant?c:dark,x,y,-.049,a,b,.042,tilt,0,0,18);
      f.bulb(blend(face,0xf39986,elephant?.29:.54),x,y,-.021,a*.72,b*.73,.021,tilt);
      f.stem(blend(face,dark,.56),[[s*(eyeX-.031),eyeY+.025,eyeZ+.014,.003],
        [s*eyeX,eyeY+.034,eyeZ,.011],[s*(eyeX+.018),eyeY+.014,eyeZ-.034,.002]]);
      if(cat||sloth){
        f.bulb(milk,.043*s,-.044,nose,.059,.05,.05);
        if(fine&&cat)for(let j=0;j<3;j++){
          f.bulb(0x644231,s*(.039+.011*j),-.045+.014*(j%2),nose+.049,.004);
          f.stem(milk,[[.063*s,-.043,nose+.033,.002],[.131*s,-.033-.014*j,nose+.055,.0016],[.19*s,-.029-.028*j,nose+.064,.0001]],1,5);
        }
        f.stem(ink,[[0,-.026,nose+.051,.004],[s*.023,-.063,nose+.048,.003],[s*.055,-.061,nose+.049,.001]]);
      }
      if(elephant||pig||id==='smilodon'){
        const tips:[number,number,number,number][]=mammoth?
          [[s*.087,-.063,.133,.032],[s*.167,-.192,.244,.028],[s*.184,-.16,.388,.021],[s*.084,-.044,.438,.013],[s*.018,.012,.416,.001]]:
          pig?[[s*.064,-.079,.164,.024],[s*.135,-.059,.207,.017],[s*.151,.018,.196,0]]:
          cat?[[s*.071,-.057,.142,.024],[s*.077,-.13,.161,.018],[s*.066,-.207,.136,0]]:
          [[s*.081,-.064,.122,.029],[s*.113,-.151,.212,.022],[s*.127,-.158,.319,.012],[s*.119,-.116,.376,0]];
        f.stem(milk,tips,1,14);
      }
      if(pig)f.bulb(dark,s*.094,-.008,.128,.029,.026,.034);
      if(cow||eland||gazelle||deer)horn(f,s,cow,eland,deer);
      if(shag||sheep)for(let j=0;j<4;j++)
        fur(f,blend(c,light,.45*cos(j)),s*(.018+j*.027),.155-j*.009,.057,.035,cow?.121:.082,s*.014);
    }
    if(rhino)for(let i=0;i<2;i++){
      const z=.215-.088*i;
      f.stem((x,y)=>blend(dark,milk,y*5),[[0,.009,z,.068-i*.022],[0,.086,z,.038-i*.021],[0,(shag?.281:.213)-i*.117,z-.046,.001]],1,18);
    }
    if(donkey||zebra)f.bulb(donkey?0xe0c29e:0x443439,0,-.048,nose-.019,.086,.069,.076);
    if(!elephant){
      const x=cat||sloth?.041:pig?.092:cow?.096:snout*.97;
      f.bulb(cat||sloth?ink:pig||cow?0xcc826b:blend(face,ink,.74),0,cat||sloth?-.01:-.046,nose+(donkey||zebra?.043:.024),x,x*.65,.035);
      if(!cat&&!sloth)for(const s of sides)f.bulb(ink,s*x*.49,-.039,nose+(donkey||zebra?.07:.051),.011,.014,.009,s*.34);
    }
  },fine);
  head.position.set(0,rise,reach);
  flex(head,[(_,y,__,i)=>[0,i<eyeEnd?eyeY-y:0,0]]);
  const trunk=neck?null:carve(head,skin,f=>{
    f.stem((x,y)=>blend(c,dark,.18+.18*sin(186*y)),[[0,.042,-.047,.076],[0,-.006,.017,.072],[0,-.093,.053,.059],
      [0,-.239,.058,.04],[0,-.328,.117,.031],[0,-.316,.169,.028]],1,18);
    f.bulb(dark,0,-.314,.17,.027,.024,.014);
    for(const s of sides)f.bulb(ink,s*.012,-.311,.182,.006);
  },fine);
  trunk?.position.set(0,-.013,.139);
  const tail=carve(body,skin,f=>{
    const l=sloth?.31:sheep||id==='smilodon'?.12:h*.77;
    f.stem((x,y)=>blend(c,dark,-y*2),[[0,0,0,sloth?.088:.027],[0,-l*.32,-.081,sloth?.071:.021],
      [0,-l*.8,cat?-.176:-.092,sloth?.051:.017],[0,-l,cat?-.251:-.102,sloth?.008:.013]]);
    if(!sloth)f.bulb(dark,0,-l,cat?-.251:-.102,.032,.061,.037,0,0,cat?.97:.21);
  },fine);
  tail.position.set(0,.057,-.339);
  const legs=sides.flatMap(s=>[false,true].map(front=>leg(root,fine,s,front,h,wrist,w*.625,front?.206:-.224,
    sheep?face:c,cat?light:elephant||rhino?dark:ink,cat?'paw':sloth?'claw':elephant||rhino?'pad':'hoof',zebra)));
  // Set nose clearance for the whole feeding arc, including the far muzzle.
  const dip=elephant?.14:cat?.58:donkey?1.51:zebra?1.66:eland?1.78:rise>.15?1.86:rhino?.83:pig?.78:1.1;
  const stride=h*(elephant||rhino?1.04:cat?1.45:1.24);
  return (t,moving,m)=>{
    const scale=root.scale.x,walk=m?.walk??Number(moving),feed=m?.feed??0,alert=m?.alert??0;
    const phase=m?m.stridePhase(scale,stride):t*1.13;
    const step=sin(phase*tau),breath=sin(t*2.23);
    body.position.y=h+.004*breath+walk*.013*cos(phase*2*tau);
    body.rotation.z=.027*walk*step;
    body.scale.x=1+.011*breath;
    pivot.rotation.x=feed*dip-.15*alert+.024*sin(1.72*t)+.049*walk*step;
    pivot.rotation.y=(m?.look??0)*.68+.12*sin(t*.94)*(1-alert);
    head.rotation.x=feed*(rise>.15?-.64:-.21)+.029*cos(t*2.6);
    head.rotation.z=.065*sin(t*1.34)+alert*.083;
    head.morphTargetInfluences![0]=.96*Math.max(0,1-Math.abs((t%3.84)-2.7)*12);
    tail.rotation.set((pig?1.66:.09)+.09*cos(t*2),.19*sin(t*2.31),.31*sin(t*2.56)+walk*.24*step);
    if(trunk)trunk.rotation.set(-.09+.12*sin(t*1.82)-alert*(mammoth?.28:.62),.16*sin(1.44*t),.15*sin(2.46*t)+walk*.18*step);
    legs.forEach((pose,i)=>pose(phase,walk,stride,(m?.feet[i]??0)/scale,m?.pivot??0));
  };
}

function horn(f:Form,s:number,cow:boolean,eland:boolean,deer:boolean){
  const bone=cow||deer?0xe2c895:0x493630;
  if(deer){
    f.stem(bone,[[s*.068,.11,0,.028],[s*.177,.195,-.036,.023],[s*.331,.24,-.06,.048],[s*.463,.295,-.091,.004]],.64,12);
    for(let i=0;i<5;i++){
      const x=.191+i*.055,y=.19+i*.017;
      f.stem(bone,[[s*x,y,-.044,.022],[s*(x+.023),y+.061,-.044,.02],[s*(x+.031),y+.138+.045*sin(i),-.015,.001]]);
    }
  }else if(cow)f.stem(milk,[[s*.076,.101,0,.041],[s*.185,.143,.025,.031],[s*.314,.164,.086,.018],[s*.357,.231,.089,0]],1,15);
  else f.stem((x,y)=>blend(bone,ink,.31+.31*sin(162*y)),[[s*.064,.099,-.014,.027],[s*.081,.188,-.039,.023],
    [s*.103,.289,-.109,.016],[s*.109,eland?.375:.356,eland?-.145:-.081,.009],[s*.094,eland?.441:.406,eland?-.174:-.032,.001]],1,12);
}
