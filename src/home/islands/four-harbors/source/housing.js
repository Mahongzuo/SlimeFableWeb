// Width and depth describe the complete plan before eaves. All dimensions are metres.
// Each row specifies the street name, footprint, storeys, arrangement, roof and characteristic fitting.
const HOME_BOOK=[
  [
    ['石匠小屋',6.6,7.8,1,'hall','gable','chimney'],
    ['钟匠街楼',6.8,10,3,'jetty','gable','oriel'],
    ['双山墙染坊',14.2,9.8,2,'twins','gable','shutters'],
    ['带塔商宅',13.8,12,2,'ell','hip','turret'],
    ['阁楼书商宅',9.3,12,2,'hall','gambrel','dormers'],
    ['拱廊客舍',16.8,11,2,'hall','hip','arcade'],
    ['后院面包坊',13,12,1,'court','gable','oven'],
    ['坡顶织工房',8.2,12.7,2,'lean','gable','bracing'],
    ['花园管事宅',15,13.5,2,'return','hip','oriel'],
    ['制桶作坊',10.4,11.3,1,'wing','gambrel','hoist']
  ],[
    ['白灰小院',8.4,9,1,'hall','terrace','screens'],
    ['风塔宅',12,11.4,2,'ell','terrace','windtower'],
    ['双穹客舍',16,11,1,'twins','cupola','arcade'],
    ['香料商庭院',15.6,14.3,2,'court','terrace','iwan'],
    ['木格窗楼',8.5,10,3,'jetty','terrace','oriel'],
    ['桶拱窑房',8.8,12.9,1,'hall','vault','kiln'],
    ['遮廊茶舍',13.7,10,1,'return','terrace','pergola'],
    ['露台染坊',14.5,11.7,2,'step','terrace','shade'],
    ['水商角宅',10.4,10.8,2,'wing','cupola','screens'],
    ['沿街会客宅',17.4,12.6,2,'lean','vault','arcade']
  ],[
    ['陶匠瓦舍',6.4,8.4,1,'hall','hip','kiln'],
    ['长廊织坊',14.5,9,1,'hall','ridge','thinnai'],
    ['石雕师宅',11.5,12,2,'ell','terrace','corbels'],
    ['花商双宅',15.4,10.4,2,'twins','hip','flowerstall'],
    ['庭院商邸',17.5,14,2,'court','ridge','thinnai'],
    ['梯台客舍',13.2,12,3,'step','terrace','jali'],
    ['铜器工坊',11,12.4,1,'wing','ridge','pots'],
    ['蓄水台宅',9.4,10,2,'lean','terrace','waterstore'],
    ['挑楼画师宅',8.4,10.4,2,'jetty','hip','jali'],
    ['谷商侧院',15.2,13,2,'return','ridge','loft']
  ],[
    ['茶农小舍',7.2,8.5,1,'hall','eastHip','tea'],
    ['马头墙书宅',10.4,11.8,2,'hall','ridge','steppedWall'],
    ['双脊绣坊',14.8,10,2,'twins','ridge','lattice'],
    ['药铺骑楼',8.1,11.6,3,'jetty','eastHip','herbs'],
    ['三合茶院',17.2,14.5,1,'court','eastHip','moon'],
    ['角楼客栈',16.4,12,2,'ell','eastHip','lanterns'],
    ['山墙竹院',12,10.5,1,'lean','ridge','bamboo'],
    ['错落藏书楼',13.4,12.6,3,'step','eastHip','balcony'],
    ['双进纸坊',10,13.9,2,'wing','ridge','drying'],
    ['临街花厅宅',15.7,11,2,'return','eastHip','gallery']
  ]
];
const HOME_STYLE=[
  {wall:M.PLASTER,stone:STONE,roof:LEAD,trim:M.WOOD},
  {wall:CHALK,stone:STONE,roof:TILE,trim:LAPIS},
  {wall:SAND,stone:GRANITE,roof:GRANITE,trim:M.WOOD},
  {wall:M.LIME,stone:CHALK,roof:SMOKED_TILE,trim:M.WOOD}
];
const HOME_FINISH=[
  [[.91,.76,.56],[.72,.71,.68],[.87,.62,.47],[.65,.73,.65]],
  [[.92,.83,.66],[.76,.64,.49],[.71,.76,.67],[.91,.78,.63]],
  [[.85,.53,.37],[.89,.72,.43],[.79,.64,.53],[.70,.75,.65]],
  [[.89,.87,.79],[.72,.73,.68],[.84,.80,.68],[.73,.77,.77]]
];
const CLAY_TILE=87;
function homeStyle(id,variant){
  const base=HOME_STYLE[id];
  const wall=id===0||variant%3!==0?M.PLASTER:base.wall;
  const roofs=[[LEAD,LEAD,CLAY_TILE,LEAD],[LEAD,TILE,CLAY_TILE,TILE],
    [CLAY_TILE,CLAY_TILE,LEAD,GRANITE],[SMOKED_TILE,LEAD,SMOKED_TILE,LEAD]];
  return {...base,wall,roof:roofs[id][variant%4]};
}
function homeRooms(spec){
  const [,w,d,n,plan]=spec;
  // Rows run parallel to the street. First volume always contains the main entrance.
  const room=(x,z,width,depth,floors,y=0)=>({x,z,w:width,d:depth,n:floors,y});
  switch(plan){
    case 'twins':return [room(-w*.255,.4,w*.49,d-.8,n),room(w*.255,-.7,w*.49,d-1.4,max(1,n-1))];
    case 'court':return [room(0,-d*.31,w,d*.38,n),...[-1,1].map(s=>room(s*w*.355,d*.19,w*.29,d*.60,1))];
    case 'ell':case 'return':{
      const hand=plan==='ell'?1:-1;
      return [room(-hand*w*.19,-d*.12,w*.62,d*.76,n),room(hand*w*.31,d*.13,w*.38,d*.74,plan==='ell'?max(1,n-1):1)];
    }
    case 'wing':case 'lean':return [room(-w*.16,0,w*.68,d,n),room(w*.34,-d*.14,w*.32,d*.69,1)];
    case 'step':return [room(0,0,w,d,1),room(-w*.15,-d*.11,w*.61,d*.68,n-1,3.5)];
    case 'jetty':return [room(0,-.35,w-.7,d-.7,1),room(0,0,w,d,n-1,3.5)];
    default:return [room(0,0,w,d,n)];
  }
}
function houseRoof(b,r,form,style,id){
  const {x,z,w,d}=r,y=r.y+r.n*3.5, W=w/2+.61,D=d/2+.63;
  const roof=style.roof,h=min(4.6,w*(id===0?.44:.28));
  if(form==='terrace'||form==='cupola'){
    b.box(x,y,z,2*W,.25,2*D,style.stone);
    for(const s of [-1,1]){
      b.box(x,y+.25,z+s*(D-.30),2*W-.4,.56,.28,style.wall);
      b.box(x+s*(W-.30),y+.25,z,.28,.56,2*D-.85,style.wall);
    }
    if(form==='cupola'){
      const rad=min(W,D)*.75;
      b.lat(x,y+.25,z,[[rad,0],[rad,.48],[rad+.12,.63]],style.stone,20);
      b.dome(x,y+.88,z,rad,rad*.68,roof);
    }
    return;
  }
  // Close the overhang down to the wall plate. A view from below sees the soffit
  // and fascia, including the raised corners of an upturned eave.
  const curvedEave=form==='eastHip', soffit=y-.18;
  const corners=[[-W,-D],[W,-D],[W,D],[-W,D]];
  b.m.mat=style.trim;
  b.m.poly(corners.map(([u,v])=>[x+u,soffit,z+v]),[0,-1,0]);
  for(let face=0;face<4;face++){
    const [u,v]=corners[face],[U,V]=corners[(face+1)%4];
    const count=curvedEave&&v===V?8:curvedEave?2:1;
    const edge=t=>{
      const X=mix(u,U,t),Z=mix(v,V,t);
      const lift=curvedEave?.8*(v===V?abs(X/W)**5:abs(Z/D)):0;
      return [x+X,y+lift,z+Z];
    };
    for(let i=0;i<count;i++){
      const a=edge(i/count),c=edge((i+1)/count);
      b.m.poly([[a[0],soffit,a[2]],[c[0],soffit,c[2]],c,a],[V-v,0,u-U]);
    }
  }
  b.shapes.push({x,z,hx:W,hz:D,bottom:soffit,top:y});
  if(form==='gable'){b.gable(x,y,z,2*W,h,2*D,roof);return;}
  // Transverse ridges and hip ends turn the roof towards the street. Front and back
  // slopes use multiple courses for a concave Chinese eave or a broken mansard profile.
  const barrel=form==='vault',broken=form==='gambrel',curved=form==='eastHip';
  const hip=form==='hip'||curved, inset=hip?min(W*.63,D*.70):0;
  const rings=barrel?10:curved?5:broken?2:1;
  const top=(t)=>barrel?h*sin(t*PI/2):curved?h*(.34*t+.66*t*t):broken?h*(t<=.5?t*1.62:.81+.38*(t-.5)):h*t;
  const pt=(s,u,t)=>[x+u*(W-inset*t),y+top(t)+(curved?.80*abs(u)**5*(1-t)**2:0),z+s*D*(1-t)];
  for(const s of [-1,1]){
    for(let j=0;j<rings;j++)for(let i=0;i<(curved?8:1);i++){
      const n=curved?8:1,u=-1+2*i/n,v=u+2/n,t=j/rings,T=(j+1)/rings;
      const a=pt(s,u,t),c=pt(s,v,t),g=pt(s,v,T),f=pt(s,u,T);
      const N=vcross(c.map((q,k)=>q-a[k]),f.map((q,k)=>q-a[k]));
      if(N[1]<0)for(let k=0;k<3;k++)N[k]*=-1;
      b.m.mat=roof;b.m.poly([a,c,g,f],N);
    }
    const edge=Array.from({length:curved?13:2},(_,i)=>pt(s,curved?i/6-1:i*2-1,0));
    b.line(edge,.12,curved?LEAD:style.trim);
    if(!b.far && (curved||id===2)){
      for(let col=1;col<2*W/.64;col++){
        const u=-1+col*.64/W;
        b.line(Array.from({length:6},(_,j)=>{const P=pt(s,u,j/5);P[1]+=.04;return P;}),.065,roof);
      }
    }
    for(const end of [-1,1])for(let j=0;j<rings;j++){
      const t=j/rings,T=(j+1)/rings,a=pt(s,end,t),c=pt(s,end,T);
      const ridgePoint=v=>[x+end*(W-inset*v),y+top(v),z];
      b.m.mat=hip?roof:style.wall;b.m.poly([a,c,ridgePoint(T),ridgePoint(t)],hip?[end*h,inset,0]:[end,0,0]);
    }
  }
  b.rod([x-W+inset,y+h,z],[x+W-inset,y+h,z],curved?.20:.12,curved?LEAD:style.trim);
  b.shapes.push({x,z,hx:W,hz:D,roof:(u,v)=>y+top(clamp(min(1-abs(v)/D,inset?(W-abs(u))/inset:1),0,1)),lip:.16});
}


