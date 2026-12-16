import * as T from 'three';
import { carve, blend, sin, cos, milk, ink, sides, pi, tau } from './studio';
import type { FourPose } from './four';
import { leg } from './four-leg';

export function bird(root:T.Group,id:string,fine:boolean):FourPose{
  const tall=id==='ostrich', h=tall?.53:0, c=tall?0x302932:0x76869d;
  const body=carve(root,'plume',f=>{
    f.body((x,y,z)=>blend(c,tall?0x6a5647:0xc5c6c4,.44-y*3),[
      [-.362,.053,0,0],[-.243,.032,.115,.104],[-.081,.015,.169,.163],
      [.112,0,.157,.155],[.231,.046,.098,.104],[.272,.076,0,0]]);
    for(let j=-4;j<=4;j++)f.bulb(tall?milk:0x354055,.029*j,.063,-.341,.038,.023,tall?.118:.192,0,-j*.05,tall?.53:.02,10);
    if(!tall)for(const s of sides)f.stem(0xd08175,[[s*.04,-.106,0,.012],[s*.04,-.131,-.072,.013],[s*.05,-.119,-.142,.003]]);
  },fine);
  const neck=carve(body,'plume',f=>{
    if(tall)f.stem((x,y)=>blend(0xd4b29a,milk,y*1.3),[[0,0,0,.078],[0,.141,.068,.052],[0,.323,.046,.036],[0,.518,.095,.045]],1,18);
    else f.stem((x,y)=>blend(0x238576,0x604679,.5+.45*sin(y*55+x*16)),[[0,0,0,.106],[0,.083,.02,.099],[0,.158,.068,.078]],1,20);
  },fine);
  neck.position.set(0,.054,.165);
  const face=carve(neck,'plume',f=>{
    f.bulb(tall?0xe7c6a7:0x46576a,0,0,0,.096,.092,.111,0,0,0,22);
    for(const s of sides){
      f.eye(s,.075,.018,.051,tall?.029:.021,tall?0x784830:0xffad39);
      if(tall)for(let j=0;j<4;j++)f.stem(ink,[[s*.081,.042,.053,.003],[s*(.089+.004*j),.061,.061-j*.007,.0002]]);
    }
    f.stem(tall?0xe5956e:ink,[[0,-.016,.062,.057],[0,-.02,.127,.044],[0,-.035,.191,.003]],.49,14);
    if(!tall)f.bulb(milk,0,.001,.112,.028,.013,.035);
  },fine);
  face.position.set(0,tall?.51:.158,tall?.095:.068);
  const wings=sides.map(s=>{
    const part=carve(body,'plume',f=>{
      if(tall){
        f.bulb(0x403640,0,0,-.041,.071,.099,.199,0,0,-.19);
        for(let j=0;j<10;j++){
          const u=j/9;
          f.bulb(j>6?milk:blend(ink,0x665767,u*.59),s*(.043+.014*sin(pi*u)),.052-.098*u,-.068-.11*u,
            .027,.039,.165-.052*u,0,0,-.31+.49*u,12);
        }
        return;
      }
      for(let j=0;j<12;j++){
        const u=j/11;
        const shade=blend(0x39455b,0xc2cfda,.67*u);
        f.bulb((x,y,z)=>(Math.abs(x)>.448||Math.abs(Math.abs(x)-.305)<.018)?0x283343:shade,
          s*(.226-.117*u),.029-.067*u,.063-.366*u,.322-.17*u,.017,.056,0,s*(.18+.62*u),0,13);
      }
      f.bulb(0x8999ae,.111*s,.034,-.049,.152,.051,.147);
    },fine);
    part.position.set((tall?.129:.112)*s,tall?.014:.059,.032);
    return part;
  });
  const feet=tall?sides.map(s=>leg(root,fine,s,false,h,.02,.079,-.035,0xcfa686,0x8b6655,'bird')):[];
  return (t,moving,m)=>{
    const walk=m?.walk??Number(moving),phase=m?m.stridePhase(root.scale.x,.69):t*1.4;
    const beat=m?.beat??t*21, flap=tall?.04*sin(3*t):(1-(m?.glide??0)*.94)*(.72+.17*sin(2*t))*sin(beat);
    body.position.y=h+(tall?.014*walk*cos(phase*2*tau):.022*sin(beat-.94));
    neck.rotation.set((m?.feed??0)*2.06+.065*sin(3*t),.16*sin(t*2)+(m?.look??0)*.66,0);
    face.rotation.x=-(m?.feed??0)*1.51+.13*cos(t*2.4);
    wings.forEach((w,i)=>{
      w.rotation.set(tall?.19:-.13*cos(beat),sides[i]*(tall?.07:.12+.14*cos(beat)),
        sides[i]*(tall?-.16+flap:.19+flap));
    });
    feet.forEach((pose,i)=>pose(phase,walk,.69,(m?.feet[i]??0)/root.scale.x,m?.pivot??0));
  };
}

