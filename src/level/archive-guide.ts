import type {GateGuide} from '../../content/gate-help';
import {L,tx} from '../i18n/locale';

const say=(zh:string,en:string)=>tx(L(zh,en));
export function archiveGuide(id:string):GateGuide|undefined{
  if(id==='1112-1954')return {
    title:say('找到行李，送海员上船','Collect the luggage and see the sailor off'),
    steps:[
      say('去院子找彼得森。用 WASD 移动，靠近后按 F 或点互动。','Walk to Petersen in the yard with WASD. Press F or tap Interact up close.'),
      say('碰到巷中的帽子和屋顶的海员证。到柜子边，本体踩住一块踏板，按住 G 瞄准另一块，左键投出分身。','Touch the cap in the alley and the papers on the roof. Stand on one pad at the cabinet. Aim at the other with G and launch a split with left click.'),
      say('两块同时压下后取木箱。切到风属性，靠近船长按 F 或点互动。','Take the trunk when both pads are down. Switch to Wind and interact with the captain.')
    ],
    repair:say('踏板只亮一块时，先让本体站稳，再把分身投在另一块中心。','If only one pad lights, steady the body and land a split on the centre of the other.'),
    optional:say('登记大厅的旧铭牌是可选纪念品。','The old plaque is an optional keepsake.')
  };
  if(id==='1112-1980')return {
    title:say('借引力转弯','Use the gravity assist'),
    steps:[
      say('先看六秒预测线。空格或点推进，短促调整轨道。','Read the six-second preview. Use Space or Boost for small corrections.'),
      say('避开天体表面与密集光环。接近泰坦时观察慢下来的航线。','Avoid impacts and dense rings. Watch the path slow near Titan.'),
      say('让引力把航线弯向外侧，保持飞离直到越过边界。','Let gravity bend the course outward and coast beyond the boundary.')
    ],
    repair:say('航线中断后重新飞掠，先靠惯性滑行，减少推进次数。','Retry after a collision. Coast first and use fewer boosts.'),
    optional:say('拍照可选。青色取景框亮起时按 F 或点快门，留意金色信号。','Photos are optional. Press F or tap Shutter inside a lit frame. Look for a golden signal.')
  };
  if(id==='1112-2014')return {
    title:say('登陆与回传','Land and transmit'),
    steps:[
      say('向 Agilkia 降落，按住 C 或按住缓冲，减小反弹。','Land on Agilkia. Hold C or Cushion to soften the bounce.'),
      say('移到三处平台，等阳光照到脚下，各按一次 F 或点互动采集数据。','Visit all three platforms. Press F or tap Interact on each in sunlight.'),
      say('先补充电量，再到阴影中的 Abydos 按 F 或点互动，保持供电完成 8 秒回传。','Recharge, then interact at Abydos in shadow. Keep power for the eight-second transmission.')
    ],
    repair:say('先回阳光圈充电，等光照到目标平台再动身。','Return to sunlight to recharge. Wait until the target is lit.'),
    optional:say('寻找鸭形岩石是可选收集。','The duck rock is optional.')
  };
}
export function archiveKey(root:HTMLElement,zh:string,en:string,press:()=>void,release?:()=>void){
  const b=document.createElement('button');
  b.type='button';b.className='icon-btn jr-archive-key';b.textContent=say(zh,en);
  if(release){
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press()};
    b.onlostpointercapture=release;
    window.addEventListener('blur',release);
  }else b.onclick=press;
  root.querySelector('.hud-buttons')!.append(b);
}
