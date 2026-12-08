/**
 * Chapter 6 · 「奇趣游乐场」(Levels 61–72) — Pure Core-Gameplay Toy-Box Showcase!
 * Always unlocked by default so every player can immediately experience:
 * - Cosmic Pinball Bumpers (弹球撞针)
 * - Gravity Flip Prisms (重力反转环)
 * - Amber Magnet Coaster Brush (第4支星磁过山车笔)
 * - Aimed Star Cannons (星轨旋转大炮 — 点击即射!)
 * - Rainbow Boost Rings & Fragile Crystal Overdrive Shatter (彩虹加速环 & 彗星破晶!)
 * - Live Mid-Flight Bullet-Time Rescue Drawing (空中神笔子弹时间!)
 *
 * Every level & [H] hint stroke is 60Hz physics-verified (non-freebie + guaranteed win!).
 */
import type { InkStroke, OrbitLevelSpec } from './RainbowOrbitModel';

export const ORBIT_PLAYGROUND_LEVELS: readonly OrbitLevelSpec[] = [
    // Lv 61: Welcoming High-Tolerance Cosmic Pinball Cascade!
    {
        id: 61,
        name: '第 61 关 · 弹球霓虹夜',
        hint: '把小云团滑向弹球撞针，体验弹球台式爽快连弹！飞行中按住屏幕可进子弹时间补笔！',
        ballStart: { x: 195, y: 245 },
        inkBudget: 1050,
        parInkRatio: 0.35,
        platforms: [
            { x: 195, y: 303, w: 195, h: 46, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1030, y: 270, radius: 60, gravityRadius: 260, strength: 17500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 640, y: 575, radius: 32 },
            { x: 830, y: 555, radius: 32 },
        ],
        bumpers: [
            { x: 545, y: 460, radius: 40, power: 610, color: '#FB7185' },
            { x: 670, y: 450, radius: 44, power: 600, color: '#F59E0B' },
        ],
        boostRings: [
            { x: 815, y: 344, radius: 56, angle: -0.43, boostSpeed: 720, color: '#38BDF8' },
        ],
        stars: [{ x: 420, y: 344 }, { x: 815, y: 344 }, { x: 925, y: 295 }],
    },
    // Lv 62: Gravity Flip Prism — Draw Upside-Down Ceiling Bridges!
    {
        id: 62,
        name: '第 62 关 · 倒悬彩虹天',
        hint: '落入青色「重力反转环」后重力朝天！在头顶画一道倒挂彩虹桥或星磁轨护送小云团吧！',
        ballStart: { x: 195, y: 375 },
        inkBudget: 1400,
        parInkRatio: 0.28,
        platforms: [
            { x: 195, y: 433, w: 195, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1030, y: 205, radius: 58, gravityRadius: 250, strength: 16500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 660, y: 490, radius: 36 },
            { x: 660, y: 395, radius: 34 },
            { x: 830, y: 465, radius: 34 },
        ],
        gravFlips: [
            { x: 345, y: 490, radius: 40, targetSign: -1, color: '#06B6D4' },
        ],
        stars: [{ x: 374, y: 419 }, { x: 655, y: 185 }, { x: 865, y: 185 }],
    },
    // Lv 63: 4th Brush — Amber Magnet Coaster Steep Climb & Ceiling Curve!
    {
        id: 63,
        name: '第 63 关 · 云霄磁轨环',
        hint: '选第 [4] 支琥珀「星磁过山车笔」！画一条大弧度过山车磁轨，小云团会牢牢吸在轨道上翻越晶墙！',
        ballStart: { x: 190, y: 445 },
        inkBudget: 1760,
        parInkRatio: 0.22,
        platforms: [
            { x: 190, y: 503, w: 195, h: 46, angle: 0.08, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1035, y: 235, radius: 56, gravityRadius: 245, strength: 16000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 650, y: 520, radius: 36 },
            { x: 650, y: 430, radius: 36 },
            { x: 650, y: 340, radius: 34 },
        ],
        stars: [{ x: 425, y: 445 }, { x: 645, y: 215 }, { x: 865, y: 220 }],
    },
    // Lv 64: Aimed Star Cannon + Rainbow Boost Ring!
    {
        id: 64,
        name: '第 64 关 · 星轨大炮台',
        hint: '把小云团滑进金色「星轨大炮」——瞄准光束对准彩虹加速环时点击屏幕即刻开炮（也可等待自动发射）！',
        ballStart: { x: 185, y: 255 },
        inkBudget: 900,
        parInkRatio: 0.35,
        platforms: [
            { x: 185, y: 313, w: 185, h: 46, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1055, y: 225, radius: 56, gravityRadius: 245, strength: 16500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 695, y: 485, radius: 36 },
            { x: 695, y: 395, radius: 34 },
            { x: 695, y: 565, radius: 34 },
        ],
        cannons: [
            { x: 455, y: 430, radius: 36, minAngle: -0.78, maxAngle: -0.18, sweepSpeed: 2.1, fireSpeed: 760, autoFireDelay: 0.65, color: '#F59E0B' },
        ],
        boostRings: [
            { x: 750, y: 255, radius: 38, angle: -0.08, boostSpeed: 740, color: '#14B8A6' },
        ],
        stars: [{ x: 350, y: 370 }, { x: 750, y: 255 }, { x: 915, y: 240 }],
    },
    // Lv 65: Rainbow Overdrive Comet Smash through Fragile Crystal Wall!
    {
        id: 65,
        name: '第 65 关 · 彗星破晶秀',
        hint: '穿过彩虹加速环点亮「彗星超载」，一头撞碎前方带金纹的裂纹晶墙！',
        ballStart: { x: 185, y: 370 },
        inkBudget: 950,
        parInkRatio: 0.35,
        platforms: [
            { x: 185, y: 428, w: 185, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1060, y: 300, radius: 56, gravityRadius: 250, strength: 16500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 745, y: 220, radius: 36, breakable: true },
            { x: 745, y: 310, radius: 38, breakable: true },
            { x: 745, y: 400, radius: 36, breakable: true },
            { x: 745, y: 495, radius: 34 },
        ],
        boostRings: [
            { x: 525, y: 395, radius: 38, angle: -0.22, boostSpeed: 790, color: '#EC4899' },
        ],
        stars: [{ x: 525, y: 395 }, { x: 745, y: 310 }, { x: 925, y: 300 }],
    },
    // Lv 66: Live Bullet-Time & Star-Ink-Refill Canyon!
    {
        id: 66,
        name: '第 66 关 · 空中神救峡谷',
        hint: '每吃一颗星实时回充 14% 星墨！试试发射后在空中按住屏幕进「子弹时间」实时补笔神救！',
        ballStart: { x: 185, y: 235 },
        inkBudget: 950,
        parInkRatio: 0.32,
        platforms: [
            { x: 185, y: 293, w: 185, h: 46, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 640, y: 205, radius: 42, gravityRadius: 210, strength: 11500000, isGoal: false, bodyColor: '#A5F3FC', patchColorA: '#C4B5FD', patchColorB: '#FFFFFF' },
            { x: 1060, y: 325, radius: 54, gravityRadius: 245, strength: 16500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 525, y: 560, radius: 34 },
            { x: 815, y: 540, radius: 34 },
        ],
        bumpers: [
            { x: 700, y: 440, radius: 38, power: 590, color: '#F59E0B' },
        ],
        boostRings: [
            { x: 910, y: 195, radius: 48, angle: 0.42, boostSpeed: 700, color: '#38BDF8' },
        ],
        stars: [{ x: 457, y: 341 }, { x: 640, y: 372 }, { x: 910, y: 195 }],
    },
    // Lv 67: Double Gravity Flip Inversion!
    {
        id: 67,
        name: '第 67 关 · 双重颠倒天幕',
        hint: '先反重力倒挂躲过下层紫晶，穿过第二个反转环恢复正常重力精准降落终点！',
        ballStart: { x: 185, y: 395 },
        inkBudget: 1150,
        parInkRatio: 0.3,
        platforms: [
            { x: 185, y: 453, w: 185, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1090, y: 415, radius: 56, gravityRadius: 255, strength: 17000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 615, y: 500, radius: 36 },
            { x: 615, y: 410, radius: 36 },
            { x: 615, y: 325, radius: 34 },
        ],
        gravFlips: [
            { x: 335, y: 510, radius: 40, targetSign: -1, color: '#06B6D4' },
            { x: 835, y: 205, radius: 42, targetSign: 1, color: '#EC4899' },
        ],
        stars: [{ x: 363, y: 435 }, { x: 620, y: 185 }, { x: 835, y: 205 }],
    },
    // Lv 68: Wormhole into Pinball Bumper Chamber!
    {
        id: 68,
        name: '第 68 关 · 星门弹球机',
        hint: '钻进虫洞直接空降霓虹弹球室，让撞针连击把你一路送进太阳星！',
        ballStart: { x: 185, y: 255 },
        inkBudget: 880,
        parInkRatio: 0.35,
        platforms: [
            { x: 185, y: 313, w: 185, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1075, y: 255, radius: 54, gravityRadius: 245, strength: 16500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 585, y: 185, radius: 35 },
            { x: 585, y: 275, radius: 35 },
            { x: 585, y: 365, radius: 35 },
            { x: 585, y: 455, radius: 35 },
            { x: 585, y: 545, radius: 35 },
        ],
        portals: [
            { id: 'pg_p68', a: { x: 445, y: 445 }, b: { x: 725, y: 230 }, radius: 34, color: '#A855F7', exitAngleB: 0.72 },
        ],
        bumpers: [
            { x: 830, y: 430, radius: 36, power: 680, color: '#FB7185' },
            { x: 960, y: 475, radius: 32, power: 640, color: '#38BDF8' },
        ],
        boostRings: [
            { x: 925, y: 345, radius: 44, angle: -0.45, boostSpeed: 700, color: '#14B8A6' },
        ],
        stars: [{ x: 355, y: 375 }, { x: 802, y: 302 }, { x: 925, y: 345 }],
    },
    // Lv 69: Star Cannon + Boost Ring + Double Fragile Crystal Wall Smash!
    {
        id: 69,
        name: '第 69 关 · 大炮破冰秀',
        hint: '滑进旋转星炮直接开火，穿透彩虹加速环并粉碎双层裂纹晶壁！',
        ballStart: { x: 185, y: 265 },
        inkBudget: 920,
        parInkRatio: 0.35,
        platforms: [
            { x: 185, y: 323, w: 185, h: 46, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1085, y: 245, radius: 54, gravityRadius: 250, strength: 17000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 770, y: 225, radius: 36, breakable: true },
            { x: 770, y: 315, radius: 36, breakable: true },
            { x: 865, y: 245, radius: 36, breakable: true },
            { x: 865, y: 335, radius: 36, breakable: true },
            { x: 770, y: 470, radius: 36 },
        ],
        cannons: [
            { x: 430, y: 420, radius: 36, minAngle: -0.62, maxAngle: -0.18, sweepSpeed: 2.0, fireSpeed: 820, autoFireDelay: 0.62, color: '#EC4899' },
        ],
        boostRings: [
            { x: 625, y: 335, radius: 38, angle: -0.22, boostSpeed: 860, color: '#F59E0B' },
        ],
        stars: [{ x: 625, y: 335 }, { x: 770, y: 285 }, { x: 960, y: 250 }],
    },
    // Lv 70: Magnet Rail + Repel Planet Ceiling Slingshot!
    {
        id: 70,
        name: '第 70 关 · 磁轨反重绕星',
        hint: '反转重力后用琥珀星磁笔画出贴顶过山车轨，绕过粉星排斥场直扑终点！',
        ballStart: { x: 185, y: 400 },
        inkBudget: 1480,
        parInkRatio: 0.26,
        platforms: [
            { x: 185, y: 458, w: 185, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 675, y: 365, radius: 46, gravityRadius: 190, strength: -10500000, isGoal: false, bodyColor: '#FBCFE8', patchColorA: '#F472B6', patchColorB: '#FFFFFF' },
            { x: 1060, y: 215, radius: 54, gravityRadius: 245, strength: 16500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 675, y: 545, radius: 34 },
            { x: 860, y: 475, radius: 34, ampY: 50, speed: 2.2, phase: 0.4 },
        ],
        gravFlips: [
            { x: 335, y: 515, radius: 40, targetSign: -1, color: '#06B6D4' },
        ],
        stars: [{ x: 363, y: 440 }, { x: 675, y: 185 }, { x: 895, y: 205 }],
    },
    // Lv 71: Dual Star Cannon Sky Relay!
    {
        id: 71,
        name: '第 71 关 · 双炮天际接力',
        hint: '先搭一座短桥送入第一门星炮，双炮接力连续轰鸣直穿星海！',
        ballStart: { x: 180, y: 245 },
        inkBudget: 900,
        parInkRatio: 0.35,
        platforms: [
            { x: 180, y: 303, w: 175, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1085, y: 215, radius: 54, gravityRadius: 245, strength: 16500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 590, y: 535, radius: 34 },
            { x: 875, y: 495, radius: 34 },
            { x: 735, y: 155, radius: 32 },
        ],
        cannons: [
            { x: 475, y: 410, radius: 36, minAngle: -0.42, maxAngle: -0.02, sweepSpeed: 1.9, fireSpeed: 740, autoFireDelay: 0.56, color: '#F59E0B' },
            { x: 760, y: 322, radius: 40, minAngle: -0.62, maxAngle: -0.18, sweepSpeed: 2.0, fireSpeed: 810, autoFireDelay: 0.56, color: '#38BDF8' },
        ],
        boostRings: [
            { x: 935, y: 255, radius: 38, angle: -0.18, boostSpeed: 760, color: '#14B8A6' },
        ],
        stars: [{ x: 615, y: 352 }, { x: 695, y: 335 }, { x: 889, y: 284 }],
    },
    // Lv 72: ★ Grand Toy-Box Rube Goldberg Symphony!
    {
        id: 72,
        name: '第 72 关 · ★ 彩虹游乐场狂欢',
        hint: '终极机关大联欢！弹球撞针 + 星炮 + 彩虹加速环 + 彗星破晶，一气呵成！',
        ballStart: { x: 175, y: 245 },
        inkBudget: 1150,
        parInkRatio: 0.3,
        platforms: [
            { x: 175, y: 303, w: 175, h: 46, angle: 0.16, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1095, y: 240, radius: 54, gravityRadius: 255, strength: 17500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 875, y: 225, radius: 36, breakable: true },
            { x: 875, y: 315, radius: 36, breakable: true },
            { x: 555, y: 555, radius: 34 },
            { x: 875, y: 485, radius: 36 },
        ],
        bumpers: [
            { x: 472, y: 458, radius: 38, power: 605, color: '#FB7185' },
        ],
        cannons: [
            { x: 545, y: 205, radius: 46, minAngle: 0.05, maxAngle: 0.45, sweepSpeed: 1.9, fireSpeed: 820, autoFireDelay: 0.56, color: '#F59E0B' },
        ],
        boostRings: [
            { x: 755, y: 280, radius: 46, angle: -0.12, boostSpeed: 860, color: '#EC4899' },
        ],
        stars: [{ x: 406, y: 352 }, { x: 755, y: 280 }, { x: 965, y: 255 }],
    },
];

