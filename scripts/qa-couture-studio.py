import base64
looks=[list(map(int,t.split('/'))) for t in re.findall(r'\b\d+/\d+/\d+/\d+/\d+\b',Path('src/world-atlas/models/wardrobe.ts').read_text('utf8'))]
assert len(looks)==120
types=e("""looks=>{
const T=st.T,m=w.models;
draw({p:[1350,10,0],l:[1380,4,0],w:1,t:20});
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.01,200);
const floor=new T.Mesh(new T.PlaneGeometry(300,300),new T.ShadowMaterial({opacity:.23}));
floor.rotation.x=-Math.PI*.5;floor.receiveShadow=true;
const key=new T.DirectionalLight(0xfff4de,2.23),fill=new T.HemisphereLight(0xf5faff,0xffddce,1.77),side=new T.DirectionalLight(0xbbdfff,2.3);
key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.009;
key.position.set(6,8,-4);side.position.set(-3,4,4);
scene.add(floor,key,side,fill);
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.64,side:T.DoubleSide});
window.photo=(kind,i,view)=>{
const person=!kind,close=view>=3;
const seed=8173+i*68213;i=(i*17)%120;
let g=person?m.person(i%2||(looks[i][1]>=12&&looks[i][1]<20)?'woman':'man',seed,undefined,'',i):m.preview(kind,i+12);
const mesh=new T.Mesh(g,mat);mesh.castShadow=true;mesh.receiveShadow=true;
scene.add(mesh);
g.computeBoundingBox();const box=g.boundingBox,L=box.max.x-box.min.x,H=box.max.y-box.min.y,W=box.max.z-box.min.z;
const focus=new T.Vector3(0,H*.5,0);
const az=person?[.16,1.54,3.46,.36,-.52][view]:[.935,3.96,.89,-1.35][view];
let scale=person?H*2.06:Math.max(L*1.56,H*2.48);
if(person&&view===3){scale=1.09;focus.y=H-.205;}
if(person&&view===4){
 const pos=g.attributes.position,a=g.attributes.aColor;
 for(let j=0;j<a.count;j++){
 const b=a.getW(j);
 if(b<2||b>9)continue;
 const angle=[0,0,-.42,-.42,.41,.41,.38,.38,-.43,-.43][b],y=b<6?1.39:.92;
 const v=new T.Vector3().fromBufferAttribute(pos,j);v.y-=y;v.applyAxisAngle(new T.Vector3(0,0,1),angle);v.y+=y;
 pos.setXYZ(j,v.x,v.y,v.z)
 }
}
if(!person&&view===2){const a=g.attributes.axle;for(let j=0;j<a.count;j++)if(a.getW(j)>0&&a.getZ(j)>=0&&a.getX(j)>0){focus.set(a.getX(j),a.getY(j),a.getZ(j));scale=a.getW(j)*5.9;break}}
if(!person&&view===3){focus.set(box.max.x*.34,H*.715,-W*.3);scale=Math.min(L*1.05,3.15)}
camera.position.copy(focus).addScaledVector(new T.Vector3(Math.cos(az),person?.075:view===3?.06:.284,Math.sin(az)).normalize(),scale);
camera.lookAt(focus);
scene.background=new T.Color(person?0xe8e4de:0xdce7ef);
renderer.setSize(person?550:960,person?760:590);camera.aspect=renderer.domElement.width/renderer.domElement.height;camera.updateProjectionMatrix();
renderer.render(scene,camera);scene.remove(mesh);g.dispose();
return renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1]
};
window.audit=()=>[...m.types,'man','woman'].map((k,i)=>[k,...[0,1,2,3].map(l=>{
 const g=i<m.types.length?m.preview(k,i,l):m.person(k,i,undefined,'',i,l);
 const n=g.index.count/3;
 if(!g.attributes.position.array.every(Number.isFinite))throw Error(k);
 g.dispose();return n})]);
return m.types
}""",looks)
result=e("audit()")
print(result,flush=True)
(out/'triangles.json').write_text(json.dumps(result))
for person in [True,False]:
 for i,kind in enumerate([None]*120 if person else types):
  for j in range(5 if person else 4):
   data=e('args=>photo(...args)',[kind,i,j])
   (out/f'studio-{kind or i}-{j}.jpg').write_bytes(base64.b64decode(data))

