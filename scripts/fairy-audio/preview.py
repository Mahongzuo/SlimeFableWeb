"""Export the local listening room and an edited reel of the decoded game assets."""
import base64, re, subprocess
from measure import qa,base,regions,read,clip,np,R,json,Path

def fade(x,in_s,out_s):
    x=x.copy()
    for a,d in [(x,in_s),(x[::-1],out_s)]:
        k=round(R*d)
        a[:k]*=np.linspace(0,1,k)[:,None]
    return x
mix=np.zeros((73*R,2))
def put(x,t,v):
    i=round(R*t)
    mix[i:i+len(x)]+=v*x
for song,begin,t,d in [('palace',17,0,24),('cliff',27,22,22),('flight',18,42,22)]:
    put(fade(read(song)[begin*R:(begin+d)*R],.75,2.5),t,.58)
for amb,t,v in [('garden',3,.14),('field',24,.115),('wake',35,.31),('prop',46,.19)]:
    put(fade(read(amb),1,1.8),t,v)
for k,t in [('adopt',1),('capy',4),('pupJoy',5.4),('kit',6.7),('pet',8),('feed',9.2),('duckJoy',10.4),
            ('sleep',11.6),('call',13.5),('run',14.5),('found',15.3),('dig',17),('plant',17.8),('water',18.6),
            ('ripe',20),('harvest',21),('discover',23.4),('chop',26),('chop2',26.32),('fry',26.85),('cook',27.8),
            ('cast',29.45),('float',30.35),('bite',31.4),('reel',32.15),('caught',32.82),('board',34.3),
            ('depart',35.2),('hull',36.7),('enemy',38.2),('cannon',39.7),('miss',40.17),('navalWin',41.37),
            ('start',43.5),('accelerate',44.8),('lift',46),('star',50.4),('travel',51.3),('arrive',52.6),
            ('whistle',54.3),('football',55.4),('basketball',56.1),('tennis',56.86),('badminton',57.51),
            ('burst',58.3),('combo',58.8),('cascade',59.4),('victory',60.3),('nocturne',63.9)]:
    put(clip(k),t,.79 if k in ('adopt','victory','discover','nocturne') else .66)
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-','-b:a','192k',str(qa/'storybook.mp3')],
               input=(.9*np.tanh(mix*1.43)).astype('<f4').tobytes(),check=True)
groups={'music':'群岛配乐','moments':'重要时刻','pets':'伙伴叫声','care':'陪伴与照料','wild':'牧场与保护区','farm':'田园种植','fish':'湖海垂钓',
        'cook':'厨房','work':'建造与手账','sea':'航海与海战','sky':'飞行与潜水','move':'脚步与滑翔','travel':'星图与传送',
        'sport':'运动会','match':'三消','tower':'塔防','ambient':'自然环境'}
names={
'care':'摸摸 摸摸Ⅱ 喂食 喂食Ⅱ 打盹 嗅闻 伸懒腰 小跑 小跑Ⅱ 游泳 召回 藏铃铛 找到铃铛',
'wild':'林鸟 斑鸠 水鸟扑翅 林下窸窣 安置 添粮 收取产物',
'farm':'翻土 播种 播种Ⅱ 浇水 浇水Ⅱ 授粉 暖阳 除草 成熟 采摘 采摘Ⅱ',
'fish':'抛竿 鱼漂入水 咬钩 收线 收线Ⅱ 鱼挣扎 脱钩 上鱼',
'cook':'切配 切配Ⅱ 翻炒 沸腾 装盘 完成 掌勺',
'work':'木材 木材Ⅱ 石材 摆放 旋转 收回 工具 工具Ⅱ 卡扣 快门 制作完成 解锁 进展 奖励',
'sea':'登船 离港 船板 船板Ⅱ 靠港 遭遇敌船 侧舷炮 侧舷炮Ⅱ 炮弹落水 中弹 胜利',
'sky':'启动 加速 离水 降落 滑行 潜入 气泡 气泡Ⅱ 上浮',
'move':'开伞 收伞 爬梯 爬梯Ⅱ 贴壁 草地 草地Ⅱ 石面 石面Ⅱ 上升气流',
'travel':'星图 航行 抵达星球 激活 穿越 抵达 拾取 结交',
'sport':'足球 足球Ⅱ 篮球 篮球Ⅱ 网球 网球Ⅱ 羽毛球 羽毛球Ⅱ 篮筐 入网 池壁 开赛 得分 完美击球 转身 结算',
'match':'选择 交换 回退 消除 连锁 多重连锁 下落 分身 横扫 爆芯 虹彩 达标 结算',
'tower':'部署 升级 回收 凝露 火 风 水 雷 暗 物理 命中 破坏',
'moments':'领养 任务完成 获胜 新岛发现 建设完成'}
rows={k:{} for k in groups}
rows['music']={'palace':'水晶宫岛','cliff':'悬崖城堡岛','flight':'云上巡航'}
rows['ambient']=dict(zip('woods field garden night prop wake under'.split(),'森林 草地 花园 夜晚 螺旋桨 破浪 水下'.split()))
for bank,words in names.items():
    keys=[k for k,v in regions.items() if v[0]==bank]
    assert len(keys)==len(words.split()),bank
    rows[bank]=dict(zip(keys,words.split()))
rows['moments']['nocturne']='花园夜曲'
for key,pet in zip('capy pup kit chick duck ham pig rabbit hedge budgie'.split(),'水豚 金毛 橘猫 小鸡 小鸭 仓鼠 豚鼠 垂耳兔 刺猬 虎皮鹦鹉'.split()):
    rows['pets'][key]=pet+' · 招呼'
    rows['pets'][key+'Joy']=pet+' · 开心'
assert set(regions)<=set().union(*[set(row) for row in rows.values()])
sounds={b:base64.b64encode((base/(b+'.ogg')).read_bytes()).decode() for b in {v[0] for v in regions.values()}}
src=Path('src/audio/effects.ts').read_text(encoding='utf8')
old={k:v for k,v in re.findall(r'^  (\w+):(\{.*?\}),?$',src,re.M) if k in regions}
oldjs='{'+','.join(k+':'+v for k,v in old.items())+'}'
template=Path(__file__).with_name('room.html').read_text(encoding='utf8')
for tag,value in [('GROUPS',groups),('ROWS',rows),('REGIONS',regions),('FILES',sounds)]:
    template=template.replace('@@'+tag,json.dumps(value,ensure_ascii=False))
(qa/'index.html').write_text(template.replace('@@OLD',oldjs),encoding='utf8')
print('bytes',len(template),'old comparisons',len(old))
