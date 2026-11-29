// Check the shipped high-detail architecture against the shipped ground and solid deck profiles.
import {readFileSync, readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const dir = new URL('../public/ocean/cangque/', import.meta.url);
const read = name => readFileSync(new URL(name, dir));
const manifest = JSON.parse(gunzipSync(read('manifest.gz')));
const terrain = new Map(), districts = [], boxes = new Map();
for (const file of readdirSync(dir).filter(f => f.endsWith('.pack'))) {
  const pack = read(file), start = 4 + pack.readUInt32LE();
  const index = JSON.parse(pack.toString('utf8', 4, start));
  for (const [key, [off, len]] of Object.entries(index)) {
    if (key[0] === 'l') continue;
    const raw = gunzipSync(pack.subarray(start + off, start + off + len));
    if (key[0] === 'g') terrain.set(key.slice(1), {raw, n: Math.sqrt(raw.length / 10)});
    if (key[0] !== 'd') continue;
    const d = JSON.parse(raw);
    districts.push(d);
    for (const box of d.boxes) {
      const [x,z,hx,hz] = box, r = Math.hypot(hx,hz);
      for(let i=Math.floor((x-r)/24);i<=Math.floor((x+r)/24);i++)
        for(let j=Math.floor((z-r)/24);j<=Math.floor((z+r)/24);j++){
          const cell = i+'_'+j;
          if(!boxes.has(cell)) boxes.set(cell,[]);
          boxes.get(cell).push(box);
        }
    }
  }
}
function height(x,z){
  const ix=Math.floor(x/128), iz=Math.floor(z/128);
  const {raw,n}=terrain.get(ix+'_'+iz);
  const u=(x/128-ix)*(n-1), v=(z/128-iz)*(n-1), a=Math.floor(u), b=Math.floor(v);
  const sample=(i,j)=>raw.readFloatLE(4*(i+j*n)), fx=u-a,fz=v-b;
  return fx+fz<=1 ? sample(a,b)*(1-fx-fz)+sample(a+1,b)*fx+sample(a,b+1)*fz
    : sample(a+1,b+1)*(fx+fz-1)+sample(a+1,b)*(1-fz)+sample(a,b+1)*(1-fx);
}
function support(x,z,base){
  let h=height(x,z);
  for(const [cx,cz,hx,hz,,top,yaw] of boxes.get(Math.floor(x/24)+'_'+Math.floor(z/24))??[]){
    if(top>base+.06)continue; // Exclude the building itself and any structure overhead.
    const dx=x-cx,dz=z-cz,c=Math.cos(yaw),s=Math.sin(yaw);
    if(Math.abs(dx*c-dz*s)<=hx+.02 && Math.abs(dx*s+dz*c)<=hz+.02)h=Math.max(h,top);
  }
  return h;
}
const failures=[], footprints=new Map();
let buildings=0, probes=0;
for(const d of districts)for(const [id,rows] of Object.entries(d.batches)){
  if(!footprints.has(id)){
    const model=manifest.models[id], pts=[], mats=new Set();
    if(model.kind===0 && model.r<180){
      const raw=gunzipSync(read('m'+id+'.gz')), n=raw.readUInt32LE();
      let bottom=Infinity;
      for(let i=0;i<n;i++){const k=8+i*20;bottom=Math.min(bottom,raw.readFloatLE(k+4));mats.add(raw[k+16]);}
      // Roofed buildings have both fired tiles and structural timber.
      if([22,23,24].some(m=>mats.has(m)) && mats.has(19) && (mats.has(18)||mats.has(30))){
        const grid=new Set();
        for(let i=0;i<n;i++){const k=8+i*20;
          if(raw.readFloatLE(k+4)>bottom+.045)continue;
          const x=raw.readFloatLE(k),z=raw.readFloatLE(k+8),key=Math.round(x*2)+','+Math.round(z*2);
          if(!grid.has(key)){grid.add(key);pts.push([x,bottom,z]);}
        }
      }
    }
    footprints.set(id,pts);
  }
  const points=footprints.get(id);
  if(!points.length)continue;
  for(let k=0;k<rows.length;k+=10){
    const [x,y,z,scale,,qy,,qw,sy]=rows.slice(k,k+9), c=1-2*qy*qy,s=2*qy*qw;
    buildings++;
    let maxGap=0,maxBuried=0;
    for(const [lx,ly,lz] of points){
      const px=x+scale*(lx*c+lz*s),pz=z+scale*(lz*c-lx*s),base=y+scale*sy*ly;
      const gap=base-support(px,pz,base);
      maxGap=Math.max(maxGap,gap); maxBuried=Math.max(maxBuried,-gap);probes++;
    }
    if(maxGap>.48 || maxBuried>.48 || y<0)failures.push({id,x,y,z,gap:+maxGap.toFixed(2),burial:+maxBuried.toFixed(2)});
  }
}
// Seats and lamps are baked into a single mesh. Read their actual foot boxes
// so an object moved without its matching collision cannot pass this check.
let fittings=0, fittingProbes=0;
const allBoxes=new Set([...boxes.values()].flat());
for(const [x,z,hx,hz,base,top,yaw] of allBoxes){
  if(z<240 || z>554 || Math.abs(x)>30 || yaw!==0)continue;
  const seatFoot=hx===.38 && hz===.23 && Math.abs(top-base-.46)<.01;
  const lampFoot=hx===.525 && hz===.525 && Math.abs(top-base-.35)<.01;
  if(!seatFoot&&!lampFoot)continue;
  fittings++;
  for(const dx of [-hx,hx])for(const dz of [-hz,hz]){
    const error=Math.abs(support(x+dx,z+dz,base)-base);fittingProbes++;
    if(error>.25 || base<0)failures.push({fitting:seatFoot?'seat':'lamp',x,z,base,error});
  }
}
console.log(JSON.stringify({buildings,probes,fittings,fittingProbes,failures},null,2));
if(fittings<29)process.exitCode=1;
if(buildings<190 || failures.length)process.exitCode=1;
