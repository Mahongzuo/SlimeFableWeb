const words = [
  '同春茶馆',
  '石库门',
  '西关茶楼',
  '秦淮人家',
  '曲水亭街',
  '龙井茶舍',
  '山城老街',
  '深圳湾',
  '太和殿',
  '午门',
  '保和殿',
  '中和殿',
  '趵突泉',
  '超然楼',
  '中华门',
  '南越水苑',
  '花城饼家',
  '泉水人家',
  '金陵灯彩',
  '洪崖洞',
  '外滩',
  '万春亭',
  '太和门',
  '小笼馆',
  '绸缎庄',
  '书局',
  '药堂',
  '茶社',
  '乾清门',
  '乾清宫',
  '交泰殿',
  '坤宁宫',
  '神武门',
];
export function paintMapAtlas({ add }) {
  words.forEach((s, i) =>
    add(s, 384, 100, (g, w, h) => {
      g.fillStyle = ['#48201a', '#173837', '#192d49', '#742c18'][i % 4];
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#dbad60';
      g.lineWidth = 3;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#ffe2a1';
      g.font = 'bold 63px KaiTi, SimSun, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText([...s].join(' '), w / 2, h / 2, w - 40);
    }),
  );
}
