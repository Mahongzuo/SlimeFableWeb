import type {Box} from '../slime/types';
import type {Court} from './sports-park';
import shapes from './sports-collision.json';

/** Shared by physical seats and the match audience. Coordinates are pitch-local. */
export function* standSeats(){
  for(const side of [-1,1])for(let row=0;row<5;row++)for(let column=-11;column<=11;column++){
    if(Math.abs(column)===4)continue; // two stair aisles
    yield {side,row,column,x:side*20+column*28/23,y:(row+1)*.49+.245,z:-35.73-row*1.3};
  }
}

// Local metres in the five shipped GLBs. Build synchronously so the controller
// and the particle worker get identical shapes even before the models arrive.
export function courtContact({sport,x,y,z}:Pick<Court,'sport'|'x'|'y'|'z'>):Box[]{
  const boxes:Box[]=[];
  function add(name:string,x0:number,y0:number,z0:number,x1:number,y1:number,z1:number,yaw=0){
    boxes.push({name:'sport-'+sport+'-'+name,min:[x+x0,y+y0,z+z0],max:[x+x1,y+y1,z+z1],camera:y1>.9,yaw,ceiling:y0>.5});
  }

  // Each strip spans one facet between successive radii. Adjacent strips
  // overlap on the inside of corners, never beyond the outer dodecagon.
  function parasol(cx:number,cz:number,r:number,tip:number){
    const half=Math.PI/12;
    const rings=[0,.233,.467,.7,.775,.85,.925,1];
    const drop=(u:number)=>u<=.7?.3*u:.21+.9*(u-.7);
    for(let i=1;i<rings.length;i++){
      const inner=rings[i-1],outer=rings[i];
      const a=r*inner*Math.cos(half),b=r*outer*Math.cos(half);
      const w=r*outer*Math.sin(half),top=tip-drop((inner+outer)*.5);
      for(let j=0;j<12;j++){
        const yaw=(2*j+1)*half,mid=(a+b)*.5;
        const px=cx+mid*Math.cos(yaw),pz=cz-mid*Math.sin(yaw);
        add('Canopy',px-(b-a)*.5-.001,top-.105,pz-w,px+(b-a)*.5,top,pz+w,yaw);
      }
    }
    add('Finial',cx-.056,tip-.08,cz-.056,cx+.056,tip+.075,cz+.056);
  }

  for(const row of shapes[sport]){
    const [group,...coords]=row,[a,b,c,e,f,g]=coords.map(Number);
    // Pool volumes and the sloping stair surface are handled by SportsPark.
    if(group==='WaterVolume'||isPoolRamp(String(group),e-a,g-c,f-b))continue;
    if((group==='Clubhouse'||group==='Garden'||group==='Sideline')&&f===.96){
      add('Seat',a,0,c+.05,e,.54,g-.025);
      add('Backrest',a,.54,c,e,1.023,c+.095);
    }else if(group==='Clubhouse'&&f===1.88){
      add('UmpireChair',a,b,c,e,1.92,g);
      add('UmpireBack',-.4,1.92,-7.55,.4,2.35,-7.47);
    }else if(group==='DeckFurniture'&&f===.54){
      add('Lounger',a,0,-9.4,e,.36,-8.08);
      for(let i=0;i<4;i++)add('LoungerBack',a,.27,-9.4-(i+1)*.13,e,.42+i*.125,-9.4-i*.13);
    }else if(group==='Goals'&&b===1.7){
      for(let i=0;i<8;i++){
        const px=a+(e-a)*(a>0?i:7-i)/8,top=2.46-.74*i/8;
        add('GoalNet',px,top-.145,c,px+(e-a)/8,top,g);
      }
    }else{
      add(String(group),a,b,c,e,f,g);
    }
  }

  if(sport==='tennis'){
    for(const side of [-1,1])parasol(side*5.22,-8.17,1.48,2.62);
  }else if(sport==='swim'){
    for(const px of [-8.73,-2.77])parasol(px,-9.57,1.42,2.54);
  }else if(sport==='badminton'){
    const cx=-3.65,cz=-4.68;
    add('Ridge',cx-2.585,2.57,cz-.058,cx+2.585,2.69,cz+.058);
    for(const side of [-1,1]){
      const beam=cz+side*.55;
      add('Beam',cx-2.275,2.03,beam-.075,cx+2.275,2.23,beam+.075);
      // The last two bays on each end turn up toward the eaves.
      for(const [left,right,rise] of [[-2.56,-2.18,.16],[-2.18,-1.81,.07],[-1.81,1.81,.01],[1.81,2.18,.07],[2.18,2.56,.16]]){
        for(let i=0;i<5;i++){
          const t=(i+.5)/5,top=2.64-(.39-rise)*t;
          const pz=cz+side*t*1.12;
          add('Shelter',cx+left,top-.135,pz-.113,cx+right,top,pz+.113);
        }
      }
    }
    for(const i of [-2,-1,0,1,2])add('WallCap',3.8*i-1.905,.717,-6.185,3.8*i+1.905,.803,-5.915);
  }else if(sport==='basketball'){
    add('MuralCap',-12.23,2.52,-10.55,.39,2.62,-10.29);
    for(const side of [-1,1])for(let i=0;i<8;i++){
      const px=side*(15.41-2.3*(i+.5)/8),py=1.79+1.52*(i+.5)/8;
      add('HoopBrace',px-.15,py-.15,-.078,px+.15,py+.15,.078);
    }
  }else if(sport==='football'){
    for(const side of [-1,1]){
      const cx=side*20;
      for(const end of [-1,1])add('Floodlight',side*55.86-1.505,8.69,end*37.3-.2,side*55.86+1.505,9.78,end*37.3+.2);
      for(const px of [cx-11.48,cx,cx+11.48])for(let j=0;j<8;j++){
        const pz=-41.58+j*4.75/8,py=4.5+j*1.53/8;
        add('StandBrace',px-.1,py-.1,pz,px+.1,py+.29,pz+4.75/8);
      }
      for(let i=-6;i<6;i++){
        const px=cx+i*29.02/12,arch=.49*Math.cos((i+.5)*Math.PI/12);
        add('StandEave',px,5.83+arch,-35.2,px+29.02/12,6.05+arch,-34.94);
        for(let j=0;j<4;j++){
          const pz=-41.984+j*1.729,top=6.43+(arch-.46)*(j+.5)/4;
          add('StandRoof',px,top-.16,pz,px+29.02/12,top,pz+1.73);
        }
      }
    }
    for(const {x:px,y:seat,z:pz} of standSeats()){
      add('StandSeat',px-.295,seat-.245,pz-.285,px+.295,seat,pz+.285);
      add('StandBack',px-.30,seat-.075,pz-.29,px+.30,seat+.285,pz-.19);
    }
  }
  return boxes;
}

export function isPoolRamp(group:string,width:number,depth:number,height:number){
  return group==='Basin'&&width>2.5&&width<2.8&&depth>2.9&&height>1.5;
}
