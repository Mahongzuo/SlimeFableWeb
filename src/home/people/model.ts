import * as T from 'three';
import {surface} from '../../art/living/finish';
import {blend} from '../islands/glass/holiday/fauna/studio';
import type {PersonLook} from '../../../content/people/types';
import {atlasActor,atlasById,facialSurface,type ActorAppearance,type FaceSurface} from '../../../content/people/atlas';
import faceIndex from '../../../content/people/atlas/face-index.json';
import {borrowPortraitHead} from '../../../content/people/atlas/head';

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
const tailored=new Set(['suit','jacket','field-shell','sports-kit','chef-coat','work-coat']);
const dark=0x322e2d,black=0x282b2c,linen=0xe9d9bc,gold=0xc5a46c;
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
surface(material,'weave',1.1);
const color=new T.Color();
const pigment=new T.Color();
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
  blinkRange=[0,0]; lipRange=[0,0];
  constructor(readonly detail:Detail,readonly local=false,readonly wardrobe?:PersonLook){}
  vertex(x:number,y:number,z:number,nx:number,ny:number,nz:number,c:number,j:number,hem=false){
    this.position.push(x,y,z);this.normal.push(nx,ny,nz);color.set(c);
    const outfit=this.wardrobe;
    if(outfit?.swatch?.length===36 && c===outfit.cloth && y>.72 && y<1.44){
      const row=T.MathUtils.clamp(Math.round((1.4-y)*7),0,3),col=T.MathUtils.clamp(Math.round(x*17+4),0,8);
      color.lerp(pigment.set(outfit.swatch[row*9+col]),.2+.5*Math.max(0,nz));
    }
    this.colors.push(color.r,color.g,color.b);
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
    const sides=this.detail==='near'?(hem?36:j===2?28:18):8;
    const start=this.position.length/3;
    for(let row=0;row<rows.length;row++){
      const [y,rx,rz,c]=rows[row],lo=rows[Math.max(0,row-1)],hi=rows[Math.min(rows.length-1,row+1)];
      for(let i=0;i<sides;i++){
        const a=2*Math.PI*i/sides,s=Math.sin(a),k=Math.cos(a);
        tempN.set(s/rx,-((hi[1]-lo[1])*s*s/rx+(hi[2]-lo[2])*k*k/rz)/Math.max(.001,hi[0]-lo[0]),k/rz).normalize();
        const fold=hem&&y<.89?1+.032*Math.cos(12*a+2*y):1;
        const cloth=hem&&this.detail==='near'?blend(c,0x281922,.13*(1-Math.cos(12*a+2*y))):c;
        this.vertex(centerX+rx*s*fold,y,centerZ+rz*k*fold,tempN.x,tempN.y,tempN.z,cloth,j,hem);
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
    if(this.blinkRange[1]){
      const targets=[this.blinkRange,this.lipRange].map(([a,b],i)=>{
        const v=new Float32Array(this.position.length);
        for(let k=a;k<b;k+=3){
          const x=this.position[k],y=this.position[k+1];
          if(i===0&&Math.abs(Math.abs(x)-.052)<.031&&y>1.603&&y<1.635&&this.position[k+2]>.117){
            v[k+1]=.94*(1.617-y);v[k+2]=-.009;
          }else if(i===1)v[k+1]=.009*Math.pow(x/.034,2)-.002;
        }
        return new T.BufferAttribute(v,3)
      })
      g.morphTargetsRelative=true;g.morphAttributes.position=targets
    }
    g.computeBoundingSphere();return g;
  }
}

function body(b:Assembly,l:PersonLook,atlas=false){
  const modern=tailored.has(l.dress),sport=l.dress==='sports-kit',skirt=['dress','qipao','ruqun'].includes(l.dress),wide=!modern&&l.dress!=='tunic'&&l.dress!=='qipao';
  const pants=modern?0x3f4549:0x544b44;
  const shoulder=l.presentation==='feminine'?.95:l.presentation==='androgynous'?.98:1;
  const waist=l.presentation==='feminine'?.146:.158;
  for(const s of [-1,1]){
    const arm=s>0?3:6,leg=s>0?9:12;
    b.rings(leg,.097*s,0,[[.415,.069,.073,pants],[.69,modern?.084:.069,.082,pants],[.87,modern?.087:.072,.087,pants]]);
    const shin=sport?l.skin:pants;
    b.rings(leg+1,.097*s,0,[[.085,.054,.056,shin],[.31,.071,.074,shin],[.45,.075,.077,shin]]);
    b.part('ball',leg+2,[s*.097,.062,.035],[.067,.06,.121],dark);
    b.rings(arm,s*.207*shoulder,0,[[1.091,wide?.088:.066,wide?.091:.07,l.cloth],[1.274,.078,.086,l.cloth],[1.369,.079,.093,l.cloth],[1.409,.064,.073,l.cloth],[1.421,.04,.052,l.cloth]]);
    if(b.detail==='near'){
      // Bind the welt, heel and fingers to the existing tool and foot joints.
      b.rings(leg+2,s*.097,.033,[[.002,.062,.119,dark],[.018,.069,.129,dark],[.029,.067,.123,pants]]);
      b.part('ball',leg+2,[s*.097,.077,.072],[.066,.039,.101],dark);
      for(let finger=0;finger<4;finger++){
        b.part('ball',arm+2,[s*(.241+finger*.007),.825+Math.abs(1.5-finger)*.005,.028-finger*.017],[.012,.037,.011],l.skin);
      }
      if(modern&&!sport){
        b.part('ball',1,[s*.109,1.073,.101],[.048,.007,.012],l.trim,[0,s*.39,s*.13]);
        b.part('ball',arm,[s*.229,1.171,.003],[.066,.015,.074],l.cloth,[0,0,s*.2]);
      }
    }
    const cuff=wide?.107:.061;
    const forearm=sport?l.skin:l.cloth;
    b.rings(arm+1,s*.243,0,[[.902,cuff,.079,sport?l.skin:l.trim],[.918,cuff*1.02,.081,sport?l.skin:l.trim],[.926,cuff,.079,forearm],[.949,cuff*.94,.075,forearm],[1.04,.073,.08,forearm],[1.077,.078,.086,forearm],[1.105,.074,.08,forearm]]);
    if(b.wardrobe?.swatch){
      b.part('ball',arm+1,[s*.239,1.097,0],[.069,.055,.071],forearm);
      b.part('ball',arm+2,[s*.251,.90,0],[.037,.052,.036],l.skin);
      b.part('ball',arm+1,[s*.244,.912,0],[cuff*.96,.023,.076],sport?l.skin:l.trim);
      b.part('ball',leg+1,[s*.097,.423,0],[.067,.06,.067],shin);
    }
    b.part('ball',arm+2,[s*.252,.869,.004],[.046,.068,.039],l.skin);
    if(b.detail==='near')b.part('ball',arm+2,[s*.224,.875,.022],[.021,.041,.024],l.skin);
  }
  const bot=modern?.764:l.dress==='tunic'?.52:l.dress==='qipao'?.31:.14, width=modern?.196:l.dress==='qipao'?.207:skirt?.30:.248;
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
  if(l.dress==='field-shell'){
    b.part('ball',1,[0,1.369,-.09],[.15,.081,.075],l.cloth);
    for(const s of [-1,1]){
      b.part('box',1,[s*.080,1.27,.125],[.026,.214,.018],l.trim,[0,0,s*.16]);
      b.part('box',1,[s*.108,1.07,.106],[.066,.020,.010],l.accent,[0,0,s*.21]);
    }
    b.part('box',1,[0,1.164,.135],[.008,.35,.009],dark);
    b.part('ball',1,[0,1.18,-.136],[.142,.178,.085],l.trim);
  }else if(l.dress==='sports-kit'){
    for(const s of [-1,1])b.part('box',1,[s*.148,1.228,.09],[.018,.222,.015],l.trim,[.03,0,s*.12]);
    b.rings(1,0,0,[[.945,.165,.132,l.trim],[.977,.165,.132,l.trim]]);
  }else if(l.dress==='chef-coat'||l.dress==='work-coat'){
    b.part('box',1,[.074,1.278,.137],[.069,.06,.013],l.trim);
    for(let j=0;j<4;j++)for(const side of (l.dress==='chef-coat'?[-1,1]:[1]))
      b.part('ball',1,[side*.050,1.32-j*.075,.136],[.009,.009,.007],dark);
  }else if(l.dress==='qipao'){
    b.rings(1,0,0,[[1.405,.076,.072,l.cloth],[1.454,.077,.072,l.trim]]);
    for(let i=0;i<3;i++)b.part('ball',1,[.054+i*.024,1.376-i*.024,.1+i*.007],[.019,.006,.01],l.accent);
  }else if(modern){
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
function head(b:Assembly,l:PersonLook,surface?:FaceSurface){
  const w=l.face==='round'?.139:l.face==='long'?.122:.130,near=b.detail==='near';
  if(surface){
    // All vertices share the head joint. Landmark positions carry the sitter's actual
    // jaw, cheeks, lips and eye sockets; normals are solved on the joined triangles.
    b.part('ball',2,[0,1.603,-.028],[w*.88,.136,.101],l.skin);
    const offset=b.position.length/3;
    for(let i=0;i<surface.color.length;i++){
      const j=i*3;
      b.vertex(surface.xyz[j]/10000,surface.xyz[j+1]/10000,surface.xyz[j+2]/10000,0,0,1,surface.color[i],2);
    }
    for(let i=0;i<faceIndex.length;i+=3){
      const [a,c,d]=[faceIndex[i],faceIndex[i+1],faceIndex[i+2]];
      const x=(k:number)=>surface.xyz[k*3],y=(k:number)=>surface.xyz[k*3+1];
      if((x(c)-x(a))*(y(d)-y(a))-(y(c)-y(a))*(x(d)-x(a))>=0)b.index.push(offset+a,offset+c,offset+d);
      else b.index.push(offset+a,offset+d,offset+c);
    }
    for(const side of [-1,1])b.part('ball',2,[side*w,1.594,-.008],[.019,.034,.016],l.skin);
  }else{
  b.rings(2,0,.015,[[1.461,.035,.055,l.skin],[1.484,w*.58,.092,l.skin],[1.531,w*(l.face==='angular'?.95:.83),.115,l.skin],[1.6,w,.124,l.skin],[1.669,w*1.015,.118,l.skin],[1.722,w*.87,.108,l.skin],[1.758,w*.50,.072,l.skin],[1.769,.014,.014,l.skin]]);
  if(near)b.blinkRange[0]=b.position.length;
  for(const s of [-1,1]){
    b.part('ball',2,[s*w,1.589,.005],[.022,.038,.018],l.skin);
    const eye=s*.052,y=1.619;
    b.part('ball',2,[eye,y,.129],[.025,.011,.008],near?0xe8d8c5:dark);
    if(near){
      b.part('ball',2,[s*w,1.589,.018],[.012,.023,.011],blend(l.skin,0x823e3a,.28));
      b.part('ball',2,[s*.064,1.583,.113],[.028,.012,.006],blend(l.skin,0xc55542,.18));
      b.part('ball',2,[eye,y+.008,.131],[.026,.005,.008],l.hairColor,[0,0,s*.09]);
      b.part('ball',2,[eye,y+.001,.135],[.012,.011,.006],0x694334);
      b.part('ball',2,[eye,y+.001,.138],[.0075,.009,.004],0x221b24);
      b.part('ball',2,[eye+.003,y+.004,.140],[.003,.003,.002],linen);
    }
    const length=l.brows==='joined'?.060:.041;
    b.part('ball',2,[s*.05,1.644,.132],[length,l.brows==='bushy'?.012:.008,.008],l.hair==='flyaway'?0x827e74:l.hairColor,[0,0,-s*(l.brows==='level'?0:.095)]);
  }
  if(near)b.blinkRange[1]=b.position.length;
  b.part('ball',2,[0,1.595,.145],[l.nose==='broad'?.03:.021,l.nose==='strong'?.036:.029,.034],l.skin,[-.20,0,0]);
  b.lipRange[0]=b.position.length;
  b.part('ball',2,[0,1.539,.132],[.034,.005,.006],0x884b45);
  if(near)b.part('ball',2,[0,1.534,.13],[.025,.004,.005],blend(l.skin,0xb25447,.5));
  b.lipRange[1]=b.position.length;
  }
  const hair=l.hairColor;
  if(l.hair!=='shaved'&&!['veil','mantle','hood'].includes(l.cap)){
    b.part('ball',2,[0,1.692,-.012],[w*1.065,.105,.13],hair);
    if(near&&!surface&&l.hair!=='tonsure')for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=(i+.6)*.24;
        b.part('ball',2,[s*w*.93*Math.sin(a),1.705-.016*i/4,.124*Math.cos(a)],
          [.037,.067-.004*i,.022],blend(hair,0xd29a67,.035+(i%3)*.038),[-.21,s*a,-s*(.86-.126*i)]);
      }
      b.part('ball',2,[s*w*.934,1.648,.047],[.014,.055,.022],hair,[-.24,0,-s*.12]);
    }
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
    case 'camera':
      p('box',j,[0,.042,.025],[.155,.094,.085],0x403c38);
      p('box',j,[0,.100,.020],[.067,.028,.052],0x827e76);
      p('tube',j,[0,.045,.094],[.041,.080,.041],0x282b30,[Math.PI/2,0,0]);
      p('ball',j,[0,.045,.137],[.030,.030,.006],0x467084);break;
    case 'guitar':case 'sitar':{
      const sitar=l.tool==='sitar',wood=sitar?0xad6233:0x825130;
      p('ball',j,[0,-.20,.02],[.14,.17,.057],wood);
      p('ball',j,[0,-.055,.019],[.093,.113,.053],wood);
      p('box',j,[0,.20,.019],[.043,sitar?.57:.42,.037],0x4e352d);
      p('box',j,[0,sitar?.52:.45,.021],[.061,.099,.045],wood);
      p('ball',j,[0,-.108,.066],[.034,.038,.007],0x352824);
      for(let i=-2;i<=2;i++)p('box',j,[i*.006,.106,.06],[.002,.62,.003],linen);break;
    }
    case 'trumpet':
      p('loop',j,[0,.022,.047],[.108,.053,.023],gold);
      p('tube',j,[.010,.084,.02],[.014,.31,.014],gold,[0,0,Math.PI/2]);
      p('cone',j,[.171,.084,.02],[.055,.102,.055],gold,[0,0,Math.PI/2]);
      for(let i=-1;i<=1;i++)p('tube',j,[i*.025,.063,.051],[.012,.085,.012],gold);break;
    case 'woodwind':
      p('tube',j,[0,.018,0],[.018,.49,.018],0x443b34);
      for(let i=-2;i<4;i++)p('ball',j,[.008,i*.051,.017],[.009,.009,.007],gold);
      p('cone',j,[0,-.245,0],[.041,.07,.041],0x443b34);break;
    case 'racket':
      p('tube',j,[0,.074,0],[.017,.23,.017],0x786751);
      p('loop',j,[0,.27,0],[.104,.138,.015],l.accent);
      for(let i=-2;i<=2;i++){
        p('box',j,[i*.028,.27,0],[.002,.19,.004],linen);
        p('box',j,[0,.27+i*.033,.001],[.145,.002,.004],linen);
      }break;
    case 'basketball':
      p('ball',j,[0,-.02,.07],[.109,.109,.109],0xc5783e);
      for(let i=0;i<3;i++)p('loop',j,[0,-.02,.07],[.105,.105,.007],dark,[0,Math.PI*i/3,0]);break;
    case 'microphone':
      p('tube',j,[0,.047,0],[.016,.148,.016],dark);p('ball',j,[0,.137,0],[.032,.041,.032],0x767976);break;
    case 'telescope':
      p('tube',j,[0,.075,.045],[.035,.33,.035],0x5c6262,[.65,0,0]);
      p('loop',j,[0,.19,.143],[.038,.038,.009],gold,[-.92,0,0]);break;
    case 'spoon':
      p('tube',j,[0,.07,0],[.009,.22,.009],0x91643c);
      p('ball',j,[0,.213,0],[.032,.052,.012],0xab7845);break;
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
function acquire(p:ActorAppearance,detail:Detail,surface?:FaceSurface,bodyOnly=false){
  const key=p.id+'/'+detail+(bodyOnly?'/tailored':surface?'/painted':'');let built=liveGeometry.get(key);
  if(!built){
    const assembly=new Assembly(detail,false,p.look);body(assembly,p.look,atlasById.has(p.id)||p.id.startsWith('work-'));if(!bodyOnly)head(assembly,p.look,surface);
    built={body:assembly.geometry(),tool:detail==='near'?toolGeometry(p.look):undefined,refs:0};liveGeometry.set(key,built);
    if(surface)built.body.computeVertexNormals();
  }
  built.refs++;
  return {built,release:()=>{
    if(--built.refs===0){built.body.dispose();built.tool?.dispose();liveGeometry.delete(key);}
  }};
}
export interface PersonModel{
  height:number;
  group:T.Group;hand:T.Object3D;pose:(action:string,time:number,showPersonalTool?:boolean)=>void;dispose:()=>void;
}
export function createPersonModel(person:ActorAppearance,detail:Detail='near'):PersonModel{
  const profile=atlasById.get(person.id);
  if(profile)person=atlasActor(profile,person);
  const group=new T.Group(),bodyRoot=new T.Group(),hand=new T.Group();
  const l=person.look,h=l.height/1.77;
  group.name='person-'+person.id;group.add(bodyRoot);
  bodyRoot.scale.set(h*l.build,h,h);hand.name='activity-grip';
  let {built,release}=acquire(person,detail);
  let expression:T.SkinnedMesh|undefined;
  let skeleton:T.Skeleton|undefined,tool:T.Mesh|undefined,disposed=false;
  let releaseHead:(()=>void)|undefined;
  const bones:T.Bone[]=[];
  if(detail==='far'){
    const mesh=new T.Mesh(built.body,material);bodyRoot.add(mesh,hand);
    hand.position.set((l.hand==='right'?-1:1)*.252,.88,0);
  }else{
    const mesh=new T.SkinnedMesh(built.body,material);expression=mesh;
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
    const headLease=(profile||person.id.startsWith('work-'))&&typeof document!=='undefined'?borrowPortraitHead(person.id):undefined;
    if(headLease){
      releaseHead=headLease.release;
      void headLease.ready.then(asset=>{
        if(disposed)return;
        const refined=acquire(person,detail,undefined,true);
        mesh.geometry=refined.built.body;
        if(tool&&refined.built.tool)tool.geometry=refined.built.tool;
        release();release=refined.release;
        const face=new T.Mesh(asset.geometry,asset.material);face.name='portrait-head-'+person.id;
        bones[2].add(face);
      },()=>{ /* Keep the fallback until a subsequent visit can reload the texture. */ });
    }else if(profile && typeof document!=='undefined')void facialSurface(person.id)?.then(surface=>{
      if(disposed)return;
      const refined=acquire(person,detail,surface);
      mesh.geometry=refined.built.body;
      if(tool && refined.built.tool)tool.geometry=refined.built.tool;
      release();release=refined.release;
    }).catch(()=>{ /* The complete base mesh stays available offline. */ });
    bones[l.hand==='right'?8:5].add(hand);
    if(built.tool){tool=new T.Mesh(built.tool,material);hand.add(tool);}
  }
  function pose(action:string,t:number,showPersonalTool=true){
    if(disposed||!bones.length)return;
    if(expression?.geometry.morphAttributes.position&&expression.morphTargetInfluences){
      const m=expression.morphTargetInfluences,cycle=(t+person.id.length*.37)%3.87
      m[0]=Math.max(0,1-Math.abs(cycle-.115)/.115)
      m[1]=action==='talk'||action==='greet'?.76+.22*Math.sin(t*10):.32+.13*Math.sin(t*2.7)
    }
    const [hips,chest,head,ls,le,lh,rs,re,rh,lt,lk,,rt,rk]=bones;
    for(const bone of bones)bone.rotation.set(0,0,0);
    hips.position.y=joints[0][3];bodyRoot.rotation.x=0;bodyRoot.position.y=0;
    const breath=Math.sin(t*2),slow=Math.sin(t*3),s=Math.sin(t*7),r=Math.sin(t*11);
    chest.rotation.x=.016*breath+(l.age==='elder'?.055:0);
    ls.rotation.z=.09;rs.rotation.z=-.09;le.rotation.x=-.075;re.rotation.x=-.075;
    head.rotation.y=.055*Math.sin(t*1.4);head.rotation.z=.015*breath;
    const working=l.hand==='right'?rs:ls,elbow=l.hand==='right'?re:le;
    const holding=showPersonalTool&&(action==='idle'||action==='ambient'||action==='talk'||action==='walk'||action.startsWith('studio-'))&&hand.children.length<=1;
    if(tool)tool.visible=holding;
    switch(action){
      case 'studio-camera':case 'studio-tank':case 'studio-stone':
        chest.rotation.x=.28+.12*slow;head.rotation.x=.19+.11*slow;ls.rotation.x=-.85;rs.rotation.x=-.84+.19*s;re.rotation.x=-.61;break;
      case 'studio-frame':case 'studio-loom':case 'studio-print':
        chest.rotation.y=.12*s;ls.rotation.x=-.74;rs.rotation.x=-.82;rs.rotation.z=.42*s;re.rotation.x=-.45+.30*s;break;
      case 'studio-mechanism':case 'studio-reel':case 'studio-lamp':
        chest.rotation.x=.16;ls.rotation.x=-.65;rs.rotation.x=-.95+.26*s;rs.rotation.z=.24*slow;re.rotation.x=-.53+.32*slow;break;
      case 'studio-model':case 'studio-bridge':case 'studio-press':
        chest.rotation.x=.15+.12*slow;ls.rotation.x=rs.rotation.x=-.88-.25*slow;le.rotation.x=re.rotation.x=-.26+.20*slow;break;
      case 'ambient': {
        const phase=t%11;
        const look=T.MathUtils.smoothstep(phase,2,3.2)*(1-T.MathUtils.smoothstep(phase,4.3,5.2));
        const gesture=T.MathUtils.smoothstep(phase,6.2,7)*(1-T.MathUtils.smoothstep(phase,8.2,9.6));
        const shoulder=l.hand==='right'?ls:rs, forearm=l.hand==='right'?le:re;
        head.rotation.y+=look*.58;
        head.rotation.x=.11*look-.09*gesture;
        chest.rotation.y=.14*look-.10*gesture;
        shoulder.rotation.x-=gesture*(.57+.10*slow);
        forearm.rotation.x-=gesture*(.68+.14*breath);
        break;
      }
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
    if(profile && (action==='idle'||action==='ambient')){
      const phase=.5+.5*Math.sin(t*1.43),lift=T.MathUtils.smoothstep(phase,.25,.86);
      if(['guitar','sitar','trumpet','woodwind'].includes(l.tool)){
        ls.rotation.x-=.65;rs.rotation.x-=.58;le.rotation.x-=.76+.08*slow;re.rotation.x-=.48+.09*breath;
        chest.rotation.y+=.11;head.rotation.z+=.04*slow;
      }else if(l.tool==='camera'||l.tool==='telescope'){
        working.rotation.x-=lift*.75;elbow.rotation.x-=lift*.86;head.rotation.x-=.10*lift;
      }else if(['brush','slate','book','scroll'].includes(l.tool)){
        head.rotation.x+=.13*lift;working.rotation.y+=.16*slow;elbow.rotation.x-=.28*lift;
      }else if(['basketball','racket','compass'].includes(l.tool)){
        lt.rotation.x+=.12*slow;rt.rotation.x-=.12*slow;chest.rotation.y+=.12*breath;
      }else if(profile.role?.includes('danc')||person.id==='mei-lanfang'){
        ls.rotation.z+=.5*lift;rs.rotation.z-=.36*lift;le.rotation.x-=.42;lh.rotation.y+=.30*slow;
      }
    }
    // Shoulder/elbow motion would otherwise aim a staff through the ground or across a neighbour.
    if(tool&&holding)tool.rotation.x=l.tool==='staff'?-(working.rotation.x+elbow.rotation.x):.18;
    lh.rotation.z=rh.rotation.z=0;
  }
  pose('idle',0);
  return {group,hand,height:l.height,pose,dispose:()=>{
    if(disposed)return;disposed=true;group.removeFromParent();skeleton?.dispose();releaseHead?.();release();
  }};
}
