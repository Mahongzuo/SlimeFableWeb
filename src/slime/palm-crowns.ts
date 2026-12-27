// DigtalLifePro crown paths and original leaf cross-sections. See public/slime-palm/CREDITS.txt.
export const inks=['#425c23','#963d21','#135775','#403489','#75441f','#372651'];
const large=[
 [507,1216,1222],[512,1196,1221],[516,1183,1219],[520,1176,1216],[528,1165,1211],
 [536,1157,1207],[544,1151,1205],[552,1146,1203],[560,1142,1201],[568,1139,1200],
 [576,1137,1199],[584,1135,1199],[592,1134,1199],[600,1133,1199],[608,1133,1198],
 [616,1133,1197],[624,1134,1195],[632,1135,1193],[640,1135,1190],[648,1135,1186],
 [656,1135,1181],[664,1134,1174],[672,1132,1166],[680,1130,1155],[688,1126,1142],
 [696,1123,1133],[704,1120,1125],[712,1118.5,1120],[715,1118,1118]]
const small=[
 [508,1228,1239],[516,1225,1234],[520,1222,1231],[528,1219,1227],[536,1217,1224],
 [544,1215,1223],[552,1214,1223],[560,1215,1224],[568,1215,1227],[576,1213,1231],
 [584,1211,1236],[592,1209,1240],[600,1207,1244],[608,1207,1246],[616,1207,1248],
 [624,1207,1249],[632,1209,1249],[640,1211,1248],[648,1214,1246],[656,1217,1242],
 [664,1218,1238],[672,1218,1233],[680,1217,1227],[688,1215,1222],[696,1214,1216],[698,1214,1214]]
const stem=[[483,1246,1251],[489,1239,1252],[496,1231,1249],[504,1220,1241],
 [509,1210,1237],[513,1204,1233],[518,1202,1226],[522,1202,1214]]

export function paper(w:number,h=w){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
export function ornament(i:number,wind:HTMLImageElement){
 const c=paper(320),g=c.getContext('2d')!
 g.scale(3.2,3.2);g.lineJoin=g.lineCap='round'
 const paint=(d:string,color:string|CanvasGradient,width=0,ink=inks[i])=>{
  const p=new Path2D(d);g.fillStyle=color;g.fill(p)
  if(width){g.strokeStyle=ink;g.lineWidth=width;g.stroke(p)}
 }
 const grad=(...colors:string[])=>{
  const a=g.createLinearGradient(24,14,67,90)
  colors.forEach((s,n)=>a.addColorStop(n/(colors.length-1),s));return a
 }
 if(i===0){
  // Reuse the mapped blade silhouettes in one atlas cell. The vertex shader
  // bends their tips while keeping the stem planted on the moving surface.
  g.save();g.scale(.4,.4);g.translate(-477,-1012);
  for(const rows of [stem,small,large]){
   const path=new Path2D();
   for(const [x,y] of rows)path.lineTo(x,y);
   for(const [x,,y] of rows.slice().reverse())path.lineTo(x,y);
   path.closePath();
   g.save();g.clip(path);g.drawImage(wind,0,0,852,1846);g.restore();
   g.lineWidth=2;g.strokeStyle=inks[0];g.stroke(path);
  }
  g.restore();
 }else if(i===1){
  paint('M47 98C19 95 10 72 23 46Q22 62 32 62C23 38 58 32 44 3Q77 20 66 53Q78 46 76 34C100 72 77 98 47 98Z',grad('#fff490','#ffac18','#ef5220','#c33121'),2.1)
  paint('M50 94Q19 88 34 63Q37 72 41 70Q36 59 58 32Q53 57 65 68L72 60Q79 85 50 94',grad('#fffc9c','#ffaf13'))
  paint('M46 91Q33 83 53 61Q51 70 59 76Q63 86 46 91','#fff7a0')
  paint('M34 49Q35 41 46 33L36 50','#ffecbe')
 }else if(i===2){
  paint('M53 5C65 32 87 46 81 70C75 107 17 100 18 64Q18 43 53 5Z',grad('#dffffd','#74efef','#159dd6','#4860b9'),2)
  paint('M24 57Q24 46 46 25Q33 43 31 58Q27 65 24 57','#ffffff')
  paint('M28 74Q50 94 75 68Q68 88 52 89Q35 90 28 74','#91ffff')
  for(const [x,y,r] of [[57,58,10],[44,72,5],[63,41,3]]){
   g.beginPath();g.arc(x,y,r,0,7);g.strokeStyle='#eeffff';g.lineWidth=1.3;g.stroke()
   g.beginPath();g.arc(x-r*.4,y-r*.45,r*.27,0,7);g.fillStyle='#fff';g.fill()
  }
 }else if(i===3){
  paint('M23 92L42 54L26 54L80 5L64 42L81 40L54 97Z',grad('#ffffad','#ffdf39','#ff981b'),2.8)
  paint('M71 17L42 50L52 48L30 86L43 55L32 52Z','#ffffdf')
  paint('M29 84L62 70L54 96L24 94Z','#8b74ee',2)
 }else if(i===4){
  paint('M33 96L7 55L10 33L29 39L43 58L39 24L59 4L71 29L65 60L81 41L96 37L95 58L68 95Z',grad('#fff1ad','#ffc82d','#cd6615'),2)
  paint('M40 25L59 6L55 32L42 84M10 35L23 48L35 91L10 55M66 66L94 40L82 58L64 91','#fff0a3')
  paint('M55 32L70 29L61 91L46 94M24 49L30 41L42 67L40 92','#d07027')
  paint('M24 50L13 39L27 46M57 28L60 12L68 28M65 59L61 88L56 90','#ffffca')
 }else{
  paint('M27 96Q21 41 80 5C57 37 50 66 84 76Q61 100 27 96',grad('#a6a0fa','#7e58d6','#352a73'),2.4)
  paint('M34 84Q28 46 71 17Q39 57 60 78Z','#ffdd84')
  paint('M76 34Q78 46 89 48Q78 49 76 62Q73 49 64 48Q74 46 76 34','#fff1a2',1.5)
 }
 return c
}