const HOME_WINDOW={height:1.42,sillOverhang:.14,headHeight:.13};
function frontWindows(width,doorWidth,shutters){
  const bays=max(2,round(width/2.9)),typical=min(1.54,width/bays*.57);
  const trim=HOME_WINDOW.sillOverhang+(shutters?.38:0),wallEnd=width/2-.25;
  const jamb=doorWidth?doorWidth/2+.28:0;
  const windows=[];
  for(let j=0;j<bays;j++){
    const axis=((j+.5)/bays-.5)*width;
    if(doorWidth && abs(axis)<.01)continue;
    // Fit the complete dressed window between the jamb and the post on narrow fronts.
    const pane=doorWidth?min(typical,wallEnd-jamb-2*trim):typical;
    if(pane<.64)continue;
    const halfFrame=pane/2+trim;
    const u=doorWidth?Math.sign(axis)*clamp(abs(axis),jamb+halfFrame,wallEnd-halfFrame):axis;
    windows.push({u,pane,halfFrame});
  }
  return windows;
}
// A shouldered timber meets the corner post and the underside of the storey rail.
// Use the full width of the sill and shutters when measuring the available wall.
function cornerKnees(b,r,fy,front,windows,doorWidth){
  const wall=r.w/2,post=wall-.23,rail=3.20;
  for(const hand of [-1,1]){
    let clearTo=doorWidth?doorWidth/2+.19:0;
    for(const win of windows)clearTo=max(clearTo,hand*win.u+win.halfFrame);
    const spare=post-clearTo-.10;
    const beside=spare>=.74;
    const reach=beside?min(1.16,spare):min(1.14,post-(doorWidth?doorWidth/2+.28:0));
    if(reach<.42)continue;
    const base=beside?rail-min(1.48,reach*1.35):.91+HOME_WINDOW.height+HOME_WINDOW.headHeight+.13;
    const profile=[[0,base],[0,base+.24],[reach-.19,rail],[reach,rail]];
    const point=(i,z)=>[r.x+hand*(post-profile[i][0]),fy+profile[i][1],front+z];
    b.m.mat=M.WOOD;
    for(const [z,n] of [[.13,-1],[.29,1]])b.m.poly(profile.map((_,i)=>point(i,z)),[0,0,n]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4,a=profile[i],c=profile[j];
      b.m.poly([point(i,.13),point(j,.13),point(j,.29),point(i,.29)],[hand*(c[1]-a[1]),c[0]-a[0],0]);
    }
  }
}
function homeWindow(b,id,x,y,z,width,side=0){
  const style=HOME_STYLE[id],height=HOME_WINDOW.height;
  const part=(u,v,out,w,h,d,mat)=>b.box(x+(side?side*out:u),y+v,z+(side?u:out),side?d:w,h,side?w:d,mat,false);
  part(0,0,.06,width,height,.14,M.WINDOW);
  part(0,-.13,.12,width+2*HOME_WINDOW.sillOverhang,.14,.39,style.stone);
  part(0,height,.10,width+.19,HOME_WINDOW.headHeight,.32,style.trim);
  const bars=b.far?1:id===1||id===3?3:1;
  for(let j=0;j<bars;j++)part(((j+.5)/bars-.5)*width,.01,.17,.064,height,.09,style.trim);
  if(!b.far)part(0,height*.58,.19,width,.07,.08,style.trim);
}
function houseRoom(b,id,spec,r,index,style){
  const {x,z,w,d,n,y}=r,h=n*3.5,front=z+d/2;
  const gap=min(2.14,w*.38),doorHeight=2.65;
  b.box(x,y,z-d/2,w,h,.34,style.wall);
  for(const s of [-1,1]){
    b.box(x+s*(w/2-.16),y,z,.32,h,d-.32,style.wall);
    b.box(x+s*(w+gap)/4,y,front,(w-gap)/2,h,.34,style.wall);
    if(!y){
      const jambOutside=gap/2+.175,skirtWidth=w/2-jambOutside;
      b.box(x+s*(jambOutside+skirtWidth/2),0,front+.06,skirtWidth,.40,.46,style.stone);
    }
  }
  b.box(x,y+doorHeight,front,gap,h-doorHeight,.34,style.wall);
  for(const s of [-1,1])b.box(x+s*(gap/2+.08),y,front+.13,.19,doorHeight,.31,style.trim);
  for(const hand of [-1,1]){
    // Open timber leaves turn into the thickness of the entrance.
    b.box(x+hand*(gap/2-.10),y+.04,front-.63,.13,doorHeight-.12,.98,M.WOOD);
    if(!b.far)for(const strap of [.57,1.91])b.box(x+hand*(gap/2-.17),y+strap,front-.63,.038,.078,.88,BRONZE,false);
  }
  b.box(x,y+doorHeight,front+.13,gap+.35,.22,.31,style.trim);
  b.box(x,y-.02,front+.32,gap+.12,.13,.92,style.stone);
  for(let floor=0;floor<n;floor++){
    const fy=y+floor*3.5;
    if(floor||y)b.box(x,fy-.15,z,w+.27,.24,d+.27,style.trim);
    const dressed=index===0 && floor===0 && ['shutters','lattice','screens'].includes(spec[6]);
    const shutters=dressed && id!==1,doorWidth=floor===0?gap:0;
    const windows=frontWindows(w,doorWidth,shutters);
    for(const win of windows){
      const wx=x+win.u;
      homeWindow(b,id,wx,fy+.91,front+.19,win.pane);
      if(shutters)for(const hand of [-1,1]){
        const offset=win.pane/2+HOME_WINDOW.sillOverhang+.20;
        b.box(wx+hand*offset,fy+1.08,front+.34,.32,1.45,.17,style.trim,false);
      }
      if(dressed && id===1)starScreen(b,wx,fy+1.66,front+.49,min(.65,win.pane*.46),BRONZE);
    }
    for(const s of [-1,1])for(let j=0;j<max(2,round(d/3.4));j++){
      const v=((j+.5)/max(2,round(d/3.4))-.5)*d;
      homeWindow(b,id,x+s*(w/2+.02),fy+.91,z+v,1.12,s);
    }
    if(id===0||id===3){
      // The corner timber wraps past the plaster return. Its outer side used
      // to lie exactly on the end face of the front wall and the storey rail.
      for(const s of [-1,1])b.box(x+s*(w/2-.10),fy,front+.18,.34,3.5,.36,style.trim);
      b.box(x,fy+3.19,front+.17,w-.54,.20,.26,style.trim);
      if(id===0 && !b.far)cornerKnees(b,r,fy,front,windows,doorWidth);
    }
    if(floor)b.box(x,fy-.14,z,w-.36,.17,d-.34,M.WOOD);
  }
  if(!y)b.box(x,-.04,z,w-.37,.09,d-.34,M.COURT);
  // Upper rooms sit directly on a slab; pitched roofs are only drawn over exposed volumes.
  if(index===0 && (spec[4]==='step'||spec[4]==='jetty')){
    b.box(x,y+h-.07,z,w+.35,.20,d+.35,style.stone);
  }else houseRoof(b,r,spec[5],style,id);
}
function houseFitting(b,id,spec,rooms,s){
  const r=rooms[0],{x,z,w,d}=r,front=z+d/2,h=r.n*3.5,kind=spec[6];
  const topRoom=rooms.find(q=>q.y>0)||r;
  const roofY=topRoom.y+topRoom.n*3.5;
  const ornament=(u,y,v,profile,mat)=>b.lat(u,y,v,profile,mat,b.far?10:18);
  const porch=(arch,wide=false)=>{
    const span=wide?w+.7:w*.89,reach=2.7,f=front+reach;
    for(const hand of [-1,1])b.pier(x+hand*(span/2-.32),0,f,.27,3.18,s.stone);
    if(arch){b.arch(x,0,f,span-.85,2.26,.88,.29,.56,s.stone,id===1);}
    b.box(x,3.21,front+1.34,span+.58,.31,3.36,s.trim);
    if(id===2||id===3)houseRoof(b,{x,z:front+1.4,w:span,d:2.72,n:0,y:3.52},id===3?'eastHip':'hip',s,id);
    for(const hand of [-1,1])b.box(x+hand*span*.33,0,front+1.05,span*.24,.48,1.36,s.stone,true,.07);
  };
  const chimney=(height,rad,mat)=>{
    const u=x-w*.27;
    b.box(u,h-.10,z-d*.14,rad,height,rad,mat);
    b.box(u,h+height-.15,z-d*.14,rad+.37,.32,rad+.37,s.stone);
  };
  const balcony=(screen)=>{
    const u=topRoom.x,W=topRoom.w*.74,f=topRoom.z+topRoom.d/2;
    b.box(u,3.32,f+.72,W,.25,1.75,s.trim);
    for(const hand of [-1,1])b.box(u+hand*(W/2-.12),3.56,f+1.42,.19,screen?2.24:1.1,.22,s.trim);
    b.box(u,4.43,f+1.46,W,.17,.18,s.trim);
    const n=b.far?5:ceil(W/.43);
    for(let i=0;i<n;i++)b.box(u+((i+.5)/n-.5)*W,3.55,f+1.46,.088,screen?2.05:.9,.12,s.trim,false);
    if(screen)b.box(u,5.69,f+.79,W+.35,.21,1.94,s.roof);
  };
  switch(kind){
    case 'chimney':chimney(4.2,1.06,STONE);break;
    case 'oriel':case 'balcony':case 'jali':balcony(kind!=='balcony');break;
    case 'turret':{
      const u=x-w*.44,v=z-d*.39,rad=2.05;
      b.lat(u,0,v,[[rad,0],[rad,h+1],[rad+.17,h+1.3],[rad+.17,h+1.48]],STONE,18,true);
      b.lat(u,h+1.48,v,[[rad+.37,0],[.12,4.36],[0,4.67]],LEAD,12);
      break;
    }
    case 'dormers':case 'loft':{
      for(const hand of [-1,1]){const u=x+hand*w*.22,f=z+d*.30;
        b.box(u,h+.45,f,2.1,1.74,2.45,s.wall);
        homeWindow(b,id,u,h+.72,f+1.27,.91);b.gable(u,h+2.17,f,2.54,1.25,2.89,s.roof);}
      break;
    }
    case 'arcade':case 'iwan':porch(true,true);break;
    case 'thinnai':case 'gallery':case 'pergola':case 'shade':case 'tea':case 'flowerstall':
    case 'herbs':case 'lanterns':case 'corbels':{
      porch(false,true);
      for(const hand of [-1,1]){const u=x+hand*w*.43,f=front+2.72;
        if(id===3){b.rod([u,3.18,f],[u,2.72,f],.05,M.WOOD);b.egg(u,2.46,f,.27,.39,.27,kind==='herbs'?HONEY:RUBY);}
        if(id===2)b.lat(u,2.53,f,[[.28,0],[.46,.24],[.36,.38],[.52,.55]],s.stone,12);
        if(kind==='flowerstall'||kind==='herbs')for(let j=0;j<3;j++)b.egg(u*.5+x*.5+j*.24,.62,front+1.05,.23,.18,.22,j%2?RUBY:HONEY);
      }
      break;
    }
    case 'oven':case 'kiln':{
      const u=x-w*.41,v=z-d*.43;
      b.box(u,0,v,2.9,2.05,3.17,s.stone);
      b.dome(u,2.05,v,1.53,1.25,s.stone);chimney(3.4,.82,s.stone);break;
    }
    case 'bracing':case 'hoist':case 'drying':{
      const f=front+1.83;
      for(const hand of [-1,1])b.box(x+hand*w*.39,0,f,.25,3.37,.25,M.WOOD);
      b.box(x,3.15,f,w*.88,.23,.33,M.WOOD);
      if(kind==='hoist')b.lat(x+w*.31,2.45,f,[[.25,0],[.25,.48]],BRONZE,12);
      else for(let j=0;j<4;j++)b.box(x+(j-1.5)*w*.18,2.35,f,.55,.78,.09,j%2?M.SCREEN:M.LIME,false);
      break;
    }
    case 'windtower':{
      const u=x-w*.22,v=z-d*.17;
      b.box(u,roofY+.24,v,2.58,3.36,2.50,s.wall);
      for(const hand of [-1,1])for(const j of [-.49,.49]){
        b.box(u+j,roofY+1.22,v+hand*1.27,.61,1.90,.08,M.WOOD,false);
        b.box(u+hand*1.31,roofY+1.22,v+j,.08,1.90,.61,M.WOOD,false);}
      b.box(u,roofY+3.58,v,3.07,.31,2.99,s.stone);break;
    }
    case 'waterstore':case 'pots':{
      const u=x+w*.35,v=kind==='pots'?front+1.03:z-d*.25,y=kind==='pots'?0:roofY+.26;
      ornament(u,y,v,[[.53,0],[.95,.47],[.9,1.09],[.47,1.42],[.54,1.57],[.36,1.57]],kind==='pots'?BRONZE:TILE);
      break;
    }
    case 'steppedWall':{
      for(const hand of [-1,1])for(let j=-2;j<=2;j++){const lift=2.55-.74*abs(j);
        const u=x+hand*(w*.5+.03),v=z+j*d*.20;
        b.box(u,h,v,.46,lift,d*.205,s.wall);b.box(u,h+lift,v,.68,.19,d*.21,s.roof);}
      break;
    }
    case 'moon':{
      const v=spec[2]*.48,rad=1.72,cy=1.56,H=3.64;
      // The gateway is cut through the garden wall down to its stone threshold.
      for(let j=0;j<20;j++){const a=(j/20-.5)*PI,A=((j+1)/20-.5)*PI;
        for(const hand of [-1,1]){b.m.mat=s.wall;b.m.poly([[rad*sin(a),cy+rad*cos(a),v+hand*.22],[rad*sin(A),cy+rad*cos(A),v+hand*.22],[rad*sin(A),H,v+hand*.22],[rad*sin(a),H,v+hand*.22]],[0,0,hand]);}}
      b.arch(0,0,v,rad*2,cy,rad,.22,.52,s.stone);
      for(const hand of [-1,1])b.box(hand*(rad+.92),0,v,1.85,H,.43,s.wall);
      b.box(0,H,v,2*rad+4.2,.21,.76,s.roof);break;
    }
    case 'bamboo':
      for(let j=0;j<9;j++)b.rod([x+w*.48,0,front+j*.23],[x+w*.48,1.66+.13*(j%3),front+j*.23],.086,M.WOOD);
      break;
  }
}
function buildHome(b,id,spec){
  const rooms=homeRooms(spec),style=homeStyle(id,HOME_BOOK[id].indexOf(spec));
  rooms.forEach((r,i)=>houseRoom(b,id,spec,r,i,style));
  houseFitting(b,id,spec,rooms,style);
}


