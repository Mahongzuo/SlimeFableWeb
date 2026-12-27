import {homeSurfaceMaterial} from '../home/architecture-surfaces';
import {MeshBuilder, toGeometry} from '../home/procgen/mesh-builder';
import {L} from '../i18n/locale';
import type {Box} from '../slime/types';
import type {ZoneContext} from './types';
import {paintedSign, paperKite} from './park-art';

const dark = 0x643520, wood = 0xad6334, brass = 0xf0b959, red = 0xbf3021, jade = 0x166c69, cream = 0xffe3a1;
const half = Math.PI/2;
type Shape = 'wood'|'paint'|'sphere'|'ring'|'rod'|'glaze';

/** One instance batch per finish and profile. Solids use separate simple boxes. */
export function craftParts(T: any, parent: any, prefix: string) {
  const b = new MeshBuilder(32);
  b.box(-.5,-.5,-.5,.5,.5,.5,.055);
  const block = toGeometry(b.build());
  const rows = new Map<Shape, {matrix:any; color:number}[]>();
  const node = new T.Object3D();
  function put(shape: Shape, color:number, x:number, y:number, z:number,
               w:number, h:number, d:number, rx=0, ry=0, rz=0) {
    node.position.set(x,y,z); node.scale.set(w,h,d); node.rotation.set(rx,ry,rz); node.updateMatrix();
    if (!rows.has(shape)) rows.set(shape, []);
    rows.get(shape)!.push({matrix:node.matrix.clone(),color});
  }
  function finish() {
    for (const [shape, parts] of rows) {
      const geo = shape==='rod' ? new T.CylinderGeometry(1,1,1,16)
        : shape==='ring' ? new T.TorusGeometry(1,.09,7,28)
        : shape==='sphere'||shape==='glaze' ? new T.SphereGeometry(1,16,12) : block;
      const mat = shape==='wood' ? homeSurfaceMaterial('timber',0xffffff,{mapping:'face'})
        : new T.MeshStandardMaterial({roughness:shape==='glaze'?.17:.62});
      const m = new T.InstancedMesh(geo,mat,parts.length);
      m.name = prefix+'-'+shape; m.userData.skipHeightBake=true;
      const tint = new T.Color();
      parts.forEach(({matrix,color},i)=>{
        m.setMatrixAt(i,matrix); m.setColorAt(i,tint.setHex(color).multiplyScalar(.97+.015*(i%5)));
      });
      m.castShadow=m.receiveShadow=true; parent.add(m);
    }
  }
  return {put,finish};
}

// A continuous barrel roof with a scalloped skirt at each end. Each canvas panel
// shares its seam with its neighbour, with the piping woven into the texture.
function canopy(T:any, width:number, berry:boolean) {
  const n = berry ? 7 : 9, span = width/n;
  const canvas = document.createElement('canvas'); canvas.width=128; canvas.height=256;
  const c=canvas.getContext('2d')!;
  c.fillStyle=berry?'#b52e21':'#146265'; c.fillRect(0,0,128,256);
  c.fillStyle=berry?'#d54427':'#20807b'; c.fillRect(6,0,116,256);
  c.fillStyle='#ffc973'; c.fillRect(9,0,3,256); c.fillRect(116,0,3,256);
  const map=new T.CanvasTexture(canvas); map.colorSpace=T.SRGBColorSpace;
  map.wrapS=T.RepeatWrapping; map.repeat.x=n; map.anisotropy=4;
  const geo=new T.PlaneGeometry(width,1.6,n*6,24), p=geo.attributes.position;
  for(let i=0;i<p.count;i++) {
    const z=p.getY(i);
    p.setXYZ(i,p.getX(i),2.79+.31*(1-(z/.8)**2),z);
  }
  geo.computeVertexNormals();
  const roof=new T.Mesh(geo,new T.MeshStandardMaterial({map,side:T.DoubleSide}));
  roof.name='market-awning'; roof.castShadow=roof.receiveShadow=true;
  const skirt=new T.Shape();
  skirt.moveTo(-span/2,0); skirt.lineTo(span/2,0); skirt.lineTo(span/2,-.064);
  skirt.quadraticCurveTo(0,-.27,-span/2,-.064); skirt.closePath();
  const edge=new T.InstancedMesh(new T.ExtrudeGeometry(skirt,{depth:.026,bevelEnabled:false,curveSegments:10}),
    new T.MeshStandardMaterial(),n*2);
  for(let i=0;i<n*2;i++) {
    edge.setMatrixAt(i,new T.Matrix4().makeTranslation((i%n-(n-1)/2)*span,2.79,i<n?-.81:.784));
    edge.setColorAt(i,new T.Color(i%n%2?cream:berry?red:jade));
  }
  edge.castShadow=true; roof.add(edge);
  return roof;
}

