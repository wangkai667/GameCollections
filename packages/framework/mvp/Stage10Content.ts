/**
 * Stage 10 Endgame Content Framework (Shared across Arena Grapple 3D & Midnight Rescue):
 * 1. 16 Equippable Pre-Run Relics / Tactical Chips (8 per game, up to 2 equipped slots!)
 * 2. Enemy & 4-Boss Bestiary Codex (career kill tracking, tactical weakness intel & mastery %)
 * 3. Custom Run Mutator Sandbox + Compact Deterministic Friend Share-Code Codec
 */

export type AfpsRelicId =
    | 'zero_cd_hook'
    | 'aerial_executioner'
    | 'chrono_parry'
    | 'overload_mag'
    | 'vortex_catalyst'
    | 'kinetic_vamp'
    | 'glass_reactor'
    | 'boss_breaker';

export type ZrRelicId =
    | 'phantom_boots'
    | 'surgical_optics'
    | 'soul_dynamo'
    | 'cryo_rounds'
    | 'tesla_capacitor'
    | 'vampiric_fang'
    | 'heavy_caliber'
    | 'companion_chip';

export interface RelicSpec<TId extends string> {
    id: TId;
    nameZh: string;
    nameEn: string;
    shortTagZh: string;
    shortTagEn: string;
    descZh: string;
    descEn: string;
    cost: number;
    color: string;
}

export const AFPS_RELICS: readonly RelicSpec<AfpsRelicId>[] = [
    {
        id: 'zero_cd_hook',
        nameZh: '量子绞盘',
        nameEn: 'QUANTUM WINCH',
        shortTagZh: '+1钩 · CD-35%',
        shortTagEn: '+1 HOOK · -35% CD',
        descZh: '开局额外+1钩索充能，冷却缩短35%',
        descEn: '+1 Grapple Charge, -35% Cooldown',
        cost: 0,
        color: '#38BDF8',
    },
    {
        id: 'aerial_executioner',
        nameZh: '滞空处刑官',
        nameEn: 'AERIAL EXEC',
        shortTagZh: '空暴+35% · 回慢',
        shortTagEn: 'AIR +35% · SLOW',
        descZh: '空战暴伤+35%，击杀回30%慢时',
        descEn: 'Air/Wall Crit +35%, Kill +30% Slow',
        cost: 180,
        color: '#C084FC',
    },
    {
        id: 'chrono_parry',
        nameZh: '时停弹反核',
        nameEn: 'CHRONO PARRY',
        shortTagZh: '弹反+45% · 超频',
        shortTagEn: 'PARRY +45% · OC',
        descZh: '蓝拳范围+45%，弹反触发3s超频',
        descEn: '+45% Parry Reach, Parry -> 3s OC',
        cost: 220,
        color: '#EC4899',
    },
    {
        id: 'overload_mag',
        nameZh: '扩容磁能匣',
        nameEn: 'MAG OVERLOAD',
        shortTagZh: '换弹+25% · 射速+',
        shortTagEn: 'RELOAD +25% · ROF',
        descZh: '换弹加速25%，全武器射速+14%',
        descEn: '+25% Reload Speed, +14% Fire Rate',
        cost: 200,
        color: '#FACC15',
    },
    {
        id: 'vortex_catalyst',
        nameZh: '奇点增幅器',
        nameEn: 'VORTEX CORE',
        shortTagZh: '奇点+35% · 重武+',
        shortTagEn: 'VORTEX+35% · HVY',
        descZh: '奇点范围+35%，轨炮火箭伤+20%',
        descEn: '+35% Vortex Radius, +20% Heavy Dmg',
        cost: 260,
        color: '#22D3EE',
    },
    {
        id: 'kinetic_vamp',
        nameZh: '动能虹吸泵',
        nameEn: 'KINETIC SIPHON',
        shortTagZh: '击杀回+10护盾',
        shortTagEn: '+10 SHIELD/KILL',
        descZh: '每次击杀回+10护盾，风格更稳',
        descEn: '+10 Shield HP per Kill, Slower Decay',
        cost: 240,
        color: '#4ADE80',
    },
    {
        id: 'glass_reactor',
        nameZh: '玻璃核反应堆',
        nameEn: 'GLASS REACTOR',
        shortTagZh: '全伤+38% · -20%血',
        shortTagEn: '+38% DMG · -20%HP',
        descZh: '高风险：全伤害+38%，护盾-20%',
        descEn: 'High Risk: +38% All Dmg, -20% MaxHP',
        cost: 300,
        color: '#F43F5E',
    },
    {
        id: 'boss_breaker',
        nameZh: '泰坦破甲弹',
        nameEn: 'TITAN BREAKER',
        shortTagZh: 'BOSS+40% · +25盾',
        shortTagEn: 'BOSS+40% · +25HP',
        descZh: '对Boss核心+40%伤，上限+25盾',
        descEn: '+40% Boss/Core Dmg, +25 Max Shield',
        cost: 320,
        color: '#FB923C',
    },
];

