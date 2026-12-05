import { bake, type BakeRequest } from './bake';
import { getPlanet, PlanetSurface } from './world';

self.onmessage = ({ data }: MessageEvent<BakeRequest>) => {
  const result = bake(new PlanetSurface(getPlanet(data.id)), data);
  const buffers: ArrayBufferLike[] = Object.values(result.land).map((a) => a.buffer);
  if (result.grade) buffers.push(...Object.values(result.grade.mesh).map((a) => a.buffer));
  for (const patch of result.meadow ?? []) {
    for (const layer of patch.layers) buffers.push(layer.rootArr.buffer, layer.metaArr.buffer);
  }
  self.postMessage(result, { transfer: buffers });
};
