import {traversalTypes,traversalBoxes} from './traversal-shapes.js';
import * as T from 'three';
import {batch,randFrom} from './model.js';

const tau=Math.PI*2;
export function beam(parts,shade,a,b,width,height=width,surface='wood'){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],flat=Math.hypot(dx,dz);
  parts.box(shade,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,Math.hypot(flat,dy),height,width,
    {surface,ry:-Math.atan2(dz,dx),rz:Math.atan2(dy,flat)});
}

export const bridgeRise=(x,w)=>.17+.47*Math.max(0,1-(x/(w/2))**2);
export function architectureHeight(form,w){
  if(['pagoda','bell','lookout','treehouse','chapel','mill'].includes(form))return 6.3;
  if(['bridge','moon','arch'].includes(form))return 3.2;
  return 3.0+w*.31;
}

export function buildArchitecture(kit,o,def){
  const {w,d}=o, {form,color:c,accent:a}=def;
  const group=new T.Group(),parts=batch(kit);
  const timber='#75563d',stone='#b2a994',glaze='#f0d698';
  const box=(shade,x,y,z,sx,sy,sz,surface='basic',opts={})=>parts.box(shade,x,y,z,sx,sy,sz,{surface,...opts});
  const disc=(shade,x,y,z,sx,sy,sz)=>parts.put('disc','stone',shade,x,y,z,sx,sy,sz);
  const roof=(x,z,y,wide,deep,rise,kind='gable')=>{
    const ow=wide*.5+.24, od=deep+.48;
    const spans=kind==='barn'?[[-ow,-ow*.53,0,rise*.70],[-ow*.53,0,rise*.70,rise],[0,ow*.53,rise,rise*.70],[ow*.53,ow,rise*.70,0]]:[[-ow,0,0,rise],[0,ow,rise,0]];
    for(const [l,r,yl,yr] of spans){
      const slope=Math.atan2(yr-yl,r-l), width=Math.hypot(r-l,yr-yl);
      box(a,x+(r+l)/2,y+(yl+yr)/2,z,width+.045,.13,od,kind==='glass'?'metal':'clay',{rz:slope});
      // Stagger shingles from eave to ridge, leaving a shadow line at each course.
      if(kind!=='glass'){
        const rows=Math.max(3,Math.ceil(width/.41)),cols=Math.ceil(od/.45);
        const tones=[.83,.94,1.06,1.13].map(v=>new T.Color(a).multiplyScalar(v));
        for(let row=0;row<rows;row++)for(let col=0;col<=cols;col++){
          const t=(row+.5)/rows, start=Math.max(0,col-(row%2)*.5),end=Math.min(cols,col+1-(row%2)*.5);
          if(end<=start)continue;
          box(tones[(row*7+col*11+Math.floor(col/2))%4],x+l+(r-l)*t,y+yl+(yr-yl)*t+.085,
            z-od/2+od*(start+end)/cols/2,width/rows+.026,.055,od*(end-start)/cols-.015,'clay',{rz:slope});
        }
      }
      const count=Math.ceil(od/.26);
      for(let k=0;k<=count;k++)box(k%4?'#768177':a,x+(r+l)/2,y+(yl+yr)/2+.075,z-od/2+od*k/count,width,.027,.026,'metal',{rz:slope});
      for(const dz of [-od/2,od/2])box(timber,x+(r+l)/2,y+(yl+yr)/2-.07,z+dz,width+.07,.15,.09,'wood',{rz:slope});
    }
  };
  const post=(x,z,y,h,r=.13)=>{
    box(timber,x,y+h/2,z,r,h,r,'wood');
    box(stone,x,y+.09,z,r*1.65,.18,r*1.65,'stone');
    box(timber,x,y+h-.09,z,r*1.7,.14,r*1.7,'wood');
  };
  const windows=(x,y,z,ww=.53,hh=.64,turned=false)=>{
    const t=turned?Math.PI/2:0;
    box(timber,x,y,z,ww+.12,hh+.12,.082,'wood',{ry:t});
    box(glaze,x+(turned?.052:0),y,z+(turned?0:.052),ww,hh,.035,'window',{ry:t});
    box(timber,x+(turned?.08:0),y+hh*.15,z+(turned?0:.08),ww,.035,.032,'wood',{ry:t});
    box(stone,x+(turned?.065:0),y-hh*.5-.056,z+(turned?0:.065),ww+.21,.085,.17,'basic',{ry:t});
    box(timber,x+(turned?.079:0),y,z+(turned?0:.079),.044,hh,.028,'wood',{ry:t});
  };
  function hip(x,y,z,ww,dd,rise,trim=true){
    const tiers=12;
    for(let i=0;i<tiers;i++){
      const t=i/tiers,k=1-t*.82;
      box(i%4?a:new T.Color(a).multiplyScalar(1.21),x,y+rise*t*t,z,(ww+.58)*k,.085,(dd+.58)*k,'clay');
    }
    if(trim)box(timber,x,y-.063,z,ww+.53,.116,dd+.52,'wood');
  }
  function arched(width,height,depth,y=0,shape='arch'){
    const r=width*.30, count=20;
    for(const s of [-1,1]){
      const x=s*(width*.32+.14);
      box(c,x,y+height*.28,0,width*.36,height*.56,depth,shape==='moon'?'plaster':'stone');
      box(stone,x,y+.12,0,width*.39,.23,depth+.14,'stone');
      for(let row=0;row<5;row++)for(let col=0;col<3;col++){
        const xx=x+(col-1)*width*.117;
        for(const side of [-1,1])box((col+row)%3?c:stone,xx,y+.27+row*.235,side*depth*.50,width*.11,.218,.087,'stone');
      }
    }
    for(let i=0;i<count;i++){
      const t=(i+.5)/count*Math.PI;
      const dy=Math.sin(t)*r, dx=Math.cos(t)*r;
      box(i%2?c:stone,dx,y+height*.43+dy,0,(r+.17)*Math.PI/count+.025,.32,depth+.045,'stone',{rz:t-Math.PI*.5});
    }
    if(shape==='moon')hip(0,y+height+.025,0,width,depth,.48);
    else box(stone,0,y+height+.1,0,width+.29,.20,depth+.20);
  }

  if(form==='bridge'){
    const bridgeSurface=o.type.includes('stone')?'stone':'wood';
    const steps=Math.ceil(w/.31);
    for(let i=0;i<steps;i++){
      const x=(i+.5)*w/steps-w/2,y=bridgeRise(x,w);
      box(i%3?c:a,x,y-.10,0,w/steps,.22,d,bridgeSurface);
      for(const z of [-d*.46,d*.46]){
        box(a,x,y+.26,z,w/steps,.096,.12,bridgeSurface);
        if(i%3===0)box(c,x,y+.16,z,.10,.34,.11,bridgeSurface);
      }
    }
    for(const side of [-1,1])box(c,side*w*.42,.06,0,w*.2,.30,d+.12);
    return parts.finish(group);
  }
  if(form==='moon'||form==='arch'){
    arched(w,2.54,d*.35,0,form);
    return parts.finish(group);
  }
  if(form==='pagoda'){
    for(let i=0;i<3;i++){
      const k=1-i*.24,y=i*1.18;
      box(c,0,y+.51,0,w*k*.86,.97,d*k*.86,'wood');
      for(const x of [-1,1])for(const z of [-1,1])post(x*w*k*.43,z*d*k*.43,y,.98);
      windows(0,y+.55,d*k*.447,.47*k,.52*k);
      hip(0,y+1.02,0,w*k,d*k,.65);
    }
    parts.put('trunk','metal','#d2ad74',0,4.06,0,.061,.62,.061);
    return parts.finish(group);
  }
  if(['round','dome','fort','bell','hex'].includes(form)){
    const h=form==='bell'?4.1:form==='fort'?3.55:form==='hex'?2.46:2.06;
    const rx=w*.49,rz=d*.49;
    disc(stone,0,.13,0,rx*1.04,.26,rz*1.04);
    if(form==='hex'){
      for(let i=0;i<6;i++){const t=i*tau/6;post(Math.cos(t)*rx*.84,Math.sin(t)*rz*.84,.15,h-.15);}
      parts.put('cone','clay',a,0,h+.54,0,rx*1.15,1.3,rz*1.15);
    }else{
      disc(c,0,h/2,0,rx,h,rz);
      for(let k=0;k<4;k++)disc(k%2?stone:a,0,.25+k*(h-.37)/3,0,rx*1.025,.088,rz*1.025);
      if(form==='fort'||form==='bell'){
        for(let j=0;j<8;j++)for(let i=0;i<18;i++){
          const t=(i+j%2*.5)*tau/18;
          box((i+2*j)%4?c:stone,Math.sin(t)*rx*.99,.35+j*(h-.4)/8,Math.cos(t)*rz*.99,Math.min(rx,rz)*.30,(h-.4)/8-.045,.092,'stone',{ry:t});
        }
      }
      for(let i=0;i<12;i++){
        const t=i*tau/12;
        if(form==='fort')box(stone,Math.sin(t)*rx,h+.18,Math.cos(t)*rz,.38,.40,.27);
        else if(i%3===0){
          box(timber,Math.sin(t)*rx,h*.56,Math.cos(t)*rz,.42,.52,.08,'wood',{ry:t});
          box(glaze,Math.sin(t)*(rx+.06),h*.57,Math.cos(t)*(rz+.06),.29,.40,.056,'window',{ry:t});
        }
      }
      if(form==='dome'){
        parts.put('dome','metal',a,0,h,0,rx*1.04,rx*.87,rz*1.04);
        box('#536769',0,h+rx*.72,rz*.43,.17,.12,rz*1.14,'metal',{rx:.45});
      }else if(form==='round')parts.put('cone','clay',a,0,h+.66,0,rx*1.17,1.34,rz*1.17);
      else if(form==='bell'){
        for(const x of [-rx*.66,rx*.66])for(const z of [-rz*.66,rz*.66])post(x,z,h,1.0);
        parts.put('trunk','metal','#af956a',0,h+.47,0,.36,.55,.35);
        hip(0,h+1.0,0,w*.83,d*.84,.68);
      }
      box(timber,0,.86,rz*.99,.81,1.57,.11,'wood');
    }
    return parts.finish(group);
  }

  const elevated=['stilt','lookout','treehouse'].includes(form);
  const base=elevated?(form==='lookout'?2.22:1.42):.20;
  const open=['open','hall','gate','glass'].includes(form);
  const h=form==='lodge'?3.3:form==='barn'?2.89:form==='flat'?2.56:form==='gate'?2.9:2.46;
  if(form==='court'){
    for(const z of [-d*.34,d*.34]){
      box(c,0,1.11,z,w,2.22,d*.26,'plaster');
      hip(0,2.21,z,w,d*.28,.72);
      for(const side of [-1,1])for(const x of [-w*.32,0,w*.32]){
        windows(x,1.26,z+side*d*.143,.63,.58);
        post(x+w*.12,z+side*d*.14,.13,2.04,.085);
      }
    }
    for(const x of [-w*.43,w*.43]){box(c,x,1.05,0,w*.16,2.1,d*.55,'plaster');hip(x,2.1,0,w*.16,d*.55,.60);}
    box(stone,0,.06,0,w,.12,d,'stone');
    return parts.finish(group);
  }
  box(stone,0,base-.12,0,w+.18,.23,d+.17,'stone');
  if(open||elevated)for(const side of [-1,1])for(const end of [-1,1]){
    const x=side*w*.48,z=end*d*.48;
    beam(parts,timber,[x,base+h-.62,z],[x-side*.51,base+h-.10,z],.09);
    beam(parts,timber,[x,base+h-.62,z],[x,base+h-.10,z-end*.51],.09);
  }
  if(elevated){
    for(const x of [-w*.40,w*.40])for(const z of [-d*.37,d*.37])post(x,z,0,base,.22);
    if(form==='treehouse')parts.put('trunk','bark','#77543a',-w*.19,base*.6,0,.34,base*1.2,.34);
    for(const x of [-.28,.28])beam(parts,timber,[x,.02,d/2+.91],[x,base,d/2+.04],.10,.11);
    for(let i=1;i<=8;i++)box(c,0,base*i/8,d/2+.94-i*.11,.60,.075,.16,'wood');
  }
  const wallSurface=['log','long','lodge','watermill','barn','row','stilt','lookout','treehouse'].includes(form)?'wood'
    :['stone','chapel'].includes(form)?'stone':'plaster';
  if(!open){
    const wallY=base+h/2;
    box(c,0,wallY,0,w,h,d,wallSurface);
    if(form==='log'){
      for(let y=base+.09;y<base+h;y+=.22){
        for(const z of [-d*.5,d*.5])parts.put('trunk','wood',c,0,y,z,.113,w+.31,.113,0,0,Math.PI/2);
        for(const x of [-w*.5,w*.5])parts.put('trunk','wood',c,x,y+.09,0,.112,d+.34,.112,Math.PI/2);
      }
    }
    if(form==='stone')for(let j=0;j<8;j++)for(let i=0;i<Math.ceil(w/.42);i++){
      const n=Math.ceil(w/.42),x=(i+.5)*w/n-w/2;
      box((i+j)%3===0?stone:c,x,base+.15+j*.31,d/2+.035,w/n-.026,.27,.09,'stone');
    }
    if(['barn','lodge','row','long','stilt','treehouse','lookout'].includes(form)){
      for(let j=0;j<Math.floor(h/.24);j++){
        const y=base+.13+j*.24;
        for(const sign of [-1,1]){
          box(c,sign*w*.5,y,0,.052,.060,d,'wood');
          box(c,0,y,sign*d*.5,w,.060,.052,'wood');
        }
      }
    }
    if(form==='row'){
      for(let i=0;i<3;i++){
        const x=(i-1)*w/3;
        box(timber,x+w/6,base+h/2,d/2+.04,.08,h,.08,'wood');
        box(timber,x,base+.82,d/2+.12,.61,1.64,.16,'wood');
        windows(x,base+h-.61,d/2+.09,.66,.55);
      }
    }else{
      const doorW=Math.min(w*.33,form==='barn'?2.0:1.02);
      box(timber,w*.18,base+.88,d/2+.12,doorW,1.76,.14,'wood');
      box(new T.Color(c).multiplyScalar(.71),w*.18,base+.84,d/2+.20,doorW*.83,1.56,.045,'wood');
      box(stone,w*.18,base+.08,d/2+.32,doorW+.26,.16,.49);
      box('#c7a76e',w*.18+doorW*.29,base+.87,d/2+.24,.066,.082,.053,'metal');
      const windowX=-w*.22, windowW=Math.min(.85,w*.25);
      box(timber,windowX,base+.94,d/2+.19,windowW+.29,.10,.31,'wood');
      for(const side of [-1,1])box(timber,windowX+side*(windowW/2+.13),base+1.39,d/2+.11,.17,.75,.075,'wood');
      windows(-w*.22,base+1.39,d/2+.08,Math.min(.85,w*.25),.77);
      windows(w/2+.09,base+1.43,0,.76,.72,true);
      if(form==='lodge')for(const x of [-w*.24,0,w*.23])windows(x,base+h-.52,d/2+.07,.51,.49);
    }
  }
  for(const x of [-w*.48,w*.48])for(const z of [-d*.48,d*.48])post(x,z,base,h);
  if(form==='glass'){
    const panes=Math.ceil(w/.83);
    for(let i=0;i<=panes;i++){
      const x=-w/2+i*w/panes;
      for(const z of [-d/2,d/2]){
        box('#7b8c73',x,base+h/2,z,.058,h,.058);
        if(i<panes)box('#a8c3ae',x+w/panes/2,base+h*.57,z,w/panes-.067,h*.74,.036,'window');
      }
    }
    for(const z of [-d/2,d/2])box('#748775',0,base+h*.92,z,w,.088,.085);
  }
  const roofY=base+h;
  if(['adobe','flat'].includes(form)){
    box(a,0,roofY+.09,0,w+.52,.24,d+.48,'stone');
    for(const side of [-1,1]){
      box(c,side*(w*.5+.12),roofY+.30,0,.16,.24,d+.28,'plaster');
      box(c,0,roofY+.30,side*(d*.5+.10),w+.31,.24,.16,'plaster');
    }
    if(form==='adobe')for(const x of [-w*.43,-w*.23,0,w*.23,w*.43])box(timber,x,roofY-.24,d/2+.11,.16,.15,.53,'wood');
    else for(const x of [-w*.29,0,w*.30])windows(x,base+1.39,d/2+.22,w*.24,1.07);
  }else if(['stilt','hall','gate'].includes(form))hip(0,roofY,0,w,d,1.03);
  else if(form==='saw'){
    for(let i=0;i<4;i++){
      const x=(i-1.5)*w/4;
      box(a,x,roofY+.29,0,w*.31,.15,d+.34,'metal',{rz:.37});
      box('#a4c0b4',x+w*.11,roofY+.28,0,.045,.54,d+.14,'window');
    }
  }else{
    const rise=form==='barn'?1.63:form==='glass'?1.18:.91;
    if(!open)for(let j=0;j<Math.floor(rise/.11);j++)box(c,0,roofY+j*.11+.044,0,w*(1-j*.11/rise),.114,d,wallSurface);
    roof(0,0,roofY,w,d,rise,form==='barn'?'barn':form==='glass'?'glass':'gable');
  }
  if(['log','lodge','long','stone','row'].includes(form)){
    const x=-w*.22,z=d/2+.24;
    box(timber,x,base+.81,z,.94,.22,.34,'wood');
    box('#554938',x,base+.93,z,.83,.035,.25);
    for(let j=0;j<9;j++){
      const xx=x+(j-4)*.082, yy=base+.99+Math.sin(j*2.3)*.046;
      parts.put('leaf','foliage','#668652',xx,yy,z,.071,.06,.095,.31,j);
      if(j%2===0)parts.put('oval','basic',j%4?'#dcaf8b':'#c98577',xx,yy+.056,z,.041,.043,.044);
    }
  }
  if(['barn','open','watermill','market'].includes(form)){
    const x=-w*.35,z=open?d*.41:d*.5+.24;
    for(let j=0;j<2;j++){
      const xx=x+j*.49;
      parts.put('disc','wood','#987351',xx,base+.30,z,.22,.59,.22);
      for(const height of [.10,.47])parts.put('disc','metal','#62645b',xx,base+height,z,.228,.044,.228);
    }
  }
  if(form==='chapel'){
    box(c,0,3.41,d*.38,w*.30,2.35,d*.30,'stone');
    parts.put('cone','clay',a,0,5.29,d*.38,w*.21,1.62,d*.24);
    windows(0,3.8,d*.55,.37,.60);
  }
  if(form==='mill'||form==='watermill'){
    const mill=form==='mill', x=mill?0:w*.57, y=mill?roofY+.30:1.14,z=d/2+.28;
    const wheel=new T.Group(), spokes=batch(kit);
    if(!mill)parts.put('disc','wood','#8e6c4c',x,y,z,1.03,.18,1.03,Math.PI/2);
    const n=mill?4:12;
    for(let i=0;i<n;i++){
      const t=i*tau/n,r=mill?1.31:.72;
      spokes.box(mill?'#d8bd90':timber,Math.sin(t)*r,Math.cos(t)*r,0,mill?.38:.13,mill?1.43:.68,.11,{surface:'wood',rz:-t});
    }
    spokes.finish(wheel);
    wheel.position.set(x,y,z+.12);
    wheel.userData.spin=mill?.54:.71;
    group.add(wheel);
  }
  return parts.finish(group);
}

