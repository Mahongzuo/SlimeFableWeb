import * as T from 'three';
import {Loom} from './skin';
import type {Neighbor} from './roster';
const gold=0xefad4d,wood=0x934a29,red=0xdc3727,leaf=0x4d9960,cream=0xffedbb,blue=0x315269;
export function tool(p:Neighbor,fine:boolean,index=p.style,season=0){
  const b=new Loom(fine),rod=b.thread.bind(b),ball=b.ball.bind(b),ring=b.ring.bind(b);
  const stem=(l:number,h:number,c=wood,w=.012)=>rod([[0,l,0],[0,h,0]],w,c);
  const disc=(r:number,y:number,c:number,h=.016)=>b.tube(0,0,[[y-h,0,0,c],[y-h,r,r,c],[y+h,r,r,c],[y+h,0,0,c]]);
  const {trim:t,coat:k}=p;
  switch(index){
    case 0:
      for(let i=0;i<(fine?5:2);i++)ring(0,-.123,i*.014,.131,.011,i%2?gold:wood,'z');
      rod([[0,.014,0],[-.02,-.093,.05],[.117,-.278,.065]],.012,cream);break;
    case 1:case 22:
      rod([[-.092,-.116,0],[0,.018,0],[.092,-.116,0]],.007,wood);
      ball(0,-.197,0,.118,.115,.117,index===1?0xff983d:0xa6e583);
      for(let i=-2;i<=2;i++)ring(0,-.197+i*.034,0,.12-i*i*.006,.004,red);
      for(const i of [-1,1])disc(.078,-.197+i*.102,wood);
      stem(-.423,-.296,red,.016);break;
    case 2:case 4:case 13:
      b.tube(0,0,[[-.08,.153,.014,cream],[.139,.153,.014,cream]],0,8);
      for(const s of [-1,1])rod([[s*.15,-.09,0],[s*.15,.15,0]],.013,wood);
      rod([[-.126,-.064,.015],[-.074,.052,.017],[.048,.004,.016],[.078,.079,.016]],.006,leaf);
      for(let j=0;j<4;j++){const a=j*Math.PI/2;rod([[.078,.079,.019],[.078+.042*Math.cos(a),.079+.042*Math.sin(a),.019]],.008,red)}
      break;
    case 3:
      stem(-.103,.94);b.tube(0,0,[[.715,.494,.494,cream],[.733,.491,.491,k],[.81,.396,.396,k],[.93,.036,.036,t],[.94,0,0,t]],0,12);
      for(let j=0;j<12;j++){const a=Math.PI*j/6;rod([[0,.92,0],[.398*Math.sin(a),.814,.398*Math.cos(a)],[.493*Math.sin(a),.72,.493*Math.cos(a)]],.005,gold)}
      break;
    case 5:case 24:
      b.tube(0,0,[[0,.053,.053,blue],[.022,.061,.061,cream],[.109,.081,.081,cream],[.114,.082,.082,gold]]);disc(.074,.099,index===24?0xf2ab33:wood,.004);
      if(index===24){stem(-.03,.078,leaf,.035);disc(.051,.155,leaf,.05);disc(.03,.226,gold,.022)}
      break;
    case 6:
      stem(-.143,.14,wood,.017);
      for(const v of [-1,1])disc(.078,v*.073,gold,.012);
      disc(.055,0,0xbc424c,.061);
      if(fine)for(let i=-3;i<=3;i++)ring(0,i*.016,0,.055,.003,0xf58b70);
      break;
    case 7:
      stem(-.106,.402,0xd69854,.007);
      for(let j=0;j<5;j++){const y=.105+.063*j;ball(0,y,0,.036,.038,.035,j%2?red:0xb52123);ball(.016,y+.015,.026,.009,.006,.006,cream)}
      break;
    case 8:
      disc(.123,0,red,.08);
      for(const s of [-1,1])disc(.131,s*.083,cream,.008);
      for(let v=0;v<12;v++){const a=v*Math.PI/6;ball(.124*Math.sin(a),.061,.124*Math.cos(a),.009,.01,.009,gold)}
      break;
    case 10:case 9:case 18:case 21:
      stem(-.074,.19,leaf);
      for(let i=0;i<(index===10?4:8);i++){
        const a=i*Math.PI/(index===10?2:4),r=index===21?.027:.061;
        ball(r*Math.sin(a),.188+r*Math.cos(a),.006,.039,.072,.016,
          index===10?i%2?red:t:index===18?leaf:index===21?i%2?wood:gold:[0xf48f9d,0xfef1b2,0xff8434,0xdefaff][season],-a);
      }
      ball(0,.187,.025,.033,.034,.016,gold);break;
    case 11:case 23:
      for(let v=0;v<3;v++)rod([[0,0,0],[v*.042,.075,.014],[v*.064,.164,.04],[.086+v*.04,.138,.08],[.102+v*.047,-.162,.136]],.012,index===23?gold:[red,t,k][v]);break;
    case 12:
      stem(-.116,.72,wood,.009);rod([[0,.718,0],[.041,.5,.085],[.023,.268,.121]],.002,cream);
      ball(.023,.259,.121,.018,.042,.018,red);break;
    case 14:
      for(const v of [-1,1]){
        rod([[v*.052,0,-.05],[v*.052,0,.085]],.046,blue);
        ball(v*.052,0,.085,.045,.043,.01,0x75cbd4);ring(v*.052,0,.08,.046,.006,gold,'z');
      }
      break;
    case 15:
      ball(0,.018,0,.142,.025,.086,leaf);
      for(const v of [-1,1])ball(.09*v,.044,0,.094,.024,.076,0x78bc64,v*.395);
      stem(.02,.145,cream,.005);ball(.025,.106,0,.035,.05,.009,cream,.27);break;
    case 16:case 19:case 25:
      b.tube(0,0,[[-.058,0,0,wood],[-.053,.13,.123,wood],[.046,.179,.163,gold]]);
      for(let j=0;j<5;j++)ring(0,-.045+j*.023,0,.14+j*.011,.007,j%2?0xe29040:wood);
      if(index===19)disc(.164,.041,cream,.01);
      else for(let j=0;j<8;j++){
        const x=.1*Math.sin(j),z=.1*Math.cos(j);
        ball(x,.074,z,.048,.052,.048,j%2?red:0xff9d24);ball(x+.01,.126,z,.022,.008,.013,leaf,.5)
      }
      break;
    case 17:
      rod([[-.22,.104,0],[.22,.104,0]],.013,wood);stem(-.074,.15,gold);
      for(const s of [-1,1]){
        for(const h of [-1,1])rod([[.182*s,.104,0],[.182*s,-.107,.078*h]],.004,wood);
        ball(.182*s,-.11,0,.099,.021,.092,gold);
      }break;
    case 20:
      stem(-.09,.221,0x778485,.019);
      rod([[-.047,.274,0],[-.051,.22,0],[0,.19,0],[.051,.22,0],[.047,.274,0]],.017,0xa9baca);
      ball(0,-.076,0,.03,.044,.026,wood);break;
    case 26:stem(-.064,.19);ball(0,.197,0,.027,.028,.027,red);break;
    case 27:disc(.091,0,cream,.086);ring(0,.063,0,.094,.012,wood);break;
    case 29:case 30:case 31:{
      const tone=[0x3fb5ad,0xed7448,0x946aba][index-29];
      for(const s of [-1,1]){
        ball(.089*s,.081,0,.07,.115,.012,tone,-.74*s);
        ball(.076*s,-.046,0,.053,.073,.011,tone,.77*s);
        ball(.096*s,.088,.013,.032,.052,.006,cream,-.74*s);
        ball(.093*s,.079,.018,.019,.024,.005,blue);
        rod([[0,.078,0],[s*.038,.176,0]],.005,gold);
      }
      ball(0,.014,0,.019,.098,.017,blue);break;
    }
    case 28:ball(0,0,0,.064,.063,.064,red);ball(.022,.06,0,.038,.012,.02,leaf,.45);break;
  }
  const item=b.mesh();if(index===9)item.material=item.material.clone();item.name=p.id+'-tool-'+index;return item;
}
/** A low, freestanding sloped tray, fitted to the actual distance between the hands. */
export function fruitTray(){
  const b=new Loom();
  b.tube(0,0,[[-.072,.51,.137,wood],[-.021,.51,.138,wood],[-.008,.507,.138,gold],[0,.503,.138,cream],[0,0,0,cream]],0,16);
  for(const s of [-1,1]){
    b.tube(.34*s,0,[[-.94,.034,.05,wood],[-.85,.035,.051,gold],[-.81,.03,.044,wood],[-.071,.03,.044,wood]]);
    if(s===1)b.thread([[-.34,-.69,.0],[.34,-.69,.0]],.018,wood);
  }
  return b.mesh();
}
export function portrait(){
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=300;
  const ink=canvas.getContext('2d')!,map=new (T.CanvasTexture)(canvas);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(.54,.42),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
  mesh.name='lake-sketch';
  let previous=-1;
  function draw(progress:number,hue:number,season:number,extra:boolean,wide=false){
    const key=Math.floor(progress*30)+hue*100+season*1000+(extra?10000:0)+(wide?20000:0);
    if(key===previous)return;previous=key;
    ink.fillStyle='#fff2d1';ink.fillRect(0,0,384,300);
    ink.save();ink.beginPath();ink.rect(0,0,384,Math.ceil(300*progress));ink.clip();
    for(let i=0;i<4;i++){
      ink.fillStyle=['#acc9ba','#75a49d','#427b78','#94ced0'][i];ink.beginPath();ink.moveTo(0,300);
      for(let x=0;x<=384;x+=4)ink.lineTo(x,78+i*25+Math.sin(x*.024+i*2)*(28-i*9));
      ink.lineTo(384,300);ink.fill();
    }
    ink.fillStyle='#ef9256';ink.beginPath();ink.arc(300,46,23,0,7);ink.fill();
    ink.fillStyle=['#58b2e0','#92ded3','#ee745a','#9770d8','#564c82','#a7bc57'][hue]??'#52ad99';
    ink.lineWidth=6;ink.strokeStyle='#34455a';ink.beginPath();ink.ellipse(186,217,wide?114:83,wide?37:61,0,0,7);ink.fill();ink.stroke();
    for(const x of [156,218]){
      ink.fillStyle='#393249';ink.beginPath();ink.ellipse(x,223,7,10,0,0,7);ink.fill();
      ink.fillStyle='white';ink.fillRect(x-4,216,5,5);
    }
    if(extra)for(let j=0;j<12;j++){
      ink.fillStyle=['#ed99aa','#45a479','#d98037','#ffffff'][season];ink.beginPath();
      ink.ellipse(15+j*32,50+44*Math.sin(j*2.1),5,10,j*.9,0,7);ink.fill();
    }
    ink.restore();map.needsUpdate=true;
  }
  return {mesh,draw,dispose(){map.dispose();mesh.geometry.dispose();mesh.material.dispose()}};
}

