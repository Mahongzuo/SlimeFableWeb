import * as T from 'three';

/** Bisect long upland edges on both incident triangles. The original mesh
 * stays available for low quality. Midpoints interpolate the original UVs
 * exactly, so the two meshes agree again when the crest offset fades out. */
export function refineRidges(base:T.BufferGeometry){
  const p=Array.from<number>(base.getAttribute('position').array),uv=Array.from<number>(base.getAttribute('uv').array);
  let triangles=Array.from<number>(base.index!.array);
  const budget=14500,key=(a:number,b:number)=>Math.min(a,b)*budget+Math.max(a,b);
  for(let pass=0;pass<4&&p.length/3<budget;pass++){
    const edges=new Map<number,number>();
    for(let i=0;i<triangles.length;i+=3)for(let j=0;j<3;j++){
      const a=triangles[i+j],b=triangles[i+(j+1)%3],k=key(a,b);
      if(edges.has(k)||Math.min(p[a*3+1],p[b*3+1])<32)continue;
      const len=Math.hypot(p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2]);
      if(len>41)edges.set(k,len);
    }
    const mid=new Map<number,number>();
    for(const [k] of [...edges].sort((a,b)=>b[1]-a[1])){
      if(p.length/3>=budget)break;
      const a=Math.floor(k/budget),b=k%budget;
      mid.set(k,p.length/3);
      for(let j=0;j<3;j++)p.push((p[3*a+j]+p[3*b+j])/2);
      for(let j=0;j<2;j++)uv.push((uv[2*a+j]+uv[2*b+j])/2);
    }
    if(!mid.size)break;
    const next:number[]=[];
    function split(a:number,b:number,c:number){
      const ab=mid.get(key(a,b)),bc=mid.get(key(b,c)),ca=mid.get(key(c,a));
      if(ab!==undefined){split(a,ab,c);split(ab,b,c);}
      else if(bc!==undefined){split(b,bc,a);split(bc,c,a);}
      else if(ca!==undefined){split(c,ca,b);split(ca,a,b);}
      else next.push(a,b,c);
    }
    for(let i=0;i<triangles.length;i+=3)split(triangles[i],triangles[i+1],triangles[i+2]);
    triangles=next;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(triangles);g.computeVertexNormals();g.computeBoundingSphere();
  g.boundingSphere!.radius+=60;
  return g;
}

// Keep the baked coastline, UVs, low-quality index budget and the hand-off to the full island.
// The silhouette perturbation falls away before the detailed terrain takes over.
export const ridgeSky={day:{value:1},sun:{value:new T.Vector3(.5,.8,.2)},rain:{value:0}};
const noise=`
float ridgeHash(vec2 p){
  vec3 q=fract(p.xyx*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float ridgeInk(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(ridgeHash(i),ridgeHash(i+vec2(1,0)),f.x),
             mix(ridgeHash(i+vec2(0,1)),ridgeHash(i+1.),f.x),f.y);
}`;

export function shadeRidges(shader:any,coverage:{value:number}){
  Object.assign(shader.uniforms,{uRidgeDay:ridgeSky.day,uRidgeSun:ridgeSky.sun,uRidgeRain:ridgeSky.rain,uRidgeDetail:coverage});
  shader.vertexShader=noise+`
    varying vec3 vRidgeP,vRidgeN;
    varying float vRidgeWeight;
    uniform float uRidgeDetail;
  `+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 base=(modelMatrix*vec4(position,1.)).xyz;
    vRidgeWeight=smoothstep(500.,1050.,distance(cameraPosition,base))*(1.-smoothstep(0.,.55,uRidgeDetail));
    float crest=ridgeInk(base.xz*.009)+.48*ridgeInk(base.xz*.034);
    transformed.y+=vRidgeWeight*smoothstep(42.,215.,base.y)*(crest-.73)*53.;
    vRidgeP=(modelMatrix*vec4(transformed,1.)).xyz;
    vRidgeN=mat3(modelMatrix)*normal;
  `);
  shader.fragmentShader=noise+`
    varying vec3 vRidgeP,vRidgeN;
    varying float vRidgeWeight;
    uniform float uRidgeDay,uRidgeRain;
    uniform vec3 uRidgeSun;
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 p=vRidgeP;
    vec3 n=normalize(vRidgeN);
    float dist=distance(cameraPosition,p);
    // Slanted mineral seams narrow down the faces. Broad wooded shelves and
    // broken cloud belts cross the seams at a different scale.
    vec2 q=vec2(p.x+.73*p.z-.23*p.y,p.y+.18*p.z);
    float fold=ridgeInk(q*vec2(.007,.003));
    q.x+=68.*fold+13.*ridgeInk(q*.026);
    float flute=ridgeInk(q*vec2(.038,.009));
    float tooth=ridgeInk(q*vec2(.095,.033));
    float woods=ridgeInk(p.xz*.016+fold*2.)*.66+.34*tooth;
    float canopy=ridgeInk(p.xz*.054+p.y*.019);
    float brush=ridgeInk(p.xz*.12+vec2(p.y*.03,fold*4.));
    float ledge=p.y+72.*(fold-.5)+25.*(tooth-.5);
    float high=smoothstep(25.,108.,ledge);
    float steep=1.-smoothstep(.35,.88,n.y+.38*(woods-.5));
    float rock=smoothstep(.40,.60,steep*.54+flute*.41+tooth*.21+.13*smoothstep(230.,480.,ledge));
    float sunlit=smoothstep(-.22,.68,dot(n,normalize(uRidgeSun))+.65*(flute-.5));
    vec3 grove=mix(vec3(.015,.065,.079),vec3(.126,.219,.171),woods);
    vec3 cliff=mix(vec3(.082,.14,.17),vec3(.37,.40,.30),flute*.73+tooth*.27);
    vec3 wash=mix(grove,cliff,rock)*mix(vec3(.58,.72,.90),vec3(1.38,1.26,1.04),sunlit);
    float belt=1.-smoothstep(2.,29.,abs(ledge-107.-26.*sin(q.x*.006)));
    // Successive wooded spurs overlap at different heights. Break their
    // upper edges with small clumps, keeping exposed rock on steep faces.
    float treeLine=155.+130.*ridgeInk(p.xz*.003)+62.*(canopy-.5)+23.*(brush-.5);
    float trees=(1.-smoothstep(treeLine-12.,treeLine+7.,ledge))*(1.-.82*rock);
    vec3 leaf=mix(vec3(.018,.078,.085),vec3(.16,.29,.18),smoothstep(.22,.78,woods*.45+canopy*.38+brush*.17));
    wash=mix(wash,leaf*(.70+.52*sunlit),trees*.89);
    wash*=.69+.40*canopy+.21*brush;
    float haze=.038+.34*smoothstep(1750.,4350.,dist)+.24*(1.-smoothstep(15.,195.,ledge))
      +belt*.37*smoothstep(.24,.67,fold)+.21*uRidgeRain;
    vec3 mist=mix(vec3(.34,.48,.54),vec3(.52,.55,.51),sunlit*.52);
    vec3 day=mix(wash,mist,clamp(haze,0.,.91));
    vec3 night=mix(vec3(.003,.009,.025)+wash*vec3(.025,.05,.09),vec3(.024,.042,.078),haze*.72);
    vec3 mountain=mix(night,day,clamp(uRidgeDay,0.,1.));
    // Preserve the ports and their captured colours at the waterline.
    float land=smoothstep(2.,55.,p.y);
    outgoingLight=mix(outgoingLight,mountain,vRidgeWeight*land*(.60+.37*high)*(1.-dusting));
    #include <opaque_fragment>
  `);
}
