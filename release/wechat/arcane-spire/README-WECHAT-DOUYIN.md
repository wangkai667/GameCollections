# 《星穹魔塔 Arcane Spire》 — 微信 / 抖音小游戏 9:16 竖屏上架包

- **竖屏形态**：9:16 单手竖屏 (`deviceOrientation: "portrait"`)，已适配微信/抖音右上角胶囊安全区与刘海屏。
- **包体结构（严格达标）**：
  - **主包大小**：`2124.3 KB` / `4096 KB`（远低于 4MB 红线，秒开首帧！）
  - **3D 模型分包** (`subpackages/models/`)：`2783.1 KB`（异步后台加载并热替换真 3D 骨骼模型）
  - **音效分包** (`subpackages/audio/`)：`214.3 KB`（异步加载 BGM + 战斗音效）
  - **总包体大小**：`5121.7 KB` / `20480 KB`
- **商业化与合规**：纯 IAA 激励视频变现（0 强制插屏、0 内购墙、每日广告频控上限、符文概率与保底公示、隐私政策前置同意）。

## 接入步骤
1. **微信开发者工具**：导入 `release/wechat/arcane-spire/`，替换 `project.config.json` 中的 `appid`，并在构建前配置环境变量 `WX_AD_REVIVE` / `WX_AD_DOUBLE` / `WX_AD_REROLL` / `WX_AD_LAB` / `WX_AD_OFFLINE` / `WX_AD_SUPPLY`（或直接编辑 `game.js` 顶部 `__WX_AD_UNITS__`）。
2. **抖音开发者工具**：导入同一目录（已内置 `project.tt.json` 与 `tt` 自动桥接），填入抖音 `appid` 与广告位 ID 即可真机预览上传。
