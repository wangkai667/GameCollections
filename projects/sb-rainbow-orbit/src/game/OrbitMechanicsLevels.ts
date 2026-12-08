/**
 * Chapter 8 · 「力学奇思 · Pure Mechanics」(Levels 85–96) — 100% Pure Offline Physics Brain-Teasers!
 * Always unlocked by default so every player can immediately explore:
 * - Dynamic Pivot Seesaws (物理跷跷板 — 真实杠杆力矩倾转与借力弹射)
 * - Physics Rolling Boulders (滚动滚石 — 画路送滚石踩开关、砸碎晶墙、压跷跷板)
 * - Dual-Buddy Shared-Bridge Escort (「一桥两用」双云团护送 — 一座桥先后带两只云团回家!)
 *
 * Every single level & [H] hint stroke is 60Hz deterministic physics-verified (non-freebie + guaranteed 3-star win!).
 */
import type { InkKind, InkStroke, OrbitLevelSpec } from './RainbowOrbitModel';

const MECH_INK_COLORS: Record<InkKind, string> = {
    normal: '#6366F1',
    bounce: '#EC4899',
    boost: '#14B8A6',
    magnet: '#F59E0B',
};
const MECH_INK_MULT: Record<InkKind, number> = {
    normal: 1.0,
    bounce: 1.15,
    boost: 2.45,
    magnet: 2.25,
};

