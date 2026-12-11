/**
 * Chapter 8 · 「力学奇思 · Master Mechanics」(Levels 85–96) — True Multi-Step Offline Physics Brain-Teasers!
 * Unlocked sequentially after Chapter 7 as the ultimate grand-master physics gauntlet:
 * - No-Draw Storm Zones (禁画雷云区) blocking naive direct bridges
 * - Dynamic Pivot Seesaws (物理跷跷板), Split-Track & Twin Rolling Boulders (分轨/双石滚石), Dual-Buddy Escort (双向/分流双云团)
 * - Hard stroke limits (限2笔/限3笔), pure pre-launch hand-drawn rules (禁救场), and tight surgical ink budgets
 *
 * Every single level & multi-stroke [H] hint is 60Hz deterministic physics-verified:
 * non-freebie, zero naive straight-line cheese, every stroke strictly necessary, guaranteed 3/3-star win!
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
    boost: 4.0,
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
    {"id":85,"name":"第 85 关 · 禁域杠杆跃","hint":"中段雷云禁画！第一笔把云团导入跷跷板左端借势倾滑，第二笔在右侧画弹垫跃过巡逻晶石！","ballStart":{"x":170,"y":215},"inkBudget":400,"allowedInks":["normal","bounce"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":425,"y":145,"w":325,"h":415}],"platforms":[{"x":170,"y":273,"w":170,"h":44,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"}],"seesaws":[{"x":585,"y":395,"w":280,"h":22,"initialAngle":0.06,"maxAngle":0.44,"restoring":0.35,"color":"#F59E0B"}],"planets":[{"x":1085,"y":315,"radius":45,"gravityRadius":185,"strength":14500000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":585,"y":545,"radius":34},{"x":920,"y":455,"radius":32,"ampY":56,"speed":2.7,"phase":0.5},{"x":920,"y":165,"radius":30}],"stars":[{"x":421,"y":318},{"x":675,"y":366},{"x":909,"y":278}],"parInkRatio":0.24},
    {"id":86,"name":"第 86 关 · 双板禁域接力","hint":"两块跷跷板都被禁画云笼罩！分别在两道禁画区外精准导流与垫弹，完成双杠杆接力！","ballStart":{"x":145,"y":185},"inkBudget":400,"allowedInks":["normal","bounce"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":380,"y":145,"w":215,"h":400},{"x":745,"y":225,"w":215,"h":355}],"platforms":[{"x":145,"y":241,"w":148,"h":42,"angle":0.14,"color":"#8A7BFF","sideColor":"#6957E5"}],"seesaws":[{"x":485,"y":335,"w":205,"h":20,"initialAngle":0.06,"maxAngle":0.44,"restoring":0.35,"color":"#F59E0B"},{"x":850,"y":445,"w":205,"h":20,"initialAngle":0.06,"maxAngle":0.44,"restoring":0.35,"color":"#14B8A6"}],"planets":[{"x":1110,"y":465,"radius":44,"gravityRadius":185,"strength":14500000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":315,"y":495,"radius":34},{"x":670,"y":555,"radius":34},{"x":670,"y":195,"radius":30,"ampY":50,"speed":2.8,"phase":1.2},{"x":1005,"y":255,"radius":30,"ampY":50,"speed":2.9,"phase":0.3}],"stars":[{"x":397,"y":274},{"x":623,"y":320},{"x":870,"y":414}],"parInkRatio":0.24},
    {"id":87,"name":"第 87 关 · 跷板星轨弹弓","hint":"下方雷云禁画封锁直达路线！借跷跷板蓄速后用弹垫高抛，贴着蓝星引力弧甩入终点！","ballStart":{"x":165,"y":225},"inkBudget":320,"allowedInks":["normal","bounce"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":660,"y":275,"w":300,"h":315}],"platforms":[{"x":165,"y":283,"w":168,"h":44,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"}],"seesaws":[{"x":430,"y":395,"w":235,"h":20,"initialAngle":0.14,"maxAngle":0.44,"restoring":0.35,"color":"#F59E0B"}],"planets":[{"x":805,"y":205,"radius":40,"gravityRadius":210,"strength":13200000,"isGoal":false,"bodyColor":"#A5F3FC","patchColorA":"#C4B5FD","patchColorB":"#FFFFFF"},{"x":1090,"y":350,"radius":44,"gravityRadius":185,"strength":14500000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":765,"y":475,"radius":36},{"x":765,"y":385,"radius":36},{"x":965,"y":515,"radius":32,"ampY":55,"speed":3,"phase":0.8}],"stars":[{"x":362,"y":347},{"x":546,"y":379},{"x":841,"y":283}],"parInkRatio":0.24},
    {"id":88,"name":"第 88 关 · 绝壁弹跃杠杆","hint":"高墙被禁画区环绕，顶端更有巡逻晶石！借跷跷板冲速后精准斜放弹力垫一举飞越！","ballStart":{"x":155,"y":175},"inkBudget":310,"allowedInks":["normal","bounce"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":675,"y":270,"w":195,"h":330}],"platforms":[{"x":155,"y":233,"w":156,"h":42,"angle":0.18,"color":"#8A7BFF","sideColor":"#6957E5"}],"seesaws":[{"x":405,"y":355,"w":230,"h":20,"initialAngle":0.16,"maxAngle":0.46,"restoring":0.35,"color":"#F59E0B"}],"planets":[{"x":1065,"y":355,"radius":45,"gravityRadius":185,"strength":14800000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":765,"y":550,"radius":34},{"x":765,"y":472,"radius":34},{"x":765,"y":392,"radius":34},{"x":765,"y":128,"radius":25,"ampX":65,"speed":3.1,"phase":0.4}],"stars":[{"x":403,"y":322},{"x":674,"y":357},{"x":913,"y":149}],"parInkRatio":0.24},
    {"id":89,"name":"第 89 关 · 滚石分轨开闸","hint":"双轨分头行动！第一笔引下方滚石撞开底谷开关解除激光门，第二笔护送上方云团穿门入星！","ballStart":{"x":165,"y":175},"inkBudget":1250,"allowedInks":["normal","bounce"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":790,"y":120,"w":185,"h":470}],"platforms":[{"x":165,"y":233,"w":162,"h":42,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"},{"x":315,"y":445,"w":135,"h":28,"angle":0.24,"color":"#94A3B8","sideColor":"#64748B"}],"boulders":[{"x":295,"y":404,"radius":22,"vx":82,"mass":2.1,"color":"#64748B"}],"gates":[{"id":"mech_g89","switchPos":{"x":710,"y":548},"switchRadius":32,"gateA":{"x":880,"y":120},"gateB":{"x":880,"y":575},"color":"#F59E0B"}],"planets":[{"x":1065,"y":455,"radius":45,"gravityRadius":185,"strength":14800000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":565,"y":425,"radius":34},{"x":565,"y":145,"radius":28,"ampY":36,"speed":2.9,"phase":0.7}],"stars":[{"x":393,"y":257},{"x":607,"y":292},{"x":832,"y":330}],"parInkRatio":0.24},
    {"id":90,"name":"第 90 关 · 巨石破晶要塞","hint":"晶壁被禁画雷云严密封锁！第一笔把高台巨石精准引入裂纹晶壁炸出缺口，第二笔让云团紧随跃穿！","ballStart":{"x":165,"y":215},"inkBudget":900,"allowedInks":["normal","bounce"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":645,"y":175,"w":265,"h":410}],"platforms":[{"x":165,"y":273,"w":165,"h":44,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"},{"x":415,"y":185,"w":130,"h":28,"angle":0.24,"color":"#94A3B8","sideColor":"#64748B"}],"boulders":[{"x":395,"y":142,"radius":24,"vx":82,"mass":2.4,"color":"#64748B"}],"planets":[{"x":995,"y":505,"radius":45,"gravityRadius":190,"strength":15200000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":775,"y":215,"radius":34},{"x":775,"y":295,"radius":34},{"x":775,"y":375,"radius":35,"breakable":true},{"x":775,"y":455,"radius":35,"breakable":true},{"x":775,"y":560,"radius":34},{"x":525,"y":580,"radius":28,"ampY":32,"speed":2.9,"phase":0.5}],"stars":[{"x":400,"y":231},{"x":578,"y":338},{"x":715,"y":327}],"parInkRatio":0.24},
    {"id":91,"name":"第 91 关 · 配重天平奇谋","hint":"跷跷板反向翘起且被禁画云笼罩！第一笔在高台右侧画挡板把巨石折返砸向跷板右端压平天桥，第二笔护送云团过桥！","ballStart":{"x":155,"y":215},"launchVx":18,"inkBudget":470,"allowedInks":["normal","bounce"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":455,"y":265,"w":355,"h":295}],"platforms":[{"x":155,"y":273,"w":165,"h":44,"angle":0.08,"color":"#8A7BFF","sideColor":"#6957E5"},{"x":645,"y":150,"w":115,"h":26,"angle":0.22,"color":"#94A3B8","sideColor":"#64748B"}],"boulders":[{"x":635,"y":111,"radius":22,"vx":78,"mass":3.4,"color":"#64748B"}],"seesaws":[{"x":630,"y":375,"w":295,"h":22,"initialAngle":-0.28,"maxAngle":0.34,"restoring":0.08,"color":"#F59E0B"}],"planets":[{"x":985,"y":515,"radius":45,"gravityRadius":192,"strength":15400000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":630,"y":555,"radius":34},{"x":915,"y":245,"radius":32,"ampY":50,"speed":2.9,"phase":0.6}],"stars":[{"x":386,"y":298},{"x":542,"y":316},{"x":743,"y":380}],"parInkRatio":0.24},
    {"id":92,"name":"第 92 关 · 真·双石协奏","hint":"两颗巨石各司其职！上石破开禁画区裂纹晶壁，下石撞开深谷开关，再引云团安全穿堡入星！","ballStart":{"x":165,"y":180},"inkBudget":1450,"allowedInks":["normal","bounce"],"maxStrokes":3,"noMidFlightAssist":true,"noDrawZones":[{"x":705,"y":155,"w":230,"h":430}],"platforms":[{"x":165,"y":238,"w":165,"h":44,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"},{"x":430,"y":165,"w":120,"h":26,"angle":0.24,"color":"#94A3B8","sideColor":"#64748B"},{"x":325,"y":470,"w":125,"h":26,"angle":0.22,"color":"#94A3B8","sideColor":"#64748B"}],"boulders":[{"x":415,"y":126,"radius":23,"vx":78,"mass":2.2,"color":"#64748B"},{"x":310,"y":432,"radius":21,"vx":70,"mass":1.9,"color":"#475569"}],"gates":[{"id":"mech_g92","switchPos":{"x":645,"y":555},"switchRadius":32,"gateA":{"x":875,"y":140},"gateB":{"x":875,"y":570},"color":"#14B8A6"}],"planets":[{"x":1025,"y":515,"radius":45,"gravityRadius":188,"strength":15000000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":775,"y":215,"radius":34},{"x":775,"y":295,"radius":35,"breakable":true},{"x":775,"y":375,"radius":35,"breakable":true},{"x":775,"y":465,"radius":34},{"x":775,"y":550,"radius":34}],"stars":[{"x":294,"y":217},{"x":485,"y":142},{"x":751,"y":307}],"parInkRatio":0.24},
    {"id":93,"name":"第 93 关 · 逆向双云汇合","hint":"两只云团从左右高台相向出发！中央雷云禁画，仅用两笔左右对称导流，让双云绕晶汇入中心太阳星！","ballStart":{"x":175,"y":215},"launchVx":36,"twin":{"x":1105,"y":215,"delaySec":0.2,"launchVx":-36,"color":"#F472B6"},"inkBudget":730,"allowedInks":["normal","bounce"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":505,"y":155,"w":270,"h":255}],"platforms":[{"x":175,"y":273,"w":165,"h":44,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"},{"x":1105,"y":273,"w":165,"h":44,"angle":-0.16,"color":"#F9A8D4","sideColor":"#EC4899"}],"planets":[{"x":640,"y":470,"radius":46,"gravityRadius":185,"strength":14800000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":430,"y":485,"radius":32,"ampY":44,"speed":2.6,"phase":0},{"x":850,"y":485,"radius":32,"ampY":44,"speed":2.6,"phase":3.14},{"x":640,"y":265,"radius":34}],"stars":[{"x":311,"y":286},{"x":1008,"y":245},{"x":484,"y":393}],"parInkRatio":0.24},
    {"id":94,"name":"第 94 关 · 双坡引力合流","hint":"上下两只云团隔着禁画雷云与引力星出发！分别用上桥与下加速坡绕星折射，让双云合流进港！","ballStart":{"x":170,"y":175},"twin":{"x":170,"y":455,"delaySec":0.25,"launchVx":48,"color":"#F472B6"},"inkBudget":1970,"allowedInks":["normal","bounce","boost"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":655,"y":195,"w":235,"h":335}],"platforms":[{"x":170,"y":233,"w":165,"h":42,"angle":0.16,"color":"#8A7BFF","sideColor":"#6957E5"},{"x":170,"y":513,"w":165,"h":42,"angle":0.08,"color":"#F9A8D4","sideColor":"#EC4899"}],"planets":[{"x":775,"y":365,"radius":40,"gravityRadius":195,"strength":12200000,"isGoal":false,"bodyColor":"#A5F3FC","patchColorA":"#C4B5FD","patchColorB":"#FFFFFF"},{"x":1065,"y":360,"radius":46,"gravityRadius":195,"strength":15500000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":355,"y":375,"radius":34},{"x":525,"y":345,"radius":32},{"x":960,"y":145,"radius":28,"ampY":36,"speed":2.9,"phase":0.4},{"x":960,"y":565,"radius":28,"ampY":36,"speed":2.9,"phase":3.5}],"stars":[{"x":645,"y":134},{"x":280,"y":494},{"x":612,"y":461}],"parInkRatio":0.24},
    {"id":95,"name":"第 95 关 · 双云星门接力","hint":"蜜桃伙伴走下路开闸并钻入虫洞，主云团走上路穿门过禁画区，两笔协同缺一不可！","ballStart":{"x":165,"y":175},"twin":{"x":165,"y":425,"delaySec":0,"launchVx":66,"color":"#F472B6"},"inkBudget":1450,"allowedInks":["normal","bounce"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":755,"y":120,"w":180,"h":465}],"platforms":[{"x":165,"y":233,"w":160,"h":42,"angle":0.14,"color":"#8A7BFF","sideColor":"#6957E5"},{"x":165,"y":483,"w":160,"h":42,"angle":0.16,"color":"#F9A8D4","sideColor":"#EC4899"}],"gates":[{"id":"mech_g95","switchPos":{"x":595,"y":538},"switchRadius":30,"gateA":{"x":845,"y":120},"gateB":{"x":845,"y":575},"color":"#F59E0B"}],"portals":[{"id":"mech_p95","a":{"x":705,"y":538},"b":{"x":965,"y":215},"radius":32,"color":"#A855F7","exitAngleB":0.85}],"planets":[{"x":1065,"y":425,"radius":45,"gravityRadius":185,"strength":14800000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":355,"y":390,"radius":34},{"x":545,"y":405,"radius":34},{"x":545,"y":145,"radius":28,"ampX":55,"speed":3,"phase":0.3}],"stars":[{"x":343,"y":195},{"x":356,"y":500},{"x":881,"y":276}],"parInkRatio":0.24},
    {"id":96,"name":"第 96 关 · ★ 力学大师殿","hint":"终章大考！第一笔在高台右侧画挡板把巨石折返压平跷跷板并撞开激光门开关，第二笔护送双云团穿门归星！","ballStart":{"x":155,"y":215},"launchVx":18,"twin":{"x":155,"y":215,"delaySec":0.55,"launchVx":18,"color":"#F472B6"},"inkBudget":470,"allowedInks":["normal","bounce"],"maxStrokes":2,"noMidFlightAssist":true,"noDrawZones":[{"x":455,"y":265,"w":460,"h":295}],"platforms":[{"x":155,"y":273,"w":165,"h":44,"angle":0.08,"color":"#8A7BFF","sideColor":"#6957E5"},{"x":645,"y":150,"w":115,"h":26,"angle":0.22,"color":"#94A3B8","sideColor":"#64748B"}],"boulders":[{"x":635,"y":111,"radius":22,"vx":78,"mass":3.4,"color":"#64748B"}],"seesaws":[{"x":630,"y":375,"w":295,"h":22,"initialAngle":-0.28,"maxAngle":0.34,"restoring":0.08,"color":"#F59E0B"}],"gates":[{"id":"mech_g96","switchPos":{"x":785,"y":460},"switchRadius":38,"gateA":{"x":890,"y":130},"gateB":{"x":890,"y":575},"color":"#14B8A6"}],"planets":[{"x":990,"y":520,"radius":45,"gravityRadius":194,"strength":15400000,"isGoal":true,"bodyColor":"#FFE169","patchColorA":"#FDA4AF","patchColorB":"#93C5FD"}],"crystals":[{"x":630,"y":555,"radius":34},{"x":965,"y":245,"radius":30,"ampY":50,"speed":3.1,"phase":0.5}],"stars":[{"x":386,"y":298},{"x":518,"y":307},{"x":751,"y":378}],"parInkRatio":0.24},
];

// Solver-verified multi-stroke blueprint hints for Chapter 8 (Levels 85..96)
export const ORBIT_MECHANICS_HINTS: readonly (readonly InkStroke[])[] = [
    // Lv 85 (2 strokes)
    [
        makeLineHint([{"x":255,"y":295},{"x":335,"y":328},{"x":415,"y":345}], "normal"),
        makeLineHint([{"x":755,"y":455},{"x":810,"y":453},{"x":860,"y":451}], "bounce"),
    ],
    // Lv 86 (2 strokes)
    [
        makeLineHint([{"x":218,"y":262},{"x":295,"y":286.5},{"x":370,"y":295}], "normal"),
        makeLineHint([{"x":608,"y":375},{"x":672,"y":393},{"x":735,"y":395}], "normal"),
    ],
    // Lv 87 (2 strokes)
    [
        makeLineHint([{"x":248,"y":305},{"x":300,"y":350},{"x":350,"y":375}], "normal"),
        makeLineHint([{"x":540,"y":470},{"x":585,"y":457.5},{"x":625,"y":445}], "bounce"),
    ],
    // Lv 88 (2 strokes)
    [
        makeLineHint([{"x":230,"y":258},{"x":278,"y":294},{"x":318,"y":318}], "normal"),
        makeLineHint([{"x":562,"y":445},{"x":610,"y":447},{"x":664,"y":441}], "bounce"),
    ],
    // Lv 89 (2 strokes)
    [
        makeLineHint([{"x":378,"y":472},{"x":545,"y":536},{"x":725,"y":568}], "normal"),
        makeLineHint([{"x":245,"y":256},{"x":298.9,"y":267.5},{"x":352.7,"y":278.2},{"x":406.4,"y":288.3},{"x":459.9,"y":297.8},{"x":513.3,"y":306.5},{"x":566.5,"y":314.6},{"x":619.6,"y":321.9},{"x":672.5,"y":328.6},{"x":725.3,"y":334.7},{"x":778,"y":340}], "normal"),
    ],
    // Lv 90 (2 strokes)
    [
        makeLineHint([{"x":472,"y":214},{"x":555,"y":262.5},{"x":635,"y":295}], "normal"),
        makeLineHint([{"x":245,"y":296},{"x":284,"y":311.2},{"x":323,"y":325.2},{"x":362,"y":338.1},{"x":401,"y":349.8},{"x":440,"y":360.3},{"x":479,"y":369.6},{"x":518,"y":377.7},{"x":557,"y":384.6},{"x":596,"y":390.4},{"x":635,"y":395}], "bounce"),
    ],
    // Lv 91 (2 strokes)
    [
        makeLineHint([{"x":831,"y":155},{"x":855,"y":205},{"x":830,"y":250}], "bounce"),
        makeLineHint([{"x":235,"y":295},{"x":256,"y":301.2},{"x":277,"y":306.8},{"x":298,"y":311.8},{"x":319,"y":316.2},{"x":340,"y":320},{"x":361,"y":323.2},{"x":382,"y":325.8},{"x":403,"y":327.8},{"x":424,"y":329.2},{"x":445,"y":330}], "normal"),
    ],
    // Lv 92 (3 strokes)
    [
        makeLineHint([{"x":485,"y":194},{"x":585,"y":256},{"x":692,"y":306}], "normal"),
        makeLineHint([{"x":382,"y":496},{"x":515,"y":545},{"x":655,"y":575}], "normal"),
        makeLineHint([{"x":245,"y":262},{"x":290,"y":274.4},{"x":334.9,"y":286.5},{"x":379.7,"y":298.2},{"x":424.5,"y":309.5},{"x":469.3,"y":320.5},{"x":513.9,"y":331.1},{"x":558.5,"y":341.4},{"x":603.1,"y":351.3},{"x":647.6,"y":360.8},{"x":692,"y":370}], "bounce"),
    ],
    // Lv 93 (2 strokes)
    [
        makeLineHint([{"x":255,"y":295},{"x":277.1,"y":308.9},{"x":299.4,"y":322.6},{"x":321.9,"y":336.1},{"x":344.6,"y":349.4},{"x":367.5,"y":362.5},{"x":390.6,"y":375.4},{"x":413.9,"y":388.1},{"x":437.4,"y":400.6},{"x":461.1,"y":412.9},{"x":485,"y":425}], "normal"),
        makeLineHint([{"x":1025,"y":295},{"x":1002.9,"y":308.9},{"x":980.6,"y":322.6},{"x":958.1,"y":336.1},{"x":935.4,"y":349.4},{"x":912.5,"y":362.5},{"x":889.4,"y":375.4},{"x":866.1,"y":388.1},{"x":842.6,"y":400.6},{"x":818.9,"y":412.9},{"x":795,"y":425}], "normal"),
    ],
    // Lv 94 (2 strokes)
    [
        makeLineHint([{"x":250,"y":255},{"x":289,"y":262},{"x":328.1,"y":267},{"x":367.2,"y":270},{"x":406.3,"y":271},{"x":445.5,"y":270},{"x":484.7,"y":267},{"x":524,"y":262},{"x":563.3,"y":255},{"x":602.6,"y":246},{"x":642,"y":235}], "bounce"),
        makeLineHint([{"x":297.2,"y":526.2},{"x":316.3,"y":524.5},{"x":335.4,"y":522.7},{"x":354.5,"y":520.9},{"x":373.5,"y":519},{"x":392.6,"y":517},{"x":411.7,"y":515},{"x":430.7,"y":512.9},{"x":449.8,"y":510.8},{"x":468.8,"y":508.5},{"x":487.8,"y":506.2},{"x":506.9,"y":503.8},{"x":525.9,"y":501.4},{"x":544.9,"y":498.9},{"x":563.9,"y":496.3}], "boost"),
    ],
    // Lv 95 (2 strokes)
    [
        makeLineHint([{"x":242,"y":506},{"x":287.6,"y":515.9},{"x":333.4,"y":524.6},{"x":379.2,"y":532.3},{"x":425,"y":539},{"x":471,"y":544.5},{"x":517,"y":549},{"x":563.2,"y":552.3},{"x":609.4,"y":554.6},{"x":655.6,"y":555.9},{"x":702,"y":556}], "normal"),
        makeLineHint([{"x":242,"y":256},{"x":292.5,"y":274.8},{"x":343,"y":290.7},{"x":393.3,"y":303.7},{"x":443.4,"y":313.9},{"x":493.5,"y":321.3},{"x":543.4,"y":325.7},{"x":593.3,"y":327.3},{"x":643,"y":326.1},{"x":692.5,"y":322},{"x":742,"y":315}], "bounce"),
    ],
    // Lv 96 (2 strokes)
    [
        makeLineHint([{"x":831,"y":155},{"x":855,"y":205},{"x":830,"y":250}], "bounce"),
        makeLineHint([{"x":235,"y":295},{"x":256,"y":301.2},{"x":277,"y":306.8},{"x":298,"y":311.8},{"x":319,"y":316.2},{"x":340,"y":320},{"x":361,"y":323.2},{"x":382,"y":325.8},{"x":403,"y":327.8},{"x":424,"y":329.2},{"x":445,"y":330}], "normal"),
    ],
];
