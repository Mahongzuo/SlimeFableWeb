import { EventDispatcher } from 'three';

// Rendering a host mesh registers the guest WebGL renderer's disposal callbacks
// on shared r170 geometry, materials and textures. Those callbacks otherwise
// pin the complete guest world for as long as a single island mesh survives.
// Capture just the registrations made during the synchronous guest draw.
type Dispatcher = {
  addEventListener(type: string, listener: Function): void;
  removeEventListener(type: string, listener: Function): void;
  hasEventListener(type: string, listener: Function): boolean;
};
const subscriptions = new WeakMap<object, Array<[WeakRef<Dispatcher>, Function]>>();
export function drawBorrowed(stage: any, scene: any, camera: any) {
  let owned = subscriptions.get(stage);
  if (!owned) subscriptions.set(stage, (owned = []));
  const proto = EventDispatcher.prototype as unknown as Dispatcher;
  const original = proto.addEventListener;
  proto.addEventListener = function (type, listener) {
    if (type === 'dispose' && !this.hasEventListener(type, listener)) owned!.push([new WeakRef(this), listener]);
    original.call(this, type, listener);
  };
  try {
    stage.renderer.render(scene, camera);
  } finally {
    proto.addEventListener = original;
  }
}
export function releaseBorrowed(stage: object) {
  for (const [ref, listener] of subscriptions.get(stage) ?? [])
    ref.deref()?.removeEventListener('dispose', listener);
  subscriptions.delete(stage);
}
