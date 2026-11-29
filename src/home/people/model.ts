import * as T from 'three';
import type {Person,PersonLook} from '../../../content/people/types';

type Point=[number,number,number];
type Detail='near'|'far';
// Joint origins are in bind space. All people share the bind pose, grip axes and action vocabulary.
const joints:readonly (readonly [string,number,number,number,number])[]=[
  ['pelvis',-1,0,.85,0],['chest',0,0,1.01,0],['head',1,0,1.49,0],
  ['leftShoulder',1,.216,1.38,0],['leftElbow',3,.239,1.111,0],['leftHand',4,.252,.88,0],
  ['rightShoulder',1,-.216,1.38,0],['rightElbow',6,-.239,1.111,0],['rightHand',7,-.252,.88,0],
  ['leftHip',0,.097,.85,0],['leftKnee',9,.097,.432,.01],['leftAnkle',10,.097,.105,0],
  ['rightHip',0,-.097,.85,0],['rightKnee',12,-.097,.432,.01],['rightAnkle',13,-.097,.105,0],
] as const;
const tailored=new Set(['suit','jacket']);
const dark=0x322e2d,black=0x282b2c,linen=0xe9d9bc,gold=0xc5a46c;
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
const color=new T.Color();
const tempV=new T.Vector3(),tempN=new T.Vector3(),matrix=new T.Matrix4(),normal=new T.Matrix3();
const vector=new T.Vector3(),size=new T.Vector3(),rot=new T.Quaternion(),euler=new T.Euler();
const primitives=new Map<string,T.BufferGeometry>();
function primitive(kind:'ball'|'tube'|'box'|'cone'|'loop',detail:Detail){
  const key=kind+detail;
  let shape=primitives.get(key);
  if(!shape){
    const n=detail==='near'?12:7;
    if(kind==='ball')shape=new T.SphereGeometry(1,n,detail==='near'?8:4);
    else if(kind==='tube')shape=new T.CylinderGeometry(1,1,1,n);
    else if(kind==='cone')shape=new T.ConeGeometry(1,1,n);
    else if(kind==='loop')shape=new T.TorusGeometry(1,.105,4,n);
    else shape=new T.BoxGeometry(1,1,1);
    primitives.set(key,shape);
  }
  return shape;
}
class Assembly {
  position:number[]=[];normal:number[]=[];colors:number[]=[];index:number[]=[];skin:number[]=[];weights:number[]=[];
  constructor(readonly detail:Detail,readonly local=false){}
  vertex(x:number,y:number,z:number,nx:number,ny:number,nz:number,c:number,j:number,hem=false){
    this.position.push(x,y,z);this.normal.push(nx,ny,nz);color.set(c);this.colors.push(color.r,color.g,color.b);
    if(this.detail==='near'&&!this.local){
      const leg=x<0?12:9,thigh=hem?T.MathUtils.smoothstep(.86-y,0,.16):0;
      const calf=hem?T.MathUtils.smoothstep(.50-y,0,.14):0;
      this.skin.push(j,leg,leg+1,0);this.weights.push(1-thigh,thigh*(1-calf),thigh*calf,0);
    }
  }
  part(kind:Parameters<typeof primitive>[0],j:number,at:Point,scale:Point,c:number,angle:Point=[0,0,0]){
    const g=primitive(kind,this.detail);
    matrix.compose(vector.fromArray(at),rot.setFromEuler(euler.set(...angle)),size.fromArray(scale));normal.getNormalMatrix(matrix);
    const pos=g.getAttribute('position'),norm=g.getAttribute('normal'),start=this.position.length/3;
    for(let i=0;i<pos.count;i++){
      tempV.fromBufferAttribute(pos,i).applyMatrix4(matrix);tempN.fromBufferAttribute(norm,i).applyNormalMatrix(normal);
      this.vertex(tempV.x,tempV.y,tempV.z,tempN.x,tempN.y,tempN.z,c,j);
    }
    const idx=g.index!;
    for(let i=0;i<idx.count;i++)this.index.push(start+idx.getX(i));
  }
  /** Elliptic rings make cheekbones, sleeve cuffs, and flared hems deliberate silhouettes. */
  rings(j:number,centerX:number,centerZ:number,rows:readonly [number,number,number,number][],hem=false){
    const sides=this.detail==='near'?14:8;
    const start=this.position.length/3;
    for(let row=0;row<rows.length;row++){
      const [y,rx,rz,c]=rows[row],lo=rows[Math.max(0,row-1)],hi=rows[Math.min(rows.length-1,row+1)];
      for(let i=0;i<sides;i++){
        const a=2*Math.PI*i/sides,s=Math.sin(a),k=Math.cos(a);
        tempN.set(s/rx,-((hi[1]-lo[1])*s*s/rx+(hi[2]-lo[2])*k*k/rz)/Math.max(.001,hi[0]-lo[0]),k/rz).normalize();
        const fold=hem&&y<.89?1+.025*Math.cos(6*a):1;
        this.vertex(centerX+rx*s*fold,y,centerZ+rz*k*fold,tempN.x,tempN.y,tempN.z,c,j,hem);
        if(row>0){const b=start+(row-1)*sides+i,n=start+(row-1)*sides+(i+1)%sides;this.index.push(b,n,b+sides,n,n+sides,b+sides);}
      }
    }
  }
  geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.position,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normal,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));g.setIndex(this.index);
    if(this.skin.length){
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.skin,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4));
    }
    g.computeBoundingSphere();return g;
  }
}

