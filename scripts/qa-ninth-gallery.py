"""Generate a local, offline-friendly contact sheet and performance comparison."""
import json
from pathlib import Path
folder=Path('qa/evidence/ninth')
def rows(key):
    return json.loads((folder/(key+'.json')).read_text(encoding='utf-8'))
names='纽约 芝加哥 迈阿密 新奥尔良 拉斯维加斯 洛杉矶 旧金山 西雅图'.split()
games='最后一场街球 消失在倒影里的人 追上那一朵浪 今晚还缺一个鼓手 停电的十分钟 这一镜，不能剪 末班缆车 雨天的第一笔生意'.split()
tones=['b43929','19557d','b34761','64417d','99366b','096357','95422a','266657']
base=rows('before')
current={r['city']:r for r in rows('after')}
if (folder/'profile.json').exists() and len(rows('profile'))==8:
    current={r['city']:r for r in rows('profile')}
out=['''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>第九轨 · 八城街头实拍</title>
<style>
*{box-sizing:border-box}body{margin:auto;background:#ede6d2;color:#183936;font:16px/1.55 system-ui}
header,section,nav,footer{padding:26px clamp(16px,5vw,92px);max-width:1640px;margin:auto}
header{background:#102e2e;color:#f7edcc;border-bottom:6px solid #e1a441;padding-top:52px}
h1{font-size:clamp(34px,6vw,90px);letter-spacing:-2px;margin:8px 0;line-height:1.2}
b{color:#efc567;letter-spacing:3px;font:700 15px monospace}h2{font-size:clamp(22px,3vw,40px);margin:0 0 8px}
nav{display:flex;gap:12px;flex-wrap:wrap;position:sticky;top:0;background:#ede6d2ef;z-index:2;padding-block:12px}
a{color:inherit;text-underline-offset:4px}nav a{text-decoration:none;padding:5px 9px}
section{scroll-margin-top:112px;border-top:1px solid #1234;padding-bottom:52px}
section h2 a{font-size:14px;color:white;background:var(--tone);display:inline-block;padding:7px 16px;vertical-align:middle;border-radius:42px;text-decoration:none}
.photos{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:14px;margin-top:18px}
figure{margin:0;grid-column:span 2;display:flex;flex-direction:column;background:#fffbed;border-bottom:3px solid var(--tone)}
figure.wide{grid-column:span 3}img{display:block;width:100%;height:auto}figcaption{padding:9px 14px;font-weight:650;font-size:14px}
small{display:block;color:#526662}header a{color:#efc567}
@media(max-width:740px){figure{grid-column:span 3}figure.wide{grid-column:span 6}nav{gap:2px;font-size:13px}.photos{gap:8px}}
</style><header><b>SIDE A  /  VOL. 05  ·  01 — 08</b><h1>第九轨 · 街头录音</h1>
<p>八个故事，八个路口。走到唱片亭，把最后一段留给自己。</p>
<p>本机生产版实拍 · 点画面看原图 · 试玩需开启本机 5180 服务</p></header><nav>''']
for title,r in zip(names,base):
    out.append(f'<a href="#{r["city"]}">{title}</a>')
out.append('<a href="#mix">随身听</a></nav>')
def picture(file,caption,wide=False):
    if (folder/file).exists():
        out.append(f'<figure class="{"wide" if wide else ""}"><a href="{file}"><img loading="lazy" src="{file}" alt="{caption}"></a><figcaption>{caption}</figcaption></figure>')
for i,b in enumerate(base):
    city=b['city']
    if city not in current:continue
    a=current[city]
    out.append(f'<section style="--tone:#{tones[i]}" id="{city}"><h2>0{i+1}　{names[i]} · {games[i]}　<a href="http://127.0.0.1:5180/?city={city}">进入城市 ↗</a></h2>')
    out.append(f'<small>主锚 120 帧 · P95 {b["p95"]:.1f} → {a["p95"]:.1f} ms　·　加载 {b["load"]:.2f} → {a["load"]:.2f} 秒　·　JS 堆 {b["heap"]/1048576:.0f} → {a["heap"]/1048576:.0f} MiB</small><div class="photos">')
    for tag,caption in [('before','改造前 · 主锚'),('after','改造后 · 主锚'),('street','唱片亭'),('low','低角度'),('far','街区远景'),('alley','后巷'),('roof','弹跳捷径'),('night','夜景'),('play','活动入口'),('keyboard-live','故事进行中'),('keyboard-clear','收尾'),('touch-live','触屏布局'),('touch-clear','触屏收尾')]:
        picture(city+'-'+tag+'.jpg',caption,tag in ('before','after','touch-live','touch-clear'))
    out.append('</div></section>')
out.append('<section style="--tone:#b44231" id="mix"><h2>09　写下结尾</h2><div class="photos">')
for tag,caption in [('keyboard-mix','最后八拍'),('keyboard-journal','旅行手账'),('touch-mix','触屏编曲'),('touch-journal','触屏手账')]:
    picture('seattle-'+tag+'.jpg',caption,True)
picture('new-york-surface.jpg','修复前 · 画面仅余水迹',True)
picture('new-york-restored.jpg','修复后 · 地图册流体表面',True)
picture('new-york-flattened.jpg','按住摊开',True)
picture('las-vegas-keyboard-clear.jpg','球幕放映',True)
out.append('''</div></section><footer>同机中画质，独立无头 Chrome。纽约包含冷启动，后续城市复用同卷。采样间隔受机器负载影响，JS 堆不含显存。各项通关记录含定点移动，无法推算首次游玩时长。<p><a href="play-keyboard.json">键鼠记录</a>　<a href="play-touch.json">触屏记录</a>　<a href="extras-keyboard.json">街头与隐藏记录</a>　<a href="mix-touch.json">编曲存档</a>　<a href="#">回到顶部</a></p></footer></html>''')
(folder/'index.html').write_text('\n'.join(out),encoding='utf-8')
