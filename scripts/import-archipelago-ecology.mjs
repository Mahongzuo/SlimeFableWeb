import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname} from 'node:path';

const textPath = 'src/home/ecology/roster.txt';
const destination = 'public/models/ecology';
const packSlugs = {
  deep:'open-ocean-and-deep-sea-life', giants:'ocean-giants-kit', reef:'underwater-reef-worlds',
  tackle:'harbor-and-tackle', fossil:'dinosaurs-and-prehistoric-life', reptiles:'reptiles-amphibians-and-minibeasts',
};
const vinish = {
  insects:['insects','https://vinish-models.pages.dev/insects'],
  freshfish:['freshwater-fish','https://vinish-models.pages.dev/freshwater-fish'],
  sealife:['sea-life','https://models.vinish.dev/sealife'],
  animals:['animals','https://models.vinish.dev/animals'],
  wildlife:['wildlife','https://models.vinish.dev/wildlife'],
};
const slug = (name) => name.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const pilotIds = new Set([
  'humpback-whale','bottlenose-dolphin','whale-shark','orca','sawfish','common-octopus','seahorse','lobster',
  'five-arm-starfish','giant-isopod','viperfish','narwhal','rhino','koala','greathornbill','hoopoe','praying-mantis','elephant',
  'triceratops','stegosaurus','woolly-mammoth','smilodon','plesiosaurus','ichthyosaurus',
]);
const get = async (url) => {
  for (let attempt=1; ; attempt++) {
    try {
      const response = await fetch(url,{signal:AbortSignal.timeout(45000)});
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return response;
    } catch (error) {
      if (attempt === 3) throw error;
    }
  }
};
const title = (asset) => asset.title.split(' (')[0].toLowerCase();
function inspect(buffer) {
  if(buffer.toString('ascii',0,4)!=='glTF'||buffer.length!==buffer.readUInt32LE(8)) throw new Error('Invalid GLB');
  const json = JSON.parse(buffer.toString('utf8',20,20+buffer.readUInt32LE(12)));
  const triangles = json.meshes.flatMap(mesh=>mesh.primitives).filter(p=>(p.mode??4)===4)
    .reduce((total,p)=>total+json.accessors[p.indices??p.attributes.POSITION].count/3,0);
  return {bytes:buffer.length,triangles,clips:(json.animations??[]).map(a=>a.name??''),
    sha256:createHash('sha256').update(buffer).digest('hex'),asset:json.asset};
}

let block;
const rows=[];
for(const raw of (await readFile(textPath,'utf8')).split(/\r?\n/)){
  const line=raw.trim();
  if(!line || line.startsWith('#')) continue;
  if(line.startsWith('@')) {block=line.slice(1).split(' ');continue;}
  const [kind,zone,provider]=block;
  const [model,name,motion,length,id=slug(model),legacy='']=line.split('|');
  rows.push({id,name,kind,zone,model,provider,motion,length:Number(length),legacy:legacy?legacy.split(','):[]});
}
// Only the original 200 file-backed roster records are imported. The 16 rigged guests are built in TypeScript.
const counts = Object.fromEntries(['land','fresh','sea','prehistoric'].map(k=>[k,rows.filter(x=>x.kind===k).length]));
if (new Set(rows.map(x=>x.id)).size!==200||JSON.stringify(counts)!=='{"land":85,"fresh":20,"sea":70,"prehistoric":25}') throw new Error(JSON.stringify(counts));
if(rows.filter(r=>pilotIds.has(r.id)).length!==24) throw new Error('Pilot roster must have 24 species');
const pilot = process.argv.includes('--pilot');
const chosen=pilot?rows.filter(row=>pilotIds.has(row.id)):rows;
const packs=Object.fromEntries(await Promise.all(Object.entries(packSlugs)
  .filter(([provider])=>chosen.some(row=>row.provider===provider))
  .map(async ([provider,pack])=>{
    const {data}=await (await get('https://3dassets.dev/api/v1/packs/'+pack)).json();
    return [provider,new Map(data.assets.map(a=>[title(a),a]))];
  })));