export const ZR_RELICS: readonly RelicSpec<ZrRelicId>[] = [
    {
        id: 'phantom_boots',
        nameZh: '相位幽影靴',
        nameEn: 'PHANTOM BOOTS',
        shortTagZh: '移速+16% · 冲-30%',
        shortTagEn: 'SPD+16% · DASH-30%',
        descZh: '移动速度+16%，相位冲刺冷却-30%',
        descEn: '+16% Move Speed, -30% Dash Cooldown',
        cost: 0,
        color: '#38BDF8',
    },
    {
        id: 'surgical_optics',
        nameZh: '零误伤光学镜',
        nameEn: 'SURGICAL OPTIC',
        shortTagZh: '误伤-50% · 暴+25%',
        shortTagEn: 'COLL-50% · CRIT+',
        descZh: '财产误伤减半，低误伤期间暴击率+25%',
        descEn: '-50% Collateral Dmg, +25% Clean Crit',
        cost: 180,
        color: '#4ADE80',
    },
    {
        id: 'soul_dynamo',
        nameZh: '灵魂永动机',
        nameEn: 'SOUL DYNAMO',
        shortTagZh: '+20魂 · 魂爆+25%',
        shortTagEn: '+20 SOUL · NOVA+',
        descZh: '开局+20魂能，灵魂获取+40%，魂爆扩容',
        descEn: '+20 Start Soul, +40% Gain, Wider Nova',
        cost: 220,
        color: '#22D3EE',
    },
    {
        id: 'cryo_rounds',
        nameZh: '极寒液氮弹芯',
        nameEn: 'CRYO CORE',
        shortTagZh: '全武冰冻 · 碎冰+',
        shortTagEn: 'ALL CHILL · +28%',
        descZh: '全武器附加极寒减速，对减速敌+28%伤',
        descEn: 'All Weapons Chill, +28% vs Chilled',
        cost: 240,
        color: '#67E8F9',
    },
    {
        id: 'tesla_capacitor',
        nameZh: '特斯拉电容',
        nameEn: 'TESLA COIL',
        shortTagZh: '4击落雷 · 破盾',
        shortTagEn: '4-HIT ARC · BREAK',
        descZh: '每4次命中自动链式落雷并瞬碎防暴盾',
        descEn: 'Auto Chain Lightning Every 4 Hits',
        cost: 280,
        color: '#C084FC',
    },
    {
        id: 'vampiric_fang',
        nameZh: '血月獠牙',
        nameEn: 'BLOOD FANG',
        shortTagZh: '6杀回+6血 · 连击+',
        shortTagEn: '6 KILL +6HP · CMB+',
        descZh: '每击杀6名丧尸回复+6血，连击增伤+20%',
        descEn: '+6 HP Every 6 Kills, Higher Combo Cap',
        cost: 260,
        color: '#F43F5E',
    },
    {
        id: 'heavy_caliber',
        nameZh: '重装穿甲核',
        nameEn: 'HEAVY CALIBER',
        shortTagZh: '全伤+26% · 穿+1',
        shortTagEn: '+26% DMG · PRC+1',
        descZh: '全武器伤害+26%且穿透+1，对Boss+30%',
        descEn: '+26% Dmg, +1 Pierce, +30% Boss Dmg',
        cost: 300,
        color: '#FACC15',
    },
    {
        id: 'companion_chip',
        nameZh: '僚机协同阵列',
        nameEn: 'WINGMAN ARRAY',
        shortTagZh: '开局僚机 · 速+30%',
        shortTagEn: 'START WING · +30%',
        descZh: '开局自带灵魂僚机，僚机与炮塔射速+30%',
        descEn: 'Deploy Free Wingman, +30% Gadget ROF',
        cost: 320,
        color: '#FB923C',
    },
];

