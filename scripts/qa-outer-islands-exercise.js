// Runs inside the isolated production browser using the live map, magic and character world.
async function exerciseOuterIsland(){
  void s.magic.effects;
  const results={}, e=s.magic.environment, vector=p=>new T.Vector3(...p);
  const tick=n=>{for(let i=0;i<n;i++)e.update(.1);};
  const local=(x,z,h=12)=>point(x,h,z);
  async function start(x,z,h){
    const p=await at(x,h,z);p[1]=s.world.support(p[0],p[2],p[1]+.3,true)??p[1];
    return p;
  }
  async function walk(p,goals){
    let steps=0,blocked=null;
    for(const [lx,lz] of goals){
      const goal=local(lx,lz);
      for(let i=0;i<5000;i++){
        const dx=goal[0]-p[0],dz=goal[2]-p[2],d=Math.hypot(dx,dz);
        if(d<.09)break;
        const ds=Math.min(.14,d),next=s.world.moveCapsule(p,[dx*ds/d,0,dz*ds/d]).position;
        const support=s.world.support(next[0],next[2],p[1]+.325,true);
        next[1]=Math.max(support??-90,(site.inlandLevel(next[0],next[2])??-100)-.12);
        if(Math.hypot(next[0]-p[0],next[2]-p[2])<.004||i===4999){blocked={target:[lx,lz],p:p.slice()};break;}
        p=next;steps++;
        if(steps%75===0){s.teleport(p);await settle(p[0],p[2]);g.syncHomeBoxes();}
      }
      if(blocked)break;
    }
    s.teleport(p);return {steps,p,blocked};
  }
  const gp=await at(...m.garden);tick(2);
  const x=Math.round(gp[0]),z=Math.round(gp[2]),loc=vector([x,gp[1],z]),read=()=>e.inspect(x,z);
  e.apply('fire',loc,2,1);tick(8);results.fire=read();
  e.apply('frost',loc,2,1);results.extinguish=read();
  e.apply('frost',loc,2,1);e.apply('growth',loc,2,1);results.growth=read();
  let soil;
  for(let r=2;r<=8&&!soil;r++)for(let dx=-r;dx<=r&&!soil;dx++)for(const dz of [-r,r]){
    const px=x+dx,pz=z+dz,bed=s.world.terrain(px,pz),top=s.world.support(px,pz,Infinity,true);
    if(e.inspect(px,pz).cover<=.6||top-bed>.20||e.water(px,pz)!==undefined)continue;
    e.apply('smash',new T.Vector3(px,bed,pz),1,1);if(e.inspect(px,pz).pit>0)soil=e.inspect(px,pz);
  }
  results.soil=soil;
  const prop=site.props.plants.find(p=>p.kind==='rock'),atRock=new T.Vector3(prop.x,prop.y+.45,prop.z);
  const before=e.pieces.size;
  e.cut(new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(1,0,0),atRock),atRock,1.4);
  results.cutPieces=e.pieces.size-before;tick(2);results.rock=site.states.get(prop.id);
  e.apply('pull',atRock,4,1);results.grab=[...e.pieces.values()].some(s=>s.held);
  e.apply('throw',atRock,4,1,new T.Vector3(1,.2,0));results.throw=[...e.pieces.values()].some(s=>s.flying);
  site.update(0,0,1);await settle(gp[0],gp[2]);g.syncHomeBoxes();
  results.reload={state:site.states.get(prop.id),collision:site.boxes.includes(site.plants.get(prop.id)?.box)};
  tick(1);e.rewind(.9);results.rewind=read();
  const iceOrigin=m.id==='atlantis'?[0,40,36]:[450,3,32];const wet=await at(...iceOrigin);
  let ice=null;
  for(let ring=0;ring<=120&&!ice;ring++)for(let i=-ring;i<=ring&&!ice;i++)for(const [dx,dz] of [[i,ring],[i,-ring],[ring,i],[-ring,i]]){
    const X=Math.round(wet[0]+dx),Z=Math.round(wet[2]+dz),y=e.water(X,Z);if(y===undefined)continue;
    const floor=s.world.support(X,Z,y+.01,true);if(floor==null||y-floor<.02||y-floor>1.28)continue;
    e.apply('frost',new T.Vector3(X,y,Z),1.4,1);
    if(e.inspect(X,Z).ice)ice={X,Z,y,floor,top:s.world.support(X,Z,y+.2,true)};
  }
  results.ice=ice;
  if(ice){const bolt=e.arcs.bolt;let bolts=0;e.arcs.bolt=(...args)=>{bolts++;return bolt(...args);};
    try{e.apply('volt',new T.Vector3(ice.X,ice.y,ice.Z),2,1);}finally{e.arcs.bolt=bolt;}results.volt=bolts;}
  if(m.id==='four-harbors'){
    results.quays=[];
    for(const port of site.manifest.ports){
      const quay=v=>[port.c*4.3+port.s*v,-port.s*4.3+port.c*v];
      const [x,z]=quay(port.head-4);
      results.quays.push(await walk(await start(x,z,1.9),[quay(port.head-75)]));
    }
    const st=site.manifest.stairs,path=[];
    for(let f=0;f<st.flights;f++){
      let x=f%2?st.right:st.left,z=f%2?st.z1+1.5:st.z0-1.5;
      path.push([x,z]);if(f<st.flights-1)path.push([f%2?st.left:st.right,z]);
    }
    results.doors=[];results.links=[];
    for(const {key,lane,route} of houses.doors){
      const trial=await walk(await start(...lane,10),route);results.doors.push({key,blocked:trial.blocked,y:trial.p[1]});
    }
    for(const link of houses.links)results.links.push(await walk(await start(...link.start,18),link.route));
    results.gallery=await walk(await start(st.left,st.z1+.7,18),[...path,[st.right,27],[0,27]]);
  }else{
    results.podium=await walk(await start(22,481,1.4),[[22,451],[0,440],[0,415],[0,130],[0,93],[0,57],[0,52]]);
    const landing=site.manifest.landings?.slice().sort((a,b)=>Math.hypot(a[0],a[2]-400)-Math.hypot(b[0],b[2]-400))[0];
    if(landing){const [x,y,z,ang]=landing,step=u=>[x+Math.sin(ang)*u,z+Math.cos(ang)*u],last=step(7.5);
      const p=await at(last[0],6.5,last[1]);results.canal=await walk(p,[step(6.45),step(.25),step(-1)]);}
  }
  return results;
}
