import {cliff,glassIds,siteInfo,radius,pools} from './sites';
export function drawIsles(g:CanvasRenderingContext2D,region:string,scale:number,at:(x:number,z:number)=>[number,number]){
  for(const id of glassIds){
    if(region!=='sea'&&region!==id)continue;
    const [x,z]=siteInfo[id].center;
    g.save();g.translate(...at(x,z));g.scale(scale,scale);
    function rect(x:number,z:number,w:number,d:number,c:string){
      g.fillStyle=c;g.fillRect(x-w/2,z-d/2,w,d);
    }
    function disk(x:number,z:number,r:number,c:string){
      g.beginPath();g.arc(x,z,r,0,2*Math.PI);g.fillStyle=c;g.fill();
    }
    g.beginPath();
    for(let i=0;i<256;i++){
      const a=i*Math.PI/128,r=radius(id,a);
      g.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    }
    g.closePath();g.lineWidth=6;g.strokeStyle='#dde1bc';g.stroke();g.fillStyle='#9eb379';g.fill();
    rect(0,53,12,110,'#dfc295');
    if(id===cliff){
      rect(-20,-3,81,55,'#e0d8b7');
      for(const [a,b,w,h] of pools)rect(a,b,w,h,'#4b97a4');
      rect(36,45,61,6,'#eee3be');rect(62,27,10,30,'#eee3be');
      rect(62,-6,44,27,'#a95346');
      for(const a of [42,82])for(const b of [-17,5])disk(a,b,5,'#7b403a');
    }else{
      rect(0,-18,192,60,'#ebe2bf');rect(0,-24,180,36,'#6b9994');rect(0,-24,32,51,'#466f78');
      rect(0,32,170,7,'#ebe2bf');
      for(const s of [-1,1]){
        for(const x of [32,62]){disk(x*s,26.6,x===32?9:6,'#eee4bf');disk(x*s,26.6,x===32?8:5,'#4f9ca9');}
        for(const z of [20,45])rect(69*s,z,31,9,'#637c50');
      }
    }
    for(let i=0;i<22;i++)disk(24+Math.sin(i*1.2)*14,119+Math.cos(i*2)*11,2+i%3,i%2?'#639e93':'#e0a483');
    g.restore();
  }
}
