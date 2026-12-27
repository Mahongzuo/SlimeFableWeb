import * as T from 'three';

// Replace the old painted face in place. The back, returns and gold coping
// stay in the palette mesh, with no hidden second plane behind the mural.
export async function paintSideline(scene:T.Group,anisotropy:number){
  const wall=scene.getObjectByName('SM_BK_Sideline');
  if(!(wall instanceof T.Mesh))return;
  const geo=wall.geometry,pos=geo.getAttribute('position'),index=geo.index;
  const kept:number[]=[];
  let faces=0;
  for(let i=0;i<(index?.count??pos.count);i+=3){
    const tri=[0,1,2].map(j=>index?index.getX(i+j):i+j);
    if(tri.every(j=>pos.getX(j)>=-12.171&&pos.getX(j)<=.331&&pos.getZ(j)>=-10.331&&pos.getZ(j)<-10.288)){
      if(tri.every(j=>Math.abs(pos.getZ(j)+10.33)<.001))faces++;
      continue;
    }
    kept.push(...tri);
  }
  if(faces!==2)return;
  const map=await new T.TextureLoader().loadAsync('/models/sports/fast-break.svg').catch(()=>null);
  if(!map)return;
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=Math.min(8,anisotropy);
  geo.setIndex(kept);
  const art=new T.Mesh(new T.PlaneGeometry(12.5,2.57),new T.MeshStandardMaterial({map,roughness:1}));
  art.name='BasketballMural';
  art.position.set(-5.92,1.285,-10.33);
  art.receiveShadow=true;
  wall.add(art);
}
