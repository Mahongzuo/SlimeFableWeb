import * as T from 'three';

export type HomeSurface = 'timber' | 'paint' | 'bark' | 'thatch' | 'clay' | 'glaze' | 'stone' | 'plaster' | 'brick';
type TextureFamily = Exclude<HomeSurface, 'paint' | 'thatch' | 'glaze'>;
interface SurfaceMaps {map: T.DataTexture; normalMap: T.DataTexture; roughnessMap: T.DataTexture}
const cache = new Map<TextureFamily, SurfaceMaps>();
const tau = Math.PI * 2;
const wave = (x: number) => Math.sin(tau * x);
const fract = (x: number) => x - Math.floor(x);
const clamp = T.MathUtils.clamp;

function mineralNoise(u: number, v: number, period: number, salt: number) {
  const x = u * period, y = v * period;
  const ix = Math.floor(x), iy = Math.floor(y);
  const sample = (i: number, j: number) => {
    const seed = Math.imul(i % period + salt * 17, 0x27d4eb2d) ^ Math.imul(j % period + salt * 31, 0x165667b1);
    return (Math.imul(seed ^ (seed >>> 15), 0x9e3779b1) >>> 0) / 4294967296;
  };
  const xf = fract(x), yf = fract(y);
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const low = T.MathUtils.lerp(sample(ix, iy), sample(ix + 1, iy), sx);
  const high = T.MathUtils.lerp(sample(ix, iy + 1), sample(ix + 1, iy + 1), sx);
  return T.MathUtils.lerp(low, high, sy);
}

function relief(family: TextureFamily, u: number, v: number) {
  if(family==='bark'){
    // Periodic, interrupted fissures. Broad plates split into short finer
    // fibres instead of uniform grooves running the length of the trunk.
    const bend=.072*(mineralNoise(u,v,4,3)-.5)+.021*(mineralNoise(u,v,9,9)-.5);
    const x=u+bend+.004*wave(13*v+3*u);
    const seam=Math.abs(wave(4*x+.20*wave(2*u+v)));
    const split=Math.abs(wave(9*x+.19*wave(u-2*v)));
    const plate=mineralNoise(u,v,8,12),grain=mineralNoise(u,v,37,19);
    const cut=(1-T.MathUtils.smoothstep(seam,.02,.40))*(.45+.55*plate);
    const hair=(1-T.MathUtils.smoothstep(split,.01,.22))*T.MathUtils.smoothstep(grain+.32*plate,.31,.75);
    return clamp(.54+.27*plate+.12*grain+.038*wave(34*x+2*v)-.52*cut-.29*hair,.03,1);
  }
  if (family === 'plaster') {
    return .27 + .29 * mineralNoise(u, v, 6, 3) + .21 * mineralNoise(u, v, 23, 11)
      + .16 * mineralNoise(u, v, 41, 5);
  }
  if (family === 'brick') {
    const row = Math.floor(v * 6);
    const x = fract(u * 3 + (row % 2) * .5), y = fract(v * 6);
    const edge = Math.min(x, 1 - x, y * .59, (1 - y) * .59);
    const face = T.MathUtils.smoothstep(edge, .014, .048);
    return .25 + face * (.46 + .07 * wave(7 * u - 5 * v)) + .045 * wave(19 * u + 21 * v);
  }
  if (family === 'stone') {
    return .12 + .34 * mineralNoise(u, v, 4, 17) + .33 * mineralNoise(u, v, 13, 5)
      + .31 * mineralNoise(u, v, 29, 2);
  }
  if (family === 'clay') {
    const rib = Math.abs(wave(u * 4));
    const overlap = T.MathUtils.smoothstep(fract(v * 4 + .025), .04, .21);
    return .30 + .31 * rib + .24 * overlap + .045 * wave(13 * u + 17 * v);
  }
  const knotX = wave(u - .31), knotY = wave(v - .38);
  const knot = Math.exp(-knotX * knotX * 15 - knotY * knotY * 19);
  const fiber = u + .021 * wave(v + 2 * u) + .014 * wave(3 * v - 2 * u) + knot * knotY * .16;
  const rings = .5 + .5 * wave(fiber * 19 + .16 * wave(7 * u - v));
  const fibers = .5 + .5 * wave(fiber * 35 + .22 * wave(3 * u + 2 * v));
  return .29 + .18 * wave(fiber * 5) + .22 * rings ** .72
    + .13 * fibers - knot * .15;
}

/** Periodic material maps shared by every finish. Paint and bare wood use the same grain. */
export function homeSurfaceMaps(surface: HomeSurface): SurfaceMaps {
  const family = surface === 'paint' || surface === 'thatch' ? 'timber' : surface === 'glaze' ? 'stone' : surface;
  const existing = cache.get(family);
  if (existing) return existing;
  // 256 px shows grain, mortar and tile laps at arm's length. Slopes are measured per texel, so the relief is
  // scaled to keep the depth each family had at its former 128 or 64 px.
  const size = 256, formerSize = family === 'bark' || family === 'timber' || family === 'brick' ? 128 : 64;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) height[y * size + x] = relief(family, x / size, y / size);
  }
  const color = new Uint8Array(height.length * 4);
  const normal = new Uint8Array(color.length);
  const roughness = new Uint8Array(color.length);
  const bark = family === 'bark';
  const timber = family === 'timber';
  const clay = family === 'clay';
  const strength = (bark ? 1.65 : clay ? 1.08 : .92) * size / formerSize;
  const sample = (x: number, y: number) => height[(y & (size - 1)) * size + (x & (size - 1))];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h = sample(x, y);
      const i = (y * size + x) * 4;
      const dx = (sample(x - 1, y) - sample(x + 1, y)) * strength;
      const dy = (sample(x, y - 1) - sample(x, y + 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      normal[i] = 128 + 127 * dx / length;
      normal[i + 1] = 128 + 127 * dy / length;
      normal[i + 2] = 255 / length;
      const brightness = clamp((bark ? 65 : timber ? 168 : family === 'plaster' ? 223 : 188)
        + h * (bark ? 218 : family === 'plaster' ? 37 : 84), 0, 255);
      color[i] = brightness;
      color[i + 1] = brightness * (bark ? .91+.10*h : .985);
      color[i + 2] = brightness * (bark ? .85+.13*h : .96);
      const r = clamp((clay ? 226 : 254) - (clay ? 80 : 40) * h, 0, 255);
      roughness[i] = roughness[i + 1] = roughness[i + 2] = r;
      color[i + 3] = normal[i + 3] = roughness[i + 3] = 255;
    }
  }
  const texture = (bytes: Uint8Array, channel: string) => {
    const map = new T.DataTexture(bytes, size, size);
    map.name = `Home ${family} ${channel}`;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  };
  const result = {map: texture(color, 'color'), normalMap: texture(normal, 'normal'), roughnessMap: texture(roughness, 'roughness')};
  result.map.colorSpace = T.SRGBColorSpace;
  cache.set(family, result);
  return result;
}
