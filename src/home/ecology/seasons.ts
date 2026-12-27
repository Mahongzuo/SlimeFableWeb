import type { HomeClimate } from '../climate';
import { clockMinute } from '../../life/clock';
import { L, tx } from '../../i18n/locale';

// Shared by the garden and atlas, which alternate on the same director. No save data.
export interface FieldConditions {
  season: number;
  hour: number;
  snow: boolean;
  rain: boolean;
  wet: boolean;
}
export const field: FieldConditions = { season: 0, hour: 12, snow: false, rain: false, wet: false };
let drySince = -Infinity,
  clearSince = -Infinity;
export function syncField(c: HomeClimate, now = Date.now()) {
  const w = c.weather;
  field.season = c.sky.season;
  field.hour = Math.floor((c.minute ?? clockMinute(now)) / 60);
  if (c.target === 'snow' || w.snow > 0.045 || w.cover > 0.023) {
    field.snow = true;
    clearSince = Infinity;
  } else if (w.snow < 0.018 && w.cover < 0.012) {
    clearSince = Math.min(clearSince, w.time);
    if (w.time - clearSince >= 2) field.snow = false;
  }
  if (c.target === 'rain' || w.rain > 0.36) {
    field.rain = true;
    drySince = Infinity;
  } else if (w.rain < 0.18) {
    drySince = Math.min(drySince, w.time);
    if (w.time - drySince >= 1.2) field.rain = false;
  }
  field.wet = w.wet > 0.23 || field.rain;
}
type Hours = 'day' | 'night' | 'evening' | 'any';
type Shelter = 'all' | 'warm' | 'dry' | 'wet';
type Rule = { months: number; hours: Hours; weather: Shelter };
const rules = new Map<string, Rule>();
const year = 15,
  spring = 1,
  summer = 2,
  autumn = 4,
  winter = 8,
  warm = 7;
function rule(ids: string, months: number, hours: Hours = 'any', weather: Shelter = 'warm') {
  for (const id of ids.split(' ')) rules.set(id, { months, hours, weather });
}
rule(
  'ladybug butterfly bee honey-bee wasp house-fly ant dragonfly dragonfly-emperor dragonfly-darter',
  warm,
  'day',
  'dry',
);
rule('grasshopper praying-mantis', summer | autumn, 'day', 'dry');
rule('cicada', summer, 'day', 'dry');
rule('beetle stag-beetle rhinoceros-beetle', summer | autumn, 'evening', 'dry');
rule('firefly', summer, 'night', 'dry');
rule(
  'frog common-frog american-bullfrog newt smooth-newt water-strider whirligig-beetle strider whirligig shore-crab hermit-crab crayfish-signal pond-snail',
  warm,
);
rule('hedgehog bat', warm, 'night');
rule('chipmunk marmot', warm, 'day');
rule('brown-bear bear', warm);
rule('squirrel hare rabbit golden-pheasant house-sparrow', year, 'day', 'all');
rule('owl great-horned-owl barn-owl', year, 'night', 'all');
rule(
  'komodo-dragon bearded-dragon leopard-gecko gila-monster tokay-gecko galapagos-giant-tortoise king-cobra rattlesnake corn-snake emperor-scorpion mexican-red-knee-tarantula giant-centipede reticulated-python',
  summer | spring | autumn,
);
rule(
  'budgerigar hamster guinea-pig hippo wildebeest croc kangaroo monkey aardvark zebra thomsons-gazelle gazelle warthog rhino elephant lion eland ostrich koala tasmanian-devil aye-aye proboscismonkey tarsier greathornbill turaco gorilla bird-of-paradise capegroundsquirrel giraffe camel capybara hoopoe toucan macaw cockatoo',
  warm,
);
rule('barn-swallow citrus-swallowtail', spring | summer, 'day', 'dry');
rule('white-wagtail', spring | autumn, 'day', 'all');
rule('land-snail', warm, 'any', 'wet');
rule('fiddler-crab', summer, 'day');
rule('little-egret', spring | summer | autumn, 'day');
rule('hawk-moth', summer, 'evening', 'dry');
rule('stick-insect', summer, 'day', 'dry');
rule('eurasian-jay', autumn | winter, 'day', 'all');
rule('striped-mouse', autumn, 'evening');
rule('katydid', autumn, 'night', 'dry');
rule('greylag-goose', autumn | spring, 'day', 'all');
rule('long-tailed-tit', winter | spring, 'day', 'all');
rule('spot-billed-duck', winter | autumn, 'any', 'all');
rule('siberian-weasel mountain-hare', winter, 'any', 'all');

