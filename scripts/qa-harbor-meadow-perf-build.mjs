// This build is used only for isolated performance comparisons.
import {build} from 'vite';
import {resolve} from 'node:path';

const old = '(globalThis.__meadowPerf === "old")';
const fast = '(globalThis.__meadowPerf === "fast")';
const noSports = '(globalThis.__meadowPerf === "no-sports")';
const oldHarbor = `
  root.add(createChunkedGrassISM(
    {...z, ground}, 4100, {min: [-30, -34], max: [36, 30]}, (x, zz) => {
      const jitter = .22 * Math.sin(x * .45 + zz * .35);
      const onRoad = [[0,0],[.45,0],[-.45,0],[0,.45],[0,-.45]]
        .some(([dx,dz]) => gardenRoads.typeAt(x+dx, zz+dz));
      const onPlanter =
        (Math.abs(x-2.2)<2.05 && Math.abs(zz-11.3)<1.1) ||
        (Math.abs(x-2.2)<1.65 && Math.abs(zz-23.6)<.9) ||
        (Math.abs(x-22.7)<1.45 && Math.abs(zz-12.8)<.9) ||
        (Math.abs(x-22.4)<1.55 && Math.abs(zz-29.5)<.9) ||
        Math.hypot(x-3,zz-29)<2.45;
      return Math.hypot(x-10,zz-17)<10.6 || riverDistance(x,zz)<4.7 ||
        onRoad || onPlanter || harborTrees.some(([tx,tz,r])=>Math.hypot(x-tx,zz-tz)<r) ||
        ground(x,zz)<SEA_LEVEL+.46+jitter;
    }, [0x6fb84d,0xffe066,0xffb8cc,0xffffff],
  ));`;

function replace(source, anchor, replacement) {
  if (!source.includes(anchor)) throw new Error('Missing meadow benchmark anchor: ' + anchor);
  return source.replace(anchor, replacement);
}

function choose(whenFast, otherwise = '') {
  return '${' + fast + ' ? ' + JSON.stringify(whenFast) + ' : ' + JSON.stringify(otherwise) + '}';
}

function transform(source, id) {
  id = id.replaceAll('\\', '/');
  if (id.endsWith('/src/game/game.ts')) {
    const mount = 'new SportsPark(ctx,this.save.data.life,c=>this.sports.open(c))';
    source = replace(source, mount, noSports + ' ? {ready:Promise.resolve(),boxes:[],footprints:[],surfaces:[],fluids:[],spots:[]} : ' + mount);
    const land = 'bindSportSite(expansions,this.save.data.life.sports?.site);';
    source = replace(source, land, 'if (!' + noSports + ') ' + land);
    const bounds = 'bounds.max[0]=Math.max(bounds.max[0],this.sportsPark.courts[4].x+116);';
    return replace(source, bounds, 'if (!' + noSports + ') ' + bounds);
  }
  if (id.endsWith('/src/zones/harbor.ts')) {
    source = source.replaceAll('\r\n', '\n');
    source = replace(source, 'import {riverCenter, riverLevel}', 'import {riverCenter, riverDistance, riverLevel}');
    const anchor = 'root.add(\n    createChunkedGrassISM(';
    return replace(source, anchor, 'if (' + old + ') {' + oldHarbor + '} else ' + anchor);
  }
  if (id.endsWith('/src/zones/park.ts')) {
    source = replace(source, '!!gardenRoads.typeAt(x, zz) || pathDistance(x, zz) < 2.45',
      '(' + old + ' ? (x>=6.7 && x<=13.3 && zz<40) : !!gardenRoads.typeAt(x, zz)) || pathDistance(x, zz) < 2.45');
    return replace(source, 'flowerSites: [[5.6,34], [15.6,34]]',
      'flowerSites: ' + old + ' ? [] : [[5.6,34], [15.6,34]]');
  }
  if (id.endsWith('/src/home/foliage/grass-ism.ts')) {
    source = replace(source, "const quaySide=theme==='harbor'||theme==='park';",
      'const quaySide=!' + old + " && (theme==='harbor'||theme==='park');");
    const magic = 'vec4 magic=magicField(root);field.x-=magic.a*1.5;';
    const field = 'vec4 field=meadowSample(root);';
    source = replace(source, field + magic, choose('', field + magic));
    const rank = 'float rank=float(id)/11264.;';
    source = replace(source, rank, rank + choose(
      'if(rank>=keep*1.15){gl_Position=vec4(2.,2.,2.,1.);vColor=vec3(0.);return;}' + field));
    const tall = 'float tall=step(1.,p.w), t=position.y;';
    return replace(source, tall, choose(magic) + tall);
  }
}

const outDir = process.argv[2];
if (!outDir || resolve(outDir) === resolve('dist')) {
  throw new Error('Pass a separate output directory for the benchmark build.');
}
await build({
  plugins: [{name: 'meadow-perf-variants', enforce: 'pre', transform}],
  build: {outDir, copyPublicDir: false, emptyOutDir: false},
});