function makeLineHint(
    pts: readonly { x: number; y: number }[],
    kind: InkKind = 'normal'
): InkStroke {
    let length = 0;
    for (let i = 1; i < pts.length; i++) {
        length += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return {
        points: pts.map((p) => ({ x: p.x, y: p.y })),
        kind,
        color: MECH_INK_COLORS[kind],
        length,
        cost: length * MECH_INK_MULT[kind],
    };
}

export const ORBIT_MECHANICS_LEVELS: readonly OrbitLevelSpec[] = [
    // Lv 85: Seesaw Lever Debut!
    {
        id: 85,
        name: '第 85 关 · 杠杆初遇',
        hint: '把云团引向木质跷跷板左端，体重会让跷跷板缓缓向右倾倒形成天桥！',
        ballStart: { x: 185, y: 235 },
        inkBudget: 950,
        allowedInks: ['normal'],
        parInkRatio: 0.42,
        platforms: [
            { x: 185, y: 295, w: 185, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        seesaws: [
            { x: 605, y: 405, w: 300, h: 22, initialAngle: 0.08, maxAngle: 0.45, restoring: 0.35, color: '#F59E0B' },
        ],
        planets: [
            { x: 1005, y: 465, radius: 62, gravityRadius: 255, strength: 17500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 605, y: 565, radius: 34 },
        ],
        stars: [{ x: 385, y: 345 }, { x: 615, y: 370 }, { x: 830, y: 445 }],
    },
    // Lv 86: Twin Seesaw Cascade!
    {
        id: 86,
        name: '第 86 关 · 双板接力',
        hint: '先借第一块跷跷板向右滑落，画一道短过渡桥接上第二块跷跷板！',
        ballStart: { x: 175, y: 195 },
        inkBudget: 920,
        allowedInks: ['normal', 'bounce'],
        parInkRatio: 0.4,
        platforms: [
            { x: 175, y: 253, w: 175, h: 44, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        seesaws: [
            { x: 470, y: 345, w: 240, h: 20, initialAngle: 0.08, maxAngle: 0.44, restoring: 0.35, color: '#F59E0B' },
            { x: 785, y: 455, w: 245, h: 20, initialAngle: 0.08, maxAngle: 0.44, restoring: 0.35, color: '#14B8A6' },
        ],
        planets: [
            { x: 1070, y: 495, radius: 60, gravityRadius: 255, strength: 17500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 635, y: 585, radius: 34 },
            { x: 470, y: 550, radius: 32 },
        ],
        stars: [{ x: 380, y: 295 }, { x: 635, y: 385 }, { x: 915, y: 480 }],
    },
    // Lv 87: Seesaw + Gravity Slingshot!
    {
        id: 87,
        name: '第 87 关 · 跷板引力弧',
        hint: '在跷跷板后方画一道薄荷加速坡，借助上方蓝星引力甩入终点！',
        ballStart: { x: 185, y: 270 },
        inkBudget: 1020,
        parInkRatio: 0.36,
        platforms: [
            { x: 185, y: 328, w: 185, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        seesaws: [
            { x: 455, y: 405, w: 260, h: 20, initialAngle: 0.12, maxAngle: 0.44, restoring: 0.35, color: '#F59E0B' },
        ],
        planets: [
            { x: 755, y: 225, radius: 44, gravityRadius: 215, strength: 13000000, isGoal: false, bodyColor: '#A5F3FC', patchColorA: '#C4B5FD', patchColorB: '#FFFFFF' },
            { x: 1055, y: 350, radius: 60, gravityRadius: 255, strength: 17500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 745, y: 575, radius: 34 },
            { x: 905, y: 560, radius: 32 },
        ],
        stars: [{ x: 445, y: 365 }, { x: 705, y: 410 }, { x: 895, y: 355 }],
    },
    // Lv 88: Seesaw Bounce Vault!
    {
        id: 88,
        name: '第 88 关 · 杠杆越晶墙',
        hint: '借跷跷板滑下蓄速，再在中央晶墙前画粉红弹力垫一跃而过！',
        ballStart: { x: 175, y: 205 },
        inkBudget: 950,
        allowedInks: ['normal', 'bounce'],
        parInkRatio: 0.36,
        platforms: [
            { x: 175, y: 263, w: 175, h: 44, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        seesaws: [
            { x: 425, y: 345, w: 255, h: 20, initialAngle: 0.14, maxAngle: 0.44, restoring: 0.35, color: '#F59E0B' },
        ],
        planets: [
            { x: 1030, y: 355, radius: 60, gravityRadius: 255, strength: 17500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 745, y: 515, radius: 34 },
            { x: 745, y: 435, radius: 34 },
        ],
        stars: [{ x: 420, y: 305 }, { x: 755, y: 325 }, { x: 895, y: 255 }],
    },
    // Lv 89: Rolling Boulder Switch Trigger!
    {
        id: 89,
        name: '第 89 关 · 滚石开闸',
        hint: '画一条线把上方滚石引入菱形开关解锁激光门，同时接住云团直通太阳星！',
        ballStart: { x: 185, y: 235 },
        inkBudget: 1050,
        allowedInks: ['normal', 'bounce'],
        parInkRatio: 0.34,
        platforms: [
            { x: 185, y: 295, w: 185, h: 46, angle: 0.12, color: '#8A7BFF', sideColor: '#6957E5' },
            { x: 470, y: 215, w: 135, h: 30, angle: 0.18, color: '#94A3B8', sideColor: '#64748B' },
        ],
        boulders: [
            { x: 455, y: 175, radius: 22, vx: 38, mass: 1.8, color: '#64748B' },
        ],
        gates: [
            { id: 'mech_g89', switchPos: { x: 755, y: 350 }, switchRadius: 30, gateA: { x: 855, y: 135 }, gateB: { x: 855, y: 545 }, color: '#F59E0B' },
        ],
        planets: [
            { x: 1050, y: 345, radius: 58, gravityRadius: 245, strength: 17000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 445, y: 565, radius: 34 },
        ],
        stars: [{ x: 425, y: 335 }, { x: 655, y: 350 }, { x: 895, y: 345 }],
    },
    // Lv 90: Rolling Boulder Smashes Fragile Crystal Wall!
    {
        id: 90,
        name: '第 90 关 · 巨石破晶',
        hint: '沉重滚石可以轻松撞碎裂纹水晶！先引滚石开路，再让云团紧随穿过！',
        ballStart: { x: 180, y: 255 },
        inkBudget: 1050,
        allowedInks: ['normal', 'bounce'],
        parInkRatio: 0.36,
        platforms: [
            { x: 180, y: 315, w: 180, h: 46, angle: 0.12, color: '#8A7BFF', sideColor: '#6957E5' },
            { x: 445, y: 235, w: 135, h: 30, angle: 0.22, color: '#94A3B8', sideColor: '#64748B' },
        ],
        boulders: [
            { x: 430, y: 194, radius: 24, vx: 60, mass: 2.0, color: '#64748B' },
        ],
        planets: [
            { x: 1050, y: 385, radius: 60, gravityRadius: 245, strength: 17000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 740, y: 380, radius: 34, breakable: true },
            { x: 740, y: 460, radius: 34, breakable: true },
            { x: 740, y: 560, radius: 34 },
        ],
        stars: [{ x: 410, y: 355 }, { x: 635, y: 385 }, { x: 880, y: 390 }],
    },
    // Lv 91: Boulder + Seesaw Counterweight!
    {
        id: 91,
        name: '第 91 关 · 配重跷跷板',
        hint: '滚石会稳稳压下跷跷板右端，趁跷跷板搭平顺着木板直接冲向终点！',
        ballStart: { x: 180, y: 290 },
        inkBudget: 1000,
        allowedInks: ['normal', 'bounce'],
        parInkRatio: 0.36,
        platforms: [
            { x: 180, y: 350, w: 180, h: 46, angle: 0.12, color: '#8A7BFF', sideColor: '#6957E5' },
            { x: 660, y: 215, w: 110, h: 26, angle: 0.06, color: '#94A3B8', sideColor: '#64748B' },
        ],
        boulders: [
            { x: 675, y: 175, radius: 22, vx: 22, mass: 2.6, color: '#64748B' },
        ],
        seesaws: [
            { x: 620, y: 425, w: 295, h: 22, initialAngle: -0.22, maxAngle: 0.45, restoring: 0.25, color: '#F59E0B' },
        ],
        planets: [
            { x: 1045, y: 450, radius: 62, gravityRadius: 255, strength: 17500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 620, y: 575, radius: 34 },
        ],
        stars: [{ x: 390, y: 375 }, { x: 620, y: 385 }, { x: 860, y: 435 }],
    },
    // Lv 92: Double Boulder Switch & Smash!
    {
        id: 92,
        name: '第 92 关 · 双石协奏',
        hint: '两颗滚石分头出发，一颗破晶一颗开闸，用一条长桥把云团平稳送回家！',
        ballStart: { x: 180, y: 265 },
        inkBudget: 1050,
        allowedInks: ['normal', 'bounce'],
        parInkRatio: 0.34,
        platforms: [
            { x: 180, y: 325, w: 180, h: 46, angle: 0.12, color: '#8A7BFF', sideColor: '#6957E5' },
            { x: 455, y: 215, w: 125, h: 28, angle: 0.22, color: '#94A3B8', sideColor: '#64748B' },
        ],
        boulders: [
            { x: 445, y: 174, radius: 23, vx: 55, mass: 1.9, color: '#64748B' },
        ],
        gates: [
            { id: 'mech_g92', switchPos: { x: 620, y: 345 }, switchRadius: 28, gateA: { x: 860, y: 140 }, gateB: { x: 860, y: 540 }, color: '#14B8A6' },
        ],
        planets: [
            { x: 1065, y: 360, radius: 58, gravityRadius: 245, strength: 17000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 740, y: 370, radius: 34, breakable: true },
            { x: 525, y: 560, radius: 34 },
        ],
        stars: [{ x: 400, y: 350 }, { x: 645, y: 365 }, { x: 905, y: 360 }],
    },
    // Lv 93: Twin Buddy Shared-Bridge Debut ("一桥两用")!
    {
        id: 93,
        name: '第 93 关 · 一桥两用',
        hint: '蜜桃伙伴会在 0.6 秒后同起点出发！画一座稳固的彩虹桥，带两只云团一起回家！',
        ballStart: { x: 205, y: 255 },
        twin: { x: 205, y: 255, delaySec: 0.65, launchVx: 32, color: '#F472B6' },
        inkBudget: 950,
        allowedInks: ['normal'],
        parInkRatio: 0.4,
        platforms: [
            { x: 205, y: 315, w: 205, h: 48, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        planets: [
            { x: 1020, y: 390, radius: 62, gravityRadius: 250, strength: 16500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 620, y: 545, radius: 34 },
        ],
        stars: [{ x: 445, y: 365 }, { x: 645, y: 390 }, { x: 830, y: 400 }],
    },
    // Lv 94: Twin Buddy Dual-Ramp Convergence!
    {
        id: 94,
        name: '第 94 关 · 双坡合流',
        hint: '两只云团从上下两座滑台先后出发，在中央合流踏上同一座薄荷加速桥！',
        ballStart: { x: 185, y: 215 },
        twin: { x: 185, y: 415, delaySec: 0.25, launchVx: 65, color: '#F472B6' },
        inkBudget: 1220,
        parInkRatio: 0.24,
        platforms: [
            { x: 185, y: 273, w: 185, h: 44, angle: 0.18, color: '#8A7BFF', sideColor: '#6957E5' },
            { x: 185, y: 473, w: 185, h: 44, angle: 0.12, color: '#F9A8D4', sideColor: '#EC4899' },
        ],
        planets: [
            { x: 1045, y: 365, radius: 62, gravityRadius: 255, strength: 17500000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 645, y: 585, radius: 34 },
        ],
        stars: [{ x: 430, y: 470 }, { x: 660, y: 435 }, { x: 865, y: 385 }],
    },
    // Lv 95: Twin Buddy Switch Escort!
    {
        id: 95,
        name: '第 95 关 · 伙伴开路',
        hint: '主云团率先扫过开关敞开激光门，蜜桃伙伴随后沿同一条长桥安全进港！',
        ballStart: { x: 190, y: 255 },
        twin: { x: 190, y: 255, delaySec: 0.72, launchVx: 32, color: '#F472B6' },
        inkBudget: 1020,
        allowedInks: ['normal', 'bounce'],
        parInkRatio: 0.36,
        platforms: [
            { x: 190, y: 315, w: 190, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
        ],
        gates: [
            { id: 'mech_g95', switchPos: { x: 565, y: 390 }, switchRadius: 28, gateA: { x: 815, y: 140 }, gateB: { x: 815, y: 540 }, color: '#F59E0B' },
        ],
        planets: [
            { x: 1040, y: 385, radius: 60, gravityRadius: 250, strength: 17000000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 565, y: 555, radius: 34 },
        ],
        stars: [{ x: 415, y: 365 }, { x: 655, y: 395 }, { x: 875, y: 390 }],
    },
    // Lv 96: Chapter 8 Grand Finale — Twin Buddies + Seesaw + Boulder!
    {
        id: 96,
        name: '第 96 关 · ★ 力学大师殿',
        hint: '终章试炼！滚石开闸、跷跷板架桥、双云团结伴回家——一笔画尽物理之美！',
        ballStart: { x: 185, y: 255 },
        twin: { x: 185, y: 255, delaySec: 0.7, launchVx: 32, color: '#F472B6' },
        inkBudget: 1100,
        allowedInks: ['normal', 'bounce'],
        parInkRatio: 0.34,
        platforms: [
            { x: 185, y: 315, w: 185, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
            { x: 525, y: 205, w: 120, h: 28, angle: 0.2, color: '#94A3B8', sideColor: '#64748B' },
        ],
        boulders: [
            { x: 515, y: 165, radius: 22, vx: 52, mass: 1.9, color: '#64748B' },
        ],
        seesaws: [
            { x: 575, y: 415, w: 260, h: 22, initialAngle: -0.18, maxAngle: 0.44, restoring: 0.85, color: '#F59E0B' },
        ],
        gates: [
            { id: 'mech_g96', switchPos: { x: 745, y: 360 }, switchRadius: 30, gateA: { x: 875, y: 140 }, gateB: { x: 875, y: 545 }, color: '#14B8A6' },
        ],
        planets: [
            { x: 1065, y: 385, radius: 60, gravityRadius: 250, strength: 17200000, isGoal: true, bodyColor: '#FFE169', patchColorA: '#FDA4AF', patchColorB: '#93C5FD' },
        ],
        crystals: [
            { x: 575, y: 565, radius: 34 },
        ],
        stars: [{ x: 390, y: 360 }, { x: 645, y: 395 }, { x: 905, y: 390 }],
    },
];

// Solver-verified hint strokes for Chapter 8 (Levels 85..96)
export const ORBIT_MECHANICS_HINTS: readonly InkStroke[] = [
    // Lv 85
    makeLineHint([{ x: 270, y: 325 }, { x: 400, y: 372 }, { x: 505, y: 390 }], 'normal'),
    // Lv 86
    makeLineHint([{ x: 265, y: 285 }, { x: 375, y: 325 }, { x: 660, y: 415 }], 'normal'),
    // Lv 87
    makeLineHint([{ x: 565, y: 455 }, { x: 725, y: 440 }, { x: 905, y: 375 }], 'boost'),
    // Lv 88
    makeLineHint([{ x: 605, y: 452 }, { x: 705, y: 468 }], 'bounce'),
    // Lv 89
    makeLineHint([{ x: 275, y: 325 }, { x: 545, y: 380 }, { x: 895, y: 375 }], 'normal'),
    // Lv 90
    makeLineHint([{ x: 270, y: 345 }, { x: 560, y: 415 }, { x: 870, y: 415 }], 'normal'),
    // Lv 91
    makeLineHint([{ x: 270, y: 375 }, { x: 440, y: 415 }, { x: 860, y: 455 }], 'normal'),
    // Lv 92
    makeLineHint([{ x: 270, y: 355 }, { x: 595, y: 395 }, { x: 895, y: 385 }], 'normal'),
    // Lv 93
    makeLineHint([{ x: 300, y: 348 }, { x: 605, y: 418 }, { x: 875, y: 428 }], 'normal'),
    // Lv 94 (surgical boost strip within 2.45x economy!)
    makeLineHint([{ x: 275, y: 500 }, { x: 495, y: 474 }, { x: 715, y: 417 }], 'boost'),
    // Lv 95
    makeLineHint([{ x: 285, y: 345 }, { x: 565, y: 418 }, { x: 880, y: 415 }], 'normal'),
    // Lv 96
    makeLineHint([{ x: 275, y: 345 }, { x: 445, y: 395 }, { x: 885, y: 415 }], 'normal'),
];