function houseBounds(mesh){
  const out={left:Infinity,right:-Infinity,back:Infinity,front:-Infinity,top:0};
  for(let i=0;i<mesh.nv;i++){
    const x=mesh.f[i*5],y=mesh.f[i*5+1],z=mesh.f[i*5+2];
    out.left=min(out.left,x);out.right=max(out.right,x);
    out.back=min(out.back,z);out.front=max(out.front,z);out.top=max(y,out.top);
  }
  return out;
}
function dwellingDistrict(map){
  const homes=[],cells=new Map();
  const cell=24,key=(x,z)=>x*8192+z;
  function nearby(x,z,range){
    const neighbors=new Set();
    for(let i=floor((x-range)/cell);i<=floor((x+range)/cell);i++)
      for(let j=floor((z-range)/cell);j<=floor((z+range)/cell);j++)
        for(const site of cells.get(key(i,j))||[])neighbors.add(site);
    return neighbors;
  }
  const outset=(h,x,z)=>{
    const dx=x-h.x,dz=z-h.z,u=(dx*h.c-dz*h.s)/h.k,v=(dx*h.s+dz*h.c)/h.k;
    const b=h.bounds;
    return hypot(max(0,b.left-u,u-b.right),max(0,b.back-v,v-b.front))*h.k;
  };
  const at=(home,u,v)=>[home.x+home.k*(u*home.c+v*home.s),home.z+home.k*(-u*home.s+v*home.c)];
  // Stamp paths onto the ground material, including short branches right up to each door.
  function path(A,B,r,channel=0){
    const dx=B[0]-A[0],dz=B[1]-A[1],len=dx*dx+dz*dz;
    for(let z=floor(min(A[1],B[1])-r);z<=ceil(max(A[1],B[1])+r);z++)
      for(let x=floor(min(A[0],B[0])-r);x<=ceil(max(A[0],B[0])+r);x++){
        const t=clamp(((x-A[0])*dx+(z-A[1])*dz)/(len||1),0,1);
        const fade=clamp(r+.45-hypot(x-A[0]-t*dx,z-A[1]-t*dz),0,1);
        const i=((z+1024)*2048+x+1024)*4+channel;map[i]=max(map[i],round(255*fade));
      }
  }
  const isStreet=(x,z)=>map[((round(z)+1024)*2048+round(x)+1024)*4]>125;
  function tryHome(p,index,model,x,z,yaw,k,row){
    const c=cos(yaw),s=sin(yaw),bounds=model.bounds;
    const site={id:p.id,index,ty:model.ty,bounds,x,z,c,s,k,row};
    const verts=[[bounds.left,bounds.back],[bounds.right,bounds.back],[bounds.left,bounds.front],[bounds.right,bounds.front]].map(q=>at(site,...q));
    // Include the complete roof overhang rather than just the masonry base.
    const X=verts.map(q=>q[0]),Z=verts.map(q=>q[1]);
    const lo=min(...X),hi=max(...X),bottom=min(...Z),top=max(...Z);
    for(const old of nearby(x,z,24)){
      if(hi+1.4>old.lo && lo-1.4<old.hi && top+1.4>old.bottom && bottom-1.4<old.top)return null;
    }
    if(verts.some(([xx,zz])=>abs(bed(xx,zz)-LAND)>.18||hypot(xx,zz)<COURT.shore+6))return null;
    Object.assign(site,{lo,hi,bottom,top});
    for(let i=floor(lo/cell);i<=floor(hi/cell);i++)for(let j=floor(bottom/cell);j<=floor(top/cell);j++){
      const k=key(i,j);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(site);
    }
    homes.push(site);return site;
  }
  function treeBed(x,z,r){
    for(let Z=floor(z-r-1);Z<=ceil(z+r+1);Z++)for(let X=floor(x-r-1);X<=ceil(x+r+1);X++){
      const fade=clamp(r+.45-hypot(X-x,Z-z),0,1),i=((Z+1024)*2048+X+1024)*4;
      map[i]=min(map[i],round(255*(1-fade)));map[i+1]=max(map[i+1],round(240*fade));
    }
  }
  function frontClear(x,z,r,wallDistance=r){
    return [...nearby(x,z,r+15)].every(h=>{
      const [ex,ez]=at(h,h.doorX,h.doorZ),dx=ex-h.lane[0],dz=ez-h.lane[1];
      const t=clamp(((x-h.lane[0])*dx+(z-h.lane[1])*dz)/(dx*dx+dz*dz||1),0,1);
      return hypot(x-h.lane[0]-dx*t,z-h.lane[1]-dz*t)>r && outset(h,x,z)>wallDistance;
    });
  }
  return {homes,markers:[],at,outset,nearby,path,treeBed,frontClear,isStreet,tryHome};
}
function buildNeighborhood(p,district,prefab,place){
  const rng=RNG(81413+481*p.id),rand=(a,b)=>mix(a,b,rng()),catalog=HOME_BOOK[p.id];
  const models=catalog.map(spec=>{
    let bounds;
    const model=prefab(b=>{buildHome(b,p.id,spec);if(!b.far)bounds=houseBounds(b.m);},110);
    return {...model,bounds};
  });
  const cross=[p.market-35,p.market+40],end=p.head-96;
  function placeOne(index,P,yaw,k,row,lane){
    const model=models[index],home=district.tryHome(p,index,model,...P,yaw,k,row);
    if(!home)return false;
    const palette=HOME_FINISH[p.id],tone=palette[floor(h2(round(P[0]),round(P[1]))*palette.length)];
    place(model,P[0],LAND,P[1],yaw,k,rgb(...tone));
    const r=homeRooms(catalog[index])[0]; home.doorX=r.x;home.doorZ=r.z+r.d/2;home.lane=lane;
    const door=district.at(home,home.doorX,home.doorZ);
    district.path(door,lane,1.45);
    return true;
  }
  for(const hand of [-1,1]){
    for(let row=0;row<3;row++){
      const street=[9,35,61][row],start=162+row*5,endV=end-row*5;
      const center=v=>toSea(p,roadU(p,v)+hand*street,v);
      for(let v=start;v<endV;v+=4)district.path(center(v),center(min(v+4,endV)),row?2.25:3.0);
      for(const cut of cross)district.path(toSea(p,roadU(p,cut),cut),toSea(p,roadU(p,cut)+hand*88,cut),2.6);
      let cursor=start+rand(0,5),ordinal=0;
      const offset=(p.id*3+row*3+(hand>0?5:0))%10;
      while(cursor<endV){
        const index=(offset+ordinal*7)%10,model=models[index],b=model.bounds,k=rand(.86,1.16);
        const span=(b.right-b.left)*k, v=cursor+span*.5;
        if(cursor+span>endV)break;
        const crossing=cross.find(g=>cursor<g+3.7&&cursor+span>g-3.7);
        if(crossing!==undefined){cursor=crossing+4.1;continue;}
        const u=roadU(p,v)+hand*(street+3.6+b.front*k+rand(.2,2.4));
        placeOne(index,toSea(p,u,v),p.yaw-hand*PI/2+rand(-.061,.061),k,row,center(v));
        cursor+=span+rand(2.7,4.9)+(ordinal%4===2?3.8:0);
        ordinal++;
      }
    }
  }
  // Garden lanes sweep through the interstices between the four axial streets.
  // Two frontages share the same lane. Each quarter uses its own homes up to the district boundary.
  for(const radius of [214,286]){
    const point=(a,r=radius)=>toSea(p,r*sin(a),r*cos(a));
    for(const hand of [-1,1]){
      const entry=Math.asin(93/radius);
      const node=point(hand*entry),vNode=radius*cos(entry),junction=cross.reduce((best,v)=>abs(v-vNode)<abs(best-vNode)?v:best);
      const bend=toSea(p,hand*93,junction);
      district.path(node,bend,2.2);
      district.path(bend,toSea(p,roadU(p,junction)+hand*62,junction),2.2);
      for(let a=entry;a<PI/4;a+=.016)
        district.path(point(hand*a),point(hand*min(a+.016,PI/4)),2.8);
      for(const side of [-1,1]){
        let a=Math.asin(86/radius)+rand(.006,.031),n=0;
        while(a<PI/4-.02){
          const index=(n*3+(side>0?7:3)+(hand>0?2:0)+p.id+round(radius/50))%10;
          const b=models[index].bounds,k=rand(.86,1.08),r=radius+side*(4.4+k*b.front);
          const extent=(b.right-b.left)*k/r,t=a+extent/2;
          if(t+extent*.5>PI/4+.004)break;
          const angle=hand*t,P=point(angle,r);
          placeOne(index,P,p.yaw+angle+(side>0?PI:0)+rand(-.10,.10),k,3,point(angle));
          a+=extent+rand(2.9,5.5)/r;n++;
        }
      }
    }
  }
}

