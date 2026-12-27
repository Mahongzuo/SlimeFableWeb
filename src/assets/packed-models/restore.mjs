// Lossless model container, little endian. Offsets refer to bytes in the final GLB.
export const MAGIC=0x314d4653; // SFM1
export const GLB=0x46546c67;
const u32=(bytes,at)=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(at,true);

export function verifyGLB(bytes){
  if(bytes.length<20||u32(bytes,0)!==GLB||u32(bytes,4)!==2||u32(bytes,8)!==bytes.length)
    throw new Error('Invalid GLB header or length');
  return bytes;
}

export function restore(bytes,pool){
  if(bytes.length<12||u32(bytes,0)!==MAGIC)throw new Error('Unknown model format');
  const size=u32(bytes,4),count=u32(bytes,8);
  let src=12+12*count,dst=0;
  if(src>bytes.length||size>128*1024*1024)throw new Error('Invalid model size');
  const out=new Uint8Array(size);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  for(let i=12;i<12+12*count;i+=12){
    const at=view.getUint32(i,true),start=view.getUint32(i+4,true),n=view.getUint32(i+8,true);
    const next=src+at-dst;
    if(!n||at<dst||at+n>size||next>bytes.length||start+n>pool.length)
      throw new Error('Invalid shared model range');
    out.set(bytes.subarray(src,next),dst);
    out.set(pool.subarray(start,start+n),at);
    src=next;dst=at+n;
  }
  if(size-dst!==bytes.length-src)throw new Error('Invalid model tail');
  out.set(bytes.subarray(src),dst);
  return verifyGLB(out);
}
