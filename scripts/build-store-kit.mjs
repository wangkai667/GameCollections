import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_ROOT = path.join(ROOT, 'release', 'store-assets');
const ARTIFACT_SHOTS_DIR = '/Users/kaiwang/.gemini/antigravity-cli/brain/8f1b0761-9f67-4cd2-b046-d84913fa8c96';
const ORBIT_SHOTS_DIR = '/Users/kaiwang/.gemini/antigravity-cli/brain/25b23f2b-c86e-40da-9556-cd9a96215c86/scratch/final';

console.log('[build-store-kit] Composing official Steam & TapTap visual assets via CoreGraphics...');
execFileSync('swift', ['-module-cache-path', '/tmp/swift-mod-cache', path.join(ROOT, 'scripts', 'compose-store-art.swift')], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env, CLANG_MODULE_CACHE_PATH: '/tmp/swift-mod-cache', SWIFT_MODULECACHE_PATH: '/tmp/swift-mod-cache' },
});

const afpsSteamCopy = `# ARENA GRAPPLE 3D / 《灰盒钩索 3D》 — Steam 商店上架文案包（纯单机离线版）

## 1. 短简介（Short Description · <= 300 字符）
- **中文**：纯单机高速 3D 立体钩索动作肉鸽射击！用动能飞钩、空中子弹时间与蓝拳弹反在模块化竞技场中穿梭，组合 6 大武器 × 18 进化分支、5 名特工干员、16 战术芯片与 4 大终极首领，支持 Steam Deck 原生手柄、3D 幽灵竞速与真结局日蚀圣殿。全程离线零服务器畅玩！
- **English**: A 100% offline single-player kinetic 3D grapple-action roguelite FPS. Chain high-altitude grapple sling-vaults, aerial bullet-time, and Blue Fist energy parries across 6 weapons × 18 branches, 5 operators, 4 sculpted bosses, S1 Battle Pass, 3D Ghost Racing & True Ending Citadel. Steam Deck & Gamepad ready!

## 2. 长简介（About This Game）
### ✦ 100% 纯单机离线 · 随时随地零延迟开火
- 无需自建服务器、无需全程联网，支持 **Steam Deck 1280×800 无边框全屏** 与完整 **XInput / DualSense 手柄辅助瞄准 + 震动**。
- 所有进度（强化、涂装、干员、机密磁带、S1 战令、本地幽灵码与成就）均原生本地保存，并支持 Steam Cloud 云同步。

### ✦ 核心玩法亮点
- **立体飞钩与空中子弹时间**：右键飞钩借力上挑（Sling-Vault），滞空自动触发慢动作精准点射，蹬墙反跳与滑铲暴击无缝衔接，配合蓝拳 \`[V]\` 弹反敌方能量弹并回血。
- **海量构筑深度**：**6 把 3D PBR 武器 × 3 进化分支 = 18 种武器形态**（含奇点引力轨炮、跟踪蜂群火箭、连锁电弧）、**5 名专属特工干员**（先锋 / 幻影 / 泰坦 / 技师 / **星蚀 ECLIPSE**）、**8 枚双槽战前芯片** + **12 局内模组与 6 大超进化协同**。
- **丰富纯单机模式矩阵**：
  - **单人剧情战役（R1–R6 + 真结局 R7《日蚀浮空圣殿》）**：含零抢控战术无线电简报、6 枚隐藏 3D 金色机密磁带收集与局间 3 选 1 战术奇遇事件房；
  - **无尽爬塔（F1..∞）**：程序化 4 档锯齿递增 + 每层随机场地词缀 + 4 大终极首领轮战（\`OMEGA-09\` / \`VALKYRIE-07\` / \`INFERNO-X\` / \`MIRAGE-ZERO\`）；
  - **极速钩索试炼 / 每日挑战 / ISO 周赛词缀杯 / 自定义分享码沙盒 / 实时 DPS 3D 靶场 / 3v3 AI 竞技**；
  - **离线 3D 全息幽灵竞速 & S1 15 级战令**：自带官方标杆幽灵 \`DEV ACE\` 与紧凑幽灵分享码（\`GH-AFPS-...\`），复制粘贴即可与好友比拼 3D 残影轨迹。

## 3. 推荐 Steam 标签与配置
- **标签**：单人 (Singleplayer) · 第一人称射击 (FPS) · 动作类 Rogue (Action Roguelite) · 快节奏 (Fast-Paced) · 跑酷/钩索 (Parkour) · 赛博科幻 (Sci-Fi) · 支持控制器 (Full Controller Support)
- **包体体积**：仅约 **2.0 MB WebGL 核心包 + Electron 桌面壳**（极速秒启、核显 60fps 稳帧）。
`;

