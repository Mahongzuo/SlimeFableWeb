import * as T from 'three';
import { G } from '../../render/uniforms.js';
import * as K from './kit.js';

// Programs live in venue coordinates. Opposite sides carry the same performance.
// All built-ins use scene time so arbitrary offline frames need no video seek.
const fragmentShader = `
varying vec3 point;
uniform float clock,night,aspect;
uniform int channel;
uniform sampler2D film;
const float PI=3.14159265;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float disc(vec2 p,float r,float b){return 1.-smoothstep(r-b,r+b,length(p));}
float blink(float t){return pow(max(0.,cos(t)),95.);}
vec3 eye(vec3 n){
 float t=clock; vec2 p=n.xy;
 vec2 gaze=vec2(.22*tanh(3.*sin(t*1.19))+.055*sin(t*1.8),.09*tanh(4.*cos(t*.88)));
 vec2 q=p-gaze;float r=length(q),a=atan(q.y,q.x);
 float grain=noise2(p*75.);
 float vein=abs(sin(19.*atan(p.y,p.x)+6.*noise2(p*4.)+1.2*noise2(p*24.)));
 vec3 col=mix(vec3(1.08,.97,.84),vec3(.5,.19,.14),smoothstep(.44,.97,length(p))*(.47+.51*exp(-13.*vein)))*(.8+.14*grain);
 float strand=noise2(vec2(92.*a+sin(35.*r)*1.2,r*16.));
 float rays=noise2(vec2(42.*a+strand*2.,r*8.));
 float lace=noise2(vec2(a*210.,r*34.+rays*4.));
 float pupil=.232+.026*sin(t*1.7);
 vec3 iris=mix(vec3(.012,.054,.13),vec3(.09,.77,.95),rays*rays+.34*strand);
 iris=mix(iris,vec3(.84,.39,.075)*(.18+1.45*lace),1.-smoothstep(pupil+.023,pupil+.17,r+.085*rays));
 iris*=.36+1.17*lace+.35*strand;
 iris*=1.-smoothstep(.43,.54,r+.035*strand);
 iris=mix(vec3(.002,.004,.011),iris,smoothstep(pupil,pupil+.018,r+.012*lace));
 col=mix(col,iris,1.-smoothstep(.534,.566,r));
 vec2 h=q+vec2(.17,-.19)+gaze*.38;
 col+=vec3(.72,.91,1.)*(2.8*disc(h,.067,.008)+1.9*disc(h-vec2(.126,.04),.027,.004)+.24*exp(-20.*dot(h,h)));
 col+=vec3(.25,.49,.69)*exp(-100.*abs(length(q)-.414))*smoothstep(.06,.38,-q.y);
 float shut=max(blink(t*1.65+1.),blink(t*.83-2.));
 float lid=.89-.41*p.x*p.x;
 col*=.67+.33*max(0.,dot(n,normalize(vec3(-.4,.54,1.))));
 float edge=lid*(1.-shut)-abs(p.y+.05*shut);
 return mix(vec3(.025,.009,.013)+vec3(.22,.067,.039)*smoothstep(.025,.23,-edge),col*smoothstep(0.,.087,edge),smoothstep(-.01,.009,edge));
}
vec3 smile(vec3 n){
 vec2 p=rot(.09*sin(clock*1.9))*n.xy;
 vec3 col=mix(vec3(1.,.30,.002),vec3(1.45,.89,.013),smoothstep(-.92,.49,p.y+.21*n.z));
 vec3 ink=vec3(.012,.005,.004);
 vec2 e=vec2(abs(p.x)-.33,p.y-.19);
 float wink=blink(clock*1.9)*(p.x>0.?1.:0.);
 e.y/=(1.-.92*wink);e.x-=.026*sin(clock*2.);
 col=mix(col,ink,disc(e*vec2(1.,.66),.128,.007));
 col+=1.8*disc(e-vec2(-.037,.071),.032,.004);
 float x=p.x/.54,top=-.25+.17*x*x,base=top-(1.-x*x)*(.23+.06*sin(clock*2.2));
 float mouth=smoothstep(-.009,.006,min(top-p.y,p.y-base));
 col=mix(col,mix(ink,vec3(.86,.074,.092),disc((p+vec2(.01,.50))*vec2(.54,1.),.115,.01)),mouth);
 col=mix(col,vec3(1.24),mouth*smoothstep(top-.065,top-.059,p.y)*smoothstep(.0,.09,.47-abs(p.x)));
 return col;
}
vec3 ball(vec3 n){
 vec3 p=n;p.xy=rot(.44)*p.xy;p.xz=rot(clock*.55)*p.xz;p.yz=rot(.31)*p.yz;
 float seam=min(min(abs(p.x),abs(p.y)),abs(abs(p.z)-.49-.27*p.y*p.y));
 float pebble=noise2(p.xy*370.+p.z*113.);
 return mix(vec3(.013,.006,.005),vec3(1.22,.181,.018)*(.73+.38*pebble),smoothstep(.014,.024,seam))*(.42+.64*max(0.,dot(n,normalize(vec3(-.55,1.,1.)))));
}
float craters(vec2 p){vec2 cell=floor(p);float v=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
 vec2 b=cell+vec2(i,j);float k=hash(b);vec2 q=p-b-vec2(hash(b+2.),hash(b+4.));
 float d=length(q)/(.08+.32*k*k);
 v+=.25*exp(-65.*(d-1.)*(d-1.))*(.6+q.x*3.)-.23*(1.-smoothstep(.55,.98,d));}return v;}
vec3 moon(vec3 n){
 vec3 p=n;p.xz=rot(.07*clock)*p.xz;
 vec2 uv=vec2(atan(p.x,p.z),asin(p.y));
 float m=noise2(uv*3.)+.28*noise2(uv*11.)+.12*noise2(uv*28.);
 float albedo=.32+.43*smoothstep(.5,.71,m)+.22*noise2(uv*140.)+.12*noise2(uv*480.);
 albedo+=craters(uv*4.)+.65*craters(uv*17.)+.34*craters(uv*58.);
 return vec3(.84,.90,1.)*max(.09,albedo)*(.09+1.17*smoothstep(-.04,.53,dot(n,normalize(vec3(-.67,.28,.75)))));
}
vec3 program(int k,vec3 n,vec3 face){
 vec3 result=vec3(0.);
 if(k==0)result=eye(face);
 else if(k==1)result=smile(face);
 else if(k==2)result=ball(n);
 else if(k==3)result=moon(n);
 else {
 // Fill the facing hemisphere without stretching a rectangular source.
 vec2 uv=face.xy*vec2(min(1.,1./aspect),min(1.,aspect))*.5+.5;
 result=pow(texture2D(film,uv).rgb,vec3(2.2))*1.35;}
 return result;
}
void main(){
 vec3 n=normalize(point),f=n;f.xz=rot(.43)*f.xz;
 if(f.z<0.)f.xz=-f.xz;
 f.yz=rot(.39)*f.yz;
 // The eye returns for the Strip flyover, with a crossfade at each cue.
 float s=mod(clock+2.,40.);int k=s<10.?0:s<20.?1:s<27.?0:s<34.?2:3;
 float end=s<10.?10.:s<20.?20.:s<27.?27.:s<34.?34.:40.;
 int next=s<10.?1:s<20.?0:s<27.?2:s<34.?3:0;
 vec3 col=program(channel<0?k:channel,n,f);
 if(channel<0&&s>end-.78)col=mix(col,program(next,n,f),smoothstep(end-.78,end,s));
 // Constant pitch along each latitude. Filter subpixel diodes to their area mean.
 float lat=asin(n.y),row=lat*292.,count=max(1.,floor(1835.*cos(floor(row+.5)/292.)+.5));
 vec2 led=vec2(atan(n.x,n.z)*count/(2.*PI),row);
 float px=max(fwidth(row),length(fwidth(n))*292.);
 float dotMask=1.-smoothstep(.21,.42,length(fract(led+.5)-.5));
 float screen=mix(.09+2.85*dotMask,1.,smoothstep(.18,.85,px));
 float foot=smoothstep(-.576,-.51,n.y);
 gl_FragColor=vec4(vec3(.012,.014,.021)+col*screen*foot*mix(1.23,1.68,night),1.);
}`;
const u = { clock: G.uTime, night: G.uNight, channel: { value: -1 }, film: { value: null }, aspect: { value: 1 } };
let playing = null;
function release() {
  const v = playing;
  playing = null;
  if (v) {
    v.pause();
    URL.revokeObjectURL(v.src);
    v.removeAttribute('src');
    v.load();
  }
  u.film.value?.dispose();
  u.film.value = null;
}
export function nextShow() {
  const k = u.channel.value;
  release();
  u.channel.value = k >= 3 ? -1 : k + 1;
}
export function chooseFilm() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'video/*';
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    release();
    u.channel.value = -1;
    const v = (playing = document.createElement('video'));
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    const fail = () => {
      if (playing === v) {
        release();
        u.channel.value = -1;
        alert('此视频无法播放，请尝试浏览器支持的 MP4 或 WebM。');
      }
    };
    v.onerror = fail;
    v.onloadeddata = () => {
      if (playing !== v) return;
      u.aspect.value = v.videoWidth / v.videoHeight;
      u.film.value = new T.VideoTexture(v);
      u.channel.value = 4;
    };
    v.src = URL.createObjectURL(file);
    v.play().catch(fail);
  };
  input.click();
}
export function showName() {
  return ['自动轮播', '巨眼', '笑脸', '篮球', '月球', '本地视频'][u.channel.value + 1];
}
export function arena(c, g, p) {
  const q = new K.Geo();
  q.style(K.iron);
  q.sphere(0, 0, 0, 59, 59, 59, 144, 84, Math.asin(-34 / 59), Math.PI / 2);
  const mesh = c.mesh(q, { shadow: 15, name: 'Exosphere' });
  mesh.position.set(p.x, p.y + 42, p.z);
  mesh.material = new T.ShaderMaterial({
    uniforms: u,
    vertexShader:
      'varying vec3 point;void main(){point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader,
  });
  K.cyl(g, K.slate, 0, -1, 0, 54, 1.22, 96);
  K.cyl(g, K.glass, 0, 0.22, 0, 44, 7.78, 96);
  K.ring(g, K.steel, 48, 7.79, 0.36, 0.35, 96);
  for (let i = 0; i < 96; i++)
    g.at(0, 0, 0, (i * Math.PI) / 48, () => {
      K.rod(g, K.iron, [0, 0.22, 44], [1.52, 8, 48], 0.19);
      K.rod(g, K.steel, [0, 0.22, 44], [-1.52, 8, 48], 0.11);
      K.box(g, K.amber, 0, 5.4, 44, 0.13, 0.17, 0.19);
      if (i % 24 === 0) {
        K.box(g, K.iron, 0, 4.3, 48, 26, 0.65, 10);
        K.sign(c, g, 'SPHERE', 0, 5, 53.1, 15, 2.4, 0.85);
        for (let a of [-11, 11]) K.box(g, K.steel, a, 0.22, 51, 0.28, 4.1, 0.28);
      }
    });
  for (let a of [-1, 1])
    for (let b of [-1, 1])
      for (let j = 0; j < 4; j++) {
        let x = a * (41 + j * 6),
          z = b * (48 - j * 4);
        c.add('datepalm', p.x + x, c.h(p.x + x, p.z + z) - 0.18, p.z + z, j, 1.12);
      }
}
