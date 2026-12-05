import * as T from 'three';
import { bake, type BakeRequest, type BakedPlanet } from './bake';
import { bakePlanetIBL, createPlanetLights, release, sky } from './art';
import type { PlanetSurface } from './world';

// One sequential producer per trip. Cancellation must settle the pending await,
// even if a worker is terminated before it sends its first message.
export class Baker {
  private worker?: Worker;
  private fallback = false;
  private cancel?: () => void;
  async run(g: PlanetSurface, grade?: BakeRequest['grade']): Promise<BakedPlanet> {
    const request = { id: g.p.id, grade };
    if (!this.fallback) {
      try {
        const worker = (this.worker ??= new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' }));
        return await new Promise<BakedPlanet>((resolve, reject) => {
          this.cancel = () => reject(new DOMException('Travel cancelled', 'AbortError'));
          worker.onmessage = (e) => resolve(e.data);
          worker.onmessageerror = reject;
          worker.onerror = (e) => {
            e.preventDefault();
            reject(e.message);
          };
          worker.postMessage(request);
        });
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') throw e;
        console.warn('Star terrain worker unavailable, using local generation', e);
        this.fallback = true;
      } finally {
        this.cancel = undefined;
      }
    }
    return bake(g, request);
  }
  close() {
    this.cancel?.();
    this.worker?.terminate();
    this.worker = undefined;
  }
}

export function makeStage(renderer: T.WebGLRenderer, id: string) {
  const scene = new T.Scene();
  const rig = createPlanetLights(scene, id === 'chart' ? 'sun' : id);
  const ibl = bakePlanetIBL(renderer, id);
  scene.environment = ibl.texture;
  return { scene, rig, sun: rig.sun, ibl, sky: sky(scene, id) };
}

export class Preparation<T> {
  readonly baker = new Baker();
  readonly stage: ReturnType<typeof makeStage>;
  readonly ready: Promise<T>;
  cancelled = false;
  constructor(
    renderer: T.WebGLRenderer,
    readonly id: string,
    build: (job: Preparation<T>) => Promise<T>,
  ) {
    this.stage = makeStage(renderer, id);
    this.ready = build(this).finally(() => this.baker.close());
    // A failure can precede the end of the cinematic. The consumer handles it there.
    void this.ready.catch(() => {});
  }
  check(root?: T.Object3D) {
    if (!this.cancelled) return;
    if (root) release(root);
    throw new DOMException('Travel cancelled', 'AbortError');
  }
  cancel() {
    if (this.cancelled) return;
    this.cancelled = true;
    this.baker.close();
    this.stage.ibl.dispose();
    release(this.stage.scene);
  }
}
