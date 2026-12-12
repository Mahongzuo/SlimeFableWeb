import * as T from 'three';

// The baker samples each silhouette from crown to chin, wrapping the UV seam
// behind the head. Only close actors request the geometry and painted surface.
const rows=56,sides=80;
const urls=()=>{
  try{return {
    mesh:import.meta.glob<string>('./heads/*.bin',{query:'?url&no-inline',import:'default'}),
    paint:import.meta.glob<string>('./heads/*.webp',{query:'?url&no-inline',import:'default'}),
    workMesh:import.meta.glob<string>('../../workshops/heads/*.bin',{query:'?url&no-inline',import:'default'}),
    workPaint:import.meta.glob<string>('../../workshops/heads/*.webp',{query:'?url&no-inline',import:'default'}),
  };}catch{return undefined;}
};
type Asset={geometry:T.BufferGeometry;material:T.MeshStandardMaterial;texture:T.Texture};
type Lease={promise:Promise<Asset>;refs:number};
const active=new Map<string,Lease>();
async function load(meshURL:string,paintURL:string):Promise<Asset>{
  const response=await fetch(meshURL);if(!response.ok)throw Error('Head geometry '+response.status);
  const coordinates=new Int16Array(await response.arrayBuffer());
  if(coordinates.length!==(rows+1)*(sides+1)*3)throw Error('Invalid portrait surface');
  const texture=await new T.TextureLoader().loadAsync(paintURL);
  texture.colorSpace=T.SRGBColorSpace;
  const uv:number[]=[],indices:number[]=[];
  for(let row=0;row<=rows;row++)for(let col=0;col<=sides;col++){
    uv.push(col/sides,1-row/rows);
    if(row===rows||col===sides)continue;
    const a=row*(sides+1)+col,b=a+sides+1;
    indices.push(a,b,a+1,a+1,b,b+1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from(coordinates,value=>value/10000),3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const material=new T.MeshStandardMaterial({map:texture,roughness:.98,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.18});
  return {geometry,material,texture};
}
export function borrowPortraitHead(id:string){
  let lease=active.get(id);
  if(!lease){
    const paths=urls(),data=paths?.mesh['./heads/'+id+'.bin']??paths?.workMesh['../../workshops/heads/'+id+'.bin'],
      paint=paths?.paint['./heads/'+id+'.webp']??paths?.workPaint['../../workshops/heads/'+id+'.webp'];
    if(!data||!paint)return;
    lease={promise:Promise.all([data(),paint()]).then(([m,t])=>load(m,t)),refs:0};
    active.set(id,lease);
  }
  const entry=lease;entry.refs++;
  return {ready:entry.promise,release:()=>{
    if(--entry.refs)return;
    active.delete(id);
    void entry.promise.then(a=>{a.geometry.dispose();a.material.dispose();a.texture.dispose();},()=>{});
  }};
}
