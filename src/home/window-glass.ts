import * as T from 'three';

/** Thin glazing uses the Home sky environment and a small grazing-angle reflection. */
export function tuneWindowGlass(material:T.MeshStandardMaterial,opacity:number){
  material.name='Home window glass';
  material.transparent=true;
  material.opacity=opacity;
  material.depthWrite=false;
  material.forceSinglePass=true;
  material.roughness=.14;
  material.metalness=.055;
  material.envMapIntensity=1.45;
  material.userData.homeGlass=true;
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 windowView=normalize(vViewPosition);
      float paneFresnel=pow(1.-clamp(abs(dot(windowView,normal)),0.,1.),3.);
      vec3 skyRay=inverseTransformDirection(reflect(-windowView,normal),viewMatrix);
      vec3 reflectedSky=mix(vec3(.15,.24,.28),vec3(.52,.71,.82),smoothstep(-.11,.45,skyRay.y));
      outgoingLight += reflectedSky*(.11+.27*paneFresnel);
      diffuseColor.a += (1.-diffuseColor.a)*paneFresnel*.43;
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=> 'home-sky-window-glass';
  material.needsUpdate=true;
  return material;
}

export function createWindowGlass(color=0xa0c7ca,opacity=.43,vertexColors=false){
  return tuneWindowGlass(new T.MeshStandardMaterial({color,vertexColors}),opacity);
}

/** The same blue palette swatch marks rectangular window panes and octagonal inserts. */
export function takeCottagePanes(geometry:T.BufferGeometry){
  const uv=geometry.getAttribute('uv');
  if(!uv)return null;
  const index=geometry.getIndex(),panes:number[]=[],solid:number[]=[];
  const count=index?.count??uv.count;
  const glass=(i:number)=>Math.floor(uv.getX(i)*8)===1&&Math.floor(uv.getY(i)*8)===4;
  for(let i=0;i<count;i+=3){
    const a=index?.getX(i)??i,b=index?.getX(i+1)??i+1,c=index?.getX(i+2)??i+2;
    (glass(a)&&glass(b)&&glass(c)?panes:solid).push(a,b,c);
  }
  if(!panes.length)return null;
  const paneGeometry=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(geometry.attributes))paneGeometry.setAttribute(name,attribute);
  paneGeometry.setIndex(panes);
  geometry.setIndex(solid);
  return paneGeometry;
}
