/**
 * Stage 11: Interactive First-Run Onboarding, Complete Bilingual EN/ZH Localization & Quantified Game-Feel Polish
 *
 * Strictly obeys `game-feel-polish` & `game-ui-craft` principles:
 * - Zero control hijack: interactive 3-step micro-tutorial floats compactly in upper-left HUD & completes organically during live combat
 * - Zero magic numbers: all combat feel enhancements exported as named constants
 * - 100% EN/ZH UI parity: pure ASCII English strings for every weapon, branch, mod, boon, skin, contract, biome, boss & achievement
 */

import type { GameLocale } from './Stage6Commercial';

// ==================== Quantified Game-Feel Polish Constants ====================

/** Arena FPS: Snappy upward-forward vault momentum boost when releasing Grapple or vaulting mid-swing. */
export const AFPS_GRAPPLE_RELEASE_BOOST = 4.6;
/** Arena FPS: Counter-punish window right after MIRAGE-ZERO teleports across symmetry axis. */
export const AFPS_MIRAGE_COUNTER_WINDOW_SEC = 1.65;
/** Arena FPS: Bonus damage multiplier when countering MIRAGE-ZERO immediately after Mirror-Blink. */
export const AFPS_MIRAGE_COUNTER_MULT = 1.25;
/** Arena FPS: Horizontal speed threshold (m/s) that engages subtle peripheral kinetic speedlines. */
export const AFPS_SPEEDLINE_THRESHOLD = 13.5;

/** Midnight Rescue: Enhanced Phase Dash invulnerability window (player favoritism). */
export const ZR_DASH_IFRAME_SEC = 0.30;
/** Midnight Rescue: Low-HP subtle peripheral heartbeat vignette threshold (never full-screen red wash). */
export const ZR_LOW_HP_PULSE_RATIO = 0.32;
/** Midnight Rescue: Sculpted DRILL-REAPER tungsten drill arm rotation speed (deg/s) while chasing vs charging. */
export const ZR_DRILL_SPIN_IDLE_DEG = 760;
export const ZR_DRILL_SPIN_CHARGE_DEG = 1480;

// ==================== Interactive 3-Step First-Run Onboarding (Zero Control Hijack!) ====================

export interface OnboardingStepSpec {
    id: string;
    titleZh: string;
    titleEn: string;
    hintZh: string;
    hintEn: string;
    color: string;
}

export const AFPS_TUTORIAL_STEPS: readonly OnboardingStepSpec[] = [
    {
        id: 'grapple',
        titleZh: '钩索飞荡',
        titleEn: 'Grapple',
        hintZh: '[右键] 钩住黄管或敌兵',
        hintEn: '[RMB] Hook Pipe / Foe',
        color: '#38BDF8',
    },
    {
        id: 'air_hit',
        titleZh: '滞空打击',
        titleEn: 'Air Hit',
        hintZh: '[左键] 空中或蹬墙命中敌兵',
        hintEn: '[LMB] Airborne Strike',
        color: '#FACC15',
    },
    {
        id: 'tactical',
        titleZh: '弹反 / 技能',
        titleEn: 'Parry/Tech',
        hintZh: '[V] 蓝拳弹反 或 [Q/G] 技能',
        hintEn: '[V] Fist or [Q/G]',
        color: '#EC4899',
    },
];

export const ZR_TUTORIAL_STEPS: readonly OnboardingStepSpec[] = [
    {
        id: 'dash',
        titleZh: '相位闪避',
        titleEn: 'Phase Dash',
        hintZh: '[F / Shift] 闪避穿过尸潮',
        hintEn: '[F/Shift] Dodge',
        color: '#38BDF8',
    },
    {
        id: 'soul',
        titleZh: '营救灵魂',
        titleEn: 'Rescue',
        hintZh: '站入青色光圈营救 1 灵魂',
        hintEn: 'Enter Cyan Halo (1)',
        color: '#67E8F9',
    },
    {
        id: 'nova_tech',
        titleZh: '魂爆 / 装置',
        titleEn: 'Nova/Tech',
        hintZh: '[E / 右键] 新星 或 [Q/R/G]',
        hintEn: '[E] Nova / [Q/R/G]',
        color: '#FACC15',
    },
];

