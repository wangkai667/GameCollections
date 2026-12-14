/**
 * 《一抽带一串：连锁收杂物》 (Chain Tidy) — Commercial v2.0 Configuration, GDD Formulas & Visual Catalog.
 * Pure TypeScript (zero Laya runtime dependency) so Node test suites can import directly.
 */

export const DESIGN_W = 720;
export const DESIGN_H = 1280;

/**
 * GDD metrics are authored in 400px-wide mobile CSS logical space; scale smoothly to 720px crisp retina canvas.
 * Keeps exact GDD proportions (75px magnet -> 135 virtual px, 96px vacuum -> 173 virtual px, etc.).
 */
export const COORD_SCALE = DESIGN_W / 400; // 1.8

export type TidyCategory = 'tech' | 'clothing' | 'daily';

export type ChainKind = 'power_strip' | 'clothesline' | 'magnet' | 'wooden_tray' | 'ribbon_bundle';

export type PropKind = 'xray' | 'vacuum' | 'scatter' | 'freeze' | 'sort_storm' | 'magnet_surge';

export type LevelEventKind =
    | 'none'
    | 'mega_fiesta'
    | 'time_rush_clock'
    | 'golden_piggy'
    | 'frost_chill'
    | 'magnet_overdrive';

export type TidyGameMode = 'campaign' | 'daily';

export type TidyItemType =
    // 5 Chain Anchors (v1.0 three + v1.1 Pull-Out Wooden Tray + v4.0 Satin Ribbon Bundle!)
    | 'power_strip'
    | 'clothesline'
    | 'magnet'
    | 'wooden_tray'
    | 'ribbon_bundle'
    // Tech children & loose clutter
    | 'usb_cable'
    | 'adapter'
    | 'mouse'
    | 'headphones'
    | 'flash_drive'
    | 'gamepad_mini'
    | 'camera_mini'
    | 'earbuds_case'
    // Clothing children & loose clutter
    | 'sock'
    | 'tshirt'
    | 'beanie'
    | 'mitten'
    | 'scarf'
    | 'slipper_plush'
    // Daily metal (magnetizable) & non-metal loose clutter
    | 'key'
    | 'coin'
    | 'paperclip'
    | 'scissors'
    | 'watch_metal'
    | 'alarm_clock'
    | 'mug'
    | 'tape'
    | 'notebook'
    | 'comb'
    | 'sunglasses';

export interface PropCatalogSpec {
    id: PropKind;
    labelZh: string;
    shortSubZh: string;
    descZh: string;
    accentHex: string;
    defaultCount: number;
}

export const ALL_PROP_KINDS: readonly PropKind[] = [
    'xray',
    'vacuum',
    'scatter',
    'freeze',
    'sort_storm',
    'magnet_surge',
];

export const PROP_CATALOG: Record<PropKind, PropCatalogSpec> = {
    xray: {
        id: 'xray',
        labelZh: '透视',
        shortSubZh: '高亮关键件',
        descZh: '5秒透视高亮所有|连锁关键件位置',
        accentHex: '#F59E0B',
        defaultCount: 2,
    },
    vacuum: {
        id: 'vacuum',
        labelZh: '吸尘',
        shortSubZh: '4.5s 狂热吸',
        descZh: '立刻开启 4.5 秒|狂热吸尘割草模式',
        accentHex: '#38BDF8',
        defaultCount: 1,
    },
    scatter: {
        id: 'scatter',
        labelZh: '震散',
        shortSubZh: '破障+翻顶',
        descZh: '瞬间震碎胶带霜冻|解除压盖关键件置顶',
        accentHex: '#F43F5E',
        defaultCount: 2,
    },
    freeze: {
        id: 'freeze',
        labelZh: '冻时',
        shortSubZh: '8s 冻结计时',
        descZh: '冻结倒计时 8 秒|并减缓连击衰减',
        accentHex: '#60A5FA',
        defaultCount: 1,
    },
    sort_storm: {
        id: 'sort_storm',
        labelZh: '风暴',
        shortSubZh: '清槽+收8件',
        descZh: '立刻清空暂存槽杂物|并自动收纳最多 8 件',
        accentHex: '#A855F7',
        defaultCount: 1,
    },
    magnet_surge: {
        id: 'magnet_surge',
        labelZh: '磁暴',
        shortSubZh: '全屏吸金属',
        descZh: '发射超级磁暴瞬间|吸走全桌金属件',
        accentHex: '#FACC15',
        defaultCount: 1,
    },
};

export interface LevelEventSpec {
    id: LevelEventKind;
    nameZh: string;
    badgeZh: string;
    bannerSubZh: string;
    accentHex: string;
    bgHex: string;
}

export const LEVEL_EVENT_MAP: Record<LevelEventKind, LevelEventSpec> = {
    none: {
        id: 'none',
        nameZh: '经典整理',
        badgeZh: '',
        bannerSubZh: '优先抽关键件，极速攒满狂热吸尘!',
        accentHex: '#FACC15',
        bgHex: '#2A190F',
    },
    mega_fiesta: {
        id: 'mega_fiesta',
        nameZh: '超级杂物节',
        badgeZh: '杂物节',
        bannerSubZh: '开局 +35% 狂热 · 财神小猪出没 · 1.5× 金币!',
        accentHex: '#FACC15',
        bgHex: '#78350F',
    },
    time_rush_clock: {
        id: 'time_rush_clock',
        nameZh: '黄金闹钟抢救',
        badgeZh: '闹钟事件',
        bannerSubZh: '收纳双铃闹钟立刻奖励 +8 秒额外倒计时!',
        accentHex: '#FB7185',
        bgHex: '#881337',
    },
    golden_piggy: {
        id: 'golden_piggy',
        nameZh: '财神小猪巡游',
        badgeZh: '财神猪',
        bannerSubZh: '点击或捕捉巡游金猪，爆 +50 金币与 +20% 狂热!',
        accentHex: '#F59E0B',
        bgHex: '#78350F',
    },
    frost_chill: {
        id: 'frost_chill',
        nameZh: '冬日霜冻寒潮',
        badgeZh: '霜冻事件',
        bannerSubZh: '点击或震散冰封杂物得 +90 破冰奖!',
        accentHex: '#7DD3FC',
        bgHex: '#0C4A6E',
    },
    magnet_overdrive: {
        id: 'magnet_overdrive',
        nameZh: '磁力风暴日',
        badgeZh: '磁力风暴',
        bannerSubZh: '磁铁吸附范围 +35% · 桌面洒满额外星纹金币!',
        accentHex: '#FDE047',
        bgHex: '#713F12',
    },
};

