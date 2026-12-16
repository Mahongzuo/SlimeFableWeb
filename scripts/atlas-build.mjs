import { adaptClimate } from './atlas-climate.mjs';
import { couture, humanRig } from './atlas-couture.mjs';
import { adaptRails } from './atlas-rails.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { stableComposite, stablePaving, stableShadowSampling, stableTerrain, stableWater, stablePalace } from './atlas-lighting.mjs';
const root = path.resolve('src/world-atlas/series/world-slices/upstream'),
  dir = root + '/src';
function replace(s, a, b) {
  if (!s.includes(a)) throw Error('Upstream changed: ' + a);
  return s.replace(a, () => b);
}
// Apply only to the mounted phone volume. Keep map data, height samples,
// landmarks and interaction distances identical to desktop.
function mobileVolume(name, source) {
  if(name==='terrain.js'){
    source=replace(source,'Math.min(18, (navigator.hardwareConcurrency','Math.min(window.mobileScale?3:18, (navigator.hardwareConcurrency');
  }
  if(name==='vegetation.js'){
    source=replace(source,'const ranges = sp.tiny ?',`const ranges = window.mobileScale
      ? sp.tiny ? [[0,24,24,1],[24,74,48,0]]
        : sp.small ? [[0,22,24,1],[22,65,48,0],[65,175,80,0]]
        : [[0,36,32,3],[36,115,64,2],[115,480,128,0]]
      : sp.tiny ?`);
    source=replace(source,'keep: i === 0 ? 60 : 0','keep: i === 0 ? (window.mobileScale?14:60) : 0');
  }
  if(name==='grass.js'){
    source=replace(source,'const rings = [',`const rings = window.mobileScale ? [
      ring(.43, 18, 4, 2, [-2,-1,12,17], 1),
      ring(.88, 48, 2, 1, [12,17,32,46], 2)
    ] : [`);
  }
  return source;
}
export async function volume(n) {
  const map = dir + '/maps/vol' + n,
    plugins = [
      {
        name: 'atlas',
        setup(b) {
          if (n === 3) b.onLoad({filter:/[\\/](?:render[\\/]props|vol3[\\/](?:palace|streets)|world[\\/]kit)\.js$/}, a => {
            const name = path.basename(a.path);
            const source = stablePalace(name, fs.readFileSync(a.path,'utf8').replaceAll('\r',''), replace);
            return {contents: name === 'props.js' ? adaptClimate(name, source, replace)
              : name === 'palace.js' ? adaptRails(a.path.replaceAll('\\','/'), source, replace) : source, loader:'js'};
          });
          b.onLoad({filter:/[\\/](?:render[\\/](?:uniforms|props|foliage)|world[\\/](?:sky|vegetation|grass|instances)|terrain[\\/]terrain)\.js$/},a=>({
            contents:mobileVolume(path.basename(a.path),adaptClimate(path.basename(a.path),fs.readFileSync(a.path,'utf8').replaceAll('\r',''),replace)),loader:'js'
          }));
          couture(b,n,replace);
          b.onResolve({filter:/^@atlas-meadow$/},()=>({path:path.resolve('src/home/foliage/meadow-lod.js')}));
          b.onResolve({filter:/^@atlas-rails$/},()=>({path:path.resolve('scripts/atlas-rails.mjs')}));
          b.onLoad({filter:/[\\/](?:countries[\\/]iceland|vol2[\\/]countries[\\/]italy|vol3[\\/]palace|vol4[\\/]paths|vol5[\\/]districts)\.js$/}, a=>({
            contents:adaptRails(a.path.replaceAll('\\','/'),fs.readFileSync(a.path,'utf8').replaceAll('\r',''),replace),
            loader:'js',
          }));
          b.onResolve({ filter: /^@map\// }, (a) => ({ path: map + '/' + a.path.slice(5) }));
          // r170 DataTexture (including skeleton and material uniforms) uploads the whole image.
          b.onLoad({ filter: /three\.module\.min\.js$/ }, (a) => ({
            contents: replace(
              fs.readFileSync(a.path, 'utf8'),
              'const o=t.updateRanges;if(0===o.length)',
              'const o=t.updateRanges??[];if(0===o.length)',
            ),
            loader: 'js',
          }));
          b.onResolve({ filter: /^three$/ }, () => ({ path: root + '/three/three.module.min.js' }));
          b.onResolve({ filter: /^@atlas-pedestrians$/ }, () => ({
            path: path.resolve('src/world-atlas/collision/pedestrians.ts'),
          }));
          b.onResolve({ filter: /^@atlas-vehicles$/ }, () => ({
            path: path.resolve('src/world-atlas/collision/vehicles.ts'),
          }));
          b.onLoad({ filter: /[\\/]world[\\/]life\.js$/ }, (a) => {
            let source = fs.readFileSync(a.path, 'utf8').replaceAll('\r', '');
            // The original numeric counter must not overwrite the injected vehicle controller.
            source = source.replaceAll('this.vehicles', 'this.vehicleCount');
            source = replace(source, '[0, 36, 48, 0b0011], [36, 150, 96, 0b0110], [150, 1500, 320, 0]', '[0, 49, 48, 0b0011], [49, 120, 96, 0b0110], [120, 1500, 320, 0]');
            source = replace(source, 'this.cache.set(key, this.makeLevels(category, kind))', 'this.cache.set(key, this.world.models.levels(category,kind,this.makeLevels(category,kind)))');
            source = replace(source, '[0, 90, 64, 0b0011], [90, 420, 128, 0b0110], [420, 2200, 400, 0b0100]', '[0, 131, 64, 0b0011], [131, 420, 128, 0b0110], [420, 2200, 400, 0b0100]');
            source = replace(source, 'geometry: personGeometry(kind, i)', 'geometry: this.world.models.crowd(kind,i)');
            source = "import { AtlasPedestrians } from '@atlas-pedestrians';\nimport { AtlasVehicles } from '@atlas-vehicles';\n" + source;
            source = replace(source, 'const world = this.world;', `const world = this.world;
    this.pedestrians.relaxStatic();
    this.vehicles.prepare();
    for(const m of this.movers)for(const p of m.riders ? [m,...m.riders] : [m])
      if(p.name.startsWith('p:'))p.tint=world.models.swatch(p.name,p.seed,(p.act||0)*16);`);
            source = replace(source, 'this.movers = [];', 'this.movers = []; this.pedestrians = new AtlasPedestrians(world); this.vehicles = new AtlasVehicles(world); this.pedestrians.setVehicles(this.vehicles); this.vehicles.setPersonSource((w,x,z,r,out)=>this.pedestrians.queryPeople(w,x,z,r,out));');
            source = replace(
              source,
              '  finalize() {',
              '  samplePedestrian(m, time, out) { this.pedestrians.sample(m, time, out); }\n  sampleVehicle(m, time, out) { return this.vehicles.sample(m, time, out); }\n  finalize() {',
            );
            source = replace(source, 'const cam = camera.position;', 'const cam = camera.position; this.vehicles.step(t, camera, offset); this.pedestrians.step(t, camera, offset);');
            source = replace(source, 'if (m.type === 0) {', `if (m.type === 0 && m.name.startsWith('p:')) {
          this.samplePedestrian(m, t, o);
          if (!o.hidden) push(m.ctx, m.name, o.x, o.y, o.z, o.yaw, m.scale, m.seed, m.tint, o.act * 16 + o.phase);
        } else if (m.type === 0) {`);
            source = replace(
              source,
              `        } else if (m.type === 1) {
          const s = m.s0 + m.speed * t;
          m.path.at(s, o, m.lane);
          const y = o.y + m.yOff + (m.bob ? Math.sin(t * 1.7 + m.seed * 9) * m.bob : 0);
          push(m.ctx, m.name, o.x, y, o.z, o.yaw, m.scale, m.seed, m.tint, s);`,
              `        } else if (m.type === 1) {
          let s, y;
          if (this.sampleVehicle(m, t, o)) {
            if (o.hidden) continue;
            s = o.s; y = o.y;
          } else {
            s = m.s0 + m.speed * t;
            m.path.at(s, o, m.lane);
            y = o.y + m.yOff + (m.bob ? Math.sin(t * 1.7 + m.seed * 9) * m.bob : 0);
          }
          push(m.ctx, m.name, o.x, y, o.z, o.yaw, m.scale, m.seed, m.tint, s);`,
            );
            return { contents: source, loader: 'js' };
          });
          b.onLoad({ filter: /[\\/]render[\\/]rig\.js$/ }, (a) => {
            let source = fs.readFileSync(a.path, 'utf8').replaceAll('\r', '');
            const start = source.indexOf('  if (act == 0) {            // standing about');
            const end = source.indexOf('  } else if (act == 1 || act == 16)', start);
            if (start < 0 || end < 0) throw Error('Upstream changed: standing human rig');
            source = source.slice(0, start) + `  if (act == 0) {
    // Stagger idle, looking around and gestures per person, with soft transitions.
    float tempo = 9.0 + h11(rnd*61.0)*6.0;
    float beat = mod(uTime + h11(rnd*93.1)*tempo, tempo);
    float look = smoothstep(2.1, 3.0, beat)*(1.0 - smoothstep(4.1, 5.4, beat));
    float gesture = smoothstep(5.5, 6.2, beat)*(1.0 - smoothstep(7.3, 8.4, beat));
    float breathe = sin(t*1.9 + ph);
    float side = h11(rnd*37.1) < 0.5 ? -1.0 : 1.0;
    shA = 0.045*breathe + sin(t*0.7 + sideSign)*0.04;
    elA = 0.20 + sin(t*0.9 + sideSign*2.0)*0.06;
    lean = -0.03 + breathe*0.026 - look*0.06;
    headY = side*look*0.64 + sin(t*0.73)*0.07;
    headP = look*0.09 - gesture*0.13;
    if (sideSign == side) {
      shA += gesture*(0.62 + 0.14*sin(t*4.0));
      elA += gesture*(0.79 + 0.14*sin(t*3.0));
      abd += gesture*0.17;
    }
` + source.slice(end);
            source = replace(
              source,
              '  // limbs\n  if (bone == 7 || bone == 9)',
              '  float bindY = p.y;\n  // limbs\n  if (bone == 7 || bone == 9)',
            );
            source = replace(source, '  p.y += bob;\n  if (lie', `  p.y += bob;
  if ((act == 1 || act == 16) && (bone == 7 || bone == 9)) {
    // Keep the supporting shoe near the tread while the other leg swings.
    float stance = 1.0 - smoothstep(0.04, 0.44, sin(legPh + 1.9));
    float sole = 0.92 + sin(hipA)*0.5*sin(kneeA) - cos(hipA)*(0.42 + 0.5*cos(kneeA));
    p.y -= clamp(sole + bob, -0.055, 0.16)*stance*(1.0 - smoothstep(0.06, 0.50, bindY));
  }
  if (lie`);
            source = humanRig(source,replace);
            return { contents: source, loader: 'js' };
          });
          if (n === 5)
            b.onResolve({ filter: /^\.\/camera\/director\.js$/ }, () => ({ path: map + '/director.js' }));
          // Detail batches inherit the source's parcel transforms and distance culling.
          if (n === 5) b.onLoad({ filter: /[\\/]vol5[\\/]street\.js$/ }, a => {
            let source = fs.readFileSync(a.path, 'utf8');
            source=replace(source, 'm.matrixAutoUpdate = false;', "m.matrixAutoUpdate = false; m.name = 'parkedCar';");
            source=replace(source,'  // Distinct street-level',`
  // Recessed marquee lighting, individual canvas awnings and rooftop silhouettes.
  if(!home && w>6 && h>5 && v%3!==2){
    const cloth=[K.ruby,K.blue,K.teal,green,K.pink,K.gold,K.ruby,K.teal][i];
    const W=Math.min(w*.52,7.8),N=9;
    for(let j=0;j<N;j++){
      const u=(j-4)*W/N,material=j%2?ivory:cloth;
      box(g,material,u,3.19,f+.89,W/N-.012,.115,1.72);
      box(g,material,u,2.91,f+1.79,W/N-.012,.39,.08);
    }
    box(g,amber,0,3.08,f+1.12,W*.83,.067,.1);
    for(const s of [-1,1])rod(g,iron,[s*W*.45,2.41,f+.1],[s*W*.45,3.12,f+1.56],.035);
  }
  if((i===0||i===6) && h>11 && w>9 && v%4===0){
    for(let j=1;j<Math.min(5,h/3.34-1);j++){
      let y=j*3.34+.26;
      box(g,iron,0,y,f+1.02,4,.105,1.58);
      for(const x of [-1.92,-.96,0,.96,1.92])box(g,steel,x,y+.105,f+1.78,.04,.915,.046);
      box(g,iron,0,y+1.02,f+1.78,4,.055,.07);
      if(j>1)for(const dx of [-.34,.34])rod(g,iron,[-1.36+dx,y-3.21,f+1.35],[1.36+dx,y,f+1.35],.05);
    }
    if(i===0 && d>6 && !b.highrise){
      for(const x of [-1,1])for(const z of [-1,1])box(g,iron,x,h+.04,z,.14,1.63,.14);
      cyl(g,wood,0,h+1.68,0,1.62,3.1,14);
      for(const y of [1.97,3.07,4.43])cyl(g,steel,0,h+y,0,1.66,.08,14);
      cyl(g,slate,0,h+4.79,0,1.76,.15,14);
    }
  }
  // Distinct street-level`);
            return { contents:source,loader:'js' };
          });
          // Volume five animates road and rail meshes outside world.life.movers.
          // Tag the original instances at construction so gameplay reads the rendered pose.
          if (n === 5) b.onLoad({ filter: /[\\/]vol5[\\/]life\.js$/ }, a => {
            let source = fs.readFileSync(a.path, 'utf8').replaceAll('\r', '');
            source = replace(source, 'm.geometry = cache[seed ? (a.type + hash) % 12 : a.type];', 'm.geometry = cache[seed ? (a.type + hash) % 12 : a.type]; m.userData.atlasVariant=cache.indexOf(m.geometry); if(a._reg){ if(!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const bb=m.geometry.boundingBox; a._reg.spec.halfL=(bb.max.z-bb.min.z)/2; a._reg.spec.halfW=(bb.max.x-bb.min.x)/2; a._reg.spec.height=bb.max.y-bb.min.y; } if(a._reg?.active) continue;');
            source = replace(
              source,
              'cars.push({ p, m, phase, j, k, type, queue: Math.floor(l / 2) });',
              `m.userData.atlasTraffic='road';
        const _entry = { p, m, phase, j, k, type, queue: Math.floor(l / 2) };
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const _bb = m.geometry.boundingBox;
        _entry._reg = c.world.life.vehicles.registerRoadMesh({
          ctx: c, mesh: m, id: 100000 + i * 10000 + cars.length,
          halfL: (_bb.max.z - _bb.min.z) / 2, halfW: (_bb.max.x - _bb.min.x) / 2, height: _bb.max.y - _bb.min.y,
          baseRate: 1 / 18, period: 4,
          initialParam: (t) => {
            const seed = c.world.trafficSeed || 0, hash = Math.imul(seed ^ (_entry.j * 31 + _entry.k), 1664525) >>> 0;
            return t / 18 + phase + (seed ? 2 * (hash % 2) : 0);
          },
          apply: (v, out) => {
            const j0 = Math.floor(v) % 4, f = v - Math.floor(v), A = p[j0], B = p[(j0 + 1) % 4], C = p[(j0 + 2) % 4];
            let dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
            let ex = C[0] - B[0], ez = C[1] - B[1], D = Math.hypot(ex, ez); ex /= D; ez /= D;
            const stop = 0.94 - _entry.queue * 0.098;
            const u = f < 0.68 ? (f / 0.68) * stop : f < 0.79 ? stop : Math.min(1, stop + ((f - 0.79) / 0.12) * (1 - stop));
            let X = mix(A[0], B[0], 0.075 + 0.85 * u) - uz * 3, Q = mix(A[1], B[1], 0.075 + 0.85 * u) + ux * 3;
            if (f > 0.91) {
              const b = (f - 0.91) / 0.09, s = 1 - b;
              X = s * s * (B[0] - 0.075 * dx - uz * 3) + 2 * s * b * B[0] + b * b * (B[0] + 0.075 * ex * D - ez * 3);
              Q = s * s * (B[1] - 0.075 * dz + ux * 3) + 2 * s * b * B[1] + b * b * (B[1] + 0.075 * ez * D + ex * 3);
              ux = mix(ux, ex, b); uz = mix(uz, ez, b);
            }
            const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
            const Y = grade(i, X, Q) + 0.06;
            m.position.set(X, Y, Q);
            m.rotation.order = 'YXZ';
            m.rotation.y = Math.atan2(ux, uz);
            m.rotation.x = -Math.atan((grade(i, X + ux, Q + uz) - grade(i, X - ux, Q - uz)) / 2);
            out.x = X; out.y = Y; out.z = Q; out.hx = ux; out.hz = uz;
            out.speedScale = f >= 0.68 && f < 0.79 ? 0 : 1;
          },
        });
        cars.push(_entry);`,
            );
            source = replace(source, 'let m = c.mesh(car(i === 6 ? 9 : 8).g);',
              "let m = c.mesh(car(i === 6 ? 9 : 8).g); m.userData.atlasTraffic='rail';");
            source = replace(source, 'm.rotation.y = f.yaw + Math.PI / 2;',
              "m.userData.atlasTraffic='subway'; m.rotation.y = f.yaw + Math.PI / 2;");
            return { contents: source, loader: 'js' };
          });
          if (n === 4) b.onLoad({ filter: /[\\/]vol4[\\/]life\.js$/ }, a => {
            let source = fs.readFileSync(a.path, 'utf8').replaceAll('\r', '');
            source = replace(
              source,
              `  for (let j = 0; j < 5; j++)
    move(`,
              `  for (let j = 0; j < 5; j++) {
    const _rm = move(`,
            );
            source = replace(
              source,
              `      (t, m) => {
        let a = t * 0.067 + (j * T) / 5;
        m.position.x = (x + X) / 2 + (X - x - 12) * 0.5 * cos(a);
        m.position.z = z + 1.58 * sin(a);
        m.rotation.y = Math.atan2(-1.58 * cos(a), -(X - x) * 0.5 * sin(a));
      },
    );`,
              `      (t, m) => {
        if (m.userData._roadReg?.active) return;
        let a = t * 0.067 + (j * T) / 5;
        m.position.x = (x + X) / 2 + (X - x - 12) * 0.5 * cos(a);
        m.position.z = z + 1.58 * sin(a);
        m.rotation.y = Math.atan2(-1.58 * cos(a), -(X - x) * 0.5 * sin(a));
      },
    );
    _rm.userData.atlasTraffic = 'road';
    if (!_rm.geometry.boundingBox) _rm.geometry.computeBoundingBox();
    const _rbb = _rm.geometry.boundingBox;
    _rm.userData._roadReg = c.world.life.vehicles.registerRoadMesh({
      ctx: c, mesh: _rm, id: 200000 + c.i * 100 + j,
      halfL: (_rbb.max.x - _rbb.min.x) / 2, halfW: (_rbb.max.z - _rbb.min.z) / 2, height: _rbb.max.y - _rbb.min.y,
      baseRate: 0.067, period: T,
      initialParam: (t) => t * 0.067 + (j * T) / 5,
      apply: (a, out) => {
        const px = (x + X) / 2 + (X - x - 12) * 0.5 * cos(a);
        const pz = z + 1.58 * sin(a);
        const rotY = Math.atan2(-1.58 * cos(a), -(X - x) * 0.5 * sin(a));
        _rm.position.x = px; _rm.position.z = pz; _rm.rotation.y = rotY;
        out.x = px; out.y = y; out.z = pz; out.hx = cos(rotY); out.hz = -sin(rotY); out.speedScale = 1;
      },
    });
  }`,
            );
            return { contents: source, loader: 'js' };
          });
          b.onLoad({ filter: /[\\/]render[\\/]pipeline\.js$/ }, (a) => ({
            contents: replace(
              replace(
                replace(
                  stableComposite(fs.readFileSync(a.path, 'utf8').replaceAll('\r', ''), replace),
                  '// ambient occlusion from',
                  'this.local?.(this,camera); // ambient occlusion from',
                ),
                'camera.layers.set(10);',
                'this.beforeWater?.(this,camera);\n      camera.layers.set(10);',
              ),
              '// bloom\n    let src',
              'this.actor?.(this,camera);\n    // bloom\n    let src',
            ),
            loader: 'js',
          }));
          b.onLoad({ filter: /[\\/]render[\\/]water\.js$/ }, (a) => ({
            contents: adaptClimate('water.js', stableWater(fs.readFileSync(a.path, 'utf8').replaceAll('\r', ''), replace), replace),
            loader: 'js',
          }));
          b.onLoad({ filter: /[\\/]render[\\/]glsl\.js$/ }, (a) => ({
            contents: adaptClimate('glsl.js', stableShadowSampling(fs.readFileSync(a.path, 'utf8').replaceAll('\r', ''), replace), replace),
            loader: 'js',
          }));
          b.onLoad({ filter: /[\\/]terrain[\\/]materials\.glsl\.js$/ }, (a) => ({
            contents: stablePaving(fs.readFileSync(a.path, 'utf8').replaceAll('\r', ''), replace),
            loader: 'js',
          }));
          b.onLoad({ filter: /[\\/]terrain[\\/]biomes\.glsl\.js$/ }, (a) => ({
            contents: adaptClimate('biomes.js', stableTerrain(fs.readFileSync(a.path, 'utf8').replaceAll('\r', ''), replace), replace),
            loader: 'js',
          }));
        },
      },
    ];
  const bundle = async (options) =>
    (await build({ bundle: true, write: false, plugins, target: 'es2022', minify: true, ...options }))
      .outputFiles[0].text;
  const worker = await bundle({ entryPoints: [dir + '/terrain/worker.js'] });
  let main = fs.readFileSync(dir + '/main.js', 'utf8').replaceAll('\r', '');
  main = replace(main, "const RENDER = params.has('render');", 'const RENDER = false;');
  main = replace(main, 'world.update(t, camera);','window.stage?.climate?.draw(); world.update(t, camera);');
  main = replace(main, 'reversedDepthBuffer: true', 'reversedDepthBuffer: false');
  main = replace(
    main,
    'const refresh = !AMERICA || RENDER',
    "const refresh = (!AMERICA && !params.has('balanced')) || RENDER",
  );
  main = replace(main,'new Shadows(renderer, { reversed })',
    "new Shadows(renderer, params.has('mobile')?{reversed,size:512,farSize:512}:{reversed})");
  main = replace(main, 'const dpr = RENDER ? 1', 'const dpr = window.mobileScale ? window.mobileScale() : RENDER ? 1');
  main = replace(main, 'function drawFrame(t) {', `let shadowTick=0;
function drawFrame(t) {
  if(window.mobileScale && size.w!==Math.round(window.innerWidth*window.mobileScale()))resize();`);
  main = replace(main, 'samples: 4', "samples: params.has('balanced')?0:4");

  main = replace(
    main,
    'pipeline.setSize(outW, outH, ss);',
    "pipeline.setSize(outW, outH, window.mobileScale?1:params.has('balanced')?.85:ss);",
  );
  main = replace(
    main,
    'world.shadows.render(scene, camera, groundDist, {updateFar:refresh});',
    'window.stage?.beforeShadow?.();\n  if(!window.mobileScale||refresh||shadowTick++%3===0)world.shadows.render(scene, camera, groundDist, {updateFar:refresh});',
  );
  main = replace(
    main,
    'pipeline.render(scene, camera, { shimmer: shimmerFor() });',
    'pipeline.render(scene, camera, { shimmer: null });',
  );
  main =
    main.slice(0, main.indexOf('  if (!RENDER) {\n    director.start();')) +
    '  window.stage={T:THREE,world,renderer,pipeline,camera,scene,drawFrame,poseWedges,G,views,anchorLighting};\n}\n' +
    main.slice(main.indexOf('let readyResolve'));
  main += "\nimport {LIB as anchorLighting} from './render/glsl.js';";
  main +=
    n === 5
      ? "\nimport {views} from '@map/flight.js';"
      : "\nimport {VIEWS} from '@map/flight.js';function views(i){const [p,l,extra=[]]=VIEWS[i];return [[p,l],...extra].map(([p,l])=>({p,l,w:i}))}";
  const js = await bundle({
    stdin: { contents: main, resolveDir: dir },
    format: 'iife',
    define: { __WORKER__: JSON.stringify(worker), __SOUND_WORKER__: "''" },
  });
  const html =
    fs.readFileSync(dir + '/page.html', 'utf8').replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '') +
    '<style>body>*:not(#c){display:none!important}#c{width:100vw;height:100vh}</style>';
  return (
    'export async function mount(frame,balanced,mobileScale=null){await new Promise(resolve=>{frame.onload=resolve;frame.srcdoc=' +
    JSON.stringify(html) +
    '});const window=frame.contentWindow,document=window.document,location={search:mobileScale?"?balanced&mobile":balanced?"?balanced":""},Worker=window.Worker;window.mobileScale=mobileScale;' +
    js +
    ';await window.ready;return window.stage}'
  );
}
export function atlasPlugin() {
  return {
    name: 'world-atlas',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const m = req.url.match(/^\/atlas\/vol([1-5])\.js/);
        if (!m) return next();
        try {
          res.setHeader('Content-Type', 'text/javascript;charset=utf-8');
          res.end(await volume(+m[1]));
        } catch (e) {
          next(e);
        }
      });
    },
    async generateBundle() {
      for (let n = 1; n <= 5; n++)
        this.emitFile({ type: 'asset', fileName: 'atlas/vol' + n + '.js', source: await volume(n) });
    },
  };
}