export const ONBOARDING_REWARD_CREDITS = 60;

export class OnboardingTracker {
    public readonly steps: readonly OnboardingStepSpec[];
    public readonly completed = new Set<string>();
    public readonly popTimers = new Map<string, number>();
    public active = true;
    public dismissed = false;
    public rewardClaimed = false;
    public fadeOutTimer = 0;

    constructor(steps: readonly OnboardingStepSpec[], alreadyDone = false) {
        this.steps = steps;
        if (alreadyDone) {
            this.active = false;
            this.dismissed = true;
            this.rewardClaimed = true;
            for (const s of steps) this.completed.add(s.id);
        }
    }

    public reset(alreadyDone = false): void {
        this.completed.clear();
        this.popTimers.clear();
        this.fadeOutTimer = 0;
        if (alreadyDone) {
            this.active = false;
            this.dismissed = true;
            this.rewardClaimed = true;
            for (const s of this.steps) this.completed.add(s.id);
        } else {
            this.active = true;
            this.dismissed = false;
            this.rewardClaimed = false;
        }
    }

    /** Mark a tutorial objective complete organically during gameplay. Returns { newlyDone, allDoneNow }. */
    public markDone(stepId: string): { newlyDone: boolean; allDoneNow: boolean } {
        if (!this.active || this.dismissed) return { newlyDone: false, allDoneNow: false };
        if (this.completed.has(stepId)) return { newlyDone: false, allDoneNow: false };
        if (!this.steps.some((s) => s.id === stepId)) return { newlyDone: false, allDoneNow: false };
        this.completed.add(stepId);
        this.popTimers.set(stepId, 0.85);
        const allDone = this.completed.size >= this.steps.length;
        let allDoneNow = false;
        if (allDone && !this.rewardClaimed) {
            this.rewardClaimed = true;
            this.fadeOutTimer = 3.6;
            allDoneNow = true;
        }
        return { newlyDone: true, allDoneNow };
    }

    public dismiss(): void {
        this.dismissed = true;
        this.active = false;
    }

    public tick(dt: number): void {
        for (const [k, v] of this.popTimers) {
            const nv = v - dt;
            if (nv <= 0) this.popTimers.delete(k);
            else this.popTimers.set(k, nv);
        }
        if (this.fadeOutTimer > 0) {
            this.fadeOutTimer = Math.max(0, this.fadeOutTimer - dt);
            if (this.fadeOutTimer === 0) {
                this.active = false;
            }
        }
    }

    public getDoneCount(): number {
        return this.completed.size;
    }

    public isVisible(): boolean {
        return this.active && !this.dismissed;
    }
}

// ==================== Complete Bilingual EN/ZH Dictionaries (Zero CJK Leaks in EN!) ====================

export interface BilingualEntry {
    nameEn: string;
    shortEn?: string;
    descEn?: string;
}