export interface CategorySpec {
    id: TidyCategory;
    nameZh: string;
    shortZh: string;
    primaryHex: string;
    lightHex: string;
    darkHex: string;
    rimHex: string;
    accentHex: string;
}

export const CATEGORIES: readonly CategorySpec[] = [
    {
        id: 'tech',
        nameZh: '数码筐',
        shortZh: '数码',
        primaryHex: '#3B82F6',
        lightHex: '#DBEAFE',
        darkHex: '#1D4ED8',
        rimHex: '#1E3A8A',
        accentHex: '#38BDF8',
    },
    {
        id: 'clothing',
        nameZh: '衣物筐',
        shortZh: '衣物',
        primaryHex: '#F43F5E',
        lightHex: '#FFE4E6',
        darkHex: '#BE123C',
        rimHex: '#881337',
        accentHex: '#FB7185',
    },
    {
        id: 'daily',
        nameZh: '日用筐',
        shortZh: '日用',
        primaryHex: '#F59E0B',
        lightHex: '#FEF3C7',
        darkHex: '#B45309',
        rimHex: '#78350F',
        accentHex: '#FBBF24',
    },
];

export const CATEGORY_MAP: Record<TidyCategory, CategorySpec> = {
    tech: CATEGORIES[0],
    clothing: CATEGORIES[1],
    daily: CATEGORIES[2],
};

export interface ItemCatalogEntry {
    type: TidyItemType;
    category: TidyCategory;
    nameZh: string;
    codexDescZh: string;
    radiusLogical: number; // Base GDD logical radius (in 400px space)
    isAnchor: boolean;
    isMetal: boolean;
    chainKind?: ChainKind;
    defaultColor: string;
    accentColor: string;
}

