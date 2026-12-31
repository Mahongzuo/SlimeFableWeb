import { distance, smooth, type MeshFrame, type Vec } from './types';
import type { Mood } from './face';
import { measureDew } from './dew-body';

interface MiniFace {
  x: number;
  z: number;
  firstBlink: number;
  interval: number;
}

/** Expression clocks live in simulation time. Repainting a reflection must never
 * advance a blink or consume a landing. Render slots can change on every split. */
export class DewFaces {
  private generation = -1;
  private readonly minis = new Map<number, MiniFace>();
  private readonly faces: any[];
  private readonly dirs: any[];
  private readonly expression: any;
  private readonly shells: any[];
  private mood: Mood = 'Idle';
  private lastTime?: number;

  constructor(T: any, uniforms: any) {
    this.faces = Array.from({length: 6}, () => new T.Vector4(0, 0, 0, 0));
    this.dirs = Array.from({length: 6}, () => new T.Vector2(0, -1));
    this.expression = new T.Vector4(0, 0, 0, 0);
    this.shells = Array.from({length: 6}, () => new T.Vector4());
    uniforms.uFaceShell = {value: this.shells};
    uniforms.uDewMiniFace = {value: this.faces};
    uniforms.uDewMiniDir = {value: this.dirs};
    uniforms.uDewMood = {value: this.expression};
  }

  setMood(mood: Mood) {
    this.mood = mood;
  }

  // Classic and Chibi shade from the particle envelope, inside the visible gel.
  // Measure the portrait separately so refraction, paint and physics stay intact.
  measure(frame: MeshFrame) {
    const boxes = frame.dewBounds ?? measureDew(frame.positions, frame.slots, frame.count, frame.centers);
    const fused = frame.shots.some(s => (s.phase === 'merging' || s.phase === 'separating') &&
      !frame.clusterIds.includes(s.id));
    for (let i = 0; i < boxes.length; i++) {
      if (!i && fused && !frame.dewBounds) {
        // As in the surface builder, exclude the attached shot and its neck.
        const [x,y,z] = frame.radii[0];
        this.shells[0].set(x+.05, y+.05, z+.05, 0);
        continue;
      }
      const [x,y,z,X,Y,Z] = boxes[i];
      const centerY = frame.centers[i][1] + (i ? 0 : .105*(frame.wobble?.stretch ?? 0));
      this.shells[i].set((X-x)/2, (Y-y)/2, (Z-z)/2, (Y+y)/2-centerY);
    }
  }

  update(frame: MeshFrame, forward: Vec, time: number) {
    if (this.generation !== frame.generation) {
      this.minis.clear();
      this.generation = frame.generation;
      this.lastTime = undefined;
    }
    // The face director supplies the pose, gaze, tears and action channels.
    // Distinguish closed eyes for joy, sleep and landing even during a transition.
    const dt = this.lastTime === undefined || time < this.lastTime ? 1 : time - this.lastTime;
    this.lastTime = time;
    const a = -Math.expm1(-dt * 21), m = this.mood, e = this.expression;
    e.x += (Number(m === 'Squash') - e.x) * -Math.expm1(-dt * 42);
    e.y += ((m === 'Happy' ? 1 : m === 'Bliss' ? .55 : 0) - e.y) * a;
    e.z += (Number(m === 'Sleep') - e.z) * a;
    e.w += ((m === 'Attack' ? 1 : m === 'Focus' ? .62 : 0) - e.w) * a;

    for (const id of this.minis.keys()) {
      if (!frame.shots.some(s => s.id === id)) this.minis.delete(id);
    }
    for (let i = 1; i < this.faces.length; i++) {
      this.faces[i].set(0, 0, 0, 0);
      this.dirs[i].set(0, -1);
    }
    for (const shot of frame.shots) {
      let mini = this.minis.get(shot.id);
      if (!mini) {
        const seed = (shot.id * .618033989 + frame.generation * .754877666) % 1;
        const norm = Math.hypot(forward[0], forward[2]);
        mini = {
          x: norm > .001 ? forward[0] / norm : 0,
          z: norm > .001 ? forward[2] / norm : -1,
          firstBlink: .65 + 2 * seed,
          interval: 2.65 + 1.46 * seed,
        };
        this.minis.set(shot.id, mini);
      }
      // On desktop these phases share the parent mesh. On mobile a separate
      // mesh persists, so the phase check is required even for a valid slot.
      const slot = frame.clusterIds.indexOf(shot.id);
      if (slot < 1 || slot >= this.faces.length ||
          shot.phase === 'separating' || shot.phase === 'merging') continue;
      const blinkAge = (shot.age - mini.firstBlink) % mini.interval;
      const blink = blinkAge >= 0 && blinkAge < .17 ? Math.sin(Math.PI * blinkAge / .17) ** 2 : 0;
      const elapsed = shot.phase === 'active' && shot.supported && shot.landedAtAge !== undefined
        ? shot.age - shot.landedAtAge : -1;
      const squeeze = elapsed < 0 ? 0 : smooth(elapsed / .03) * (1 - smooth((elapsed - .09) / .12));
      // Fade before the .46 m absorption transition. The age gate also covers
      // a launch fired from a cannon muzzle away from the body.
      const separate = smooth((shot.age - .22) / .08);
      const clearOfBody = smooth((distance(shot.center, frame.centers[0]) - .46) / .14);
      this.faces[slot].set(separate * clearOfBody, blink, squeeze, Number(shot.phase === 'flying'));
      this.dirs[slot].set(mini.x, mini.z);
    }
  }
}