const afpsTapTapCopy = `# 《灰盒钩索 3D》(Arena Grapple 3D) — TapTap 商店上架文案（纯单机买断/免费畅玩）

## 一句话卖点
**单机零氪无联网！60帧 3D 高速钩索飞跃 + 空中子弹时间 + 18 武器分支 + 真结局日蚀圣殿**

## 游戏特色
1. **真·纯单机离线畅玩**：零体力限制、零服务器排队、地铁飞行模式随时开局；完整适配手机双摇杆触控 + **蓝牙手柄原生即插即用**。
2. **爽快立体钩索手感**：钩住高空横梁或敌兵直接凌空飞荡，滞空开启慢动作点杀爆头，蓝拳弹反敌方能量弹瞬间逆转战局。
3. **5 大特工 × 6 武器 18 分支 × 12 模组超进化**：每局打造截然不同的奇点轨炮、蜂群火箭或吸血冲锋流派，更有 8 枚战前双槽芯片与局间奇遇事件房。
4. **剧情磁带 + 真结局 + 3D 幽灵竞速**：收集 6 枚 3D 隐藏金色机密磁带解锁真结局《日蚀浮空圣殿》，还能开启全息幽灵与官方标杆 \`DEV ACE\` 同屏竞速，复制幽灵码发群挑战好友！
5. **S1 15 级免费单机战令**：每局实战与每日 3 项悬赏自动涨级，白嫖全部芯片、专属称号与终极 \`S1 巅峰主宰\` 徽记。
`;

const zrSteamCopy = `# MIDNIGHT RESCUE / 《暗夜街区双枪》 — Steam 商店上架文案包（纯单机离线版）

## 1. 短简介（Short Description · <= 300 字符）
- **中文**：纯单机俯视角 3D 赛博暗夜双枪撤离肉鸽！在霓虹雨夜街区穿梭清剿尸潮、营救受困灵魂，严控停放车辆误伤红线以博取高额保险赔付！收录 8 大武器 × 24 分支、5 名干员、8 种超武进化、6 大暗夜生态与真结局零点反应堆，支持手柄与 3D 幽灵竞速，全程离线畅玩！
- **English**: A 100% offline single-player 3D cyber-noir twin-stick extraction roguelite! Weave through rain-slicked midnight streets, rescue trapped souls, avoid collateral damage on parked SUVs for massive insurance payouts, and master 8 weapons × 24 branches, 5 agents, 4 bosses, 6 biomes & True Ending Zero Reactor.

## 2. 长简介（About This Game）
### ✦ 100% 纯单机离线 · 硬核撤离与精准手术刀射击
- 全程客户端本地 60Hz 确定性模拟，**零服务器依赖**，原生支持 **Steam Deck / 键鼠 / 手柄双摇杆** 与中英全界面无缝切换。

### ✦ 核心玩法亮点
- **独创「零误伤保险赔付 + 血月加时」机制**：击中街边 SUV 会触发警报与误伤扣款；干净零误伤不仅激活手术刀暴击，更可在开启撤离后冒险触发 30 秒血月加时营救金色 VIP 灵魂赢取 **1.8× 赔付**！
- **超豪华纯单机内容量**：**8 把 3D 双持武器 × 3 进化分支 = 24 种武器流派**（含冷冻射线、虚空回旋飞刃、链式电弧、等离子炮）+ **8 种超武觉醒** + **5 名特勤干员**（特勤 / 幽影 / 医疗官 / 工兵 / **零号 ZERO-K**）+ **8 枚暗夜遗物** + **炮塔/冰霜信标/灵魂僚机**。
- **6 大暗夜生态与真结局**：暮紫住宅街 / 霓虹商业广场 / 集装箱码头 / 废弃医院车库 / 地下铁轨编组场 + **真结局 D6《零点地下反应堆》**；收集 6 枚 3D 隐藏磁带解密停电真相，直面 4 大精雕首领（巨兽暴君 / 瘟疫女王 / 雷霆典狱长 / **高速旋转钨钢钻机王 DRILL-REAPER**）。
- **无尽撤离 / 3 连 Boss 车轮战 / 周赛词缀杯 / 分享码沙盒 / 实时 DPS 实验室 / S1 15 级战令 & 3D 幽灵竞速**：离线即可与 \`NIGHT SHADOW\` 或好友幽灵码同屏竞速！

## 3. 推荐 Steam 标签与配置
- **标签**：单人 (Singleplayer) · 双摇杆射击 (Twin Stick Shooter) · 动作类 Rogue (Action Roguelite) · 僵尸 (Zombies) · 赛博朋克 (Cyberpunk) · 俯视角射击 (Top-Down Shooter) · 支持控制器 (Full Controller Support)
- **包体体积**：仅约 **2.1 MB WebGL 核心包 + Electron 桌面壳**，低功耗稳帧 60fps。
`;