export function buildPlant(kit,o,def,season){
  const b=batch(kit),random=randFrom(def.id+o.id);
  const {form,color,accent}=def,s=o.w;
  const crown=season==='winter'?'#acb8a3':color;
  const leaf=(hex,x,y,z,w,h,d,ry=0)=>{
    const blade=h<Math.max(w,d)*.48;
    b.put(blade?'leaf':'rock',blade?'foliage':'basic',hex,x,y,z,w,h,d,0,ry);
  };
  const stem=(x,y,z,w,h,rz=0)=>b.put('trunk','basic','#729057',x,y,z,w,h,w,0,0,rz);
  if(['conifer','spire','column','umbrella','broad','birch','weeping','blossom','palm'].includes(form)){
    const tall=['spire','column','palm'].includes(form);
    const h=s*(tall?2.95:2.27);
    const bark=form==='birch'?'#d4d0b8':'#796049';
    b.put('trunk','bark',bark,0,h*.43,0,s*.069,h*.88,s*.069);
    // Tapered buttress roots and fine lateral branches break the straight trunk silhouette.
    for(let j=0;j<5;j++){
      const t=j*tau/5+.3, end=[Math.sin(t)*s*.22,s*.025,Math.cos(t)*s*.22];
      beam(b,bark,[0,h*.10,0],end,s*.047,s*.052,'wood');
    }
    if(form==='birch')for(let i=1;i<8;i++)b.box('#777264',(i%2-.5)*s*.10,h*i/14,s*.052,s*.072,.032,s*.027);
    if(form==='conifer'||form==='spire'){
      for(let i=0;i<7;i++){
        const k=1-i/8,r=h*k*(form==='spire'?.145:.22);
        for(let j=0;j<6;j++){
          const angle=j*tau/6+i*.63,reach=r*.77;
          b.put('fir','fir',j%3?crown:accent,Math.sin(angle)*reach,h*(.24+i*.106),Math.cos(angle)*reach,r*.49,h*.14,r*.49,.12,angle);
        }
        b.put('fir','fir',i%2?accent:crown,0,h*(.28+i*.106),0,r,h*.28,r,0,i*.39);
      }
    }else if(form==='palm'){
      for(let i=0;i<8;i++){
        const a=i*tau/8;
        for(let j=1;j<=4;j++){
          const r=j*s*.153;
          for(const side of [-1,1]){
            const dx=Math.sin(a)*r+side*Math.cos(a)*s*.085, dz=Math.cos(a)*r-side*Math.sin(a)*s*.085;
            leaf(crown,dx,h*(.92-.016*j*j)-s*.06,dz,s*.045,s*.025,s*.18,a+side*.8);
          }
          leaf(i%2?crown:accent,Math.sin(a)*r,h*(.92-.016*j*j),Math.cos(a)*r,s*.085,s*.033,s*.29,a);
        }
      }
    }else{
      const rings=form==='column'?12:10;
      for(let i=0;i<rings;i++){
        const a=i*2.399,r=h*(form==='column'?.085:form==='umbrella'?.26:.22)*(.46+random()*.54);
        const x=Math.cos(a)*r,z=Math.sin(a)*r,y=h*(form==='column'?.40+i*.051:.77+random()*.16);
        const k=h*(form==='column'?.115:.137);
        if(i<6)beam(b,bark,[0,h*.44,0],[x,y,z],s*.055);
        leaf(i%4===0?accent:crown,x,y,z,k*(form==='umbrella'?1.31:1),k*(form==='weeping'?1.54:form==='umbrella'?.57:1.03),k,a);
        for(let j=0;j<5;j++){
          const angle=j*2.399+i, tx=x+Math.cos(angle)*k*.89,tz=z+Math.sin(angle)*k*.89;
          const ty=y+k*(.14+j*.10);
          if(j<2)beam(b,bark,[x*.64,y-h*.12,z*.64],[tx,ty,tz],s*.025,s*.022,'wood');
          leaf(j%3?crown:accent,tx,ty,tz,k*.59,k*(form==='column'?.71:.42),k*.55,angle);
          for(let twig=0;twig<3;twig++){
            const u=angle+twig*2.1;
            b.put('leaf','foliage',twig===0?accent:crown,tx+k*.44*Math.sin(u),ty+k*.22,tz+k*.44*Math.cos(u),k*.25,k*.17,k*.40,.28,u);
          }
        }
        if(form==='weeping')leaf(crown,x,y-k*.99,z,k*.40,k*1.18,k*.42,a);
      }
    }
  }else if(form==='bamboo'||form==='cactus'){
    const n=form==='bamboo'?9:3;
    for(let i=0;i<n;i++){
      const a=i*2.399,r=i?s*(.12+random()*.28):0,h=s*(.74+random()*1.20);
      const x=Math.sin(a)*r,z=Math.cos(a)*r;
      if(form==='cactus'){
        for(let j=0;j<8;j++){
          const t=j*tau/8;
          b.put('trunk','basic',j%2?color:accent,x+s*.083*Math.sin(t),h*.49,z+s*.082*Math.cos(t),s*.022,h*.89,s*.023);
        }
        const side=i%2?1:-1;
        beam(b,color,[x,h*.44,z],[x+side*s*.22,h*.54,z],s*.082,s*.086,'basic');
        b.put('oval','basic',color,x+side*s*.22,h*.63,z,s*.068,h*.15,s*.064);
      }
      b.put('trunk','basic',color,x,h*.50,z,s*(form==='cactus'?.11:.027),h,s*(form==='cactus'?.10:.028),0,a,.065);
      if(form==='bamboo')for(let j=1;j<6;j++){
        b.put('disc','basic',accent,x,h*j/6,z,s*.034,.026,s*.035);
        if(j>2)leaf(color,x+s*.095,h*j/6,z+s*.09,s*.14,s*.029,s*.07,a);
      }
    }
  }else if(['shrub','berry','cluster'].includes(form)){
    for(let i=0;i<9;i++){
      const a=i*2.399,r=s*(.10+random()*.30),x=Math.sin(a)*r,z=Math.cos(a)*r,y=s*(.22+random()*.26);
      leaf(crown,x,y,z,s*.27,s*.25,s*.26,a);
      for(let j=0;j<7;j++){
        const t=j*tau/7+i,xx=x+Math.sin(t)*s*.21,zz=z+Math.cos(t)*s*.21;
        leaf(crown,xx,y+s*.12,zz,s*.093,s*.037,s*.13,t);
        if(form!=='shrub')b.put('oval','basic',accent,xx,y+s*.185,zz,s*.04,s*.052,s*.042);
      }
      if(form!=='shrub')leaf(accent,x,y+s*.20,z,s*(form==='berry'?.054:.145),s*.11,s*.13,a);
    }
  }else if(form==='fern'||form==='agave'){
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      for(let j=1;j<=5;j++){
        const r=j*s*.083;
        if(form==='fern')for(const side of [-1,1]){
          const reach=s*(.12-j*.016);
          leaf(j%2?accent:color,Math.sin(a)*r+side*Math.cos(a)*reach*.6,s*(.08+j*.08-j*j*.009),Math.cos(a)*r-side*Math.sin(a)*reach*.6,s*.028,s*.018,reach,a+side*.94);
        }
        leaf(j%2?color:accent,Math.sin(a)*r,s*(.08+j*.08-j*j*.009),Math.cos(a)*r,s*.07*(1.2-j*.12),s*.03,s*.12,a);
      }
    }
  }else if(form==='lily'){
    for(let i=0;i<4;i++){
      const x=Math.sin(i*2.399)*s*.29,z=Math.cos(i*2.399)*s*.29;
      b.put('disc','basic',color,x,.024,z,s*.22,.025,s*.18,0,i);
      if(i%2===0)for(let j=0;j<5;j++)leaf(accent,x+Math.cos(j*tau/5)*s*.06,s*.105,z+Math.sin(j*tau/5)*s*.06,s*.058,s*.05,s*.058,j);
    }
  }else{
    const n=form==='sunflower'?4:7;
    for(let i=0;i<n;i++){
      const a=i*2.399,r=s*(.13+random()*.32),x=Math.sin(a)*r,z=Math.cos(a)*r;
      const h=s*(form==='fungus'?.22+random()*.31:form==='reed'?.62+random()*.54:.34+random()*.41);
      if(form==='fungus'){
        b.put('trunk','basic',color,x,h/2,z,s*.057,h,s*.057);
        for(let j=0;j<6;j++){
          const t=j*2.399;
          b.put('oval','basic','#dfc495',x+Math.cos(t)*s*.098,h*1.13,z+Math.sin(t)*s*.098,s*.018,s*.012,s*.021);
        }
        b.put('dome','basic',accent,x,h*.81,z,s*.155,h*.44,s*.155);
      }else{
        stem(x,h/2,z,s*.023,h,.07);
        leaf(color,x+s*.073,h*.38,z,s*.13,s*.025,s*.044,a);
        leaf(color,x-s*.054,h*.62,z+s*.026,s*.09,s*.023,s*.035,a+1.4);
        if(form==='spike')for(let j=0;j<9;j++){
          const t=j*2.399;
          b.put('oval','basic',accent,x+Math.cos(t)*s*.049,h*(.82+j*.048),z+Math.sin(t)*s*.049,s*.048,s*.045,s*.037);
        }
        if(form==='reed'||form==='spike')b.put('trunk','basic',accent,x,h,z,s*.041,h*.37,s*.041,0,0,.07);
        else if(form==='sunflower'){
          b.put('disc','basic',accent,x,h,z,s*.139,s*.049,s*.139,Math.PI/2);
          for(let j=0;j<13;j++){
            const t=j*tau/13;
            b.put('oval','basic',accent,x+Math.sin(t)*s*.13,h+Math.cos(t)*s*.13,z+s*.021,s*.039,s*.065,s*.018,0,0,-t);
          }
          b.put('disc','basic','#926b48',x,h,z+s*.028,s*.073,s*.027,s*.073,Math.PI/2);
        }else{
          for(let j=0;j<5;j++)leaf(accent,x+Math.sin(j*tau/5)*s*.06,h+(form==='cup'?.042:0),z+Math.cos(j*tau/5)*s*.06,s*.055,s*(form==='cup'?.075:.032),s*.059,j);
          leaf('#d6b763',x,h+.018,z,s*.044,s*.037,s*.044);
        }
      }
    }
  }
  return b.finish(new T.Group());
}