export const AFPS_EN_MAP: Record<string, BilingualEntry> = {
    // 12 Cyber Mods
    air_bullet_time: { nameEn: 'CHRONO WINGS', shortEn: '+1.8s · +25%', descEn: '+1.8s Air Bullet-Time & +25% Slow-Mo Damage' },
    double_grapple: { nameEn: 'TWIN WINCH', shortEn: '+1 HOOK CHARGE', descEn: '+1 Max Grapple Charge for Nonstop Air Swings' },
    grapple_slam: { nameEn: 'METEOR SLAM', shortEn: '5.5m SHOCKWAVE', descEn: 'Fast Landing Unleashes 5.5m AoE Shockwave' },
    double_jump: { nameEn: 'THRUSTER BOOTS', shortEn: '+1 AIR JUMP', descEn: 'Unlock Mid-Air Double Jump to Clear Shields' },
    explosive_ar: { nameEn: 'PLASMA ROUNDS', shortEn: '2.8m · +12 AoE', descEn: 'Rifle Hits Trigger 2.8m +12 AoE Energy Burst' },
    sniper_reset: { nameEn: 'RAIL RESET', shortEn: 'KILL = HOOK+1', descEn: 'Sniper Kills Reset Grapple & Refund 1 Ammo' },
    cluster_grenade: { nameEn: 'CLUSTER FRAG', shortEn: '[G] +35% BLAST', descEn: '+35% Grenade Blast Radius & Higher Damage' },
    quick_reload: { nameEn: 'MAGNETIC MAG', shortEn: 'RELOAD -40%', descEn: '40% Faster Reload & +15% Fire Rate' },
    fist_lunge: { nameEn: 'BLUE FIST AMP', shortEn: '[V] +35 · +24 HP', descEn: 'Longer [V] Lunge, +35 Dmg & +24 Shield on Kill' },
    style_siphon: { nameEn: 'STYLE SIPHON', shortEn: '2x SHIELD SIPHON', descEn: 'Doubles Shield Siphon from Air & Style Kills' },
    headhunter: { nameEn: 'CRIT OPTICS', shortEn: '2.1x HEADSHOT', descEn: 'Boosts Headshot Multiplier to 2.1x + Bonus Style' },
    shield_capacitor: { nameEn: 'AEGIS CORE', shortEn: '+35 MAX SHIELD', descEn: '+35 Max Shield HP & Instant Full Shield Restore' },
    // 6 Synergies
    thunder_slam: { nameEn: 'THUNDER SLAM', shortEn: '7m EMP IMPACT', descEn: '7m Landing Shockwave w/ 2x Damage & Stun' },
    shrapnel_storm: { nameEn: 'SHRAPNEL STORM', shortEn: '3.8m CRIT BLAST', descEn: 'Headshots Detonate 3.8m Shrapnel Burst' },
    rail_overdrive: { nameEn: 'SKY OVERDRIVE', shortEn: 'AIR KILL +60% SLOW', descEn: 'Air Kills Refill 60% Slow & 2x Style' },
    cluster_hell: { nameEn: 'HELLFIRE FRAG', shortEn: '[G] -35% CD · MEGA', descEn: '+45% Grenade Dmg & Massive Blast Zone' },
    vampiric_brawler: { nameEn: 'BLOOD FIST', shortEn: '[V] +45% · +28 HP', descEn: '+45% Melee Dmg & +28 Shield per Finisher' },
    fortress_core: { nameEn: 'SKY PULSE', shortEn: 'AIR JUMP +10 HP', descEn: 'Double Jump Heals +10 Shield & Knocks Back' },
    // 18 Weapon Branches (A/B/C)
    ar_std: { nameEn: 'STD ASSAULT', shortEn: 'STD' },
    ar_plasma: { nameEn: 'ION PULSE', shortEn: 'ION BLAST' },
    ar_rail: { nameEn: 'RAIL OVERLOAD', shortEn: 'RAIL PIERCE' },
    smg_rapid: { nameEn: 'RAPID PULSE', shortEn: 'RAPID' },
    smg_ricochet: { nameEn: 'RICOCHET STORM', shortEn: 'RICOCHET' },
    smg_siphon: { nameEn: 'NANO SIPHON', shortEn: 'VAMP NANO' },
    sg_buck: { nameEn: 'WIDE BUCKSHOT', shortEn: 'BUCK' },
    sg_slug: { nameEn: 'DRAGON SLUG', shortEn: 'FIRE SLUG' },
    sg_emp: { nameEn: 'EMP SCATTER', shortEn: 'EMP ARC' },
    sn_pierce: { nameEn: 'ARMOR PIERCE', shortEn: 'PIERCE' },
    sn_vortex: { nameEn: 'GRAV VORTEX', shortEn: 'VORTEX' },
    sn_double: { nameEn: 'TWIN QUANTUM', shortEn: 'TWIN BEAM' },
    rl_heavy: { nameEn: 'HEAVY PLASMA', shortEn: 'HEAVY' },
    rl_homing: { nameEn: 'SWARM MISSILES', shortEn: 'HOMING' },
    rl_nuke: { nameEn: 'FUSION MORTAR', shortEn: 'NUKE' },
    rg_chain: { nameEn: 'CHAIN ARC', shortEn: 'ARC CHAIN' },
    rg_nova: { nameEn: 'FUSION NOVA', shortEn: 'NOVA' },
    rg_singularity: { nameEn: 'SINGULARITY', shortEn: 'SINGULAR' },
    // 5 Skins
    standard: { nameEn: 'TACTICAL GOLD', shortEn: 'DEFAULT' },
    cyber_neon: { nameEn: 'CYBER NEON', shortEn: 'NEON CYAN' },
    crimson_carbon: { nameEn: 'CRIMSON CARBON', shortEn: 'CARBON RED' },
    arctic_chrome: { nameEn: 'ARCTIC CHROME', shortEn: 'ICE CHROME' },
    void_gold: { nameEn: 'VOID GILDED', shortEn: 'PRESTIGE' },
    // 5 Mutators
    none: { nameEn: 'STANDARD', shortEn: '' },
    low_gravity: { nameEn: 'LOW GRAVITY', shortEn: 'LOW-G' },
    overclock_foes: { nameEn: 'FOE OVERCLOCK', shortEn: 'OVERCLK' },
    glass_cannon: { nameEn: 'GLASS CANNON', shortEn: 'GLASS' },
    aerial_protocol: { nameEn: 'AERIAL PROTOCOL', shortEn: 'AERIAL' },
    // 8 Achievements
    first_blood: { nameEn: 'FIRST BLOOD' },
    aerial_ace: { nameEn: 'AERIAL ACE' },
    parry_master: { nameEn: 'PARRY MASTER' },
    synergy_awakened: { nameEn: 'OVERDRIVE SYNERGY' },
    tower_climber: { nameEn: 'TOWER CLIMBER' },
    tower_legend: { nameEn: 'TOWER LEGEND' },
    daily_runner: { nameEn: 'DAILY SPEEDRUNNER' },
    titan_slayer: { nameEn: 'TITAN SLAYER' },
    // 4 Upgrades
    maxHp: { nameEn: 'SHIELD', shortEn: '+15 HP' },
    grappleCd: { nameEn: 'HOOK CD', shortEn: '-10% CD' },
    airSlowMax: { nameEn: 'SLOW CAP', shortEn: '+20% SLOW' },
    weaponDmg: { nameEn: 'FIREPOWER', shortEn: '+8% DMG' },
    // 4 Bosses
    omega: { nameEn: 'OMEGA-09 TITAN' },
    valkyrie: { nameEn: 'VALKYRIE-07 SKY' },
    inferno: { nameEn: 'INFERNO-X SIEGE' },
    mirage: { nameEn: 'MIRAGE-ZERO CRYO' },
};

