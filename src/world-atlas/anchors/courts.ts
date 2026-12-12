/** Local +Z faces the arrival. Leave the front sector open for the slime.
 * These pieces are baked into the same material batches as the original wings. */
export function court(T: any, base: any, m: any, main: boolean) {
  function piece(g: any, mat: any, x=0, y=0, z=0) {
    const o = new T.Mesh(g, mat);
    o.position.set(x,y,z);
    base.add(o);
    return o;
  }
  // Cut the stone in plan before extruding, so even the exposed ends are solid.
  function course(inner:number, outer:number, bottom:number, top:number, mat:any, a:number, b:number) {
    const s = new T.Shape();
    s.absarc(0,0,outer,a,b,false);
    s.absarc(0,0,inner,b,a,true);
    s.closePath();
    const g = new T.ExtrudeGeometry(s,{depth:top-bottom,bevelEnabled:false,curveSegments:24});
    piece(g,mat,0,bottom).rotation.x=-Math.PI/2;
  }
  const end = main ? 0.91 : 0.62;
  const outer = main ? 3.18 : 3.59;
  course(1.88,outer,-.83,.21,m.ivory,-end,Math.PI+end);
  course(1.96,outer-.08,.21,.29,m.gold,-end+.04,Math.PI+end-.04);
  course(2.01,outer-.14,.29,.39,m.enamel,-end+.07,Math.PI+end-.07);
  course(2.12,2.18,.39,.414,m.rune,-end+.12,Math.PI+end-.12);
  course(outer-.28,outer-.23,.39,.425,m.gold,-end+.13,Math.PI+end-.13);
  const stations=main?24:14;
  for(let i=0;i<=stations;i++){
    const angle=-end+.18+(Math.PI+2*end-.36)*i/stations;
    const r=(outer+2.05)/2;
    const mark=piece(new T.BoxGeometry(i%3?.045:.11,.046,i%3?.22:.39),
      i%3?m.gold:m.rune,Math.cos(angle)*r,.414,-Math.sin(angle)*r);
    mark.rotation.y=angle+Math.PI/2;
  }
  for(const side of [-1,1]){
    // Hanging navigator stars on the high gate, seed crystals in a low
    // three-leaf cup on the field beacon.
    const x=side*(main?2.5:2.91), z=main?-.74:-.67;
    function drum(a:number,b:number,y:number,h:number,mat:any) {
      piece(new T.CylinderGeometry(b,a,h,8),mat,x,y+h/2,z);
    }
    drum(.51,.46,.43,.16,m.ivory);
    drum(.47,.42,.59,.085,m.gold);
    const h=main?1.52:.94;
    drum(.38,.27,.675,h-.675,m.enamel);
    drum(.28,.46,h,.13,m.ivory);
    drum(.46,.42,h+.13,.09,m.gold);
    drum(.35,.24,h+.22,.075,m.enamel);
    const y=h+(main?1.17:1.02);
    const gem=piece(new T.OctahedronGeometry(main?.29:.39),m.gem,x,y,z);
    gem.scale.y=main?2.14:1.62;
    if(main) {
      const frame=piece(new T.TorusGeometry(.61,.044,6,4),m.gold,x,y,z);
      frame.scale.y=1.48;
      for(const sign of [-1,1]){
        const bead=piece(new T.OctahedronGeometry(.102),m.gold,x+.61*sign,y,z);
        bead.scale.y=1.85;
      }
      // Split meridian of the large orrery, behind the dial and wings.
      const start=side===1?-.28:Math.PI-1.24;
      for(const [radius,width,mat] of [[2.67,.052,m.gold],[2.56,.024,m.rune]] as const){
        const arc=piece(new T.TorusGeometry(radius,width,6,42,1.52),mat,0,3.86,-.84);
        arc.rotation.z=start;
      }
      for(let j=0;j<9;j++){
        const t=.12+j*.14;
        const pin=piece(new T.OctahedronGeometry(j%4?.063:.145),j%4?m.gold:m.rune,
          side*2.67*Math.cos(t),3.86+2.67*Math.sin(t),-.84);
        pin.scale.y=j%4?1:2.15;
        pin.rotation.z=side*(t-Math.PI/2);
      }
    } else {
      for(const sign of [-1,1]){
        const leaf=piece(new T.OctahedronGeometry(.19),m.gold,x+.43*sign,h+.69,z);
        leaf.scale.y=3.34;
        leaf.rotation.z=-sign*.44;
      }
      const seed=piece(new T.OctahedronGeometry(.124),m.rune,x,y+.98,z);
      seed.scale.y=1.86;
    }
  }
}