export const ITEM_CATALOG: Record<TidyItemType, ItemCatalogEntry> = {
    // 4 Chain Anchors
    power_strip: {
        type: 'power_strip',
        category: 'tech',
        nameZh: '插线板',
        codexDescZh: '点击一键带走整串数据线与充电头',
        radiusLogical: 32,
        isAnchor: true,
        isMetal: false,
        chainKind: 'power_strip',
        defaultColor: '#F8FAFC',
        accentColor: '#3B82F6',
    },
    clothesline: {
        type: 'clothesline',
        category: 'clothing',
        nameZh: '晾衣绳轴',
        codexDescZh: '串着一排摇摆条纹袜的麻绳轴',
        radiusLogical: 28,
        isAnchor: true,
        isMetal: false,
        chainKind: 'clothesline',
        defaultColor: '#D97706',
        accentColor: '#F43F5E',
    },
    magnet: {
        type: 'magnet',
        category: 'daily',
        nameZh: '蹄形磁铁',
        codexDescZh: '点击吸起周边金属件整串飞入筐',
        radiusLogical: 29,
        isAnchor: true,
        isMetal: false,
        chainKind: 'magnet',
        defaultColor: '#EF4444',
        accentColor: '#E2E8F0',
    },
    wooden_tray: {
        type: 'wooden_tray',
        category: 'daily',
        nameZh: '抽底木托盘',
        codexDescZh: '点击抽走底座让上方杂物瀑布滑散',
        radiusLogical: 38,
        isAnchor: true,
        isMetal: false,
        chainKind: 'wooden_tray',
        defaultColor: '#C68B59',
        accentColor: '#78350F',
    },
    ribbon_bundle: {
        type: 'ribbon_bundle',
        category: 'clothing',
        nameZh: '丝带礼束',
        codexDescZh: '点击绸带结整束打包飞入衣物筐',
        radiusLogical: 30,
        isAnchor: true,
        isMetal: false,
        chainKind: 'ribbon_bundle',
        defaultColor: '#E11D48',
        accentColor: '#FACC15',
    },

    // Tech items
    usb_cable: {
        type: 'usb_cable',
        category: 'tech',
        nameZh: 'USB-C线',
        codexDescZh: '总爱缠在排插上的快充线头',
        radiusLogical: 19,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#38BDF8',
        accentColor: '#E2E8F0',
    },
    adapter: {
        type: 'adapter',
        category: 'tech',
        nameZh: '快充电源头',
        codexDescZh: '方方正正的桌面充电小方块',
        radiusLogical: 21,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#F1F5F9',
        accentColor: '#60A5FA',
    },
    mouse: {
        type: 'mouse',
        category: 'tech',
        nameZh: '无线鼠标',
        codexDescZh: '冰蓝色人体工学静音鼠标',
        radiusLogical: 23,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#E0F2FE',
        accentColor: '#2563EB',
    },
    headphones: {
        type: 'headphones',
        category: 'tech',
        nameZh: '头戴耳机',
        codexDescZh: '沉浸式降噪监听大耳机',
        radiusLogical: 25,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#1D4ED8',
        accentColor: '#93C5FD',
    },
    flash_drive: {
        type: 'flash_drive',
        category: 'tech',
        nameZh: '金属U盘',
        codexDescZh: '装满素材的薄荷蓝随身U盘',
        radiusLogical: 19,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#0EA5E9',
        accentColor: '#F8FAFC',
    },
    gamepad_mini: {
        type: 'gamepad_mini',
        category: 'tech',
        nameZh: '复古手柄',
        codexDescZh: '午休偷闲必备的掌上小手柄',
        radiusLogical: 24,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#4F46E5',
        accentColor: '#38BDF8',
    },
    camera_mini: {
        type: 'camera_mini',
        category: 'tech',
        nameZh: '复古拍立得',
        codexDescZh: '记录治愈房间日常的口袋相机',
        radiusLogical: 23,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#BAE6FD',
        accentColor: '#0284C7',
    },
    earbuds_case: {
        type: 'earbuds_case',
        category: 'tech',
        nameZh: '无线蓝牙耳塞',
        codexDescZh: '打开盖子亮灯的珍珠蓝耳机盒',
        radiusLogical: 20,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#7DD3FC',
        accentColor: '#F8FAFC',
    },

    // Clothing items
    sock: {
        type: 'sock',
        category: 'clothing',
        nameZh: '针织条纹袜',
        codexDescZh: '永远少一只的软绵条纹袜',
        radiusLogical: 21,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#FB7185',
        accentColor: '#FFF1F2',
    },
    tshirt: {
        type: 'tshirt',
        category: 'clothing',
        nameZh: '折叠T恤',
        codexDescZh: '刚晒完带着太阳香的珊瑚T恤',
        radiusLogical: 25,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#F43F5E',
        accentColor: '#FFE4E6',
    },
    beanie: {
        type: 'beanie',
        category: 'clothing',
        nameZh: '毛球针织帽',
        codexDescZh: '顶着奶油绒球的绞花毛线帽',
        radiusLogical: 23,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#EC4899',
        accentColor: '#FCE7F3',
    },
    mitten: {
        type: 'mitten',
        category: 'clothing',
        nameZh: '菱格棉手套',
        codexDescZh: '毛绒袖口的暖橘烘焙手套',
        radiusLogical: 22,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#FB923C',
        accentColor: '#FFF7ED',
    },
    scarf: {
        type: 'scarf',
        category: 'clothing',
        nameZh: '格纹围巾',
        codexDescZh: '英伦红金格纹流苏暖围巾',
        radiusLogical: 24,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#E11D48',
        accentColor: '#FDE047',
    },
    slipper_plush: {
        type: 'slipper_plush',
        category: 'clothing',
        nameZh: '绒兔家居拖鞋',
        codexDescZh: '踩上去软绵绵的蜜桃兔耳棉拖',
        radiusLogical: 23,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#FDBA74',
        accentColor: '#FFF1F2',
    },

    // Daily metal items (magnetizable!)
    key: {
        type: 'key',
        category: 'daily',
        nameZh: '黄铜钥匙',
        codexDescZh: '一靠近磁铁就叮当吸住的钥匙',
        radiusLogical: 19,
        isAnchor: false,
        isMetal: true,
        defaultColor: '#FBBF24',
        accentColor: '#FEF3C7',
    },
    coin: {
        type: 'coin',
        category: 'daily',
        nameZh: '星纹硬币',
        codexDescZh: '闪闪发亮的桌面幸运金币',
        radiusLogical: 17,
        isAnchor: false,
        isMetal: true,
        defaultColor: '#F59E0B',
        accentColor: '#FEF08A',
    },
    paperclip: {
        type: 'paperclip',
        category: 'daily',
        nameZh: '钢丝回形针',
        codexDescZh: '磁铁滚雪球最爱的金属小件',
        radiusLogical: 17,
        isAnchor: false,
        isMetal: true,
        defaultColor: '#CBD5E1',
        accentColor: '#F8FAFC',
    },
    scissors: {
        type: 'scissors',
        category: 'daily',
        nameZh: '手工剪刀',
        codexDescZh: '琥珀手柄精钢刀片小剪刀',
        radiusLogical: 22,
        isAnchor: false,
        isMetal: true,
        defaultColor: '#94A3B8',
        accentColor: '#F59E0B',
    },
    watch_metal: {
        type: 'watch_metal',
        category: 'daily',
        nameZh: '复古金属腕表',
        codexDescZh: '指针滴答的精钢金边腕表（可磁吸）',
        radiusLogical: 21,
        isAnchor: false,
        isMetal: true,
        defaultColor: '#E2E8F0',
        accentColor: '#F59E0B',
    },
    alarm_clock: {
        type: 'alarm_clock',
        category: 'daily',
        nameZh: '双铃闹钟',
        codexDescZh: '闹钟事件收集即赠 +8 秒时间冻结',
        radiusLogical: 23,
        isAnchor: false,
        isMetal: true,
        defaultColor: '#EF4444',
        accentColor: '#FACC15',
    },

    // Daily non-metal loose clutter
    mug: {
        type: 'mug',
        category: 'daily',
        nameZh: '拉花咖啡杯',
        codexDescZh: '冒着热气的爱心拿铁马克杯',
        radiusLogical: 23,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#FEF3C7',
        accentColor: '#92400E',
    },
    tape: {
        type: 'tape',
        category: 'daily',
        nameZh: '美纹纸胶带',
        codexDescZh: '手账达人必备的暖黄纸胶带',
        radiusLogical: 21,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#FACC15',
        accentColor: '#A16207',
    },
    notebook: {
        type: 'notebook',
        category: 'daily',
        nameZh: '牛皮手账本',
        codexDescZh: '系着松紧带的复古口袋笔记',
        radiusLogical: 24,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#D97706',
        accentColor: '#FEF3C7',
    },
    comb: {
        type: 'comb',
        category: 'daily',
        nameZh: '玳瑁木梳',
        codexDescZh: '圆润顺滑的琥珀纹宽齿木梳',
        radiusLogical: 21,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#B45309',
        accentColor: '#FDE68A',
    },
    sunglasses: {
        type: 'sunglasses',
        category: 'daily',
        nameZh: '琥珀太阳镜',
        codexDescZh: '出门度假随手一放的复古墨镜',
        radiusLogical: 22,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#D97706',
        accentColor: '#FEF3C7',
    },
};

export const CODEX_ITEM_ORDER: readonly TidyItemType[] = [
    'power_strip',
    'clothesline',
    'magnet',
    'wooden_tray',
    'ribbon_bundle',
    'usb_cable',
    'adapter',
    'mouse',
    'headphones',
    'flash_drive',
    'gamepad_mini',
    'camera_mini',
    'earbuds_case',
    'sock',
    'tshirt',
    'beanie',
    'mitten',
    'scarf',
    'slipper_plush',
    'key',
    'coin',
    'paperclip',
    'scissors',
    'watch_metal',
    'alarm_clock',
    'mug',
    'tape',
    'notebook',
    'comb',
    'sunglasses',
];

export const LOOSE_TECH_POOL: readonly TidyItemType[] = [
    'mouse',
    'headphones',
    'flash_drive',
    'gamepad_mini',
    'adapter',
    'camera_mini',
    'earbuds_case',
];
export const LOOSE_CLOTHING_POOL: readonly TidyItemType[] = [
    'tshirt',
    'beanie',
    'mitten',
    'scarf',
    'sock',
    'slipper_plush',
];
export const LOOSE_METAL_POOL: readonly TidyItemType[] = ['key', 'coin', 'paperclip', 'scissors', 'watch_metal'];
export const LOOSE_DAILY_NONMETAL_POOL: readonly TidyItemType[] = ['mug', 'tape', 'notebook', 'comb', 'sunglasses'];

export const SOCK_PALETTES: readonly [string, string][] = [
    ['#FB7185', '#FFF1F2'], // slot 0: coral sock sprite
    ['#38BDF8', '#E0F2FE'], // slot 1: sky blue sock sprite
    ['#FACC15', '#FEF9C3'], // slot 2: butter yellow sock sprite
];

