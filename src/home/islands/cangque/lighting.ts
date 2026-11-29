import * as T from 'three';

/** Same 64-step ground-to-sun optical depth as source sh_base.js, in metres. */
export function islandSunTransmittance(elevation:number,out:T.Color){
  const radius=6360000,top=6440000,origin=radius+30;
  const dy=Math.max(.001,elevation),dx=Math.sqrt(Math.max(0,1-dy*dy));
  const b=origin*dy,limit=-b+Math.sqrt(b*b-origin*origin+top*top),step=limit/64;
  let rayleigh=0,mie=0,ozone=0;
  for(let i=0;i<64;i++){
    const t=(i+.5)*step,h=Math.hypot(t*dx,origin+t*dy)-radius;
    rayleigh+=Math.exp(-h/8000)*step;mie+=Math.exp(-h/1200)*step;
    ozone+=Math.max(0,1-Math.abs(h-25000)/15000)*step;
  }
  return out.setRGB(Math.exp(-(5.802e-6*rayleigh+.95e-5*mie+.65e-6*ozone)),
    Math.exp(-(13.558e-6*rayleigh+.95e-5*mie+1.881e-6*ozone)),
    Math.exp(-(33.1e-6*rayleigh+.95e-5*mie+.085e-6*ozone)));
}
