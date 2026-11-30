import * as T from 'three';
import {batch} from './model.js';
import {buildDeer} from './deer.js';

const flight=['owl','swallow','kingfisher','butterfly','dragonfly','bee'];
const swim=['duck','goose','swan','fish'];

export function buildCreature(kit,o,def){
  if(def.form==='deer'||def.form==='elk')return buildDeer(kit,o,def);
  const group=new T.Group(), b=batch(kit);
  const form=def.form,c=def.color,a=def.accent,s=o.w;
  const joints=[], phaseOffset=Number(o.id)*2.399 || 0;
  let pieces=b, origin=[0,0,0];
  function joint(kind,x,y,z,side,phase,draw){
    const pivot=new T.Group();
    pivot.position.set(x*s,y*s,z*s);
    pieces=batch(kit);origin=[x,y,z];
    draw();
    pieces.finish(pivot);group.add(pivot);
    joints.push({pivot,kind,side,phase});
    pieces=b;origin=[0,0,0];
  }
  const part=(hex,x,y,z,xx,yy,zz,rx=0,ry=0,rz=0)=>pieces.put('oval','basic',hex,
    (x-origin[0])*s,(y-origin[1])*s,(z-origin[2])*s,xx*s,yy*s,zz*s,rx,ry,rz,false);
  group.userData.creaturePose=(time,speed,travel)=>{
    const t=time+phaseOffset, gait=travel/(.9*s)*Math.PI*2, weight=Math.min(1,speed/.28);
    for(const {pivot,kind,side,phase} of joints){
      if(kind==='wing'){
        const insect=form==='bee'||form==='dragonfly'||form==='butterfly';
        pivot.rotation.z=side*(.16+Math.sin(t*(insect?17:6.8))*(insect?.84:.53));
      }else if(kind==='leg'){
        pivot.rotation.x=Math.sin(gait+phase)*.53*weight;
      }else if(kind==='fin'){
        pivot.rotation.y=Math.sin(t*3.4+travel*10)*.46;
      }else if(kind==='head'){
        pivot.rotation.y=Math.sin(t*1.2)*.13;
        pivot.rotation.x=Math.sin(t*1.7)*.042+Math.sin(gait*2)*.055*weight;
      }else if(kind==='tail'){
        pivot.rotation.x=Math.sin(t*2.8)*.13;
        pivot.rotation.y=Math.cos(t*2.1)*.22;
      }
    }
    group.scale.y=1+.009*Math.sin(t*2.6);
  };
  const dark='#504637', pale='#e1ceb0';
  const eye=(x,y,z)=>part(dark,x,y,z,.027,.025,.029);
  if(['butterfly','dragonfly','bee'].includes(form)){
    part(form==='bee'?c:dark,0,0,0,.10,.09,.30);
    for(const x of [-1,1]){
      joint('wing',x*.07,0,0,x,0,()=>{
        part(form==='butterfly'?c:'#d0dfc7',x*.25,.025,.05,.25,.041,.22,.02,0,x*.22);
        part(a,x*.17,.012,-.11,.19,.037,.16,0,0,x*.28);
        if(form==='butterfly')for(let j=0;j<4;j++)part(j%2?pale:a,x*(.22+j*.044),.073,.16-j*.058,.028,.012,.034);
        for(let j=0;j<3;j++)part(form==='butterfly'?a:'#adbaa4',x*(.15+j*.075),.06,.02+j*.025,.095,.009,.009,0,-x*.27);
      });
    }
    for(const side of [-1,1]){
      part(dark,side*.045,.09,.25,.013,.086,.013,.42,0,-side*.34);
      eye(side*.059,.054,.215);
    }
    if(form==='bee')for(const z of [-.14,.005,.12])part(a,0,.008,z,.101,.095,.043);
  }else if(form==='fish'){
    part(c,0,.025,0,.21,.128,.49);
    part(a,0,.126,.06,.093,.058,.19);
    joint('fin',0,.04,-.33,0,0,()=>{
      for(const side of [-1,1])part(a,0,.04+side*.066,-.49,.035,.085,.18,side*.48);
    });
    for(const side of [-1,1]){
      part(a,side*.16,-.02,.12,.13,.025,.09,0,-side*.45,-side*.31);
      for(let j=0;j<4;j++)part(a,side*(.19-j*.015),.045,.18-j*.107,.024,.038,.052);
    }
    eye(-.11,.075,.36);eye(.11,.075,.36);
  }else if(flight.includes(form)){
    part(c,0,0,0,.23,.17,.42);
    part(a,0,-.10,.14,.175,.126,.23);
    for(const x of [-1,1]){
      joint('wing',x*.14,0,0,x,0,()=>{
        part(c,x*.34,.015,-.06,form==='owl'?.39:.51,.055,.22,0,x*.35,x*.09);
        for(let j=0;j<6;j++)part(j%2?c:a,x*(.33+j*.052),.023-j*.006,-.16+j*.022,.19,.026,.068,0,x*(.38+j*.06));
      });
      if(form==='swallow')part(c,x*.11,0,-.46,.072,.029,.26,0,x*.34);
      if(form==='owl')part(pale,x*.11,.17,.25,.11,.13,.10);
      eye(x*.10,.18,.342);
    }
    part('#ccaa68',0,.032,.39,.063,.056,form==='kingfisher'?.25:.088);
  }else if(swim.includes(form)||['heron','hen'].includes(form)){
    const long=['goose','swan','heron'].includes(form), heron=form==='heron',hen=form==='hen';
    const y=heron?.76:hen?.45:.22;
    part(c,0,y,0,.29,.20,.47);
    part(hen?a:c,0,y+.11,-.34,.13,.15,.25,-.37);
    part(a,0,y+.05,-.21,.242,.13,.29);
    if(long)part(form==='goose'?'#514e43':c,0,y+.38,.30,.098,heron?.48:.40,.11,-.28);
    const headY=y+(long?.66:.21);
    joint('head',0,headY-.09,.36,0,0,()=>{
      part(form==='goose'?'#4b4b43':form==='duck'?a:c,0,headY,.41,.14,.14,.16);
      if(form==='goose')for(const x of [-1,1])part('#e4dcc3',x*.105,headY-.02,.45,.054,.072,.092);
      part(hen?'#d6a76a':form==='goose'?dark:'#d6a161',0,headY-.04,.57,.09,.04,heron?.28:.15);
      if(hen)part('#aa5947',0,headY+.105,.41,.064,.085,.09);
      for(const x of [-1,1]){
        eye(x*.099,headY+.018,.503);
      }
    });
    for(const x of [-1,1]){
      for(let j=0;j<5;j++)part(j%2?c:a,x*.22,y+.025+j*.016,-.20+j*.056,.09,.065,.20,-.18);
      if(!heron&&!hen)joint('leg',x*.14,y-.09,0,x,x<0?0:Math.PI,()=>{
        part('#b98a56',x*.14,y-.17,-.05,.049,.09,.057,-.28);
        for(let toe=-1;toe<=1;toe++)part('#c49764',x*.14+toe*.025,y-.23,-.105,.026,.018,.078,0,toe*.26);
      });
      if(heron||hen)joint('leg',x*.12,y*.72,0,x,x<0?0:Math.PI,()=>{
        part('#a08a65',x*.12,.04,.055,.048,.025,.087);
        part('#a08a65',x*.12,y*.41,0,.029,y*.44,.032);
      });
    }
  }else if(['rabbit','frog','squirrel','hedgehog'].includes(form)){
    const rabbit=form==='rabbit',frog=form==='frog', squirrel=form==='squirrel';
    part(c,0,.31,0,frog?.30:.265,.23,.38);
    part(a,0,.40,.29,.207,.18,.218);
    for(const x of [-1,1]){
      eye(x*.162,.48,.396);
      part(c,x*.207,.16,-.094,.13,.137,.24,0,0,-x*.27);
      if(rabbit||squirrel){
        part(c,x*.104,.64,.24,.068,rabbit?.226:.113,.071,-.18,0,-x*.13);
        part(a,x*.105,.66,.292,.037,rabbit?.144:.060,.037,-.18,0,-x*.13);
      }
    }
    if(squirrel)part(c,0,.66,-.46,.17,.35,.20,-.45);
    else if(rabbit)part(pale,0,.35,-.379,.13,.13,.125);
    else if(form==='hedgehog')for(let i=0;i<17;i++)part(a,Math.sin(i*2.4)*.20,.47+Math.cos(i*.33)*.055,Math.cos(i*2.4)*.31,.045,.072,.045,0,i);
  }else{
    const tall=form==='goat'||form==='horse', sheep=form==='sheep';
    const low=['raccoon','badger','beaver','fox'].includes(form);
    const y=tall?.70:low?.37:.51, len=form==='horse'?.56:.48, w=sheep?.37:form==='bear'?.38:.275;
    part(c,0,y,0,w,tall?.24:.29,len);
    for(const side of [-1,1]){
      part(c,side*w*.50,y+.02,-len*.51,w*.57,tall?.24:.21,len*.48);
      part(c,side*w*.50,y+.035,len*.43,w*.53,tall?.25:.22,len*.37);
    }
    if(sheep)for(let i=0;i<7;i++)part(c,Math.cos(i*2.4)*.24,y+.15,Math.sin(i*2.4)*.32,.18,.18,.20);
    if(form==='cow')for(let i=0;i<6;i++)part(a,Math.cos(i*2.4)*.245,y+.15,Math.sin(i*2.4)*.30,.108,.11,.141);
    const neck=tall?.37:.16;
    part(c,0,y+neck*.54,.31,.165,neck*.86,.17,.25);
    joint('head',0,y+neck*.6,.31,0,0,()=>{
      part(sheep?a:c,0,y+neck,.44,.177,.157,.248,-.18);
      part(form==='pig'?a:pale,0,y+neck-.044,.637,form==='pig'?.144:.109,.075,.075);
      for(const x of [-1,1]){
        part(c,x*.131,y+neck+.13,.379,.072,form==='goat'?.112:.075,.078,0,0,-x*.44);
        eye(x*.143,y+neck+.024,.535);
        if(form==='raccoon'||form==='badger')part(dark,x*.145,y+neck+.014,.509,.045,.047,.09,0,x*.24);
        if(form==='goat'||form==='cow')part(a,x*.129,y+neck+.205,.385,.038,.10,.037,-.22,0,-x*.43);
      }
      if(form==='horse')for(let j=0;j<7;j++)part(dark,0,y+.20+j*.037,.26+j*.024,.054,.085,.058);
      if(form==='pig')for(const side of [-1,1])part(dark,side*.048,y+neck-.04,.699,.020,.021,.016);
    });
    for(const x of [-1,1]){
      for(const z of [-1,1])joint('leg',x*w*.68,y*.66,z*.31,x,x*z<0?0:Math.PI,()=>{
        part(c,x*w*.68,y*.50,z*.31,.084,y*.27,.098,-z*.10);
        part(c,x*w*.68,y*.23,z*.31-.021,.054,y*.22,.065,z*.12);
        part(dark,x*w*.68,.054,z*.32,.070,.056,.090);
      });
    }
    const tail=form==='beaver'?.24:form==='fox'||form==='raccoon'?.15:.073;
    joint('tail',0,y,-len,0,0,()=>{
      if(form==='horse'){
        for(let lock=0;lock<6;lock++)part(a,(lock%3-1)*.032,y*.72,-len-.12-lock*.013,.040,.24,.051,.24+lock*.05);
      }else if(form==='cow'){
        part(c,0,y*.71,-len-.053,.027,.22,.028,.19);
        part(a,0,y*.40,-len-.10,.048,.085,.050);
      }else part(a,0,y*.93,-len-.13,tail,.076,form==='bear'?.12:.29,.25);
      if(form==='fox'||form==='raccoon')part(form==='fox'?pale:dark,0,y*.95,-len-.35,tail*.78,.065,.116,.26);
    });
  }
  return b.finish(group);
}

