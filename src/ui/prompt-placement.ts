/** The card translates by (-50%, -100%). Keep the tip over the target when the card hits a side. */
export function promptPlacement(x:number,y:number,w:number,h:number,width:number,height:number) {
  const half=w/2, margin=8;
  const left=Math.max(half+margin,Math.min(width-half-margin,x));
  const cropped=y<h+margin+14 || y>height || x<0 || x>width;
  const top=cropped ? Math.max(h+margin,Math.min(height-h, height*.38)) : y-14;
  const tip=Math.max(14,Math.min(w-14,half+x-left));
  return {left,top,tip,cropped};
}
