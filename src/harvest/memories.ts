import type {Project} from '../journey/state';
import type {LifeData} from '../life/state';
import {L,tx} from '../i18n/locale';

// Each resident remembers a particular shared task after the player has met them.
// These are independent of the short-lived activity animations in the street.
const notes = {
  porch: [
    ['rope','亭里的风铃，我用咱俩盘的绳挂好了。','I hung the pavilion chime with the rope we coiled.'],
    ['map','你的小亭子，现在也画在地图上啦。','Your pavilion is on the map now.'],
    ['kite','风铃一响，我就知道今天能放纸鸢。','When your chimes ring, it’s kite weather.'],
    ['wind','亭里的风铃比叶片还早报信。','The pavilion chime caught the breeze before the vanes.'],
    ['bamboo','下次在亭边，我教你把竹骨扎成燕子。','Next time at the pavilion we can shape a swallow frame.'],
  ],
  market: [
    ['tea','集市散了，给你留了一杯热茶。','The market has closed. I saved you some hot tea.'],
    ['candy','上回的试吃摊，下回让我也摆几串糖吧。','May I add a few candy skewers to your next tasting?'],
    ['fruit','那篮果子，赶上你的试吃会了。','That basket of fruit made it to your tasting.'],
    ['scale','试吃那天，秤盘就没空过。','That scale never stood still at the tasting.'],
    ['leaf','上回集市里，连扇子都沾了茶香。','Even my fan smelled of tea after your market.'],
    ['flour','下次试吃，我用你筛的面做点心。','I’ll use the flour you sifted at our next tasting.'],
  ],
  park: [
    ['post','你们找宝物那条路，我也记下了。','I marked your treasure trail on my map.'],
    ['bird','上回寻宝，连芦苇里的鸟都跟着你们。','Even the reed birds followed your treasure hunt.'],
    ['nut','松果壳也能藏线索，下回找找看。','Look inside the pine cones for clues on your next hunt.'],
  ],
  music: [
    ['drum','音乐台上的最后一拍，真齐！','That last beat on the stage was perfectly together!'],
    ['wheel','你上回那首曲子，跟水轮转得一样快。','Your last tune kept pace with the mill wheel.'],
  ],
  sky: [
    ['lamp','下次放映，我把灯调暗一点。','I’ll dim my lanterns for your next sky show.'],
    ['fish','上次放映的星星，全掉进鱼漂旁边啦。','Your projected stars fell right beside my float.'],
    ['boat','下次放映，让小叶船载几颗星星。','At your next show my leaf boat can carry a few stars.'],
    ['glow','你的星空亮起来，萤火也跟着飞高了。','The fireflies rose higher when your sky lit up.'],
  ],
  fair: [
    ['umbrella','庆典那天，这把伞下挤了四个人！','Four of us fit under my parasol at the festival!'],
    ['flower','庆典上你挑的花，谢了我也会压进书里。','I’ll press your festival flowers between my books.'],
    ['ribbon','庆典的彩带，我收好了，明年还能用。','I saved our festival ribbons for next year.'],
    ['paint','你主持庆典的样子，已经画进港口那幅画了。','I painted you hosting the festival in my harbour scene.'],
  ],
} as const satisfies Record<Project,readonly (readonly [string,string,string])[]>;
export function rememberGathering(life:LifeData,p:Project) {
  for(const [id] of notes[p]){
    if(life.records['neighbor-'+id]||life.records['harvest/guest/'+id])life.records['harvest/shared/'+id]=1;
  }
}
export function gatheringLine(life:LifeData,id:string) {
  if(!life.records['harvest/shared/'+id])return '';
  for (const entries of Object.values(notes)) {
    const entry=entries.find(([k])=>id===k);
    if(entry)return tx(L(entry[1],entry[2]));
  }
  return '';
}
