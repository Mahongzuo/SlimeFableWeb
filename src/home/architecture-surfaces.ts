import * as T from 'three';
import {lightSurface} from './lantern-light';
import {climateMaterial} from './climate-material';
import {homeSurfaceMaps, type HomeSurface} from './home-surface-maps';
import {createWindowGlass,tuneWindowGlass} from './window-glass';

type Finish = 'boards' | 'cladding' | 'shingles' | 'tiles' | 'timber';
type Mapping = 'uv' | 'box' | 'face' | 'vertical' | 'crosswise' | 'horizontal';
interface SurfaceOptions {mapping?: Mapping; finish?: Finish; vertexColors?: boolean; side?: T.Side; weather?: boolean|'structure'}
const maps = new Map<Finish, any>();

export function architectureMap(T: any, finish: Finish) {
  // Terrain/collision baking can also run without a browser image decoder.
  if (typeof document === 'undefined' || !document.createElementNS) return null;
  let map = maps.get(finish);
  if (!map) {
    map = new T.TextureLoader().load(`/models/architecture/${finish}.jpg`);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    maps.set(finish, map);
  }
  return map;
}

const properties: Record<HomeSurface, [roughness: number, normal: number]> = {
  timber: [.92, .62], paint: [.71, .29], bark: [1, .77], clay: [.73, .49], stone: [1, .64],
  plaster: [1, .14], brick: [1, .72], thatch: [1, .44], glaze: [.48, .14],
};
const materials = new Map<string, T.MeshStandardMaterial>();

