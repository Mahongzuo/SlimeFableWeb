import * as T from 'three';
import {floorKey} from '../slime/world';

type Tile = {x:number; z:number; waterY:number; ice:number};

// Draw hairline frost directly into the ice. World UVs keep it continuous across cells.
function frostMap() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#bbe6f6'; c.fillRect(0, 0, 512, 512);
  let seed = 753;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i=0; i<170; i++) {
    c.save();
    c.translate(42+rand()*428,42+rand()*428);
    c.rotate(rand()*Math.PI);
    const r = 3 + rand()*36;
    const glow = c.createRadialGradient(0,0,0,0,0,r);
    glow.addColorStop(0,i%2?'#ffffff88':'#3b9cce50'); glow.addColorStop(1,'#f5ffff00');
    c.fillStyle = glow; c.fillRect(-r,-r,r*2,r*2);
    if(i%5===0) {
      c.strokeStyle='#ffffffad'; c.lineWidth=1.15;
      for(let j=0;j<6;j++){
        c.rotate(Math.PI/3); c.beginPath(); c.moveTo(0,0); c.lineTo(0,r);
        for(const k of [.42,.67])for(const sign of [-1,1]){
          c.moveTo(0,k*r); c.lineTo(sign*.15*r,(k+.18)*r);
        }
        c.stroke();
      }
    }
    c.restore();
  }
  // Fine feathered lines run under the surface rather than hovering above it.
  for(let i=0;i<14;i++){
    c.save();
    c.translate(96+rand()*320,96+rand()*320);
    c.rotate(rand()*Math.PI*2);
    c.lineCap='round';
    let x=0,y=0;
    for(let j=0;j<8;j++){
      c.beginPath();c.moveTo(x,y);
      x+=rand()*15-7;y+=6+rand()*5;c.lineTo(x,y);
      c.lineWidth=2.3-.25*j;c.strokeStyle='#f0ffffae';c.stroke();
      c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*29-14,y+rand()*18);
      c.lineWidth=.95;c.strokeStyle='#ffffffa0';c.stroke();
    }
    c.restore();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=T.RepeatWrapping; tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

export class IceSheet {
  private tiles = new Map<number,Tile>();
  private thawing = new Set<number>();
  private dirty = false;
  readonly mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({
    map:frostMap(), vertexColors:true, roughness:.24, transparent:true, opacity:.88,
  }));
  constructor(){
    this.mesh.name='wild-ice-sheet-fx';
    this.mesh.visible=false;
    this.mesh.renderOrder=3;
  }
  set(key:number,tile:Tile) {
    if(tile.ice<=0){
      if(this.tiles.delete(key)) this.dirty=true;
      this.thawing.delete(key);
      return;
    }
    if(!this.tiles.has(key)||this.thawing.has(key)!==(tile.ice<2)) this.dirty=true;
    this.tiles.set(key,tile);
    if(tile.ice<2)this.thawing.add(key);else this.thawing.delete(key);
  }
  flush(){
    if(!this.dirty)return;
    this.dirty=false;
    this.mesh.visible=this.tiles.size>0;
    if(!this.mesh.visible)return;
    const p:number[]=[],uv:number[]=[],colors:number[]=[],index:number[]=[];
    function vertex(x:number,y:number,z:number,c:number[]){
      p.push(x,y,z);uv.push(x/3.6,z/3.6);colors.push(...c);return p.length/3-1;
    }
    // Clockwise in XZ when viewed from below. Adjacent cells share exact edge
    // coordinates. Only the outside contour gets a rounded lip and side wall.
    for(const [key,{x,z,waterY}] of this.tiles){
      const y=waterY+.05, weak=this.thawing.has(key);
      const center=vertex(x,y,z,weak?[.21,.44,.71]:[.42,.78,.99]);
      const sides=[[1,0],[0,-1],[-1,0],[0,1]];
      const open=sides.map(([i,j])=>this.tiles.get(floorKey(x+i,z+j))?.waterY!==waterY);
      const edge:{x:number;z:number;outer:boolean}[]=[];
      for(let i=0;i<4;i++){
        const j=(i+1)%4,[a,b]=sides[i],[d,e]=sides[j];
        const round=open[i]&&open[j],n=round?4:0;
        for(let k=0;k<=n;k++){
          const angle=k*Math.PI/8;
          const u=round?.29+.21*Math.cos(angle):.5,v=round?.29+.21*Math.sin(angle):.5;
          edge.push({x:x+a*u+d*v,z:z+b*u+e*v,outer:open[j]});
        }
        // Vary only exposed edges. The grid junctions stay locked and each
        // notch is less than a tenth of the character's width.
        if(open[j]){
          for(let k=0;k<3;k++){
            const w=.488+.041*Math.sin(x*35.71+z*21.27+i*9.1+k*4.9);
            edge.push({x:x+d*w+a*(1-k)*.17,z:z+e*w+b*(1-k)*.17,outer:true});
          }
        }
      }
      const ring=edge.map((q,i)=>{
        const rim=q.outer||edge[(i+edge.length-1)%edge.length].outer;
        return vertex(q.x,y,q.z,rim?[1.58,1.36,1.2]:[.66,.92,1]);
      });
      edge.forEach((q,i)=>{
        const j=(i+1)%edge.length,r=edge[j];
        index.push(center,ring[i],ring[j]);
        if(!q.outer)return;
        const low=[.24,.62,.85],high=[1.35,1.3,1.2];
        const a=vertex(q.x,y,q.z,high),b=vertex(r.x,y,r.z,high);
        const c=vertex(q.x,y-.09,q.z,low),d=vertex(r.x,y-.09,r.z,low);
        index.push(a,c,b,b,c,d);
      });
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(index);geo.computeVertexNormals();
    this.mesh.geometry.dispose(); this.mesh.geometry=geo;
  }
  dispose(){this.mesh.material.map?.dispose();}
}
