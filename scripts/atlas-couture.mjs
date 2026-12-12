import fs from 'node:fs';
import path from 'node:path';
export function couture(b, n, replace) {
  b.onResolve({ filter: /^@atlas-couture$/ }, () => ({ path: path.resolve('src/world-atlas/models/library.ts') }));
  b.onLoad({ filter: /[\\/]world[\\/]world\.js$/ }, (a) => {
    let s = fs.readFileSync(a.path, 'utf8');
    s = replace(
      s,
      's.add(this.X(x, z),',
      "if(set.startsWith('p:') && seed!=null)tint=this.world.models.swatch(set,seed,w); s.add(this.X(x, z),",
    );
    s = replace(
      s,
      'this.lodScale = 1;',
      'this.lodScale = 1; this.models = new AtlasModelLibrary(this,THREE,Geo,rigMaterial,propMaterial,' + n + ');',
    );
    s = replace(
      s,
      'this.terrainRenderer.update(view, this.lodScale);',
      'this.terrainRenderer.update(view, this.lodScale); this.models.update(t,camera,offset);',
    );
    return {
      contents:
        "import { AtlasModelLibrary } from '@atlas-couture';import {rigMaterial} from '../render/rig.js';\n" + s,
      loader: 'js',
    };
  });
}
export function humanRig(source, replace) {
  source = replace(
    source,
    '  vColor = col;',
    `
  if (iTint.x<0.0 && ch>=1 && ch<=4) {
    float value = ch==2 ? -iTint.x : ch==3 ? iTint.y : ch==1 ? mod(iTint.z,4096.0) : floor(iTint.z/4096.0);
    float m = (ch==1 || ch==4) ? 16.0 : 256.0;
    vec3 srgb = mod(floor(value/vec3(m*m,m,1.0)),m)/(m-1.);
    col=srgb*srgb;
  }
  vColor = col;`,
  );
  return replace(
    source,
    '  float bindY = p.y;',
    `
  if (ch == 6) p.y = 1.62 + (p.y-1.62)*smoothstep(0.016,0.103,abs(mod(t,3.1+rnd)-0.15));
  if (ch == 7 || ch == 8) {
    float w = sin(3.4*t + p.y*4.0)*0.012 + ((act == 1 || act == 2) ? sin(ph-0.6)*0.019 : 0.0);
    p.z += w*clamp((ch==7?1.63:1.42)-p.y,0.0,0.55);
    p.x -= abs(w)*0.17;
  }
  if (act == 0) {
    float slot = floor(h11(rnd*35.0)*5.0);
    float windowTime = mod(t,12.0);
    float pause = smoothstep(5.0,6.0,windowTime)*(1.0-smoothstep(8.5,9.5,windowTime));
    if(slot==0.0) { shA=mix(shA,-0.31,pause); elA=mix(elA,1.03,pause); abd=mix(abd,-0.12,pause); }
    else if(slot==3.0 && !left) { shA=mix(shA,0.72,pause);elA=mix(elA,1.84,pause);abd=mix(abd,-.19,pause); }
    if(slot==3.0)headP=mix(headP,.39,pause);
    else if(slot==1.0 && !left){ shA=mix(shA,1.19,pause); elA=mix(elA,2.28,pause); }
    else if(slot==2.0 && left){ shA=mix(shA,0.39,pause); elA=mix(elA,2.59,pause); }
    p.z += smoothstep(0.05,1.0,p.y)*sin(t*1.1)*0.016;
  }
  if(ch==9){
    float amount=mod(t,12.0);
    if(act!=0 || floor(h11(rnd*35.0)*5.0)!=3.0 || amount<5.1 || amount>9.45) p=vec3(.015,.788,.212);
  }
  if(act==1 || act==2 || act==16) {
    if(bone<6) rotY_(p,n,vec3(0.0,0.93,0.0),sin(ph)*0.079);
    if(cloth) p.x += sin(ph*2.0)*max(0.0,0.89-p.y)*0.037;
  }
  float bindY = p.y;`,
  );
}
