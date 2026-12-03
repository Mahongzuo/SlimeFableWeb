import * as T from "three";

const dummy=new T.Object3D(), tint=new T.Color();
export function batch(scene,geometry,material,capacity,shadows=false) {
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.castShadow=shadows;mesh.receiveShadow=shadows;
  mesh.count=0;scene.add(mesh);
  return {
    mesh,capacity,
    put(x,y,z,rx,ry,rz,sx,sy,sz,color) {
      if(mesh.count>=capacity || Math.min(sx,sy,sz)<=.0001)return -1;
      const i=mesh.count++;
      dummy.position.set(x,y+scene.userData.elevation(x,z),z);dummy.rotation.set(rx,ry,rz,"YXZ");dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      if(color!==undefined)mesh.setColorAt(i,tint.set(color));
      return i;
    },
    begin(){mesh.count=0;},
    finish(){mesh.visible=mesh.count>0;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
  };
}

export function billboards(scene,atlas,smoke,capacity) {
  const geom=new T.PlaneGeometry(1,1);
  const data=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  geom.setAttribute("style",data);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:smoke?T.NormalBlending:T.AdditiveBlending,
    uniforms:{atlas:{value:atlas}},
    vertexShader:`attribute vec4 style;varying vec2 v;varying vec3 ink;varying vec4 param;varying float worldHeight;
      void main(){v=uv;param=style;ink=instanceColor;
      vec4 p=modelViewMatrix*instanceMatrix[3];vec2 q=position.xy;
      float c=cos(style.z),s=sin(style.z);
      vec2 offset=mat2(c,s,-s,c)*(q*vec2(instanceMatrix[0].x,instanceMatrix[1].y));
      p.xy+=offset;worldHeight=instanceMatrix[3].y+dot(offset,viewMatrix[1].xy);
      gl_Position=projectionMatrix*p;}`,
    fragmentShader: smoke ? `uniform sampler2D atlas;varying vec2 v;varying vec3 ink;varying vec4 param;varying float worldHeight;
      vec4 tile(float f){vec2 i=vec2(mod(f,4.),3.-floor(f/4.));return texture2D(atlas,(i+clamp(v,.004,.996))*.25);}
      void main(){float f=clamp(param.x,0.,14.99);vec4 cloud=mix(tile(floor(f)),tile(floor(f)+1.),fract(f));
      float a=cloud.a*param.y*smoothstep(0.,.14,min(min(v.x,1.-v.x),min(v.y,1.-v.y)))*smoothstep(.015,.30,worldHeight);
      if(a<.009)discard;
      float light=dot(cloud.rgb,vec3(.27,.51,.22));vec3 color=ink*(.18+light*1.8)+vec3(.37,.52,.63)*pow(light,4.)*param.w;
      gl_FragColor=vec4(color,a);
      #include <colorspace_fragment>
      }` : `varying vec2 v;varying vec3 ink;varying vec4 param;
      void main(){vec2 q=(v-.5)*2.;float r=length(q);float ray=exp(-abs(q.x)*56.)*exp(-abs(q.y)*5.)+exp(-abs(q.y)*66.)*exp(-abs(q.x)*4.);
      float a=(exp(-r*r*17.)*.45+exp(-r*19.)+ray*param.w)*param.y*(1.-smoothstep(.8,1.,r));if(a<.008)discard;
      gl_FragColor=vec4(ink,a);
      #include <colorspace_fragment>
      }`
  });
  const pool=batch(scene,geom,mat,capacity);pool.mesh.renderOrder=smoke?5:8;
  // Always allocate the attribute before compilation, including when a pool is empty.
  pool.mesh.setColorAt(0,new T.Color(1,1,1));
  return Object.assign(pool,{
    puff(x,y,z,width,height,angle,color,frame,alpha,shine=1){
      if(alpha<.008)return;
      const i=pool.put(x,y,z,0,0,0,width,height,1,color);
      if(i>=0)data.setXYZW(i,frame,alpha,angle,shine);
      data.needsUpdate=true;
    }
  });
}

export function groundMarks(scene,cracks) {
  const geo=new T.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
  const params=new T.InstancedBufferAttribute(new Float32Array(160*3),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("mark",params);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,
    uniforms:{cracks:{value:cracks}},
    vertexShader:`attribute vec3 mark;varying vec2 st;varying vec3 p,c;
    void main(){p=mark;st=uv;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D cracks;varying vec2 st;varying vec3 p,c;
    void main(){vec2 q=st*2.-1.;float r=length(q),a=atan(q.y,q.x);float branch=texture2D(cracks,st*1.6).r;
      float edge=1.-smoothstep(.75,1.,r);float radial=pow(.5+.5*cos(a*8.+r*13.+sin(a*3.)*2.),17.);
      float alpha=edge*(.28+.58*branch+.38*radial)*(1.-r*.55);
      if(p.x> .5 && p.x<1.5){float end=sin(st.y*3.14159);float d=abs(q.x+.1*sin(q.y*13.));
        alpha=end*(.92*exp(-d*15.)+.35*exp(-d*3.));}
      if(p.x>1.5){alpha=edge*exp(-r*r*4.);}
      if(alpha*p.y<.009)discard;
      gl_FragColor=vec4(c*(.65+.55*branch+.24*radial),clamp(alpha*p.y,0.,1.));
      #include <colorspace_fragment>
    }`});
  const pool=batch(scene,geo,mat,160);pool.mesh.renderOrder=3;pool.mesh.setColorAt(0,new T.Color());
  pool.stamp=(x,z,yaw,w,l,color,kind,alpha)=>{
    const i=pool.put(x,.045,z,0,yaw,0,w,1,l,color);if(i>=0){params.setXYZ(i,kind,alpha,0);params.needsUpdate=true;}
  };
  return pool;
}
