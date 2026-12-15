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

export type TidyCategory = 'tech' | 'clothing' | 'daily' | 'snack' | 'study';

export type ChainKind = 'power_strip' | 'clothesline' | 'magnet' | 'wooden_tray' | 'ribbon_bundle';

export type PropKind = 'xray' | 'hold_clear' | 'scatter' | 'freeze' | 'sort_storm' | 'magnet_surge';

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
    | 'sunglasses'
    // v5.0 Mint Café Snacks (Green) & Lavender Stationery (Purple)!
    | 'boba_tea'
    | 'matcha_donut'
    | 'cookie_tin'
    | 'pen_set'
    | 'sticky_notes'
    | 'eraser_cute';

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
    'hold_clear',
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
    hold_clear: {
        id: 'hold_clear',
        labelZh: '清槽',
        shortSubZh: '释放3格暂存',
        descZh: '立刻打包最多 3 件|暂存槽杂物缓解危机',
        accentHex: '#10B981',
        defaultCount: 2,
    },
    scatter: {
        id: 'scatter',
        labelZh: '震散',
        shortSubZh: '破障+翻顶',
        descZh: '震碎胶带霜冻并|让被压关键件置顶',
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
        labelZh: '凑箱',
        shortSubZh: '速收3件同色',
        descZh: '按当前箱自动打包|最多 3 件桌面杂物',
        accentHex: '#A855F7',
        defaultCount: 1,
    },
    magnet_surge: {
        id: 'magnet_surge',
        labelZh: '磁吸',
        shortSubZh: '吸4件金属',
        descZh: '释放脉冲吸走最多|4 件桌面金属杂物',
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
        bannerSubZh: '优先抽关键件，触发黄金双倍时刻!',
        accentHex: '#FACC15',
        bgHex: '#2A190F',
    },
    mega_fiesta: {
        id: 'mega_fiesta',
        nameZh: '超级杂物节',
        badgeZh: '杂物节',
        bannerSubZh: '开局 +35% 蓄力 · 财神小猪出没 · 1.5× 金币!',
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
        bannerSubZh: '点击或捕捉巡游金猪，爆 +50 金币与 +20% 蓄力!',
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
    sampleItem: TidyItemType;
}

export const CATEGORIES: readonly CategorySpec[] = [
    {
        id: 'tech',
        nameZh: '数码盒',
        shortZh: '数码',
        primaryHex: '#3B82F6',
        lightHex: '#DBEAFE',
        darkHex: '#1D4ED8',
        rimHex: '#1E3A8A',
        accentHex: '#38BDF8',
        sampleItem: 'headphones',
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
        sampleItem: 'tshirt',
    },
    {
        id: 'daily',
        nameZh: '五金盒',
        shortZh: '五金',
        primaryHex: '#F59E0B',
        lightHex: '#FEF3C7',
        darkHex: '#B45309',
        rimHex: '#78350F',
        accentHex: '#FBBF24',
        sampleItem: 'key',
    },
    {
        id: 'snack',
        nameZh: '茶点筐',
        shortZh: '茶点',
        primaryHex: '#10B981',
        lightHex: '#D1FAE5',
        darkHex: '#047857',
        rimHex: '#064E3B',
        accentHex: '#34D399',
        sampleItem: 'boba_tea',
    },
    {
        id: 'study',
        nameZh: '文具盒',
        shortZh: '文具',
        primaryHex: '#8B5CF6',
        lightHex: '#EDE9FE',
        darkHex: '#6D28D9',
        rimHex: '#4C1D95',
        accentHex: '#A78BFA',
        sampleItem: 'pen_set',
    },
];