function body(b:Assembly,l:PersonLook){
  const modern=tailored.has(l.dress),skirt=l.dress==='dress'||l.dress==='ruqun',wide=!modern&&l.dress!=='tunic';
  const pants=modern?0x3f4549:0x544b44;
  const shoulder=l.presentation==='feminine'?.95:l.presentation==='androgynous'?.98:1;
  const waist=l.presentation==='feminine'?.146:.158;
  for(const s of [-1,1]){
    const arm=s>0?3:6,leg=s>0?9:12;
    b.rings(leg,.097*s,0,[[.415,.069,.073,pants],[.69,modern?.084:.069,.082,pants],[.87,modern?.087:.072,.087,pants]]);
    b.rings(leg+1,.097*s,0,[[.085,.054,.056,pants],[.31,.071,.074,pants],[.45,.075,.077,pants]]);
    b.part('ball',leg+2,[s*.097,.062,.035],[.067,.06,.121],dark);
    b.rings(arm,s*.207*shoulder,0,[[1.091,wide?.088:.066,wide?.091:.07,l.cloth],[1.274,.078,.086,l.cloth],[1.369,.079,.093,l.cloth],[1.409,.064,.073,l.cloth],[1.421,.04,.052,l.cloth]]);
    const cuff=wide?.107:.061;
    b.rings(arm+1,s*.243,0,[[.902,cuff,.079,l.trim],[.926,cuff,.079,l.cloth],[1.105,.074,.08,l.cloth]]);
    b.part('ball',arm+2,[s*.252,.869,.004],[.046,.068,.039],l.skin);
    if(b.detail==='near')b.part('ball',arm+2,[s*.224,.875,.022],[.021,.041,.024],l.skin);
  }
  const bot=modern?.764:l.dress==='tunic'?.52:.14, width=modern?.196:skirt?.30:.248;
  if(modern){
    b.rings(0,0,0,[[bot,.196,.145,l.cloth],[.84,.196,.146,l.cloth],[.945,.16,.122,l.cloth]]);
  }else{
    const skirtColor=l.dress==='ruqun'?l.trim:l.dress==='dress'?l.trim:l.cloth;
    const rows:[number,number,number,number][]=[[bot,width,.16,l.accent],[bot+.019,width*.997,.16,l.accent],
      [bot+.025,width*.996,.16,skirtColor]];
    if(skirt)rows.push([bot+.048,width*.986,.159,skirtColor],[bot+.051,width*.984,.159,l.accent],
      [bot+.061,width*.982,.159,l.accent],[bot+.064,width*.981,.159,skirtColor]);
    for(const y of [.31,.425,.48,.60,.72,.83,.935]){
      if(y<=bot+.026)continue;
      const f=(y-bot)/(.935-bot),rad=width*(1-f)+.16*f;
      rows.push([y,Math.max(rad,y<.865?.20:0),.16-.032*f,skirtColor]);
    }
    b.rings(0,0,0,rows,true);
  }
  b.rings(1,0,0,[[.895,.163,.128,l.cloth],[1.04,waist,.123,l.cloth],[1.235,.186*shoulder,.136,l.cloth],[1.362,.204*shoulder,.121,l.cloth],[1.4,.183*shoulder,.108,l.cloth],[1.435,.077,.069,l.trim]]);
  b.part('tube',1,[0,1.458,0],[.062,.105,.065],l.skin);
  if(modern){
    b.part('ball',1,[0,1.324,.114],[.055,.088,.021],l.trim);
    b.part('box',1,[-.057,1.295,.124],[.03,.189,.014],l.accent,[0,0,.32]);
    b.part('box',1,[.057,1.295,.124],[.03,.189,.014],l.accent,[0,0,-.32]);
    if(l.dress==='suit')b.part('box',1,[0,1.31,.139],[.021,.13,.012],l.accent);
    for(let i=0;i<3;i++)b.part('ball',1,[.021,1.15-i*.069,.127],[.009,.009,.007],gold);
  }else if(l.dress==='kasaya'||l.dress==='cross-robe'||l.dress==='ruqun'||l.dress==='scholar'||l.dress==='shawl'){
    b.part('ball',1,[.013,1.273,.122],[l.dress==='kasaya'?.068:.020,.182,.016],l.trim,[0,0,-.65]);
    if(l.dress==='kasaya'){
      // The rectangular patchwork robe descends over one shoulder into a broad panel.
      b.part('ball',1,[.126,1.306,.052],[.095,.139,.092],l.trim,[0,0,-.26]);
      b.part('ball',1,[-.061,1.109,.111],[.083,.113,.030],l.trim,[0,0,-.62]);
      if(b.detail==='near')for(let i=0;i<3;i++)
        b.part('box',1,[.055-i*.034,1.321-i*.054,.146],[.079,.007,.007],l.accent,[0,0,-.65]);
    }
    if(l.dress!=='kasaya')b.part('box',1,[-.05,1.363,.118],[.038,.15,.014],l.accent,[0,0,.59]);
    b.rings(1,0,0,[[.962,.156,.128,l.accent],[1.019,.158,.127,l.accent]]);
  }else if(l.dress==='habit'){
    b.part('ball',1,[0,1.356,.013],[.211,.078,.119],l.trim);
    b.rings(1,0,0,[[.976,.157,.129,l.accent],[.997,.158,.129,l.accent]]);
  }else{
    b.part('ball',1,[0,1.36,.10],[.103,.07,.039],l.trim);
    b.rings(1,0,0,[[.958,.154,.13,l.accent],[1.005,.157,.128,l.accent]]);
  }
  if(b.detail==='near'){
    if(l.dress==='dress'&&l.cap==='flowers'){
      for(let i=-2;i<=2;i++)for(let k=0;k<2;k++){
        const y=1.285-k*.054,x=i*.049+(k?.014:0);
        b.part('box',1,[x,y,.136*Math.sqrt(1-(x/.186)**2)+.007],[.023,.023,.01],i%2?l.accent:l.trim,[0,0,.785]);
      }
    }
    if(l.accessory==='pendant'||l.accessory==='brooch')b.part('ball',1,[0,1.254,.148],[.022,.028,.009],gold);
    if(l.accessory==='necklace'||l.accessory==='beads')for(let i=0;i<11;i++){
      const a=i*Math.PI/10;b.part('ball',1,[.096*Math.cos(a),1.359-.12*Math.sin(a),.125],[.013,.015,.012],l.accessory==='beads'?0x78553d:gold);
    }
    if(l.accessory==='scarf')b.part('ball',1,[0,1.37,.102],[.082,.069,.048],l.accent);
  }
}
function head(b:Assembly,l:PersonLook){
  const w=l.face==='round'?.139:l.face==='long'?.122:.130,near=b.detail==='near';
  b.rings(2,0,.015,[[1.461,.035,.055,l.skin],[1.484,w*.58,.092,l.skin],[1.531,w*(l.face==='angular'?.95:.83),.115,l.skin],[1.6,w,.124,l.skin],[1.669,w*1.015,.118,l.skin],[1.722,w*.87,.108,l.skin],[1.758,w*.50,.072,l.skin],[1.769,.014,.014,l.skin]]);
  for(const s of [-1,1]){
    b.part('ball',2,[s*w,1.589,.005],[.022,.038,.018],l.skin);
    const eye=s*.052,y=1.619;
    b.part('ball',2,[eye,y,.129],[.025,.011,.008],near?0xe8d8c5:dark);
    if(near){
      b.part('ball',2,[eye,y+.001,.135],[.011,.011,.006],dark);
      b.part('ball',2,[eye+.003,y+.004,.140],[.003,.003,.002],linen);
    }
    const length=l.brows==='joined'?.060:.041;
    b.part('ball',2,[s*.05,1.644,.132],[length,l.brows==='bushy'?.012:.008,.008],l.hair==='flyaway'?0x827e74:l.hairColor,[0,0,-s*(l.brows==='level'?0:.095)]);
  }
  b.part('ball',2,[0,1.595,.145],[l.nose==='broad'?.03:.021,l.nose==='strong'?.036:.029,.034],l.skin,[-.20,0,0]);
  b.part('ball',2,[0,1.539,.132],[.034,.006,.006],0x9b655b);
  const hair=l.hairColor;
  if(l.hair!=='shaved'&&!['veil','mantle','hood'].includes(l.cap)){
    b.part('ball',2,[0,1.692,-.012],[w*1.065,.105,.13],hair);
    if(l.hair==='tonsure')b.part('ball',2,[0,1.752,.025],[w*.76,.054,.10],l.skin);
    if(l.hair==='bun'||l.hair==='topknot')b.part('ball',2,[l.hair==='bun'?.038:0,l.hair==='bun'?1.757:1.802,-.074],[.077,.069,.073],hair);
    if(l.hair==='twin-bun')for(const s of [-1,1])b.part('ball',2,[s*.115,1.752,-.055],[.067,.062,.06],hair);
    if(l.hair==='long'||l.hair==='bob')b.part('ball',2,[0,l.hair==='long'?1.529:1.606,-.066],[w*1.13,l.hair==='long'?.212:.123,.094],hair);
    if(l.hair==='braids')for(let i=0;i<9;i++){const a=i*Math.PI/8;b.part('ball',2,[Math.cos(a)*w,1.703+Math.sin(a)*.067,-.015],[.047,.045,.058],hair);}
    if(l.hair==='curls'||l.hair==='waves'||l.hair==='parted')for(const s of [-1,1]){
      b.part('ball',2,[s*w*.88,1.661,-.029],[.042,l.hair==='curls'?.087:.058,.087],hair);
      if(l.hair==='curls')b.part('ball',2,[s*w,1.612,-.034],[.048,.052,.08],hair);
    }
    if(l.hair==='flyaway')for(const s of [-1,1]){
      b.part('ball',2,[s*.101,1.702,-.022],[.079,.089,.102],0xc4c2bc,[0,0,-s*.42]);
      b.part('ball',2,[s*.077,1.746,.048],[.081,.04,.061],0xd9d7cf,[.12,0,s*.21]);
      const wisps=[[.155,1.684,-.05,.47],[.157,1.71,-.025,.21],[.141,1.744,-.045,.52],[.10,1.761,-.034,.66],[.06,1.773,-.043,.64],[.148,1.664,-.061,-.34]];
      for(const [x,y,z,r] of wisps.slice(0,near?6:3))
        b.part('ball',2,[s*x,y,z],[.068,.023,.039],y>1.75?hair:0xbbb9b2,[.1,s*.22,s*r]);
    }
  }
  if(l.beard==='moustache'||l.beard==='short')for(const s of [-1,1])
    b.part('ball',2,[s*.031,1.555,.141],[.037,.013,.014],hair,[0,0,-s*.19]);
  if(l.beard==='short')b.part('ball',2,[0,1.497,.063],[w*.75,.051,.067],hair);
  if(l.beard==='long'||l.beard==='pointed'){
    const length=l.beard==='long'?.249:.125;
    b.rings(2,0,.097,[[1.51-length,.009,.013,hair],[1.51-length*.66,.055,.036,hair],[1.52,.084,.043,hair],[1.552,.07,.034,hair]]);
  }
  if(l.cap==='court'||l.cap==='scholar'){
    b.part('ball',2,[0,1.737,-.005],[.15,.07,.132],black);
    b.part('box',2,[0,l.cap==='court'?1.82:1.79,-.014],[l.cap==='court'?.189:.23,l.cap==='court'?.143:.088,.156],dark,[.10,0,0]);
    if(l.cap==='court')b.part('box',2,[0,1.877,-.018],[.20,.021,.229],black,[-.10,0,0]);
  }else if(l.cap==='mantle'||l.cap==='veil'||l.cap==='hood'){
    const hood=l.cap==='hood',hue=hood?l.cloth:0x323542;
    b.part('ball',2,[0,1.663,-.051],[.163,.156,.145],hue);
    b.part('ball',2,[0,1.494,-.088],[.197,.186,.108],hue);
    for(const s of [-1,1]){
      b.part('ball',2,[s*.126,1.584,-.003],[.04,.149,.083],hue,[0,0,s*.13]);
      if(!hood)b.part('ball',2,[s*.104,1.61,.073],[.031,.106,.03],linen);
    }
    if(!hood)b.part('ball',2,[0,1.704,.065],[.129,.034,.069],linen);
    if(l.cap==='mantle')b.part('ball',1,[0,1.333,-.035],[.246,.14,.144],linen);
  }else if(l.cap==='flowers'){
    for(let i=0;i<(near?7:5);i++){
      const a=i*Math.PI/(near?6:4),x=.142*Math.cos(a),y=1.757+.044*Math.sin(a),z=.025;
      for(let p=0;p<(near?5:3);p++)b.part('ball',2,[x+.022*Math.sin(p*1.256),y+.021*Math.cos(p*1.256),z+.01],[.021,.022,.018],i%2?0xc84349:0xe99443);
      b.part('ball',2,[x,y,z+.027],[.012,.012,.01],gold);
    }
  }else if(l.cap==='turban'){
    for(let i=0;i<3;i++)b.part('ball',2,[0,1.733+i*.033,-.014],[.157-i*.012,.052,.137-i*.012],i%2?0xddd1ac:linen,[0,0,.13-i*.11]);
  }else if(l.cap==='straw'||l.cap==='traveller'){
    b.part('ball',2,[0,1.735,-.007],[.234,.022,.197],l.cap==='straw'?0xb7914f:0x705747,[0,0,-.045]);
    b.part('ball',2,[0,1.763,-.015],[.141,.079,.116],l.cap==='straw'?0xd2b871:0x7e6856);
  }
  if(l.accessory==='hairpin'){
    b.part('tube',2,[.047,1.769,-.079],[.008,.255,.008],gold,[0,0,1.23]);
    b.part('ball',2,[-.074,1.812,-.08],[.023,.021,.018],l.accent);
  }
  if(near&&l.accessory==='glasses')for(const s of [-1,1])b.part('loop',2,[s*.055,1.62,.145],[.041,.031,.01],gold);
}

