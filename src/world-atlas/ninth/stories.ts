export type Pair = [string, string];
export type Game = 'chase' | 'echo' | 'serve' | 'slide' | 'light' | 'latte' | 'film';
export type Stop = [Game, string, string];
export type Story = {
  city: Pair;
  title: Pair;
  sound: Pair;
  intro: Pair;
  ending: Pair;
  steps: Pair[];
  events: Stop[];
  secrets: Pair[];
  color: string;
  trim: string;
  shop: Pair;
};
export const stories: Story[] = [
  {
    city: ['纽约', 'New York'],
    title: ['最后一场街球', 'One last game'],
    sound: ['水泥地的空拍', 'Concrete bounce'],
    intro: [
      '老乔明天搬家。我说，带不走球场，总能带走球落地的声音吧。',
      'Joe moves tomorrow. He can’t pack the court. Maybe he can take the sound of a bounce.',
    ],
    ending: [
      '老乔关了灯。楼顶还有一颗球在跳。小家伙们接了他的班。',
      'Joe turned the lights off. A ball kept bouncing above us. The kids took over.',
    ],
    steps: [
      [
        '拿球绕开橙色路锥，球会随脚步弹起。',
        'Dribble around the orange cones. The ball follows your stride.',
      ],
      ['唱片店旁的星形弹垫通往屋顶加赛。', 'The star spring by the record shop leads to the rooftop encore.'],
    ],
    events: [
      ['chase', '叼着三明治的猫', 'Sandwich thief'],
      ['serve', '屋顶加赛', 'Rooftop overtime'],
      ['echo', '地铁鼓手', 'Subway busker'],
    ],
    secrets: [
      ['消防梯上的鸽哨', 'Fire escape whistle'],
      ['午夜车票', 'Midnight fare'],
    ],
    color: '#b44330',
    trim: '#ffc950',
    shop: ['通宵唱片', 'ALL NIGHT VINYL'],
  },
  {
    city: ['芝加哥', 'Chicago'],
    title: ['消失在倒影里的人', 'Missing in the mirror'],
    sound: ['钢桥切分音', 'Steel syncopation'],
    intro: [
      '底片上有三道光，还有一个背着吉他的人。把缺掉的半边城市找回来。',
      'Three streaks of light. One guitarist. Find the missing half of the skyline on these negatives.',
    ],
    ending: [
      '桥下的倒影里，他正举着录音机。快门声也被他录了进去。',
      'Under the bridge he was holding a tape deck. He even caught the click of my shutter.',
    ],
    steps: [
      ['在蓝色玻璃前转动视角，准星对准白框后按 F。', 'Face the white frame in the blue glass and press F.'],
      ['在水镜前按住 C 摊开，保持低机位对准再拍。', 'Hold C / Flatten by the puddle and line up a low shot.'],
      [
        '从云门镜框看列车的剪影，车窗经过框心闪金时曝光。',
        'Line up the Cloud Gate frame. Expose as the train window flashes gold at centre.',
      ],
      [
        '到晾片架按 F 显影。错过列车等下一轮。',
        'Press F at the drying rack. Wait for the next train if you miss it.',
      ],
    ],
    events: [
      ['chase', '风中的画稿', 'Loose sketches'],
      ['light', '桥上信号灯', 'Bridge signals'],
      ['latte', '河边浮冰', 'River ice'],
    ],
    secrets: [
      ['缺角的底片', 'Clipped negative'],
      ['桥洞的回声', 'Underpass echo'],
    ],
    color: '#245774',
    trim: '#f1ad55',
    shop: ['蓝桥暗房', 'BLUE BRIDGE'],
  },
  {
    city: ['迈阿密', 'Miami'],
    title: ['追上那一朵浪', 'Catch that wave'],
    sound: ['退潮的呼吸', 'Ebb tide'],
    intro: [
      '海面那块旧板，背面还有我爸画的太阳。你能把它骑回来吗？',
      'Dad painted a sun under that board. Can you ride it back to shore?',
    ],
    ending: [
      '板底的太阳褪色了。她补了一道金边，把板留给下一个学游泳的人。',
      'She repainted the faded sun in gold and left the board for the next new swimmer.',
    ],
    steps: [
      [
        '在沙滩板架按 F 出海。左右或摇杆横移，浪峰托起时按跳跃提速。',
        'Press F at the rack. Steer left or right with the stick. Jump on a crest to boost.',
      ],
      ['穿过浮标中间，第二弯可提前转向。', 'Pass between the buoys. Lean early into the second turn.'],
      [
        '第三弯后顺浪上岸。漏门会退回该弯前。',
        'Ride ashore after the third gate. A missed turn resets just that approach.',
      ],
      ['回板架按 F 交还冲浪板。', 'Press F at the rack to return the board.'],
    ],
    events: [
      ['serve', '两人沙排', 'Beach volley'],
      ['slide', '棕榈叶滑道', 'Palm slide'],
      ['light', '救生塔旗语', 'Tower signals'],
    ],
    secrets: [
      ['贝壳里的收音机', 'Shell radio'],
      ['粉红房卡', 'Pink room key'],
    ],
    color: '#ed7168',
    trim: '#4be6cb',
    shop: ['日落冲浪社', 'SUNSET SURF'],
  },
  {
    city: ['新奥尔良', 'New Orleans'],
    title: ['今晚还缺一个鼓手', 'We need a drummer'],
    sound: ['街角铜管', 'Corner brass'],
    intro: [
      '游行只差一个鼓手。每接上一段，就有一扇窗为你亮起来。',
      'The parade needs a drummer. Play each reply and another window lights up.',
    ],
    ending: [
      '散场后还有人在阳台上打拍子。那一小段，我舍不得剪掉。',
      'After the parade, someone kept time on a balcony. I couldn’t cut that part.',
    ],
    steps: [
      ['沿街角依次找乐手，已加入的乐手随你巡游。', 'Follow the stands. Each musician joins your parade.'],
    ],
    events: [
      ['echo', '阳台回声', 'Balcony reply'],
      ['chase', '跑掉的礼帽', 'Runaway hat'],
      ['light', '给庭院点灯', 'Courtyard lights'],
    ],
    secrets: [
      ['蓝色琴拨', 'Blue pick'],
      ['手写的安可曲', 'Encore in pencil'],
    ],
    color: '#5d407b',
    trim: '#ffca5e',
    shop: ['紫藤小院', 'WISTERIA'],
  },
  {
    city: ['拉斯维加斯', 'Las Vegas'],
    title: ['停电的十分钟', 'Ten dark minutes'],
    sound: ['霓虹和弦', 'Neon chord'],
    intro: [
      '全城最亮的地方熄了灯。他说，先留下一小团自己，再把光送过去。',
      'The brightest place went dark. Leave a little of yourself behind and carry the light across.',
    ],
    ending: [
      '球幕上映出一只巨大的史莱姆。第一次，广场上所有人都抬起头。',
      'A giant slime lit the dome. Every head in the plaza turned up.',
    ],
    steps: [
      ['站在每对灯的紫盘上，按 G 或分身。', 'Stand on each violet plate. Press G or Clone.'],
      ['让分身留在紫盘上，本体走到金盘按 F 接通。', 'Keep the clone on violet and press F on gold.'],
      [
        '按住 X 或回收再去下一组。落偏就回收重放，三路独立锁定。',
        'Hold X / Recall before the next pair. Recast missed clones. Each circuit latches.',
      ],
      ['在总控台按 F，抬头观看球幕。', 'Press F at the console and look up at the Sphere.'],
    ],
    events: [
      ['light', '失眠的汽车旅馆', 'Sleepless motel'],
      ['echo', '喷泉编舞', 'Fountain score'],
      ['slide', '沙漠溜冰场', 'Desert rink'],
    ],
    secrets: [
      ['停业的霓虹招牌', 'Vacancy sign'],
      ['最后一枚代币', 'Last token'],
    ],
    color: '#9b286b',
    trim: '#54f4ed',
    shop: ['沙漠电台', 'DESERT FM'],
  },
  {
    city: ['洛杉矶', 'Los Angeles'],
    title: ['这一镜，不能剪', 'One unbroken take'],
    sound: ['场记板', 'Clapperboard'],
    intro: [
      '只有最后一段胶片了。演员过门，街景移动，你负责让镜头一直跟着他。',
      'One strip of film left. The actor walks, the set moves. Keep the camera rolling.',
    ],
    ending: [
      '喊停时他没有回头。银幕上，长街一直通到海里。',
      'He kept walking after “cut”. On screen the street ran all the way to the sea.',
    ],
    steps: [
      [
        '按 F 推动轨道车，跟它走到首个金框按 F 接镜。',
        'F starts the dolly. Follow it and press F in the first gold frame.',
      ],
      [
        '按住 C 摊开穿过片场低门，车到框内时按 F。',
        'Hold C / Flatten under the set door. Press F as the dolly enters the frame.',
      ],
      [
        '第三框等演员与车重合再按 F。错过会从上一个场记点重拍。',
        'Wait for the actor and cart to meet at frame three. Misses retake from the last mark.',
      ],
      ['亲手按 F 打板。露天影院可重映。', 'Press F to call cut. Replay it at the outdoor cinema.'],
    ],
    events: [
      ['film', '露天首映', 'Open-air premiere'],
      ['chase', '追逐星光', 'Chase the star'],
      ['echo', '拟音师试镜', 'Foley audition'],
    ],
    secrets: [
      ['遗落的剧本', 'Lost script'],
      ['褪色的电影票', 'Faded ticket'],
    ],
    color: '#245e59',
    trim: '#ffb842',
    shop: ['黄昏影业', 'DUSK FILMS'],
  },
  {
    city: ['旧金山', 'San Francisco'],
    title: ['末班缆车', 'The last cable car'],
    sound: ['黄昏车铃', 'Dusk bell'],
    intro: [
      '站牌下还有一个等车的人。今晚能让缆车再跑一趟吗？',
      'Someone is still waiting at the stop. Could we run the car just once more?',
    ],
    ending: [
      '她从窗口挥了挥手。车铃听起来像一句，明天见。',
      'She waved through the window. The bell sounded like “see you tomorrow”.',
    ],
    steps: [
      [
        '追上缓行踏板按 F 登车。错过时等车折返。',
        'Catch the slow step and press F to board. Wait for its return if missed.',
      ],
      [
        '随车上坡，在黄灯亮起时按 F 切换道岔。',
        'Ride uphill. Press F to change the points when the lamp turns amber.',
      ],
      ['到终点按 F 下车。', 'Press F at the terminus to step down.'],
      ['走到转盘手柄按 F 转动车身。', 'Walk to the handle and press F to turn the car.'],
    ],
    events: [
      ['slide', '下坡不踩刹车', 'Coast downhill'],
      ['light', '雾中的航标', 'Fog beacon'],
      ['chase', '码头的海鸥', 'Pier gull'],
    ],
    secrets: [
      ['折起的时刻表', 'Folded timetable'],
      ['花街旧钥匙', 'Garden key'],
    ],
    color: '#9b3728',
    trim: '#ffcb68',
    shop: ['海雾车站', 'FOG LINE'],
  },
  {
    city: ['西雅图', 'Seattle'],
    title: ['雨天的第一笔生意', 'First catch in the rain'],
    sound: ['雨棚小夜曲', 'Awning lullaby'],
    intro: [
      '一大早就下雨，摊主腾不出手。别让今天的第一条鱼落地！',
      'It’s raining and the fishmonger has both hands full. Don’t drop the first fish!',
    ],
    ending: [
      '摊主没给我零钱。他把一整场雨录在了磁带背面。',
      'Instead of change, he gave me a whole rainstorm on side B.',
    ],
    steps: [
      ['跟随抛物线去第一个落点，按住 C 摊开接鱼。', 'Follow the arc. Hold C / Flatten at the first landing.'],
      [
        '湿地会打滑，提前松开方向，接稳第二条。',
        'Release the stick early on the wet paving to catch the second fish.',
      ],
      ['在秤边接最后一条。没接到会再抛。', 'Catch the last one by the scales. Misses are thrown again.'],
      ['走到铜铃旁按 F 开市。', 'Ring the brass bell with F to open the market.'],
    ],
    events: [
      ['latte', '雨滴拉花', 'Raindrop latte'],
      ['serve', '码头抛接', 'Dock volley'],
      ['echo', '雨棚打击乐', 'Rain percussion'],
    ],
    secrets: [
      ['没寄出的明信片', 'Unsent postcard'],
      ['一杯留给你的咖啡', 'Coffee for you'],
    ],
    color: '#196458',
    trim: '#ff9164',
    shop: ['雨棚咖啡', 'RAIN BREW'],
  },
];

