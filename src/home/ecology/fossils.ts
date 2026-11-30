import * as T from 'three';

/** Small original meshes for taxa whose inexpensive source assets were fossil casts. +Z is forward. */
export function makeFossilAnimal(id:string) {
  const root=new T.Group();
  const sphere=new T.SphereGeometry(1,12,8);
  const materials=new Map<number,T.MeshStandardMaterial>();
  const moves:((t:number)=>void)[]=[];
  function shape(parent:T.Object3D,color:number,x:number,y:number,z:number,sx:number,sy:number,sz:number) {
    let material=materials.get(color);
    if(!material){material=new T.MeshStandardMaterial({color,roughness:.67});materials.set(color,material);}
    const mesh=new T.Mesh(sphere,material);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);
    return mesh;
  }
  const eye=(p:T.Object3D,x:number,y:number,z:number)=>shape(p,0x201713,x,y,z,.026,.024,.028);
  if(id==='ammonite'){
    const shell=new T.Group();root.add(shell);
    for(let i=0;i<32;i++){
      const a=i*.39,r=.018+i*.0082,w=.025+i*.0029;
      const rib=shape(shell,i%4===0?0xf3bc79:0xbf724b,0,Math.sin(a)*r,Math.cos(a)*r,w*.73,w,w*.62);
      rib.rotation.x=-a;
    }
    const head=new T.Group();head.position.set(0,-.09,.31);root.add(head);
    shape(head,0xbe6f50,0,0,.073,.095,.08,.16);
    for(const side of [-1,1]){
      eye(head,side*.068,.042,.132);
      for(let i=0;i<5;i++){
        const arm=shape(head,0xd78359,side*(.034+i*.022),-.04,.19-i*.014,.017,.016,.105);
        moves.push(t=>{arm.rotation.y=side*(.24+i*.13)+.32*Math.sin(t*5+i*.54);arm.rotation.x=.28*Math.sin(t*6-i);});
      }
    }
  }else if(id==='trilobite'){
    shape(root,0x7b7953,0,.065,.14,.18,.073,.14);
    for(let i=0;i<9;i++){
      const z=.116-i*.034,w=.155*(1-i*.067);
      shape(root,i%2===0?0x978262:0xb29a71,0,.051,z,w,.044,.028);
      shape(root,0x8f8056,0,.073,z,w*.37,.037,.027);
      for(const s of [-1,1]){
        const leg=shape(root,0x6c4c3a,s*w*.86,.027,z,.061,.012,.014);
        moves.push(t=>{leg.rotation.y=s*(.32+.45*Math.sin(t*8-i*.73));});
      }
    }
    for(const s of [-1,1]) eye(root,s*.094,.111,.188);
  }else if(id==='anomalocaris'){
    shape(root,0x844c4c,0,0,.18,.085,.058,.12);
    for(let i=0;i<10;i++){
      const z=.12-i*.047,w=.085*(1-i*.057);
      shape(root,0xc2785d,0,0,z,w,.048*(1-i*.06),.033);
      for(const s of [-1,1]){
        const fin=shape(root,0xea936b,s*w*.93,-.014,z,.098*(1-i*.058),.011,.037);
        moves.push(t=>{fin.rotation.z=s*.61*Math.sin(t*6-i*.63);});
      }
    }
    for(const s of [-1,1]){
      shape(root,0xd9936a,s*.088,.028,.207,.058,.017,.017).rotation.z=s*.2;
      eye(root,s*.135,.042,.213);
      for(let i=0;i<5;i++){
        const claw=shape(root,0xcd8b62,s*(.037+i*.009),-.055-i*.017,.259+i*.021,.018,.023,.034);
        moves.push(t=>{claw.rotation.x=.36+i*.13+.23*Math.sin(t*4-i*.45);});
      }
      shape(root,0x9a524d,s*.045,0,-.35,.07,.012,.083).rotation.y=s*.4;
    }
  }else{
    shape(root,0x927047,0,.09,.245,.19,.086,.15);
    for(let i=0;i<9;i++){
      const z=.13-i*.052,w=.16*(1-i*.079);
      shape(root,i%2===0?0xad8859:0x957248,0,.079,z,w,.066*(1-i*.06),.039);
      for(const s of [-1,1])if(i<5){
        const leg=shape(root,i===4?0xcc9b58:0xb58955,s*(w+.04),.035,z,.105,.019,i===4?.046:.019);
        moves.push(t=>{leg.rotation.y=s*(.41+.44*Math.sin(t*7-i*.81));leg.rotation.z=s*.16*Math.sin(t*7-i);});
      }
    }
    shape(root,0x76583d,0,.062,-.395,.029,.017,.136);
    for(const s of [-1,1]){
      eye(root,s*.084,.147,.304);
      shape(root,0xad8859,s*.091,.063,.39,.025,.022,.093).rotation.y=s*.27;
    }
  }
  return {root,update:(time:number)=>{for(const move of moves)move(time);},
    dispose:()=>{sphere.dispose();for(const material of materials.values())material.dispose();}};
}
