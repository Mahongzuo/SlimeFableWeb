import { activeAnimal } from '../home/ecology/seasons';
import { preferences } from './mix';
import { withRecording } from './recordings';
import library from './fairy-clips.json';
import clips from './close-clips.json';

type Cue =
  | keyof typeof clips
  | 'pup'
  | 'kit'
  | 'chick'
  | 'duck'
  | 'capy'
  | 'rabbit'
  | 'ham'
  | 'pig'
  | 'hedge'
  | 'budgie'
  | 'sniff'
  | 'bubble'
  | 'petSwim'
  | 'bird'
  | 'bird2';
type Voice = { sounds: Cue[]; range: number; level: number; pitch: number; cooldown: number };
const voices = new Map<string, Voice>();
function group(ids: string, sounds: Cue[], range: number, level = 0.8, pitch = 1, cooldown = 6) {
  for (const id of ids.split(' ')) voices.set(id, { sounds, range, level, pitch, cooldown });
}
// Song, contact calls, or close-up foley for species that do not normally vocalise.
group('long-tailed-tit', ['tit', 'tit2'], 8, 0.73, 1, 4.7);
group('barn-swallow', ['song', 'wings'], 8, 0.84, 1.1);
group('white-wagtail', ['song2', 'song'], 7, 0.8, 0.93);
group('eurasian-jay', ['jay', 'brush2'], 8);
group('house-sparrow kingfisher dipper quail hoopoe', ['song2', 'tit2'], 8, 0.74, 0.9);
group('budgerigar', ['budgie', 'wings'], 7);
group('pigeon golden-pheasant pheasant', ['wings', 'wings2'], 6);
group('barn-owl owl great-horned-owl', ['owl', 'owl2'], 11, 0.75, 0.97, 9);
group('gull', ['gull', 'gull2'], 10, 0.58, 0.96, 10);
group('little-egret egret grey-heron red-crowned-crane crane great-crested-grebe mute-swan', ['wade', 'wings'], 7);
group('greylag-goose', ['goose', 'goose2', 'wade'], 10, 0.87, 0.94, 7);
group('spot-billed-duck domestic-duck duckling pekin-duck', ['duck', 'water'], 8, 0.85, 0.94);
group('chicken chick hen', ['chick', 'wings2'], 6);
group(
  'bird-of-paradise greathornbill turaco ostrich golden-eagle puffin raven condor vulture cockatoo macaw toucan',
  ['bird', 'bird2', 'wings'],
  9,
  0.67,
  0.85,
  8,
);
group('citrus-swallowtail butterfly firefly', ['wings2'], 2.5, 0.37, 1.38, 7);
group('hawk-moth', ['buzz2', 'wings'], 3.5, 0.54, 1.27);
group('honey-bee bee wasp house-fly', ['buzz', 'buzz2'], 3.6, 0.48, 1.09);
group('dragonfly dragonfly-emperor dragonfly-darter', ['wings', 'buzz2'], 3.2, 0.42, 1.4);
group('katydid grasshopper cicada', ['chirrs', 'chirrs2'], 6, 0.59, 1, 4.8);
group(
  'stick-insect ladybug ant praying-mantis beetle stag-beetle rhinoceros-beetle',
  ['leaf', 'brush2'],
  2.1,
  0.38,
  1.32,
);
group('land-snail pond-snail', ['dew'], 1.9, 0.32, 0.92, 9);
group('fiddler-crab shore-crab hermit-crab crayfish-signal crab lobster', ['crab', 'crab2'], 4.3, 0.72);
group('frog common-frog american-bullfrog', ['frog', 'wade'], 7, 0.88, 0.93, 5);
group('newt smooth-newt axolotl water-strider whirligig-beetle strider whirligig', ['dew', 'wade'], 3, 0.5);
group('cat orange-tabby', ['kit', 'sniff'], 6);
group('dog golden-retriever', ['pup', 'sniff'], 7);
group('capybara', ['capy', 'wade'], 6);
group('hamster', ['ham', 'leaf'], 4);
group('guinea-pig', ['pig', 'brush2'], 4);
group('hedgehog', ['hedge', 'brush2'], 4);
group('rabbit hare lop-eared-rabbit', ['rabbit', 'brush'], 5, 0.7);
group('mountain-hare', ['brush2', 'sniff'], 5, 0.82, 0.87);
group('siberian-weasel red-fox fox snow-fox arctic-fox red-panda', ['sniff', 'brush'], 5, 0.72, 1.13);
group(
  'striped-mouse mole rat chipmunk squirrel capegroundsquirrel chinchilla',
  ['brush', 'leaf'],
  3.8,
  0.76,
  1.18,
);
group(
  'sika-deer deer cow zebu buffalo llama donkey wildebeest thomsons-gazelle white-deer nine-deer horse moose bull-moose zebra poitoudonkey goat sheep highland-cow gazelle giraffe eland mouflon camel wild-boar warthog',
  ['hooves', 'hooves2'],
  7,
  0.88,
);
group('lion lioness tiger wolf bear brown-bear gorilla rhino elephant', ['chuff', 'chuff2'], 9, 0.74, 0.86, 9);
group(
  'harbour-seal grey-seal california-sea-lion sea-otter eurasian-otter otter platypus',
  ['petSwim', 'water'],
  7,
);
group(
  'humpback-whale sperm-whale blue-whale pilot-whale grey-whale fin-whale beluga-whale orca narwhal',
  ['whale'],
  17,
  0.73,
  1,
  13,
);
group('bottlenose-dolphin spinner-dolphin risso-dolphin harbour-porpoise', ['water', 'bubble'], 8, 0.74, 1.12);
group('bat pterodactylus pteranodon', ['wings'], 5, 0.61, 0.86);
const wet: Voice = { sounds: ['water', 'bubble', 'wade'], range: 4.8, level: 0.53, pitch: 0.95, cooldown: 8 };
const heavy: Voice = { sounds: ['hooves2', 'chuff'], range: 9, level: 0.85, pitch: 0.73, cooldown: 9 };
const rustle: Voice = { sounds: ['brush', 'leaf'], range: 4, level: 0.57, pitch: 0.98, cooldown: 7 };
const canonical = (id: string) => id.replace(/^(visitor|critter|ranch)-/, '').replace(/-far$/, '');
export function voiceFor(id: string, aquatic = false, large = false) {
  return voices.get(canonical(id)) ?? (aquatic ? wet : large ? heavy : rustle);
}
export function nearLevel(d: number, range: number) {
  const u = Math.max(0, Math.min(1, (d - 0.65) / (range - 0.65)));
  return 1 - u * u * (3 - 2 * u);
}
type Position = { x: number; y: number; z: number };
type Camera = { matrixWorld: { elements: ArrayLike<number> } };
type Candidate = { id: string; voice: Voice; weight: number; pan: number };
type Current = {
  id: string;
  position: Candidate;
  last: number;
  source?: AudioBufferSourceNode;
  gain?: GainNode;
  pan?: StereoPannerNode;
};
let mixer: WildlifeMix | undefined;

