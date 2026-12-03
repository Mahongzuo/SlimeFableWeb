// Body keys in radians: right/left upper arms (xyz), torso yaw, pitch,
// lateral lean, knee compression, right/left elbow curl. Each score pairs
// a preparation and contact per beat, then resolves through its own release.
const pose={
 rest:[0,.08,.51,0,-.08,-.51,0,0,0,0,.15,-.12],
 point:[-.27,1.02,-.32,.1,-.16,-.35,.22,.1,.03,-.04,.1,-.24],
 lift:[-.18,.36,-.79,-.18,-.36,.79,.12,-.15,0,0,.45,-.45],
 press:[.37,.62,.52,.37,-.62,-.52,-.12,.22,0,-.13,.19,-.19],
 left:[.1,-.56,.9,.05,-.42,-.65,-.65,-.09,-.11,-.05,.9,-.28],
 right:[-.25,.92,-.64,.15,-.49,-.29,.75,.07,.14,-.08,.17,-.7],
 fold:[-.31,.83,.43,-.26,-.88,-.41,-.16,-.06,0,-.08,1,-1],
 open:[-.42,-.33,-.79,-.42,.33,.79,.08,.11,0,0,.12,-.12],
 draw:[.12,.76,.89,.12,-.76,-.89,-.12,-.13,.03,-.06,.68,-.68],
 high:[-.36,.42,-1.03,-.36,-.42,1.03,0,-.18,0,0,.53,-.53],
 low:[.26,-.36,-.47,.26,.36,.47,.12,.19,.02,-.16,.17,-.17],
 cut:[.26,1.02,.43,-.09,-.39,.48,.73,.13,.12,-.1,.18,-.2],
 thrust:[-.26,1.23,-.24,.21,.28,-.68,.34,.32,.04,-.1,.12,-.34],
 pull:[.12,-.62,.97,-.17,-.66,.24,-.47,-.11,-.1,-.08,.74,-.25],
 arc:[-.27,-.44,-.63,.19,-.33,-.6,-.64,-.12,-.09,0,.36,-.31],
 flick:[-.42,.51,-1.04,.14,-.38,-.47,-.35,-.1,-.14,0,.82,-.19],
 pluck:[.16,.44,.37,-.31,-1.12,.18,-.49,.12,-.11,-.09,.95,-.08],
 palm:[.14,.17,.57,-.28,-.42,1.11,.37,-.17,.11,0,.28,-.37],
 bow:[.24,.49,.81,.18,-.28,-.77,.23,.36,.09,-.18,.66,-.51],
 beckon:[-.14,.84,-.49,-.1,-.51,-.27,.39,-.12,.04,-.01,1.28,-.66],
 clasp:[-.12,.94,.33,-.12,-.94,-.33,0,-.09,0,-.04,.98,-.98],
 dive:[.48,.88,.68,-.32,.02,.96,.46,.29,.19,-.19,.14,-.15],
 fan:[-.32,-.37,-.47,.09,-1.09,-.12,-.54,.06,-.15,-.06,.18,-.19],
};
// Native animation start, travel, preparation hold fraction, wrist roll,
// lateral weight transfer, and a directed path (two keys per beat + recovery).
export const scores={
 thorn:[.14,.83,.77,.53,.09,'beckon point pluck'],
 lily:[.42,.58,.62,-.42,-.13,'bow lift palm'],
 crescent:[.25,.79,.69,.66,.17,'left right palm press beckon'],
 feather:[.18,.91,.63,-.52,-.14,'fold fan draw right open'],
 string:[.38,.56,.81,1,.12,'pluck right flick'],
 current:[.21,.67,.56,-.84,-.09,'open draw high bow clasp'],
 bud:[.12,.82,.68,.44,.13,'palm pluck lift point arc cut bow'],
 moth:[.36,.72,.71,-.55,.18,'flick fan right beckon palm'],
 eclipse:[.19,.94,.72,.77,-.15,'clasp open low high fold'],
 blade:[5.02,.61,.76,.33,.18,'arc cut right'],
 lance:[7.58,.61,.81,-.22,.11,'pull thrust beckon'],
 mirror:[5.74,.49,.62,.82,-.09,'palm point fan'],
 cross:[5.12,.73,.72,-.38,.14,'flick dive left cut clasp'],
 saber:[5.7,.69,.79,.44,.19,'right fan arc cut pull'],
 prism:[6.42,.52,.63,-.71,-.14,'open clasp palm'],
 wheel:[5.13,.76,.58,.92,.16,'left right lift low bow'],
 star:[6.33,.54,.76,-.62,.1,'bow flick high press clasp'],
 sun:[5.04,.81,.67,.55,.14,'clasp lift palm fan high dive open'],
 needle:[.2,.84,.74,.46,.11,'beckon point palm pluck pull thrust draw'],
 ridge:[.38,.69,.77,-.47,-.15,'bow right high'],
 bell:[.12,.97,.63,.68,.08,'draw open clasp'],
 flake:[.33,.62,.71,.73,-.1,'clasp lift fold open palm'],
 wall:[.22,.77,.69,-.51,.12,'low open draw press bow'],
 shard:[.16,.87,.82,.86,.17,'left cut fan'],
 fault:[.32,.62,.66,-.45,-.13,'flick point palm pluck lift dive pull thrust bow'],
 fin:[.19,.93,.59,-.68,.12,'low palm high dive beckon'],
 crown:[.23,.78,.61,.95,.16,'open clasp left right high press draw'],
};
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function perform({move,t,beats,duration}){
 const [base,travel,hold,roll,shift,path]=scores[move.motif], names=path.split(' ');
 const times=[0],keys=[pose.rest];
 beats.forEach((at,i)=>{
   const prev=beats[i-1]||0;
   times.push(prev+(at-prev)*hold,at+.017);
   keys.push(pose[names[i*2]],pose[names[i*2+1]]);
 });
 times.push(beats.at(-1)+move.recover*.44,duration);keys.push(pose[names.at(-1)],pose.rest);
 let k=1;while(k<times.length-1 && t>times[k])k++;
 const f=ease((t-times[k-1])/(times[k]-times[k-1]));
 const v=keys[k].map((b,j)=>keys[k-1][j]+(b-keys[k-1][j])*f);
 const [, , , , , ,yaw,pitch,lean,height,r,l]=v;
 const weight=ease(t/.22)*(1-ease((t-duration+.31)/.31));
 const phase=(k-1+f)*Math.PI/2,wr=roll*Math.sin(phase+.18)*weight;
 const step=shift*Math.sin(phase*.64)*weight;
 return {sample:base+travel*(.5-.5*Math.cos(phase)),pitch:pitch*.53,twist:yaw*.32,
   roll:lean*.52,height,step,gesture:{
     RightArm:v.slice(0,3),LeftArm:v.slice(3,6),
     RightForeArm:[-.15*weight,r,.24*v[2]],LeftForeArm:[-.09*weight,l,.23*v[5]],
     RightHand:[.26*weight,wr,.21*v[2]],LeftHand:[-.17*weight,-wr*.68,-.21*v[5]],
     Spine2:[pitch*.55,yaw*.68,lean*.55],Head:[-.36*pitch,-.42*yaw,-lean*.46],
   }};
}