export interface AfpsRelicAggregate {
    extraGrappleCharges: number;
    grappleCdMult: number;
    airCritMult: number;
    killSlowRefillRatio: number;
    parryReachMult: number;
    parryTriggersOverclockSec: number;
    reloadSpeedMult: number;
    fireRateMult: number;
    vortexRadiusMult: number;
    heavyWeaponDmgMult: number;
    killShieldHeal: number;
    styleDecayMult: number;
    allDmgMult: number;
    maxHpMult: number;
    maxHpFlat: number;
    bossDmgMult: number;
}

export function computeAfpsRelicMods(equipped: readonly AfpsRelicId[] | undefined): AfpsRelicAggregate {
    const set = new Set(equipped ?? []);
    return {
        extraGrappleCharges: set.has('zero_cd_hook') ? 1 : 0,
        grappleCdMult: set.has('zero_cd_hook') ? 0.65 : 1.0,
        airCritMult: set.has('aerial_executioner') ? 1.35 : 1.0,
        killSlowRefillRatio: set.has('aerial_executioner') ? 0.3 : 0,
        parryReachMult: set.has('chrono_parry') ? 1.45 : 1.0,
        parryTriggersOverclockSec: set.has('chrono_parry') ? 3.0 : 0,
        reloadSpeedMult: set.has('overload_mag') ? 1.25 : 1.0,
        fireRateMult: set.has('overload_mag') ? 1.14 : 1.0,
        vortexRadiusMult: set.has('vortex_catalyst') ? 1.35 : 1.0,
        heavyWeaponDmgMult: set.has('vortex_catalyst') ? 1.2 : 1.0,
        killShieldHeal: set.has('kinetic_vamp') ? 10 : 0,
        styleDecayMult: set.has('kinetic_vamp') ? 0.65 : 1.0,
        allDmgMult: set.has('glass_reactor') ? 1.38 : 1.0,
        maxHpMult: set.has('glass_reactor') ? 0.8 : 1.0,
        maxHpFlat: set.has('boss_breaker') ? 25 : 0,
        bossDmgMult: set.has('boss_breaker') ? 1.4 : 1.0,
    };
}

export interface ZrRelicAggregate {
    moveSpeedMult: number;
    dashCdMult: number;
    collateralMult: number;
    cleanCritChanceBonus: number;
    startSoulBonus: number;
    soulGainMult: number;
    novaRadiusMult: number;
    allCryoChill: boolean;
    chilledDmgMult: number;
    autoArcEveryNHits: number;
    vampEvery6KillsHeal: number;
    comboCapBonus: number;
    allDmgMult: number;
    extraPierce: number;
    bossDmgMult: number;
    startWithWingman: boolean;
    gadgetRateMult: number;
}