/** Draw directly in the fluid material. All colours are linear. The portrait
 * reference is 136 units wide by 102 high with the eyes 46 above the ground. */
export const dewFaceGLSL = `
uniform vec4 uDewMiniFace[6];
uniform vec2 uDewMiniDir[6];
uniform vec4 uDewMood;
uniform vec4 uFaceShell[6];

float dewOvalDist(vec2 p,vec2 r){
  return (length(p/r)-1.)*min(r.x,r.y);
}
float dewLineDist(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
}
float dewCoverage(float dist,float aa){
  return 1.-smoothstep(-aa,aa,dist);
}

vec3 dewFace(vec3 body,vec3 local,vec3 radii,int slot,float spread){
  if(uDew<.5){
    vec4 shell=uFaceShell[slot];
    radii=shell.xyz;
    local.y-=shell.w;
  }
  bool mainBody=slot==0;
  vec4 mini=uDewMiniFace[slot];
  vec2 dir=mainBody?uForward.xz:uDewMiniDir[slot];
  vec2 right=vec2(dir.y,-dir.x);
  vec3 r=max(radii,vec3(.001));
  float front=dot(local.xz,dir);
  float facing=front/max(.0001,length(local.xz));
  float visibility=mainBody?1.-smoothstep(.45,.95,spread):mini.x;
  visibility*=smoothstep(.45,.72,facing);
  // Fused geometry may extend past the original skin. Only the main surface
  // receives the portrait even when the shot is directly in front of it.
  visibility*=1.-smoothstep(1.04,1.20,front/max(.001,length(r.xz*dir)));
  vec4 mood=mainBody?uDewMood:vec4(mini.z,0.,0.,0.);
  vec4 eyes=mainBody?uFacePose:vec4(1.,.92+.17*mini.w,.05,.025*mini.w);
  vec4 mouth=mainBody?uFaceMouth:vec4(.115,.04+.52*mini.w,.085,0.);
  vec3 extra=mainBody?uFaceExtra:vec3(.46,0.,0.);
  vec4 hit=mainBody?uStrike:vec4(0.);
  float squeeze=max(mood.x,hit.z);
  float halfWidth=max(.001,length(r.xz*right));
  // Preserve the size of the little face as the dome flattens and widens.
  // Cap the correction on extreme poses to keep it inside the silhouette.
  float unit=pow(r.x*r.y*r.z*(4./3.),1./3.)/68.;
  vec2 size=clamp(unit*vec2(1.+.04*squeeze,1.-.04*squeeze),
                  vec2(halfWidth/86.,r.y/74.),vec2(halfWidth/60.,r.y/34.));
  // The camera sees a little of the top. Raise the eyes and lips clear of
  // the foreshortened contact arc, particularly at peak compression.
  float lift=.06+.08*squeeze;
  vec2 p=vec2(dot(local.xz,right),-local.y-r.y*(5./51.-eyes.w-lift))/size;
  float aa=clamp(.65*max(length(dFdx(p)),length(dFdy(p))),.35,3.5);
  if(visibility<.001 || abs(p.x)>49. || abs(p.y)>28.)return body;

  vec3 c=body;
  vec3 ink=vec3(.016,.017,.048),shine=vec3(1.,.995,.975);
  vec3 dew=vec3(.69,1.,.94),pink=vec3(.97,.32,.33);
  float dark=1.-step(.45,abs(uElement-4.));
  float hurt=extra.y;
  float effort=max(mood.w,hit.x);
  vec2 q=vec2(abs(p.x),p.y);
  vec2 eye=q-vec2(24.,0.);
  if(q.x>11.){
    vec2 cheek=eye-vec2(11.,10.);
    float blush=dewCoverage(dewOvalDist(cheek,vec2(8.4,4.1)),aa+1.5);
    c=mix(c,vec3(1.,.41,.38),blush*(.13+.46*extra.x));
    float slash=min(dewLineDist(cheek,vec2(-1.4,-1.2),vec2(-3.,1.2)),
                    dewLineDist(cheek,vec2(2.6,-1.2),vec2(1.,1.2)));
    c=mix(c,pink,.78*dewCoverage(slash-.82,aa)*blush);
    float blink=mainBody?uBlink:mini.y;
    float wink=step(0.,p.x)*max(extra.z,hit.y);
    float closed=max(max(blink,wink),max(squeeze,1.-smoothstep(.18,.59,eyes.y)));
    float h=8.9*pow(clamp(eyes.y/.92,.45,1.6),.63);
    float iris=dewOvalDist(eye,vec2(6.2*eyes.x,h));
    iris=mix(iris,max(iris,-2.3-.63*eye.x-eye.y),effort);
    float t=clamp(eye.x/7.,-1.,1.);
    float arch=mix(-1.1,6.,mood.y)-2.2*mood.z;
    float lid=length(eye-vec2(7.*t,arch*(t*t-.76)))-1.52;
    float pinch=min(dewLineDist(eye,vec2(8.,-5.),vec2(-4.,0.)),
                    dewLineDist(eye,vec2(-4.,0.),vec2(8.,4.)))-1.6;
    float outline=mix(iris,mix(lid,pinch,squeeze),closed);
    c=mix(c,dew,.64*dark*dewCoverage(outline-1.15,aa));
    c=mix(c,ink,dewCoverage(outline,aa));
    vec2 pupil=vec2(eye.x*sign(p.x),eye.y);
    float glint=dewCoverage(dewOvalDist(pupil+vec2(2.,3.6),vec2(2.4,2.2)),aa);
    float dotLight=dewCoverage(length(pupil-vec2(2.1,3.5))-1.25,aa);
    vec2 star=abs(eye/vec2(5.4,7.2));
    float sparkle=dewCoverage((sqrt(star.x)+sqrt(star.y)-1.)*4.5,aa);
    float openEye=(1.-closed)*dewCoverage(outline+.25,aa);
    c=mix(c,shine,openEye*mix(glint,sparkle,hit.w));
    c=mix(c,dew,openEye*.9*dotLight*(1.-hit.w));
    float brow=dewLineDist(eye,vec2(-6.,-14.),vec2(-1.,-10.5));
    brow=min(brow,dewLineDist(eye,vec2(-1.,-10.5),vec2(6.,-10.)));
    c=mix(c,ink,hurt*dewCoverage(brow-1.2,aa));
    float tears=dewOvalDist(eye-vec2(0.,5.35),vec2(5.8,2.05));
    if(p.x>0.){
      tears=min(tears,dewLineDist(eye,vec2(5.,6.),vec2(6.,13.))-1.45);
      tears=min(tears,dewOvalDist(eye-vec2(6.,14.),vec2(3.15,3.6)));
    }
    c=mix(c,dew,.91*hurt*dewCoverage(tears,aa));
  }else{
    float w=mix(clamp(mouth.x*61.,5.,8.),6.,squeeze);
    float u=clamp(q.x/w,0.,1.);
    float curl=4.*u*(1.-u);
    float lipY=mix(8.+curl*(2.5+.8*mouth.w-.55*squeeze),9.-curl+2.*u*u,hurt);
    float lip=length(q-vec2(w*u,lipY))-1.3;
    float opened=smoothstep(.10,.28,mouth.y)*(1.-squeeze)*(1.-hurt);
    float joy=mood.y;
    vec2 radius=vec2(1.7+4.6*mouth.y,1.65+6.6*mouth.y);
    float roundMouth=dewOvalDist(q-vec2(0.,10.),radius);
    float smile=max(dewOvalDist(q-vec2(0.,7.),vec2(10.,13.)),7.-q.x*q.x*.01-q.y);
    float opening=mix(roundMouth,smile,joy);
    float shape=mix(lip,opening,opened);
    c=mix(c,dew,.64*dark*dewCoverage(shape-1.05,aa));
    c=mix(c,ink,dewCoverage(shape,aa));
    vec2 tongue=q-vec2(0.,mix(10.+radius.y*.51,15.8,joy));
    vec2 tongueSize=mix(radius*vec2(.56,.29),vec2(6.,2.8),joy);
    c=mix(c,pink,opened*dewCoverage(shape+.8,aa)*dewCoverage(dewOvalDist(tongue,tongueSize),aa));
  }
  return mix(body,c,visibility);
}
`;
