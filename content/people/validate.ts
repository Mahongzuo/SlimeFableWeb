import type {Person,PersonStory} from './types';

/** Use in batch authorship and QA; runtime loads only the chosen island's story. */
export function inspectCard(person:Person,story:PersonStory|undefined):string[]{
  const problems:string[]=[],l=person.look;
  if(!/^[a-z][a-z0-9-]+$/.test(person.id))problems.push('人物 ID 应为稳定的英文标识');
  if(person.signatures.length<2||new Set(person.signatures).size!==person.signatures.length)problems.push('至少两种不同的识别特征');
  if(!Number.isFinite(l.height)||l.height<1.1||l.height>2.3||!Number.isFinite(l.build)||l.build<.65||l.build>1.5)problems.push('身高或体型超出共用骨架范围');
  if(l.accessory==='hairpin'&&!['none','flowers'].includes(l.cap))problems.push('头饰会遮住发簪');
  if(l.cap==='flowers'&&['flyaway','shaved','topknot'].includes(l.hair))problems.push('花冠须配合可固定的发型');
  if(l.hair==='flyaway'&&l.cap!=='none')problems.push('帽檐与蓬发冲突');
  if(!['left','right'].includes(l.hand))problems.push('道具缺少有效握点');
  if(!story?.intro||!story.topics||story.topics.length<2)problems.push('缺少介绍或两个可展开的话题');
  for(const topic of story?.topics??[]){
    if(!topic.title||!topic.text||!/^https:\/\/[a-z0-9.-]+\/[^\s]+$/i.test(topic.source))problems.push('话题正文或可追溯的史料链接缺失');
  }
  return problems;
}
