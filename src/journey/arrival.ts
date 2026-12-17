import {l} from './projects';

export const firstRoutes=[
  ['welcome','去读信','Read the letter','scroll'],
  ['sow','去种田','Grow crops','sprout'],
  ['yard','建造家园','Build a home','home']
] as const;

type Tips=[string,string,string,string];
const hints:Record<string, Tips>={
  move:['试着向前走。','Try walking forward.','按住 W 走几步，松开停下。','Hold W to walk forward, then release.'],
  look:['让镜头转向一旁。','Turn your view to the side.','松开 Alt，点一下场景再左右移动鼠标。也可以按住中键拖动。','Release Alt, click the scene and move the mouse sideways, or drag with the middle button.'],
  jump:['在平地上起跳。','Jump from level ground.','等落地后轻按一次空格。','Wait until you land, then tap Space once.'],
  switch:['左侧头像对应数字键。','The portraits show their number keys.','按 2 切换火属性。如果已经是火，按 3 切换水属性。','Press 2 for Fire. Already using Fire? Press 3 for Water.'],
  spell:['看看右下角亮起的技能。','Look for a ready skill at the lower right.','面向空地，等 E 亮起再按一次。也可用 R。','Face open ground and press E when ready. R also works.']
};
const taps:Record<string,Tips>={
  move:['摇杆在左下角。','Find the stick at the lower left.','按住摇杆中心，向上推一小段再松开。','Hold the stick, slide up a little, then release.'],
  look:['避开两侧的按钮。','Avoid the buttons on either side.','在角色旁的空白处按住，向左或向右划过屏幕。','Hold an empty spot near your slime and swipe sideways.'],
  jump:['找右下角的跳跃按钮。','Find Jump at the lower right.','先等角色落地，再轻点跳跃一次。','Wait until you land, then tap Jump once.'],
  switch:['看看左侧的头像。','Look at the portraits on the left.','点一个没有金色选框的头像，观察角色变化。','Tap a portrait without a gold frame and watch your slime change.'],
  spell:['技能在右下角。','Skills are at the lower right.','面向空地，点亮起的 E 或 R。倒计时结束就能再用。','Face open ground and tap a ready E or R. Wait for the countdown to use it again.']
};

export function arrivalHelp(id:string,touch:boolean,detail=false){
  const [zh,en,longZh,longEn]=(touch?taps:hints)[id];
  return detail?l(longZh,longEn):l(zh,en);
}

export function expansionTip(slot:HTMLElement){
  switch(slot.dataset.reason){
    case 'pick':return l('点地图上相邻的＋选地。','Pick an adjacent + on the map.');
    case 'cost':return l('还差 '+slot.dataset.missing+' 贝壳。可少选地块或改选净地。','Short by '+slot.dataset.missing+' shells. Select fewer plots or choose empty land.');
    case 'level':return l('整景需要家园 Lv.'+slot.dataset.level+'。先选净地，升级后再试。','Layout needs home Lv.'+slot.dataset.level+'. Choose empty land for now.');
    case 'ready':return l('核对面积、贝壳和布置，点「确认开垦并布置」。','Check area, cost and layout, then confirm the expansion.');
    default:return l('点下方「扩地」，选一块相邻土地。','Open Expand below to pick a neighbouring plot.');
  }
}