const {packs:gobPacks}=await (await get('https://gobkit.com/api/free')).json();
const gob=new Map(gobPacks.filter(p=>/animal|dino/i.test(p.name)).flatMap(p=>p.models.map(model=>[model.name,model])));
const previous = JSON.parse(await readFile('src/home/ecology/catalog.generated.json','utf8').catch(()=>'[]'));
const previousById=new Map(previous.map(row=>[row.id,row]));
await mkdir(destination,{recursive:true});
const results=new Array(chosen.length);
let cursor=0;
async function consume(){
  for(let i=cursor++;i<chosen.length;i=cursor++){
    const {provider,model,...row}=chosen[i];
    if(provider==='original'){
      results[i]={...row,source:{creator:'SlimeFable Web',license:'原创',page:''},model:''};
      continue;
    }
    const local=provider==='local';
    const file=local?`public/models/${model}.glb`:`${destination}/${row.id}.glb`;
    const asset=packs[provider]?.get(model.toLowerCase());
    const v=vinish[provider];
    const url=asset?.cdnUrl??gob.get(model)?.url??(v?`${v[1]}/${model}.glb`:null);
    if(!local&&!url) throw new Error(`Missing source for ${provider}/${model}`);
    const prior=previousById.get(row.id);
    let data=await readFile(file).catch(()=>null);
    if(!local&&(!data||prior?.source.url!==url)){
      data=Buffer.from(await (await get(url)).arrayBuffer());
      inspect(data);
      await mkdir(dirname(file),{recursive:true});
      await writeFile(file,data);
    }
    const {asset:raw,...stats}=inspect(data);
    const source=local?{
      creator:raw.extras?.author??'见仓库原动物署名',license:raw.extras?.license??(raw.copyright?.includes('CC BY')?'CC BY 4.0':'CC0'),
      page:raw.extras?.source??(model.startsWith('ranch/')?'/models/ranch/NOTICE.md':'https://vinish.dev/free-3d-models/'),
      credit:raw.copyright,
    }:asset?{
      creator:asset.contributor.name,license:'CC0',page:asset.url,url,generated:asset.aiGenerated,
    }:v?{
      creator:'vinish.dev',license:'CC BY 4.0',page:`https://vinish.dev/free-3d-models/${v[0]}`,url,credit:raw.copyright,
    }:{creator:'Gobkit',license:'CC0',page:'https://gobkit.com/freebies',url};
    const far=local&&await readFile(file.replace('.glb','-far.glb')).then(()=>true,()=>false)
      ?file.replace('public','').replace('.glb','-far.glb'):undefined;
    results[i]={...row,model:file.replace('public',''),far,axis:asset?'auto':'+z',source,...stats};
  }
}
const jobs=await Promise.allSettled(Array.from({length:10},consume));
const failures=jobs.filter(r=>r.status==='rejected');
if(failures.length) throw new AggregateError(failures.map(r=>r.reason),'Asset import failed');
await writeFile('src/home/ecology/catalog.generated.json',JSON.stringify(results,null,2)+'\n');
const notice=['# 群岛生态动物素材','','项目调整了显示比例、场景光照和动作编排，保留原始素材署名。各资产原作者公布的许可为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 或 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。','','|名称|作者与原页|许可|','|---|---|---|',
  ...results.map(a=>`|${a.name}|${a.source.page?`[${a.source.creator}](${a.source.page})`:a.source.creator}|${a.source.license}${a.source.generated?'，原作者披露 AI 参与':''}|`), ''];
await writeFile(`${destination}/NOTICE.md`,notice.join('\n'));
console.log(JSON.stringify({counts,imported:results.length,proceduralGuests:16,above500KiB:results.filter(r=>r.bytes>512000).map(r=>r.id),
  bytes:results.reduce((sum,r)=>sum+(r.bytes??0),0)},null,2));
