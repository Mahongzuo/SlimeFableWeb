import {syncField} from './ecology/seasons';
import * as T from 'three';
import {DragFrame} from './houses/drag-frame';
import {mobile,mobileBudget} from '../game/mobile';
import { anchorShade } from '../world-atlas/anchors/finishes';
import {gardenLanterns} from './lantern-light';
import {setHorizonQuality} from './islands/horizon';
import {ridgeSky} from './islands/ridge-wash';
import {groundCover} from './procgen/ground-cover';
import {bindFoliageUniforms} from './foliage/tree-ism';
import {gardenRain, type RainSurface} from './rain-contact';
import type {RainBody} from './rain-body';
import {precipitation} from '../world/weather/precipitation';
import {WeatherLoad} from '../world/weather/field';
import {HomeClimate} from './climate';
import {surfaceClimate} from './climate-material';
import {inland, LAKE, lakeEdge} from '../world/map';
import {riverCenter, riverLevel} from './waterway';
import {HomeRenderPipeline} from './render/pipeline';
import {OceanSystem} from './render/fft-ocean';
import {VolumetricClouds} from './render/clouds';
import {HomePostProcess} from './render/postprocess';
import {getRenderStyle, setRenderStyle, type RenderStyleMode} from './render/style-pref';
import {clampRenderParams, RENDER_PARAM_BOUNDS, type HomeRenderParams} from './render/params';
import {IslandCoastSystem} from '../world/island-coast';
import {waterWaves} from './water-waves';
import {HomeMeadows} from './foliage/grass-ism';
import {MeadowMotion} from './foliage/meadow-motion';
import {AtmosphereMotes} from './foliage/atmosphere-motes';
import {simpondLighting} from './simpond-assets';
import {tx,L} from '../i18n/locale';

const palette = {
  wood: 0x936f50, woodDark: 0x66513e, woodWeathered: 0x94806a, concrete: 0xb5b7a6, concreteWet: 0x889d95,
  concreteDark: 0x7c8c80, gravel: 0xa59e86, grass: 0x91a877, iron: 0x526560, rope: 0xb29b77, ropeWet: 0x887b62,
  safetyYellow: 0xcbab68, sand: 0xcab998, boatOffWhite: 0xe3dfca, tileRoof: 0x526b62, tileRoofDark: 0x405750, tileRoofLight: 0x788d7f,
};

