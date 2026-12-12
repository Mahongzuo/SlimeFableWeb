import * as T from "three";

// Keep the GLB's hand-painted eyes, clothing patterns and colours. Both rigs
// use a single atlas, so facial fill and hair sheen use bind-space masks.
const vertex = `
  #include <common>
  #include <skinning_pars_vertex>
  varying vec2 atlasUV;
  varying vec3 restP, viewN, viewP;
  #ifdef USE_COLOR
    varying vec3 paint;
  #endif
  void main(){
    atlasUV=uv;restP=position;
    #ifdef USE_COLOR
      paint=color.rgb;
    #endif
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <defaultnormal_vertex>
    viewN=normalize(transformedNormal);
    #include <begin_vertex>
    #include <skinning_vertex>
    #include <project_vertex>
    viewP=mvPosition.xyz;
  }`;
const fragment = `
  uniform sampler2D albedo;
  uniform float hero,metal,daylight;
  uniform vec3 shadeTint,rimTint;
  varying vec2 atlasUV;
  varying vec3 restP,viewN,viewP;
  #ifdef USE_COLOR
    varying vec3 paint;
  #endif
  void main(){
    vec3 base;
    #ifdef USE_COLOR
      base=paint;
    #else
      base=texture2D(albedo,atlasUV).rgb;
    #endif
    vec3 n=normalize(viewN),v=normalize(-viewP);
    vec3 l=normalize(mat3(viewMatrix)*vec3(-.57,.79,.28));
    float ndl=dot(n,l);
    float h=restP.y/mix(1.84,1.94,hero);
    float front=smoothstep(mix(.07,.12,hero),mix(.19,.27,hero),restP.z);
    float face=front*smoothstep(.54,.63,h)*(1.-smoothstep(.79,.89,h))*(1.-smoothstep(.20,.34,abs(restP.x)));
    float eyeInk=1.-smoothstep(.04,.22,dot(base,vec3(.23,.66,.11)));
    float light=mix(ndl,.24+ndl*.25,face);
    float aa=max(.035,fwidth(light)*1.25);
    float lit=smoothstep(.12-aa,.12+aa,light);
    float mid=smoothstep(-.36-aa,-.36+aa,light);
    vec3 shade=mix(shadeTint*.79,shadeTint,mid);
    vec3 rgb=base*mix(shade,vec3(1.10,1.04,.97),lit);
    float hair=smoothstep(.67,.80,h)*(1.-face)*(1.-eyeInk)*(1.-metal);
    hair=max(hair,hero*(1.-smoothstep(-.08,.10,restP.z))*smoothstep(.28,.58,h)*smoothstep(.20,.5,base.r));
    vec3 halfV=normalize(l+v);
    float cap=dot(n,halfV);
    float band=smoothstep(.58,.63,cap)*(1.-smoothstep(.72,.78,cap));
    float strand=.76+.24*sin(restP.x*28.+restP.y*7.);
    rgb+=hair*band*strand*mix(vec3(.12,.13,.15),vec3(.21,.155,.075),hero);
    float rim=smoothstep(.64,.82,1.-max(0.,dot(n,v)))*smoothstep(-.15,.5,ndl);
    rgb+=rim*rimTint*(.45+.55*hair)*(1.-face)*(1.-eyeInk);
    rgb+=metal*vec3(.7,.73,.8)*smoothstep(.79,.84,cap);
    // Compress highlights in linear light. One gain preserves the painted hue.
    float peak=max(rgb.r,max(rgb.g,rgb.b));
    float nightGain=.65*inversesqrt(1.+2.*peak*peak);
    rgb*=mix(nightGain,1.,smoothstep(0.,1.,daylight));
    gl_FragColor=vec4(rgb,1.);
    #include <colorspace_fragment>
  }`;
const outlineVertex = `
  #include <common>
  #include <skinning_pars_vertex>
  attribute vec3 inkNormal;
  uniform float viewHeight;
  void main(){
    vec3 objectNormal=inkNormal;
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    vec3 n=normalize(normalMatrix*objectNormal);
    #include <begin_vertex>
    #include <skinning_vertex>
    #include <project_vertex>
    float distanceScale=clamp(5.0/max(.1,-mvPosition.z),.55,1.35);
    vec2 dir=n.xy/max(.28,length(n.xy));
    gl_Position.xy+=dir*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*gl_Position.w*(2.*1.48*distanceScale/viewHeight);
    gl_Position.z+=.00009*gl_Position.w;
  }`;

function smoothOutlineNormals(geometry) {
  const p = geometry.attributes.position,
    n = geometry.attributes.normal,
    sums = new Map(),
    keys = [];
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)]
      .map((v) => Math.round(v * 10000))
      .join(",");
    keys.push(key);
    let sum = sums.get(key);
    if (!sum) {
      sum = new T.Vector3();
      sums.set(key, sum);
    }
    sum.x += n.getX(i);
    sum.y += n.getY(i);
    sum.z += n.getZ(i);
  }
  for (const v of sums.values()) v.normalize();
  const data = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) sums.get(keys[i]).toArray(data, i * 3);
  geometry.setAttribute("inkNormal", new T.BufferAttribute(data, 3));
}
export function applyCharacterNPR(asset, isHero, daylight = {value: 1}) {
  const meshes = [];
  asset.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  for (const o of meshes) {
    const src = o.material,
      metal = !o.isSkinnedMesh;
    o.material = new T.ShaderMaterial({
      name: isHero ? "Phoebe · 蜜金赛璐璐" : "守钟者 · 暖灰赛璐璐",
      uniforms: {
        albedo: { value: src.map },
        daylight,
        hero: { value: Number(isHero) },
        metal: { value: Number(metal) },
        shadeTint: {
          value: isHero
            ? new T.Vector3(0.68, 0.56, 0.66)
            : new T.Vector3(0.64, 0.59, 0.73),
        },
        rimTint: {
          value: isHero
            ? new T.Vector3(0.21, 0.16, 0.08)
            : new T.Vector3(0.17, 0.19, 0.24),
        },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: src.side,
      vertexColors: !!o.geometry.attributes.color,
      toneMapped: false,
    });
    if (metal) continue;
    if (!o.geometry.attributes.inkNormal) smoothOutlineNormals(o.geometry);
    const outline = new T.SkinnedMesh(
      o.geometry,
      new T.ShaderMaterial({
        name: "蒙皮轮廓线",
        side: T.BackSide,
        uniforms: {
          viewHeight: { value: innerHeight },
          ink: { value: new T.Color(isHero ? 0x50404a : 0x473a43) },
        },
        vertexShader: outlineVertex,
        fragmentShader: `uniform vec3 ink;void main(){gl_FragColor=vec4(ink,1.);
      #include <colorspace_fragment>
      }`,
        toneMapped: false,
      }),
    );
    outline.name = o.name + "_ink";
    outline.bind(o.skeleton, o.bindMatrix);
    outline.bindMode = o.bindMode;
    outline.frustumCulled = false;
    outline.renderOrder = 1;
    o.add(outline);
    outline.onBeforeRender = (renderer) => {
      outline.material.uniforms.viewHeight.value =
        renderer.domElement.height / renderer.getPixelRatio();
    };
  }
}