const zrTapTapCopy = `# 《暗夜街区双枪》(Midnight Rescue) — TapTap 商店上架文案（纯单机版）

## 一句话卖点
**纯单机离线！俯视角 3D 双枪救魂撤离肉鸽 · 8 武器 24 分支 × 超武觉醒 × 旋转钻机王真结局**

## 游戏特色
1. **100% 单机零联网**：无需登录排队、无数值逼氪，随时开启一场 3 分钟极速高能暗夜营救，完美支持手机双摇杆触控 + 蓝牙手柄。
2. **爽快清潮 × 零误伤博弈**：相位冲刺穿潮躲避、站入青色光圈救魂充能引爆全屏魂爆；避开街边 SUV 赢取满额保险金，更可挑战血月加时 1.8× 豪赌！
3. **5 大干员 × 8 武器 24 分支 × 8 超武觉醒**：从双持 9mm 到绝对零度冷冻射线与虚空回旋飞刃，搭配自动哨戒炮塔、冰霜信标与灵魂僚机，每局构筑拉满。
4. **剧情磁带 + 奇遇事件 + 真结局反应堆**：6 枚隐藏 3D 暗夜档案逐步揭开午夜停电真相，挑战真结局《零点地下反应堆》与旋转钨钢钻机王！
5. **离线 3D 幽灵竞速 & S1 免费战令**：复制粘贴幽灵码就能在单机里和好友全息分身同屏冲刺，每日 3 悬赏轻松解锁 15 级战令与 \`S1 巅峰主宰\` 称号。
`;

const orbitSteamCopy = `# RAINBOW ORBIT DRAW / 《彩虹引力画线》 — Steam & TapTap 商业上架文案包（纯单机离线版）

## 1. 短简介（Short Description · <= 300 字符）
- **中文**：手绘童话风粉彩物理画线解谜！用星桥、粉红弹垫与薄荷加速 3 种魔法画笔勾勒弧线，引领戴着星空尖帽的「星云小云团」借助星球引力弹弓、虫洞星门、风场与激光开关安全着陆。收录 60 关 5 大童话章节、求解器验证的无限星途、每日全球同种挑战、4 套披风主题装扮与 12 项成就！
- **English**: A cozy pastel storybook physics draw-puzzler! Sketch starlight bridges, pink trampolines, and mint boost rails to guide Star-Cloud home across gravity planets, wormholes, wind streams, and prism gates. Includes 60 handcrafted story stages across 5 chapters, solver-verified Endless Journey, Daily Global Seeds, 4 unlockable outfits, 12 achievements, and full ZH/EN + Gamepad support!

## 2. 长简介（About This Game）
### ✦ 一笔画彩虹，带星云小云团回家
- **三种手感截然不同的魔法画笔**：靛蓝星桥（支持 \`Shift\` 精准直线角度尺与双端磁吸续接）、弹性粉红弹垫（弹起动态音阶连跳）、薄荷加速轨道（极速冲刺风速线）。
- **会呼吸的童话星海**：16 节点软体果冻 + 11 节点物理彩虹披风的「星云小云团」，搭配会追踪眼神与害羞的表情星球、可压弯的斜坡花草、5 大天空生态与治愈马林巴原声音乐。
- **海量纯单机内容（零服务器 · 秒启动）**：
  - **60 关 5 章童话剧情**：从晨光彩虹到星河盛典，寻回 5 件星光圣物，前 6 关平滑引导，第 7 关起纯物理直觉挑战！
  - **无限星途（∞1..∞）**：5 阶难度曲线 + 9 大机关原型，每一关均通过内置确定性物理求解器实时验证 100% 可通关，随时自动存档退出。
  - **每日全球同种神图**：全球玩家同日同种挑战，零辅助线考验真功夫！
  - **4 套披风主题装扮 + 12 项成就 + S+/S/A/B 评价蜡封**：通过收集星星与精墨皇冠免费解锁全部装扮，零内购零逼氪。
- **跨端完美适配**：支持鼠标 / 触控笔 / 手机指尖抬笔防遮挡 / Steam Deck & Xbox 手柄操作，内置 1×/2× 疾速飞行倍速、完整音量/震动/画质/中英切换设置与 3 档 FPS 稳帧自动守护。

## 3. 推荐标签与配置
- **标签**：休闲 (Casual) · 解谜 (Puzzle) · 物理 (Physics) · 治愈 (Cozy) · 手绘 (Hand-drawn) · 单人 (Singleplayer) · 支持控制器 (Controller)
- **包体体积**：核心仅约 **1.0 MB**（Web / 微信小游戏 / TapTap / Steam 皆可极速秒开，低配设备稳帧 60fps）。
`;

