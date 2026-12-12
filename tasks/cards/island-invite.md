---
agent: codex
files: tasks/cards/island-invite.md,src/home/forms/island.ts,src/home/forms/visual.ts,src/home/forms/vendor/actor.js,src/home/forms/vendor/character-npr.js,src/zones/types.ts,src/game/game.ts,src/ui/game-ui.ts,src/ui/ui.css,scripts/qa-island-invite.py,qa/evidence/island-invite-*,tasks/reports/island-invite.md,docs/session/active.md
checks: check,test,build,i18n:check
---
# 凝露岛三人邀战提示

妮儿、湫比、糯糯的「原地邀战」跟随头顶，给发梢和提示尖角留空。镜头极近、顶部空间不足时避开脸并保留可点击入口。只授权 game.ts 中的交互提示投影，不改变脚底距离、选中优先级、按键、攻略文案及其他互动点。

独立无头浏览器禁用指针锁，在生产构建核对三人近景、标准距离与窄屏，比较实际模型轮廓与提示位置，验证邀战入口，保存截图供玩家确认。

追加夜间亮度钳制。授权 game.ts 将港口日照传入幻形渲染，用已有昼夜变化平滑压制三人夜间过亮的高光，保留白天表现。核对夜间同机位对照、横屏日期栏与触屏入口。
