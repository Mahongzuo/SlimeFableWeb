import {riverStone} from '../home/island-art';
import type {Box} from '../slime/types';
import {stoneBoxes} from '../home/stone-contact';
import {magicTexture,magicFieldShader} from '../magic/environment-surfaces';
import {climateMaterial} from '../home/climate-material';
import {lampUniforms,lampShader} from '../home/lantern-light';
import {borderShade} from '../home/garden-borders';
import {sodLookup,sodColorGLSL,groundUniforms} from '../home/foliage/meadow-ground';
import {approachWear} from '../home/preserve-trails';
import {gardenRoads} from '../home/garden-regions';
import {riverDistance} from '../home/waterway';
import {surfaceRelief,stoneGrain} from '../home/render/surface-relief';
import {getTerrainSplatTextures} from '../home/render/terrain-splat';
import {inland, lakeEdge, pathDistance, PATHS, WORLD, ZONES, zoneAt, LAKE} from './map';
import {coastalSeabedHeightAt} from './island-coast';
import {groundCover, groundCoverShader} from '../home/procgen/ground-cover';
/** Grass tint per zone (sunlit sage-emerald Pine & Parcel / Ghibli meadow albedo), then 3-layer soil/flagstone paths & sand are splatted in PBR. */
const GRASS: Record<string, number> = {harbor:0x6ba352, park:0x72aa55, lake:0x5d9c61, farm:0x7aaa50, forest:0x548f57};
const DIRT = 0xd2b382, SAND = 0xe8d8ad, MUD = 0x87765a, SKIRT = 0x7d6b55;

/** Shared inland grass/meadow vertex color formula used by both inland terrain and seamless coastal skirt. */
export function sampleInlandGrassColor(x: number, zz: number, out: any, tint: any) {
  out.setHex(GRASS[zoneAt(x, zz)] ?? GRASS.park);
  const big = Math.sin(x * .11 + Math.sin(zz * .07) * 2) * Math.sin(zz * .13 + Math.cos(x * .05) * 2);
  const fine = Math.sin(x * 1.7 + zz * .9) * Math.sin(x * .37 - zz * 1.3);
  if (big > .32) out.lerp(tint.setHex(0x86b75e), Math.min(.40, (big - .32) * 1.05));
  else if (big < -.42) out.lerp(tint.setHex(0xb4c466), Math.min(.30, (-.42 - big) * 0.95));
  out.offsetHSL(fine * .010, 0, fine * .022);
  return out;
}
/**
 * Unified road-splat weight at (x, zz) across ALL inland zones (so gardenRoads continues seamlessly
 * across the harbor/park z=30 border without any abrupt seam or rectangular overlay tile).
 */
export function sampleTerrainRoadWeight(x: number, zz: number): number {
  const inSpawnQuay = Math.hypot(x - 10, zz - 17) < 9.55;
  if (inSpawnQuay) return 0;
  let pathW = 0;
  const p = pathDistance(x, zz);
  // Wide smooth 0..1 gradient (3.35m shoulder -> 1.55m full stone road) driving 3-layer soil + cobbles
  if (p < 3.35) pathW = Math.max(pathW, Math.min(1, (3.35 - p) / 1.80));
  // Garden road network spans harbor & south park (z <= 40, x >= -31)
  if (x >= -31 && zz <= 40) {
    const road = gardenRoads.typeAt(x, zz);
    if (road) {
      pathW = Math.max(pathW, road === 'stonepath' ? 0.96 : 0.48);
    } else {
      const nearInner =
        gardenRoads.typeAt(x + 0.85, zz) ||
        gardenRoads.typeAt(x - 0.85, zz) ||
        gardenRoads.typeAt(x, zz + 0.85) ||
        gardenRoads.typeAt(x, zz - 0.85);
      if (nearInner) {
        pathW = Math.max(pathW, 0.42);
      } else {
        const nearOuter =
          gardenRoads.typeAt(x + 1.55, zz) ||
          gardenRoads.typeAt(x - 1.55, zz) ||
          gardenRoads.typeAt(x, zz + 1.55) ||
          gardenRoads.typeAt(x, zz - 1.55);
        if (nearOuter) pathW = Math.max(pathW, 0.22);
      }
    }
  }
  return pathW;
}

