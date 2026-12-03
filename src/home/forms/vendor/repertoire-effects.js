import * as T from "three";
const {sin,cos,PI,exp,abs}=Math,TAU=2*PI;
const sat=t=>Math.max(0,Math.min(1,t)),ease=t=>{t=sat(t);return t*t*(3-2*t);};
const polar=(x,y,z,r,a)=>[x+r*sin(a),y,z+r*cos(a)];
const gold=0xffac32,rose=0xff367f,ice=0x73deff;

// One streaming mesh for curved filaments, arc blades, staves and shock fronts.
// Extrude toward the viewer in the vertex stage so edge-on ribbons stay legible.
function filaments(scene,low){
 const max=low?5000:14000,g=new T.BufferGeometry(),indices=[];
 function attr(name,n){
   const a=new T.BufferAttribute(new Float32Array(max*2*n),n).setUsage(T.DynamicDrawUsage);
   g.setAttribute(name,a);return a;
 }
 const pos=attr('position',3),dir=attr('tangentWidth',4),ink=attr('pigment',4);
 for(let i=0;i<max-1;i++){let j=i*2;indices.push(j,j+1,j+2,j+2,j+1,j+3);}
 g.setIndex(indices);
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`attribute vec4 tangentWidth,pigment;varying vec4 col;varying float side;
   void main(){vec3 d=mat3(viewMatrix)*tangentWidth.xyz;
     vec4 p=modelViewMatrix*vec4(position,1.);p.xy+=normalize(vec2(-d.y,d.x)+vec2(.000001))*tangentWidth.w;
     gl_Position=projectionMatrix*p;col=pigment;side=sign(tangentWidth.w);}`,
   fragmentShader:`varying vec4 col;varying float side;
   void main(){float v=abs(side);float core=1.-smoothstep(.026,.14,v);
     float edge=exp(-80.*abs(v-.36));vec3 rgb=col.rgb*(.48+1.1*exp(-5.*v))+vec3(.91,.83,.67)*core+edge*col.bgr*.46;
     gl_FragColor=vec4(rgb,col.a*(1.-smoothstep(.28,1.,v))*(.33+.67*exp(-3.*v)+.25*edge));
     #include <colorspace_fragment>
   }`});
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=6;scene.add(mesh);
 const color=new T.Color();let n=0;
 return {begin(){n=0;},finish(){
   mesh.visible=n>0;g.setDrawRange(0,Math.max(0,n-1)*6);
   for(const a of [pos,dir,ink]){a.clearUpdateRanges();if(n)a.addUpdateRange(0,n*2*a.itemSize);a.needsUpdate=true;}
 },line(fn,w,c,alpha,segments=30,taper=true){
   if(alpha<.012 || w<.001)return;
   const m=low?Math.max(3,Math.ceil(segments*.6)):segments;
   if(n+m+3>=max)return;
   color.set(c);
   // Duplicate the end and start pairs at zero width and alpha to join strips invisibly.
   let p=fn(0);
   for(let i=-1;i<=m+1;i++){
     const t=sat(i/m),q=fn(Math.min(1,t+1/m)),prev=i<=0?p:fn(t-1/m);
     const end=i<0||i>m,width=end?0:w*(taper?.012+sin(PI*t)**.64:1);
     for(let j=0;j<2;j++){
       const k=n*2+j;pos.setXYZ(k,p[0],p[1]+scene.userData.elevation(p[0],p[2]),p[2]);dir.setXYZW(k,q[0]-prev[0],q[1]-prev[1],q[2]-prev[2],j?width:-width);
       ink.setXYZW(k,color.r,color.g,color.b,end?0:sat(alpha));
     }
     if(i>=0)p=q;n++;
   }
 }};
}

