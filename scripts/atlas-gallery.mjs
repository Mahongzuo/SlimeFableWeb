import { existsSync, writeFileSync } from 'node:fs';
const root = 'qa/evidence/world-atlas';
const places = [
  ['3-0', '北京', '朱红挑檐'],
  ['3-5', '杭州', '青瓷莲瓣'],
  ['5-4', '拉斯维加斯', '霓虹晶簇'],
  ['1-0', '日本', '樱花'],
  ['1-1', '埃及', '太阳轮'],
  ['1-2', '冰岛', '冰棱'],
  ['2-5', '希腊', '回纹'],
  ['3-6', '重庆', '山城悬灯'],
];
const markup = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>凝露星锚 · 八地实景</title>
<style>
body{margin:0;background:#0d202a;color:#faf3df;font:16px/1.55 system-ui,"Microsoft YaHei",sans-serif}main{max-width:1200px;margin:auto;padding:4vw}header{padding:3vh 0}small,nav a{color:#edc988;letter-spacing:.12em}h1{font:500 clamp(30px,5vw,60px)/1.1 serif;margin:12px 0}h2{font-size:24px;margin-bottom:10px}p{color:#b6d2d2}a{color:#b9e6dd;text-decoration-thickness:1px;text-underline-offset:5px}nav{display:flex;flex-wrap:wrap;gap:18px}article{margin:44px 0 72px;scroll-margin-top:24px}figure{margin:0;position:relative}img{width:100%;display:block;border-radius:8px;aspect-ratio:16/9}figcaption{color:#dae3da;font-size:14px;margin:8px 0}section{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}@media(max-width:620px){section{grid-template-columns:1fr}}
</style><main id="top"><header><small>SLIMEFABLE　 /　 WORLD ATLAS</small><h1>凝露星锚</h1><p>八地实机记录 · 点击画面查看原尺寸。观景截图保留游戏界面，另附角色落地视角。</p><nav>${places.map(([id, name]) => '<a href="#p' + id + '">' + name + '</a>').join('')}</nav><p><a href="#beacon">支锚点亮前后</a>　<a href="index.html">五卷逐区对照</a></p></header>
${places
  .map(([id, name, style]) => {
    const shots = [0, 1, 2, 3].map((i) => {
      const file = 'anchor-' + id + '-' + i + '.jpg';
      if (!existsSync(root + '/' + file)) throw Error(file);
      const label = [
        id === '5-4' ? '日景' : '正面',
        id === '5-4' ? '夜景晶体' : '晶体与镶边',
        '贴地仰视',
        '远景轮廓',
      ][i];
      return (
        '<figure><a href="' +
        file +
        '"><img loading="lazy" src="' +
        file +
        '" alt="' +
        name +
        label +
        '"></a><figcaption>' +
        label +
        '</figcaption></figure>'
      );
    });
    return (
      '<article id="p' +
      id +
      '"><small>' +
      style +
      '</small><h2>' +
      name +
      '</h2>' +
      shots[0] +
      '<section>' +
      shots.slice(1).join('') +
      '</section><a href="play-' +
      id +
      '.jpg">角色落地视角</a>　<a href="#top">返回目录</a></article>'
    );
  })
  .join('')}<article id="beacon"><small>北京 · 景点支锚</small><h2>落地后，星环展开</h2><figure><a href="dormant.jpg"><img loading="lazy" src="dormant.jpg" alt="未点亮的支锚"></a><figcaption>悬停时晶体保持暗色</figcaption></figure><figure><a href="awake.jpg"><img loading="lazy" src="awake.jpg" alt="点亮后的支锚"></a><figcaption>接地后晶体升起，星环展开，可以再次传送</figcaption></figure><a href="#top">返回目录</a></article></main></html>`;
writeFileSync(root + '/anchors.html', markup);
