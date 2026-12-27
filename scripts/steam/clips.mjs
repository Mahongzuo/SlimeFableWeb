import {readdirSync, readFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base='qa/promo/clips';
const files=readdirSync(base).filter(f=>f.endsWith('.mp4'));
export const clips = ['3_2_', '1_1_', '3_5_', '5_3_', '6_2_', '6_5a_', '6_1_', '5_1_', '5_2_', '7_1_', '7_2_', '7_3_', '7_4_', '7_5_', '8_2a_', '8_2b_', '1_3_', '8_4_'].map((prefix,i)=>{
 const file=files.find(f=>f.startsWith(prefix));
 const duration=JSON.parse(readFileSync(base+'/'+file.replace('.mp4','.json'))).duration_s;
 const use=[3.5,4,3,4,3.5,3,3,4,3.5,3,3,3.5,3,3,2.5,2.5,3.5,4][i];
 if(duration<use)throw Error(file+' too short '+duration);
 return {file:base+'/'+file,duration,use,seek:(duration-use)/2};
});
export const ff=(...args)=>execFileSync('ffmpeg',['-y','-hide_banner','-loglevel','error',...args.map(String)]);
if(process.argv.includes('--review')){
 mkdirSync('.cache/steam/review',{recursive:true});
 for(const [i,c] of clips.entries()){
   ff('-ss',c.duration/2,'-i',c.file,'-frames:v',1,'-vf','scale=320:180','.cache/steam/review/'+i+'.jpg');
 }
 ff('-i','.cache/steam/review/%d.jpg','-vf','tile=3x6','-frames:v',1,'.cache/steam/clips.jpg');
}