export const ORBIT_PLAYGROUND_HINTS: readonly InkStroke[] = [
    // Lv 61: Super forgiving bridge rolling right onto Golden Bumper #2 -> Boost Ring -> Goal!
    {
        points: [{ x: 280, y: 318 }, { x: 390, y: 346 }, { x: 505, y: 368 }, { x: 618, y: 372 }],
        kind: 'normal',
        color: '#6366F1',
        length: 344,
        cost: 344,
    },
    // Lv 62: Upside-down ceiling magnet rail catching Buddy after Gravity Flip Ring!
    {
        points: [
            { x: 355, y: 155 },
            { x: 480, y: 145 },
            { x: 635, y: 152 },
            { x: 790, y: 165 },
            { x: 920, y: 182 },
        ],
        kind: 'magnet',
        color: '#F59E0B',
        length: 568,
        cost: 1278,
    },
    // Lv 63: Amber Magnet Coaster sweeping up & over the crystal wall!
    {
        points: [
            { x: 280, y: 506 },
            { x: 360, y: 492 },
            { x: 445, y: 448 },
            { x: 520, y: 365 },
            { x: 590, y: 265 },
            { x: 675, y: 215 },
            { x: 780, y: 215 },
            { x: 880, y: 228 },
        ],
        kind: 'magnet',
        color: '#F59E0B',
        length: 710,
        cost: 1598,
    },
    // Lv 64: Feed into Star Cannon -> Boost Ring -> Goal!
    {
        points: [{ x: 270, y: 328 }, { x: 340, y: 376 }, { x: 415, y: 422 }],
        kind: 'normal',
        color: '#6366F1',
        length: 174,
        cost: 174,
    },
    // Lv 65: Boost ramp into Rainbow Boost Ring -> Shatters Fragile Crystal Wall!
    {
        points: [{ x: 270, y: 438 }, { x: 355, y: 434 }, { x: 445, y: 418 }, { x: 500, y: 404 }],
        kind: 'boost',
        color: '#14B8A6',
        length: 234,
        cost: 573,
    },
    // Lv 66: Sweep smoothly over Bumper right-shoulder -> Boost Ring -> Goal!
    {
        points: [{ x: 270, y: 308 }, { x: 380, y: 352 }, { x: 490, y: 378 }, { x: 585, y: 392 }],
        kind: 'normal',
        color: '#6366F1',
        length: 326,
        cost: 326,
    },
    // Lv 67: Ceiling magnet bridge after Gravity Flip #1 -> Gravity Flip #2 -> Goal!
    {
        points: [
            { x: 345, y: 155 },
            { x: 490, y: 145 },
            { x: 645, y: 152 },
            { x: 785, y: 175 },
        ],
        kind: 'magnet',
        color: '#F59E0B',
        length: 444,
        cost: 999,
    },
    // Lv 68: Guide into Wormhole Portal A -> Pinball chamber!
    {
        points: [{ x: 270, y: 325 }, { x: 345, y: 382 }, { x: 418, y: 438 }],
        kind: 'normal',
        color: '#6366F1',
        length: 187,
        cost: 187,
    },
    // Lv 69: Feed into Star Cannon -> Boost Ring -> Double Fragile Shatter!
    {
        points: [{ x: 270, y: 338 }, { x: 340, y: 380 }, { x: 400, y: 414 }],
        kind: 'normal',
        color: '#6366F1',
        length: 152,
        cost: 152,
    },
    // Lv 70: Amber Magnet ceiling rail after Gravity Flip around Repel Planet!
    {
        points: [
            { x: 345, y: 162 },
            { x: 485, y: 148 },
            { x: 645, y: 152 },
            { x: 805, y: 168 },
            { x: 935, y: 192 },
        ],
        kind: 'magnet',
        color: '#F59E0B',
        length: 595,
        cost: 1339,
    },
    // Lv 71: Feed into Star Cannon #1 -> Cannon #2 -> Boost Ring -> Goal!
    {
        points: [{ x: 262, y: 318 }, { x: 345, y: 356 }, { x: 435, y: 396 }],
        kind: 'boost',
        color: '#14B8A6',
        length: 190,
        cost: 466,
    },
    // Lv 72: Feed onto Bumper right-shoulder -> Star Cannon -> Boost Ring -> Fragile Smash -> Goal!
    {
        points: [{ x: 256, y: 316 }, { x: 335, y: 352 }, { x: 405, y: 382 }],
        kind: 'normal',
        color: '#6366F1',
        length: 164,
        cost: 164,
    },
];