/** The sand painted on the canal banks, shared with the meadow roots. */
export function sampleRiverBankSandWeight(x: number, z: number): number {
  if (z >= 31.5 || Math.hypot(x - 10, z - 17) < 9.55) return 0;
  return Math.max(0, Math.min(1, (4.8 - riverDistance(x,z)) / 1.4));
}

/** Value noise for ground colour; three taps of it cost less than one texture fetch pair and never tile. */
const groundDetailShader = `
float groundHash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); }
float groundNoise(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(groundHash(i), groundHash(i + vec2(1., 0.)), u.x), mix(groundHash(i + vec2(0., 1.)), groundHash(i + vec2(1., 1.)), u.x), u.y);
}`;

/** Ground meshes for every home zone (1 m grid) plus the island skirt round the new outline. */
const meadowGroundMaterials=new WeakMap<object,any>();
export function meadowGroundMaterial(ctx:any) {
  const cached=meadowGroundMaterials.get(ctx);if(cached)return cached;
  const T=ctx.THREE;
  const mat = ctx.mats.toon(0xffffff, {noCache: true, roughness: 0.90, metalness: 0.01}); climateMaterial(mat,'terrain'); mat.vertexColors = true;
  const splat = getTerrainSplatTextures();
  // Inject 3-layer UE-Landscape PBR splatting (learned from stylized-scene + Pine & Parcel + Meadow):
  // Painted Meadow Turf (+ undergrowth brush dabs & canopy AO) -> Damp Earth/Moss Shoulder -> Voronoi Flagstones + Pebble Speckles!
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = function(shader: any, renderer: any) {
    prevCompile.call(this, shader, renderer);
    shader.uniforms.uWildMagic={value:magicTexture(ctx)};
    shader.vertexShader='varying vec2 vWildXZ;\n'+magicFieldShader+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWildXZ=(modelMatrix*vec4(position,1.)).xz;transformed.y-=magicField((modelMatrix*vec4(position,1.)).xz).a*1.5;');
    shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec2 groundXZ = (modelMatrix * vec4(position,1.)).xz;
      vec2 pitGradient = vec2(magicField(groundXZ + vec2(1.,0.)).a - magicField(groundXZ - vec2(1.,0.)).a,
                              magicField(groundXZ + vec2(0.,1.)).a - magicField(groundXZ - vec2(0.,1.)).a);
      objectNormal = normalize(objectNormal + vec3(pitGradient.x,0.,pitGradient.y) * .75 * objectNormal.y);`);
    // Apply the burn after the ground layers and daylight so bare earth retains its charcoal.
    shader.fragmentShader = 'varying vec2 vWildXZ;\n' + magicFieldShader + shader.fragmentShader
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        vec4 wild = magicField(vWildXZ);
        float grain = fract(sin(dot(floor(vWildXZ * 18.), vec2(12.9898,78.233))) * 43758.5453);
        vec3 brokenSoil = vec3(.22,.12,.057) * (.78 + .30 * grain);
        diffuseColor.rgb = mix(diffuseColor.rgb, brokenSoil, smoothstep(.035,.40,wild.a));`)
      .replace('#include <opaque_fragment>', `
        // __LAWN_LIGHT__
        vec3 charcoal = min(outgoingLight, vec3(.012,.009,.007)) * (.6 + .75 * grain);
        outgoingLight = mix(outgoingLight, charcoal, smoothstep(.04,.77,wild.r));
        outgoingLight = mix(outgoingLight, vec3(.54,.76,.84), wild.g * .85);
        #include <opaque_fragment>`);
    if (!splat) return;
    Object.assign(shader.uniforms,lampUniforms(),groundUniforms(ctx));
    shader.fragmentShader=lampShader+shader.fragmentShader;
    shader.uniforms.uGardenShade={value:borderShade()};
    shader.uniforms.uLawnSun = ctx.U?.uSunDir ?? {value:new T.Vector3(0,1,0)};
    shader.uniforms.stoneGrain = {value: stoneGrain()};
    shader.uniforms.uTurfMap = {value: splat.turfAlbedo};
    shader.uniforms.uTurfNorm = {value: splat.turfNormal};
    shader.uniforms.uFlagMap = {value: splat.flagstoneAlbedo};
    shader.uniforms.uFlagNorm = {value: splat.flagstoneNormal};
    shader.uniforms.uSandMap = {value: splat.sandAlbedo};
    shader.uniforms.uSandNorm = {value: splat.sandNormal};
    // This material already uses all sixteen fragment samplers on WebGL2.
    shader.vertexShader = sodLookup+'varying float vSod;attribute vec2 aSplat;\nvarying vec3 vTurfWorld;\nvarying vec2 vSplat;\n' +
      shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvTurfWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSplat = aSplat;vSod=sodAt(vTurfWorld.xz);');
    shader.uniforms.uLakeShape = {value: new T.Vector4(LAKE.center[0], LAKE.center[1], LAKE.rx, LAKE.rz)};
    shader.uniforms.uLakeLevel = {value: LAKE.level};
    shader.uniforms.uGroundCover = groundCover.uniform;
    shader.uniforms.uGroundCoverRect = {value: groundCover.rect};
    shader.uniforms.uLakeTime = ctx.U?.uTime ?? {value: 0};
    shader.fragmentShader = sodColorGLSL + 'varying float vSod;uniform vec3 uLawnSun;uniform sampler2D uGardenShade;\n' + surfaceRelief + '\n' + groundCoverShader + groundDetailShader + '\n' + 'uniform sampler2D uTurfMap, uTurfNorm, uFlagMap, uFlagNorm, uSandMap, uSandNorm;\nuniform vec4 uLakeShape;\nuniform float uLakeLevel, uLakeTime;\nvarying vec3 vTurfWorld;\nvarying vec2 vSplat;\n' +
      shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 turfUV = vTurfWorld.xz * 0.28;
      vec2 flagUV = vTurfWorld.xz * 0.36;
      vec2 sandUV = vTurfWorld.xz * 0.25;
      // Two scales of the turf map, the coarse one turned, so no tile grid shows from the air
      vec3 turfTex = mix(texture2D(uTurfMap, turfUV).rgb, texture2D(uTurfMap, mat2(.82,-.57,.57,.82) * turfUV * .19 + .37).rgb, .42);
      vec3 cover = groundCoverAt(vTurfWorld.xz);
      float groundDist = length(vViewPosition);
      vec3 groundUp = inverseTransformDirection(normalize(vNormal), viewMatrix);
      float macro = groundNoise(vTurfWorld.xz * .043) * .62 + groundNoise(vTurfWorld.xz * .17 + 31.) * .38;
      float patchN = groundNoise(vTurfWorld.xz * .61 + 7.);
      vec4 flagTex = texture2D(uFlagMap, flagUV);
      vec3 sandTex = texture2D(uSandMap, sandUV).rgb;

      // Multi-scale organic noise breakup (meadow-inspired) so path shoulders meander softly without banding
      float edgeN1 = sin(vTurfWorld.x * 1.15 + sin(vTurfWorld.z * 0.92)) * 0.5 + 0.5;
      float edgeN2 = cos(vTurfWorld.z * 2.45 - sin(vTurfWorld.x * 2.10)) * 0.5 + 0.5;
      float edgeN = edgeN1 * 0.65 + edgeN2 * 0.35;
      float mossN = sin(vTurfWorld.x * 0.42 - vTurfWorld.z * 0.38 + edgeN * 1.6) * 0.5 + 0.5;
      float soilN = sin(vTurfWorld.x * 2.7 + vTurfWorld.z * 2.3) * 0.5 + 0.5;
      float brushDab = sin(vTurfWorld.x * 3.2 + sin(vTurfWorld.z * 2.9) * 1.1) * cos(vTurfWorld.z * 3.5 - vTurfWorld.x * 1.7);
      float pebbleS = fract(sin(dot(floor(vTurfWorld.xz * 8.5), vec2(127.1, 311.7))) * 43758.5453);

      // 3-layer UE-Landscape weights: Meadow (0..0.38) -> Trampled Earth/Moss Shoulder (0.16..0.68) -> Flagstones (0.48..1.0)
      float pVal = clamp(abs(vSplat.x), 0.0, 1.0);
      float stoneBias = (flagTex.a - 0.45) * 0.36 + (edgeN - 0.5) * 0.18;
      float roadW = smoothstep(0.45, 0.72, pVal + stoneBias) * smoothstep(0.18, 0.42, pVal);
      if(vSplat.x<0.) roadW=0.;
      float coverW = smoothstep(0.08, 0.52, pVal + (edgeN - 0.5) * 0.22);
      float soilW = clamp(coverW - roadW, 0.0, 1.0);
      float grassW = clamp(1.0 - coverW, 0.0, 1.0);

      // Layer 1: Painterly meadow turf with undergrowth brush dabs & subtle canopy AO so 3D grass sits grounded
      vec3 meadow = diffuseColor.rgb * mix(vec3(1.0), turfTex * 1.05, 0.84) * mix(0.88, 1.0, coverW);
      // Carry the meadow colour underneath sparse blades. Preserve the
      // mineral, sand and trail weights at the verge.
      vec2 lawnXZ=vTurfWorld.xz;
      float lawnZone=smoothstep(.025,.56,vSod);
      float localPalette=1.-smoothstep(120.,155.,lawnXZ.y);
      float wash=smoothstep(.13,.9,meadowBand(lawnXZ)*.61+meadowBank(lawnXZ)*.39);
      vec3 turfWash=mix(diffuseColor.rgb*(.64+.37*wash),meadowPigment(wash),localPalette);
      turfWash*=sodBrush(lawnXZ);
      meadow=mix(meadow,turfWash,.68*lawnZone);
      meadow *= 1.0 + brushDab * 0.028;
      meadow = mix(meadow, meadow * vec3(1.05, 1.02, 0.88), smoothstep(0.55, 0.92, mossN) * 0.22);
      // Field-scale variation: lusher in hollows and damp ground, drier and paler on humps
      meadow *= mix(.90, 1.09, macro);
      meadow = mix(meadow, meadow * vec3(1.10, 1.05, .80), smoothstep(.56, .78, cover.b) * .34);
      meadow = mix(meadow, meadow * vec3(.80, .93, .84), max(smoothstep(.44, .24, cover.b), smoothstep(.35, .8, cover.g)) * .40);
      // Beyond the reach of the grass blades the turf keeps their clumps of light and shade
      float tuft = groundNoise(vTurfWorld.xz * 1.9) * groundNoise(vTurfWorld.xz * .74 + 13.);
      meadow *= 1. + (tuft - .27) * .62 * smoothstep(22., 60., groundDist);
      // Moss and leaf litter where trees and eaves hide the sky
      float shadeW = smoothstep(.18, .72, 1. - cover.r);
      vec3 mossSoil = mix(vec3(.19, .23, .11), vec3(.27, .21, .13), patchN) * (.82 + .30 * turfTex.g);
      meadow = mix(meadow, mossSoil, shadeW * (.34 + .30 * patchN));
      meadow *= mix(vec3(1.),vec3(.48,.58,.69),shadeW);
      // Bare earth where the slope is too steep to hold turf
      float bareW = smoothstep(.09, .24, 1. - groundUp.y + (patchN - .5) * .07);
      vec3 bareSoil = mix(vec3(.47, .37, .26), vec3(.36, .29, .21), patchN) * (.86 + .22 * turfTex.r);
      meadow = mix(meadow, bareSoil, bareW * .82);
      // Damp silt along run-off lines
      float wetW = smoothstep(.52, .86, cover.g + (patchN - .5) * .16) * (1. - bareW);
      meadow = mix(meadow, vec3(.24, .21, .15) * (.85 + .25 * turfTex.g), wetW * .46);
      // Layer 2: Warm trampled ochre-umber earth mottled with mossy grout & tiny pebble speckles
      vec3 earthBase = mix(vec3(0.65, 0.54, 0.39), vec3(0.52, 0.42, 0.31), soilN);
      vec3 soilCol = mix(earthBase, vec3(0.51, 0.57, 0.34), mossN * 0.52) * (0.90 + 0.18 * flagTex.a);
      soilCol *= 0.92 + 0.16 * smoothstep(0.72, 0.94, pebbleS) - 0.12 * smoothstep(0.24, 0.06, pebbleS);
      if(vSplat.x<0.) {
        vec3 dirt=mix(vec3(.286,.172,.084),vec3(.46,.32,.178),soilN);
        soilCol=mix(dirt,vec3(.41,.37,.23),mossN*.27)*(0.92+.14*pebbleS);
      }
      // Damp darker transition lip where turf meets trampled verge (gives crisp organic grounding)
      float lip = smoothstep(0.06, 0.28, coverW) * (1.0 - smoothstep(0.28, 0.62, coverW));
      // Layer 3: Sunlit Voronoi limestone flagstones with soft crevice AO
      float stoneAO = mix(0.84, 1.0, smoothstep(0.06, 0.52, flagTex.a));
      vec3 mineral=mineralAt(vTurfWorld.xz);
      float reliefHeight=.007*mineral.b*roadW;
      float stoneFinish=mix(.92,mineral.g+.06,smoothstep(.08,.57,flagTex.a));
      float finishWeight=roadW*(1.-clamp(vSplat.y,0.,1.));
      float plazaCoverage=0.;
      vec3 stoneCol=flagTex.rgb*stoneAO*(.80+.40*mineral.r);
      stoneCol=mix(stoneCol,vec3(.40,.395,.36)*(.84+.28*mineral.r),.36);
      stoneCol*=mix(vec3(.62,.69,.63),vec3(.91,.95,1.),smoothstep(.42,.95,pVal));

      vec3 col = meadow * grassW + soilCol * soilW + stoneCol * roadW;
      col *= 1.0 - 0.10 * lip;
      // Stippled sand along lake shore / river banks
      float sW = clamp(vSplat.y, 0.0, 1.0);
      col = mix(col, sandTex * 1.02, sW);
      // Damp lake bank: a darker band just above the waterline that laps gently up and down
      vec2 lakeD = (vTurfWorld.xz - uLakeShape.xy) / uLakeShape.zw;
      float lakeAng = atan(lakeD.y, lakeD.x);
      float lapLine = uLakeLevel + 0.05 + 0.035 * sin(uLakeTime * 0.9 + lakeAng * 3.0);
      float bankWet = (1.0 - smoothstep(lapLine, lapLine + 0.26, vTurfWorld.y)) * (1.0 - smoothstep(1.15, 1.45, length(lakeD)));
      col *= 1.0 - 0.26 * bankWet * max(sW, 0.45);
      diffuseColor.rgb = col;
      // __TERRAIN_SPLAT_END__`)
        .replace('// __LAWN_LIGHT__', `
      // Match the unlit blade shader in daylight while retaining cast shadows,
      // contact shade, surface relief, weather, paths and the original shore.
      float openSun=clamp(reflectedLight.directDiffuse.g/max(.01,diffuseColor.g),0.,1.);
      float lawn=grassW*lawnZone*(1.-sW)*(1.-plazaCoverage)*(1.-bareW)*(1.-wetW*.8)
                 *(1.-mantle)*(1.-smoothstep(.01,.3,wild.a))*smoothstep(.06,.44,uLawnSun.y);
      vec3 undergrowth=sodSeason(turfWash)*mix(vec3(.38,.50,.65),vec3(.94,1.,.97),openSun);
      undergrowth*=mix(.45,1.,cover.r)*(.81+.19*patchN+.12*brushDab)*(1.-.07*surfaceWet);
      outgoingLight=mix(outgoingLight,undergrowth,.94*lawn);
      outgoingLight+=diffuseColor.rgb*lanternIrradiance(vTurfWorld)*(1.+surfaceWet*.23);
      // Soft contact and moss under planted borders, integrated into the
      // same surface as the path. Snow and fresh excavation cover the wash.
      float bed=texture2D(uGardenShade,(lawnXZ-vec2(-32.,2.))/64.).r;
      bed*=1.-max(mantle,smoothstep(.01,.30,wild.a));
      outgoingLight*=mix(vec3(1.),vec3(.43,.51,.57),bed*(.86+.14*brushDab));
      outgoingLight=mix(outgoingLight,outgoingLight.g*vec3(.91,.84,.52),bed*grassW*.38);
      `)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,stoneFinish,finishWeight);
      roughnessFactor=mix(roughnessFactor,.58,wetW*grassW*.7);
      roughnessFactor=mix(roughnessFactor,.87,mantle);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      // 3D world-space normal bevels for flagstones, meadow turf & beach sand
      vec3 tN = texture2D(uTurfNorm, vTurfWorld.xz * 0.28).xyz * 2.0 - 1.0;
      vec3 fN = texture2D(uFlagNorm, vTurfWorld.xz * 0.36).xyz * 2.0 - 1.0;
      vec3 sN = texture2D(uSandNorm, vTurfWorld.xz * 0.25).xyz * 2.0 - 1.0;
      float nRoadW = smoothstep(0.42, 0.72, vSplat.x);
      float nSandW = clamp(vSplat.y, 0.0, 1.0);
      vec2 slopeXZ = mix(tN.xy * 0.22, fN.xy * 0.76, nRoadW)*(1.-plazaCoverage);
      slopeXZ = mix(slopeXZ, sN.xy * 0.32, nSandW);
      vec3 wPerturb = normalize(vec3(slopeXZ.x, 1.0, slopeXZ.y));
      vec3 vPerturb = normalize((viewMatrix * vec4(wPerturb, 0.0)).xyz);
      normal = normalize(mix(normal, vPerturb, .65 * (1.-mantle) * (1. - .72 * smoothstep(.02,.48,wild.a))));
      normal=normalFromHeight(normal,-vViewPosition,reliefHeight*(1.-sW)*(1.-mantle));`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      // Sky visibility dims sky light everywhere, and stands in for sun shadow beyond the shadow map's reach
      float skyOpen = mix(.50, 1., mix(cover.r,1.,mantle));
      reflectedLight.indirectDiffuse *= skyOpen;
      reflectedLight.directDiffuse *= mix(1., mix(.56, 1., cover.r), (1.-mantle)*smoothstep(48., 96., groundDist));`);
  };
  mat.customProgramCacheKey = () => prevKey + '-pbr-splat-wild-v10';
  mat.needsUpdate = true;
  meadowGroundMaterials.set(ctx,mat);
  return mat;
}