export function computeZrRelicMods(equipped: readonly ZrRelicId[] | undefined): ZrRelicAggregate {
    const set = new Set(equipped ?? []);
    return {
        moveSpeedMult: set.has('phantom_boots') ? 1.16 : 1.0,
        dashCdMult: set.has('phantom_boots') ? 0.7 : 1.0,
        collateralMult: set.has('surgical_optics') ? 0.5 : 1.0,
        cleanCritChanceBonus: set.has('surgical_optics') ? 0.25 : 0,
        startSoulBonus: set.has('soul_dynamo') ? 20 : 0,
        soulGainMult: set.has('soul_dynamo') ? 1.4 : 1.0,
        novaRadiusMult: set.has('soul_dynamo') ? 1.25 : 1.0,
        allCryoChill: set.has('cryo_rounds'),
        chilledDmgMult: set.has('cryo_rounds') ? 1.28 : 1.0,
        autoArcEveryNHits: set.has('tesla_capacitor') ? 4 : 0,
        vampEvery6KillsHeal: set.has('vampiric_fang') ? 6 : 0,
        comboCapBonus: set.has('vampiric_fang') ? 0.2 : 0,
        allDmgMult: set.has('heavy_caliber') ? 1.26 : 1.0,
        extraPierce: set.has('heavy_caliber') ? 1 : 0,
        bossDmgMult: set.has('heavy_caliber') ? 1.3 : 1.0,
        startWithWingman: set.has('companion_chip'),
        gadgetRateMult: set.has('companion_chip') ? 1.3 : 1.0,
    };
}

// ==================== Enemy & 4-Boss Bestiary Codex ====================

export interface CodexEntrySpec {
    id: string;
    isBoss: boolean;
    nameZh: string;
    nameEn: string;
    roleZh: string;
    roleEn: string;
    weaknessZh: string;
    weaknessEn: string;
    color: string;
}

export const AFPS_CODEX: readonly CodexEntrySpec[] = [
    { id: 'shield', isBoss: false, nameZh: '防暴护盾兵', nameEn: 'RIOT GUARD', roleZh: '正面减伤', roleEn: 'FRONT BLOCK', weaknessZh: '蓝拳[V] / 穿甲 / 钩拉破盾', weaknessEn: 'Fist [V] / Pierce / Yank', color: '#38BDF8' },
    { id: 'sniper', isBoss: false, nameZh: '高台激光狙', nameEn: 'LASER SNIPER', roleZh: '红线蓄力', roleEn: 'HIGH GROUND', weaknessZh: '滞空慢动作反狙或[V]弹反', weaknessEn: 'Air Bullet-Time / Parry', color: '#EF4444' },
    { id: 'drone', isBoss: false, nameZh: '浮游喷射机', nameEn: 'JET DRONE', roleZh: '制空弹幕', roleEn: 'AERIAL ORBS', weaknessZh: '轨炮空中暴击 1.6x 连锁', weaknessEn: 'Aerial Railgun 1.6x Chain', color: '#22D3EE' },
    { id: 'rusher', isBoss: false, nameZh: '赛博疾刃手', nameEn: 'CYBER RUSHER', roleZh: '近身突袭', roleEn: 'MELEE FLANK', weaknessZh: '迎面[V]蓝拳弹反红刃球', weaknessEn: 'Parry [V] Crimson Slash', color: '#F43F5E' },
    { id: 'boss_omega', isBoss: true, nameZh: 'OMEGA-09 泰坦', nameEn: 'OMEGA-09 TITAN', roleZh: 'F5 重装首领', roleEn: 'F5 HEAVY BOSS', weaknessZh: '二阶段击碎高台双晶核破盾', weaknessEn: 'Break Dual Aegis Crystals', color: '#EF4444' },
    { id: 'boss_valkyrie', isBoss: true, nameZh: 'VALKYRIE-07 女武神', nameEn: 'VALKYRIE-07', roleZh: 'F10 空战首领', roleEn: 'F10 SKY BOSS', weaknessZh: '弹反空域光球触发1.45x硬直', weaknessEn: 'Parry Volley -> Stagger', color: '#A855F7' },
    { id: 'boss_inferno', isBoss: true, nameZh: 'INFERNO-X 熔岩王', nameEn: 'INFERNO-X', roleZh: 'F15 攻城首领', roleEn: 'F15 SIEGE BOSS', weaknessZh: '钩索滞空躲熔岩震地波', weaknessEn: 'Grapple Above Molten Slam', color: '#F97316' },
    { id: 'boss_mirage', isBoss: true, nameZh: 'MIRAGE-ZERO 冰镜王', nameEn: 'MIRAGE-ZERO', roleZh: 'F20 镜像首领', roleEn: 'F20 MIRROR BOSS', weaknessZh: '预判左右对称闪现并反制冰棱', weaknessEn: 'Punish Mirror Blink & Orbs', color: '#67E8F9' },
];