const resident: Rule = { months: year, hours: 'any', weather: 'all' };
export function animalRule(id: string) {
  return rules.get(id) || rules.get(id.replace(/^(critter|visitor|ranch)-/, '')) || resident;
}
export function absence(id: string, f: FieldConditions = field) {
  const { months, hours, weather } = animalRule(id);
  if (!(months & (1 << f.season))) return 'season';
  if (weather !== 'all' && f.snow) return 'snow';
  if (weather === 'dry' && f.rain) return 'rain';
  if (weather === 'wet' && !f.wet) return 'dry';
  const night = f.hour < 6 || f.hour >= 19;
  if (
    (hours === 'night' && !night) ||
    (hours === 'day' && night) ||
    (hours === 'evening' && (f.hour < 16 || f.hour >= 22))
  )
    return 'hour';
  return '';
}
export const activeAnimal = (id: string, f: FieldConditions = field) => !absence(id, f);
export function fieldHint(id: string) {
  const { months, hours, weather } = animalRule(id);
  const season =
    months === year
      ? tx(L('四季', 'Year-round'))
      : [L('春', 'Spring'), L('夏', 'Summer'), L('秋', 'Autumn'), L('冬', 'Winter')]
          .filter((_, i) => months & (1 << i))
          .map((l) => tx(l))
          .join('/');
  const time = { day: '06–19', night: '19–06', evening: '16–22', any: '' }[hours];
  const reason = absence(id);
  const status = reason
    ? tx(
        {
          season: L('未到季节', 'Out of season'),
          snow: L('等雪融化', 'Wait for thaw'),
          rain: L('等雨停', 'Wait for rain to ease'),
          dry: L('雨中或雨后', 'Rain or wet ground'),
          hour: L('尚未活动', 'Resting'),
        }[reason],
      )
    : '';
  return [
    season,
    time,
    weather === 'dry' && tx(L('避雨', 'Dry weather')),
    weather === 'wet' && !reason && tx(L('喜湿', 'Wet ground')),
    status,
  ]
    .filter(Boolean)
    .join(' · ');
}
// Resident pets, livestock and temperate wildlife
rule(
  'orange-tabby golden-retriever chick duckling lop-eared-rabbit bull-moose cat dog chicken domestic-duck goat moose golden-eagle sika-deer red-fox arctic-fox red-panda poitoudonkey highland-cow sheep pigeon mole quail chinchilla tiger wild-boar horse mouflon rat wolf',
  year,
  'any',
  'all',
);
// Open-water and wetland residents
rule(
  'rainbow-trout carp northern-pike channel-catfish european-perch largemouth-bass atlantic-salmon goldfish sturgeon bluegill grey-heron great-crested-grebe mute-swan red-crowned-crane eurasian-otter platypus elephantnose-fish axolotl',
  year,
  'any',
  'all',
);
// Marine life in unfrozen seas
rule(
  'humpback-whale bottlenose-dolphin sperm-whale blue-whale orca pilot-whale whale-shark basking-shark ocean-sunfish great-white-shark scalloped-hammerhead tiger-shark mako-shark bluefin-tuna blue-marlin swordfish mahi-mahi barracuda flying-fish harbour-porpoise manta-ray southern-stingray eagle-ray green-sea-turtle leatherback-turtle dugong giant-squid vampire-squid anglerfish viperfish gulper-eel giant-isopod clownfish common-octopus moon-jellyfish seahorse california-sea-lion sea-otter portuguese-man-o-war blue-tang sawfish moorishidol parrotfish sweetlips chimaera grunt-sculpin fin-whale grey-whale beluga-whale narwhal spinner-dolphin risso-dolphin blacktip-reef-shark whitetip-reef-shark nurse-shark cownose-ray bluespotted-stingray loggerhead-turtle hawksbill-turtle leafy-seadragon harbour-seal grey-seal lions-mane-jellyfish five-arm-starfish long-spined-urchin brittle-star sea-cucumber nudibranch lobster',
  year,
  'any',
  'all',
);
// Prehistoric encounters keep their own setting
rule(
  'triceratops stegosaurus ankylosaurus carnotaurus oviraptor pachycephalosaurus tyrannosaurus pterodactylus woolly-mammoth smilodon woolly-rhinoceros giant-ground-sloth megaloceros brachiosaurus parasaurolophus velociraptor allosaurus pteranodon plesiosaurus ichthyosaurus mosasaurus ammonite trilobite anomalocaris eurypterid',
  year,
  'any',
  'all',
);

rule('dipper gull fox deer otter crane snow-fox white-deer nine-deer', year, 'any', 'all');
rule('kingfisher pheasant', year, 'day', 'all');
rule('crab egret lioness zebu buffalo', warm);
rule('puffin raven cow donkey llama condor vulture', year, 'any', 'all');
export function hasAnimalRule(id: string) {
  return rules.has(id) || rules.has(id.replace(/^(critter|visitor|ranch)-/, ''));
}
