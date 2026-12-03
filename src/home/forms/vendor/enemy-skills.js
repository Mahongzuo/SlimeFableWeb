/** Stage coordinates are in metres, timeline cues in seconds.
 * Layouts are frozen in the caster's local X/Z frame when the warning begins. */
const disc = (x, z, radius) => ({ shape:"disc", x, z, radius });
const annulus = (x, z, radius, inner) => ({ shape:"ring", x, z, radius, inner });
const lane = (x, z, length, width, angle = 0) => ({ shape:"lane", x, z, length, width, angle });
const arc = (radius, span, angle = 0) => ({ shape:"sector", x:0, z:0, radius, span, angle });
const shot = (x, z, speed, radius, angle = 0) => ({ shape:"shot", x, z, radius, speed, angle, life:1.65 });
const tide = (z, radius, speed) => ({ shape:"wave", x:0, z, radius, speed, width:.42, life:radius/Math.abs(speed) });
const beat = (at, ...areas) => ({ at, areas });
const move = (name, motif, gesture, power, recover, range, layout, dash) =>
  ({ name, motif, gesture, power, recover, range, layout, dash });
const fan = (angles, speed, radius) => angles.map(a=>shot(0,.55,speed,radius,a));
const cross = (d, arm, width, tilt) => [tilt, tilt+Math.PI/2].map(a=>
  lane(-Math.sin(a)*arm,d-Math.cos(a)*arm,arm*2,width,a));
const triad = (d, r, size) => [0,2.094,4.189].map(a=>disc(Math.sin(a)*r,d+Math.cos(a)*r,size));

