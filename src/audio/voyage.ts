/**
 * Each destination has a pair of full local scores. Planet entry is keyed by
 * both cluster and id, matching StarTravel's landing and departure events.
 */
const destinations: Readonly<Record<string,string>> = {
  'cangque': 'cangque',
  'atlantis': 'atlantis',
  'four-harbors': 'four-harbors',
  'palace': 'palace',
  'cliff': 'cliff',
  '0/sun': 'sun',
  '0/daisy': 'daisy',
  '0/wheat': 'wheat',
  '0/clover': 'clover',
  '0/honey': 'honey',
  '1/jade': 'jade',
  '1/jiangnan': 'jiangnan',
  '1/bamboo': 'bamboo',
  '1/sakura': 'sakura',
  '1/ginkgo': 'ginkgo',
  '2/aegean': 'aegean',
  '2/coral': 'coral',
  '2/nile': 'nile',
  '2/travertine': 'travertine',
  '2/salt': 'salt',
  '3/ice': 'ice',
  '3/fjord': 'fjord',
  '3/shroom': 'shroom',
  '3/wisteria': 'wisteria',
  '3/whale': 'whale',
  '4/mercury': 'mercury',
  '4/venus': 'venus',
  '4/mars': 'mars',
  '4/io': 'io',
  '4/jupiter': 'jupiter',
  '5/saturn': 'saturn',
  '5/uranus': 'uranus',
  '5/neptune': 'neptune',
  '5/pluto': 'pluto',
  '5/dream': 'dream',
};

export function voyageFor(scene: string, place = '') {
  const planet = scene === 'stars';
  const key = planet ? place : scene;
  if (planet !== key.includes('/') || !Object.hasOwn(destinations, key)) return;
  return new VoyageRotation(destinations[key], planet);
}

export class VoyageRotation {
  private readonly first: string;
  private readonly second: string;
  current?: string;

  constructor(id: string, planet: boolean) {
    this.first = id + '-a';
    this.second = id + '-b';
    // Spaceflight already plays the shared stars theme. Start with local
    // music on landing so hopping planets never restarts that same intro.
    if (planet) this.current = this.first;
  }

  next() {
    this.current = !this.current ? this.first : this.current === this.first ? this.second : undefined;
  }

  source(original: string) {
    return this.current ? './audio/voyage/' + this.current + '.ogg' : original;
  }
}