/** Add surface detail to a loader-owned material, retaining any authored color image. */
export function applyHomeSurface(material: T.MeshStandardMaterial, surface: HomeSurface, mapping: Mapping = 'uv', mask = '') {
  const {map, normalMap, roughnessMap} = homeSurfaceMaps(surface);
  const [roughness, relief] = properties[surface];
  const mappedColor = !!material.map;
  material.name = `Home ${surface} · ${mapping}`;
  material.map ??= map;
  material.normalMap = normalMap;
  material.roughnessMap = roughnessMap;
  material.roughness = roughness;
  material.normalScale.setScalar(relief);
  material.metalness = 0;


  const masonry = surface === 'stone' || surface === 'plaster' || surface === 'brick' || surface === 'glaze';
  const width = masonry ? 1.25 : 1.65;
  const length = masonry ? 1.25 : .58;
  // Unit boxes pick a grain axis from their instance dimensions. End faces
  // keep two in-plane axes so the normal map has a valid tangent frame.
  const box = `
    vec3 face = abs(normal);
    vec3 span = vec3(1.);
    #ifdef USE_INSTANCING
      span = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    #endif
    vec3 woodPoint = position * span;
    vec2 surfacePoint;
    if (face.x > .5) {
      surfacePoint = span.y >= span.z ? woodPoint.zy : woodPoint.yz;
    } else if (face.y > .5) {
      surfacePoint = span.x >= span.z ? woodPoint.zx : woodPoint.xz;
    } else {
      surfacePoint = span.x >= span.y ? woodPoint.yx : woodPoint.xy;
    }
    vec2 finishUv = surfacePoint * vec2(${width}, ${length});
  `;
  const projection = {
    box,
    face: `
      vec3 finishNormal = abs(normal);
      vec3 finishPos = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
      vec2 faceUv = finishNormal.y > max(finishNormal.x, finishNormal.z) ? finishPos.xz :
        finishNormal.x > finishNormal.z ? finishPos.zy : finishPos.xy;
      vec2 finishUv = faceUv * ${surface === 'brick' ? '.72' : surface === 'plaster' ? '.94' : '1.25'};
    `,
    crosswise: 'vec2 finishUv = vec2(position.z * 2.25, position.x * .62);',
    horizontal: 'vec2 finishUv = vec2((position.y + position.z * .53) * 1.65, position.x * .58);',
    vertical: 'vec2 finishUv = vec2(dot(position.xz, vec2(.92,.71)) * 2.35, position.y * .72);',
    uv: '',
  }[mapping];
  material.customProgramCacheKey = () => `home-finish-${surface}-${mapping}-${mappedColor}-${mask}`;
  material.onBeforeCompile = shader => {
    if (mapping !== 'uv') {
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        ${projection}
        vNormalMapUv = vRoughnessMapUv = finishUv;
        ${mappedColor ? '' : 'vMapUv = finishUv;'}`);
    }
    // Use metre-scale projections on both sides of a trunk. A single
    // diagonal projection stretches into stripes on faces parallel to it.
    if(surface==='bark'&&!mask&&!mappedColor){
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec3 stem=vLampWorld;
        vec3 faceN=normalize(cross(dFdx(stem),dFdy(stem)));
        float alongX=smoothstep(.12,.86,abs(faceN.x));
        vec2 grainA=stem.xy*vec2(1.12,.46),grainB=stem.zy*vec2(1.12,.46)+.37;
        vec3 barkDye=mix(texture2D(map,grainA).rgb,texture2D(map,grainB).rgb,alongX);
        float plate=barkDye.r;
        float mossNoise=texture2D(map,stem.xz*.46+stem.y*.14).g;
        float rootMoss=(1.-smoothstep(.12,.94,stem.y+.64*(mossNoise-.45)))*smoothstep(.19,.63,mossNoise);
        diffuseColor.rgb*=barkDye*mix(vec3(.71,.78,.86),vec3(1.06),smoothstep(.03,1.4,stem.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.112,.155,.063)*(.55+plate),.67*rootMoss);
      `).replace('#include <normal_fragment_maps>',`
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 rx=cross(dy,normal),ry=cross(normal,dx);
        float det=dot(dx,rx);
        vec3 slope=(rx*dFdx(plate)+ry*dFdy(plate))*sign(det)/max(abs(det),1e-8);
        normal=normalize(normal-.009*slope*(1.-smoothstep(7.,24.,length(vViewPosition))));
      `);
    }else if(!mask){
      // Large cool/warm washes break up repeated white walls and roofs.
      // On palette-mapped buildings retain the authored colours and use
      // the projected roughness texture for small-scale grain.
      const tint=surface==='clay' ? 'vec3(.65,.76,.82)' :
        surface==='timber'||surface==='paint' ? 'vec3(.71,.59,.52)' : 'vec3(.79,.84,.85)';
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 pFinish=vLampWorld;
        vec2 washUV=vec2(pFinish.x+.73*pFinish.z,pFinish.y+.37*pFinish.z);
        float wash=texture2D(roughnessMap,washUV*.116).g;
        float fine=texture2D(roughnessMap,vRoughnessMapUv).g;
        float pigment=clamp((wash-${surface==='clay'?'.66':'.885'})*5.+.49,.0,1.);
        float baseShade=1.-smoothstep(.04,.62,pFinish.y+.15*(pigment-.5));
        diffuseColor.rgb*=mix(vec3(1.045),${tint},pigment);
        diffuseColor.rgb*=clamp(1.+(${surface==='clay'?'.692':'.91'}-fine)*${surface==='clay'?'1.25':'2.35'},.75,1.16);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.77,.75),baseShade);
      `);
    }
    if (mask) {
      shader.vertexShader = 'varying float homeBark;\n' + shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
        homeBark = float(${mask});`);
      shader.fragmentShader = 'varying float homeBark;\n' + shader.fragmentShader
        .replace('#include <map_fragment>', `diffuseColor *= mix(vec4(1.), texture2D(map, vMapUv), homeBark);`)
        .replace('#include <normal_fragment_maps>', `vec3 leafNormal = normal;
          #include <normal_fragment_maps>
          normal = normalize(mix(leafNormal, normal, homeBark));`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughness, roughnessFactor, homeBark);`);
    }
  };
  lightSurface(material);
}

export function homeSurfaceMaterial(surface: HomeSurface, color: number, options: SurfaceOptions = {}) {
  const {mapping = 'uv', finish, vertexColors = false, side = T.FrontSide, weather = true} = options;
  const key = `${surface}:${color}:${mapping}:${finish}:${vertexColors}:${side}:${weather}`;
  const existing = materials.get(key);
  if (existing) return existing;
  const material = new T.MeshStandardMaterial({color, side, vertexColors, map: finish ? architectureMap(T, finish) : null});
  material.userData.sharedHomeSurface = true;
  applyHomeSurface(material, surface, mapping);
  if (weather) climateMaterial(material, weather==='structure'||surface==='clay'||surface==='thatch'||surface==='plaster'?'structure':'model');
  materials.set(key, material);
  return material;
}

const nativeTimber = /^(?:treehouse-(?:platform|supports|ladder-(?:rails|rungs))|ranger-cabin-timbers|lake-village-timber|lake-benches|pier-(?:deck-planks|half-railings|lantern-frame)|park-(?:benches|solid-wood-stone)|slide-(?:ladder-platform|walkable-ramp)|pine-branches|cabin-(?:door-and-window-insets|window-lattice)|waterwheel-paddles-fx)$/;
const nativeStone = /^(?:lake-village-stonework|north-pavilion-plinth|park-fountain-stone|wild-loose-rocks|creek-(?:pebbles-fx|stone-bridge)|cabin-(?:and-post-footings|doorstep)|glade-stone-lanterns|shore-(?:boulders|pebbles-fx)|east-fishing-flat-rock|washing-stone-grooves-fx)$/;
const nativeRoof = /^(?:blue-tile-roofs|north-pavilion-(?:ridge-caps|finial)|park-stall-clay)$/;

export function nativeBuildingMaterial(z: any, name: string, color: number, options = {}) {
  if (nativeTimber.test(name)) return homeSurfaceMaterial('timber', color, {mapping: 'box'});
  if (name === 'treehouse-cabin') return homeSurfaceMaterial('timber', 0xf3e9dc, {finish: 'cladding'});
  if (name === 'north-pavilion-hip-roof') return homeSurfaceMaterial('clay', 0xf3e9dc, {finish: 'tiles'});
  if (/^(?:treehouse-trunk|pine-trunks|fallen-logs|forest-stumps|west-fallen-log)$/.test(name)) return homeSurfaceMaterial('bark', color);
  if (/^(?:fishing-wooden-buckets|stacked-firewood|pier-supports|pier-fish-barrel|waterwheel-axle-fx)$/.test(name)) return homeSurfaceMaterial('timber', color);
  if (name === 'flowerbed-brick-border') return homeSurfaceMaterial('brick', color);
  if (name === 'park-stairs-stone') return homeSurfaceMaterial('stone', color, {weather:'structure'});
  if (nativeStone.test(name)) return homeSurfaceMaterial('stone', color);
  if (nativeRoof.test(name)) return homeSurfaceMaterial('clay', color);
  return z.toon(color, options);
}

const plantMasks: Record<string, string> = {
  'nature-willow': 'color.r > color.g * 1.13 && color.b < color.g * .76',
  'nature-wisteria': 'color.r > color.g * 1.13 && color.b < color.g * .76',
  'pack-ginkgo': 'color.r < .38 && color.r > color.g * 1.12 && color.b < color.g * .83',
};

// Slots follow the shipped architecture GLBs. Null leaves glass, soil, metal and ornaments on their authored shaders.
const architectureSlots: Record<string, readonly (HomeSurface | null)[]> = {
  'pack-pavilion': ['clay', 'paint', null, 'timber', 'timber', 'stone'],
  'build-covered-bridge': ['timber', 'clay', null, 'timber'],
  'build-huizhou': ['clay', 'plaster', 'timber', 'timber', 'stone'],
  'build-moon-gate': ['clay', 'plaster', 'timber', 'stone'],
  'build-red-pagoda': ['clay', 'paint', 'timber', 'timber', 'stone'],
  'build-teahall': ['clay', 'paint', null, 'timber', 'timber', 'stone'],
  'build-thatch': ['stone', 'plaster', 'plaster', null, 'thatch', 'thatch', 'stone'],
  'pack-greenhouse': ['timber', null, null, null],
  'pack-windmill': ['timber', 'timber', 'timber', 'paint', 'stone'],
  'pasture-shelter': ['timber', 'stone', 'thatch', null],
  'watermill': ['timber', 'timber', 'clay', 'plaster', 'paint', 'stone'],
  'waterside-stilt-house': ['clay', 'paint', 'timber', 'timber', 'stone'],
  'build-lighthouse': ['plaster', null, null],
};
const architectureMasks: Record<string, string> = {
  'build-huizhou': 'color.r > .72 && color.g > .70',
  'build-moon-gate': 'color.r > .70',
  'build-red-pagoda': 'color.r > .24 && color.g < color.r * .34',
  'build-teahall': 'color.r > .24 && color.g < color.r * .34',
  'pack-windmill': 'color.r < .56 && color.r > color.g * 1.10 && color.g > color.b * 1.20',
  'watermill': 'color.r > .70',
  'waterside-stilt-house': 'color.r > .25 && color.g < color.r * .34',
  'build-lighthouse': 'color.r > .30 && (color.g > color.r * .85 || color.g < color.r * .12)',
};
const rockAssets = new Set(['tidal-rocks', 'waterside-shore-stones', 'nature-sea-arch', 'pack-basalt', 'pack-karst', 'nature-mesa', 'nature-peak', 'nature-travertine']);

export function finishLandscapeMaterial(asset: string, material: T.MeshStandardMaterial, slot: number | undefined) {
  if(material.transparent&&!material.userData.homeGlass&&
      ((asset==='pack-greenhouse'&&slot===3)||(asset==='build-lighthouse'&&slot===1))){
    const greenhouse=asset==='pack-greenhouse';
    if(greenhouse)material.color.setHex(0xa8ced7);
    tuneWindowGlass(material,greenhouse ? .19 : .38);
    return;
  }
  if (material.normalMap || material.transparent) return;
  const surface = slot !== undefined ? architectureSlots[asset]?.[slot] : null;
  const mask = plantMasks[asset];
  if (surface) {
    applyHomeSurface(material, surface, material.map ? 'uv' : surface === 'paint' || surface === 'timber' ? 'vertical' : 'face',
      material.vertexColors && !material.map ? architectureMasks[asset] : '');
    climateMaterial(material,'structure');
  } else if (mask && material.vertexColors && !material.map) {
    applyHomeSurface(material, 'bark', 'vertical', mask);
  } else if (rockAssets.has(asset)) {
    applyHomeSurface(material, 'stone', 'face');
  }
}

const paletteBuildings = new Set(['build-chapel', 'build-guildhall', 'build-villa']);
const coloredGlass=createWindowGlass(0xc4d7db,.57,true);
coloredGlass.userData.sharedHomeSurface=true;

/** These three static GLBs encode walls, roof, trim and glass in one vertex-colour mesh. */
export function finishPaletteBuilding(asset: string, mesh: T.Mesh) {
  if (!paletteBuildings.has(asset) || !(mesh.material instanceof T.MeshStandardMaterial)) return;
  const geometry = mesh.geometry, colors = geometry.getAttribute('color'), normals = geometry.getAttribute('normal');
  if (!colors || !normals) return;
  const index = geometry.getIndex(), count = index?.count ?? colors.count;
  const buckets = new Map<HomeSurface | 'glass' | null, number[]>();
  for (let i = 0; i < count; i += 3) {
    const a = index?.getX(i) ?? i, b = index?.getX(i + 1) ?? i + 1, c = index?.getX(i + 2) ?? i + 2;
    const r = (colors.getX(a) + colors.getX(b) + colors.getX(c)) / 3;
    const g = (colors.getY(a) + colors.getY(b) + colors.getY(c)) / 3;
    const blue = (colors.getZ(a) + colors.getZ(b) + colors.getZ(c)) / 3;
    const slope = Math.abs(normals.getY(a) + normals.getY(b) + normals.getY(c)) / 3;
    let surface: HomeSurface | 'glass' | null = null;
    if (asset === 'build-chapel' && slope > .28 && blue > g * 1.12 && g > r * 1.17) surface = 'clay';
    else if (asset !== 'build-chapel' && slope > .24 && r > .27 && g < r * .42 && blue < g * .68) surface = 'clay';
    else if (r > .28 && g > r * .83 && blue > g * .59 && blue < r * 1.04) surface = asset === 'build-chapel' ? 'stone' : 'plaster';
    else if (r > .07 && r < .34 && r > g * 1.32 && g > blue * 1.12) surface = 'timber';
    else if (asset==='build-chapel'&&slope<.16&&g>.18&&g>r*1.26&&blue>g*1.10) surface='glass';
    const triangles = buckets.get(surface);
    if (triangles) triangles.push(a, b, c);
    else buckets.set(surface, [a, b, c]);
  }
  if (buckets.size < 2) return;
  const original = mesh.material, indices = new (colors.count > 65535 ? Uint32Array : Uint16Array)(count);
  const materials: T.Material[] = [];
  let offset = 0;
  geometry.clearGroups();
  for (const [surface, triangles] of buckets) {
    indices.set(triangles, offset);
    geometry.addGroup(offset, triangles.length, materials.length);
    materials.push(surface==='glass'?coloredGlass:surface?homeSurfaceMaterial(surface, 0xffffff, {mapping: 'face', vertexColors: true, side: original.side}) : original);
    offset += triangles.length;
  }
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  mesh.material = materials;
}

