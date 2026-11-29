import {MathUtils} from 'three';
import {riverCenter, riverLevel} from '../home/waterway';
import {gardenRoads, getNativeTreeSpots} from '../home/garden-regions';
import {coastalSeabedHeightAt, coastExtensionAt} from '../world/island-coast';
import {sampleRiverBankSandWeight} from '../world/terrain-mesh';
import {plazaCenter, quayPavilion, SEA_LEVEL} from '../home/layout';
import {DOCK} from '../home/voyage-controls';
import {fishingSpot} from './fishing-spot';
import {signpost} from './kit';
import {buildCoastalBambooISM} from '../home/foliage/bamboo-ism';
import {createChunkedGrassISM} from '../home/foliage/grass-ism';
import type {ZoneBuilder} from './types';

const lawnFlowers = [
  [-23,26], [-17,26], [-11.4,25.9],
  [1.8,26.3], [5.9,27.6], [22,18], [27.3,10.5],
  [12.7,4], [15.2,-5.1], [12.6,-10.5], [19,-16.7],
  [9.5,-22.7], [4.6,-19.7], [29.4,-2.8], [27.7,-10.2],
] as const;

export const harbor: ZoneBuilder = z => {
  const {T} = z, root = new T.Group();
  const harborTrees = getNativeTreeSpots('harbor');
  const ground = (x: number, zz: number) => coastalSeabedHeightAt(x, zz);
  root.add(
    createChunkedGrassISM(
      {...z, ground},
      4100,
      {min: [-30, -45], max: [46, 30]},
      (x, zz) => {
        const onRoad = !!gardenRoads.typeAt(x, zz);
        const onPlanter =
          (Math.abs(x - 2.2) < 1.8 && Math.abs(zz - 11.3) < .84) ||
          (Math.abs(x - 2.2) < 1.43 && Math.abs(zz - 23.6) < .64) ||
          (Math.abs(x - 22.7) < 1.24 && Math.abs(zz - 12.8) < .64) ||
          (Math.abs(x - 22.4) < 1.34 && Math.abs(zz - 29.5) < .64);
        const onPavilion = Math.hypot(x - quayPavilion.x, zz - quayPavilion.z) < quayPavilion.width / 2 + .14;
        const onTree = harborTrees.some(([tx, tz, r]) => Math.hypot(x - tx, zz - tz) < r);
        return onRoad || onPlanter || onPavilion || onTree;
      },
      [0x6fb84d, 0xffe066, 0xffb8cc, 0xffffff],
      {
        cover: (x, zz) => {
          const shore = MathUtils.smoothstep(ground(x, zz), SEA_LEVEL + .14, SEA_LEVEL + .31);
          if (!shore) return 0;
          const outside = Math.hypot(Math.max(0,x-z.rect.max[0]), Math.max(0,z.rect.min[1]-zz));
          const beach = MathUtils.smoothstep(outside / coastExtensionAt(x, zz), .29, .62);
          const quay = MathUtils.smoothstep(Math.hypot(x-plazaCenter[0],zz-plazaCenter[2]), 9.72, 10.20);
          return shore * (1-beach) * quay * Math.pow(1-sampleRiverBankSandWeight(x,zz),1.5);
        },
        flowerSites: lawnFlowers,
      },
    ),
  );
  root.add(buildCoastalBambooISM(z));
  function landing(id: string, x: number, zz: number, toward: number, label: string, castPoint?: [number, number]) {
    const floor = Math.max(riverLevel + .35, z.ground(x - 1.15 * toward, zz) + .08);
    const pier = new T.Group();
    pier.name = 'fishing-pier';
    root.add(pier);
    function timber(geometry: any, color: number, dx: number, y: number, dz: number) {
      const mesh = new T.Mesh(geometry, z.toon(color));
      mesh.position.set(x + dx * toward, y, zz + dz);
      mesh.castShadow = mesh.receiveShadow = true;
      pier.add(mesh);
      return mesh;
    }
    const plank = new T.BoxGeometry(.29, .13, 1.66);
    for (let i = 0; i < 10; i++) timber(plank, i % 3 ? 0x967a58 : 0xa88b66, (i - 4) * .30, floor - .065, 0);
    for (const dx of [-.97, 1.38]) for (const dz of [-.78, .78]) {
      const foot = Math.min(floor - .14, z.ground(x + dx * toward, zz + dz) - .14);
      const top = floor + .465;
      timber(new T.CylinderGeometry(.095, .12, top - foot, 9),0x76624e,dx,(top + foot) / 2,dz);
      timber(new T.TorusGeometry(.113, .024, 5, 10), 0xb6a07d, dx, floor + .30, dz).rotation.x = Math.PI / 2;
    }
    root.add(signpost(z,x-2.15*toward,zz+1.2,Math.PI/2*toward,label,id==='fish-harbor-pier'?'H 启航':'垂钓'));
    return fishingSpot(z,id,[x,floor,zz],[toward,0],id==='fish-harbor-pier'?'canal':'waterfall',castPoint);
  }
  const castZ = DOCK.z + 1.6;
  const willow = landing('fish-harbor-pier',DOCK.x,DOCK.z,1,'柳岸钓台',[riverCenter(castZ),castZ]);
  const creek = landing('fish-harbor-pontoon',-2.5,-16,-1,'南溪浅湾');
  return {root, update(t,dt,player) {willow(t,dt,player);creek(t,dt,player);}};
};
