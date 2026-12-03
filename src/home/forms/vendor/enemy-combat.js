const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function beginEnemySkill(s, move) {
  const ai=s.challenge, body=s.foe, target=s.player;
  const dx=target.x-body.x, dz=target.z-body.z, dist=Math.hypot(dx,dz);
  const yaw=Math.atan2(dx,dz), sn=Math.sin(yaw), cs=Math.cos(yaw);
  const beats=move.layout(Math.min(dist,move.range));
  ai.cast={move,t:0,yaw,x:body.x,z:body.z,dist:Math.min(dist,move.range),
    beats:beats.map(b=>b.at),duration:beats.at(-1).at+move.recover};

  body.yaw=yaw;

  for (const [index,b] of beats.entries()) {
    const group={spent:false,sounded:false};
    for (const area of b.areas) {
      const facing=yaw+(area.angle || 0);
      ai.hazards.push({...area, age:-b.at, warning:index===0 ? b.at : .57,
        x:body.x+cs*area.x+sn*area.z,z:body.z-sn*area.x+cs*area.z,
        yaw:facing,sn:Math.sin(facing),cs:Math.cos(facing), move,group,index});
    }
  }
}

export const waveRadius = h => clamp((h.speed<0?h.radius:0)+Math.max(0,h.age)*h.speed,0,h.radius);

export function contains(h, p) {
  const dx=p.x-h.x, dz=p.z-h.z;
  const x=dx*h.cs-dz*h.sn, z=dx*h.sn+dz*h.cs;
  const r=Math.hypot(dx,dz);
  switch(h.shape) {
    case "lane": return z>=0 && z<=h.length && Math.abs(x)<=h.width/2;
    case "sector": return r<=h.radius && Math.abs(Math.atan2(x,z))<=h.span/2;
    case "ring": return r>=h.inner && r<=h.radius;
    case "wave": return Math.abs(r-waveRadius(h))<=h.width;
    case "shot": return Math.hypot(x,z-h.speed*h.age)<=h.radius;
    default: return r<=h.radius;
  }
}