export function createRepertoire(ctx){
 const {scene,library,key,actor,low,make,envProps,gleam,smoke,marks,core,knife,roots,bubbles,faults,
   petals,fold,blade,trail,debris,plume,setLight,random:rnd}=ctx;
 const holy=key==='phoebe',night=key==='florolo',color=holy?gold:night?rose:ice;
 const fog=holy?0xb57c42:night?0x411338:0x8dbbcc;
 const lib={},ribbons=filaments(scene,low),line=ribbons.line;
 const names=holy?['Grace','Lancet','Hymnal','Radiant']:night?['Quaver','Lycoris','Plume','Wing']:['Chime','Rime','Beluga'];
 for(const name of names){
   const mat=new T.MeshPhysicalMaterial({...envProps,vertexColors:true,side:T.DoubleSide,
     metalness:holy?.64:night?.14:.27,roughness:holy?.21:night?.42:.16,clearcoat:night?.17:.81,
     sheen:night?.38:0,sheenColor:0xb51251,iridescence:holy?.14:night?.09:.28});
   mat.customProgramCacheKey=()=>key+name;
   mat.onBeforeCompile=sh=>{
     sh.vertexShader='varying vec3 localP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalP=position;');
     sh.fragmentShader='varying vec3 localP;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
     float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
     outgoingLight+=diffuseColor.rgb*(${holy?'.53':night?'.36':'.19'}+rim*1.72);
     float grain=sin(119.*localP.y+37.*sin(localP.x*5.)+112.*localP.z);
     float glint=pow(max(0.,grain),12.);
     ${night?`
       float fibre=pow(.5+.5*sin(163.*atan(localP.x,localP.z)+localP.y*19.),9.);
       outgoingLight*=vec3(.20,.024,.093)*(.63+.37*fibre);
       outgoingLight+=vec3(.74,.006,.077)*(rim*.7+fibre*.18+glint*.11)*vColor.r;
       if(vColor.g>.51)outgoingLight=vec3(1.4,.64,.17);
     `:holy?`
       outgoingLight*=vec3(.79,.49,.17)*(.81+.19*grain);
       outgoingLight+=vec3(1.,.51,.08)*(rim+glint*.24);
       if(vColor.b>vColor.r)outgoingLight=vec3(.018,.12,.39)+vec3(.04,.26,.39)*rim;
     `:`
       outgoingLight*=vec3(.42,.63,.83)*(.88+.12*grain);
       outgoingLight+=vec3(.24,.68,.92)*(rim+glint*.16);
       if(vColor.r>vColor.b*1.4)outgoingLight=vec3(1.,.55,.09);
     `}
     #include <opaque_fragment>`);};
   lib[name]=make(library.scene.getObjectByName(name).geometry,mat,96,true);
   lib[name].mesh.setColorAt(0,new T.Color());
 }
 const base=new T.Vector3(),tip=new T.Vector3(),hand=actor.model.getObjectByName('FrostFocus')??actor.model.getObjectByName('mixamorigRightHand');
 const item=(name,x,y,z,rx,ry,rz,w,h=w,d=w,tint=0xffffff)=>lib[name].put(x,y,z,rx,ry,rz,w,h,d,tint);
 const star=(x,y,z,w,a=1,c=color,spin=.36)=>gleam.puff(x,y,z,w,w,spin,c,0,a,1.6);
 const halo=(x,y,z,r,w,a,c=color,tilt=0,turn=0)=>line(u=>polar(x,y+tilt*sin(u*TAU+turn),z,r,u*TAU),w,c,a,56,false);
 function crystal(x,z,size,yaw,lean=.13){
   for(const bank of [core,bubbles,faults])bank?.put(x,.015,z,lean,yaw,0,size*.84,size,size*.84);
   roots.put(x,.01,z,0,yaw,0,size*.84,size*.39,size*.85);
   for(let i=-1;i<=1;i+=2)knife.put(x+i*.14*size,.02,z,.46,yaw+i*1.2,0,size*.54,size*(i>0?.63:.44),size*.55);
 }
 function scatter(x,z,t,r,seed){
   for(let j=0;j<(low?8:22);j++){
     const v=rnd(j+seed),u=(t-v*.25)/1.19;if(u<=0||u>=1)continue;
     const a=j*2.4+u*1.3,s=(.09+.18*v)*(1-u**3),p=polar(x,.1+(1.6+v)*sin(PI*u),z,r*(.22+.92*u),a);
     const i=petals.put(...p,u*5,a,u*7,s,s,s);
     if(i>=0){fold.morphTargetInfluences[0]=.22+v*.45;petals.mesh.setMorphAt(i,fold);}
   }
 }
 function bloom(x,z,t,r,yaw){
   const rise=ease((t+.25)/.37),wilt=ease((t-.34)/.94),s=r*rise*(1-wilt**3);
   if(s<.004)return;
   item('Lycoris',x,.025,z,wilt*.79,yaw+t*.22,.16*wilt,s,s*(1-.53*wilt),s,new T.Color().setRGB(1-wilt*.91,1-wilt*.8,1-wilt*.61));
   marks.stamp(x,z,0,r*2.1,r*2.1,0x20091f,2,.91*rise*(1-wilt));
 }
 function flying(h,m,a,u,i,k){
   const {x,z,yaw:b,sn,cs,speed,life}=h;
   const age=Math.max(0,a),f=u*(1-ease((a-life+.08)/.22)),d=age*speed;
   if(f<.005)return;
   const yAt=v=>m==='fin'?.74+.64*sin(v*5):m==='moth'?1+.26*sin(v*10):1.06+.1*sin(v*9+i);
   const X=x+sn*d,Z=z+cs*d,Y=yAt(age),spin=age*5+i;
   if(m==='needle'){
     knife.put(X,Y,Z,PI/2,b,spin,.67*f,1.06*f,.67*f);
     item('Rime',X,Y,Z,0,b,spin,.28*f);
   }else if(m==='shard'){
     for(let j=0;j<3;j++)knife.put(X,Y,Z,.9+j*.31,b,spin+j*2.1,.84*f,.74*f,.29*f);
   }else if(m==='fin'){
     item('Beluga',X,Y,Z,-.39*cos(age*5),b,.18*sin(age*7),f);
     for(let j=0;j<9;j++){
       const v=age-j*.065;if(v<0)continue;
       const p=polar(x,0,z,v*speed,b);
       knife.put(p[0],.02,p[2],-.65,b+j*.9,0,.42*f,(1-j/10)*f,.52*f);
     }
   }else if(m==='thorn'){
     item('Quaver',X,Y,Z,0,b,.24*sin(spin),1.25*f);
     for(let j=0;j<5;j++)line(v=>[X-sn*v*2,Y+(j-2)*.073+.12*sin(v*6+age*9),Z-cs*v*2],.019,rose,f,16);
   }else if(m==='feather'){
     item('Plume',X,Y,Z,1.14,b,spin,1.36*f);
     item('Quaver',X-sn*.46,Y+.21,Z-cs*.46,0,b,spin*.24,.39*f);
   }else if(m==='moth'){
     for(const sign of [-1,1])item('Wing',X,Y,Z,0,b+(sign<0?PI:0)+sign*(.57+.54*sin(age*21)),0,.87*f);
     item('Quaver',X,Y,Z,0,b,.1,.47*f);
   }else if(m==='mirror'){
     item('Radiant',X,Y,Z,PI/2,b,spin,.42*f,1.07*f,.6*f);
     for(let j=0;j<3;j++)item('Radiant',...polar(X,Y+.31*sin(spin+j*2.09),Z,.31*cos(spin+j*2.09),b+PI/2),0,b,spin,.15*f);
   }else if(m==='prism'){
     const w=u*(1-ease((a-.21)/.55));
     item('Lancet',x,1.06,z,0,b,0,.71*w);
     item('Grace',X,Y,Z,-PI/2,b,spin,.66*f);
   }else if(m==='sun'){
     item('Radiant',X,Y,Z,0,b,spin,.62*f);
     item('Grace',X,Y,Z,-PI/2,b,0,.49*f);
   }
   if(a>=0){
     // Advect loose material behind the moving head. Dust drifts longer than the bright core.
     for(let j=0;j<(low?4:12);j++){
       const v=(rnd(j+82)+age*1.21)%1,l=d-v*speed*.62;
       if(l<0)continue;
       const q=(rnd(j+47)-.5)*(.22+v*.94),px=x+sn*l+cs*q,pz=z+cs*l-sn*q;
       smoke.puff(px,Y-.14-v*.38,pz,.53+v,.38+v*.53,j+v,fog,v*14,.31*sin(PI*v)*f,night?.44:1.16);
       if(night && j%3===0)item('Quaver',px,Y+v*.65,pz,0,b,v*3,.24*f*(1-v));
     }
   }
   const len=Math.min(d,m==='fin'?3.6:2.5);
   for(let j=-1;j<=1;j++)line(v=>{
     const w=j*(.13+.19*v)*sin(v*5+spin),l=d-len*v;
     return [x+sn*l+cs*w,yAt(l/speed)+j*.14*cos(v*6+spin),z+cs*l-sn*w];
   },j?.038:.127,j<0?(night?0x923dd4:holy?0xffdf98:0xb0b6ff):color,f,19);
   star(X,Y,Z,.73,f*.8);setLight(X,Y,Z,8*f);
   for(let j=0;j<(low?12:46);j++){
     const v=(rnd(j+23)+age*1.7)%1,l=d-len*v,q=(rnd(j)-.5)*v*.97;
     star(x+sn*l+cs*q,Y+(rnd(j+5)-.5)*v*1.35,z+cs*l-sn*q,.11+.26*rnd(j+7),f*(1-v),j%3?color:0xfff7df);
   }
   if(a>=0)debris(x,.76,z,a,18,.63,i+24,b,true);
 }
 function draw(c,t,s){
   const {beats,move,x:ox,z:oz,yaw,dist}=c.cast,m=move.motif;
   const closest=beats.reduce((p,v)=>abs(t-v)<abs(t-p)?v:p),delta=t-closest;
   if(!c.interrupted && s.challenge.cast===c.cast){
     if(blade){
       blade.updateWorldMatrix(true,false);base.set(0,0,.16).applyMatrix4(blade.matrixWorld);tip.set(0,0,1.081).applyMatrix4(blade.matrixWorld);
       base.y-=scene.position.y;tip.y-=scene.position.y;
       if(abs(delta)<.21)trail.push(s.time,base,tip);
     }else {hand.getWorldPosition(tip);tip.y-=scene.position.y;}
     tip.y-=scene.userData.elevation(tip.x,tip.z);
     const flash=exp(-abs(delta)*7);
     star(tip.x,tip.y,tip.z,.43+.91*flash,.42+flash);setLight(tip.x,tip.y,tip.z,2+flash*7);
     if(m==='sun'){
       const w=ease(t/.46)*(1-ease((t-beats[2])/.44));
       item('Lancet',ox-sin(yaw),1.62,oz-cos(yaw),0,yaw,0,1.42*w);
       for(let j=0;j<7;j++){
         const b=(j-3)*.44,p=polar(ox,1.52+1.43*cos(b),oz,1.55*sin(b),yaw+PI/2);
         item('Radiant',...p,0,yaw,t,.22*w);star(...p,.55,w);
       }
     }
   }
   if(trail && (!s.challenge.cast || s.challenge.cast===c.cast))trail.draw(s.time,m==='saber');
   c.areas.forEach((h,i)=>{
     const k=h.index,a=t-beats[k],released=c.released.has(k);
     if(!released && (c.interrupted || a< -h.warning))return;
     const {x,z,yaw:b,sn,cs,length:L,radius:R}=h;
     const u=ease(1+a/h.warning),f=u*(1-ease((a-.15)/.69)),hit=released?exp(-Math.max(0,a)*7):0;
     const at=(d,y=0,w=0)=>[x+sn*d+cs*w,y,z+cs*d-sn*w];
     if(h.shape==='shot'){flying(h,m,a,u,i,k);return;}
     const cx=L?x+sn*L*.5:x,cz=L?z+cs*L*.5:z;
     const radius=h.shape==='wave'?Math.max(.03,Math.min(R,(h.speed<0?R:0)+Math.max(0,a)*h.speed)):R;
     const front=u*(1-ease((a-(h.life||.21))/.34));
     if(released){
       // Short ballistic spray, then slow lifting pollen, cinders or frost.
       for(let j=0;j<(low?16:52);j++){
         const v=rnd(j+19*i),q=(a-v*.16)/(.59+.68*rnd(j+98));if(q<=0||q>=1)continue;
         const angle=j*2.4+q*.82,rr=h.shape==='ring'?h.inner+(R-h.inner)*v:h.shape==='wave'?radius:(R||1)*(.15+v*.81+q*.26);
         const y=.09+q*(.67+1.65*rnd(j+23)),p=L?at(L*v,y,sin(angle)*q):polar(x,y,z,rr,angle);
         star(...p,(.11+.39*rnd(j+47))*sin(PI*q)**.48,.91,j%4?color:0xffe4a8,angle);
       }
       setLight(cx,.92,cz,11*hit);
       debris(cx,.19,cz,a,32,.88,37+i);
       if(!L && h.shape==='disc')plume(x,z,a,R,fog,15+i,low?4:11);
       if(L)marks.stamp(cx,cz,b,h.width*1.7,L,color,1,1-ease((a-.2)/.96));
       if(h.shape==='disc')marks.stamp(x,z,b,R*2,R*2,color,0,1-ease((a-.26)/.89));
     }
     if(h.shape==='wave' || h.shape==='ring'){
       halo(x,.16,z,radius,.097,front,color);halo(x,.08,z,h.inner||radius*.97,.031,front,night?0xec83d6:0xffedbe);
       if(released)for(let j=0;j<(low?14:38);j++){
         const ang=j*2.39996,p=polar(x,.18+rnd(j)*.24,z,radius,ang);
         smoke.puff(...p,1.12,.58,rnd(j)+a*.22,fog,(j*3+a*9)%15,.41*front,.93);
         star(...p,.19+.27*rnd(j+6),front*.72);
       }
     }
     if(holy)lightArt();else if(night)darkArt();else iceArt();

     function lightArt(){
       if(m==='blade'||m==='saber'){
         if(!released)return;
         plume(cx+sn*R*.57,cz+cs*R*.57,a,1.8,fog,i,low?4:10);
         const sign=m==='saber'&&!k?-1:1,advance=ease(a/.19),fade=1-ease((a-.13)/.39);
         for(let j=0;j<4;j++){
           const path=v=>{
             const q=(v-.5)*(.65+.35*advance)+.28*(advance-1),ang=b+sign*q*h.span;
             return polar(x,(m==='blade'?.93:1.13+sign*q*1.46)+j*.048,z,R*(.82+.13*advance-j*.069),ang);
           };
           line(path,j===1?.23:.037,j===3?0xffdf94:gold,fade,50);
           if(j===0)for(let n=0;n<11;n++){
             const p=path(n/10);star(...p,.23+.54*rnd(n),fade);
             debris(p[0],.08,p[2],a-n*.012,12,.72,n,b+sign*PI/2,true);
           }
         }
       }else if(m==='cross'||m==='lance'||m==='sun'){
         const rise=ease((a+.12)/.13),w=f*rise;
         if(m==='cross'){
           const tx=ox+sin(yaw)*dist,tz=oz+cos(yaw)*dist;
           item('Grace',tx,1.49,tz,0,yaw,0,f*(k?1.53:.8));
           if(k)item('Lancet',tx,1.18,tz,0,yaw,0,1.13*f);
         }else if(m==='lance'){
           item('Grace',...at(L*rise,1),-PI/2,b,0,.81*f);
           for(let j=1;j<=3;j++)item('Radiant',...at(L*j/4,1),0,b,a*2+j,.39*w);
         }else item('Radiant',cx,1.52,cz,0,b,a*.9,1.62*w);
         if(!released)return;
         for(let j=-2;j<=2;j++)line(v=>at(v*L,.91+j*.09+.15*sin(PI*v)*(m==='sun'?j:0),j*.09),j?.034:.21,gold,w);
         for(let j=0;j<10;j++){
           const p=at((j+.5)*L/10,.08);debris(...p,a-j*.009,9,.55,j,b,true);star(...p,.83,hit);
         }
       }else if(m==='wheel'){
         if(!k){
           for(let j=0;j<16;j++){
             const ang=j*TAU/16+a*1.25,p=polar(x,.44,z,radius,ang);
             item('Grace',...p,-1.08,ang,0,.43*front);
           }
         }else{
           item('Hymnal',x,1.28,z,.39,b,0,1.09*f);
           item('Grace',x,2.17,z,0,b,0,.83*f);star(x,1.78,z,1.51,f);
           halo(x,.12,z,R,.055,f);
         }
       }else if(m==='star'){
         const y=1.04+3.38*(1-ease((a+.28)/.29));
         item('Grace',x,y,z,0,b,0,1.17*f);
         item('Radiant',x,y+.24,z,0,b,a,.64*f);
         line(v=>[x,y+v*3.8,z],.16,gold,f);star(x,y+.26,z,1.82,f);
         if(released)halo(x,.08,z,R,.084,f);
       }
     }
     function darkArt(){
       if(m==='lily'||m==='bud'){
         const n=m==='lily'?8:3;
         bloom(x,z,a,.88*R,b);
         for(let j=0;j<n;j++){
           const ang=j*TAU/n+b,p=polar(x,0,z,R*.71,ang);
           bloom(p[0],p[2],a-j*.028,.48*R,ang);
         }
         if(released){
           for(let j=0;j<4;j++){
             const v=a-j*.038,g=ease(v/.28)*(1-ease((v-.35)/.64)),ang=b+j*1.57+v;
             item('Quaver',...polar(x,.76+v*.95,z,R*.86,ang),0,b,.34*sin(ang),.31*g);
             line(q=>polar(x,.19+q*(.54+v),z,R*(.3+.58*q),ang+(q-1)*1.9),.031,rose,g,23);
           }
           scatter(x,z,a,R,31+i);halo(x,.17,z,R,.044,f);}
       }else if(m==='string'){
         for(let j=-2;j<=2;j++)line(v=>at(v*L,.87+j*.12+sin(v*PI*5)*sin(33*a+j)*hit*.28,j*.04),.024,j?rose:0xffb55b,f,55);
         for(let j=1;j<=6;j++){
           const p=at(j*L/7,1+.32*sin(j*2+a*6));
           item('Quaver',...p,0,yaw,.22*sin(j+a*6),.37*f);
           if(released)debris(...p,a-.036*j,8,.41,j);
         }
       }else if(m==='crescent'||m==='current'){
         if(!k){
           const r=m==='current'?radius:(R+h.inner)/2;
           for(let j=0;j<12;j++){
             const ang=j*TAU/12+a*(m==='current'?-1.9:1.1);
             item('Quaver',...polar(x,.58+.21*sin(ang*3),z,r,ang),0,b,.27*sin(ang),.39*front);
           }
           if(m==='current'){
             for(let j=0;j<5;j++)halo(x,.39+j*.064,z,r,.019,front,j===2?0xe490f5:rose,.18,a*2);
           }else{
             for(let j=0;j<2;j++)line(v=>polar(x,.64+.48*v,z,r+.18*j,b+a*2+j*PI+v*2.36),.25,0xcb57cf,f,46);
           }
         }else{
           bloom(x,z,a,1.36,b);item('Quaver',x,1.55+Math.max(0,a),z,0,b,a,.81*f);
           if(released)scatter(x,z,a,R,i);
         }
       }else if(m==='eclipse'){
         if(!k){
           const y=1.54,dx=cos(b),dz=-sin(b);
           for(let j=0;j<2;j++)line(v=>{
             const h=v*TAU,q=.84*cos(h)+(j?.44*(1-u):0);
             return [x+dx*q,y+.84*sin(h),z+dz*q];
           },j?.041:.126,j?0xffab76:rose,f,60,false);
           if(f>.01)umbra.put(x+dx*(1-f)*.62,y,z+dz*(1-f)*.62,0,b,0,.8*f,.8*f,.16*f);
           for(let j=0;j<22;j++){
             const ang=j*2.4+a*.63,r=.87+.08*sin(j*6+a*4);
             star(x+dx*r*cos(ang),y+r*sin(ang),z+dz*r*cos(ang),.32,f,j%3?rose:0xffb071);
           }
           if(released)scatter(x,z,a,R,i);
         }else for(let j=0;j<16;j++){
           const ang=j*TAU/16,p=polar(x,0,z,(R+h.inner)/2,ang);
           bloom(p[0],p[2],a-.06*sin(j),.76,ang);
         }
       }
     }
     function iceArt(){
       if(m==='ridge'||m==='wall'){
         const n=Math.ceil(L/.55);
         for(let j=0;j<n;j++){
           const v=(j+.5)/n,p=at(v*L,.02,.13*sin(j*4)),age=a-(m==='ridge'?v*.19:.07*abs(2*v-1));
           const g=ease((age+.052)/.15)*(1-ease((age-(m==='wall'&&!k?.68:.31))/.52));
           if(!released || age<-.05)continue;
           crystal(p[0],p[2],g*(.72+.41*rnd(j))*(m==='wall'&&!k?1.39:1),b+(m==='wall'?(i?1:-1)*1.57:.25*sin(j)),m==='ridge'?.48:.16);
           debris(...p,age,9,.61,j);if(j%3===0)plume(p[0],p[2],age,.92,fog,j,4);
         }
       }else if(m==='bell'||m==='crown'){
         if(m==='bell'||k===2){
           const y=m==='bell'?2.78+.12*sin(a*11):1+3.1*(1-ease((a+.33)/.34));
           item('Chime',x,y,z,0,b,m==='bell'?.39*sin(a*13)*f:0,1.02*f);
           star(x,y-.61,z,1.16,f,0xffcf72);
           if(k===2&&released)for(let j=0;j<8;j++){
             const ang=j*PI/4,p=polar(x,0,z,R*.79,ang);crystal(p[0],p[2],f*.85,ang,.39);
           }
         }
         if(h.shape==='wave'&&released){
           halo(x,.42,z,radius,.031,front,0xffcf63,.17,a*3);
           for(let j=0;j<18;j++){
             const ang=j*TAU/18+a*(k?.51:-.51),p=polar(x,.3,z,radius,ang);
             if(m==='bell')item('Rime',...p,0,ang,a,.24*front);
             else knife.put(...p,.22,ang,0,.47*front,(j%3?.53:1.16)*front,.44*front);
           }
         }
       }else if(m==='flake'){
         const y=.17+.83*(1-ease((a+.17)/.22));
         item('Rime',x,y,z,-PI/2,b+a*.58,0,R*f);
         if(released)for(let j=0;j<6;j++){
           const ang=b+j*PI/3,p=polar(x,0,z,R*.63,ang);
           knife.put(...p,.48,ang,0,.39*f,(k?.51:.89)*f,.39*f);
         }
       }else if(m==='fault'){
         item('Rime',x,.12,z,-PI/2,b,0,.55*f);
         if(released){
           crystal(x,z,f*(1+i*.13),b,.31);
           for(let j=0;j<7;j++)line(v=>polar(x,.071,z,v*R,b+j*.9+.12*sin(v*19+j)),.046,ice,f);
         }
       }else if(m==='fin'&&released){
         for(let j=0;j<18;j++){
           const ang=j*TAU/18,p=polar(x,0,z,(R+h.inner)/2,ang);
           knife.put(...p,.66,ang,0,.45*f,(.55+rnd(j)*.76)*f,.53*f);
           if(j%3===0)plume(p[0],p[2],a,1.1,fog,j,6);
         }
       }
     }
   });
 }
 const umbra=night?make(new T.SphereGeometry(1,36,16),new T.MeshStandardMaterial({color:0x100419,roughness:.56}),4):null;
 return {begin:ribbons.begin,finish:ribbons.finish,draw,
   warm(){ribbons.begin();line(v=>[v*.01,.35,0],.003,color,1,3);ribbons.finish();}
 };
}
