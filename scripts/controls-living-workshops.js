/* Check keyboard and touch-button event routing for every actor and prop in a loaded region. */
async({outer,touch})=>{
 const g=window.__game,a=g.atlas,s=window.__slime,field=outer?g.people.workshops:a.local.workshops,panel=g.people.panel,checked=[],failures=[];
 const tick=()=>new Promise(ok=>requestAnimationFrame(ok)),near=e=>outer?g.focus?.spot?.id===e.p.key:a.local.spot?.id===e.p.key;
 for(const e of field.entries){
   let ready=false;
   for(const [dx,dz] of [[0,0],[.3,-.1],[-.4,.1],[0,.6]]){
     const pos=[e.x+dx,e.y+.11,e.z+dz];
     if(outer){g.oceanAdventure.syncSea(pos[0],pos[2]);s.teleport(pos);}else a.move(pos);
     s.yaw=.1;s.arm=4;s.play(false);
     for(let frame=0;frame<10;frame++){await tick();if(near(e)){ready=true;break;}}if(ready)break;
   }
   if(!ready){failures.push([e.p.key,'focus',outer?g.focus?.spot?.id:a.local.spot?.id]);continue;}
   const controls=Array.from(document.querySelectorAll('[data-act=interact]')).filter(b=>b.getBoundingClientRect().width>0);
   if(touch&&controls.length)controls.at(-1).click();
   else window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',key:'f',bubbles:true}));
   for(let i=0;i<4&&!panel.open;i++)await tick();
   const expected=e.slot<0?-1:(!outer&&e.site===3?2:e.slot);
   if(!panel.open||panel.talking!==e.worker.id||+panel.body.dataset.toolSlot!==expected){
     failures.push([e.p.key,'action',panel.talking,panel.body.dataset.toolSlot]);if(panel.open)panel.close();continue;
   }
   if(e.slot<0&&e.model?.near!==false){
     for(let i=0;i<45&&!e.model?.group.getObjectByName('portrait-head-'+e.worker.id);i++)await tick();
   }
   checked.push({key:e.p.key,person:e.worker.id,slot:e.slot,head:e.slot<0?!!e.model?.group.getObjectByName('portrait-head-'+e.worker.id):undefined});
   panel.close();await tick();
 }
 return {area:field.area,touch,checked,failures};
}
