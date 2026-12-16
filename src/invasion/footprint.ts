import type {Species} from './book';
// Maximum horizontal reach across active GLB poses, rounded up to centimetres.
// scripts/invasion/hulls.py and sweep.mjs sample 33 points per clip.
const radii:Record<Species,number>={
  "aegean":2.52,"atlantis":2.42,"atoll":2.1,"australia":2.5,"bamboo":1.91,"basalt":2.46,
  "beijing":1.98,"bellstone":2.0,"brazil":2.95,"cangque":1.98,"cape":2.24,"chicago":2.52,
  "china":2.95,"chongqing":1.93,"cliff-house":2.5,"cloud":1.43,"cloudwarden":1.45,"clover":1.84,
  "coalbear":1.86,"cone":1.05,"coral":3.29,"crystal-palace":2.18,"daisy":1.69,"dream":2.17,
  "dune":1.09,"dunemason":1.7,"eboncrest":2.46,"egypt":2.4,"finch":1.24,"fish":1.91,
  "fjord":2.53,"foam":1.4,"four-harbors":2.51,"france":2.21,"ginkgo":2.36,"glassoracle":1.78,
  "greece":2.16,"guangzhou":2.24,"hangzhou":2.23,"honey":1.97,"hopper":1.23,"ice":2.24,
  "iceland":2.16,"india":1.95,"indonesia":2.42,"io":2.64,"italy":2.52,"jade":1.95,
  "jadeback":1.85,"japan":2.17,"jelly":1.12,"jiangnan":2.06,"jinan":4.96,"jupiter":2.61,
  "kenya":2.2,"las-vegas":1.8,"los-angeles":1.97,"luna":1.13,"mantis":4.01,"mars":1.8,
  "mercury":1.67,"mexico":3.12,"miami":2.36,"morocco":1.98,"moss":0.9,"moth":2.0,
  "mouse":0.94,"nanjing":2.21,"nectar":1.06,"neptune":1.83,"new-orleans":2.54,"new-york":2.24,
  "new-zealand":2.48,"nightstar":1.95,"nile":1.8,"norway":2.53,"peru":2.4,"pluto":1.83,
  "reedmask":1.79,"riftjaw":1.95,"rime":1.14,"sablecat":2.39,"sakura":1.98,"salt":2.72,
  "san-francisco":2.45,"sandbar":2.45,"saturn":1.98,"seattle":1.98,"shanghai":2.53,"shenzhen":2.2,
  "shrimp":1.2,"shroom":2.1,"skink":1.23,"snowwolf":2.35,"spain":1.8,"spark":1.79,
  "sprout":1.0,"starfish":0.89,"stoat":1.13,"sun":2.21,"sunhood":1.49,"switzerland":1.7,
  "tern":1.23,"thailand":3.12,"tidalhydra":2.47,"tile":0.96,"travertine":1.73,"turkey":2.23,
  "uae":2.13,"united-kingdom":2.15,"uranus":2.53,"usa":2.52,"venus":2.59,"wasp":1.26,
  "whale":2.53,"wheat":2.16,"whitehart":1.95,"windmill":1.45,"wisteria":2.01,
};
export function footprint(id:Species,major:boolean){
  return radii[id]*(major?.92:.76)+.09;
}
export function approachAllowed(x:number,z:number,fromX:number,fromZ:number,otherX:number,otherZ:number,clearance:number){
  const after=(x-otherX)**2+(z-otherZ)**2;
  return after>=clearance**2||after>(fromX-otherX)**2+(fromZ-otherZ)**2;
}

// Bind-pose crown heights in metres. Keep the label stable through flapping and hit reactions.
export const scoutHeight:Partial<Record<Species,number>>={
  "cloud": 1.14,
  "cone": 0.81,
  "dune": 0.74,
  "finch": 1.31,
  "fish": 1.28,
  "foam": 0.96,
  "hopper": 1.16,
  "jelly": 1.14,
  "luna": 1.28,
  "moss": 0.87,
  "moth": 1.28,
  "mouse": 1.05,
  "nectar": 1.16,
  "rime": 1.31,
  "shrimp": 1.55,
  "skink": 0.95,
  "spark": 1.42,
  "sprout": 1.13,
  "starfish": 0.8,
  "stoat": 1.2,
  "tern": 1.28,
  "tile": 0.97,
  "wasp": 1.27,
  "windmill": 1.27
};