export const ZR_CODEX: readonly CodexEntrySpec[] = [
    { id: 'shield', isBoss: false, nameZh: '防暴盾尸', nameEn: 'RIOT ZOMBIE', roleZh: '正面格挡', roleEn: 'SHIELD FRONT', weaknessZh: '冲刺绕背1.45x或电弧破盾', weaknessEn: 'Flank Backstab / Arc Break', color: '#38BDF8' },
    { id: 'bomber', isBoss: false, nameZh: '爆燃自爆尸', nameEn: 'BOMBER', roleZh: '死亡殉爆', roleEn: 'BLAST HAZARD', weaknessZh: '远离车辆引爆清群', weaknessEn: 'Detonate Away From Cars', color: '#F97316' },
    { id: 'stalker', isBoss: false, nameZh: '暗影闪现刺客', nameEn: 'SHADOW STALKER', roleZh: '背后瞬移', roleEn: 'BLINK AMBUSH', weaknessZh: '冲刺拉开并用飞刃/冰霜控场', weaknessEn: 'Dash + Cryo / Chakram', color: '#A855F7' },
    { id: 'howler', isBoss: false, nameZh: '狂暴咆哮者', nameEn: 'FRENZY HOWLER', roleZh: '群体加速', roleEn: 'HORDE BUFF', weaknessZh: '优先狙杀打断尸潮狂暴光环', weaknessEn: 'Priority Target Cut Buff', color: '#EC4899' },
    { id: 'boss_juggernaut', isBoss: true, nameZh: '暴君畸变巨兽', nameEn: 'JUGGERNAUT', roleZh: 'D5 街区首领', roleEn: 'D5 BOSS', weaknessZh: '引诱冲锋撞油桶/EMP触发眩晕', weaknessEn: 'Bait Charge Into Barrels', color: '#EF4444' },
    { id: 'boss_plague_queen', isBoss: true, nameZh: '剧毒瘟疫母体', nameEn: 'PLAGUE QUEEN', roleZh: 'D8 剧毒首领', roleEn: 'D8 ACID BOSS', weaknessZh: '冰霜/电弧风筝规避酸液池', weaknessEn: 'Kite Acid Pools w/ Cryo', color: '#84CC16' },
    { id: 'boss_voltaic_warden', isBoss: true, nameZh: '雷霆典狱长', nameEn: 'VOLTAIC WARDEN', roleZh: 'D10 雷电首领', roleEn: 'D10 ARC BOSS', weaknessZh: '利用EMP反制过载并集火弱点', weaknessEn: 'Counter Overload w/ EMP', color: '#22D3EE' },
    { id: 'boss_driller', isBoss: true, nameZh: 'DRILL-REAPER 钻机王', nameEn: 'DRILL-REAPER', roleZh: '终极钻机首领', roleEn: 'TUNNEL BOSS', weaknessZh: '躲避潜地钻头突刺后反击硬直', weaknessEn: 'Dodge Burrow -> Punish', color: '#FACC15' },
];

