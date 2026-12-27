---
agent: codex
files: tasks/cards/lossless-models.md, scripts/model-pack/**, scripts/serve.mjs, src/assets/packed-models/**, tests/model-pack.test.ts, vite.config.ts, package.json, docs/session/active.md, tasks/reports/lossless-models.md, qa/evidence/lossless-models/**, .cache/model-pack/**
checks: check,test,build,i18n:check,catalog:check
---
# 游戏成品模型无损压缩

完整保留 public 开发素材和所有玩法。用独立构建先验证万灵动画和纹理共享、各模型 Gzip 及原版读取，所有 GLB 还原比对 SHA-256，所有音频逐字节核对。检查浏览器、移动模拟、桌面加载路径，对比同场景截图、首次加载、战斗和传送。通过后启用生产构建，保留原格式构建入口与本地报告。不发布。
