import type {BrushPoint} from './terrain';

/** Convex counterclockwise footprint in the XZ plane. */
type Poly=BrushPoint[];
const side=(p:BrushPoint,a:BrushPoint,b:BrushPoint)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
function cut(poly:Poly,a:BrushPoint,b:BrushPoint,inside:boolean):Poly {
  const result:Poly=[];
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length],d=side(p,a,b),e=side(q,a,b);
    if(inside?d>=0:d<=0)result.push(p);
    if(d*e<0){
      const t=d/(d-e);result.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
    }
  }
  return result;
}
function area(p:Poly){
  let n=0;for(let i=1;i+1<p.length;i++)n+=side(p[i+1],p[0],p[i]);return n*.5;
}
function overlap(p:Poly,cutter:Poly){
  let part=p;
  for(let i=0;i<cutter.length&&part.length;i++)part=cut(part,cutter[i],cutter[(i+1)%cutter.length],true);
  return part;
}
function subtract(p:Poly,cutter:Poly){
  if(area(overlap(p,cutter))<1e-8)return [p];
  let inside=p;const pieces:Poly[]=[];
  for(let i=0;i<cutter.length && inside.length>=3;i++){
    const a=cutter[i],b=cutter[(i+1)%cutter.length];
    const outside=cut(inside,a,b,false);
    if(area(outside)>1e-6)pieces.push(outside);
    inside=cut(inside,a,b,true);
  }
  return pieces;
}
export function deckRect(x:number,z:number,dx:number,dz:number,halfLength:number,halfWidth:number):Poly {
  return ([[-1,-1],[1,-1],[1,1],[-1,1]] as Poly).map(([l,w])=>[
    x+dx*l*halfLength-dz*w*halfWidth,z+dz*l*halfLength+dx*w*halfWidth,
  ]);
}
export function deckPieces(board:Poly,parcel:Poly,previous:Poly[]):Poly[] {
  const own=overlap(board,parcel);
  let result=area(own)>1e-6?[own]:[];
  for(const p of previous){if(!result.length)break;result=result.flatMap(piece=>subtract(piece,p));}
  return result;
}
export function emitDeckPolygons(vertices:number[],pieces:Poly[],base:number,parcel:Poly){
  const onParcelEdge=(a:BrushPoint,b:BrushPoint)=>parcel.some((q,i)=>
    Math.abs(side(a,q,parcel[(i+1)%4]))<1e-6&&Math.abs(side(b,q,parcel[(i+1)%4]))<1e-6);
  for(const p of pieces){
    for(let i=1;i<p.length-1;i++)vertices.push(p[0][0],base,p[0][1],p[i+1][0],base,p[i+1][1],p[i][0],base,p[i][1]);
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz);
      if(n<1e-6 || onParcelEdge(a,b))continue;
      const probe:BrushPoint=[(a[0]+b[0])/2+dz/n*.0001,(a[1]+b[1])/2-dx/n*.0001];
      if(pieces.some(other=>other!==p&&other.every((q,k)=>side(probe,q,other[(k+1)%other.length])>=-1e-10)))continue;
      const low=base-.11;
      vertices.push(a[0],base,a[1],b[0],base,b[1],b[0],low,b[1],a[0],base,a[1],b[0],low,b[1],a[0],low,a[1]);
    }
  }
}
