---
agent: codex
files: tasks/cards/steam-districts.md, src/world-atlas/persistence/districts.ts, src/game/save-codec.ts, src/game/save.ts, src/steam/**, tests/steam*.ts, tasks/reports/steam-launch.md
checks: check,test,build,i18n:check,catalog:check
---
# Steam 地区存档完整性
原卡列出的主档只有地区索引。换机时原 IndexedDB 无法随文件迁移，须补充地区读写处。Steam 按区将已提交内容与进度一并持久化，备份回滚不引用另一份主档的地区；旧网页版仍走 IndexedDB。验证同档跨设备、副本恢复、旧版导入拒绝及失败不覆盖。