export const CABLE_COLORS: readonly string[] = ['#38BDF8', '#60A5FA', '#2DD4BF', '#818CF8'];

/** Exact GDD §3 & §4 gameplay constants (stored in logical units + scaled virtual px). */
export const TIDY_RULES = {
    // Radii in GDD logical units (× COORD_SCALE for 720×1280 virtual canvas)
    magnetAttractRadius: 75 * COORD_SCALE, // 135px
    magnetTrembleRadius: 112 * COORD_SCALE, // 201.6px magnetic anticipation tremble!
    vacuumSuctionRadius: 96 * COORD_SCALE, // 172.8px
    vacuumCollectRadius: 42 * COORD_SCALE, // 75.6px
    avalancheMinRadius: 75 * COORD_SCALE, // 135px
    avalancheMaxRadius: 95 * COORD_SCALE, // 171px
    flyLiftHeight: 34 * COORD_SCALE, // 61.2px
    flyDurationSec: 0.34,
    flyEndScale: 0.45,
    chainStaggerSec: 0.06, // 60ms staggered fly-in & pop audio!

    // Pull-Out Wooden Tray (v1.1) thresholds
    trayAvalancheDist: 86,
    trayAvalancheSpeed: 215,
    trayAvalancheScore: 100,
    trayAvalancheFever: 15,

    // Tape Seal (v1.1), Cross-Tape (v7.0) & Frost Seal (v4.0) bonuses
    tapeRipScore: 80,
    crossTapeRipScore: 120,
    crossTapeFeverGain: 10,
    frostShatterScore: 90,
    alarmClockBonusSec: 8,
    goldenPiggyBonusCoins: 50,
    goldenPiggyBonusFever: 20,

    // Skill-Expression Flow & Priority Rush Order Bonuses (v7.0!)
    rushOrderBonusSec: 5,
    rushOrderBonusScore: 250,
    rushOrderBonusFever: 20,
    binClearTimeBonusSec: 1,
    megaMagnetThreshold: 6,
    megaMagnetBonusSec: 2,
    idleHintDelaySec: 4.5,

    // New Boosters (v4.0)
    freezeDurationSec: 8.0,
    sortStormMaxCount: 8,

    // Fever rules (GDD §3.2)
    feverSingleGain: 6,
    feverChainBaseGain: 14,
    feverChainPerItemGain: 6,
    feverMax: 100,
    feverAutoDurationSec: 5.0,
    feverPropDurationSec: 4.5,

    // Rotating Order Boxes + 6-Slot Hold Bar + Spatial Occlusion (v8.0 Strategic Tension Core!)
    holdBarCapacity: 6,
    holdFlyDurationSec: 0.24,
    occlusionOverlapRatio: 0.46,
    boxTargetCapacity: 5,

    // Category Bin / Order Box Completion Bonus (Mini-Climax Reward!)
    binClearBonusScore: 150,
    binClearFeverGain: 12,

    // Win-Streak Coin Bonus (v3.0 Retention Loop)
    streakCoinStep: 5,
    streakCoinCap: 30,

    // Combo & Scoring (GDD §4.2)
    comboDecaySec: 3.2,
    scoreBase: 50,
    scoreComboStep: 10,
    scoreComboBonusCap: 100,

    // Star thresholds (GDD §4.2)
    star3Ratio: 0.42,
    star2Ratio: 0.18,

    // Props (GDD §3.4 + v4.0 6-Booster Ecosystem)
    initialProps: {
        xray: 2,
        vacuum: 1,
        scatter: 2,
        freeze: 1,
        sort_storm: 1,
        magnet_surge: 1,
    } as Record<PropKind, number>,
    xrayDurationSec: 5.0,

    // IAA Clutch Revive (GDD §7.1)
    reviveMaxRemaining: 5,
    reviveBonusTimeSec: 15,
    reviveVacuumSec: 4.5,

    // Low time alert
    urgentThresholdSec: 10,
} as const;

/** 9:16 Virtual Canvas Layout Partition (v8.0 Rotating Boxes + Desk + 6-Slot Hold Bar + Prop Dock). */
export const LAYOUT = {
    hudTop: 0,
    hudHeight: 156,
    playTop: 156,
    playBottom: 1112,
    binsY: 164,
    binsHeight: 138,
    binsPadX: 16,
    binsGap: 12,
    activeBoxW: 246,
    queueBoxW: 172,
    deskTop: 310,
    deskBottom: 1002,
    deskLeft: 18,
    deskRight: DESIGN_W - 18,
    holdBarY: 1008,
    holdBarH: 98,
    holdBarPadX: 16,
    dockTop: 1114,
    dockHeight: 166,
} as const;

export type DifficultyTier = 'onboarding' | 'breather' | 'normal' | 'hard' | 'elite' | 'fiesta';

export type BoardFormation =
    | 'classic_spread'
    | 'layered_mountain'
    | 'twin_islands'
    | 'ring_fortress'
    | 'diagonal_cascade'
    | 'fiesta_mosaic';

export interface DifficultyTierSpec {
    id: DifficultyTier;
    labelZh: string;
    shortTagZh: string;
    coinMult: number;
    accentHex: string;
    bgHex: string;
    /** Ratio of allotted time vs baseline skilled-human clear duration (>1 = forgiving, <1 = tense!). */
    timeSlackRatio: number;
    anchorBuryDepth: 0 | 1 | 2 | 3;
    /** Tier-calibrated fair 3-star & 2-star remaining time ratios (so Elite 3★ is earnable via skill, not props!). */
    star3Ratio: number;
    star2Ratio: number;
}