const orbitTapTapCopy = `# 《彩虹引力画线》(Rainbow Orbit Draw) — TapTap / 微信小游戏上架文案

## 一句话卖点
**治愈系手绘物理画线！一笔勾勒彩虹星桥 × 引力弹弓 × 虫洞 × 60关剧情 + 求解器无尽星途 + 4套免费星云披风**

## 核心特色
1. **单指画线 · 指尖抬笔防遮挡**：专为手机/平板优化的触控画笔与双端磁吸续接，画完即发射，支持 1×/2× 飞行倍速，碎片时间随时畅玩一局！
2. **软萌星云小云团 & 4 套免费装扮**：飘逸的物理彩虹披风、13 种俏皮微表情，集星免费解锁「樱云甜梦」「极光薄荷」「圣星金冕」主题！
3. **60 关 5 大童话章节 + 无限神图**：内置物理求解器保证每一关无尽地图 100% 有解；另有每日全球同种挑战与 12 项成就勋章。
4. **纯单机零逼氪 · 仅 1 MB 极速秒开**：内置 3 档画质自动稳帧，中英双语一键切换，支持手柄与触控震动反馈。
`;

const kits = [
  {
    slug: 'arena-grapple-3d',
    steamCopy: afpsSteamCopy,
    taptapCopy: afpsTapTapCopy,
    shotsDir: ARTIFACT_SHOTS_DIR,
    shots: [
      's11_afps_title_en.png',
      's10_afps_mirage.png',
      's12_afps_ghost.png',
      's12_afps_pass_zh.png',
      's9_afps_range.png',
    ],
  },
  {
    slug: 'midnight-rescue',
    steamCopy: zrSteamCopy,
    taptapCopy: zrTapTapCopy,
    shotsDir: ARTIFACT_SHOTS_DIR,
    shots: [
      's11_zr_title_en.png',
      's10_zr_driller.png',
      's12_zr_ghost.png',
      's12_zr_pass_zh.png',
      's9_zr_range.png',
    ],
  },
  {
    slug: 'rainbow-orbit',
    steamCopy: orbitSteamCopy,
    taptapCopy: orbitTapTapCopy,
    shotsDir: ORBIT_SHOTS_DIR,
    shots: [
      'title.png',
      'l2_draw.png',
      'l8_portal.png',
      'hub.png',
      'wardrobe.png',
      'win.png',
      'en_hub.png',
    ],
  },
];

for (const k of kits) {
  const dir = path.join(OUT_ROOT, k.slug);
  const shotDir = path.join(dir, 'screenshots');
  fs.mkdirSync(shotDir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'steam_store_copy_zh_en.md'), k.steamCopy, 'utf8');
  fs.writeFileSync(path.join(dir, 'taptap_store_copy_zh.md'), k.taptapCopy, 'utf8');
  let copied = 0;
  for (const s of k.shots) {
    const src = path.join(k.shotsDir, s);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(shotDir, s));
      copied++;
    }
  }
  const manifest = {
    slug: k.slug,
    mode: '100% Pure Single-Player Offline (Zero Backend Server Required)',
    generatedAt: new Date().toISOString(),
    steamAssets: [
      'steam_header_460x215.png',
      'steam_main_616x353.png',
      'steam_hero_1920x620.png',
      'steam_logo_1280x400.png',
      'steam_library_600x900.png',
      'steam_store_copy_zh_en.md',
    ],
    taptapAssets: [
      'taptap_icon_512x512.png',
      'taptap_banner_1920x1080.png',
      'taptap_portrait_1080x1920.png',
      'taptap_store_copy_zh.md',
    ],
    screenshotsCount: copied,
  };
  fs.writeFileSync(path.join(dir, 'store_kit_manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`[build-store-kit] Exported complete Steam + TapTap store kit -> release/store-assets/${k.slug} (${copied} verified screenshots)`);
}