export const CATEGORY_MAP: Record<TidyCategory, CategorySpec> = {
    tech: CATEGORIES[0],
    clothing: CATEGORIES[1],
    daily: CATEGORIES[2],
    snack: CATEGORIES[3],
    study: CATEGORIES[4],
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

    // Café Snack & Drink items (Mint-Emerald category: instant visual recognition!)
    mug: {
        type: 'mug',
        category: 'snack',
        nameZh: '拉花咖啡杯',
        codexDescZh: '冒着热气的爱心拿铁马克杯',
        radiusLogical: 23,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#10B981',
        accentColor: '#ECFDF5',
    },
    boba_tea: {
        type: 'boba_tea',
        category: 'snack',
        nameZh: '抹茶波霸杯',
        codexDescZh: '满杯冰块与黑糖珍珠的抹茶奶茶',
        radiusLogical: 24,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#10B981',
        accentColor: '#D1FAE5',
    },
    matcha_donut: {
        type: 'matcha_donut',
        category: 'snack',
        nameZh: '抹茶甜甜圈',
        codexDescZh: '裹满清甜抹茶糖霜的松软甜甜圈',
        radiusLogical: 23,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#34D399',
        accentColor: '#ECFDF5',
    },
    cookie_tin: {
        type: 'cookie_tin',
        category: 'snack',
        nameZh: '薄荷曲奇盒',
        codexDescZh: '系着丝带蝴蝶结的复古黄油曲奇罐',
        radiusLogical: 24,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#10B981',
        accentColor: '#A7F3D0',
    },

    // Stationery & Study items (Lavender-Purple category!)
    tape: {
        type: 'tape',
        category: 'study',
        nameZh: '美纹纸胶带',
        codexDescZh: '手账达人必备的暖黄纸胶带',
        radiusLogical: 21,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#8B5CF6',
        accentColor: '#EDE9FE',
    },
    notebook: {
        type: 'notebook',
        category: 'study',
        nameZh: '牛皮手账本',
        codexDescZh: '系着松紧带的复古口袋笔记',
        radiusLogical: 24,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#8B5CF6',
        accentColor: '#EDE9FE',
    },
    pen_set: {
        type: 'pen_set',
        category: 'study',
        nameZh: '淡紫钢笔组',
        codexDescZh: '手账必备的薰衣草紫钢笔与荧光笔',
        radiusLogical: 23,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#8B5CF6',
        accentColor: '#DDD6FE',
    },
    sticky_notes: {
        type: 'sticky_notes',
        category: 'study',
        nameZh: '星纹便利贴',
        codexDescZh: '翘起一角画着小星星的淡紫便签本',
        radiusLogical: 22,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#A78BFA',
        accentColor: '#F5F3FF',
    },
    eraser_cute: {
        type: 'eraser_cute',
        category: 'study',
        nameZh: '紫袖橡皮擦',
        codexDescZh: '穿着淡紫纸套的奶白美术橡皮',
        radiusLogical: 21,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#8B5CF6',
        accentColor: '#EDE9FE',
    },
    comb: {
        type: 'comb',
        category: 'clothing',
        nameZh: '玳瑁木梳',
        codexDescZh: '圆润顺滑的琥珀纹宽齿木梳',
        radiusLogical: 21,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#F43F5E',
        accentColor: '#FFE4E6',
    },
    sunglasses: {
        type: 'sunglasses',
        category: 'clothing',
        nameZh: '琥珀太阳镜',
        codexDescZh: '出门度假随手一放的复古墨镜',
        radiusLogical: 22,
        isAnchor: false,
        isMetal: false,
        defaultColor: '#F43F5E',
        accentColor: '#FFE4E6',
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
    'boba_tea',
    'matcha_donut',
    'cookie_tin',
    'mug',
    'pen_set',
    'sticky_notes',
    'eraser_cute',
    'notebook',
    'tape',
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
export const LOOSE_SNACK_POOL: readonly TidyItemType[] = [
    'boba_tea',
    'matcha_donut',
    'cookie_tin',
    'boba_tea',
    'matcha_donut',
    'cookie_tin',
    'mug',
];
export const LOOSE_STUDY_POOL: readonly TidyItemType[] = [
    'pen_set',
    'sticky_notes',
    'eraser_cute',
    'pen_set',
    'sticky_notes',
    'eraser_cute',
    'notebook',
    'tape',
];
export const LOOSE_DAILY_NONMETAL_POOL: readonly TidyItemType[] = LOOSE_SNACK_POOL;

export const SOCK_PALETTES: readonly [string, string][] = [
    ['#FB7185', '#FFF1F2'], // warm coral striped sock (zero color clash with blue tech!)
    ['#FACC15', '#FEF9C3'], // butter yellow striped sock
    ['#FB7185', '#FFF1F2'], // warm coral striped sock
];

export const CABLE_COLORS: readonly string[] = ['#38BDF8', '#60A5FA', '#2DD4BF', '#818CF8'];

/** Exact GDD §3 & §4 gameplay constants (stored in logical units + scaled virtual px). */
export const TIDY_RULES = {
    // Radii in GDD logical units (× COORD_SCALE for 720×1280 virtual canvas)
    magnetAttractRadius: 75 * COORD_SCALE, // 135px
    magnetTrembleRadius: 112 * COORD_SCALE, // 201.6px magnetic anticipation tremble!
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

    // Balanced Tactical Boosters (no overpowered vacuum/wipe cheats!)
    freezeDurationSec: 8.0,
    holdClearPropCount: 3,
    sortStormMaxCount: 3,
    magnetSurgeMaxCount: 4,

    // Golden Flow Gauge (100% triggers 5s timer pause + 2× score + frees 2 hold slots — pure skill!)
    feverSingleGain: 6,
    feverChainBaseGain: 14,
    feverChainPerItemGain: 6,
    feverMax: 100,
    feverAutoDurationSec: 5.0,
    goldenFlowFreeHoldCount: 2,
    goldenFlowScoreMult: 2,
    headstartBonusSec: 8,

    // Rotating Order Boxes + 7-Slot Hold Bar + Multi-Layer Spatial Excavation (v9.0 Emergency-Tidy Core!)
    holdBarCapacity: 7,
    holdFlyDurationSec: 0.22,
    occlusionOverlapRatio: 0.48,
    boxTargetCapacity: 4,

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

    // Props (balanced tactical puzzle kit — zero OP vacuum cleaner!)
    initialProps: {
        xray: 2,
        hold_clear: 2,
        scatter: 2,
        freeze: 1,
        sort_storm: 1,
        magnet_surge: 1,
    } as Record<PropKind, number>,
    xrayDurationSec: 5.0,

    // IAA Clutch Revive (fair second chance: clear hold + extra time, zero OP vacuum!)
    reviveMaxRemaining: 5,
    reviveBonusTimeSec: 15,
    reviveHoldBonusTimeSec: 10,

    // Low time alert
    urgentThresholdSec: 15,
} as const;

/** 9:16 Virtual Canvas Layout Partition (Commercial Interface-In-Game spacious proportions: +78px desk breathing room). */
export const LAYOUT = {
    hudTop: 0,
    hudHeight: 114,
    playTop: 114,
    playBottom: 1152,
    binsY: 122,
    binsHeight: 134,
    binsPadX: 16,
    binsGap: 12,
    activeBoxW: 250,
    queueBoxW: 164,
    deskTop: 264,
    deskBottom: 1034,
    deskLeft: 18,
    deskRight: DESIGN_W - 18,
    holdBarY: 1044,
    holdBarH: 98,
    holdBarPadX: 16,
    dockTop: 1154,
    dockHeight: 126,
} as const;

export type DifficultyTier = 'onboarding' | 'breather' | 'normal' | 'hard' | 'elite' | 'fiesta';

export type BoardFormation =
    | 'classic_spread'
    | 'layered_mountain'
    | 'twin_islands'
    | 'ring_fortress'
    | 'diagonal_cascade'
    | 'crossroads_plaza'
    | 'hourglass_vault'
    | 'triple_terraces'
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
    diagonal_cascade: { id: 'diagonal_cascade', nameZh: '斜瀑桌面流', shortNameZh: '斜瀑桌面', tipZh: '沿对角线连续点串，触发黄金时刻!' },
    crossroads_plaza: { id: 'crossroads_plaza', nameZh: '十字枢纽阵', shortNameZh: '十字枢纽', tipZh: '四向杂物汇于中央枢纽，先清侧翼再抽核心!' },
    hourglass_vault: { id: 'hourglass_vault', nameZh: '沙漏秘库阵', shortNameZh: '沙漏秘库', tipZh: '上下双仓夹窄腰，打通中段瞬间大爆发!' },
    triple_terraces: { id: 'triple_terraces', nameZh: '三阶叠台阵', shortNameZh: '三阶叠台', tipZh: '三层阶梯错落叠放，由上至下逐层清台!' },
    fiesta_mosaic: { id: 'fiesta_mosaic', nameZh: '狂欢大拼盘', shortNameZh: '狂欢拼盘', tipZh: '开局高蓄力 + 财神猪巡游，畅快连抽!' },
};

export interface LevelBlueprint {
    level: number;
    maxTimeSec: number;
    activeCategoryCount: 3 | 4 | 5;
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
    if (level === 6) return 'diagonal_cascade';
    if (level === 7) return 'crossroads_plaza';
    if (level === 8) return 'triple_terraces';
    if (level === 9) return 'hourglass_vault';
    if (mode === 'daily') return 'hourglass_vault';
    const cycle: readonly BoardFormation[] = [
        'crossroads_plaza',
        'triple_terraces',
        'hourglass_vault',
        'ring_fortress',
        'diagonal_cascade',
        'layered_mountain',
        'twin_islands',
        'classic_spread',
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
    const activeCategoryCount: 3 | 4 | 5 =
        mode === 'daily' ? 5 : lv === 1 ? 3 : lv === 2 ? 4 : 5;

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

    if (lv === 1 && mode === 'campaign') {
        // Lush, inviting Lv 1 mound (3 color-coded categories, ~36 items, 85s relaxed timer!)
        powerStripGroups = 1;
        clotheslineGroups = 1;
        magnetGroups = 1;
        trayGroups = 0;
        ribbonBundleGroups = 0;
        tapeSealCount = 0;
        frostSealCount = 0;
        looseMetalCount = 6;
        looseOtherCount = 19;
    } else if (lv === 2 && mode === 'campaign') {
        // Lv 2 introduces 4th Mint Café Snack category (~46 items, thick central pile!)
        powerStripGroups = 1;
        clotheslineGroups = 1;
        magnetGroups = 1;
        trayGroups = 0;
        ribbonBundleGroups = 0;
        tapeSealCount = 0;
        frostSealCount = 0;
        looseMetalCount = 6;
        looseOtherCount = 26;
    } else if (lv === 3 && mode === 'campaign') {
        // Lv 3 unlocks full 5-category puzzle (Tech/Clothing/Metal/Snack/Study) + Wooden Tray (~54 items!)
        powerStripGroups = 1;
        clotheslineGroups = 1;
        magnetGroups = 1;
        trayGroups = 1;
        ribbonBundleGroups = 0;
        tapeSealCount = 0;
        frostSealCount = 0;
        looseMetalCount = 6;
        looseOtherCount = 32;
    } else if (lv === 4 && mode === 'campaign') {
        // Lv 4 First Strategy Hard Stage: Full 5-category layered mountain + Dual Tape + Priority Rush (~60 items!)
        powerStripGroups = 2;
        clotheslineGroups = 1;
        magnetGroups = 1;
        trayGroups = 1;
        ribbonBundleGroups = 0;
        tapeSealCount = 2;
        frostSealCount = 0;
        looseMetalCount = 6;
        looseOtherCount = 34;
    } else if (lv === 5 && mode === 'campaign') {
        // Lv 5 First Mega Clutter Fiesta (~62 items, +35% Golden Gauge + Piggy + 1.5x coins!)
        powerStripGroups = 2;
        clotheslineGroups = 1;
        magnetGroups = 2;
        trayGroups = 1;
        ribbonBundleGroups = 0;
        tapeSealCount = 1;
        frostSealCount = 0;
        looseMetalCount = 7;
        looseOtherCount = 34;
    } else {
        // Infinite Sawtooth 5-Category Mountain Scaling (Lv 6..∞ + Daily Challenge):
        // Rich, full 54..76 item clutter mounds with 2-of-5 box scarcity & 7-slot Hold Bar tension!
        const chBoost = Math.min(5, Math.floor(chapter / 2));
        const isBreather = difficultyTier === 'breather';
        const isElite = difficultyTier === 'elite';
        const isHard = difficultyTier === 'hard';

        powerStripGroups = isBreather ? 1 : isElite ? 2 : 2;
        clotheslineGroups = isBreather ? 1 : isHard || isElite || isFiesta ? 2 : 1;
        magnetGroups = isBreather ? 1 : isElite || isFiesta || eventKind === 'magnet_overdrive' ? 2 : 1;
        trayGroups = isElite && lv >= 14 ? 2 : isFiesta && lv >= 10 ? 2 : 1;
        ribbonBundleGroups = lv >= 6 ? 1 : 0;

        tapeSealCount = isBreather
            ? 1
            : isElite
              ? Math.min(3, 2 + (chapter >= 3 ? 1 : 0))
              : isHard
                ? Math.min(2, 1 + (chapter >= 2 ? 1 : 0))
                : 1;
        crossTapeCount = isElite ? Math.min(tapeSealCount, chapter >= 4 ? 2 : 1) : 0;
        frostSealCount = eventKind === 'frost_chill' ? (isElite ? 3 : 2) : 0;

        looseMetalCount = Math.min(7, (isBreather ? 5 : 6) + (eventKind === 'magnet_overdrive' ? 1 : 0));
        const trayLooseOffset = trayGroups >= 2 ? 4 : 0;
        looseOtherCount = Math.max(
            26,
            Math.min(42, (isBreather ? 28 : isElite ? 37 : 33) + chBoost * 2) - trayLooseOffset
        );
    }

    const hasRushOrder =
        mode === 'daily' ||
        difficultyTier === 'hard' ||
        difficultyTier === 'elite';

    // Physics-Calibrated Human Baseline Clear Duration & Expected Board Item Count (3.3 items/chain treasure pull!)
    const chainCount = powerStripGroups + clotheslineGroups + magnetGroups + ribbonBundleGroups;
    const avgChainItems =
        powerStripGroups * 3.4 +
        clotheslineGroups * 3.4 +
        magnetGroups * 3.1 +
        ribbonBundleGroups * 3.4;
    const trayItems = trayGroups * 4.5;
    const eventExtraItems = eventKind === 'magnet_overdrive' ? 3 : eventKind === 'time_rush_clock' ? 1 : 0;
    const estimatedItems = Math.round(avgChainItems + trayItems + looseMetalCount + looseOtherCount + eventExtraItems);

    const effectiveLoose = looseMetalCount + looseOtherCount + trayGroups * 3.5 + eventExtraItems;
    const obstacleCount = tapeSealCount + frostSealCount;
    const clockTimeCredit = eventKind === 'time_rush_clock' ? 5.0 : 0;
    const rawHumanSec =
        6.0 +
        chainCount * 2.2 +
        trayGroups * 2.4 +
        effectiveLoose * 1.15 +
        obstacleCount * 1.4 +
        crossTapeCount * 0.7 -
        clockTimeCredit;
    const estimatedHumanSec = Math.max(26, Math.round(rawHumanSec * 10) / 10);

    // Relaxed Strategy Timer (85s..125s): puts 7-slot Hold Bar & 2-of-5 Box Planning front-and-center!
    let maxTimeSec: number;
    if (mode === 'daily') {
        maxTimeSec = 100;
    } else if (lv === 1) {
        maxTimeSec = 85;
    } else if (lv === 2) {
        maxTimeSec = 95;
    } else if (lv === 3) {
        maxTimeSec = 100;
    } else if (lv === 4) {
        maxTimeSec = 98;
    } else if (lv === 5) {
        maxTimeSec = 110;
    } else if (lv === 6) {
        maxTimeSec = 104;
    } else {
        const floorSec =
            difficultyTier === 'breather'
                ? 104
                : difficultyTier === 'fiesta'
                  ? 110
                  : difficultyTier === 'elite'
                    ? 88
                    : 94;
        const ceilSec =
            difficultyTier === 'elite'
                ? 106
                : difficultyTier === 'hard'
                  ? 110
                  : difficultyTier === 'fiesta'
                    ? 124
                    : 118;
        maxTimeSec = Math.max(floorSec, Math.min(ceilSec, Math.round(estimatedHumanSec * tierSpec.timeSlackRatio * 1.25)));
    }

    return {
        level: lv,
        maxTimeSec,
        activeCategoryCount,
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
    if (combo === 20) return { label: '天选整理王!', color: '#A855F7' };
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