export const DIFFICULTY_TIER_MAP: Record<DifficultyTier, DifficultyTierSpec> = {
    onboarding: {
        id: 'onboarding',
        labelZh: '新手爽关',
        shortTagZh: '轻松',
        coinMult: 1.0,
        accentHex: '#34D399',
        bgHex: '#065F46',
        timeSlackRatio: 1.55,
        anchorBuryDepth: 0,
        star3Ratio: 0.42,
        star2Ratio: 0.18,
    },
    breather: {
        id: 'breather',
        labelZh: '舒压爽关',
        shortTagZh: '舒压',
        coinMult: 1.0,
        accentHex: '#34D399',
        bgHex: '#065F46',
        timeSlackRatio: 1.38,
        anchorBuryDepth: 0,
        star3Ratio: 0.40,
        star2Ratio: 0.18,
    },
    normal: {
        id: 'normal',
        labelZh: '节奏进阶',
        shortTagZh: '进阶',
        coinMult: 1.0,
        accentHex: '#38BDF8',
        bgHex: '#1E3A8A',
        timeSlackRatio: 1.24,
        anchorBuryDepth: 1,
        star3Ratio: 0.35,
        star2Ratio: 0.16,
    },
    hard: {
        id: 'hard',
        labelZh: '策略困难关',
        shortTagZh: '困难',
        coinMult: 1.25,
        accentHex: '#FB923C',
        bgHex: '#9A3412',
        timeSlackRatio: 1.09,
        anchorBuryDepth: 2,
        star3Ratio: 0.34,
        star2Ratio: 0.14,
    },
    elite: {
        id: 'elite',
        labelZh: '高能精英关',
        shortTagZh: '精英',
        coinMult: 1.4,
        accentHex: '#F43F5E',
        bgHex: '#881337',
        timeSlackRatio: 1.01,
        anchorBuryDepth: 3,
        star3Ratio: 0.30,
        star2Ratio: 0.12,
    },
    fiesta: {
        id: 'fiesta',
        labelZh: '超级杂物节',
        shortTagZh: '狂欢',
        coinMult: 1.5,
        accentHex: '#FACC15',
        bgHex: '#78350F',
        timeSlackRatio: 1.32,
        anchorBuryDepth: 1,
        star3Ratio: 0.30,
        star2Ratio: 0.14,
    },
};

export interface BoardFormationSpec {
    id: BoardFormation;
    nameZh: string;
    shortNameZh: string;
    tipZh: string;
}

export const BOARD_FORMATION_MAP: Record<BoardFormation, BoardFormationSpec> = {
    classic_spread: { id: 'classic_spread', nameZh: '经典散落桌面', shortNameZh: '经典散落', tipZh: '关键件清晰分布，顺手一抽清串' },
    layered_mountain: { id: 'layered_mountain', nameZh: '层叠杂物山', shortNameZh: '层叠山阵', tipZh: '中心堆叠厚实，点抽托盘或震散开山!' },
    twin_islands: { id: 'twin_islands', nameZh: '双岛对峙阵', shortNameZh: '双岛对峙', tipZh: '左右两大杂物岛，点击磁铁吸附中路金属!' },
    ring_fortress: { id: 'ring_fortress', nameZh: '环形包围阵', shortNameZh: '环形包围', tipZh: '先破外围胶带/冰块，再点核心连串!' },
    diagonal_cascade: { id: 'diagonal_cascade', nameZh: '斜瀑桌面流', shortNameZh: '斜瀑桌面', tipZh: '沿对角线连续点串，极速攒满狂热吸尘!' },
    fiesta_mosaic: { id: 'fiesta_mosaic', nameZh: '狂欢大拼盘', shortNameZh: '狂欢拼盘', tipZh: '开局高狂热 + 财神猪巡游，痛快割草!' },
};

export interface LevelBlueprint {
    level: number;
    maxTimeSec: number;
    powerStripGroups: number;
    clotheslineGroups: number;
    magnetGroups: number;
    trayGroups: number;
    ribbonBundleGroups: number;
    tapeSealCount: number;
    crossTapeCount: number;
    frostSealCount: number;
    hasRushOrder: boolean;
    looseMetalCount: number;
    looseOtherCount: number;
    isFiesta: boolean;
    eventKind: LevelEventKind;
    difficultyTier: DifficultyTier;
    formation: BoardFormation;
    coinMult: number;
    anchorBuryDepth: 0 | 1 | 2 | 3;
    star3Ratio: number;
    star2Ratio: number;
    estimatedItems: number;
    estimatedHumanSec: number;
}

/** Curated tier-aware rotating special level events (never puts clock bloat onto breather stages!). */
export function computeLevelEvent(level: number, mode: TidyGameMode = 'campaign', seedHint = 0): LevelEventKind {
    if (mode === 'daily') {
        const pool: readonly LevelEventKind[] = ['time_rush_clock', 'golden_piggy', 'frost_chill', 'magnet_overdrive'];
        return pool[Math.abs(seedHint) % pool.length];
    }
    const lv = Math.max(1, Math.floor(level));
    if (lv % 5 === 0) return 'mega_fiesta';
    if (lv === 1 || lv === 3 || lv === 4) return 'none';
    if (lv === 2) return 'magnet_overdrive';
    if (lv === 6) return 'golden_piggy';
    if (lv === 7) return 'frost_chill';
    if (lv === 8) return 'time_rush_clock';
    if (lv === 9) return 'magnet_overdrive';

    // Chapter 3+ tier-harmonized event pairing:
    // Breather -> joyful loot/magnet (no timer-inflating alarm clocks!)
    // Normal -> clock / piggy / magnet rotation
    // Hard -> frost / clock / magnet tactical twists
    // Elite -> frost / magnet / clock high-stakes showdowns!
    const posInChapter = ((lv - 1) % 5) + 1;
    const ch = Math.floor((lv - 1) / 5);
    if (posInChapter === 1) {
        return ch % 2 === 0 ? 'golden_piggy' : 'magnet_overdrive';
    }
    if (posInChapter === 2) {
        const nPool: readonly LevelEventKind[] = ['time_rush_clock', 'golden_piggy', 'magnet_overdrive'];
        return nPool[ch % nPool.length];
    }
    if (posInChapter === 3) {
        const hPool: readonly LevelEventKind[] = ['frost_chill', 'time_rush_clock', 'magnet_overdrive'];
        return hPool[ch % hPool.length];
    }
    const ePool: readonly LevelEventKind[] = ['magnet_overdrive', 'frost_chill', 'time_rush_clock'];
    return ePool[ch % ePool.length];
}

/** Determine commercial 5-level sawtooth difficulty tier: Breather -> Normal -> Hard -> Elite -> Fiesta! */
export function computeDifficultyTier(level: number, mode: TidyGameMode = 'campaign'): DifficultyTier {
    if (mode === 'daily') return 'hard';
    const lv = Math.max(1, Math.floor(level));
    if (lv === 1) return 'onboarding';
    if (lv % 5 === 0) return 'fiesta';
    if (lv === 2) return 'breather';
    if (lv === 3) return 'normal';
    if (lv === 4) return 'hard';
    if (lv === 6) return 'breather';
    if (lv === 7) return 'hard';
    if (lv === 8) return 'normal';
    if (lv === 9) return 'elite';
    // Infinite 5-level sawtooth chapter cadence (Ch 3+):
    const posInChapter = ((lv - 1) % 5) + 1;
    if (posInChapter === 1) return 'breather';
    if (posInChapter === 2) return 'normal';
    if (posInChapter === 3) return 'hard';
    return 'elite';
}