export function createGardenStage() {
  const pipeline = new HomeRenderPipeline();
  const {renderer, scene, camera, sun, params} = pipeline;
  const director = new HomeClimate();
  const weather = director.weather;

  const controls = {
    enabled: false,
    target: new T.Vector3(),
    update() {
      camera.lookAt(this.target);
      camera.updateMatrixWorld();
    },
  };

  const meadowMotion = new MeadowMotion();
  const U = {
    uTime: {value: 0},
    uSun: {value: 1},
    uWind: {value: 0.5},
    uRain: {value: 0},
    uBodyRainHits: {value: Array.from({length:6},()=>new T.Vector4(0,0,0,-100))},
    uShaft: {value: 0.5},
    uSunDir: {value: new T.Vector3(0.4, 0.7, 0.5)},
    uSunColor: {value: new T.Color(0xfff1d5)},
    uDaylight: {value: 1},
    uSkyHorizon: {value: new T.Color().setRGB(0.24, 0.40, 0.48)},
    uSkyZenith: {value: new T.Color().setRGB(0.36, 0.56, 0.68)},
    uMeadowWind: meadowMotion.wind,
    uMeadowPhase: meadowMotion.phase,
    uMeadowTrail: {value: meadowMotion.trail},
    uSlimePos: {value: meadowMotion.foot},
    uGrassAlbedoScale: {value: params.grassAlbedoScale},
    uGrassSssStrength: {value: params.grassSssStrength},
    /** Graphics-preset grass density (0..1), applied per instance rank in the grass shader. */
    uGrassDensity: {value: 1},
  };

  bindFoliageUniforms(U);
  const hooks: ((t: number, dt: number) => void)[] = [];
  let scenePrepared=false;
  function prepareWorld(){
    if(scenePrepared)return;
    scenePrepared=true;
    performance.mark('sf-shader-start');
    try{pipeline.prepareScenePrograms();}
    catch(error){console.warn('Scene warm-up unavailable',error);}
    performance.mark('sf-shader-end');
  }
  const ctx: any = {
    THREE: T,
    renderer,
    scene,
    camera,
    controls,
    sun,
    P: palette,
    U,
    weather,
    pipeline,
    magicTargetSize: () => pipeline.resolvedTarget,
    prepareMagicWorld: prepareWorld,
    async finishMagicLoading() {
      // The pipeline streams newly arrived materials through StreamWarmup.
      // Only the initial spell draw fence belongs on the control-ready path.
      performance.mark('sf-lighting');
      const cover=document.getElementById('sf-entry');
      if(cover){
        cover.querySelector('progress')!.value=4;
        cover.querySelector('[role=status]')!.textContent=tx(L('预热光影…','Warming up the light…'));
      }
    },
    params,
    puddles: [
      {x: 6.1, z: 15.4, rx: 1.25, rz: 0.55, rot: 0.3},
      {x: 12.6, z: 19.2, rx: 1.45, rz: 0.57, rot: -0.5},
      {x: 3.2, z: 18.8, rx: 0.7, rz: 0.34, rot: 0.1},
    ],
    renderSlime: null as any,
    renderCombat: (draw:()=>void)=>draw(),
    rainSurface: null as null | ((x: number, z: number) => RainSurface),
    rainBody: null as null | (() => RainBody|null),
    reflectActor: null as any,
    islandCoast: null as IslandCoastSystem | null,
    ocean: null as OceanSystem | null,
    grassField: null as any,
    pressDashGrass: (from: readonly number[], to: readonly number[]) => {
      const trail = meadowMotion.trail;
      for (let i = 0; i < trail.length; i++) {
        const t = (i + .5) / trail.length;
        trail[i].set(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t,
          from[2] + (to[2] - from[2]) * t, .86);
      }
    },
    groundY: (x: number, z: number) =>
      lakeEdge(x, z) < 1
        ? Math.max(inland(x, z), LAKE.level)
        : Math.abs(x - riverCenter(z)) < 4 && z < 30
          ? Math.max(inland(x, z), riverLevel)
          : inland(x, z),
    onUpdate: (fn: (t: number, dt: number) => void) => hooks.push(fn),
    mats: {
      toon: (color: any, options: any = {}) => pipeline.createMaterial(color, options),
      flat: (color: any, opts: any = {}) => new T.MeshBasicMaterial({color, ...opts}),
      glowSprite: pipeline.glow.bind(pipeline),
    },
  };

  ctx.grassField=new HomeMeadows(ctx);

  // Every water surface shares the game clock (ripple events are stamped with U.uTime) and one detail-normal pair
  pipeline.water.uWaterTime = U.uTime;
  const waves = waterWaves(ctx);
  pipeline.water.tWaterNormal0.value = waves.normals[0];
  pipeline.water.tWaterNormal1.value = waves.normals[1];

  // Sculpted coastal shelf + dynamic island SDF + dual-cascade GPU FFT infinite ocean
  const islandCoast = new IslandCoastSystem(ctx, []);
  const ocean = new OceanSystem(renderer, pipeline.water, islandCoast.sdf, params, waves);
  ocean.mesh.onBeforeRender = r => pipeline.captureOpaque(r);
  islandCoast.onSDFChange(sdf => ocean.setIslandSDF(sdf));
  scene.add(ocean.mesh);
  pipeline.oceanHook = ocean;
  ctx.islandCoast = islandCoast;
  ctx.ocean = ocean;

  // Volumetric clouds & HDR post-processing (GTAO + Volumetric Fog + Auto Exposure + Local Tone Mapping)
  const clouds = new VolumetricClouds(pipeline.atmosphere.skyViewRT.texture);
  const postProcess = new HomePostProcess();
  pipeline.cloudHook = clouds;
  pipeline.postHook = postProcess;

  // Calibration & live tuning API (used by scripts/calibrate-home.py & ?tune=1)
  const calibApi = {
    getParams: () => ({...params}),
    setParams: (patch: Partial<HomeRenderParams>) => {
      const next = clampRenderParams({...params, ...patch});
      Object.assign(params, next);
    },
    setInstantExposure: (on: boolean) => {
      postProcess.instantExposure = on;
    },
    getStyle: () => getRenderStyle(),
    setStyle: (mode: RenderStyleMode) => {
      setRenderStyle(mode);
      postProcess.instantExposure = true;
      step(1 / 60);
      step(1 / 60);
    },
    setView: (pos: [number, number, number], target: [number, number, number], minute: number, weatherMode: any) => {
      pipeline.time = Math.max(pipeline.time, 2.0);
      director.setTime(minute);
      director.mode = weatherMode;
      director.update(director.weather.time + 120);
      controls.target.fromArray(target);
      camera.position.fromArray(pos);
      camera.lookAt(target[0], target[1], target[2]);
      camera.updateMatrixWorld();
      postProcess.instantExposure = true;
      clouds.invalidate();
      step(1 / 60);
      // Re-assert camera in case any hook adjusted it, then render clean frame
      camera.position.fromArray(pos);
      camera.lookAt(target[0], target[1], target[2]);
      camera.updateMatrixWorld();
      step(1 / 60);
    },
  };
  (window as any).__homeCalib = calibApi;
  (window as any).__groundCover = groundCover;

  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('tune')) {
    mountTuneOverlay(params, () => {
      postProcess.instantExposure = false;
    });
  }

  const updateRain = gardenRain(scene, camera, U,
    (x,z)=>ctx.rainSurface?.(x,z) ?? {height:ctx.groundY(x,z),water:false},
    ()=>ctx.rainBody?.() ?? null, ()=>pipeline.hdrTarget.height);

  const front=precipitation(T,scene,true,(x,z)=>ctx.rainSurface?.(x,z).height??ctx.groundY(x,z));
  const weatherLoad=new WeatherLoad();

  // Meadow-inspired drifting sunlit pollen (day) & soft firefly dust (night)
  const motes = new AtmosphereMotes(mobile?150:420);
  scene.add(motes.points);

  const fogDay = new T.Color(0x9bc8e2);
  const fogSunset = new T.Color(0xe69f72);
  const fogStorm = new T.Color(0x8aa1ab);
  const fogNight = new T.Color(0x162436);
  const skyNightHorizon = new T.Color().setRGB(0.018, 0.036, 0.068);
  const skyNightZenith = new T.Color().setRGB(0.008, 0.019, 0.045);
  const skyStormTint = new T.Color().setRGB(0.22, 0.28, 0.34);
  const skySunsetTint = new T.Color().setRGB(0.46, 0.28, 0.20);
  const sunDirVec = new T.Vector3();
  const focusPos = new T.Vector3(0, 0, 20);
  let time = 0;
  const lanterns=gardenLanterns(inland);
  scene.add(lanterns.root);
  let drift = 0;
  let dragFrame: DragFrame | undefined;

  function step(dt: number) {
    director.update(director.weather.time+dt);
    syncField(director);
    if(ctx.atlasFrame?.(dt)||ctx.starFrame?.(dt))return;
    time += dt;
    const {season, daylight, twilight, east, up, north} = director.sky;
    const overcast = Math.max(weather.rain, weather.cloud * 0.64, weather.snow * 0.74);

    U.uTime.value = time;
    U.uRain.value = weather.rain;
    U.uWind.value = weather.wind;
    meadowMotion.advanceWind(dt, weather.wind);
    U.uSun.value = weather.sun;
    U.uShaft.value = weather.shaft;
    U.uGrassAlbedoScale.value = params.grassAlbedoScale;
    U.uGrassSssStrength.value = params.grassSssStrength;

    surfaceClimate.season.value = season;
    surfaceClimate.snow.value = weather.cover;
    surfaceClimate.wet.value = weather.wet;

    sunDirVec.set(east, up, -north).normalize();
    setHorizonQuality(scene,U.uGrassDensity.value);
    lanterns.update(daylight);
    ridgeSky.day.value=daylight;ridgeSky.sun.value.copy(sunDirVec);ridgeSky.rain.value=overcast;
    U.uSunDir.value.copy(sunDirVec);
    simpondLighting.daylight.value = daylight;
    simpondLighting.sunDir.value.copy(sunDirVec);
    drift += dt * (0.006 + 0.019 * weather.wind);

    const slimeObj = (window as any).__slime;
    if (slimeObj?.position) {
      focusPos.set(slimeObj.position[0], slimeObj.position[1], slimeObj.position[2]);
    } else {
      focusPos.copy(controls.target);
    }

    // The sky LUT, environment probes and FFT ocean are already in the
    // captured frame. Refresh them on a camera change or the first live frame.
    const deferLighting = !!ctx.houseDrag;
    if (!deferLighting) updateLighting();
    function updateLighting() {
      pipeline.updateAtmosphereAndLights({
        sunDir: sunDirVec,
        daylight,
        twilight,
        cloud: weather.cloud,
        storminess: overcast,
        drift,
        wind: weather.wind,
        dt,
        focusPos,
      });
      U.uSunColor.value.copy(sun.color);
    }
    U.uDaylight.value = daylight;
    scene.userData.anchorShade = anchorShade(daylight, twilight, overcast);
    const nightAmt = 1 - Math.min(1, Math.max(0, (daylight - 0.04) / 0.44));
    U.uSkyHorizon.value
      .setRGB(0.24, 0.40, 0.48)
      .lerp(skySunsetTint, twilight * 0.42 * daylight)
      .lerp(skyStormTint, overcast * 0.45 * daylight)
      .lerp(skyNightHorizon, nightAmt);
    U.uSkyZenith.value
      .setRGB(0.36, 0.56, 0.68)
      .lerp(skySunsetTint, twilight * 0.24 * daylight)
      .lerp(skyStormTint, overcast * 0.45 * daylight)
      .lerp(skyNightZenith, nightAmt);

    // Keep Three.js built-in scene.fog negligible so volumetric fog & aerial perspective in post-process own the look (no double-fog!)
    const fog = scene.fog as T.FogExp2;
    if (fog) {
      fog.color.copy(fogDay).lerp(fogSunset, twilight * 0.72).lerp(fogStorm, overcast * 0.65).lerp(fogNight, 1 - daylight);
      fog.density = 0.00004;
    }

    for (const fn of hooks) fn(time, dt);
    if(ctx.historyDuelActive?.())return;

    if(ctx.houseDrag){
      dragFrame??=new DragFrame();
      dragFrame.draw(renderer,camera,ctx.houseDrag,renderIsland);
    }else{
      dragFrame?.reset();
      renderIsland();
    }

    function renderIsland(){
      if (deferLighting) updateLighting();
      // Queue shader variants for all orientations once, before the first
      // visible pass would otherwise have to compile them draw by draw.
      prepareWorld();
      const pos = slimeObj?.position;
      meadowMotion.updateContact(dt, slimeObj, pos ? ctx.grassField.groundAt(pos[0], pos[2]) : null);
      ctx.grassField.update(camera,U.uSlimePos.value,U.uGrassDensity.value);

      ocean.syncCameraAndEnv(camera, sun.color, daylight, overcast, Math.min(1, weather.cloud + params.cloudCoverageBias));

      const blocked=ctx.weatherBlocked?.()??false;
      const pressure=weatherLoad.sample(dt,ctx.weatherAuto);
      front.update(camera,camera.position,null,pipeline.hdrTarget.height,ctx.weatherPreset??'medium',
        dt,weather.wind,daylight,sunDirVec,weather.snow,weather.rain,blocked,pressure);
      motes.update(time, daylight, sunDirVec, sun.color, weather.wind, weather.rain, weather.snow, camera.position);
      updateRain(time,blocked);
      pipeline.atmosphere.skyDomeMat.uniforms.uRainbow.value=weather.rainbow;

      groundCover.update(time, renderer, scene, [ocean.mesh]);
      const fogDens = (0.00014 + 0.00095 * weather.fog * weather.fog + 0.00038 * weather.rain) * params.fogDensityScale;
      ctx.renderCombat(()=>pipeline.render(
        dt,
        {
          sunDir: sunDirVec,
          daylight,
          cloud: weather.cloud,
          wind: weather.wind,
          fog: weather.fog,
          storminess: overcast,
          fogDensity: fogDens,
          weatherPressure:pressure,
          rain: weather.rain,
        },
        {inOcean: ocean.isOceanAt(focusPos.x, focusPos.z) || (pipeline.inlandWaterLevel(focusPos.x,focusPos.z)??-Infinity)>focusPos.y-.28, render: (pass: any) => ctx.renderSlime?.(pass)},
        ctx.reflectActor,
      ));
    }
  }

  function run() {
    let last = performance.now();
    let first=true;
    renderer.setAnimationLoop((stamp:number) => {
      if(mobile&&!mobileBudget.due(stamp,()=>ctx.adjustMobile?.()))return;
      const now = performance.now();
      step(Math.min(0.05, (now - last) / 1000));
      if(first){performance.mark('sf-frame');first=false;}
      last = now;
    });
  }

  function bench(frames = 8) {
    const t = performance.now();
    for (let i = 0; i < frames; i++) step(1 / 60);
    renderer.getContext().finish();
    return (performance.now() - t) / frames;
  }

  const refresh = () => {
    renderer.setPixelRatio((globalThis as any).__renderScale ?? 1);
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  (globalThis as any).__harborResize = refresh;

  return {ctx, camera, renderer, scene, controls, director, pipeline, step, run, bench};
}

