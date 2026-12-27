import {elements} from './elements';
import {L} from '../i18n/locale';

export const skinCopy={
 label:L('史莱姆皮肤','Slime Skin'), classic:L('经典版','Classic'), palm:L('Q版','Chibi'),
 loading:L('正在加载皮肤…','Loading skin…'),
 failed:L('加载失败，已保留经典版。再选一次即可重试。','Could not load. Classic is still on. Select again to retry.')
};

export type SlimeSkin='classic'|'palm';
export const skinKey='slimefable.slimeSkin.v1';
export const palmTags=['WIND','FIRE','WATER','VOLT','STONE','DARK'] as const;
export const palmIndex=elements.map(e=>palmTags.indexOf(e.tag));
export function readSkin():SlimeSkin{
 try{return localStorage.getItem(skinKey)==='palm'?'palm':'classic'}catch{return 'classic'}
}

type Art={coat:HTMLImageElement;wind:HTMLImageElement};
export let palmArt:Art|undefined;
let pending:Promise<Art>|undefined;
let active:SlimeSkin='classic', wanted:SlimeSkin='classic', revision=0;
let failed=false;
const listeners=new Set<()=>void>();
export function observeSkin(fn:()=>void){listeners.add(fn);return ()=>listeners.delete(fn)}
const publish=()=>listeners.forEach(fn=>fn());
export const getSkin=()=>active;
export const skinStatus=()=>({wanted,failed,loading:wanted!==active});

async function loadArt(){
 const load=async(name:string)=>{
  const image=new Image();
  image.src=new URL('./slime-palm/'+name,document.baseURI).href;
  await image.decode();
  return image;
 };
 const [coat,wind]=await Promise.all([load('elements.webp'),load('wind.png')]);
 return {coat,wind};
}
export async function selectSkin(skin:SlimeSkin,save=true){
 const change=++revision;
 wanted=skin;failed=false;
 if(skin==='palm'&&!palmArt){
  publish();
  const request=pending??=loadArt();
  try{palmArt=await request}
  catch{
   if(pending===request)pending=undefined;
   if(change!==revision)return;
   wanted='classic';failed=true;publish();return;
  }
 }
 if(change!==revision)return;
 active=skin;
 if(save)try{localStorage.setItem(skinKey,skin)}catch{/* Session-only preference. */}
 publish();
}
if(readSkin()==='palm')void selectSkin('palm',false);

