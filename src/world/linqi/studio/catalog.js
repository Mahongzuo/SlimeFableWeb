import {isTraversable} from './traversal-shapes.js';
import {addedCatalog, originalNotes} from './field-guide.js';
import {modelDefinitions} from './asset-registry.js';

export const catalog = {
  house: {name:'建筑', icon:'cabin', items:[
    ['cedar','雪松木屋','北欧 · 木板坡顶','#a86c43','#4c5c54',5.4,4.2],
    ['alpine','阿尔卑斯屋','北欧 · A 字屋顶','#b3825e','#476272',4.4,4.1],
    ['shed','现代林居','现代 · 单坡屋顶','#8f7760','#48504e',5.1,3.8],
    ['jiangnan','江南民居','中式 · 白墙黛瓦','#d9d8ba','#405c58',6.1,3.9],
    ['pavilion','听雨亭','中式 · 四柱翘檐','#ab6448','#3d6e62',3.6,3.5],
    ['tudor','都铎小屋','西式 · 木骨架','#ddbf94','#a1604d',4.7,3.8],
    ['tower','石砌塔楼','西式 · 尖顶城堡','#a9a193','#566678',3.4,3.4]
  ]},
  water: {name:'水系', icon:'water', items:[
    ['brook','清蓝溪流','清浅 · 砾石岸','#60b2b9','#c3bb8a',2.15],
    ['jade','碧水河道','深绿 · 苔藓岸','#4d9e91','#839a71',2.85],
    ['lotus','荷塘','浮叶 · 莲花','#438c81','#8f9f72',4.3],
    ['pond','山间池塘','靛蓝 · 宽水面','#659ab5','#adad88',4.8]
  ]},
  grass: {name:'草地', icon:'grass', items:[
    ['lawn','嫩绿草甸','低草 · 明亮','#9ca755','#6e8845',3.4],
    ['flowers','野花草地','雏菊 · 黄花','#a7a462','#e5c57d',3.2],
    ['heather','紫色花野','石楠 · 淡紫','#888b62','#c699b0',3.25],
    ['moss','湿地青苔','细苔 · 深绿','#657f4f','#9cad6e',2.7]
  ]},
  decor: {name:'景观', icon:'tree', items:[
    ['stonepath','石板小径','画笔 · 遇水成桥','#a6a28b','#d0c3a2',1.15],
    ['dirtpath','砂土小路','画笔 · 遇水成桥','#b69d70','#c8b487',1.08],
    ['road-erase','道路橡皮','画笔 · 局部擦路','#b57b68','#f2c9ab',1.45],
    ['fence','木栅栏','拖画 · 自动立柱','#987048','#c2a174',.9],
    ['rock','叠石','摆件 · 苔石','#9b9b83','#728755',.85],
    ['lantern','石灯笼','摆件 · 暖光','#9a9a85','#e8bb73',.7],
    ['fire','营火','摆件 · 石环','#a49378','#f6ab5e',1.15]
  ]}
};
catalog.plant={name:'植物',icon:'tree',items:[]};
catalog.animal={name:'动物',icon:'animal',items:[]};
catalog.terrain={name:'地形',icon:'terrain',items:[]};
for(const [category,entries] of Object.entries(addedCatalog)) catalog[category].items.push(...entries);

catalog.water.items.push(['lake-area','圈画湖泊','闭合湖岸','#669fae','#aac8ae',2],['sea-area','圈画海洋','闭合海岸','#548ba5','#d4c199',2]);
catalog.terrain.items.push(['raise-land','抬高地面','塑形','#a39870','#cabb94',4],['lower-land','降低地面','塑形','#8e9574','#a7af8d',4],['level-land','整平地面','塑形','#a89371','#c6b18d',4]);

export const items = Object.fromEntries(Object.entries(catalog).flatMap(([category,{items}]) =>
  items.map(([id,name,detail,color,accent,width,depth,form,fact,source]) => [id,{id,category,name,detail,color,accent,width,depth,
    family:detail.split(' · ')[0],form:form??id,fact:fact??originalNotes[id],source,
    brush:['water','grass','terrain'].includes(category)||['stonepath','dirtpath','road-erase','fence'].includes(id)}])));
export const waterAnimal=o=>['duck','goose','swan','fish'].includes(items[o.type]?.form);
export const flyingAnimal=o=>['owl','swallow','kingfisher','butterfly','dragonfly','bee'].includes(items[o.type]?.form);
export const isTree=id=>items[id]?.category==='plant'&&(['针叶树','阔叶树'].includes(items[id].family)||['palm','bamboo'].includes(items[id].form));
export const isSolid=o=>(items[o.type]?.category==='decor'&&!items[o.type].brush)||isTraversable(o.type)||modelDefinitions[o.type]?.collision===true||items[o.type]?.category==='house'||['rock','stone-wall','standing-stone','well','pack-basalt','pack-karst'].includes(o.type);