// Side B plays in discovery order. The letters are fiction, independent of the visitor archive.
export const letters: Pair[] = [
  [
    '纸盒里有一截断带。标签上印着一行小字，献给所有还没回家的人。',
    'A broken tape in a paper sleeve. In tiny type: “For those still on the road.”',
  ],
  [
    '第一段人声很轻。有人问，你一个人演出，不寂寞吗？',
    'A faint voice asks, “Does it get lonely playing solo?”',
  ],
  [
    '他说，你听，街上这么多人，都在给我伴奏。',
    '“Listen,” he says. “Everyone on the street is playing along.”',
  ],
  ['他给每段声音编了号，唯独把最后一格空着。', 'He numbered each sound, leaving only the last slot empty.'],
  ['有一张褪色的巡演单，乐手栏只有一个名字，伊莱。', 'One name on a faded tour poster. Eli.'],
  [
    '磁带反面写着，试了四十一个结尾，可每次停下，都听见新的声音。',
    'Side B reads, “Forty-one endings. Every time I stop, I hear something new.”',
  ],
  [
    '录音机快没电了。他把最后一点电留给了你。',
    'The recorder is nearly flat. He saved its last bit of charge for you.',
  ],
  [
    '他笑着说，等你到了，就不算独奏了。还差一段声音。',
    'He laughs. “When you get here, it won’t be a solo anymore.” One more sound.',
  ],
  [
    '第九轨留给你。让八座城市听见，你走路的节奏。',
    'Track nine is yours. Let eight cities hear the rhythm of your steps.',
  ],
];
