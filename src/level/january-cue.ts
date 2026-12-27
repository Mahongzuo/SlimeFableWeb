import type {Cue} from './december-guide';
import {L,tx} from '../i18n/locale';

// Only describe actions the marker can actually perform from the current position.
export function approach(c:Cue,d:number){
 if(c.key==='G')return c.meter?d>=.78:d>=4.1;
 if(c.key==='Shift')return d>3.1;
 if(/^[1-6]$/.test(c.key))return d>=.8;
 return d>.39||c.key==='➜';
}
const verbs:Record<string,[string,string]>={
 G:['投分身','Cast'],X:['回收','Recall'],J:['出手','Act'],Shift:['滑入','Dash'],
 F:['确认','Confirm'],'↑':['跳起','Jump'],'↑ F':['跳起确认','Jump + F'],'↑ J':['跳起行动','Jump + J'],
 '…':['保持','Hold'],'➜':['走这里','Go here']
};
export function markerText(c:Cue,d:number,flat:boolean,relay:boolean){
 const k=c.key;
 if(relay&&k==='…')return tx(c.meter?L('站稳等亮','Stay here'):L('等分身落稳','Wait for clone'));
 if(k==='➜'||(!relay&&approach(c,d)))return tx(L('点此靠近','Tap to move'));
 if(c.meter&&c.ready===false&&k!=='C'&&k!=='…')return tx(L('等亮起','Wait for green'));
 if(k==='C')return tx(flat?L('收身 C','Rise C'):L('摊开 C','Flatten C'));
 if(/^[1-6]$/.test(k))return tx(L('切属性 ','Switch '))+k;
 const pair=verbs[k];
 return pair?tx(L(...pair))+(/^[FGXJ]$|^Shift$/.test(k)?' '+k:''):k;
}