function toolGeometry(l:PersonLook){
  if(l.tool==='none')return;
  const b=new Assembly('near',true),p=b.part.bind(b),j=0;
  switch(l.tool){
    case 'staff':
      p('tube',j,[0,.09,0],[.015,1.55,.015],0x805b3d);
      if(l.dress==='kasaya'){
        p('loop',j,[0,.906,0],[.078,.104,.05],gold);
        for(const s of [-1,1])p('loop',j,[s*.054,.86,0],[.035,.045,.03],gold);
      }else p('ball',j,[.018,.85,0],[.044,.035,.029],0x876645);
      break;
    case 'brush':
      p('tube',j,[0,.075,.012],[.007,.25,.007],0x986b42,[.22,0,0]);
      p('cone',j,[0,.213,.041],[.013,.055,.013],black,[.22,0,0]);break;
    case 'scroll':
      p('tube',j,[0,.033,.024],[.034,.204,.034],linen,[0,0,1.26]);
      p('tube',j,[0,.033,.024],[.036,.023,.036],l.accent,[0,0,1.26]);break;
    case 'book':case 'slate':{
      const slate=l.tool==='slate';
      p('box',j,[0,.049,.036],[.177,.221,.032],slate?0x866448:0x704b39,[-.24,0,.08]);
      p('box',j,[0,.052,.055],[.154,.197,.01],slate?0x365356:linen,[-.24,0,.08]);
      for(let i=0;i<3;i++)p('box',j,[0,.009+i*.032,.069-i*.008],[.091-i*.012,.005,.005],slate?linen:0x816d5a,[0,0,.08]);
      break;
    }
    case 'fan':
      for(let i=-3;i<=3;i++){const a=i*.19;p('ball',j,[Math.sin(a)*.113,Math.cos(a)*.118,.026],[.038,.099,.009],i%2?linen:l.trim,[0,0,-a]);}
      break;
    case 'palette':
      p('ball',j,[0,.04,.035],[.125,.089,.018],0xb6895a,[0,0,.32]);
      for(const [i,paint] of [0xe3bd54,0xa64437,0x496d84,linen].entries())p('ball',j,[(i-1.5)*.045,.071+.015*Math.sin(i),.052],[.015,.012,.006],paint);
      break;
    case 'compass':
      p('loop',j,[0,.098,0],[.093,.093,.076],gold);
      p('loop',j,[0,.098,0],[.091,.091,.072],0xab804c,[0,1.04,0]);break;
    case 'prism':p('cone',j,[0,.06,.022],[.048,.105,.047],0x8dbebf,[.2,.35,-.24]);break;
    case 'sheathed-sword':
      p('box',j,[0,-.20,.009],[.034,.59,.04],0x66544b);
      p('box',j,[0,.11,.009],[.14,.023,.035],gold);
      p('tube',j,[0,.16,.009],[.013,.10,.013],0x78543d);break;
  }
  return b.geometry();
}

