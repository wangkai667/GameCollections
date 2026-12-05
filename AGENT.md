# AGENT.md — LayaAir 3.x Monorepo 多项目 OOP 架构与开发规范

## 1. 仓库定位与技术栈红线

* **架构形态**：Monorepo 多独立 LayaAir 3.x 工程 + 唯一共享框架源码（`packages/framework`）+ 主动增量通用引擎包（`packages/incremental`）。
* **引擎版本**：LayaAir 3.x（当前对齐 LayaAirIDE `3.4.x`；编写引擎调用前必须核对工程 `engine/types/LayaAir.d.ts`，严禁凭 Laya 2.x 记忆编写）。
* **语言规范**：TypeScript（`strict: true`，启用完整空值检查），严禁隐式 `any` 与滥用 `@ts-ignore`。
* **双端目标**：
  1. **国内小游戏端**（微信/抖音/TapTap）：纯 IAA 激励广告，首包严控 ≤ 4MB（矢量/程序化题材目标 ≤ 1~2.5MB），默认竖屏/自适应优先，低端机稳 60 帧。
  2. **海外/PC 买断端**（Steam / Electron / Tauri）：零广告，支持横屏、键鼠操作与快捷键，将小游戏 IAA 激励点位平滑转化为星图主动技能。

---

## 2. 目录结构与依赖铁律（严禁越界）

```text
workspace-root/
├── AGENT.md                        # 本文件：全局架构、引擎与性能规范
├── package.json                    # Monorepo 脚手架脚本（初始化、类型检查、测试、Web 构建）
├── docs/
│   └── document.md                 # 三大题材核心策划与多阶段视觉规范
├── scripts/
│   ├── init-game.mjs               # Windows/macOS 通用工程初始化、Laya 模板与框架链接脚本
│   ├── build-web.mjs               # 基于 LayaAir 3.x 真实运行时的三合一 Web 预览与分包构建脚本
│   └── test-models.mjs             # 纯 TS 模型与数值循环无头自动化测试
├── packages/
│   ├── framework/                  # 【唯一通用底座】纯 TS 通用 OOP 框架（零业务代码）
│   │   ├── core/                   # BaseGameEntry、GameLoop、TimeManager(含顿帧/子弹时间)、EventBus
│   │   ├── oop/                    # BaseEntity、BaseComponent、BaseView、StateMachine、BaseState
│   │   ├── interfaces/             # IUpdatable、IPoolable、IDisposable、IPlatformAdapter
│   │   ├── pool/                   # ObjectPool<T>、PoolManager
│   │   ├── resource/               # AssetManager、ConfigManager、AudioManager(含程序化 WebAudio 合成)
│   │   ├── ui/                     # UIManager、ScreenAdapter（横竖屏自适应）、FloatTextPool、ScreenShake
│   │   ├── platform/               # PlatformManager、adapters/(WebMock/WeChat/Tap/Steam 独立文件)
│   │   ├── components/             # 极少数必须挂 @regClass() 的 Laya 通用节点脚本
│   │   └── d3/                     # 3D 专用工具（2D 游戏严禁引入）
│   └── incremental/                # 【主动增量品类引擎】三款游戏复用的纯增量循环与灵魂 UI
│       ├── models/                 # SkillTreeModel、SaveModel、RunTypes、IncrementalStats（零 Laya 依赖）
│       └── views/                  # StarMapView(四象限星图)、HudView、RunSummaryModalView、PrestigeModalView
└── projects/                       # 每个子目录均为完全独立的 LayaAir 3.x IDE 工程
    ├── ink-sword/                  # 题材 A：国风极简水墨 · 飞剑破阵
    ├── core-mining/                # 题材 B：扁平高对比几何 · 破核采矿
    └── neon-arc/                   # 题材 C：冷冽矢量霓虹 · 连锁电弧节点
        ├── AGENTS.md               # 子游戏专属规范（题材、数值、当前进度）
        ├── <game-name>.laya        # LayaAir 3.x 工程标识文件
        ├── tsconfig.json           # 独立严格 TS 编译配置
        ├── engine/types/           # LayaAir.d.ts 类型定义（与本机 LayaAirIDE 对齐）
        ├── assets/                 # 本游戏专属资源与启动场景 Scene.ls
        ├── settings/               # 本游戏独立模块裁剪（关闭 3D/物理等冗余模块）与渠道配置
        └── src/
            ├── Main.ts             # 入口：挂载 @regClass() Script，装配 PlatformAdapter 与 GameEntry
            ├── framework/          # 本地目录链接 -> packages/framework（Git 忽略）
            ├── incremental/        # 本地目录链接 -> packages/incremental（Git 忽略）
            └── game/               # 本游戏业务层
                ├── configs/        # 纯数据配置表（主题色板、科技树拓扑、波次与 Boss 参数）
                ├── models/         # 纯 TS 状态与数值模型（零 Laya 节点依赖，支持 Node 单元测试）
                ├── entities/       # 继承 BaseEntity 的业务实体（方块/矿脉/节点、武器/无人机、碎片/资源珠）
                ├── systems/        # 核心玩法子系统（战斗碰撞、连锁反应、磁吸回收、Boss 阶段）
                └── views/          # 继承 BaseView 的 LayaAir 2D 矢量分层渲染与专属 HUD/星图封装
```

