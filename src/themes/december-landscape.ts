import {julyModel,settingFor} from '../../content/july-book';
import {marchSetting} from './march-landscape';
import {januaryMiniatures} from './january-miniatures';
import {februarySetting} from './february-landscape';
import {januarySetting} from './january-landscape';
import * as T from 'three';
import type {Stage} from '../level/stage';

import {decemberDay as journalDay,decemberPage,decemberSettings} from '../templates/december-journal';
import {keepsakes} from './december-keepsakes';
// The original late-month instruction set covers the last thirteen dates.
export function decemberDay(day:string){return journalDay(day)&&day>='1219';}
export function landscape(st:Stage,day:string,gate:number){
 const july=day==='0701'&&gate===1?'ridge':day.startsWith('07')?settingFor(julyModel(day,gate)):undefined;
 const jan=marchSetting(day,gate)??februarySetting(day,gate)??januarySetting(day,gate),theme=jan?.[0];
 if(!july&&!jan&&!journalDay(day))return;
 const mode=july??jan?.[1]??decemberSettings[decemberPage(day,gate)],room=mode==='study'||mode==='hall',city=mode==='town',space=mode==='stars',snow=mode==='ice',forest=mode==='grove';
 const long=!july&&gate>=5,wide=gate===3,depth=long?17:wide?14:(july&&gate!==4||jan&&gate<3)?11:5.6,width=long?9:wide?11.5:(july&&gate!==4||jan&&gate<3)?7.1:5.65;
 const scene=st.scene as T.Scene,root=new T.Group();root.name=theme??'december-'+mode;scene.add(root);
 let state=+day*97+gate*713;
 const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 let [top,horizon,ground,accent]={
  study:['#323949','#b57054','#422934','#ffb963'],hall:['#223451','#904954','#382434','#ffcf7b'],
  stars:['#0c1031','#334478','#111d40','#92e6ff'],town:['#181c46','#945677','#203050','#ffc961'],
  river:['#498cc0','#ffce98','#20647b','#ffdf85'],ice:['#174369','#63b5c0','#50889e','#a6ffef'],
  ridge:['#416da1','#ffc189','#365561','#ffe6a3'],grove:['#458898','#f2d293','#214c50','#ffdf81']
 }[mode];
 if(theme==='bronze-night')[top,horizon,ground,accent]=['#090d29','#30325f','#152344','#ffc861'];
 if(theme==='desert-canyon')[top,horizon,ground,accent]=['#3171a5','#ffe7aa','#9f4d37','#ffda71'];
 if(theme==='red-wall-court')[top,horizon,ground,accent]=['#5285ae','#ffd89b','#77332f','#ffc669'];
 if(theme==='coastal-pier')[top,horizon,ground,accent]=['#31588e','#ffab7c','#306685','#ffe3b0'];
 const sky=scene.children.find(o=>o instanceof T.Mesh&&o.material.uniforms?.uHorizon) as T.Mesh<T.SphereGeometry,T.ShaderMaterial>;
 sky.material.uniforms.uTop.value.set(top);sky.material.uniforms.uHorizon.value.set(horizon);
 const fog=scene.fog as T.Fog;fog.color.set(horizon);fog.near=depth+10;fog.far=depth+47;
 st.sun.intensity*=1.2;st.sun.color.set(snow||space?'#d7efff':'#ffead1');
 const ambient=scene.children.find(o=>o instanceof T.HemisphereLight) as T.HemisphereLight;
 ambient.color.set(room?'#ffdebc':'#d6e6ff');ambient.groundColor.set(ground);ambient.intensity=1.42;
 if(jan){st.time=Math.max(st.time,1.2);fog.near=36;fog.far=125;st.sun.intensity=space||theme==='bronze-night'?1.35:2.15;}
 // Tampa already has its own bay, landing, shoreline and departure path.
 if(day==='0101'&&gate===5)return januaryMiniatures(st,day,gate,'coastal-pier',-.62);
 const base=wide?-.64:-.59;
 const geometries=[new T.BoxGeometry(),new T.ConeGeometry(.5,1,7),new T.IcosahedronGeometry(.5,0),new T.TorusGeometry(1,.07,6,24,Math.PI)];
 const parts=geometries.map(()=>[] as {matrix:T.Matrix4,color:T.Color}[]);
 const dummy=new T.Object3D();
 function add(type:number,c:string,x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,angle,0);dummy.updateMatrix();
   parts[type].push({matrix:dummy.matrix.clone(),color:new T.Color(c)});
 }
 const box=(c:string,x:number,y:number,z:number,w:number,h:number,d:number)=>add(0,c,x,y,z,w,h,d);
 function glow(x:number,y:number,z:number,size:number){
   const light=st.glow(accent,size,.53);light.position.set(x,y,z);root.add(light);
 }
 // A single painted surface below the deck. Reflected light, ripples and joints
 // share the same texture so there are no stacked decals at grazing angles.
 const sheet=document.createElement('canvas');sheet.width=sheet.height=1024;
 const g=sheet.getContext('2d')!,wash=g.createRadialGradient(512,512,52,512,512,500);
 wash.addColorStop(0,ground);wash.addColorStop(.65,room?'#925237':horizon);wash.addColorStop(1,ground);
 g.fillStyle=wash;g.fillRect(0,0,1024,1024);
 for(let i=0;i<3700;i++){
   g.fillStyle=i%3?'#0c233326':accent+'59';g.fillRect(rnd()*1024,rnd()*1024,room?1:2+rnd()*22,.5+rnd()*1.7);
 }
 if(room||city){
   g.strokeStyle='#080d2566';g.lineWidth=1.5;
   for(let i=0;i<48;i++){g.strokeRect(0,i*22,1024,22);for(let j=0;j<14;j++)g.strokeRect(j*88+i%2*44,i*22,88,22);}
 }
 if(space)for(let i=0;i<12;i++){g.strokeStyle='#81dcff38';g.beginPath();g.ellipse(512,512,108+i*27,94+i*20,.45,0,7);g.stroke();}
 const tex=new T.CanvasTexture(sheet);tex.colorSpace=T.SRGBColorSpace;
 const floor=new T.Mesh(new T.PlaneGeometry(68,68),new T.MeshBasicMaterial({map:tex}));
 floor.position.set(0,base,0);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;root.add(floor);
 if(jan){
   for(let i=-18;i<=18;i++){
     const h=9+21*rnd();add(1,space||city?'#192549':'#496882',i*5.5,h*.35,-69-rnd()*12,19,h,16,rnd());
   }
   if(theme==='railway-arch'||theme==='red-wall-court'){
     for(let j=-4;j<=4;j++){
       const x=j*4.1,z=-depth+.45;
       box('#8a3730',x-2.05,1.65,z,.48,4.6,.56);
       box('#31394b',x,4.16,z,4.1,.46,1.55);
       box('#be773e',x,3.84,z,4.1,.18,.92);
       if(theme==='railway-arch')add(3,'#ba8267',x,1.86,z,1.89,1.78,2.8);
       else{add(2,'#ec583a',x,3.12,z,.7,1,.7);glow(x,3.12,z+.4,1.7);}
     }
   }
   for(const side of [-1,1])for(let j=0;j<6;j++){
     const x=side*(width-.38),z=-depth+1+j*1.48;
     if(theme==='desert-canyon'){
       for(let k=0;k<6;k++)box(['#93432e','#b35231','#d97443','#eb9b64'][k%4],x+side*(k*.45),base+.48+k*.96,z,2.28,.96,1.48);
     }else{
       box('#5b3940',x,base+.68,z,.16,1.36,.16);
       add(2,accent,x,base+1.42,z,.26,.24,.26);
       if(j<5)box('#bc8748',x,base+1.1,z+.74,.09,.13,1.32);
       if(j%2===0){box('#90522e',x+side*.72,base+.38,z,.84,.76,.84);box('#e5b878',x+side*.72,base+.38,z+.427,.15,.74,.02);}
     }
   }
 }
 if(room){
   const walnut=mode==='study'?'#623539':'#552135';
   for(let j=-8;j<=8;j++){
     const x=j*2.43,z=-depth;
     box(walnut,x,3.05,z,2.43,7.5,.32);
     box('#321e2b',x,2.42,z+.20,2.19,5.59,.12);
     box('#975038',x-1.15,2.85,z+.26,.19,7,.28);
     box('#ebb76b',x-1.15,2.52,z+.413,.036,5.9,.02);
     for(const y of [.04,5.33,5.58])box('#b77442',x,y,z+.42,2.43,.13,.18);
     if(mode==='study'&&Math.abs(j)%3){
       for(let k=0;k<6;k++){
         const y=.28+k*.82;box('#935232',x,y,z+.42,2.04,.078,.31);
         for(let n=0;n<10;n++){
           const h=.34+rnd()*.38,xx=x-.90+n*.195;
           box(['#346065','#973e33','#996039','#53405a','#a67b54'][Math.floor(rnd()*5)],xx,y+.04+h/2,z+.39,.175,h,.23);
           box('#dfa74f',xx,y+.16,z+.52,.144,.042,.018);
         }
       }
     }else{
       box('#e69758',x,2.43,z+.30,1.75,3.16,.048);
       add(3,'#edc077',x,4.01,z+.41,.88,.87,1);
       for(let k=-2;k<=2;k++)box('#683d39',x+k*.34,2.42,z+.37,.05,3.22,.063);
       for(const y of [1.08,2.31,3.74])box('#703f36',x,y,z+.38,1.84,.079,.062);
       glow(x,2.48,z+.62,3.58);
     }
   }
 }else if(city){
   for(let row=0;row<3;row++)for(let j=-14;j<=14;j++){
     const x=j*2.42+row*.77,z=-depth-2-row*4-rnd(),n=2+Math.floor(rnd()*4)+row*3,h=n*.76+.55;
     box(['#313452','#463951','#293956'][Math.floor(rnd()*3)],x,base+h*.5,z,2.25,h,2.06);
     box('#1b243c',x,base+h+.09,z,2.38,.18,2.24);
     if(rnd()>.52)box('#3a314b',x+.54,h+.1,z,.29,1.18,.33);
     for(let i=0;i<n;i++)for(let k=-1;k<=1;k++)if(rnd()>.33)box(rnd()>.35?'#ffbe67':'#ed8254',x+k*.57,base+.64+i*.76,z+1.054,.29,.39,.031);
   }
 }else if(space){
   const planet=new T.Mesh(new T.SphereGeometry(3.4,40,24),new T.MeshStandardMaterial({color:'#5684c4',roughness:1}));
   planet.position.set((gate%2?1:-1)*11.3,4.2,-depth-9);root.add(planet);
   const belt=new T.Mesh(new T.RingGeometry(4.24,5.62,96),new T.MeshBasicMaterial({color:'#bfbde2',side:T.DoubleSide}));
   planet.visible=belt.visible=!(gate===2&&(day==='1221'||day==='1224'));
   belt.position.copy(planet.position);belt.rotation.set(1.28,.3,-.3);root.add(belt);
   for(let j=0;j<450;j++)add(2,j%4?'#faf5da':'#7adeff',rnd()*76-38,rnd()*23-1,-depth-5-rnd()*20,.09,.09,.09);
 }else{
   for(let i=0;i<42;i++){
     const h=2.25+rnd()*5.15,z=-depth-5-rnd()*11,x=rnd()*62-31,angle=rnd();
     add(1,snow?'#396385':forest?'#2d675d':'#405f80',x,base+h*.38,z,14,h,13,angle);
     if(!forest&&theme!=='desert-canyon')add(1,'#d4edf3',x,base+h*.795,z,3.26,h*.223,3.03,angle);
   }
   const sun=new T.Mesh(new T.CircleGeometry(2.67,48),new T.MeshBasicMaterial({color:accent,fog:false}));
   sun.position.set(-10,8.5,-depth-24);root.add(sun);
 }
 for(const side of [-1,1])for(let j=0;j<(long?13:7);j++){
   const z=-depth+.91+j*1.82,x=side*(width+.38+rnd()*1.24),h=1.5+rnd()*2.22;
   if(room||city){
     if(j%2)continue;
     box('#342637',x,.79,z,.15,2.82,.15);box('#cf8842',x,2.18,z,.43,.10,.43);
     box(accent,x,2.55,z,.39,.68,.39);add(1,'#532e39',x,3.05,z,.86,.35,.86);glow(x,2.55,z+.25,1.88);
     box('#75423a',x,base+.32,z,.54,.64,.54);
   }else if(space||snow){
     add(2,space?'#393c71':'#aedcef',x,base,z,h*.73,h*.49,h*.91,rnd());
   }else{
     box('#633f32',x,base+h*.25,z,.14,h*.52,.14);
     for(let k=0;k<3;k++)add(forest?2:1,['#155656','#287162','#569464'][k],x,base+h*(.45+k*.193),z,h*(.58-k*.105),h*.55,h*(.58-k*.105),rnd());
   }
 }
 parts.forEach((rows,i)=>{
   if(!rows.length)return;
   const group=new T.InstancedMesh(geometries[i],(i===1||i===2&&!space)?jan||july?st.toon('#ffffff'):new T.MeshLambertMaterial({flatShading:true}):new T.MeshBasicMaterial(),rows.length);
   rows.forEach(({matrix,color},j)=>{group.setMatrixAt(j,matrix);group.setColorAt(j,color);});
   group.layers.set(1);root.add(group);
 });
 const dust=new T.BufferGeometry(),positions=new Float32Array((snow?420:145)*3);
 for(let i=0;i<positions.length;i+=3){positions[i]=rnd()*24-12;positions[i+1]=rnd()*11;positions[i+2]=rnd()*(depth+6)-depth;}
 dust.setAttribute('position',new T.BufferAttribute(positions,3));
 const flecks=new T.Points(dust,new T.PointsMaterial({size:snow?.052:.035,color:snow?'#ffffff':accent,opacity:.78,transparent:true,depthWrite:false}));
 flecks.layers.set(1);root.add(flecks);
 const models=theme&&/^0[12]/.test(day)?januaryMiniatures(st,day,gate,theme,base):journalDay(day)?keepsakes(st,root,day,gate,base):null;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let prev=0;
 return (t:number)=>{
   if(reduce)return;
   models?.(t);
   const dt=Math.min(.08,Math.max(0,t-prev));prev=t;
   for(let i=1;i<positions.length;i+=3)positions[i]=(positions[i]+11+dt*(snow?-1.2:.27)*(1+i%7*.08))%11;
   flecks.position.x=Math.sin(t*.62)*.49;dust.attributes.position.needsUpdate=true;
 };
}
