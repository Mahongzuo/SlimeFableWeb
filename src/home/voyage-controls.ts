export const DOCK = {x: -9.15, z: 6.15};
export const voyageHelp = [
  ['东南 · 亚特兰蒂斯','出海后绕过家园东岸，向东南瞄准水晶，穿过南港防波堤缺口，沿主栈桥侧面的低石阶登岸。穿花园，沿通向水晶的径向拱桥上中央台基。落水可游向港阶或渠岸步梯。'],
  ['西方 · 四津岛','绕到家园西岸向西开，入东钟港后在跳板旁松舵，离船登低阶。沿主街、拱桥向穹厅，厅内折返楼梯通往观景廊。原路回船，也可从南、西、北航道进另外三港。'],
  ['航图与岛上魔法','家园一号门旁按 F 或点「查看外海航图」选岛，到达码头旁有返港门。亚特兰蒂斯南港上阶后的花地、四津岛东钟港主街旁的草地都有松石和断木。火烧与风系复绿、水冻浅水与回拨、雷沿湿地导电、物系破土碎石、暗系抓取碎块均可自由尝试。'],
  ['前往沧阙岛','从柳岸钓台出海，沿河口向外直航，瞄准两道山嘴中间的水口。两岛最近海岸相距 1000 米；穿过水口后向右驶入东侧港池，在篷船外侧减速松舵。离船游到低石阶，沿货栈上街，经御桥和照潮门登上潮仪台。返程原路回到自己的船，从山口驶回家园。'],
  [
    '离港准备',
    '在临水书埠西南的柳岸钓台上，点「启航」或按 H。也可从海岸直接游出，离岸 50 米后能发现远岛，回到岸边 30 米内结束探索。从深水按 F 召船。每趟配 12 发，码头每 6 贝壳加购 6 发，最多加购 24 发。',
  ],
  [
    '驾驶与遇敌',
    '登船后用 WASD 或屏幕方向键在甲板上走动。船尾有一只金色舵轮，走近按 F 或点「掌舵」。掌舵后 W 逐步扬帆，S 制动后倒航，A / D 转舵。松开 W 会滑行减速，再按 F 或点「松舵」可留在甲板，船会自行减速停下。每向外探索 300–2,000 米，野兔会指出陌生船帆。原路返航安全。',
  ],
  [
    '左右舷开炮',
    '转动船身，让目标进入左舷或右舷的 58 米射界。对应按钮显示「可命中」时按 Q 或 E；每炮消耗 1 发，小熊猫装填约 1.7 秒。敌方瞄准时驶离橙色落点。弹尽可满帆拉开 100 米脱离。',
  ],
  [
    '停船、海钓与登岛',
    '和平时按 R 或点「垂钓」，点击水面或按 F 抛竿。浮漂下沉时按 F，按住收线，松开卸力，A / D 逆着鱼的冲刺方向压竿。收竿后留在甲板。远岛可沿沙滩登陆，返回时循原路游回家园或登船。游泳、潜水时移动鼠标可环顾。按住 Alt 显示鼠标，松开恢复环顾。F1 打开航海手册，F2 打开快捷菜单并显示鼠标；再按同一按键返回。离家园约 5 公里的海盆最深 2,000 米。按 C 入水，空格上浮，C / Shift 下潜。也可空格离船，游上浅滩；登岸后收起回船提示。回到海水中，朝船身中部两侧的绳梯游去即可爬上甲板，也可在梯旁按 F 或点「登梯」。鱼获立即入包。',
  ],
  [
    '带货箱回家',
    '战胜敌船可再向外探索，也可循返港指引驶回家园近海，点「靠港结算」。只有这一步才把货箱换成贝壳。战败撤回柳岸钓台，已入包的鱼保留，本趟货箱和余弹损失。登岛与钓鱼都可自由选择。',
  ],
];
export class VoyageControls {
  readonly el = document.createElement('section');
  private info = document.createElement('span');
  private buttons = new Map<string, HTMLButtonElement>();
  private row = document.createElement('div');
  private guide = document.createElement('div');
  helpOpen = false;
  constructor(
    private action: (id: string) => void,
    private hold: (id: string, down: boolean) => void,
    private setFreePointer: (active: boolean) => void,
  ) {
    this.el.className = 'voyage-controls';
    this.el.hidden = true;
    this.el.setAttribute('aria-label', '史莱姆号航海');
    this.info.className = 'voyage-readout';
    this.row.className = 'voyage-actions';
    this.el.append(this.info, this.row, this.guide);
    document.body.append(this.el);
    this.guide.className = 'voyage-guide';
    this.guide.hidden = true;
    this.guide.innerHTML =
      '<h2>史莱姆号航海手册</h2>' +
      voyageHelp.map(([h, p]) => '<h3>' + h + '</h3><p>' + p + '</p>').join('') +
      '<button type="button">返回航次 · F1</button>';
    this.guide.querySelector('button')!.onclick = () => this.toggleHelp();
    for (const [id, title] of Object.entries({
      buy: '补给 6 发 · 6 贝壳 P',
      launch: '启航 H',
      summon: '登船 F',
      KeyW: '前进',
      KeyS: '倒航',
      KeyA: '左舵',
      KeyD: '右舵',
      port: '左舷 Q',
      starboard: '右舷 E',
      helm: '掌舵 F',
      fish: '垂钓 R',
      dive: '潜水 C',
      leave: '离船',
      land: '靠港结算 H',
      hook: '提竿 / 收线',
      cancel: '收竿',
      Space: '上浮',
      KeyC: '下潜',
      board: '登梯 F',
      surface: '浮出',
      help: 'F1 帮助',
    })) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.voyage = id;
      btn.textContent = title;
      this.row.append(btn);
      this.buttons.set(id, btn);
      if (id.startsWith('Key') || id === 'Space' || id === 'hook') {
        btn.onpointerdown = (e) => {
          e.preventDefault();
          btn.setPointerCapture(e.pointerId);
          this.hold(id, true);
        };
        btn.onlostpointercapture = () => this.hold(id, false);
        btn.onpointerup = btn.onpointercancel = () => this.hold(id, false);
        btn.onclick = (e) => {
          if (e.detail === 0) {
            this.hold(id, true);
            this.hold(id, false);
          }
        };
      } else btn.onclick = () => (id === 'help' ? this.toggleHelp() : this.action(id));
    }
  }
  toggleHelp() {
    if (this.el.hidden) return;
    this.helpOpen = !this.helpOpen;
    this.setFreePointer(this.helpOpen);
    this.guide.hidden = !this.helpOpen;
    this.row.hidden = this.helpOpen;
    if (this.helpOpen) {
      this.hold('clear', false);
      this.guide.scrollTop = 0;
      this.guide.querySelector('button')!.focus({preventScroll: true});
    }
  }
  show(info: string, ids: string[], port = '', starboard = '', mode: 'deck' | 'sailing' = 'sailing') {
    this.el.hidden = false;
    if (this.info.textContent !== info) this.info.textContent = info;
    for (const [id, b] of this.buttons) b.hidden = id !== 'help' && !ids.includes(id);
    const walking = mode === 'deck';
    for (const [id, name] of [
      ['KeyA', walking ? '左移' : '左舵'], ['KeyD', walking ? '右移' : '右舵'],
      ['KeyS', walking ? '后退' : '倒航'], ['helm', walking ? '掌舵 F' : '松舵 F'],
    ]) {
      const btn = this.buttons.get(id)!;
      if (btn.textContent !== name) btn.textContent = name;
    }
    for (const [id, txt] of [
      ['port', port],
      ['starboard', starboard],
    ])
      if (txt) {
        const b = this.buttons.get(id)!;
        b.textContent = txt;
        b.classList.toggle('ready', txt.includes('可命中'));
      }
  }
  hide() {
    if (this.helpOpen) this.setFreePointer(false);
    this.el.hidden = true;
    this.helpOpen = false;
    this.guide.hidden = true;
    this.row.hidden = false;
  }
  dispose() {
    this.setFreePointer(false);
    this.el.remove();
  }
}