### 依赖单向铁律
1. `packages/framework` **禁止**依赖 `packages/incremental` 或任何 `projects/*`。
2. `packages/incremental` 只能依赖 `packages/framework`。
3. `projects/<game>/src/game/configs` 与 `models` **严禁**引入 `Laya` 运行时节点，确保可脱离浏览器进行无头数值模拟测试。
4. `projects/A` 与 `projects/B` 之间 **禁止**互相引用；共性能力必须下沉到 `packages/framework` 或 `packages/incremental`。
5. 所有 2D 工程的 `settings/PlayerSettings.json` 必须关闭 `laya.d3`、`laya.physics3D`、`laya.spine` 等重型模块，严禁引入 `framework/d3/`。

---

## 3. LayaAir 3.x 渲染与性能铁律（低端机稳 60 帧）

1. **批处理矢量分层绘制**：战斗场景严禁为数百个碎块、灵珠、矿块、闪电或粒子逐个创建 `Laya.Sprite`；必须采用**分层 `Laya.Graphics` 批量重绘**（背景层、目标层、激光/剑气/电弧层、粒子与磁吸资源层、光环武器层）+ 纯数据结构 `ObjectPool<T>`。
2. **零战斗期 GC**：实体、粒子、资源珠、飘字全部池化复用；循环内禁止频繁 `new` 临时对象或数组。
3. **飘字上限与复用**：`FloatTextPool` 固定池容量（≤ 48 个 `Laya.Text`），溢出时抢占最旧条目，避免文字纹理爆显存。
4. **程序化音效零音频包体**：利用 `AudioManager` 内置 WebAudio 合成器生成递进音阶击碎音、暴击音、升级音与转生音，首包无需携带大体积 MP3/WAV。
5. **跨平台自适应**：`ScreenAdapter` 监听 `Laya.stage` 尺寸变化，自动适配 `9:16` 竖屏小游戏单手触控（底部预留拇指拖拽安全区）与 `16:9` PC 横屏宽画布。

---

## 4. 双端商业化彻底解耦规范

* 所有商业化与存档能力统一走 `PlatformManager` -> `IPlatformAdapter`：
  * **IAA 小游戏模式 (`minigame-iaa`)**：
    1. 结算页高亮提供「激励视频 → 本局资源 ×2」按钮；
    2. Boss 残血倒计时归零时提供「激励视频 → 续时 10s 绝杀」机会；
    3. 局前/结算提供「超载形态免费试用 1 局」激励入口。
  * **Steam / PC 买断模式 (`steam-premium`)**：
    1. 界面彻底隐藏一切广告图标与激励文案；
    2. 「超载爆发」与「时间延伸」改为星图可解锁的主动技能（支持空格/右键触发）；
    3. 支持键盘快捷键与快速重开（`Space` / `R`）。

---

## 5. 开发、测试与构建工作流

* `node scripts/init-game.mjs`：初始化/修复三个 LayaAir 3.x 工程的目录链接（`src/framework`、`src/incremental`）与 `LayaAir.d.ts` 类型定义。
* `npm run typecheck`：对通用包与全部三个 LayaAir 工程执行严格 TypeScript 类型检查。
* `npm run test`：运行纯 TS 数值模型、星图科技树拓扑、存档序列化与三款游戏平衡性无头测试。
* `npm run build`：使用 LayaAir 3.x 真实运行时库（`laya.core.js` + `laya.webgl_2D.js`）构建三款独立 Web 可玩包及统一三合一预览入口 `dist/index.html`。
* **LayaAirIDE 直接打开**：`projects/ink-sword`、`projects/core-mining`、`projects/neon-arc` 任一目录均可直接用 LayaAirIDE 3.4 打开运行与导出微信/抖音小游戏包。
