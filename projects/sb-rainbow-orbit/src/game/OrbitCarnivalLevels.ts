/**
 * Chapter 7 · 「超能狂欢夜 · Mega Carnival」(Levels 73–84) — Master-Tier Spectacle & Precision Gauntlet!
 * Unlocked sequentially after Chapter 6: combines No-Draw Storm Zones, stroke limits, pure hand-drawn locks,
 * Rainbow Prism Splitters, Domino StarBombs & Magnet Coaster precision timing!
 *
 * Every single level & [H] hint stroke is 60Hz physics-verified (non-freebie, zero straight-line cheese, 3/3-star win!).
 */
import type { InkStroke, OrbitLevelSpec } from './RainbowOrbitModel';

export const ORBIT_CARNIVAL_LEVELS: readonly OrbitLevelSpec[] = [
    {"id":73,"name":"第 73 关 · 彩虹双生花","hint":"把小云团滑进紫金「分身棱镜」，瞬间变出两只小云团上下齐飞收割星星！","ballStart":{"x":185,"y":310},"inkBudget":790,"parInkRatio":0.24,"platforms":[{"x":185,"y":368,"w":190,"h":46,"angle":0.14,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1050,"y":330,"radius":50,"gravityRadius":212,"strength":15400000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":660,"y":565,"radius":34},{"x":855,"y":555,"radius":34},{"x":760,"y":155,"radius":28,"ampX":55,"speed":3,"phase":0.5}],"splitters":[{"x":525,"y":355,"radius":42,"extraClones":1,"spreadAngle":0.34,"color":"#C084FC"}],"bumpers":[{"x":760,"y":455,"radius":38,"power":580,"color":"#FB7185"}],"stars":[{"x":405,"y":375},{"x":725,"y":270},{"x":890,"y":335}],"noDrawZones":[{"x":540,"y":155,"w":395,"h":430}],"maxStrokes":2},
    {"id":74,"name":"第 74 关 · 星爆破晶门","hint":"撞响炽红「星辰爆弹」——冲击波瞬间炸碎整面水晶墙并自动收星推进终点！","ballStart":{"x":185,"y":350},"inkBudget":510,"parInkRatio":0.24,"platforms":[{"x":185,"y":408,"w":190,"h":46,"angle":0.14,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1055,"y":300,"radius":49,"gravityRadius":209,"strength":15136000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":695,"y":245,"radius":35,"breakable":true},{"x":695,"y":335,"radius":36,"breakable":true},{"x":695,"y":425,"radius":35,"breakable":true},{"x":695,"y":525,"radius":34}],"bombs":[{"x":580,"y":365,"radius":34,"blastRadius":205,"boostPower":640,"color":"#F43F5E"}],"stars":[{"x":420,"y":410},{"x":695,"y":335},{"x":890,"y":260}],"noDrawZones":[{"x":590,"y":155,"w":350,"h":430}],"maxStrokes":1,"allowedInks":["normal","bounce"],"noMidFlightAssist":true},
    {"id":75,"name":"第 75 关 · 三云弹球秀","hint":"穿过三重分身棱镜，三只小云团同时弹跳在弹球台上，任意一只进洞即胜利！","ballStart":{"x":185,"y":265},"inkBudget":700,"parInkRatio":0.24,"platforms":[{"x":185,"y":323,"w":190,"h":46,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1055,"y":285,"radius":58,"gravityRadius":255,"strength":17500000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":640,"y":585,"radius":34},{"x":845,"y":575,"radius":34}],"splitters":[{"x":475,"y":345,"radius":42,"extraClones":2,"spreadAngle":0.28,"color":"#A855F7"}],"bumpers":[{"x":685,"y":445,"radius":40,"power":610,"color":"#FB7185"},{"x":785,"y":235,"radius":36,"power":560,"color":"#F59E0B"}],"boostRings":[{"x":855,"y":330,"radius":48,"angle":-0.18,"boostSpeed":740,"color":"#14B8A6"}],"stars":[{"x":375,"y":345},{"x":675,"y":300},{"x":855,"y":330}],"noDrawZones":[{"x":495,"y":155,"w":445,"h":445}],"maxStrokes":2},
    {"id":76,"name":"第 76 关 · 多米诺三连爆","hint":"只需引爆第一颗星辰爆弹，冲击波会像多米诺骨牌般连环引爆三颗爆弹轰穿整座晶堡！","ballStart":{"x":185,"y":345},"inkBudget":370,"parInkRatio":0.24,"platforms":[{"x":185,"y":403,"w":190,"h":46,"angle":0.14,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1075,"y":255,"radius":50,"gravityRadius":212,"strength":16280000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":585,"y":350,"radius":34,"breakable":true},{"x":720,"y":295,"radius":36,"breakable":true},{"x":720,"y":390,"radius":36,"breakable":true},{"x":855,"y":315,"radius":36,"breakable":true},{"x":855,"y":405,"radius":34,"breakable":true},{"x":720,"y":550,"radius":34}],"bombs":[{"x":485,"y":375,"radius":34,"blastRadius":195,"boostPower":575,"color":"#F43F5E"},{"x":645,"y":355,"radius":32,"blastRadius":195,"boostPower":575,"color":"#F97316"},{"x":795,"y":335,"radius":32,"blastRadius":195,"boostPower":575,"color":"#EC4899"}],"stars":[{"x":375,"y":400},{"x":645,"y":290},{"x":855,"y":315}],"noDrawZones":[{"x":435,"y":155,"w":515,"h":435}],"maxStrokes":1,"noMidFlightAssist":true},
    {"id":77,"name":"第 77 关 · 倒悬双星磁轨","hint":"重力反转冲上云顶，穿过分身棱镜并用 [4] 星磁过山车倒挂领航！","ballStart":{"x":185,"y":385},"inkBudget":1610,"parInkRatio":0.14,"platforms":[{"x":185,"y":443,"w":190,"h":46,"angle":0.14,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1055,"y":215,"radius":47,"gravityRadius":209,"strength":14960000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":650,"y":500,"radius":36},{"x":650,"y":405,"radius":35},{"x":845,"y":470,"radius":34}],"gravFlips":[{"x":340,"y":495,"radius":42,"targetSign":-1,"color":"#06B6D4"}],"splitters":[{"x":565,"y":215,"radius":40,"extraClones":1,"spreadAngle":0.24,"color":"#C084FC"}],"stars":[{"x":380,"y":390},{"x":660,"y":195},{"x":875,"y":205}],"noDrawZones":[{"x":465,"y":265,"w":455,"h":325}],"maxStrokes":2,"noMidFlightAssist":true},
    {"id":78,"name":"第 78 关 · 星炮爆破要塞","hint":"滑进星轨大炮，一炮轰中晶石堡核心的星辰爆弹，炸开一条彩虹通道！","ballStart":{"x":185,"y":255},"inkBudget":290,"parInkRatio":0.24,"platforms":[{"x":185,"y":313,"w":185,"h":46,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1065,"y":255,"radius":47,"gravityRadius":209,"strength":15136000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":765,"y":195,"radius":34,"breakable":true},{"x":765,"y":275,"radius":36,"breakable":true},{"x":765,"y":360,"radius":34,"breakable":true},{"x":765,"y":495,"radius":34}],"cannons":[{"x":455,"y":410,"radius":38,"minAngle":-0.58,"maxAngle":-0.18,"sweepSpeed":2,"fireSpeed":760,"autoFireDelay":0.65,"fixedAngle":-0.32,"color":"#F59E0B"}],"bombs":[{"x":680,"y":315,"radius":36,"blastRadius":205,"boostPower":710,"color":"#F43F5E"}],"stars":[{"x":350,"y":360},{"x":765,"y":275},{"x":925,"y":260}],"noDrawZones":[{"x":470,"y":145,"w":480,"h":435}],"maxStrokes":1,"allowedInks":["normal","bounce"],"noMidFlightAssist":true},
    {"id":79,"name":"第 79 关 · 星门分身奇袭","hint":"先穿过分身棱镜再冲入虫洞星门，双云齐出瞬破晶墙直奔太阳星！","ballStart":{"x":185,"y":265},"inkBudget":340,"parInkRatio":0.24,"platforms":[{"x":185,"y":323,"w":185,"h":46,"angle":0.15,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1065,"y":365,"radius":47,"gravityRadius":209,"strength":14960000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":650,"y":185,"radius":36},{"x":650,"y":280,"radius":36},{"x":650,"y":375,"radius":36},{"x":650,"y":470,"radius":36},{"x":650,"y":560,"radius":34}],"portals":[{"id":"c_p79","a":{"x":485,"y":445},"b":{"x":805,"y":235},"radius":36,"color":"#A855F7","exitAngleB":0.36}],"splitters":[{"x":875,"y":275,"radius":40,"extraClones":1,"spreadAngle":0.26,"color":"#38BDF8"}],"stars":[{"x":365,"y":380},{"x":875,"y":275},{"x":965,"y":335}],"noDrawZones":[{"x":505,"y":145,"w":445,"h":440}],"maxStrokes":1,"allowedInks":["normal","bounce"],"noMidFlightAssist":true},
    {"id":80,"name":"第 80 关 · 磁轨星爆飞车","hint":"用 [4] 琥珀星磁笔画出大弧度云霄飞车轨道，翻越高墙后引爆星辰爆弹冲刺！","ballStart":{"x":185,"y":435},"inkBudget":1700,"parInkRatio":0.14,"platforms":[{"x":185,"y":493,"w":190,"h":46,"angle":0.08,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1065,"y":375,"radius":50,"gravityRadius":212,"strength":16720000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":605,"y":515,"radius":36},{"x":605,"y":425,"radius":36},{"x":605,"y":340,"radius":34},{"x":870,"y":315,"radius":35,"breakable":true},{"x":870,"y":400,"radius":35,"breakable":true}],"bombs":[{"x":785,"y":300,"radius":38,"blastRadius":205,"boostPower":520,"color":"#F43F5E"}],"stars":[{"x":390,"y":310},{"x":540,"y":242},{"x":870,"y":315}],"noDrawZones":[{"x":495,"y":315,"w":455,"h":275}],"maxStrokes":2,"allowedInks":["normal","bounce","magnet"],"noMidFlightAssist":true},
    {"id":81,"name":"第 81 关 · 斥力星爆回旋","hint":"借粉色排斥星的推力甩向星辰爆弹，二连星爆瞬间清空障碍送你入洞！","ballStart":{"x":185,"y":245},"inkBudget":1170,"parInkRatio":0.14,"platforms":[{"x":185,"y":303,"w":190,"h":46,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":560,"y":455,"radius":44,"gravityRadius":205,"strength":-11500000,"isGoal":false,"bodyColor":"#FBCFE8","patchColorA":"#F472B6","patchColorB":"#FFFFFF"},{"x":1065,"y":270,"radius":50,"gravityRadius":212,"strength":16280000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":825,"y":240,"radius":35,"breakable":true},{"x":825,"y":330,"radius":36,"breakable":true},{"x":825,"y":420,"radius":35,"breakable":true},{"x":560,"y":155,"radius":30,"ampX":52,"speed":2.3,"phase":0.6}],"bombs":[{"x":695,"y":310,"radius":34,"blastRadius":195,"boostPower":570,"color":"#F97316"},{"x":815,"y":330,"radius":32,"blastRadius":185,"boostPower":570,"color":"#EC4899"}],"stars":[{"x":435,"y":330},{"x":695,"y":310},{"x":940,"y":320}],"noDrawZones":[{"x":705,"y":155,"w":265,"h":435}],"maxStrokes":2,"noMidFlightAssist":true},
    {"id":82,"name":"第 82 关 · 三彗星碎晶潮","hint":"先触发三重分身再集体穿过加速环，三道彩虹彗星并肩撞碎满屏橙晶墙！","ballStart":{"x":185,"y":345},"inkBudget":770,"parInkRatio":0.24,"platforms":[{"x":185,"y":403,"w":190,"h":46,"angle":0.14,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1070,"y":295,"radius":49,"gravityRadius":212,"strength":15400000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":785,"y":195,"radius":36,"breakable":true},{"x":785,"y":285,"radius":38,"breakable":true},{"x":785,"y":375,"radius":38,"breakable":true},{"x":785,"y":465,"radius":36,"breakable":true},{"x":785,"y":555,"radius":34}],"boostRings":[{"x":520,"y":375,"radius":44,"angle":-0.18,"boostSpeed":820,"color":"#EC4899"}],"splitters":[{"x":625,"y":350,"radius":44,"extraClones":2,"spreadAngle":0.22,"color":"#C084FC"}],"stars":[{"x":520,"y":375},{"x":785,"y":285},{"x":945,"y":295}],"noDrawZones":[{"x":540,"y":155,"w":415,"h":435}],"maxStrokes":1,"noMidFlightAssist":true},
    {"id":83,"name":"第 83 关 · 反重力星爆交响","hint":"重力反转飞上天顶钻入旋转星炮，一炮连环炸开双爆弹与晶石阵！","ballStart":{"x":185,"y":415},"inkBudget":700,"parInkRatio":0.24,"platforms":[{"x":185,"y":473,"w":190,"h":46,"angle":0.12,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1075,"y":385,"radius":47,"gravityRadius":209,"strength":15400000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":750,"y":280,"radius":35,"breakable":true},{"x":750,"y":370,"radius":36,"breakable":true},{"x":880,"y":355,"radius":35,"breakable":true},{"x":540,"y":520,"radius":34}],"gravFlips":[{"x":345,"y":515,"radius":42,"targetSign":-1,"color":"#06B6D4"},{"x":695,"y":255,"radius":42,"targetSign":1,"color":"#06B6D4"}],"cannons":[{"x":555,"y":205,"radius":40,"minAngle":0.08,"maxAngle":0.42,"sweepSpeed":1.9,"fireSpeed":760,"autoFireDelay":0.62,"fixedAngle":0.24,"color":"#F59E0B"}],"bombs":[{"x":765,"y":320,"radius":36,"blastRadius":195,"boostPower":620,"color":"#F43F5E"},{"x":885,"y":355,"radius":34,"blastRadius":190,"boostPower":620,"color":"#F97316"}],"stars":[{"x":395,"y":295},{"x":765,"y":320},{"x":965,"y":375}],"noDrawZones":[{"x":575,"y":155,"w":385,"h":435}],"maxStrokes":2,"noMidFlightAssist":true},
    {"id":84,"name":"第 84 关 · ★ 超能狂欢总决赛","hint":"终极狂欢！弹球→星炮→分身棱镜→双星爆多米诺→满屏碎晶冲向暖黄太阳星！","ballStart":{"x":180,"y":245},"inkBudget":870,"parInkRatio":0.24,"platforms":[{"x":180,"y":303,"w":185,"h":46,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"}],"planets":[{"x":1085,"y":295,"radius":49,"gravityRadius":212,"strength":15840000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":856,"y":215,"radius":35,"breakable":true},{"x":856,"y":300,"radius":36,"breakable":true},{"x":856,"y":385,"radius":35,"breakable":true},{"x":540,"y":565,"radius":34},{"x":845,"y":555,"radius":34}],"bumpers":[{"x":415,"y":465,"radius":40,"power":620,"color":"#FB7185"}],"cannons":[{"x":540,"y":300,"radius":44,"minAngle":-0.22,"maxAngle":0.16,"sweepSpeed":2,"fireSpeed":760,"autoFireDelay":0.6,"fixedAngle":-0.02,"color":"#F59E0B"}],"splitters":[{"x":675,"y":295,"radius":44,"extraClones":2,"spreadAngle":0.22,"color":"#C084FC"}],"bombs":[{"x":790,"y":295,"radius":38,"blastRadius":215,"boostPower":640,"color":"#F43F5E"}],"stars":[{"x":375,"y":365},{"x":732,"y":295},{"x":960,"y":295}],"noDrawZones":[{"x":545,"y":155,"w":415,"h":435}],"maxStrokes":1,"noMidFlightAssist":true},
];

function makeHintStroke(
    points: Array<{ x: number; y: number }>,
    kind: 'normal' | 'bounce' | 'boost' | 'magnet'
): InkStroke {
    let length = 0;
    for (let i = 1; i < points.length; i++) {
        length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    const mult = kind === 'magnet' ? 2.25 : kind === 'boost' ? 4.0 : kind === 'bounce' ? 1.15 : 1.0;
    const color =
        kind === 'normal' ? '#6366F1' : kind === 'bounce' ? '#EC4899' : kind === 'boost' ? '#14B8A6' : '#F59E0B';
    return { points, kind, color, length, cost: length * mult };
}

function quadPts(
    p0: { x: number; y: number },
    ctrl: { x: number; y: number },
    p2: { x: number; y: number },
    segs = 14
): Array<{ x: number; y: number }> {
    const out: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const mt = 1 - t;
        out.push({
            x: Number((mt * mt * p0.x + 2 * mt * t * ctrl.x + t * t * p2.x).toFixed(1)),
            y: Number((mt * mt * p0.y + 2 * mt * t * ctrl.y + t * t * p2.y).toFixed(1)),
        });
    }
    return out;
}

export const ORBIT_CARNIVAL_HINTS: readonly (InkStroke | null)[] = [
    // Lv 73: Short surgical Boost strip into Twin-Buddy Prism Splitter -> upper/lower stars -> Goal!
    makeHintStroke(
        [
            { x: 318.2, y: 388.4 },
            { x: 332.4, y: 389.4 },
            { x: 346.6, y: 390.1 },
            { x: 360.8, y: 390.4 },
            { x: 375, y: 390.1 },
            { x: 389.2, y: 389.6 },
            { x: 403.3, y: 388.5 },
        ],
        'boost'
    ),
    // Lv 74: Elastic bridge straight into StarBomb Vault -> BOOM shatters crystal wall -> Goal!
    makeHintStroke(quadPts({ x: 270, y: 422 }, { x: 425, y: 438 }, { x: 565, y: 380 }, 14), 'bounce'),
    // Lv 75: Ramp into Triple Splitter -> Pinball symphony + Boost Ring -> Goal!
    makeHintStroke(quadPts({ x: 270, y: 338 }, { x: 375, y: 378 }, { x: 462, y: 356 }, 12), 'normal'),
    // Lv 76: Short surgical boost strip into Domino StarBomb #1 -> Triple Chain Reaction -> Goal!
    makeHintStroke(
        [
            { x: 333.4, y: 416.8 },
            { x: 341.2, y: 416.4 },
            { x: 348.9, y: 415.9 },
            { x: 356.6, y: 415.3 },
            { x: 364.3, y: 414.6 },
            { x: 372, y: 413.9 },
            { x: 379.7, y: 413.1 },
        ],
        'boost'
    ),
    // Lv 77: Anti-grav Magnet Coaster along ceiling through Splitter -> Goal!
    makeHintStroke(quadPts({ x: 345, y: 185 }, { x: 650, y: 168 }, { x: 960, y: 192 }, 16), 'magnet'),
    // Lv 78: Normal funnel into Star Cannon -> fires directly into StarBomb Fortress!
    makeHintStroke(quadPts({ x: 268, y: 328 }, { x: 360, y: 392 }, { x: 440, y: 418 }, 12), 'normal'),
    // Lv 79: Ramp into Portal A -> exits into Splitter -> Twin finish!
    makeHintStroke(quadPts({ x: 268, y: 338 }, { x: 375, y: 412 }, { x: 472, y: 452 }, 12), 'normal'),
    // Lv 80: Big Amber Magnet Coaster arch over crystal wall with gentle ski-jump tail into StarBomb -> Goal!
    makeHintStroke(
        [
            ...quadPts({ x: 278, y: 495 }, { x: 465, y: 185 }, { x: 675, y: 265 }, 12),
            { x: 725, y: 292 },
            { x: 775, y: 292 },
            { x: 815, y: 282 },
        ],
        'magnet'
    ),
    // Lv 81: Short surgical Boost kicker over Repel Planet into Double StarBomb!
    makeHintStroke(
        [
            { x: 329.8, y: 331.6 },
            { x: 346.6, y: 334.5 },
            { x: 363.4, y: 337.1 },
            { x: 380.3, y: 339.5 },
            { x: 397.2, y: 341.3 },
            { x: 414.2, y: 343 },
            { x: 431.2, y: 344.2 },
        ],
        'boost'
    ),
    // Lv 82: Short surgical Boost kicker into Boost Ring -> Triple Splitter -> Comet Shatter Wave!
    makeHintStroke(
        [
            { x: 293.8, y: 418.4 },
            { x: 303.7, y: 418.3 },
            { x: 313.6, y: 418.2 },
            { x: 323.5, y: 417.9 },
            { x: 333.4, y: 417.5 },
            { x: 343.3, y: 416.9 },
            { x: 353.2, y: 416.3 },
        ],
        'boost'
    ),
    // Lv 83: Ceiling Magnet scoop catching inverted Buddy straight into Star Cannon!
    makeHintStroke(quadPts({ x: 335, y: 205 }, { x: 445, y: 175 }, { x: 545, y: 205 }, 14), 'magnet'),
    // Lv 84: Grand Finale — guide straight onto top of Bumper -> bounces into Star Cannon -> Triple Splitter -> StarBomb!
    makeHintStroke(quadPts({ x: 265, y: 318 }, { x: 395, y: 392 }, { x: 520, y: 318 }, 14), 'normal'),
];