/** Deterministic art-directed board formation selector so consecutive levels feel structurally distinct! */
export function computeBoardFormation(level: number, tier: DifficultyTier, mode: TidyGameMode = 'campaign'): BoardFormation {
    if (tier === 'fiesta') return 'fiesta_mosaic';
    if (level === 1) return 'classic_spread';
    if (level === 2) return 'twin_islands';
    if (level === 3) return 'layered_mountain';
    if (level === 4) return 'ring_fortress';
    if (mode === 'daily') return 'ring_fortress';
    const cycle: readonly BoardFormation[] = [
        'classic_spread',
        'diagonal_cascade',
        'twin_islands',
        'layered_mountain',
        'ring_fortress',
    ];
    return cycle[(Math.max(1, level) - 1) % cycle.length];
}

/**
 * Commercial v6.0 Sawtooth Procedural Level Blueprint & Physics-Calibrated Time Solver:
 * - Preserves gentle Lv 1 onboarding (~28 items / 54s) & introduces new mechanics one-by-one (Lv 2 Magnet, Lv 3 Tray, Lv 4 Tape, Lv 6 Ribbon, Lv 7 Frost, Lv 8 Clock)
 * - Caps total board clutter cleanly in the crisp playable 27..62 item sweet spot (zero chaotic 80-item walls!)
 * - Computes `maxTimeSec` from realistic human drag/chain/fever physics so Hard & Elite levels feel thrilling yet 100% fair!
 */
