// Derive acceptance positions from the same placed houses as the original home and wing trials.
import fs from 'node:fs';
const dir=new URL('../src/home/islands/four-harbors/source/',import.meta.url);
const files='math materials layout meshes plants clearance masonry sanctuaries watchtower basilica temple-wings carving housing quays city walker ferry world collide'.split(' ');
const source=files.map(f=>fs.readFileSync(new URL(f+'.js',dir),'utf8')).join('\n');
const fixtures=new Function('const LV=1,QL=(h,m,l)=>m,AUTO=false,LEAFK=1,SEAK=1;\n'+source+`
 const d=buildWorld().district,doors=[],seen=new Set();
 for(const h of d.homes){const key=h.id+'-'+h.index;if(seen.has(key))continue;seen.add(key);
   doors.push({key,lane:h.lane,route:[d.at(h,h.doorX,h.doorZ+.65),d.at(h,h.doorX,h.doorZ-1.15)]});}
 const inside=[[0,-27],[8,-24.7],[0,-8],[0,-9]];
 const links=WING_LINKS.map(([id,u,v,bay])=>{const a=bay*TAU/16,p=PORTS[id];return {start:[31*sin(a),31*cos(a)],route:[[35.45*sin(a),35.45*cos(a)],fromShrine(p,u,v),fromShrine(p,...inside[id])]};});
 return {doors,links};`)();
process.stdout.write(JSON.stringify(fixtures));

