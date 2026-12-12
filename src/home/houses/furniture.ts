type FurnDef = { name: string; asset?: string; width: number; depth: number; price: number };
export const furnishings: Record<string, FurnDef> = {
  bed: { name: '软枕木床', asset: 'Bed_Single', width: 1.6, depth: 2.25, price: 28 },
  table: { name: '圆木茶桌', asset: 'Table_RoundSmall', width: 1.3, depth: 1.3, price: 14 },
  nest: { name: '藤编软窝', width: 1.05, depth: 0.94, price: 8 },
  bowl: { name: '青瓷食盆', width: 0.54, depth: 0.54, price: 5 },
  chair: { name: '榉木椅', asset: 'Chair_2', width: 0.72, depth: 0.72, price: 9 },
  shelf: { name: '藏书格', asset: 'Bookshelf', width: 1.46, depth: 0.53, price: 22 },
  chest: { name: '矮斗柜', asset: 'Drawer_1', width: 1.11, depth: 0.65, price: 16 },
  desk: { name: '笔墨书案', asset: 'court-scholars-writing', width: 1.68, depth: 0.67, price: 26 },
  screen: { name: '彩绘折屏', asset: 'court-folding-screen', width: 1.83, depth: 0.38, price: 24 },
  scrolls: { name: '书卷架', asset: 'court-scroll-rack', width: 1.19, depth: 0.43, price: 18 },
  cushions: { name: '锦缎坐垫', asset: 'court-floor-cushion-set', width: 0.88, depth: 0.75, price: 8 },
  lamp: { name: '绢纸落地灯', width: 0.55, depth: 0.55, price: 12 },
};