export function computeLevelBlueprint(level: number, mode: TidyGameMode = 'campaign', seedHint = 0): LevelBlueprint {
    const lv = Math.max(1, Math.floor(level));
    const isFiesta = lv % 5 === 0 && mode === 'campaign';
    const eventKind = computeLevelEvent(lv, mode, seedHint);
    const difficultyTier = computeDifficultyTier(lv, mode);
    const tierSpec = DIFFICULTY_TIER_MAP[difficultyTier];
    const formation = computeBoardFormation(lv, difficultyTier, mode);
    const chapter = Math.floor((lv - 1) / 5); // 0 = Lv1-5, 1 = Lv6-10, 2 = Lv11-15...

    let powerStripGroups: number;
    let clotheslineGroups: number;
    let magnetGroups: number;
    let trayGroups: number;
    let ribbonBundleGroups: number;
    let tapeSealCount: number;
    let crossTapeCount = 0;
    let frostSealCount: number;
    let looseMetalCount: number;
    let looseOtherCount: number;

    if (lv === 1) {
        // Pure inviting Lv 1 onboarding (~28 items)
        powerStripGroups = 1;
        clotheslineGroups = 1;
        magnetGroups = 1;
        trayGroups = 0;
        ribbonBundleGroups = 0;
        tapeSealCount = 0;
        frostSealCount = 0;
        looseMetalCount = 5;
        looseOtherCount = 10;
    } else if (lv === 2) {
        // Gentle Lv 2 Magnet Overdrive (~34 items)
        powerStripGroups = 2;
        clotheslineGroups = 1;
        magnetGroups = 1;
        trayGroups = 0;
        ribbonBundleGroups = 0;
        tapeSealCount = 0;
        frostSealCount = 0;
        looseMetalCount = 5;
        looseOtherCount = 9;
    } else if (lv === 3) {
        // Lv 3 Pull-Out Wooden Tray Showcase (~38 items)
        powerStripGroups = 2;
        clotheslineGroups = 1;
        magnetGroups = 1;
        trayGroups = 1;
        ribbonBundleGroups = 0;
        tapeSealCount = 0;
        frostSealCount = 0;
        looseMetalCount = 5;
        looseOtherCount = 10;
    } else if (lv === 4) {
        // Lv 4 First Strategy Hard Stage: Dual Masking Tape + Priority Rush Order (~45 items, 1.25x coins!)
        powerStripGroups = 2;
        clotheslineGroups = 2;
        magnetGroups = 1;
        trayGroups = 1;
        ribbonBundleGroups = 0;
        tapeSealCount = 2;
        frostSealCount = 0;
        looseMetalCount = 5;
        looseOtherCount = 12;
    } else if (lv === 5 && mode === 'campaign') {
        // Lv 5 First Mega Clutter Fiesta (~48 items, +35% Fever + Piggy + 1.5x coins!)
        powerStripGroups = 2;
        clotheslineGroups = 2;
        magnetGroups = 2;
        trayGroups = 1;
        ribbonBundleGroups = 0;
        tapeSealCount = 1;
        frostSealCount = 0;
        looseMetalCount = 6;
        looseOtherCount = 11;
    } else {
        // Sawtooth Chapter Scaling (Lv 6..∞ + Daily Challenge):
        // Breather dips down for relief; Hard & Elite push tactical depth (Cross-Tape, Rush Orders, Layered Buries)!
        const chBoost = Math.min(3, Math.floor(chapter / 2)); // gradual mastery growth across Ch 1..8+
        const isBreather = difficultyTier === 'breather';
        const isElite = difficultyTier === 'elite';
        const isHard = difficultyTier === 'hard';

        powerStripGroups = isBreather ? 2 : isElite ? 3 : Math.min(3, 2 + (lv >= 13 ? 1 : 0));
        clotheslineGroups = isBreather ? 1 : Math.min(2, 1 + (isHard || isElite || isFiesta || lv >= 7 ? 1 : 0));
        magnetGroups = isBreather ? 1 : Math.min(2, 1 + (isElite || isFiesta || eventKind === 'magnet_overdrive' ? 1 : 0));
        trayGroups = isElite && lv >= 14 ? 2 : isFiesta && lv >= 10 ? 2 : 1;
        ribbonBundleGroups = lv >= 6 ? 1 : 0;

        tapeSealCount = isBreather
            ? 1
            : isElite
              ? Math.min(3, 2 + (chapter >= 3 ? 1 : 0))
              : isHard
                ? Math.min(2, 1 + (chapter >= 2 ? 1 : 0))
                : 1;
        // Elite Ch 2+ introduces Reinforced X-Cross Heavy Tape (hp=3) on the strongest anchors!
        crossTapeCount = isElite ? Math.min(tapeSealCount, chapter >= 4 ? 2 : 1) : 0;
        frostSealCount = eventKind === 'frost_chill' ? (isElite ? 3 : 2) : 0;

        looseMetalCount = Math.min(6, (isBreather ? 4 : 5) + (eventKind === 'magnet_overdrive' ? 1 : 0));
        const trayLooseOffset = trayGroups >= 2 ? 4 : 0;
        looseOtherCount = Math.max(
            6,
            Math.min(13, (isBreather ? 7 : isElite ? 11 : 10) + chBoost) - trayLooseOffset
        );
    }

    const hasRushOrder =
        mode === 'daily' ||
        difficultyTier === 'hard' ||
        difficultyTier === 'elite';

    // Physics-Calibrated Human Baseline Clear Duration & Expected Board Item Count
    const chainCount = powerStripGroups + clotheslineGroups + magnetGroups + ribbonBundleGroups;
    const avgChainItems =
        powerStripGroups * 4.5 +
        clotheslineGroups * 4.5 +
        magnetGroups * 3.5 +
        ribbonBundleGroups * 4.5;
    const trayItems = trayGroups * 4.5; // 1 tray + ~3.5 riders
    const eventExtraItems = eventKind === 'magnet_overdrive' ? 3 : eventKind === 'time_rush_clock' ? 1 : 0;
    const estimatedItems = Math.round(avgChainItems + trayItems + looseMetalCount + looseOtherCount + eventExtraItems);

    // Realistic skilled-player physics timings (including 1–2 Fever Vacuum sweeps per stage!):
    // - Pulling a chain clears ~4.3 items in ~2.15s and feeds ~38% Fever
    // - Pulling a tray spills riders in ~2.4s
    // - Loose items (looseMetal + looseOther + tray riders + event extras), ~40% swept fast via Fever Vacuum -> avg ~0.76s/item
    // - Tape / Frost seals take ~1.3s swipe each (+0.65s extra per X-Cross Heavy Tape)
    const effectiveLoose = looseMetalCount + looseOtherCount + trayGroups * 3.5 + eventExtraItems;
    const obstacleCount = tapeSealCount + frostSealCount;
    const feverTimeCredit = isFiesta ? 3.8 : 0; // Fiesta starts at +35% Fever!
    const clockTimeCredit = eventKind === 'time_rush_clock' ? 5.5 : 0; // Player rescues the single +8s golden alarm clock!
    const rawHumanSec =
        4.2 +
        chainCount * 2.15 +
        trayGroups * 2.4 +
        effectiveLoose * 0.76 +
        obstacleCount * 1.3 +
        crossTapeCount * 0.65 -
        feverTimeCredit -
        clockTimeCredit;
    const estimatedHumanSec = Math.max(18, Math.round(rawHumanSec * 10) / 10);

    // Apply curated onboarding ramp (Lv 1..6) + physics-calibrated tension curve (Lv 7..∞)
    // Guarantees crisp sawtooth: Breather & Fiesta (3★ celebratory!) > Normal > Hard (2★ Avg / 3★ Master) > Elite!
    let maxTimeSec: number;
    if (mode === 'daily') {
        maxTimeSec = 47;
    } else if (lv === 1) {
        maxTimeSec = 54;
    } else if (lv === 2) {
        maxTimeSec = 52;
    } else if (lv === 3) {
        maxTimeSec = 49;
    } else if (lv === 4) {
        maxTimeSec = 41;
    } else if (lv === 5) {
        maxTimeSec = 50;
    } else if (lv === 6) {
        maxTimeSec = 50;
    } else {
        const floorSec =
            difficultyTier === 'breather'
                ? 49
                : difficultyTier === 'fiesta'
                  ? 51
                  : difficultyTier === 'elite'
                    ? 40
                    : 42;
        const ceilSec =
            difficultyTier === 'elite'
                ? 45
                : difficultyTier === 'hard'
                  ? 46
                  : difficultyTier === 'fiesta'
                    ? 55
                    : 53;
        maxTimeSec = Math.max(floorSec, Math.min(ceilSec, Math.round(estimatedHumanSec * tierSpec.timeSlackRatio)));
    }

    return {
        level: lv,
        maxTimeSec,
        powerStripGroups,
        clotheslineGroups,
        magnetGroups,
        trayGroups,
        ribbonBundleGroups,
        tapeSealCount,
        crossTapeCount,
        frostSealCount,
        hasRushOrder,
        looseMetalCount,
        looseOtherCount,
        isFiesta,
        eventKind,
        difficultyTier,
        formation,
        coinMult: mode === 'daily' ? 1.6 : tierSpec.coinMult,
        anchorBuryDepth: tierSpec.anchorBuryDepth,
        star3Ratio: tierSpec.star3Ratio,
        star2Ratio: tierSpec.star2Ratio,
        estimatedItems,
        estimatedHumanSec,
    };
}

/** Exact GDD §4.2 single-item score formula: 50 + min(100, combo * 10). */
export function computeItemScore(combo: number): number {
    return TIDY_RULES.scoreBase + Math.min(TIDY_RULES.scoreComboBonusCap, Math.max(0, combo) * TIDY_RULES.scoreComboStep);
}

/** Exact GDD §3.2 fever gain formula: single = 6%, chain (N>=2) = 14% + N * 6%. */
export function computeFeverGain(count: number): number {
    if (count <= 0) return 0;
    if (count === 1) return TIDY_RULES.feverSingleGain;
    return TIDY_RULES.feverChainBaseGain + count * TIDY_RULES.feverChainPerItemGain;
}

/** Exact GDD §4.2 star rating from remaining time ratio (supports optional Tier-calibrated thresholds!). */
export function computeStarRating(
    timeLeftSec: number,
    maxTimeSec: number,
    tier?: DifficultyTier
): 0 | 1 | 2 | 3 {
    if (timeLeftSec <= 0 || maxTimeSec <= 0) return 0;
    const ratio = timeLeftSec / maxTimeSec;
    const s3 = tier ? DIFFICULTY_TIER_MAP[tier].star3Ratio : TIDY_RULES.star3Ratio;
    const s2 = tier ? DIFFICULTY_TIER_MAP[tier].star2Ratio : TIDY_RULES.star2Ratio;
    if (ratio > s3) return 3;
    if (ratio > s2) return 2;
    return 1;
}