export function attachWildlife(ctx: AudioContext, out: AudioNode) {
  mixer?.reset();
  mixer = new WildlifeMix(ctx, out);
}
export function resetWildlife() {
  mixer?.reset();
}

export function nearby(
  id: string,
  point: Position,
  listener: readonly number[],
  camera?: Camera,
  aquatic = false,
  large = false,
) {
  if (!mixer) return;
  const x = point.x - listener[0],
    y = point.y - listener[1],
    z = point.z - listener[2];
  if (Math.abs(x) > 17 || Math.abs(z) > 17 || Math.abs(y) > 17) return;
  const d = Math.hypot(x, y, z);
  if (d > 17) return;
  id = canonical(id);
  const voice = voiceFor(id, aquatic, large);
  if (d >= voice.range || !activeAnimal(id) || (id === 'katydid' && d < 1.55)) return;
  const right = camera?.matrixWorld?.elements;
  const pan = right ? (0.76 * (x * right[0] + z * right[2])) / Math.max(0.75, Math.hypot(x, z)) : 0;
  mixer.offer({ id, voice, pan, weight: nearLevel(d, voice.range) });
}

// All systems offer positions in their local coordinate frame. Choose one source
// after the synchronous simulation tick, so traversal order cannot drown out a close animal.
class WildlifeMix {
  private until = 0;
  private busy?: Current;
  private next = new Map<Voice, number>();
  private variants = new Map<Voice, number>();
  private best?: Candidate;
  constructor(
    private ctx: AudioContext,
    private out: AudioNode,
  ) {}
  private enabled() {
    return this.ctx.state === 'running' && !document.hidden && !preferences.muted && preferences.ambient > 0;
  }
  reset() {
    this.best = undefined;
    this.next.clear();
    this.until = 0;
    this.release();
  }
  private release() {
    const v = this.busy;
    this.busy = undefined;
    if (!v?.source) return;
    v.gain!.gain.setTargetAtTime(0, this.ctx.currentTime, 0.018);
    v.source.stop(this.ctx.currentTime + 0.09);
  }
  // The simulation can stall for a scene load. Let the audio thread fade on its
  // own unless the next visible frame renews this animal's position.
  private follow(gain: AudioParam, level: number, now: number) {
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(level, now, 0.065);
    gain.setTargetAtTime(0, now + 0.16, 0.024);
  }
  private monitor = (v: Current) => {
    if (this.busy !== v) return;
    if (!this.enabled() || !activeAnimal(v.id) || this.ctx.currentTime - v.last > 0.15) this.release();
    else requestAnimationFrame(() => this.monitor(v));
  };
  offer(c: Candidate) {
    const now = this.ctx.currentTime;
    const v = this.busy;
    if (v) {
      if (v.id !== c.id) return;
    } else if (!this.enabled() || c.weight < 0.26 || now < this.until || now < (this.next.get(c.voice) ?? 0))
      return;
    if (!this.best) queueMicrotask(this.flush);
    if (!this.best || c.weight > this.best.weight) this.best = c;
  }
  private flush = () => {
    const c = this.best;
    this.best = undefined;
    if (!c || !this.enabled() || !activeAnimal(c.id)) return;
    if (this.busy) {
      const current = this.busy;
      current.last = this.ctx.currentTime;
      if (current.gain) this.follow(current.gain.gain, c.weight * c.voice.level, current.last);
      current.pan?.pan.setTargetAtTime(c.pan, current.last, 0.08);
      current.position = c;
      return;
    }
    const { id, voice } = c;
    const index = this.variants.get(voice) ?? 0;
    const key = voice.sounds[index % voice.sounds.length];
    const [file, start, length] = Object.hasOwn(clips, key)
      ? clips[key as keyof typeof clips]
      : library[key as keyof typeof library];
    const path = (Object.hasOwn(clips, key) ? 'close/' : 'fairy/') + file + '.ogg';
    const ctx = this.ctx,
      v: Current = { id, position: c, last: ctx.currentTime };
    this.busy = v;
    requestAnimationFrame(() => this.monitor(v));
    withRecording(ctx, path, (buffer) => {
      if (this.busy !== v) return;
      const now = ctx.currentTime;
      if (!buffer || !this.enabled() || now - v.last > 0.15 || !activeAnimal(id)) {
        this.release();
        this.until = now + 0.45;
        return;
      }
      this.variants.set(voice, index + 1);
      this.until = now + 1.32 + Math.random() * 0.72;
      this.next.set(voice, now + voice.cooldown * (0.91 + Math.random() * 0.32));
      const source = (v.source = ctx.createBufferSource()),
        gain = (v.gain = ctx.createGain());
      source.buffer = buffer;
      source.playbackRate.value = voice.pitch * (0.955 + 0.09 * Math.random());
      gain.gain.value = voice.level * v.position.weight;
      this.follow(gain.gain, gain.gain.value, now);
      source.connect(gain);
      if (ctx.createStereoPanner) {
        v.pan = ctx.createStereoPanner();
        v.pan.pan.value = v.position.pan;
        gain.connect(v.pan).connect(this.out);
      } else gain.connect(this.out);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        v.pan?.disconnect();
        if (this.busy === v) this.busy = undefined;
      };
      source.start(0, Number(start), Number(length));
    });
  };
}
