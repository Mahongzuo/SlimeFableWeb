export type PersonIsland = 'cangque' | 'atlantis' | 'four-harbors';
export type Hair = 'bun'|'twin-bun'|'topknot'|'waves'|'flyaway'|'braids'|'parted'|'tonsure'|'shaved'|'curls'|'long'|'bob';
export type Headwear = 'none'|'scholar'|'court'|'veil'|'mantle'|'flowers'|'hood'|'turban'|'traveller'|'straw';
export type Dress = 'ruqun'|'cross-robe'|'scholar'|'habit'|'kasaya'|'tunic'|'dress'|'jacket'|'suit'|'shawl'
  |'field-shell'|'sports-kit'|'chef-coat'|'qipao'|'work-coat';
export type Accessory = 'none'|'brooch'|'necklace'|'sash'|'beads'|'glasses'|'hairpin'|'pendant'|'scarf';
export type Tool = 'none'|'book'|'scroll'|'brush'|'staff'|'fan'|'palette'|'prism'|'compass'|'slate'|'sheathed-sword'
  |'camera'|'guitar'|'sitar'|'trumpet'|'woodwind'|'racket'|'basketball'|'microphone'|'telescope'|'spoon';
export interface PersonLook {
  height:number; build:number; face:'oval'|'round'|'long'|'angular'; age:'young'|'mature'|'elder';
  presentation:'feminine'|'masculine'|'androgynous';
  skin:number; hair:Hair; hairColor:number; beard:'none'|'short'|'moustache'|'long'|'pointed';
  swatch?:number[];
  cap:Headwear; dress:Dress; cloth:number; trim:number; accent:number; accessory:Accessory; tool:Tool;
  hand:'left'|'right'; brows:'arched'|'level'|'joined'|'bushy'; nose:'fine'|'broad'|'strong';
}
export interface Person {
  id:string; name:string; aliases:readonly string[]; island:PersonIsland; era:string; field:string;
  look:PersonLook; signatures:readonly [string,string,...string[]];
  reference:'历史照片'|'传世肖像'|'时代服饰重构';
}
export interface PersonTopic {title:string;text:string;source:string}
export interface PersonStory {intro:string;topics:PersonTopic[]}
export const baseLook:PersonLook={
  height:1.72,build:1,face:'oval',age:'mature',presentation:'masculine',skin:0xc99375,
  hair:'parted',hairColor:0x302621,beard:'none',cap:'none',dress:'scholar',
  cloth:0x385866,trim:0xc0a874,accent:0xd9cda8,accessory:'sash',tool:'none',hand:'right',brows:'arched',nose:'fine'
};
export function card(id:string,name:string,island:PersonIsland,era:string,field:string,look:Partial<PersonLook>,
  signatures:Person['signatures'],reference:Person['reference']='时代服饰重构',aliases:string[]=[]):Person{
  return {id,name,island,era,field,look:{...baseLook,...look},signatures,reference,aliases};
}
