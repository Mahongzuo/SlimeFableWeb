import {activity,degree,featured,headline,type Worker} from '../../content/workshops';
import {regions,name,tr as l} from '../world-atlas/core/catalog';
import type {LifeData} from '../life/state';
import {stageOf} from './progress';
import notes from '../../content/workshops/notes.json';
import {registerGuideSection} from '../ui/guide-catalog';

registerGuideSection({
  id: 'living-workshops',
  order: 17.5,
  icon: '🧭',
  get title() { return l('访客与工坊', 'Visitors and workshops'); },
  get subtitle() { return l('在三座外岛和五卷地图寻找正在工作的人。', 'Find people at work on the three outer islands and across the five atlas volumes.'); },
  get cards() {
    return [{
      icon: '📖',
      title: l('从工作现场到手账', 'From the workbench to your journal'),
      summary: workHelp(),
    }];
  },
  get tip() { return l('工坊是可选探索。离开后可从同一步继续。', 'Workshops are optional. You can leave and resume at the same step.'); },
});
export const workerNotes=notes as Record<string,string[][]>;
export const storyContext:Record<string,[string,string]>={
  garden:['计成在《园冶》中讨论了借景。这里的三扇窗让你在行走中试一试，远山与近处的建筑怎样同入一幅景。','Ji Cheng discussed borrowed scenery in Yuan Ye. Walk between the three frames to bring distant hills and nearby architecture into one view.'],
  aquarium:['维尔普勒－鲍尔在西西里岛研究船蛸。外岛邀请她在环池演示观察水生动物的方法。','Villepreux-Power studied the argonaut in Sicily. The island hosts her as a time visitor to demonstrate observations of aquatic life.'],
  lamps:['格蕾丝·达林生活在英格兰东北海岸的灯塔，曾参与海难救援。四津岛的灯与航道模型取材于她熟悉的海岸生活。','Grace Darling lived at a lighthouse off the north-east coast of England and took part in a sea rescue. The lights and model channel evoke that coastal life.'],
  roof:['雷金玉为清代宫廷营造匠师。模型上的柱网与可揭开的顶盖让你从内外两面读懂屋架。','Lei Jinyu worked on architecture for the Qing court. The post grid and removable roof let you study the frame from inside and out.'],
  bridge:['艾米莉·沃伦·罗布林参与了纽约布鲁克林大桥的建造。工作案把两岸之间的工程缩成一辆小车能走完的距离。','Emily Warren Roebling helped bring the Brooklyn Bridge to completion. On the bench, a small cart can travel the length of the crossing.'],
  doll:['田中久重制作过机关人偶。侧盖、手轮和停点让你看见动作怎样从机件传到人偶身上。','Tanaka Hisashige made mechanical dolls. The side cover, handwheel and stop show how motion travels from the mechanism to the figure.'],
  photo:['欧仁·阿杰用相机记录巴黎的街道和店铺。试着靠屋檐、窗框和街缘，在手账里留下自己的街景对照。','Eugène Atget photographed the streets and shops of Paris. Use rooflines, window frames and curbs to make your own pair of street views.'],
  fossil:['玛丽·安宁在英格兰莱姆里吉斯海岸寻找化石。这里沿着岩面露出的纹路，体验观察与比对标本的过程。','Mary Anning searched for fossils along the coast at Lyme Regis in England. Trace the marks in the exposed stone and compare the specimens.']
};
const portraits=import.meta.glob<string>('../../content/workshops/portraits/work-*.webp',{query:'?url&no-inline',import:'default'});
export function portrait(p:Worker){return portraits['../../content/workshops/portraits/'+p.id+'.webp']?.();}
const outer:Record<string,[string,string]>={cangque:['沧阙岛','Cangque Island'],atlantis:['亚特兰蒂斯','Atlantis'],'four-harbors':['四津岛','Four Harbors']};
export function placeName(p:Worker){const r=regions.find(r=>r.id.endsWith('/'+p.region));return r?name(r):l(...outer[p.region]);}
export function workTitle(p:Worker){const [zh,en]=headline[p.work]??activity(p).title;return l(zh,en);}
export function status(life:LifeData,p:Worker){const stage=stageOf(life,p);return stage===3?(featured.has(p.work)?l('重点故事已完成','Story complete'):l('工作已完成','Work complete')):stage?l('已参与工作','Took part')+' '+stage+'/3':life.people?.known[p.id]?l('已结识','Met'):l('尚未结识','Unmet');}
export function workHelp(){return l('从港口或主锚出发，在 M 地图追踪工坊。看见工作台或访客后按 F 或点提示。观察台要看左右两侧，手轮逐齿转动，有刻线的工具要把手柄对准铜线。屋架合顶、放行小车、释放快门都由你亲手完成。重点故事按提示去下一件工具；普通工作可在同桌继续。位置不准可立即重试，离开会保存已完成的步骤。B → 历史人物 → 工作手账可重读。初识得 3 贝壳，完成工作另得 6，重点故事另得 12，各发一次。','Walk from the harbor or main gate and track a workshop on M. Press F or tap a worker or bench. Inspect both sides at an observation bench, turn a wheel tooth by tooth, or align a handle with its brass mark. Lower the roof, release the cart or press the shutter yourself to finish. Follow the tool hints for a featured story. Ordinary work continues at the same bench. Retry freely or return to resume. Read your field journal in B → Historical people. Meeting earns 3 shells, regular work 6 and featured stories 12, once each.');}
export function rewardText(p:Worker){return l('首次完成 +'+degree(p)+' 贝壳','First completion +'+degree(p)+' shells');}
export function streetPhoto(source?:HTMLCanvasElement){
  const canvas=source??Array.from(document.querySelectorAll('canvas')).filter(c=>!c.closest('dialog')&&c.clientWidth>250&&c.clientHeight>180).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];
  if(!canvas)return;
  try{const copy=document.createElement('canvas');copy.width=320;copy.height=180;const ink=copy.getContext('2d')!;ink.drawImage(canvas,0,0,320,180);return copy.toDataURL('image/jpeg',.68);}catch{return;}
}
