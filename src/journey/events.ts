import {projects,type Project} from './state';
import type {Portfolio} from './projects';

/** Observe the existing ledgers. No parallel copy of scores or second payout. */
export class JourneyEvents {
  private region='';
  private earned?:{site:Project;id:string};
  update(region:string,prior:Portfolio,next:Portfolio){
    if(this.region!==region){
      this.earned=undefined;
      this.region=region;
      return;
    }
    for(const site of projects){
      if(site==='fair'||next[site].length<=prior[site].length)continue;
      const old=new Set(prior[site].map(v=>v.id));
      const item=next[site].find(v=>!old.has(v.id));
      if(item)this.earned={site,id:item.id};
    }
  }
  latest(out:Portfolio){
    const v=this.earned;
    if(!v)return;
    const item=out[v.site].find(it=>it.id===v.id);
    if(item)return {site:v.site,name:item.name};
  }
}