export const enemies = {
  florolo: {
    name:"弗洛洛", element:"暗", model:"Florolo", color:0xce71ff, core:0x401158, edge:0xff9bdd,
    medium:[
      move("夜棘穿音","thorn","point",74,.66,10,d=>[beat(.66,shot(0,.4,8.2,.5))]),
      move("彼岸花葬","lily","lift",105,.86,9,d=>[beat(1.02,disc(0,d,1.65))]),
      move("残月回声","crescent","sweep",78,.78,8,d=>[beat(.75,annulus(0,d,2.85,1.12)),beat(1.5,disc(0,d,1.12))]),
    ],
    hard:[
      move("鸦羽分声","feather","spread",62,.54,11,d=>[beat(.58,...fan([-.36,0,.36],9,.42)),beat(1.02,...fan([-.19,.19],10,.42))]),
      move("幽弦交奏","string","cross",90,.64,10,d=>[beat(.72,...cross(d,3.1,.68,.65))]),
      move("冥河归潮","current","draw",79,.68,9,d=>[beat(.66,tide(d,4.4,-4.1)),beat(1.86,disc(0,d,.95))]),
      move("三途花径","bud","conduct",66,.58,10,d=>[beat(.6,disc(-1.25,d-1,1.25)),beat(.94,disc(0,d,1.35)),beat(1.28,disc(1.25,d+1,1.45))]),
      move("暗蝶折返","moth","sweep",74,.58,10,d=>[beat(.64,shot(-1.5,.5,9,.48,Math.atan2(1.5,d))),beat(1.36,shot(1.4,d+2,8.3,.55,Math.PI+.42))]),
      move("月蚀双生","eclipse","fold",91,.69,10,d=>[beat(.82,disc(-1.5,d,1.9),disc(1.5,d,1.9)),beat(1.58,annulus(0,d,3.6,1.55))]),
      move("黑莲终章","lotus","crown",94,.98,11,d=>[beat(.86,...triad(d,1.95,1.26)),beat(1.52,disc(0,d,2)),beat(2.19,tide(d,4.1,4.6))]),
    ],
  },
  phoebe: {
    name:"菲比", element:"光", model:"Phoebe", color:0xffc654, core:0x9e4b10, edge:0xffffcd,
    medium:[
      move("曙光拔剑","blade","cut",86,.68,4.4,d=>[beat(.64,arc(4.5,1.75))]),
      move("日芒直刺","lance","thrust",92,.76,9,d=>[beat(.8,lane(0,0,Math.min(d+1.1,9.6),1.05))],{at:.72,end:.88}),
      move("折镜飞刃","mirror","point",73,.75,11,d=>[beat(.72,...fan([-.23,0,.23],8.4,.39))]),
    ],
    hard:[
      move("十字裁光","cross","cross",73,.59,10,d=>[beat(.64,lane(0,0,d+1.6,.83)),beat(1.15,lane(-3,d,6,.9,Math.PI/2))]),
      move("弦月连锋","saber","cut",69,.63,4.6,d=>[beat(.52,arc(4.7,1.95,-.52)),beat(.97,arc(4.7,2.05,.52))]),
      move("棱镜夹击","prism","spread",83,.62,11,d=>[beat(.74,shot(-2.2,d-3,8,.48,.63),shot(2.2,d-3,8,.48,-.63))]),
      move("巡日剑轮","wheel","turn",85,.67,6.2,d=>[beat(.67,tide(0,6.5,5.5)),beat(1.48,disc(0,0,1.4))]),
      move("晨星坠剑","star","lift",78,.71,10,d=>[beat(.72,disc(0,d,1.6)),beat(1.31,...triad(d,2,1.19))]),
      move("回照穿云","comet","thrust",80,.66,9,d=>[beat(.61,lane(0,0,d+1,.85)),beat(1.3,lane(0,d+1,d+1,1.25,Math.PI))],{at:.53,end:.69,back:1.22}),
      move("天穹七曜","sun","crown",76,.92,11,d=>[beat(.8,...fan([-.48,0,.48],9,.41)),beat(1.34,...fan([-.32,.32],10,.44)),beat(1.94,...cross(d,3.4,1.0,Math.PI/4))]),
    ],
  },
  guardian: {
    name:"妮儿", element:"冰", model:"Qgirl", color:0x6ee9ff, core:0x17598b, edge:0xd5ffff,
    medium:[
      move("冰锥三连","needle","point",46,.68,11,d=>[beat(.65,shot(0,.5,8,.42)),beat(.98,shot(0,.5,9,.42)),beat(1.31,shot(0,.5,10,.42))]),
      move("霜棱地脊","ridge","lift",83,.78,9,d=>[beat(.86,lane(0,0,d+1.5,1.18))]),
      move("凝霜钟环","bell","spread",91,.84,7,d=>[beat(.81,tide(0,7.4,4.2))]),
    ],
    hard:[
      move("六瓣霜花","flake","fold",76,.58,10,d=>[beat(.68,disc(0,d,1.17)),beat(1.34,...Array.from({length:6},(_,i)=>disc(Math.sin(i*Math.PI/3)*2.45,d+Math.cos(i*Math.PI/3)*2.45,.97)))]),
      move("双壁冰峡","wall","draw",82,.63,10,d=>[beat(.74,lane(-1.65,d-3,6,1.15),lane(1.65,d-3,6,1.15)),beat(1.48,lane(0,d-3,6,1.45))]),
      move("碎镜散雪","shard","sweep",71,.55,11,d=>[beat(.62,...fan([-.54,-.27,0,.27,.54],9,.43))]),
      move("极夜冰牢","cage","crown",89,.75,10,d=>[beat(.85,annulus(0,d,3.15,1.58)),beat(1.63,...cross(d,2.8,.82,0))]),
      move("裂川追迹","fault","conduct",64,.56,10,d=>[beat(.54,disc(0,d-2.2,1.05)),beat(.82,disc(0,d-.85,1.15)),beat(1.1,disc(0,d+.5,1.25)),beat(1.38,disc(0,d+1.85,1.34))]),
      move("白鲸破冰","fin","thrust",88,.72,10,d=>[beat(.72,shot(0,.5,7,.82)),beat(1.46,annulus(0,d,2.8,1.12))]),
      move("凛冬潮汐","crown","turn",96,.95,11,d=>[beat(.9,tide(d,4.8,-4.5)),beat(2.18,tide(d,4.8,5)),beat(2.94,disc(0,d,1.4))]),
    ],
  },
};