export function buildInlandGround(ctx:any,boxes?:Box[]){
  const T=ctx.THREE,group=new T.Group(),mat=meadowGroundMaterial(ctx);
  group.name='inland-ground';
  groundCover.init(inland, WORLD.min, WORLD.max);
  const c = new T.Color(), tint = new T.Color();
  for (const z of ZONES) {

    const w = z.max[0] - z.min[0], h = z.max[1] - z.min[1], geo = new T.PlaneGeometry(w, h, w, h); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3), splats = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + (z.min[0] + z.max[0]) / 2, zz = pos.getZ(i) + (z.min[1] + z.max[1]) / 2, y = inland(x, zz);
      pos.setXYZ(i, x, y, zz);
      sampleInlandGrassColor(x, zz, c, tint);
      const pathW = sampleTerrainRoadWeight(x, zz);
      let sandW = 0;
      const e = lakeEdge(x, zz);
      if (e < 1.28) {
        const sw = Math.min(1, (1.28 - e) / .18);
        sandW = Math.max(sandW, y < LAKE.level - .2 ? sw * 0.45 : sw);
        if (y < LAKE.level - .2) c.lerp(tint.setHex(MUD), sw);
      }
      if (z.id === 'harbor' || z.id === 'park') sandW = Math.max(sandW, sampleRiverBankSandWeight(x, zz));
      colors.set([c.r, c.g, c.b], i * 3);
      const approach=approachWear(x,zz);
      splats.set([approach>0 && pathW<.3 ? -.80*approach : pathW, sandW], i * 2);
    }
    geo.setAttribute('color', new T.BufferAttribute(colors, 3));
    geo.setAttribute('aSplat', new T.BufferAttribute(splats, 2));
    geo.computeVertexNormals();
    // Match exact continuous analytic normals along BOTH outer WORLD border and internal zone seams (zero lighting crease!)
    const normAttr = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vz = pos.getZ(i);
      const onOuter =
        Math.abs(vx - WORLD.min[0]) < 1.5 || Math.abs(vx - WORLD.max[0]) < 1.5 ||
        Math.abs(vz - WORLD.min[1]) < 1.5 || Math.abs(vz - WORLD.max[1]) < 1.5;
      const onZoneSeam =
        Math.abs(vx - z.min[0]) < 0.5 || Math.abs(vx - z.max[0]) < 0.5 ||
        Math.abs(vz - z.min[1]) < 0.5 || Math.abs(vz - z.max[1]) < 0.5;
      if (onOuter || onZoneSeam) {
        const eps = 0.65;
        const hFn = onOuter ? coastalSeabedHeightAt : inland;
        const nx = hFn(vx - eps, vz) - hFn(vx + eps, vz);
        const ny = 2 * eps;
        const nz = hFn(vx, vz - eps) - hFn(vx, vz + eps);
        const inv = 1 / Math.hypot(nx, ny, nz);
        normAttr.setXYZ(i, nx * inv, ny * inv, nz * inv);
      }
    }
    normAttr.needsUpdate = true;
    const mesh = new T.Mesh(geo, mat); mesh.name = `ground-${z.id}`; mesh.receiveShadow = true; group.add(mesh);
  }
  // Outer coastline, stratified cliffs, beaches and seabed are sculpted by IslandCoastSystem (zero overlap).
  void WORLD; void SKIRT;
  // stones along both verges of every path (low steps, outside the travelled lane)
  const stones: [number, number, number][] = [];
  for (const path of PATHS) for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len;
    for (let d = 0; d < len; d += .55 + ((d * 13.7) % 1) * .5) for (const side of [-1, 1]) { const x = ax + (bx - ax) * d / len + nx * side * 2.15, zz = az + (bz - az) * d / len + nz * side * 2.15; if (zoneAt(x, zz) !== 'harbor' && pathDistance(x, zz) > 1.9 && !gardenRoads.typeAt(x, zz)) stones.push([x, zz, (d * 7.1 + side) % 1]); }
  }
  const sm = new T.InstancedMesh(riverStone(1).scale(.16,.16,.16), ctx.mats.toon(0xffffff), stones.length); sm.name = 'path-stones-fx';
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  stones.forEach(([x, zz, r], i) => { e.set(r * 3, r * 9, 0); q.setFromEuler(e); m.compose(new T.Vector3(x, inland(x, zz) + .02, zz), q, new T.Vector3(1 + r, .55 + r * .3, .9 + r * .6)); sm.setMatrixAt(i, m); sm.setColorAt(i, c.setHex(0xbdb5a2).offsetHSL(0, 0, (r - .5) * .12)); });
  sm.castShadow = sm.receiveShadow = true; group.add(sm);
  boxes?.push(...stoneBoxes(sm,'path-stone'));
  ctx.scene.add(group);
  return group;
}