/** Optional live developer parameter panel enabled via ?tune=1. */
function mountTuneOverlay(params: HomeRenderParams, onEdit: () => void) {
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;right:12px;top:12px;z-index:9999;width:270px;max-height:82vh;overflow:auto;' +
    'background:rgba(14,22,28,.86);color:#eef4f6;font:12px/1.4 system-ui,sans-serif;padding:10px 12px;' +
    'border-radius:10px;border:1px solid rgba(255,255,255,.15);backdrop-filter:blur(8px);';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-weight:700;';
  head.innerHTML = '<span>AAA 物理管线调参</span>';
  const copyBtn = document.createElement('button');
  copyBtn.textContent = '复制 JSON';
  copyBtn.style.cssText = 'background:#2b7a78;color:#fff;border:0;border-radius:5px;padding:2px 8px;cursor:pointer;font-size:11px;';
  copyBtn.onclick = () => navigator.clipboard?.writeText(JSON.stringify(params, null, 2));
  head.appendChild(copyBtn);
  box.appendChild(head);

  for (const key of Object.keys(RENDER_PARAM_BOUNDS) as (keyof HomeRenderParams)[]) {
    const b = RENDER_PARAM_BOUNDS[key];
    const row = document.createElement('label');
    row.style.cssText = 'display:block;margin:4px 0;';
    const top = document.createElement('div');
    top.style.cssText = 'display:flex;justify-content:space-between;font-size:11px;opacity:.9;';
    const valSpan = document.createElement('span');
    valSpan.textContent = params[key].toFixed(3);
    top.innerHTML = `<span>${b.label}</span>`;
    top.appendChild(valSpan);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(b.min);
    input.max = String(b.max);
    input.step = String(b.step);
    input.value = String(params[key]);
    input.style.cssText = 'width:100%;margin:2px 0;';
    input.oninput = () => {
      params[key] = Number(input.value);
      valSpan.textContent = params[key].toFixed(3);
      onEdit();
    };
    row.append(top, input);
    box.appendChild(row);
  }
  document.body.appendChild(box);
}