export function market(z:ZoneContext, root:any, boxes:Box[]) {
  const {T}=z;
  const art = new T.Group(); art.name='park-market'; art.userData.skipHeightBake=true; root.add(art);
  const {put,finish}=craftParts(T,art,'market');
  const kiteY=z.ground(-1,48), cartY=z.ground(12,40);
  const kites:any[]=[];
  for (const berry of [false,true]) {
    const x=berry?12:-1, y=berry?cartY:kiteY, zz=berry?40:48;
    const w=berry?2.08:2.96, color=berry?red:jade, r=w/2-.14;
    const local=(shape:Shape,c:number,dx:number,h:number,dz:number,a:number,b:number,d:number,rx=0,ry=0,rz=0)=>
      put(shape,c,x+dx,y+h,zz+dz,a,b,d,rx,ry,rz);
    function solid(name:string,dx:number,h:number,dz:number,a:number,b:number,d:number) {
      boxes.push({name:'park-stall-'+name+'-'+x,min:[x+dx-a/2,y+h-b/2,zz+dz-d/2],
        max:[x+dx+a/2,y+h+b/2,zz+dz+d/2],camera:true});
    }
    const roof=canopy(T,w+.36,berry); roof.position.set(x,y,zz); art.add(roof);
    solid('roof',0,2.94,0,w+.36,.32,1.6);
    solid('counter',0,.61,0,w,.78,1);
    for (let i=0;i<4;i++) local('wood',i%2?0xc7834c:0xb57643,0,.94,(i-1.5)*.25,w,.12,.247);
    local('wood',dark,0,.8,0,w-.09,.16,.96);
    local('paint',color,0,.525,0,w-.27,.39,.84);
    local('wood',dark,0,.285,0,w-.15,.09,.91);
    for (const s of [-1,1]) {
      const sx=s*r, floor=Math.min(0,z.ground(x+sx,zz)-y)-.08;
      local('wood',wood,sx,(.88+floor)/2,0,.16,.88-floor,.76);
      local('wood',dark,sx,1.92,.28,.12,1.84,.13);
      solid('post'+s,sx,1.9,.28,.13,1.8,.14);
      solid('leg'+s,sx,.12,0,.16,.24,.76);
      local('wood',wood,sx,2.735,0,.14,.12,1.52);
      local('wood',wood,sx,2.56,.04,.08,.64,.08,.88);
      for (const h of [1.07,2.32,2.66]) local('paint',brass,sx,h,.28,.144,.058,.15);
      for(const h of [.378,.678,.812]) local('paint',brass,0,h,s*(h>.7?.483:.424),w-.32,.023,.018);
      for (let i=-2;i<=2;i++) {
        const xx=i*(w-.57)/5;
        local('paint',brass,xx,.53,s*.43,.13,.13,.024,0,0,.785);
        local('paint',dark,xx,.53,s*.45,.078,.078,.019,0,0,.785);
      }
      // Ribbed silk lanterns, brass caps, suspension and tassel.
      const lx=s*(r+.05);
      local('rod',brass,lx,2.61,-.52,.012,.29,.012);
      local('sphere',berry?0xffaf38:0xe34422,lx,2.27,-.52,.145,.198,.145);
      for(let i=-2;i<=2;i++){
        const rad=.145*Math.sqrt(1-(i*.052/.198)**2);
        local('ring',berry?0xf1832a:0xb93118,lx,2.27+i*.052,-.52,rad,rad,.055,half);
      }
      for(const h of [2.08,2.46]) local('rod',dark,lx,h,-.52,.081,.046,.081);
      local('rod',brass,lx,1.96,-.52,.023,.19,.023);
      local('sphere',red,lx,2.025,-.52,.043,.043,.043);
      if(berry) {
        const wx=s*(w/2+.04), wy=z.ground(x+wx,zz)-y+.37;
        local('ring',0x43332c,wx,wy,0,.34,.34,.56,0,half);
        local('ring',wood,wx,wy,0,.296,.296,.46,0,half);
        for(let i=0;i<6;i++)local('wood',wood,wx,wy,0,.058,.56,.035,i*Math.PI/6);
        local('rod',brass,wx,wy,0,.083,.28,.083,0,0,half);
        solid('wheel'+s,wx,wy,0,.12,.7,.7);
        local('wood',wood,sx,.84,.99,.09,.09,1.12);
        local('rod',dark,sx,.84,1.51,.065,.26,.065,half);
      }
    }
    const width=w-.72;
    local('wood',dark,0,2.754,-.7,w,.084,.087);
    local('wood',dark,0,2.411,-.70,width+.08,.49,.12);
    local('wood',dark,0,2.86,.28,w,.12,.16);
    local('wood',wood,0,2.977,0,w+.12,.116,.104);
    for(const s of [-1,1])local('rod',brass,s*width*.36,2.687,-.70,.016,.16,.016);
    const map=paintedSign(T,berry?'冰糖葫芦':L('纸 鸢 坊','Kite House'),width/.423,berry?'berry':'jade');
    const face=new T.MeshStandardMaterial({map});
    const plane=new T.PlaneGeometry(width,.423);
    for(const s of [-1,1]){
      const label=new T.Mesh(plane,face); label.name='park-stall-sign-fx';
      label.position.set(x,y+2.411,zz-.70+s*.068); label.rotation.y=s<0?Math.PI:0; art.add(label);
    }
  }
  const colors=[['#192f55','#39c7c6','#f07441'],['#711f33','#ff6837','#ffc246'],['#30265e','#ab85ed','#65e5ce']];
  for (let i=0;i<3;i++) {
    const x=-1+(i-1)*.84;
    const kite=paperKite(T,colors[i]); kite.position.set(x,kiteY+(i===1?1.79:1.7),48.15);
    kite.scale.setScalar(i===1?.91:.78); kite.rotation.z=(i-1)*.15; art.add(kite); kites.push(kite);
    put('rod',brass,x,kiteY+2.377,48.15,.009,1.075,.009);
    // Wound reels with turned bamboo cheeks and a crank.
    put('rod',[jade,red,0x8456a2][i],x,kiteY+1.13,47.8,.094,.26,.094,0,0,half);
    for(const s of [-1,1]) put('rod',0xd89b52,x+s*.147,kiteY+1.13,47.8,.133,.034,.133,0,0,half);
    put('rod',dark,x+.19,kiteY+1.19,47.8,.022,.075,.022,0,0,half);
  }
  // A bound straw sheaf, fanned skewers and highlights on the sugar shell.
  put('rod',0xe5aa51,12,cartY+1.23,40,.29,.46,.29);
  for(let k=0;k<24;k++){
    const a=k*Math.PI/12;
    put('rod',k%2?0xd39438:0xf4c570,12+.29*Math.cos(a),cartY+1.23,40+.29*Math.sin(a),.032,.456,.032);
  }
  for(const h of [1.09,1.36,1.415])put('ring',red,12,cartY+h,40,.32,.32,.3,half);
  for (let i=-4;i<=4;i++) {
    const a=i*.133, dz=i%2===0?-.115:.105, h=i%2===0?1.35:1.42;
    const stem=(len:number)=>12+i*.05+len*Math.sin(a);
    put('rod',0xffd68a,stem(.37),cartY+h+.37*Math.cos(a),40+dz,.012,.83,.012,0,0,-a);
    for(let k=0;k<4;k++) {
      const len=.191+k*.157, y=cartY+h+len*Math.cos(a), x=stem(len);
      put('glaze',k%2?0xd91e14:0xf13212,x,y,40+dz,.084,.081,.084);
      put('sphere',0xffdd95,x+.032,y+.034,40+dz-.067,.016,.021,.009,0,-.33,.38);
    }
  }
  for (const s of [-1,1]){
    put('rod',0xf5e3bb,12+s*.73,cartY+1.08,39.78,.142,.16,.142);
    put('ring',red,12+s*.73,cartY+1.13,39.78,.142,.142,.13,half);
    for(let i=0;i<4;i++)put('glaze',s===1?0xe33416:0xffa21d,12+s*.73+Math.cos(i*1.57)*.074,cartY+1.18,39.78+Math.sin(i*1.57)*.074,.062,.062,.062);
  }
  finish();
  return {kites, kiteY, cartY};
}