interface Built {body:T.BufferGeometry;tool?:T.BufferGeometry;refs:number}
const liveGeometry=new Map<string,Built>();
function acquire(p:Person,detail:Detail){
  const key=p.id+'/'+detail;let built=liveGeometry.get(key);
  if(!built){
    const assembly=new Assembly(detail);body(assembly,p.look);head(assembly,p.look);
    built={body:assembly.geometry(),tool:detail==='near'?toolGeometry(p.look):undefined,refs:0};liveGeometry.set(key,built);
  }
  built.refs++;
  return {built,release:()=>{
    if(--built.refs===0){built.body.dispose();built.tool?.dispose();liveGeometry.delete(key);}
  }};
}
export interface PersonModel{
  group:T.Group;hand:T.Object3D;pose:(action:string,time:number,showPersonalTool?:boolean)=>void;dispose:()=>void;
}
export function createPersonModel(person:Person,detail:Detail='near'):PersonModel{
  const group=new T.Group(),bodyRoot=new T.Group(),hand=new T.Group();
  const l=person.look,h=l.height/1.77;
  group.name='person-'+person.id;group.add(bodyRoot);
  bodyRoot.scale.set(h*l.build,h,h);hand.name='activity-grip';
  const {built,release}=acquire(person,detail);
  let skeleton:T.Skeleton|undefined,tool:T.Mesh|undefined,disposed=false;
  const bones:T.Bone[]=[];
  if(detail==='far'){
    const mesh=new T.Mesh(built.body,material);bodyRoot.add(mesh,hand);
    hand.position.set((l.hand==='right'?-1:1)*.252,.88,0);
  }else{
    const mesh=new T.SkinnedMesh(built.body,material);
    for(const [name,parent,x,y,z] of joints){
      const bone=new T.Bone();bone.name=name;
      if(parent>=0){
        const [, ,px,py,pz]=joints[parent];
        bone.position.set(x-px,y-py,z-pz);bones[parent].add(bone);
      }else{bone.position.set(x,y,z);mesh.add(bone);}
      bones.push(bone);
    }
    skeleton=new T.Skeleton(bones);
    mesh.bind(skeleton);mesh.frustumCulled=false;bodyRoot.add(mesh);
    bones[l.hand==='right'?8:5].add(hand);
    if(built.tool){tool=new T.Mesh(built.tool,material);hand.add(tool);}
  }
  function pose(action:string,t:number,showPersonalTool=true){
    if(disposed||!bones.length)return;
    const [hips,chest,head,ls,le,lh,rs,re,rh,lt,lk,,rt,rk]=bones;
    for(const bone of bones)bone.rotation.set(0,0,0);
    hips.position.y=joints[0][3];bodyRoot.rotation.x=0;bodyRoot.position.y=0;
    const breath=Math.sin(t*2),slow=Math.sin(t*3),s=Math.sin(t*7),r=Math.sin(t*11);
    chest.rotation.x=.016*breath+(l.age==='elder'?.055:0);
    ls.rotation.z=.09;rs.rotation.z=-.09;le.rotation.x=-.075;re.rotation.x=-.075;
    head.rotation.y=.055*Math.sin(t*1.4);head.rotation.z=.015*breath;
    const working=l.hand==='right'?rs:ls,elbow=l.hand==='right'?re:le;
    const holding=showPersonalTool&&(action==='idle'||action==='talk'||action==='walk')&&hand.children.length<=1;
    if(tool)tool.visible=holding;
    switch(action){
      case 'walk':case 'run':{
        const running=action==='run',gait=running?r:s,strength=running?.95:.47;
        lt.rotation.x=gait*strength;rt.rotation.x=-gait*strength;
        lk.rotation.x=Math.max(0,-gait)*(running?.9:.48);rk.rotation.x=Math.max(0,gait)*(running?.9:.48);
        ls.rotation.x=-gait*strength*.72;rs.rotation.x=gait*strength*.72;
        chest.rotation.y=.09*gait;chest.rotation.x=running?.16:.04;
        hips.position.y+=Math.abs(gait)*(running?.062:.028);break;
      }
      case 'talk':
        working.rotation.x=-.46+.14*slow;elbow.rotation.x=-.61+.13*breath;
        head.rotation.x=.07*Math.sin(t*4.3);chest.rotation.y=.075*breath;break;
      case 'sit':
        hips.position.y-=.43;lt.rotation.x=rt.rotation.x=-1.47;lk.rotation.x=rk.rotation.x=1.47;
        ls.rotation.x=rs.rotation.x=-.65;le.rotation.x=re.rotation.x=-1.25;ls.rotation.z=.47;rs.rotation.z=-.47;break;
      case 'push':
        chest.rotation.x=.19+.11*slow;ls.rotation.x=rs.rotation.x=-1.12-.36*slow;
        le.rotation.x=re.rotation.x=-.32+.25*slow;lt.rotation.x=-.18;rk.rotation.x=.30;break;
      case 'swim':
        bodyRoot.rotation.x=1.12;bodyRoot.position.y=-.30;
        ls.rotation.x=-(t*5.3)%(Math.PI*2);rs.rotation.x=-(t*5.3+Math.PI)%(Math.PI*2);
        ls.rotation.z=.41;rs.rotation.z=-.41;le.rotation.x=-.38;re.rotation.x=-.38;
        lt.rotation.x=.34*s;rt.rotation.x=-.34*s;lk.rotation.x=.2;rk.rotation.x=.2;head.rotation.x=-.61;break;
      case 'dive':case 'wall-touch':
        bodyRoot.rotation.x=action==='dive'?1.37:1.16;bodyRoot.position.y=-.28;
        ls.rotation.x=rs.rotation.x=-2.85;ls.rotation.z=.10;rs.rotation.z=-.10;
        lk.rotation.x=rk.rotation.x=action==='dive'?.12:.52;head.rotation.x=-.52;break;
      case 'swim-turn':
        bodyRoot.rotation.x=1.32;bodyRoot.position.y=-.25;
        lt.rotation.x=rt.rotation.x=-.95;lk.rotation.x=rk.rotation.x=1.48;
        ls.rotation.x=rs.rotation.x=-1.5;head.rotation.x=-.24;break;
      case 'fish':
        working.rotation.x=-.55+.09*slow;elbow.rotation.x=-.62+.06*slow;
        chest.rotation.y=.11;head.rotation.x=.15;break;
      case 'cast':case 'throw':case 'swing':
        working.rotation.x=-1.31+.78*slow;working.rotation.z=(l.hand==='right'?-1:1)*(.35+.29*breath);
        elbow.rotation.x=-.55+.42*slow;chest.rotation.y=.38*slow;lt.rotation.x=-.24;rk.rotation.x=.27;break;
      case 'kick':
        lt.rotation.x=-.27;rt.rotation.x=-.89-.54*slow;rk.rotation.x=.35+.3*slow;ls.rotation.z=.51;rs.rotation.z=-.39;break;
      case 'hit':
        chest.rotation.x=-.22-.13*slow;ls.rotation.x=-.46;rs.rotation.x=-.51;lt.rotation.x=-.25;rk.rotation.x=.38;break;
      case 'bow':
        chest.rotation.x=.59+.08*breath;head.rotation.x=.27;le.rotation.x=re.rotation.x=-.46;break;
    }
    if(holding&&tool&&action!=='talk'){
      elbow.rotation.x-=l.tool==='staff'?.36:.73;
      working.rotation.x-=l.tool==='staff'?.18:.11;
    }
    // Shoulder/elbow motion would otherwise aim a staff through the ground or across a neighbour.
    if(tool&&holding)tool.rotation.x=l.tool==='staff'?-(working.rotation.x+elbow.rotation.x):.18;
    lh.rotation.z=rh.rotation.z=0;
  }
  pose('idle',0);
  return {group,hand,pose,dispose:()=>{
    if(disposed)return;disposed=true;group.removeFromParent();skeleton?.dispose();release();
  }};
}
