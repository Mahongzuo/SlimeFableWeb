// Twilight can still have a bright sky while the ground is already in shade.
export function anchorShade(daylight = 1, twilight = 0, cloud = 0) {
  const sun = daylight * (1 - 0.55 * Math.abs(twilight)) * (1 - 0.45 * Math.max(0, cloud - 0.15));
  return Math.min(1, Math.max(0, 1 - sun));
}

/** Linear HDR finishes. The disc composites bloom and colour grading after this pass. */
export function finishes(T: any, accent: string, stone: string, autoExposure = false,
    stage?: { anchorLighting?: string; G?: Record<string, unknown> }) {
  // The atlas uses a fixed film exposure. It doesn't lift shaded midtones like the island camera.
  const darkScale = autoExposure ? 1 : 1.85;
  const u = {
    clock: { value: 0 },
    power: { value: 1 },
    flare: { value: 0 },
    night: { value: 0 },
    accent: { value: new T.Color(accent) },
    stone: { value: new T.Color(stone) },
  };
  const vertex = `
 varying vec3 P,N,W;
 void main(){P=position;W=(modelMatrix*vec4(position,1.)).xyz;
 N=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
 gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`;
  const patterns = `
 uniform vec3 accent,stone;
 float anchorHash(vec3 p){p=fract(p*.3183099+vec3(.13,.31,.57));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float anchorNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(anchorHash(i),anchorHash(i+vec3(1,0,0)),f.x),mix(anchorHash(i+vec3(0,1,0)),anchorHash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(anchorHash(i+vec3(0,0,1)),anchorHash(i+vec3(1,0,1)),f.x),mix(anchorHash(i+vec3(0,1,1)),anchorHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
 float band(float x,float w){return exp(-x*x/(w*w));}
 `;
  const common = patterns + `
 varying vec3 P,N,W;uniform float clock,power,flare,night;
 void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-W),r=reflect(-v,n);
 float f=pow(max(0.,1.-abs(dot(n,v))),3.);
 float grain=anchorNoise(P*145.),cloud=anchorNoise(P*3.)+.45*anchorNoise(P*11.)+.13*anchorNoise(P*35.);
 float strip=band(r.y+.16+.27*r.x,.085)+.8*band(r.x-.22*r.z-.45,.14)+.45*band(r.y-.67,.23);
 float spec=pow(max(0.,dot(r,normalize(vec3(.55,.73,.39)))),58.);
 vec3 ice=vec3(.035,.82,1.0),tint=mix(ice,accent,.44),col;
 `;
  function emission(dayPeak: number, nightPeak: number, code: string) {
    return new T.ShaderMaterial({
      uniforms: u,
      vertexShader: vertex,
      // Roll off the brightest channel before bloom, preserving the RGB ratios of each facet.
      fragmentShader: common + code + `
        float shade=smoothstep(0.,.81,night);
        vec3 rgb=max(col,vec3(0.))*mix(.84,${(0.19 * darkScale).toFixed(3)},shade);
        float peak=max(max(rgb.r,rgb.g),rgb.b);
        float limit=mix(${dayPeak.toFixed(3)},${(nightPeak * darkScale).toFixed(3)},shade);
        float knee=limit*.55;
        float excess=max(peak-knee,0.);
        float mapped=min(peak,knee)+excess/(1.+excess/(limit-knee));
        gl_FragColor=vec4(rgb*(mapped/max(peak,.00001)),1.);
      }`,
    });
  }
  // Only the pigment is procedural. The world owns sunlight, shadowing,
  // reflections and indirect light, including the fallback distance meshes.
  function surface(name: string, rough: number, metal: number, pigment: string) {
    const paint = patterns + `
      vec3 pigment(vec3 P) {
        float grain=anchorNoise(P*145.);
        float cloud=anchorNoise(P*3.)+.45*anchorNoise(P*11.)+.13*anchorNoise(P*35.);
        ${pigment}
      }`;
    if (stage?.anchorLighting) {
      // Share live uniform references. The atlas uses its own cascades and
      // terrain horizon, separate from Three's directional light shadows.
      return new T.ShaderMaterial({
        name,
        uniforms: { ...stage.G, ...u },
        vertexShader: vertex,
        fragmentShader: stage.anchorLighting + paint + `
          varying vec3 P,N,W;
          void main() {
            vec3 n=normalize(N),v=normalize(cameraPosition-W);
            float visibility=sunShadow(W,n);
            vec3 rgb=shadeSurface(W,n,v,pigment(P),${rough.toFixed(2)},${metal.toFixed(2)},.86,visibility);
            gl_FragColor=vec4(applyFog(rgb,W),1.);
          }`,
      });
    }
    // Islands render in Three's physical lighting and PMREM environment.
    const mat = new T.MeshStandardMaterial({ name, roughness: rough, metalness: metal });
    mat.uniforms = u;
    mat.customProgramCacheKey = () => 'anchor-' + name;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, mat.uniforms);
      shader.vertexShader = 'varying vec3 anchorPos;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nanchorPos=position;');
      shader.fragmentShader = paint + '\nvarying vec3 anchorPos;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=pigment(anchorPos);');
    };
    return mat;
  }
  const gold = surface('gold', .29, .78, `
    return vec3(.84,.45,.105)*(.88+.12*grain);`);
  const ivory = surface('ivory', .52, .02, `
    float vein=1.-smoothstep(.0,.052,abs(sin(P.y*6.+P.x*2.+cloud*6.)));
    return mix(vec3(.53,.45,.33),vec3(.79,.74,.64),cloud*.66+grain*.08)*(1.-.21*vein);`);
  const enamel = surface('enamel', .32, .21, `
    float angle=atan(P.z,P.x),h=(P.y-.67)*8.;
    float phase=angle*12.,petal=abs(sin(phase))*.83-.43;
    float scroll=band(h-petal,.057)+band(h+petal*.7,.04);
    float key=band(abs(h)-.36*sign(sin(phase)),.055)+band(sin(phase),.053)*step(abs(h),.36);
    float motif=mix(scroll,key,step(.6,accent.r))*step(.53,P.y)*step(P.y,.81);
    return mix(stone*.8+vec3(.008,.018,.043)+accent*.035*cloud+grain*.008,
               vec3(.67,.38,.085),min(1.,motif));`);
  const rune = emission(2.25, 0.56, 'col=mix(vec3(.12,.16,.19),tint*(2.1+1.4*f+flare*3.)+vec3(.15,.24,.28),power);');
  const gem = emission(2.65, 0.68, `
 vec3 q=P+refract(-v,n,.68)*.47;
 float facet=fract(dot(floor(n*17.),vec3(.172,.357,.673)));
 float wave=sin(4.*q.y+q.x*2.+clock*.85+cloud*1.4);
 float fold=abs(fract(q.y*.68+q.x*.85+q.z*.5+facet*.42)-.5);
 float seam=1.-smoothstep(.0,.026,fold);
 float core=exp(-5.*dot(q.xz,q.xz))*band(q.y,.83);
 vec3 deep=mix(vec3(.017,.045,.25),accent*.28,.32);
 vec3 mid=mix(vec3(.01,.56,.99),accent,.46);
 col=mix(deep,mid,clamp(.18+.34*wave+.64*facet+.13*r.y,0.,1.));
 col+=vec3(.08,.85,1.25)*(.46*strip+1.4*core+.38*seam)+accent*(.54*cloud*facet+.38*f);
 col+=vec3(.85,1.,1.)*(spec*3.+pow(f,2.)*1.9+pow(max(wave,0.),14.)*.31+seam*core);
 col+=vec3(.62,.94,1.)*band(q.y+.35*q.x-.65*sin(clock*.8),.027)*.62;
 col=mix(col*.14+vec3(.04,.05,.08),col*(1.15+flare*1.6),power);`);
  return { u, gold, ivory, enamel, rune, gem };
}