export function getComboTierBanner(combo: number): { label: string; color: string } | null {
    if (combo === 15) return { label: '收纳之神!', color: '#F43F5E' };
    if (combo === 10) return { label: '强迫症狂喜!', color: '#FACC15' };
    if (combo === 6) return { label: '停不下来!', color: '#38BDF8' };
    if (combo === 3) return { label: '好顺手!', color: '#34D399' };
    return null;
}

/** Dynamic level-start ribbon banner copy incorporating Difficulty Tier, Formation & Special Events! */
export function getLevelIntroInfo(
    level: number,
    mode: TidyGameMode,
    eventKind: LevelEventKind = 'none',
    tier: DifficultyTier = 'normal',
    formation: BoardFormation = 'classic_spread'
): { title: string; subtitle: string; accent: string; tag: string } {
    const tierSpec = DIFFICULTY_TIER_MAP[tier];
    const formSpec = BOARD_FORMATION_MAP[formation];

    if (mode === 'daily') {
        const ev = LEVEL_EVENT_MAP[eventKind];
        return {
            title: eventKind !== 'none' ? `每日挑战 · ${ev.nameZh}` : '每日同图挑战',
            subtitle: eventKind !== 'none' ? ev.bannerSubZh : '全服统一布阵 · 通关享 1.6× 金币',
            accent: '#38BDF8',
            tag: '每日 1.6×',
        };
    }
    if (level === 1) {
        return {
            title: '第 1 关 · 一抽带一串',
            subtitle: '对照顶部箱子点击关键件，非当前品类会进暂存槽!',
            accent: '#34D399',
            tag: '新手爽关',
        };
    }
    if (level === 3) {
        return {
            title: '第 3 关 · 抽底木托盘解锁',
            subtitle: '点击木托盘抽走底座，上方杂物雪崩散开!',
            accent: '#10B981',
            tag: formSpec.nameZh,
        };
    }
    if (level === 4) {
        return {
            title: '第 4 关 · 急单 + 双胶带策略关',
            subtitle: '优先清空顶部「急单筐」奖 +5s · 通关 1.25× 金币!',
            accent: '#FB923C',
            tag: '困难 1.25×',
        };
    }
    if (level === 9) {
        return {
            title: '第 9 关 · 十字重胶带精英战',
            subtitle: '连点撕开 X 型重封胶带 · 急单奖 +5s · 1.4×金币!',
            accent: '#F43F5E',
            tag: '精英 1.4×',
        };
    }
    if (eventKind !== 'none') {
        const ev = LEVEL_EVENT_MAP[eventKind];
        const coinTag = tierSpec.coinMult > 1 ? ` · ${tierSpec.coinMult}×金币` : '';
        return {
            title: `第 ${level} 关 · ${ev.nameZh}`,
            subtitle: ev.bannerSubZh,
            accent: tier === 'elite' ? '#F43F5E' : ev.accentHex,
            tag: `${tierSpec.shortTagZh}${coinTag}`,
        };
    }
    return {
        title: `第 ${level} 关 · ${formSpec.nameZh}`,
        subtitle: formSpec.tipZh,
        accent: tierSpec.accentHex,
        tag: tierSpec.coinMult > 1 ? `${tierSpec.shortTagZh} ${tierSpec.coinMult}×` : tierSpec.labelZh,
    };
}

/** Progression mastery badge title & next rank progress based on lifetime stars earned! */
export function getMasteryRank(totalStars: number): {
    titleZh: string;
    colorHex: string;
    nextTitleZh: string | null;
    starsToNext: number;
} {
    if (totalStars >= 60) return { titleZh: '宇宙收纳之神', colorHex: '#F43F5E', nextTitleZh: null, starsToNext: 0 };
    if (totalStars >= 36) return { titleZh: '强迫症大师', colorHex: '#A855F7', nextTitleZh: '宇宙收纳之神', starsToNext: 60 - totalStars };
    if (totalStars >= 18) return { titleZh: '极简生活家', colorHex: '#F59E0B', nextTitleZh: '强迫症大师', starsToNext: 36 - totalStars };
    if (totalStars >= 6) return { titleZh: '桌面治愈官', colorHex: '#10B981', nextTitleZh: '极简生活家', starsToNext: 18 - totalStars };
    return { titleZh: '见习整理师', colorHex: '#3B82F6', nextTitleZh: '桌面治愈官', starsToNext: 6 - totalStars };
}

/** Fair, deterministic social rank percentile for Daily Challenge Victory celebration. */
export function computeDailyPercentile(score: number, timeRatio: number): { grade: string; pct: number } {
    const weighted = score + Math.round(timeRatio * 1200);
    const pct = Math.max(62, Math.min(99, Math.round(60 + (weighted / 5600) * 39)));
    const grade = pct >= 95 ? 'SSS' : pct >= 88 ? 'S' : pct >= 78 ? 'A' : 'B';
    return { grade, pct };
}

/** Legacy helper preserved for backward compatibility. */
export interface DeskThemeSpec {
    id: string;
    nameZh: string;
    woodBase: string;
    woodLight: string;
    woodGrain: string;
    woodBorder: string;
    hudBg: string;
}

export const DESK_THEMES: readonly DeskThemeSpec[] = [
    {
        id: 'warm_oak',
        nameZh: '暖阳书桌',
        woodBase: '#C89B6E',
        woodLight: '#DFB68B',
        woodGrain: '#A97A4F',
        woodBorder: '#7C5332',
        hudBg: '#3B2517',
    },
    {
        id: 'nordic',
        nameZh: '北欧客厅',
        woodBase: '#D6C2A8',
        woodLight: '#E8D8C3',
        woodGrain: '#B8A084',
        woodBorder: '#7D6A56',
        hudBg: '#372D25',
    },
    {
        id: 'kitchen',
        nameZh: '烘焙厨房',
        woodBase: '#E3D1B8',
        woodLight: '#F3E7D4',
        woodGrain: '#C7AE8D',
        woodBorder: '#8D6949',
        hudBg: '#412A1C',
    },
    {
        id: 'vanity',
        nameZh: '星光化妆台',
        woodBase: '#E7CCC5',
        woodLight: '#F5E1DB',
        woodGrain: '#CFA99F',
        woodBorder: '#9A6D67',
        hudBg: '#462632',
    },
];

export function getDeskThemeForLevel(level: number): DeskThemeSpec {
    const idx = Math.floor((Math.max(1, level) - 1) / 3) % DESK_THEMES.length;
    return DESK_THEMES[idx];
}
