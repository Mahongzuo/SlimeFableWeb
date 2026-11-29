// A metre-spaced directional visibility field. Baking from the placed triangles
// lets separate buildings, porch columns and the court pavement shade each other.
export function bakeCourtOcclusion(world){
  const nx=256,ny=112,nz=256,layer=nx*ny,size=layer*nz;
  const occupied=new Uint8Array(size);
  function mark(x,y,z){
    x=Math.floor(x);y=Math.floor(y);z=Math.floor(z);
    if(x>=0&&x<nx&&y>=0&&y<ny&&z>=0&&z<nz)occupied[x+nx*y+layer*z]=1;
  }
  function raster(a,b,c){
    const ab=b.map((v,i)=>v-a[i]),ac=c.map((v,i)=>v-a[i]);
    const n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
    const k=Math.abs(n[0])>Math.abs(n[1])?(Math.abs(n[0])>Math.abs(n[2])?0:2):(Math.abs(n[1])>Math.abs(n[2])?1:2);
    if(Math.abs(n[k])<1e-7)return;
    const u=(k+1)%3,v=(k+2)%3,limits=[nx,ny,nz],p=[0,0,0];
    const loU=Math.max(0,Math.floor(Math.min(a[u],b[u],c[u]))),hiU=Math.min(limits[u]-1,Math.floor(Math.max(a[u],b[u],c[u])));
    const loV=Math.max(0,Math.floor(Math.min(a[v],b[v],c[v]))),hiV=Math.min(limits[v]-1,Math.floor(Math.max(a[v],b[v],c[v])));
    for(let i=loU;i<=hiU;i++)for(let j=loV;j<=hiV;j++){
      p[u]=i+.5;p[v]=j+.5;
      const du=p[u]-a[u],dv=p[v]-a[v],t=(du*ac[v]-dv*ac[u])/n[k],s=(ab[u]*dv-ab[v]*du)/n[k];
      if(t>=0&&s>=0&&t+s<=1){p[k]=a[k]+t*ab[k]+s*ac[k];mark(...p);}
    }
    mark(...a);mark(...b);mark(...c);
  }
  const f=new Float32Array(world.inst),tags=new Uint32Array(world.inst);
  for(let i=0;i<world.avatarStart*12;i+=12){
    const type=world.types[tags[i+9]];
    if(type.kind!==0||Math.hypot(f[i],f[i+2])>145)continue;
    const mesh=world.meshes[type.lods[0]],src=new Float32Array(mesh.vb),vertices=new Array(mesh.nv);
    const cx=f[i]+128,cy=f[i+1]-15,cz=f[i+2]+128,scale=f[i+3],q=f.subarray(i+4,i+8);
    for(let j=0;j<mesh.nv;j++){
      const x=src[5*j]*scale,y=src[5*j+1]*scale*f[i+11],z=src[5*j+2]*scale;
      const tx=2*(q[1]*z-q[2]*y),ty=2*(q[2]*x-q[0]*z),tz=2*(q[0]*y-q[1]*x);
      vertices[j]=[cx+x+q[3]*tx+q[1]*tz-q[2]*ty,cy+y+q[3]*ty+q[2]*tx-q[0]*tz,cz+z+q[3]*tz+q[0]*ty-q[1]*tx];
    }
    for(let j=0;j<mesh.ib.length;j+=3){
      const a=vertices[mesh.ib[j]],b=vertices[mesh.ib[j+1]],c=vertices[mesh.ib[j+2]];
      if(Math.max(a[1],b[1],c[1])>=0)raster(a,b,c);
    }
  }
  // Trace 26 directions out to 12 m. Store mean obstruction and its first
  // directional moment for a diffuse hemisphere facing the fragment normal.
  const moments=new Float32Array(size*4),distance=new Uint8Array(size);
  for(let dz=-1;dz<=1;dz++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const len=Math.hypot(dx,dy,dz);if(!len)continue;
    const falloff=Array.from({length:14},(_,i)=>i*len>12?0:Math.exp(-i*len/3.8));
    const delta=dx+nx*dy+layer*dz;
    for(let k=0;k<nz;k++)for(let j=0;j<ny;j++){
      const z=dz>0?nz-1-k:k,y=dy>0?ny-1-j:j,base=nx*y+layer*z;
      const outside=z+dz<0||z+dz>=nz||y+dy<0||y+dy>=ny;
      for(let h=0;h<nx;h++){
        const x=dx>0?nx-1-h:h,index=base+x,next=index+delta;
        const steps=outside||x+dx<0||x+dx>=nx?13:occupied[next]?1:Math.min(13,distance[next]+1);
        distance[index]=steps;
        const weight=falloff[steps];if(!weight)continue;
        const off=index*4;moments[off]+=weight;
        moments[off+1]+=weight*dx/len;moments[off+2]+=weight*dy/len;moments[off+3]+=weight*dz/len;
      }
    }
  }
  const bytes=Buffer.alloc(size*4);
  for(let i=0;i<bytes.length;i+=4){
    bytes[i]=Math.round(moments[i]*255/26);
    for(let j=1;j<=3;j++)bytes[i+j]=Math.round(128+moments[i+j]*127/9);
  }
  return bytes;
}
