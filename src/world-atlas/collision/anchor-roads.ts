// Road decks in the five imported discs use M.ASPHALT. Inspect the source
// triangles even when a decal covers the lane or its draw cell is hidden.
type Triangle = { ax:number; az:number; bx:number; bz:number; cx:number; cz:number; low:number; high:number };
const cache = new WeakMap<object, Triangle[]>();
function pavement(g: any) {
  const cached = cache.get(g);
  if (cached) return cached;
  const roads: Triangle[] = [];
  const mat = g.attributes.aMat, p = g.attributes.position.array, ix = g.index.array;
  if (mat) for (let i = 0; i < ix.length; i += 3) {
    if (mat.array[ix[i] * mat.itemSize] !== 12) continue;
    const a = ix[i]*3, b = ix[i+1]*3, c = ix[i+2]*3;
    roads.push({
      ax:p[a], az:p[a+2], bx:p[b], bz:p[b+2], cx:p[c], cz:p[c+2],
      low:Math.min(p[a+1],p[b+1],p[c+1]), high:Math.max(p[a+1],p[b+1],p[c+1]),
    });
  }
  cache.set(g, roads);
  return roads;
}
function segment(x:number,z:number,ax:number,az:number,bx:number,bz:number) {
  const u=bx-ax, v=bz-az;
  const t=Math.min(1,Math.max(0,((x-ax)*u+(z-az)*v)/(u*u+v*v||1)));
  return (x-ax-t*u)**2+(z-az-t*v)**2;
}
export function onRoad(cells: any[], x:number, y:number, z:number, r:number) {
  for (const cell of cells) for (const {ax,az,bx,bz,cx,cz,low,high} of pavement(cell.geometry)) {
    if (low > y+2 || high < y-1 || x+r < Math.min(ax,bx,cx) || x-r > Math.max(ax,bx,cx)
      || z+r < Math.min(az,bz,cz) || z-r > Math.max(az,bz,cz)) continue;
    const a=(bx-ax)*(z-az)-(bz-az)*(x-ax), b=(cx-bx)*(z-bz)-(cz-bz)*(x-bx),
      c=(ax-cx)*(z-cz)-(az-cz)*(x-cx);
    if ((a>0&&b>0&&c>0)||(a<0&&b<0&&c<0) ||
      Math.min(segment(x,z,ax,az,bx,bz),segment(x,z,bx,bz,cx,cz),segment(x,z,cx,cz,ax,az)) <= r*r)
      return true;
  }
  return false;
}
import { roadVehicle } from './reactions';

// Unpaved routes and parked cars may have no road material. Index each
// trajectory only once, even when a whole convoy shares the same path.
export function vehicleClearance(world:any, regionIndex:number) {
  const ctx=world.ctx[regionIndex], paths=new Map<any,number>();
  const buckets=new Map<string,number[]>();
  function add(x:number,y:number,z:number,r:number) {
    const key=Math.floor(x/16)+','+Math.floor(z/16);
    const list=buckets.get(key)??[];
    list.push(x,y,z,r);
    buckets.set(key,list);
  }
  for(const {name,path,lane,ctx:owner} of world.life?.movers??[]) {
    if(owner!==ctx || !roadVehicle(name) || !path?.data) continue;
    paths.set(path,Math.max(paths.get(path)??0,Math.abs(lane??0)+2.9));
  }
  for(const [path,r] of paths) {
    const d=path.data;
    for(let i=0;i<d.length;i+=6) add(d[i],d[i+1],d[i+2],r);
  }
  for(const [name,set] of world.sets) {
    if(!roadVehicle(name)) continue;
    const data=set.levels[0]?.run?.sorted;
    if(!data) continue;
    for(let i=0;i<data.length;i+=12)
      add(ctx.c*data[i]-ctx.s*data[i+2],data[i+1],ctx.s*data[i]+ctx.c*data[i+2],
        (name==='v:bus'?6.8:3.4)*data[i+4]);
  }
  return (x:number,y:number,z:number,r:number)=>{
    const u=Math.floor(x/16),v=Math.floor(z/16);
    for(let i=u-1;i<=u+1;i++) for(let j=v-1;j<=v+1;j++) {
      const list=buckets.get(i+','+j);
      if(!list) continue;
      for(let k=0;k<list.length;k+=4)
        if(Math.abs(list[k+1]-y)<4 && (list[k]-x)**2+(list[k+2]-z)**2 < (list[k+3]+r)**2) return false;
    }
    return true;
  };
}