export function getCodexMastery(entries: readonly CodexEntrySpec[], killMap: Record<string, number> | undefined): {
    discovered: number;
    total: number;
    pct: number;
    totalTrackedKills: number;
} {
    let discovered = 0;
    let totalTrackedKills = 0;
    for (let i = 0; i < entries.length; i++) {
        const k = killMap?.[entries[i].id] ?? 0;
        if (k > 0) discovered++;
        totalTrackedKills += k;
    }
    return {
        discovered,
        total: entries.length,
        pct: entries.length > 0 ? Math.round((discovered / entries.length) * 100) : 0,
        totalTrackedKills,
    };
}

// ==================== Custom Run Mutator Sandbox + Friend Share-Code Codec ====================

export interface CustomRunConfig {
    game: 'afps' | 'zr';
    seed: number; // 0..65535 (4 hex digits!)
    enemyHpTier: 0 | 1 | 2 | 3; // 0=75%, 1=100%, 2=150%, 3=200%
    playerDmgTier: 0 | 1 | 2; // 0=100%, 1=150%, 2=220%
    speedTier: 0 | 1 | 2; // 0=100%, 1=125%, 2=150%
    specialMode: 0 | 1 | 2; // AFPS: 0=Std, 1=LowG, 2=AirOnly | ZR: 0=Std, 1=2xHorde, 2=25%Coll
    bossEveryStage: boolean;
    lockBranchC: boolean;
}

export const CUSTOM_HP_MULTS = [0.75, 1.0, 1.5, 2.0] as const;
export const CUSTOM_DMG_MULTS = [1.0, 1.5, 2.2] as const;
export const CUSTOM_SPD_MULTS = [1.0, 1.25, 1.5] as const;

export function createDefaultCustomRun(game: 'afps' | 'zr'): CustomRunConfig {
    return {
        game,
        seed: game === 'afps' ? 0x7f3a : 0x4b2c,
        enemyHpTier: 1,
        playerDmgTier: 1,
        speedTier: 0,
        specialMode: 1,
        bossEveryStage: true,
        lockBranchC: true,
    };
}

export function randomizeCustomSeed(cfg: CustomRunConfig): number {
    cfg.seed = Math.floor(Math.random() * 0xffff) || 0x1337;
    return cfg.seed;
}

/** Encode a CustomRunConfig into a compact shareable friend challenge code (e.g. AFPS-7F3A-H1D1S0M1B1C1). */
export function encodeCustomCode(cfg: CustomRunConfig): string {
    const prefix = cfg.game === 'afps' ? 'AFPS' : 'ZR';
    const hexSeed = (cfg.seed & 0xffff).toString(16).toUpperCase().padStart(4, '0');
    return `${prefix}-${hexSeed}-H${cfg.enemyHpTier}D${cfg.playerDmgTier}S${cfg.speedTier}M${cfg.specialMode}B${cfg.bossEveryStage ? 1 : 0}C${cfg.lockBranchC ? 1 : 0}`;
}

/** Decode a friend challenge code back into a validated CustomRunConfig, or null if malformed. */
export function decodeCustomCode(code: string): CustomRunConfig | null {
    const trimmed = (code || '').trim().toUpperCase();
    const m = /^(AFPS|ZR)-([0-9A-F]{4})-H([0-3])D([0-2])S([0-2])M([0-2])B([01])C([01])$/.exec(trimmed);
    if (!m) return null;
    return {
        game: m[1] === 'AFPS' ? 'afps' : 'zr',
        seed: parseInt(m[2], 16) || 0x1337,
        enemyHpTier: parseInt(m[3], 10) as 0 | 1 | 2 | 3,
        playerDmgTier: parseInt(m[4], 10) as 0 | 1 | 2,
        speedTier: parseInt(m[5], 10) as 0 | 1 | 2,
        specialMode: parseInt(m[6], 10) as 0 | 1 | 2,
        bossEveryStage: m[7] === '1',
        lockBranchC: m[8] === '1',
    };
}
