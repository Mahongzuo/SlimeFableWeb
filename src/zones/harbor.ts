import {lanternTrim} from '../home/island-craft';
import {turned} from '../home/island-art';
import {MathUtils} from 'three';
import {homeSurfaceMaterial} from '../home/architecture-surfaces';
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
import type {Box} from '../slime/types';
import type {ZoneBuilder} from './types';

const lawnFlowers = [
  [-23,26], [-17,26], [-11.4,25.9],
  [1.8,26.3], [5.9,27.6], [22,18], [27.3,10.5],
  [12.7,4], [15.2,-5.1], [12.6,-10.5], [19,-16.7],
  [9.5,-22.7], [4.6,-19.7], [29.4,-2.8], [27.7,-10.2],
] as const;

export const harbor: ZoneBuilder = z => {
  const {T} = z, root = new T.Group();
  const boxes:Box[]=[];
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
      const mesh = new T.Mesh(geometry, homeSurfaceMaterial('timber', color));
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
      timber(new T.CylinderGeometry(.095, .12, top - foot, 16),0x76624e,dx,(top + foot) / 2,dz);
      timber(new T.TorusGeometry(.113, .024, 8, 24), 0xb6a07d, dx, floor + .30, dz).rotation.x = Math.PI / 2;
    }
    if (id === 'fish-harbor-pier') {
      const bx = x - 1.7, bz = zz - 1.35, base = z.ground(bx, bz);
      const bollard = new T.Group();
      bollard.name = 'harbor-sail-bollard';
      bollard.position.set(bx, base, bz);
      const stone = homeSurfaceMaterial('stone', 0x5e5852);
      const wood = homeSurfaceMaterial('timber', 0x81644b);
      const bronze = z.toon(0xc69e5b);
      const lantern = new T.MeshStandardMaterial({color: 0xffebb0, emissive: 0xffc668, emissiveIntensity: 0.72, roughness: 0.35});
      const footDepth = Math.min(base, z.ground(bx - .35, bz), z.ground(bx + .35, bz), z.ground(bx, bz - .35), z.ground(bx, bz + .35)) - base - .14;
      const plinth = new T.Mesh(new T.CylinderGeometry(.36, .42, .22 - footDepth, 24), stone);
      plinth.position.y = (.22 + footDepth) / 2;
      plinth.castShadow = plinth.receiveShadow = true;
      const post = new T.Mesh(new T.CylinderGeometry(.13, .16, 1.15, 20), wood);
      post.position.y = .22 + .575;
      post.castShadow = post.receiveShadow = true;
      const collar = new T.Mesh(new T.TorusGeometry(.165, .028, 8, 28), bronze);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = .88;
      const cap = new T.Mesh(new T.CylinderGeometry(.22, .26, .09, 24), bronze);
      cap.position.y = 1.42;
      const glow = new T.Mesh(new T.CylinderGeometry(.13, .13, .22, 24), lantern);
      glow.position.y = 1.57;
      const roof = new T.Mesh(turned([[0,-.09],[.283,-.09],[.315,-.046],[.221,-.043],[.101,.031],[.036,.117],[.048,.14],[0,.195]],12), stone);
      roof.position.y = 1.77;
      const trim=lanternTrim(.146);trim.position.y=1.57;trim.scale.y=.631;
      bollard.add(plinth, post, collar, cap, glow, roof, trim);
      root.add(bollard);
      // The boarding prompt samples walkable support at the post's centre.
      for(const [r,lo,hi] of [[.41,footDepth,.22],[.175,.22,1.375],[.29,1.375,1.965]]){
        boxes.push({name:'harbor-sail-bollard',min:[bx-r,base+lo,bz-r],max:[bx+r,base+hi,bz+r],
          camera:false,climbable:false,walkable:false});
      }
    }
    root.add(signpost(z,x-2.15*toward,zz+1.2,Math.PI/2*toward,label,id==='fish-harbor-pier'?'F 登船 / 垂钓':'垂钓'));
    const spotStand: [number, number, number] = id === 'fish-harbor-pier' ? [x + .68 * toward, floor, zz] : [x, floor, zz];
    return fishingSpot(z,id,spotStand,[toward,0],id==='fish-harbor-pier'?'canal':'waterfall',castPoint);
  }
  const castZ = DOCK.z + 1.6;
  const willow = landing('fish-harbor-pier',DOCK.x,DOCK.z,1,'柳岸钓台',[riverCenter(castZ),castZ]);
  const creek = landing('fish-harbor-pontoon',-2.5,-16,-1,'南溪浅湾');
  return {root, boxes, update(t,dt,player) {willow(t,dt,player);creek(t,dt,player);}};
};
