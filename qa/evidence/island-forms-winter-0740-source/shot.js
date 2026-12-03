()=>{
const W=1920,H=1080,film=document.createElement('canvas');film.width=W;film.height=H;
const ctx=film.getContext('2d',{alpha:false}),tint={phoebe:'#ffda82',guardian:'#9eeaff',florolo:'#ffa5cc'}[id];
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
let k,label,person,lead,ang,X,Z,span,tilt,aim,h,follow,number,cast,events;
window.begin=([key,title,name,n])=>{
 k=key;label=title;person=name;number=n;events=[];window.nativeShot=false;
 for(let i=0;i<85;i++)f.update(.05);
 ang=k==='intro'?.14:1.30;X=-25;Z=29.65;if(!['intro','combo','heavy','dodge','E','R'].includes(k)){X=-27.2;Z=29.1}
 place(X,Z,ang);for(let i=0;i<18;i++){c.player.yaw=ang;f.update(1/30)}
 c.player.yaw=ang;filmSounds.length=0;lead=k==='intro'?999:7;cast=0;
 const near=k==='combo'||k==='heavy',sword=id==='phoebe',dash=k==='dodge';
 span=10.6;tilt=27;aim=3.3;h=1.12;follow=false;
 if(['crown','lotus','eclipse','current','sun','flake','cage','star','shard','feather'].includes(k)){span=13.6;tilt=32;aim=3.6}
 if(['wheel','bell'].includes(k)){span=16.8;tilt=39;aim=0}
 if(['blade','saber'].includes(k)){span=9;tilt=28;aim=2.1}
 if(['needle','mirror','thorn','prism','moth','fin'].includes(k)){span=12;aim=4.5;tilt=21}
 if(near){span=sword?5.85:7.3;aim=sword?.7:1.62;tilt=13;h=.99;follow=true}
 if(dash){span=6.9;aim=-1.35;tilt=14;}
 if(k==='E'||k==='R'){span=9.9;tilt=22;aim=2.6;h=1.3}
 if(k==='Q'){span=12.4;tilt=24;aim=2.45;h=1.65;window.nativeShot=false}
 if(k==='intro'){span=5;tilt=10;aim=0;h=1;}
 return [s.position,actor.root.visible,!!actor.elemental.study,a.director.minute,a.director.sky.season,canvas.width,canvas.height]
};
window.tickFilm=([i,N,save])=>{
 window.filmTime=i/30;
 if(i===lead||(k==='combo'&&cast>0&&cast<4&&i>=events.at(-1)[0]+Math.ceil(events.at(-1)[2]*30)+1)){
  let ok=['combo','heavy','dodge'].includes(k)?c.command(k==='combo'?'light':k):c.castArt(art(k));
  if(!ok)throw Error('failed '+k+' '+i+' '+JSON.stringify(c.cooldowns));
  events.push([i,c.playerPose.name,c.playerPose.duration]);cast++;
 }
 let u=smooth(i/N),p=actor.root.position,dx=Math.sin(ang),dz=Math.cos(ang);
 let d=span*(1.02-.035*u),el=tilt,rot=-.035+.07*u,x=(follow?p.x:X)+dx*aim,z=(follow?p.z:Z)+dz*aim;
 if(k==='intro'){d=10.8-6.15*smooth(i/(N*.91));el=13-4*u;rot=-.10+.24*u}
 if(!['intro','combo','heavy','dodge'].includes(k)&&!(k==='Q'&&id==='phoebe')){
   const rapid=id==='phoebe'&&['E','R'].includes(k);
   const open=smooth((i+1)/(rapid?13:k==='Q'?33:26));
   const close=k==='Q'?0:smooth((i/N-.75)/.25)*.25;
   const amount=open*(1-close);
   const endDistance=d*(k==='Q'?.91:aim===0?1:.94);
   x=X+dx*.78+(x-X-dx*.78)*amount;
   z=Z+dz*.78+(z-Z-dz*.78)*amount;
   d=6.25+(endDistance-6.25)*amount;
   el=14+(el-14)*amount;
   rot=.32+(rot-.32)*amount;
 } if(k==="Q"&&id==="phoebe"){window.nativeShot=i>=78 && i<248;d=9.45;el=16;h=1.52;if(i>=248){x=p.x;z=p.z;h=1;d=5.25;el=11;rot=.72}} if(k==="Q"&&id!=="phoebe"){let m=smooth((i-(id==="guardian"?87:119))/(id==="guardian"?54:34));x+=(p.x-x)*m;z+=(p.z-z)*m;d+=(5.35-d)*m;h+=(1-h)*m;el+=(12-el)*m;rot+=(.72-rot)*m;}window.cam=[x,h,z,d,el,rot];a.step(1/30);
 if(!save)return '';
 ctx.drawImage(canvas,0,0,W,H);
 function box(x,y,w,h,radius,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,radius);ctx.fill()}
 ctx.font='bold 33px Microsoft YaHei';let tw=ctx.measureText(label).width;
 box(46,44,176+tw,73,14,'rgba(18,28,37,.87)');ctx.textBaseline='middle';ctx.fillStyle=tint;ctx.fillText(person,69,80);
 ctx.fillStyle='#ffffff66';ctx.fillRect(156,65,2,30);ctx.fillStyle='#fff';ctx.fillText(label,183,80);
 if(k==='intro'){box(46,135,304,51,10,'rgba(18,28,37,.80)');ctx.font='25px Microsoft YaHei';ctx.fillStyle='#fff';ctx.fillText('凝露小院    ·    冬    07:40',66,160)}
 return film.toDataURL('image/jpeg',.95).split(',')[1]
};
window.audit=()=>[events,filmSounds.map(([t,e])=>[t,e.type,e.index]),c.playerPose.name,!!c.playerUltimate,a.director.minute,a.director.sky.season,a.director.mode,a.director.weather.cover,a.director.weather.snow];
}
