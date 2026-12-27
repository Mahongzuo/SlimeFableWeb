// Gameplay edit from the project's reference-free capture masters.
import {clips,ff} from './clips.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const work='.cache/steam/film',out='release/steam/store';
mkdirSync(work,{recursive:true});mkdirSync(out+'/screenshots',{recursive:true});
const seconds=clips.reduce((t,c)=>t+c.use,0);
const sampleRate=48000,total=seconds*sampleRate,a=new Float32Array(total*2);
let seed=242;
function note(t,midi,d,gain,pan=0,kind=0) {
 const f=440*2**((midi-69)/12),p=2*Math.PI*f,first=Math.round(t*sampleRate);
 for(let i=0;i<Math.min(total-first,d*sampleRate);i++){
   const x=i/sampleRate,u=x/d;
   const s=Math.sin,noise=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1};
   const v=kind===0?(s(p*x)+.29*s(2.001*p*x)*Math.exp(-6*x)+.085*s(3.991*p*x))*Math.exp(-4*u):
     kind===1?(s(p*x)+s(p*x*1.004)*.56)*s(Math.PI*u)**1.5:
     kind===2?s(2*Math.PI*(51*x+2.4*(1-Math.exp(-27*x))))*Math.exp(-6*u):
     kind===3?noise()*Math.exp(-9*u):s(p*x+Math.sin(x*9)*1.4)*Math.exp(-5*u);
   const vol=v*gain*Math.min(x*180,1,(1-u)*18);
   a[(i+first)*2]+=vol*(1-pan);a[(i+first)*2+1]+=vol*(1+pan);
 }
}
const chords=[[50,57,62,66,69],[45,52,61,64,69],[47,54,62,66,71],[43,50,59,62,69],[50,57,62,66,71],[42,49,57,61,66],[43,50,59,62,67],[45,52,61,64,71]];
const phrases=[[78,81,83,86,85,81],[76,78,81,83,81,76],[74,78,81,86,90,88],[83,81,79,78,76,74]];
for(let bar=0;bar<29;bar++){
 const t=bar*2,c=bar===28?[38,50,62,66,69]:chords[bar%8];
 for(let i=0;i<c.length;i++)note(t,c[i],bar===28?3.4:2.25,i<2?.062:.032,(i-2)*.19,1);
 if(bar===28){for(const [i,k] of [62,69,74,78,81,86].entries())note(t+i*.11,k,3,.09);continue}
 for(let j=0;j<8;j++){
  note(t+j*.25,c[[1,2,3,4,2,4,3,2][j]]+12,.65,.041,j%2?.43:-.43);
  if(bar>=3)note(t+j*.25,0,.09,.023*(j%2?.51:1),j%2?-.25:.25,3);
 }
 for(let j=0;j<4;j++){
  if(bar>=2)note(t+.5*j,0,.28,j%2?.06:.122,0,2);
  if(!(j%2))note(t+.5*j,c[0]-12,.82,.106,0);
 }
 if(bar%8!==7){
   const phrase=phrases[bar%4];
   [0,.375,.75,1,1.25,1.5].forEach((delay,k)=>{
      if((bar%2===1 && k===1)||bar===0&&k>3)return;
      note(t+delay,phrase[k]-(bar<8?12:0),k===5?1.18:.84,.106,Math.sin(bar)*.25);
   });
 }
}
let cursor=0;
for(const c of clips){
 note(cursor,81,.39,.045,-.3,4);note(cursor+.065,88,.46,.042,.3,4);cursor+=c.use;
}
const pcm=Buffer.alloc(total*4);
for(let i=0;i<total*2;i++){
 const echo=i>30000?a[i-30000]*.2:0;
 pcm.writeInt16LE(Math.round(29300*Math.tanh(1.72*(a[i]+echo))*Math.min(1,(total*2-i)/97400)),i*2);
}
writeFileSync(work+'/score.pcm',pcm);
let list='';
for(const [i,c] of clips.entries()){
 const path='clip-'+i+'.mp4';
 ff('-ss',c.seek,'-i',c.file,'-t',c.use,'-an','-vf','fps=60,scale=1920:1080,setsar=1,format=yuv420p'+(i===clips.length-1?',fade=out:st=3.45:d=0.55':''),
    '-c:v','libx264','-threads',6,'-preset','veryfast','-crf',16,work+'/'+path);
 list+="file '"+path+"'\n";
}
writeFileSync(work+'/list.txt',list);
ff('-f','concat','-safe',0,'-i',work+'/list.txt','-f','s16le','-ar',48000,'-ac',2,'-i',work+'/score.pcm','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',out+'/SlimeFable-Gameplay.mp4');
for(const [n,i] of [1,2,3,4,7,8,10,11,12,13,16].entries()){
 const c=clips[i];
 ff('-ss',c.duration*.52,'-i',c.file,'-frames:v',1,'-q:v',1,out+'/screenshots/'+String(n+1).padStart(2,'0')+'-'+c.file.split('/').pop().split('.')[0]+'.jpg');
}
writeFileSync(out+'/footage.json',JSON.stringify({seconds,source:'Archived in-engine captures. Verify against final candidate before publication.',clips},null,2));
console.log('Gameplay trailer',seconds,'seconds');
