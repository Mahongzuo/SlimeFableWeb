/** Decimate tile interiors. Keep every edge sample so a full-resolution neighbour shares its seam. */
export class HorizonBuilder {
  positions=[];
  indices=[];
  ranges=[];
  constructor(detail=true){this.detail=detail;}
  add(ix,iz,n,height){
    const span=n-1,step=128/span,x=ix*128,z=iz*128;
    // Preserve crags where a 16 m mesh misses the source by more than 3 m.
    // Smooth plateaus receive the same budget as before, even at high altitude.
    let divisions = this.detail ? 4 : 2;
    if (this.detail && span >= 16 && Math.max(...height) > 75) {
      divisions = 8;
      const stride = span / 8, half = stride / 2;
      for (let j = 0; j < span && divisions === 8; j += stride) {
        for (let i = 0; i < span; i += stride) {
          const a = j*n+i, centre = a+half*(n+1);
          const error = Math.abs(height[centre] - (height[a+stride]+height[a+stride*n])*.5);
          if (error > 3) { divisions = 16; break; }
        }
      }
    }
    const cuts=(origin,extent)=>{
      const lines=Array.from({length:divisions+1},(_,i)=>i*span/divisions);
      for(const edge of [-extent,extent]){
        const i=(edge-origin)/step;
        if(i>0&&i<span&&Number.isInteger(i))lines.push(i);
      }
      return [...new Set(lines)].sort((a,b)=>a-b);
    };
    const xs=cuts(x,374),zs=cuts(z,370),vertices=new Map(),start=this.indices.length;
    const vertex=(a,b)=>{
      const k=b*n+a;
      if(!vertices.has(k)){
        vertices.set(k,this.positions.length/3);
        this.positions.push(x+a*step,height[k],z+b*step);
      }
      return vertices.get(k);
    };
    for(let j=1;j<zs.length;j++)for(let i=1;i<xs.length;i++){
      const a=xs[i-1],b=xs[i],c=zs[j-1],d=zs[j];
      if(Math.abs(x+(a+b)*step/2)<374 && Math.abs(z+(c+d)*step/2)<370)continue;
      const ring=[vertex(a,c)];
      if(a===0)for(let k=c+1;k<d;k++)ring.push(vertex(a,k));
      ring.push(vertex(a,d));
      if(d===span)for(let k=a+1;k<b;k++)ring.push(vertex(k,d));
      ring.push(vertex(b,d));
      if(b===span)for(let k=d-1;k>c;k--)ring.push(vertex(b,k));
      ring.push(vertex(b,c));
      if(c===0)for(let k=b-1;k>a;k--)ring.push(vertex(k,c));
      if(ring.length===4){this.indices.push(ring[0],ring[1],ring[3],ring[3],ring[1],ring[2]);continue;}
      const mi=(a+b)/2,mj=(c+d)/2,center=this.positions.length/3;
      this.positions.push(x+mi*step,height[Math.round(mj)*n+Math.round(mi)],z+mj*step);
      for(let k=0;k<ring.length;k++)this.indices.push(center,ring[k],ring[(k+1)%ring.length]);
    }
    this.ranges.push([ix,iz,start,this.indices.length-start]);
  }
  binary(){
    const pack=v=>Buffer.from(v.buffer);
    return Buffer.concat([pack(new Uint32Array([this.positions.length/3,this.indices.length])),
      pack(Float32Array.from(this.positions)),pack(Uint32Array.from(this.indices))]);
  }
}

