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
  // Replace only the human pose blocks. The original animals and scene data
  // stay in the upstream snapshot. Both colour and depth use this same rig.
  function section(from, to, body) {
    const a = source.indexOf(from), b = source.indexOf(to, a);
    if (a < 0 || b < 0) throw Error('Missing atlas rig section ' + from);
    source = source.slice(0,a) + body + source.slice(b);
  }
  section('  headY = sin(t*0.37)', '  } else if (act == 3)', `
  float bindY = p.y;
  float framing = 0.0;
  float ankle = 0.0, twist = 0.0;
  headY = sin(t*0.37)*0.33*smoothstep(-0.1,0.45,sin(t*0.31));
  if (act == 0) {
    float tempo = 9.0 + h11(rnd*61.0)*6.0;
    float beat = mod(uTime + h11(rnd*93.1)*tempo, tempo);
    float look = smoothstep(2.1,3.0,beat)*(1.0-smoothstep(4.1,5.4,beat));
    float gesture = smoothstep(5.5,6.4,beat)*(1.0-smoothstep(7.3,8.5,beat));
    float breathe = sin(t*1.9 + ph);
    float side = h11(rnd*37.1)<0.5 ? -1.0 : 1.0;
    shA = 0.034*breathe + sin(t*0.7 + sideSign)*0.04 - 0.06;
    elA = 0.22 + sin(t*0.9 + sideSign*2.0)*0.055;
    lean = -0.024 + breathe*0.014 - look*0.028;
    headY = side*look*0.46 + sin(t*0.73)*0.07;
    headP = look*0.08 - gesture*0.075;
    if (sideSign == side) {
      float high = h11(rnd*35.0);
      shA += gesture*(0.26 + 0.32*high + 0.09*sin(t*3.0));
      elA += gesture*(0.47 + 0.71*high + 0.12*sin(t*2.8));
      abd += gesture*0.14;
    }
    p.z += smoothstep(0.05,1.0,p.y)*sin(t*1.1)*0.012*(iTint.x > 0.0 ? iTint.y : 1.0);
  } else if (act == 1 || act == 16 || act == 2) {
    bool run = act == 2;
    float stride = sin(legPh);
    float swing = max(0.0,cos(legPh));
    // Solve hip and knee for a planted ankle. Move the shoe back during
    // stance and lift it on the return. Left and right share the pelvis.
    bob = (run ? 0.025 : -0.008) - stride*stride*(run ? 0.112 : 0.064);
    if (bone >= 6 && bone <= 9) {
      float forward = (run ? 0.42 : 0.32)*asin(0.95*stride)/1.25324;
      float clearance = swing*swing*(run ? 0.245 : 0.085);
      forward -= clearance*(run ? 0.87 : 0.48);
      float down = 0.82 + bob - clearance;
      kneeA = -acos(clamp((forward*forward+down*down-0.3364)/0.336,-0.66,0.998));
      hipA = atan(forward,down) - atan(0.4*sin(kneeA),0.42+0.4*cos(kneeA));
      ankle = -(hipA + kneeA) - clearance*1.9;
    }
    shA = sin(armPh-0.12)*(run ? 0.63 : 0.31) - (run ? 0.24 : 0.12);
    elA = run ? 1.15 + 0.14*sin(armPh) : 0.27 + max(0.0,sin(armPh))*0.22;
    lean = run ? -0.17 : -0.045;
    headY *= run ? 0.16 : 0.46;
    if (act == 16) { shA = 0.55; elA = 1.15; abd = 0.14; }
`);
  section('  } else if (act == 5) {     // waving', '  } else if (act == 7)', `
  } else if (act == 5) {
    float beat = mod(t,5.7+1.8*rnd);
    float hello = smoothstep(0.0,0.85,beat)*(1.0-smoothstep(2.55,3.5,beat));
    if (!left) {
      shA = 0.04 + 0.76*hello;
      abd = 0.08 + 0.95*hello;
      elA = 0.18 + hello*(1.62+0.23*sin(beat*6.7));
      twist = -0.78*hello;
    }
    headY = -0.13*hello;
    headP = 0.05*sin(beat*3.0)*hello;
  } else if (act == 6) {
    // Upper arms stay low. Both hands and the camera tilt about the
    // same shoulder line as the photographer checks the rear display.
    float beat = mod(t,7.4+rnd*2.0);
    float review = smoothstep(3.7,4.9,beat)*(1.0-smoothstep(6.1,7.3,beat));
    framing = 0.026*sin(t*1.3) - 0.46*review;
    shA = 0.74; elA = 1.85; abd = 0.0;
    lean = -0.035; headY = 0.0; headP = 0.18 - framing*0.76;
`);
  section('  } else if (act == 4) {     // stooped work', '  } else if (act == 5)', `
  } else if (act == 4) {
    float work = sin(t*1.9);
    lean = -0.61 + 0.11*work;
    hipA = 0.29 + 0.09*sideSign; kneeA = -0.56;
    ankle = -hipA-kneeA;
    shA = 0.79 + 0.28*sin(t*1.9 + sideSign*0.8);
    elA = 0.32+0.18*work;
    bob = -0.037; headP = 0.32; headY = 0.0;
`);
  section('  } else if (act == 13) {    // cross-legged', '  } else if (act == 14)', `
  } else if (act == 13) {
    hipA = 1.58; kneeA = -2.38; ankle = -1.46;
    bob = -0.8; abd = 0.1;
    shA = 0.46 + 0.09*sin(t*1.1 + sideSign);
    elA = 0.89 + 0.1*sin(t*1.7 + sideSign); lean = -0.08;
`);
  section('      // the hem is carried', '    } else if (act == 3 || act == 7', `
      // Let the front and back panels open around both thighs, including
      // the passing knee. A simple sideways shear cuts a slit down the front.
      float weight = iTint.x > 0.0 ? iTint.y : 1.0;
      float reach = abs(sin(ph));
      float swingSide = -smoothstep(0.0,0.13,abs(p.z))*sign(p.z);
      float panel = smoothstep(-0.09,0.09,p.x)*2.0-1.0;
      float knee = min(drop,0.4)*(1.0-smoothstep(0.4,0.81,drop));
      float spread = drop*reach*(act == 2 ? 0.52 : 0.34);
      float lift = knee*(act == 2 ? 0.8 : 0.38)*(1.0-0.65*reach);
      p.x += weight*(spread*panel + lift*max(panel,0.0) + drop*0.12*sin(ph)*swingSide);
      p.z *= 1.0 + 0.13*weight*smoothstep(0.0,0.2,drop);
`);
  section('  // limbs\n  if (bone == 7', '  if (lie > 0.5)', `
  float strength = iTint.x > 0.0 ? iTint.y : 1.0;
  if (strength < 1.0) {
    hipA *= strength; kneeA *= strength; ankle *= strength; bob *= strength;
    shA = mix(-0.06,shA,strength); elA = mix(0.22,elA,strength);
    abd = mix(0.06,abd,strength); lean *= strength;
    headY *= strength; headP *= strength;
  }
  if (ch == 6) {
    float blink = smoothstep(0.012,0.109,abs(mod(t,3.1+rnd)-0.15));
    p.y = 1.62 + (p.y-1.62)*mix(0.075,1.0,blink);
  }
  if (ch == 7 || ch == 8) {
    float w = sin(3.4*t + p.y*4.0)*0.012 + ((act == 1 || act == 2) ? sin(ph-0.6)*0.019 : 0.0);
    p.z += w*clamp((ch==7?1.63:1.42)-p.y,0.0,0.55);
    p.x -= abs(w)*0.17;
  }
  // Bind-space angle weights preserve the cross-section of the shared
  // centre ring even at a right angle. Rotate normals by the very same arc.
  if (bone >= 6 && bone <= 9) {
    if (bindY < 0.19 && ankle != 0.0)
      rotZ(p,n,vec3(0.0,0.1,p.z),ankle*(1.0-smoothstep(0.11,0.19,bindY)));
    rotZ(p,n,vec3(0.0,0.50,p.z),kneeA*(1.0-smoothstep(0.392,0.608,bindY)));
    rotZ(p,n,vec3(0.0,0.92,p.z),hipA);
    if (act == 13) {
      // Open the hips and fold the shins across the ground, one behind the other.
      vec3 hip = vec3(0.0,0.92,0.095*sideSign);
      rotX(p,n,hip,1.55*sideSign);
      rotY_(p,n,hip,-0.8*sideSign-0.18);
    }
  }
  if (bone >= 2 && bone <= 5) {
    vec3 shoulder = vec3(0.0,1.40,0.2*sideSign);
    rotZ(p,n,vec3(0.0,1.12,p.z),elA*(1.0-smoothstep(1.044,1.196,bindY)));
    if (twist != 0.0) rotY_(p,n,vec3(0.0,1.12,0.235*sideSign),twist*sideSign);
    rotX(p,n,shoulder,-abd*sideSign);
    rotZ(p,n,shoulder,shA);
    if (act == 6) rotY_(p,n,shoulder,0.426*sideSign);
  }
  if (act == 6 && ((bone >= 2 && bone <= 5) || ch == 9))
    rotZ(p,n,vec3(0.0,1.4,0.0),framing);
  if (bone == 1) { rotY_(p,n,vec3(0.0,1.5,0.0),headY); rotZ(p,n,vec3(0.0,1.5,0.0),-headP); }
  if (act==1 || act==2 || act==16) {
    if (bone<6) rotY_(p,n,vec3(0.0,0.93,0.0),sin(ph)*strength*0.079*smoothstep(0.92,1.25,bindY));
    if (cloth) p.x += sin(ph*2.0)*strength*max(0.0,0.89-bindY)*0.037;
  }
  if (bone < 6) rotZ(p,n,vec3(0.0,0.92,0.0),lean);
  p.y += bob;
  if (iTint.x > 0.0 && lie < 0.5) p.y += min(0.92,p.y)*(iTint.x-1.0);
  if ((ch == 9 && act != 6) || (ch == 10 && act == 6)) p = vec3(0.0);
`);
  return source;
}