export function buildDecor(kit,o,def){
  const b=batch(kit),s=o.w,{form,color:c,accent:a}=def;
  const box=(shade,x,y,z,w,h,d)=>b.box(shade,x,y,z,w,h,d,{surface:'wood'});
  if(form==='shore-stones'){
    const sx=o.w/2.6,sz=o.d/1.55,sy=Math.sqrt(sx*sz);
    for(const [x,z,rx,rz,h] of [[-.55,.24,.56,.38,.25],[.13,-.26,.60,.39,.19],[.73,-.12,.44,.34,.21],[-.92,-.28,.29,.23,.14],[.38,.40,.33,.23,.12]]){
      b.put('rock','stone',c,x*sx,h*sy*.5,z*sz,rx*sx,h*sy*.54,rz*sz,0,.15);
    }
    const branch=(x,y,z)=>[x*sx,y*sy,z*sz];
    beam(b,a,branch(-.67,.15,-.25),branch(.12,.35,-.08),.11*sx);
    beam(b,a,branch(.12,.35,-.08),branch(.70,.68,-.01),.073*sx);
    beam(b,a,branch(.70,.68,-.01),branch(1.02,.76,.12),.040*sx);
  }else if(form==='well'){
    for(let i=0;i<12;i++){
      const t=i*tau/12;
      b.box(i%2?c:'#b5ad99',Math.sin(t)*s*.36,s*.21,Math.cos(t)*s*.36,s*.23,s*.46,s*.17,{ry:t,surface:'stone'});
    }
    for(const x of [-s*.35,s*.35])box(a,x,s*.78,0,s*.085,s*.88,s*.091);
    b.put('disc','wood',c,0,s*.93,0,s*.065,s*.78,s*.065,0,0,Math.PI/2);
    b.put('disc','basic','#9c815a',0,s*.69,0,s*.013,s*.46,s*.013);
    b.put('trunk','metal','#7f8c85',0,s*.48,0,s*.085,s*.13,s*.085);
    box(a,0,s*1.24,0,s*.86,s*.10,s*.54);
    b.put('disc','basic','#536d64',0,s*.052,0,s*.27,.026,s*.27);
  }else if(form==='bench'){
    for(const x of [-s*.41,s*.41])for(const z of [-s*.16,s*.16])box(a,x,s*.19,z,s*.087,s*.39,s*.09);
    for(let i=-1;i<=1;i++)box(c,0,s*.42,i*s*.13,s,s*.067,s*.112);
    for(const side of [-1,1]){
      box(a,side*s*.40,s*.58,-s*.19,s*.065,s*.53,s*.06);
      box(c,side*s*.42,s*.57,0,s*.085,s*.054,s*.43);
      box(a,side*s*.42,s*.49,s*.15,s*.04,s*.18,s*.04);
    }
    for(let j=0;j<2;j++)box(c,0,s*(.61+j*.15),-s*.19,s,s*.11,s*.065);
  }else if(form==='pergola'){
    for(const x of [-s*.41,s*.41])for(const z of [-s*.41,s*.41])box(c,x,s*.65,z,s*.076,s*1.30,s*.078);
    for(let i=-2;i<=2;i++)box(c,i*s*.21,s*1.32,0,s*.068,s*.083,s*1.07);
    for(let i=0;i<26;i++){
      const x=s*(i/25-.5),z=s*(.29+.10*Math.sin(i*.42));
      b.put('rock','basic',i%3?'#709061':'#94a46e',x,s*(1.39+.045*Math.sin(i)),z,s*.09,s*.053,s*.095,0,i);
      if(i%4===0)b.put('oval','basic','#ac91ae',x,s*1.29,z,s*.038,s*.12,s*.038);
    }
    for(let i=-2;i<=2;i++)box(a,0,s*1.39,i*s*.20,s*1.06,s*.046,s*.062);
  }else if(traversalTypes[o.type]){
    const spec=traversalTypes[o.type];
    for(const tile of traversalBoxes(o)){
      const h=tile.top-tile.bottom;
      b.box(c,tile.x,(tile.top+tile.bottom)/2,tile.z,tile.w,h,tile.d,{surface:spec.kind==='wood'?'wood':'stone'});
      if(spec.kind==='stairs')for(const side of [-1,1]){
        b.box(a,side*(tile.w*.5-.10),tile.top-.04,tile.z,.16,.08,tile.d-.018);
      }
      if(spec.kind==='wood')for(const side of [-1,1])for(const end of [-1,1]){
        b.put('disc','metal','#695d49',side*(tile.w*.5-.12),tile.top+.003,tile.z+end*(tile.d*.5-.13),.032,.009,.032);
      }
      // Coping/plank surface stays inside the shared collision envelope.
      b.box(a,tile.x,tile.top-.025,tile.z,tile.w,.05,tile.d,{surface:spec.kind==='wood'?'wood':'stone'});
      if(spec.kind==='wood')for(let x=-tile.w/2+.24;x<tile.w/2;x+=.32)box(c,x,tile.top+.001,tile.z,.012,.003,tile.d-.06);
      else if(spec.kind==='wall'||spec.kind==='stone'){
        for(let y=.19;y<h-.08;y+=.22)box(a,0,y,tile.z+tile.d/2+.001,tile.w,.012,.003);
        for(let x=-tile.w/2+.35;x<tile.w/2;x+=.44)box(a,x,h/2,tile.z+tile.d/2+.002,.012,h-.08,.003);
      }
    }
  }else if(form==='wall'){
    for(let j=0;j<3;j++)for(let i=0;i<4;i++)b.box(i%2?a:c,(i-1.5+j*.09)*s*.27,s*(.09+j*.15),0,s*.25,s*.143,s*.31,{surface:'stone'});
  }else if(form==='monolith'){
    b.put('rock','stone',c,0,s*.52,0,s*.32,s*.69,s*.24,.04,.51,.08);
    b.put('rock','stone',a,-s*.18,s*.16,s*.11,s*.32,s*.22,s*.28,0,1.2);
  }else if(form==='logs'){
    for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){
      const x=(i-(3-j)/2)*s*.20;
      b.put('disc','wood',c,x,s*(.10+j*.17),0,s*.106,s*.85,s*.106,Math.PI/2);
      b.put('disc','basic',a,x,s*(.10+j*.17),s*.437,s*.075,.019,s*.075,Math.PI/2);
    }
  }else if(form==='sign'||form==='nest'){
    box(c,0,s*.71,0,s*.089,s*1.42,s*.090);
    box(a,0,s*1.21,.038,form==='nest'?s*.41:s*.90,s*.33,s*.08);
    if(form==='sign')for(const k of [-1,1])b.put('oval','metal','#5f5b4b',k*s*.31,s*1.21,.038+s*.044,s*.017,s*.017,s*.01);
    if(form==='nest'){
      box(c,0,s*1.18,-s*.085,s*.41,s*.30,s*.29);
      box('#5d5745',0,s*1.23,s*.086,s*.095,s*.09,s*.019);
      box(c,0,s*1.105,s*.12,s*.045,s*.04,s*.14);
      box(a,0,s*1.39,-s*.043,s*.52,s*.09,s*.42);
    }
  }else{
    box(c,0,s*.30,0,s*.83,s*.60,s*.74);
    for(const side of [-1,1]){
      for(let j=-2;j<=2;j++)box(j%2?c:a,j*s*.15,s*.29,side*s*.373,s*.14,s*.53,s*.025);
      beam(b,a,[-s*.35,s*.08,side*s*.39],[s*.35,s*.54,side*s*.39],s*.04,s*.072);
      for(const x of [-s*.36,s*.36])for(const y of [s*.09,s*.50])b.put('oval','metal','#625d4e',x,y,side*s*.414,s*.021,s*.021,s*.014);
    }
    for(const x of [-s*.36,s*.36])box(a,x,s*.31,s*.378,s*.085,s*.62,s*.045);
    for(const y of [s*.08,s*.51])box(a,0,y,s*.38,s*.86,s*.077,s*.045);
  }
  return b.finish(new T.Group());
}
