/** Linear HDR finishes. The disc composites bloom and colour grading after this pass. */
export function finishes(T: any, accent: string, stone: string) {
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
  const common = `
 varying vec3 P,N,W;uniform float clock,power,flare,night;uniform vec3 accent,stone;
 float hash(vec3 p){p=fract(p*.3183099+vec3(.13,.31,.57));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
 float band(float x,float w){return exp(-x*x/(w*w));}
 void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-W),r=reflect(-v,n);
 float f=pow(1.-abs(dot(n,v)),3.),sun=max(0.,dot(n,normalize(vec3(.48,.84,.28))));
 float light=(.44+.44*n.y+.85*sun)*(1.-.65*night);
 float grain=noise(P*145.),cloud=noise(P*3.)+.45*noise(P*11.)+.13*noise(P*35.);
 float strip=band(r.y+.16+.27*r.x,.085)+.8*band(r.x-.22*r.z-.45,.14)+.45*band(r.y-.67,.23);
 float spec=pow(max(0.,dot(r,normalize(vec3(.55,.73,.39)))),58.);
 vec3 ice=vec3(.035,.82,1.0),tint=mix(ice,accent,.44),col;
 `;
  function material(code: string) {
    return new T.ShaderMaterial({
      uniforms: u,
      vertexShader: vertex,
      fragmentShader: common + code + 'gl_FragColor=vec4(max(col,vec3(0.)),1.);}',
    });
  }
  const gold = material(`
 float e=.13+.38*light+.48*smoothstep(-.08,.13,r.y)+1.7*strip+3.*spec+.6*f;
 col=mix(vec3(.25,.084,.018),vec3(1.18,.63,.16),smoothstep(.15,1.1,e))*e;
 col+=vec3(1.,.87,.56)*(pow(max(e-.99,0.),1.6)+.12*grain)+tint*power*.09*f;`);
  const ivory = material(`
 float vein=1.-smoothstep(.0,.052,abs(sin(P.y*6.+P.x*2.+cloud*6.)));
 col=mix(vec3(.84,.75,.57),vec3(1.14,1.09,.95),cloud*.66+grain*.08)*(.39+.72*light);
 col*=1.-.21*vein;col+=.16*strip+.19*f+spec*.32+tint*.08*power;`);
  const enamel = material(`
 float angle=atan(P.z,P.x),h=(P.y-.67)*8.;
 float phase=angle*12.,petal=abs(sin(phase))*.83-.43;
 float scroll=band(h-petal,.057)+band(h+petal*.7,.04);
 float key=band(abs(h)-.36*sign(sin(phase)),.055)+band(sin(phase),.053)*step(abs(h),.36);
 float motif=mix(scroll,key,step(.6,accent.r))*step(.53,P.y)*step(P.y,.81);
 col=(stone*.6+vec3(.008,.018,.043)+accent*.035*cloud)*(.7+light)+vec3(.18,.30,.43)*(.6*strip+f)+spec*.8+grain*.013+motif*vec3(1.25,.69,.22);`);
  const rune = material('col=mix(vec3(.12,.16,.19),tint*(2.1+1.4*f+flare*3.)+vec3(.15,.24,.28),power);');
  const gem = material(`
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