export const ZR_EN_MAP: Record<string, BilingualEntry> = {
    // 8 Weapons
    akimbo_9mm: { nameEn: 'AKIMBO 9MM', shortEn: '9MM' },
    twin_smg: { nameEn: 'TWIN SMG', shortEn: 'SMG' },
    soul_revolver: { nameEn: 'SOUL REVOLVER', shortEn: 'REV' },
    sawed_shotgun: { nameEn: 'TWIN SHOTGUN', shortEn: 'SHG' },
    arc_taser: { nameEn: 'ARC CASTER', shortEn: 'ARC' },
    plasma_gl: { nameEn: 'PLASMA CANNON', shortEn: 'GL' },
    cryo_beam: { nameEn: 'CRYO BEAM', shortEn: 'CRYO' },
    void_chakram: { nameEn: 'VOID CHAKRAM', shortEn: 'DISC' },
    // 24 Weapon Branches (A/B/C)
    '9mm_std': { nameEn: 'STD AKIMBO', shortEn: 'STD' },
    '9mm_hollow': { nameEn: 'ZERO-COLL HOLLOW', shortEn: '0-COLL' },
    '9mm_smart': { nameEn: 'SMART SEEKER', shortEn: 'SEEKER' },
    smg_std: { nameEn: 'BULLET STORM', shortEn: 'STORM' },
    smg_incendiary: { nameEn: 'FLAME ROUNDS', shortEn: 'FLAME' },
    smg_frost: { nameEn: 'FROST BITE', shortEn: 'FROST' },
    rev_std: { nameEn: 'HEAVY PIERCE', shortEn: 'PIERCE' },
    rev_siphon: { nameEn: 'SOUL SIPHON', shortEn: 'SIPHON' },
    rev_exec: { nameEn: 'BOSS BANE', shortEn: 'EXECUTE' },
    shg_std: { nameEn: 'BUCK BLAST', shortEn: 'BUCK' },
    shg_slug: { nameEn: 'BREACH SLUG', shortEn: 'SLUG' },
    shg_arc: { nameEn: 'VOLT SCATTER', shortEn: 'VOLT' },
    arc_std: { nameEn: 'TRIPLE ARC', shortEn: 'ARC x3' },
    arc_storm: { nameEn: 'STORM COIL', shortEn: 'STORM' },
    arc_nova: { nameEn: 'EMP NOVA', shortEn: 'EMP' },
    gl_std: { nameEn: 'PLASMA SHELL', shortEn: 'BLAST' },
    gl_cluster: { nameEn: 'MEGA CLUSTER', shortEn: 'CLUSTER' },
    gl_vortex: { nameEn: 'VOID VORTEX', shortEn: 'VORTEX' },
    cryo_std: { nameEn: 'CRYO STREAM', shortEn: 'CHILL' },
    cryo_lance: { nameEn: 'SHATTER LANCE', shortEn: 'SHATTER' },
    cryo_hail: { nameEn: 'BLIZZARD BURST', shortEn: 'HAIL' },
    disc_std: { nameEn: 'VOID DISC', shortEn: 'BOUNCE' },
    disc_twin: { nameEn: 'TWIN CYCLONE', shortEn: 'TWIN' },
    disc_vamp: { nameEn: 'SOUL LEECH', shortEn: 'LEECH' },
    // 12 Soul Boons
    zero_coll_crit: { nameEn: 'SURGICAL AIM', shortEn: 'CLEAN +35% CRIT' },
    pierce_round: { nameEn: 'PIERCE CORE', shortEn: '+1 PIERCE' },
    rubber_ricochet: { nameEn: 'RICOCHET', shortEn: 'CAR BOUNCE' },
    nova_chain: { nameEn: 'NOVA SURGE', shortEn: '+35% NOVA' },
    soul_magnet: { nameEn: 'SOUL SIPHON', shortEn: '+1 SOUL/KILL' },
    frost_nova: { nameEn: 'CRYO NOVA', shortEn: '3.5s FREEZE' },
    fire_rate_up: { nameEn: 'RAPID TRIGGER', shortEn: '+22% ROF' },
    dash_barrage: { nameEn: 'DASH VOLLEY', shortEn: 'DASH 6-SHOT' },
    crit_boom: { nameEn: 'CRIT DETONATE', shortEn: 'CRIT AOE' },
    reckless_fury: { nameEn: 'OUTLAW FURY', shortEn: '+12% DMG/RISK' },
    vamp_combo: { nameEn: 'BLOOD COMBO', shortEn: '10x -> +9 HP' },
    vital_shield: { nameEn: 'NIGHT ARMOR', shortEn: '+30 HP & HEAL' },
    // 8 Super-Weapon Evolutions
    evo_judgment: { nameEn: 'JUDGMENT AKIMBO' },
    evo_tempest: { nameEn: 'TEMPEST GATLING' },
    evo_reaper: { nameEn: 'REAPER REVOLVER' },
    evo_hellfire: { nameEn: 'HELLFIRE TWIN' },
    evo_mjolnir: { nameEn: 'MJOLNIR GRID' },
    evo_cryonova: { nameEn: 'CRYO-NOVA GL' },
    evo_zerok: { nameEn: 'ZERO-K BEAM' },
    evo_phantom: { nameEn: 'PHANTOM CYCLONE' },
    // 3 Hazard Contracts
    strict_insurance: { nameEn: '50% CAP', shortEn: '50% CAP' },
    blood_speed: { nameEn: 'FRENZY', shortEn: 'FAST +22%' },
    iron_night: { nameEn: '75% HP', shortEn: '75% HP' },
    // 5 Skins
    cobalt_ops: { nameEn: 'COBALT OPS', shortEn: 'STANDARD' },
    blood_moon: { nameEn: 'BLOOD MOON', shortEn: 'CRIMSON' },
    toxic_bio: { nameEn: 'BIO HAZARD', shortEn: 'ACID NEON' },
    cyber_violet: { nameEn: 'CYBER VIOLET', shortEn: 'SYNTHWAVE' },
    gilded_reaper: { nameEn: 'GILDED REAPER', shortEn: 'PRESTIGE' },
    // 8 Achievements
    first_extract: { nameEn: 'MIDNIGHT EXTRACT' },
    zero_collateral: { nameEn: 'ZERO COLLATERAL' },
    vip_hunter: { nameEn: 'VIP BOUNTY HUNTER' },
    evo_master: { nameEn: 'SUPER EVO AWAKENED' },
    contract_daredevil: { nameEn: 'TRIPLE CONTRACT' },
    hive_breaker: { nameEn: 'HIVE PURIFIER' },
    endless_survivor: { nameEn: 'ABYSS SURVIVOR' },
    juggernaut_down: { nameEn: 'BOSS SLAYER' },
    // 5 Biomes & 4 Missions & 5 Mutators
    suburbs: { nameEn: 'TWILIGHT SUBURBS' },
    neon_plaza: { nameEn: 'NEON PLAZA' },
    cargo_docks: { nameEn: 'CARGO DOCKS' },
    hospital_lot: { nameEn: 'HOSPITAL GARAGE' },
    subway_yard: { nameEn: 'SUBWAY YARD' },
    zero_reactor: { nameEn: 'ZERO REACTOR' },
    rescue: { nameEn: 'SOUL RESCUE' },
    holdout: { nameEn: 'HOLDOUT' },
    hive_purge: { nameEn: 'HIVE PURGE' },
    convoy: { nameEn: 'CONVOY' },
    none: { nameEn: 'STANDARD', shortEn: '' },
    thick_fog: { nameEn: 'THICK FOG', shortEn: 'FOG' },
    acid_rain: { nameEn: 'ACID RAIN', shortEn: 'ACID' },
    blood_frenzy: { nameEn: 'BLOOD MOON', shortEn: 'FRENZY' },
    zero_margin: { nameEn: 'STRICT CAP', shortEn: 'STRICT' },
    // 4 Upgrades
    maxHp: { nameEn: 'ARMOR', shortEn: '+15 HP' },
    startSoul: { nameEn: 'SOUL CELL', shortEn: '+5 SOUL' },
    dashCd: { nameEn: 'PHASE CD', shortEn: '-10% CD' },
    insurance: { nameEn: 'INSURANCE', shortEn: '-12% PEN' },
    // 4 Bosses
    juggernaut: { nameEn: 'ABOMINATION JUGGERNAUT' },
    plague_queen: { nameEn: 'PLAGUE QUEEN' },
    voltaic_warden: { nameEn: 'VOLTAIC WARDEN' },
    driller: { nameEn: 'DRILL-REAPER SIEGE' },
};

export function locName(loc: GameLocale, dict: Record<string, BilingualEntry>, id: string, zhFallback: string): string {
    if (loc !== 'en') return zhFallback;
    return dict[id]?.nameEn ?? zhFallback;
}

export function locShort(loc: GameLocale, dict: Record<string, BilingualEntry>, id: string, zhFallback: string): string {
    if (loc !== 'en') return zhFallback;
    return dict[id]?.shortEn ?? dict[id]?.nameEn ?? zhFallback;
}

export function locDesc(loc: GameLocale, dict: Record<string, BilingualEntry>, id: string, zhFallback: string): string {
    if (loc !== 'en') return zhFallback;
    return dict[id]?.descEn ?? dict[id]?.shortEn ?? dict[id]?.nameEn ?? zhFallback;
}
