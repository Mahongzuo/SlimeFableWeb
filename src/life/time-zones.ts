import {offsetLabel, zoneOffset} from './clock';

// Representative places, not fixed offsets. Cities sharing an offset can differ in summer.
const places: [string, string, string][] = [
  ['Etc/GMT+12', '美国 · 贝克岛', 'US · Baker Island'],
  ['Pacific/Pago_Pago', '美国 · 美属萨摩亚', 'US · American Samoa'],
  ['Pacific/Honolulu', '美国 · 檀香山', 'US · Honolulu'],
  ['Pacific/Marquesas', '法国 · 马克萨斯群岛', 'France · Marquesas'],
  ['America/Anchorage', '美国 · 安克雷奇', 'US · Anchorage'],
  ['Pacific/Gambier', '法国 · 甘比尔群岛', 'France · Gambier'],
  ['America/Los_Angeles', '美国 · 洛杉矶', 'US · Los Angeles'],
  ['America/Vancouver', '加拿大 · 温哥华', 'Canada · Vancouver'],
  ['America/Phoenix', '美国 · 菲尼克斯', 'US · Phoenix'],
  ['America/Denver', '美国 · 丹佛', 'US · Denver'],
  ['America/Edmonton', '加拿大 · 埃德蒙顿', 'Canada · Edmonton'],
  ['America/Mexico_City', '墨西哥 · 墨西哥城', 'Mexico · Mexico City'],
  ['America/Chicago', '美国 · 芝加哥', 'US · Chicago'],
  ['America/Bogota', '哥伦比亚 · 波哥大', 'Colombia · Bogotá'],
  ['America/Lima', '秘鲁 · 利马', 'Peru · Lima'],
  ['America/New_York', '美国 · 纽约', 'US · New York'],
  ['America/Toronto', '加拿大 · 多伦多', 'Canada · Toronto'],
  ['America/Caracas', '委内瑞拉 · 加拉加斯', 'Venezuela · Caracas'],
  ['America/Santiago', '智利 · 圣地亚哥', 'Chile · Santiago'],
  ['America/Halifax', '加拿大 · 哈利法克斯', 'Canada · Halifax'],
  ['America/St_Johns', '加拿大 · 圣约翰斯', 'Canada · St. John’s'],
  ['America/Sao_Paulo', '巴西 · 圣保罗', 'Brazil · São Paulo'],
  ['America/Argentina/Buenos_Aires', '阿根廷 · 布宜诺斯艾利斯', 'Argentina · Buenos Aires'],
  ['America/Noronha', '巴西 · 诺罗尼亚群岛', 'Brazil · Noronha'],
  ['Atlantic/Cape_Verde', '佛得角 · 普拉亚', 'Cabo Verde · Praia'],
  ['Atlantic/Azores', '葡萄牙 · 亚速尔群岛', 'Portugal · Azores'],
  ['Atlantic/Reykjavik', '冰岛 · 雷克雅未克', 'Iceland · Reykjavík'],
  ['Europe/London', '英国 · 伦敦', 'UK · London'],
  ['Europe/Lisbon', '葡萄牙 · 里斯本', 'Portugal · Lisbon'],
  ['Africa/Casablanca', '摩洛哥 · 卡萨布兰卡', 'Morocco · Casablanca'],
  ['Africa/Lagos', '尼日利亚 · 拉各斯', 'Nigeria · Lagos'],
  ['Europe/Paris', '法国 · 巴黎', 'France · Paris'],
  ['Europe/Berlin', '德国 · 柏林', 'Germany · Berlin'],
  ['Europe/Madrid', '西班牙 · 马德里', 'Spain · Madrid'],
  ['Europe/Rome', '意大利 · 罗马', 'Italy · Rome'],
  ['Europe/Amsterdam', '荷兰 · 阿姆斯特丹', 'Netherlands · Amsterdam'],
  ['Europe/Warsaw', '波兰 · 华沙', 'Poland · Warsaw'],
  ['Africa/Johannesburg', '南非 · 约翰内斯堡', 'South Africa · Johannesburg'],
  ['Africa/Cairo', '埃及 · 开罗', 'Egypt · Cairo'],
  ['Europe/Helsinki', '芬兰 · 赫尔辛基', 'Finland · Helsinki'],
  ['Europe/Athens', '希腊 · 雅典', 'Greece · Athens'],
  ['Asia/Jerusalem', '以色列 · 耶路撒冷', 'Israel · Jerusalem'],
  ['Europe/Moscow', '俄罗斯 · 莫斯科', 'Russia · Moscow'],
  ['Europe/Istanbul', '土耳其 · 伊斯坦布尔', 'Türkiye · Istanbul'],
  ['Africa/Nairobi', '肯尼亚 · 内罗毕', 'Kenya · Nairobi'],
  ['Asia/Riyadh', '沙特阿拉伯 · 利雅得', 'Saudi Arabia · Riyadh'],
  ['Asia/Tehran', '伊朗 · 德黑兰', 'Iran · Tehran'],
  ['Asia/Dubai', '阿联酋 · 迪拜', 'UAE · Dubai'],
  ['Asia/Kabul', '阿富汗 · 喀布尔', 'Afghanistan · Kabul'],
  ['Asia/Karachi', '巴基斯坦 · 卡拉奇', 'Pakistan · Karachi'],
  ['Asia/Kolkata', '印度 · 新德里', 'India · New Delhi'],
  ['Asia/Kathmandu', '尼泊尔 · 加德满都', 'Nepal · Kathmandu'],
  ['Asia/Dhaka', '孟加拉国 · 达卡', 'Bangladesh · Dhaka'],
  ['Asia/Yangon', '缅甸 · 仰光', 'Myanmar · Yangon'],
  ['Asia/Bangkok', '泰国 · 曼谷', 'Thailand · Bangkok'],
  ['Asia/Ho_Chi_Minh', '越南 · 胡志明市', 'Vietnam · Ho Chi Minh City'],
  ['Asia/Jakarta', '印度尼西亚 · 雅加达', 'Indonesia · Jakarta'],
  ['Asia/Shanghai', '中国 · 北京', 'China · Beijing'],
  ['Asia/Singapore', '新加坡', 'Singapore'],
  ['Asia/Kuala_Lumpur', '马来西亚 · 吉隆坡', 'Malaysia · Kuala Lumpur'],
  ['Asia/Manila', '菲律宾 · 马尼拉', 'Philippines · Manila'],
  ['Australia/Perth', '澳大利亚 · 珀斯', 'Australia · Perth'],
  ['Australia/Eucla', '澳大利亚 · 尤克拉', 'Australia · Eucla'],
  ['Asia/Tokyo', '日本 · 东京', 'Japan · Tokyo'],
  ['Asia/Seoul', '韩国 · 首尔', 'South Korea · Seoul'],
  ['Australia/Darwin', '澳大利亚 · 达尔文', 'Australia · Darwin'],
  ['Australia/Adelaide', '澳大利亚 · 阿德莱德', 'Australia · Adelaide'],
  ['Australia/Brisbane', '澳大利亚 · 布里斯班', 'Australia · Brisbane'],
  ['Australia/Sydney', '澳大利亚 · 悉尼', 'Australia · Sydney'],
  ['Australia/Lord_Howe', '澳大利亚 · 豪勋爵岛', 'Australia · Lord Howe'],
  ['Pacific/Noumea', '法国 · 努美阿', 'France · Nouméa'],
  ['Pacific/Fiji', '斐济 · 苏瓦', 'Fiji · Suva'],
  ['Pacific/Auckland', '新西兰 · 奥克兰', 'New Zealand · Auckland'],
  ['Pacific/Chatham', '新西兰 · 查塔姆群岛', 'New Zealand · Chatham'],
  ['Pacific/Apia', '萨摩亚 · 阿皮亚', 'Samoa · Apia'],
  ['Pacific/Kiritimati', '基里巴斯 · 圣诞岛', 'Kiribati · Kiritimati'],
];

export function timeZoneOptions(english: boolean, now = Date.now()) {
  const options = places.flatMap(([id, zh, en]) => {
    try {
      const offset = zoneOffset(id, now);
      return [{id, offset, label: offsetLabel(offset) + '  ' + (english ? en : zh)}];
    } catch { return []; } // Older runtimes can lack individual IANA zones.
  });
  options.sort((a, b) => a.offset - b.offset);
  const offset = -new Date(now).getTimezoneOffset();
  const device = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  const place = places.find(([id]) => id === device);
  const name = place ? ' ' + place[english ? 2 : 1] : '';
  options.unshift({id: 'auto', offset, label: (english ? 'Device' : '跟随设备') + '  ' + offsetLabel(offset) + name});
  return options;
}