export function intertidal(root:T.Group,id:string,fine:boolean):FourPose{
  if(id==='long-spined-urchin'){
    const shell=carve(root,'chitin',f=>{
      f.bulb(0x302045,0,.179,0,.19,.176,.19);
      const count=fine?156:67;
      for(let j=0;j<count;j++){
        const a=j*2.4,v=(j+.5)/count*1.36-.36,r=Math.sqrt(1-v*v);
        const l=.423+.064*sin(j*33);
        f.stem((x,y,z,u,v)=>blend(0x211731,0x836bb8,v*v),[[.141*r*sin(a),.179+.141*v,.141*r*cos(a),.013],
          [r*l*sin(a),.179+v*l,r*l*cos(a),.0001]],1,5);
        if(fine)f.bulb(0x37b6b0,.186*r*sin(a),.179+.174*v,.186*r*cos(a),.009,.01,.009,0,0,0,6);
      }
    },fine);
    return t=>{shell.scale.x=1+.012*sin(1.9*t)};
  }
  const shell=carve(root,'chitin',f=>{
    for(let i=0;i<7;i++)f.bulb(blend(0xa53828,0xf1995d,i/10),0,.103,-.045*i,.109-i*.008,.077-i*.005,.069,0,0,0,16);
    for(let j=-2;j<=2;j++)f.bulb(0xc64c2d,j*.039,.081,-.342,.041,.019,.087,0,-.33*j);
    for(const s of sides){
      f.eye(s,.069,.156,.049,.022);
      f.stem(0xffbf79,[[s*.043,.14,.053,.009],[s*.087,.189,.189,.006],[s*.21,.132,.437,.001]]);
    }
  },fine);
  const claws=sides.map(s=>carve(shell,'chitin',f=>{
    f.stem(0xc45034,[[s*.076,.102,0,.031],[s*.216,.101,.084,.046],[s*.185,.093,.214,.037]]);
    f.bulb(0xe46638,s*.176,.095,.249,.082,.06,.111,0,-s*.21);
    for(const d of sides)f.stem(0xbd3925,[[s*.159+d*.041,.095,.297,.036],[s*.141+d*.041,.085,.359,.02],[s*.124+d*.021,.089,.408,0]]);
  },fine));
  const feet=[0,1].map(i=>carve(root,'chitin',f=>{
    for(let j=0;j<4;j++){
      const s=sides[(i+j)%2],z=-.046*j;
      f.stem(0xe78953,[[s*.055,.099,z,.016],[s*.175,.083,z-.036,.012],[s*.207,.006,z-.068,.004]]);
    }
  },fine));
  return (t,moving,m)=>{
    claws.forEach((a,i)=>a.rotation.y=sides[i]*(.09*sin(t*2.1)-.26*(m?.alert??0)));
    feet.forEach((a,i)=>{
      const phase=(m?m.travel*64:t*11)+i*pi;
      a.position.set(0,.031*Math.max(0,sin(phase))*(m?.walk??Number(moving)),.038*cos(phase)*(m?.walk??Number(moving)));
    });
  };
}
