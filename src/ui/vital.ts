import {ELEMENT_ORDER} from '../slime/elements';

// Row-major placement in the medallion sheet. Tone, reflected light, engraved finial.
const seals=[
 ['wind','#117b69','#88edb2','M2 21Q4 3 23 2Q20 19 10 18L17 9Z'],
 ['fire','#cb4116','#ffbc37','M11 23Q0 19 7 9L9 13Q14 9 11 1Q26 11 19 20L16 15L14 21Z'],
 ['water','#1767b2','#6feafb','M12 1C9 7 3 12 4 16A8 8 0 1 0 20 16Q19 11 12 1ZM7 14Q6 19 12 20Q9 17 7 14Z'],
 ['volt','#7836be','#dfa1ff','M12 1H21L14 10H22L6 24L10 14H3Z'],
 ['stone','#995715','#ffcf60','M3 8L11 1L21 6L23 16L12 23L2 17ZM11 4L8 9L17 10ZM9 11L12 20L16 12Z'],
 ['dark','#46247c','#9789ff','M19 3A11 11 0 1 0 22 17Q7 18 13 3ZM19 6L20 9L23 10L20 11L19 14L18 11L15 10L18 9Z'],
 ['phoebe','#b9791c','#ffdf82','M12 0L16 11L24 12L16 15L12 24L9 15L0 12L9 10Z'],
 ['guardian','#b02628','#ff9253','M2 18Q6 13 6 9Q6 4 11 4L12 1L14 4Q19 5 19 10L22 18ZM9 20H16Q12 26 9 20Z'],
 ['florolo','#b23569','#ff9eb9','M12 21Q2 20 1 8L8 12L12 1L16 12L23 8Q22 20 12 21Z'],
] as const;
export function sealIndex(element:number,form='slime'){
 const portrait=seals.findIndex(s=>s[0]===form);
 return portrait>=6?portrait:Math.max(0,ELEMENT_ORDER.findIndex(id=>id===element));
}
export function bindVital(root:HTMLElement,element:number,form='slime'){
 const i=sealIndex(element,form),[id,ink,light,path]=seals[i];
 if(root.dataset.seal===id)return;
 root.dataset.seal=id;
 root.style.setProperty('--hp-tone',ink);
 root.style.setProperty('--hp-glint',light);
 root.style.setProperty('--hp-cell',[(i%3)*50,Math.floor(i/3)*50].map(v=>v+'%').join(' '));
 let tip=root.querySelector<HTMLElement>('.vital-tip');
 if(!tip){
   tip=document.createElement('i');tip.className='vital-tip';tip.setAttribute('aria-hidden','true');
   root.append(tip);
 }
 tip.innerHTML='<svg viewBox="0 0 24 24" fill-rule="evenodd"><path d="'+path+'"/></svg>';
}
