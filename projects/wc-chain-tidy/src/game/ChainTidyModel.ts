/**
 * 《一抽带一串：连锁收杂物》 (Chain Tidy) — Commercial v2.0 Deterministic Physics & Chain Engine.
 * Features:
 * - 4 Chain Anchors: Power Strip (elastic cables), Clothesline (pendulum socks),
 *   Horseshoe Magnet (dynamic snowballing + magnetic tremble preview), Pull-Out Wooden Tray (gravity slide avalanche!)
 * - Tactical Masking Tape Seals (Lv 4+): swipe or double-tap to rip off & unlock buried anchors!
 * - Flick-to-Bin smart trajectory assist, Hit-Stop micro-freeze, Avalanche Bump, Fever Vacuum Mode
 * - Infinite Sawtooth Pacing (Every 5th = Mega Fiesta!), Deterministic Daily Challenge & Clutter Codex tracking!
 * Zero LayaAir runtime dependency -> 100% verifiable directly in Node automated suites.
 */

import {
    CABLE_COLORS,
    CATEGORIES,
    ChainKind,
    computeFeverGain,
    computeItemScore,
    computeLevelBlueprint,
    computeStarRating,
    COORD_SCALE,
    getComboTierBanner,
    ITEM_CATALOG,
    LAYOUT,
    LevelBlueprint,
    LevelEventKind,
    LOOSE_CLOTHING_POOL,
    LOOSE_DAILY_NONMETAL_POOL,
    LOOSE_METAL_POOL,
    LOOSE_TECH_POOL,
    PropKind,
    SOCK_PALETTES,
    TIDY_RULES,
    TidyCategory,
    TidyGameMode,
    TidyItemType,
} from './ChainTidyConfig';
import {
    createDefaultProfileV2,
    DeskThemeId,
    ensureDailyQuests,
    getActiveCompanionPerks,
    getDailySeedFromKey,
    getTodayKey,
    recordQuestProgress,
    ROOM_THEMES,
    TidyProfileV2,
} from './ChainTidyMeta';

export type TidyPhase = 'title' | 'play' | 'paused' | 'revive' | 'victory' | 'fail';

export interface TidyItem {
    id: number;
    type: TidyItemType;
    category: TidyCategory;
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vrot: number;
    radius: number;
    scale: number;
    baseScale: number;
    z: number;
    isAnchor: boolean;
    isMetal: boolean;
    chainId: number | null;
    offsetX: number;
    offsetY: number;
    colorPrimary: string;
    colorAccent: string;
    slotIndex: number;
    swayAngle: number;
    swayVel: number;
    popFlash: number;
    /** 0..1 magnetic pull tremble intensity when Horseshoe Magnet approaches! */
    magnetTremble: number;
}

export interface TidyChain {
    id: number;
    type: ChainKind;
    anchorId: number;
    childIds: number[];
    cordColor: string;
    /** For wooden_tray: starting position when player grabs tray to detect swift pull-out! */
    trayOriginX: number;
    trayOriginY: number;
    trayDumped: boolean;
}

export interface TapeSeal {
    id: number;
    targetItemId: number;
    hp: number;
    maxHp: number;
    angle: number;
    ripped: boolean;
    /** Reinforced X-Cross Heavy Tape (Elite Lv 9+: hp=3, takes 2 swipes & gives +120 score + 10% Fever!). */
    isCross: boolean;
}

export interface FrostSeal {
    id: number;
    targetItemId: number;
    hp: number;
    maxHp: number;
    shattered: boolean;
}

export interface GoldenPiggyState {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    lifeSec: number;
    maxLifeSec: number;
    caught: boolean;
}

export interface FlyingItem {
    item: TidyItem;
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    category: TidyCategory;
    delaySec: number;
    elapsedSec: number;
    durSec: number;
    scoreAwarded: number;
    comboAtCollect: number;
    popTriggered: boolean;
    landed: boolean;
}

export interface BinState {
    category: TidyCategory;
    x: number;
    y: number;
    w: number;
    h: number;
    centerX: number;
    centerY: number;
    totalCount: number;
    collectedCount: number;
    clearedAwarded: boolean;
    recentItems: Array<{ type: TidyItemType; colorPrimary: string }>;
    bounce: number;
    wrongFlash: number;
    hoverState: 'none' | 'valid' | 'invalid';
}

export type TidyEvent =
    | { type: 'pickup'; x: number; y: number; isAnchor: boolean; chainSize: number }
    | { type: 'unbind'; x: number; y: number }
    | { type: 'magnet_snap'; ax: number; ay: number; ix: number; iy: number; chainSize: number }
    | { type: 'tray_avalanche'; x: number; y: number; count: number }
    | { type: 'tape_damage'; x: number; y: number; isCross: boolean }
    | { type: 'tape_rip'; x: number; y: number; angle: number; isCross: boolean }
    | { type: 'frost_damage'; x: number; y: number }
    | { type: 'frost_shatter'; x: number; y: number }
    | { type: 'piggy_catch'; x: number; y: number; coins: number }
    | { type: 'alarm_bonus'; x: number; y: number; bonusSec: number }
    | { type: 'rush_order_complete'; x: number; y: number; category: TidyCategory; bonusSec: number; bonusScore: number }
    | { type: 'flow_time_bonus'; x: number; y: number; bonusSec: number; reason: 'bin_clear' | 'mega_magnet' }
    | { type: 'flick_assist'; x: number; y: number; category: TidyCategory }
    | { type: 'collect_pop'; x: number; y: number; category: TidyCategory; combo: number; score: number; chainBurst: number }
    | { type: 'combo_tier'; label: string; color: string; combo: number }
    | { type: 'bin_land'; x: number; y: number; category: TidyCategory }
    | { type: 'bin_cleared'; x: number; y: number; category: TidyCategory; bonusScore: number; bonusCoins: number }
    | { type: 'wrong_bin'; x: number; y: number; category: TidyCategory }
    | { type: 'fever_start'; durationSec: number; fromProp: boolean }
    | { type: 'fever_end' }
    | { type: 'xray_start'; durationSec: number }
    | { type: 'freeze_start'; durationSec: number }
    | { type: 'sort_storm'; category: TidyCategory; count: number }
    | { type: 'magnet_surge'; count: number; targets: Array<{ x: number; y: number }> }
    | { type: 'scatter'; count: number }
    | { type: 'urgent_tick'; secLeft: number }
    | { type: 'victory'; stars: 0 | 1 | 2 | 3; coinsEarned: number; score: number }
    | { type: 'clutch_revive'; remaining: number }
    | { type: 'fail'; remaining: number };

export interface StartLevelOptions {
    mode?: TidyGameMode;
    startFeverBuff?: boolean;
    dailyDateKey?: string;
}

/** Deterministic fast PRNG (Mulberry32). */
function makeRng(seed: number): () => number {
    let a = (seed >>> 0) || 1;
    return (): number => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export class ChainTidyModel {
    public phase: TidyPhase = 'title';
    public mode: TidyGameMode = 'campaign';
    public dailyDateKey = '';
    public level = 1;
    public blueprint: LevelBlueprint = computeLevelBlueprint(1);

    public maxTimeSec = 52;
    public timeLeftSec = 52;
    public score = 0;
    public combo = 0;
    public maxComboRun = 0;
    public comboTimerSec = 0;

    public fever = 0; // 0..100
    public feverTimerSec = 0;
    public feverDurationSec: number = TIDY_RULES.feverAutoDurationSec;
    public xrayTimerSec = 0;
    public freezeTimerSec = 0;
    public hitstopTimer = 0;
    public levelIntroTimer = 0;
    public companionHappyTimer = 0;
    public companionEmote: '♥' | '★' | '♪' = '♥';

    public props: Record<PropKind, number> = { ...TIDY_RULES.initialProps };
    public reviveUsedThisLevel = false;
    public doubleClaimedThisLevel = false;
    public headstartUsedThisLevel = false;
    public lastStars: 0 | 1 | 2 | 3 = 0;
    public lastCoinsEarned = 0;
    public lastStreakBonusCoins = 0;
    /** Quiet Adaptive Flow Assist (DDA) active on retry after fails on same level! */
    public ddaAssistLevel = 0;
    public ddaBonusTimeSec = 0;
    /** v7.0 Priority Rush Order Bin (Hard/Elite/Daily: clear first for +5s & +20% Fever!) */
    public rushOrderCat: TidyCategory | null = null;
    public rushOrderActive = false;
    public rushOrderCompleted = false;
    /** v7.0 Anti-Stuck Idle Shimmer Hint (pulses best actionable item after 4.5s idle!) */
    public timeSinceLastCollectSec = 0;
    public idleHintItemId: number | null = null;
    /** Initial spawned item count for accurate Fail Progress Bar & diagnostic telemetry. */
    public initialItemCount = 0;
    /** Tracks damage dealt per seal during current continuous swipe gesture (cap 2 on X-Cross so 1 swipe = 1 cross-strip!). */
    private _swipeGestureDmg: Map<number, number> = new Map();

    public items: TidyItem[] = [];
    public chains: TidyChain[] = [];
    public tapeSeals: TapeSeal[] = [];
    public frostSeals: FrostSeal[] = [];
    public goldenPiggy: GoldenPiggyState = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 42,
        lifeSec: 0,
        maxLifeSec: 18,
        caught: false,
    };
    public flyingItems: FlyingItem[] = [];
    public bins: BinState[] = [];
    public events: TidyEvent[] = [];

    // Active pointer / drag / hover / vacuum state
    public draggingItemId: number | null = null;
    public hoveredItemId: number | null = null;
    public dragGrabOffsetX = 0;
    public dragGrabOffsetY = 0;
    public pointerDown = false;
    public pointerX = LAYOUT.deskLeft + (LAYOUT.deskRight - LAYOUT.deskLeft) * 0.5;
    public pointerY = LAYOUT.deskTop + (LAYOUT.deskBottom - LAYOUT.deskTop) * 0.5;
    public pointerVelX = 0;
    public pointerVelY = 0;
    public swipeActiveForTape = false;

    public profile: TidyProfileV2 = createDefaultProfileV2();

    private _nextId = 1;
    private _zCounter = 10;
    private _lastUrgentWholeSec = 99;
    private _rng: () => number = makeRng(1001);

    constructor() {
        this._initBins();
    }

    private _initBins(): void {
        this.bins = [];
        const totalW = LAYOUT.deskRight - LAYOUT.deskLeft + 4;
        const binW = (totalW - LAYOUT.binsGap * 2) / 3;
        const startX = LAYOUT.binsPadX;
        for (let i = 0; i < CATEGORIES.length; i++) {
            const cat = CATEGORIES[i];
            const bx = startX + i * (binW + LAYOUT.binsGap);
            this.bins.push({
                category: cat.id,
                x: bx,
                y: LAYOUT.binsY,
                w: binW,
                h: LAYOUT.binsHeight,
                centerX: bx + binW * 0.5,
                centerY: LAYOUT.binsY + LAYOUT.binsHeight * 0.54,
                totalCount: 0,
                collectedCount: 0,
                clearedAwarded: false,
                recentItems: [],
                bounce: 0,
                wrongFlash: 0,
                hoverState: 'none',
            });
        }
    }

    public getActiveThemeId(): DeskThemeId {
        if (this.profile.autoRotateThemes) {
            const idx = Math.floor((Math.max(1, this.level) - 1) / 3) % ROOM_THEMES.length;
            return ROOM_THEMES[idx].id;
        }
        return this.profile.equippedTheme;
    }

    public getBin(category: TidyCategory): BinState {
        return this.bins.find((b) => b.category === category) ?? this.bins[0];
    }

    public getItemById(id: number | null): TidyItem | undefined {
        if (id === null) return undefined;
        for (let i = 0; i < this.items.length; i++) {
            if (this.items[i].id === id) return this.items[i];
        }
        return undefined;
    }

    public getChainById(id: number | null): TidyChain | undefined {
        if (id === null) return undefined;
        for (let i = 0; i < this.chains.length; i++) {
            if (this.chains[i].id === id) return this.chains[i];
        }
        return undefined;
    }

    public getTapeForItem(itemId: number): TapeSeal | undefined {
        for (let i = 0; i < this.tapeSeals.length; i++) {
            if (!this.tapeSeals[i].ripped && this.tapeSeals[i].targetItemId === itemId) {
                return this.tapeSeals[i];
            }
        }
        return undefined;
    }

    public getFrostForItem(itemId: number): FrostSeal | undefined {
        for (let i = 0; i < this.frostSeals.length; i++) {
            if (!this.frostSeals[i].shattered && this.frostSeals[i].targetItemId === itemId) {
                return this.frostSeals[i];
            }
        }
        return undefined;
    }

    public getActiveEventKind(): LevelEventKind {
        return this.blueprint.eventKind;
    }

    public isFreezeActive(): boolean {
        return this.freezeTimerSec > 0;
    }

    private _triggerCompanionJoy(emote: '♥' | '★' | '♪' = '♥'): void {
        if (this.profile.equippedCompanion === 'none') return;
        this.companionHappyTimer = 1.65;
        this.companionEmote = emote;
    }

    public getRemainingCount(): number {
        return this.items.length;
    }

    public getRemainingAnchorCount(): number {
        let count = 0;
        for (let i = 0; i < this.items.length; i++) {
            if (this.items[i].isAnchor) count++;
        }
        return count;
    }

    public getActiveDragChainSize(): number {
        const dragged = this.getItemById(this.draggingItemId);
        if (!dragged) return 0;
        if (!dragged.isAnchor || dragged.chainId === null) return 1;
        const ch = this.getChainById(dragged.chainId);
        if (!ch || ch.type === 'wooden_tray') return 1;
        return 1 + ch.childIds.length;
    }

    public isFeverActive(): boolean {
        return this.feverTimerSec > 0;
    }

    /** Generate and begin a level cleanly using GDD §4.1 + v1.1 Tray/Tape + v4.0 5th Anchor & Special Events! */
    public startLevel(levelNum: number, seedOverride?: number, opts?: StartLevelOptions): void {
        this.mode = opts?.mode ?? 'campaign';
        this.dailyDateKey = opts?.dailyDateKey ?? getTodayKey();
        this.level = this.mode === 'daily' ? 5 : Math.max(1, Math.floor(levelNum));
        ensureDailyQuests(this.profile, this.dailyDateKey);

        const seed =
            seedOverride ??
            (this.mode === 'daily'
                ? getDailySeedFromKey(this.dailyDateKey)
                : (this.level * 2654435761 + 9187) >>> 0);
        this.blueprint = computeLevelBlueprint(this.level, this.mode, seed);

        const perks = getActiveCompanionPerks(this.profile);

        // Quiet Adaptive Flow Assist (DDA): eases difficulty slightly after consecutive fails on the same stage!
        const retryFails =
            this.mode === 'campaign' && this.profile.lastFailedLevel === this.level
                ? Math.max(0, this.profile.consecutiveFailsOnLevel ?? 0)
                : 0;
        this.ddaAssistLevel = Math.min(2, retryFails);
        this.ddaBonusTimeSec = this.ddaAssistLevel >= 2 ? 6 : this.ddaAssistLevel === 1 ? 3 : 0;

        this.maxTimeSec = this.blueprint.maxTimeSec + perks.bonusTimeSec + this.ddaBonusTimeSec;
        this.timeLeftSec = this.maxTimeSec;
        this.score = 0;
        this.combo = 0;
        this.maxComboRun = 0;
        this.comboTimerSec = 0;

        // Starting Fever from Companion Perk + Fiesta Bonus + DDA Momentum + optional Headstart Buff
        let initFever = perks.bonusFeverPct;
        if (this.blueprint.isFiesta && this.mode === 'campaign') initFever += 35;
        if (this.ddaAssistLevel >= 2) initFever += 15;
        if (opts?.startFeverBuff) {
            initFever = Math.max(initFever, 60);
            this.headstartUsedThisLevel = true;
        } else {
            this.headstartUsedThisLevel = false;
        }
        this.fever = Math.min(92, initFever);

        this.feverTimerSec = 0;
        this.feverDurationSec = TIDY_RULES.feverAutoDurationSec;
        this.xrayTimerSec = 0;
        this.freezeTimerSec = 0;
        this.hitstopTimer = 0;
        this.levelIntroTimer = 2.15;
        this.companionHappyTimer = 0;
        this.props = { ...TIDY_RULES.initialProps };
        if (perks.freePropEvery3Levels && this.level % 3 === 0) {
            const bonusSlot = this.profile.propLoadout[0] ?? 'xray';
            this.props[bonusSlot] = (this.props[bonusSlot] ?? 0) + 1;
        }
        this.reviveUsedThisLevel = false;
        this.doubleClaimedThisLevel = false;
        this.lastStars = 0;
        this.lastCoinsEarned = 0;
        this.lastStreakBonusCoins = 0;
        this.rushOrderCat = null;
        this.rushOrderActive = false;
        this.rushOrderCompleted = false;
        this.timeSinceLastCollectSec = 0;
        this.idleHintItemId = null;
        this.initialItemCount = 0;
        this._swipeGestureDmg.clear();

        this.items = [];
        this.chains = [];
        this.tapeSeals = [];
        this.frostSeals = [];
        this.goldenPiggy = {
            active: false,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            radius: 42,
            lifeSec: 0,
            maxLifeSec: 18,
            caught: false,
        };
        this.flyingItems = [];
        this.events = [];
        this.draggingItemId = null;
        this.hoveredItemId = null;
        this.pointerDown = false;
        this.swipeActiveForTape = false;
        this.pointerVelX = 0;
        this.pointerVelY = 0;
        this._nextId = 1;
        this._zCounter = 10;
        this._lastUrgentWholeSec = TIDY_RULES.urgentThresholdSec + 1;

        this._initBins();
        this._rng = makeRng(seed);

        const padX = 90;
        const padTop = 76;
        const padBot = 82;
        const minX = LAYOUT.deskLeft + padX;
        const maxX = LAYOUT.deskRight - padX;
        const minY = LAYOUT.deskTop + padTop;
        const maxY = LAYOUT.deskBottom - padBot;

        const randRange = (lo: number, hi: number): number => lo + this._rng() * (hi - lo);

        // Art-Directed Handcrafted Spatial Board Formation slots (preserving role geometry!)
        const totalAnchors =
            this.blueprint.powerStripGroups +
            this.blueprint.clotheslineGroups +
            this.blueprint.magnetGroups +
            this.blueprint.trayGroups +
            this.blueprint.ribbonBundleGroups;
        const anchorSlots = this._generateFormationAnchors(
            this.blueprint.formation,
            totalAnchors,
            minX,
            maxX,
            minY,
            maxY,
            randRange
        );
        // Reserve summit slot(s) for Wooden Trays in layered_mountain, and core slot(s) for high-value anchors in ring_fortress!
        const traySlotQueue: Array<{ x: number; y: number; ringRole: 'core' | 'outer' | 'mid' }> = [];
        const mainSlotQueue: Array<{ x: number; y: number; ringRole: 'core' | 'outer' | 'mid' }> = [];
        if (this.blueprint.formation === 'layered_mountain' && this.blueprint.trayGroups > 0) {
            for (let i = 0; i < anchorSlots.length; i++) {
                if (traySlotQueue.length < this.blueprint.trayGroups && anchorSlots[i].ringRole === 'core') {
                    traySlotQueue.push(anchorSlots[i]);
                } else {
                    mainSlotQueue.push(anchorSlots[i]);
                }
            }
        } else if (this.blueprint.formation === 'ring_fortress') {
            // Core slots first for Power Strip / Magnet treasure, outer ring for perimeter guards!
            for (let i = 0; i < anchorSlots.length; i++) {
                mainSlotQueue.push(anchorSlots[i]);
            }
        } else {
            for (let i = 0; i < anchorSlots.length; i++) {
                mainSlotQueue.push(anchorSlots[i]);
            }
        }
        let mainCursor = 0;
        let trayCursor = 0;
        const takeMainSlot = (): { x: number; y: number; ringRole: 'core' | 'outer' | 'mid' } =>
            mainSlotQueue[mainCursor++] ?? { x: randRange(minX, maxX), y: randRange(minY, maxY), ringRole: 'mid' };
        const takeTraySlot = (): { x: number; y: number; ringRole: 'core' | 'outer' | 'mid' } =>
            traySlotQueue[trayCursor++] ?? takeMainSlot();

        const spawnedAnchors: Array<{ item: TidyItem; ringRole: 'core' | 'outer' | 'mid' }> = [];

        // 1. Power Strip Chains (tech: 3..4 children)
        for (let g = 0; g < this.blueprint.powerStripGroups; g++) {
            const pos = takeMainSlot();
            const childCount = 3 + (this._rng() > 0.52 ? 1 : 0);
            const cordColor = CABLE_COLORS[g % CABLE_COLORS.length];
            const anchor = this._spawnItem('power_strip', pos.x, pos.y, randRange(-0.24, 0.24), undefined, undefined, true);
            spawnedAnchors.push({ item: anchor, ringRole: pos.ringRole });
            const chain: TidyChain = {
                id: this._nextId++,
                type: 'power_strip',
                anchorId: anchor.id,
                childIds: [],
                cordColor,
                trayOriginX: pos.x,
                trayOriginY: pos.y,
                trayDumped: false,
            };
            anchor.chainId = chain.id;
            for (let c = 0; c < childCount; c++) {
                const spreadAngle = (c - (childCount - 1) * 0.5) * 0.65 + Math.PI * 0.5 + randRange(-0.16, 0.16);
                const dist = randRange(78, 124);
                const cType: TidyItemType = c % 2 === 0 ? 'usb_cable' : 'adapter';
                const child = this._spawnItem(
                    cType,
                    this._clampDeskX(pos.x + Math.cos(spreadAngle) * dist, 38),
                    this._clampDeskY(pos.y + Math.sin(spreadAngle) * dist, 38),
                    randRange(-0.5, 0.5),
                    cType === 'usb_cable' ? cordColor : undefined,
                    undefined,
                    false
                );
                child.chainId = chain.id;
                child.offsetX = child.x - anchor.x;
                child.offsetY = child.y - anchor.y;
                child.slotIndex = c;
                chain.childIds.push(child.id);
            }
            this.chains.push(chain);
        }

        // 2. Clothesline Chains (clothing: 3..4 striped socks)
        for (let g = 0; g < this.blueprint.clotheslineGroups; g++) {
            const pos = takeMainSlot();
            const childCount = 3 + (this._rng() > 0.48 ? 1 : 0);
            const anchor = this._spawnItem('clothesline', pos.x, pos.y, randRange(-0.16, 0.16), undefined, undefined, true);
            spawnedAnchors.push({ item: anchor, ringRole: pos.ringRole });
            const chain: TidyChain = {
                id: this._nextId++,
                type: 'clothesline',
                anchorId: anchor.id,
                childIds: [],
                cordColor: '#D4A373',
                trayOriginX: pos.x,
                trayOriginY: pos.y,
                trayDumped: false,
            };
            anchor.chainId = chain.id;
            const dir = pos.x > (minX + maxX) * 0.5 ? -1 : 1;
            for (let c = 0; c < childCount; c++) {
                const ox = dir * (68 + c * 54) + randRange(-5, 5);
                const sagY = 26 + Math.sin(((c + 1) / (childCount + 1)) * Math.PI) * 32;
                const pal = SOCK_PALETTES[(g * 3 + c) % SOCK_PALETTES.length];
                const sock = this._spawnItem(
                    'sock',
                    this._clampDeskX(pos.x + ox, 38),
                    this._clampDeskY(pos.y + sagY, 38),
                    randRange(-0.14, 0.14),
                    pal[0],
                    pal[1],
                    false
                );
                sock.chainId = chain.id;
                sock.offsetX = sock.x - anchor.x;
                sock.offsetY = sock.y - anchor.y;
                sock.slotIndex = c;
                chain.childIds.push(sock.id);
            }
            this.chains.push(chain);
        }

        // 3. Horseshoe Magnet Chains (daily: 2..3 metal pieces + dynamic snowball!)
        for (let g = 0; g < this.blueprint.magnetGroups; g++) {
            const pos = takeMainSlot();
            const childCount = 2 + (this._rng() > 0.5 ? 1 : 0);
            const anchor = this._spawnItem('magnet', pos.x, pos.y, randRange(-0.4, 0.4), undefined, undefined, true);
            spawnedAnchors.push({ item: anchor, ringRole: pos.ringRole });
            const chain: TidyChain = {
                id: this._nextId++,
                type: 'magnet',
                anchorId: anchor.id,
                childIds: [],
                cordColor: '#FACC15',
                trayOriginX: pos.x,
                trayOriginY: pos.y,
                trayDumped: false,
            };
            anchor.chainId = chain.id;
            for (let c = 0; c < childCount; c++) {
                const slot = this._computeMagnetSlotOffset(c);
                const mType = LOOSE_METAL_POOL[(g * 2 + c) % LOOSE_METAL_POOL.length];
                const child = this._spawnItem(
                    mType,
                    this._clampDeskX(pos.x + slot.ox, 34),
                    this._clampDeskY(pos.y + slot.oy, 34),
                    randRange(-0.7, 0.7),
                    undefined,
                    undefined,
                    false
                );
                child.chainId = chain.id;
                child.offsetX = slot.ox;
                child.offsetY = slot.oy;
                child.slotIndex = c;
                chain.childIds.push(child.id);
            }
            this.chains.push(chain);
        }

        // 4. v1.1 4th Chain Anchor: Pull-Out Wooden Tray (Lv 3+: tray rests at mountain summit in layered_mountain!)
        for (let g = 0; g < this.blueprint.trayGroups; g++) {
            const pos = takeTraySlot();
            const tray = this._spawnItem('wooden_tray', pos.x, pos.y, randRange(-0.12, 0.12), undefined, undefined, false);
            tray.z = 12 + g; // Tray rests visibly UNDER the items stacked on top of it!
            spawnedAnchors.push({ item: tray, ringRole: pos.ringRole });
            const chain: TidyChain = {
                id: this._nextId++,
                type: 'wooden_tray',
                anchorId: tray.id,
                childIds: [],
                cordColor: '#D4A373',
                trayOriginX: pos.x,
                trayOriginY: pos.y,
                trayDumped: false,
            };
            tray.chainId = chain.id;
            const riderCount = 3 + (this._rng() > 0.5 ? 1 : 0);
            const riderPools: readonly TidyItemType[] = ['mug', 'coin', 'key', 'tape', 'mouse', 'flash_drive', 'beanie'];
            for (let r = 0; r < riderCount; r++) {
                const ox = (r % 2 === 0 ? -1 : 1) * randRange(18, 34);
                const oy = (r < 2 ? -1 : 1) * randRange(12, 24);
                const rType = riderPools[(g * 4 + r) % riderPools.length];
                const rider = this._spawnItem(
                    rType,
                    this._clampDeskX(pos.x + ox, 36),
                    this._clampDeskY(pos.y + oy, 36),
                    randRange(-0.6, 0.6),
                    undefined,
                    undefined,
                    false
                );
                rider.chainId = chain.id;
                rider.offsetX = ox;
                rider.offsetY = oy;
                rider.slotIndex = r;
                rider.z = ++this._zCounter + 12;
                chain.childIds.push(rider.id);
            }
            this.chains.push(chain);
        }

        // 4b. v4.0 5th Chain Anchor: Satin Ribbon Bundle (Lv 6+: festive red-gold bouquet of clothing!)
        for (let g = 0; g < this.blueprint.ribbonBundleGroups; g++) {
            const pos = takeMainSlot();
            const bow = this._spawnItem('ribbon_bundle', pos.x, pos.y, randRange(-0.18, 0.18), undefined, undefined, true);
            spawnedAnchors.push({ item: bow, ringRole: pos.ringRole });
            const chain: TidyChain = {
                id: this._nextId++,
                type: 'ribbon_bundle',
                anchorId: bow.id,
                childIds: [],
                cordColor: '#E11D48',
                trayOriginX: pos.x,
                trayOriginY: pos.y,
                trayDumped: false,
            };
            bow.chainId = chain.id;
            const bundlePool: readonly TidyItemType[] = ['slipper_plush', 'beanie', 'tshirt', 'scarf', 'mitten'];
            const count = 3 + (this._rng() > 0.55 ? 1 : 0);
            for (let b = 0; b < count; b++) {
                const ang = (b / count) * Math.PI * 2 + 0.4;
                const dist = randRange(54, 72);
                const cType = bundlePool[(g * 3 + b) % bundlePool.length];
                const child = this._spawnItem(
                    cType,
                    this._clampDeskX(pos.x + Math.cos(ang) * dist, 38),
                    this._clampDeskY(pos.y + Math.sin(ang) * dist, 38),
                    randRange(-0.4, 0.4),
                    undefined,
                    undefined,
                    false
                );
                child.chainId = chain.id;
                child.offsetX = child.x - bow.x;
                child.offsetY = child.y - bow.y;
                child.slotIndex = b;
                chain.childIds.push(child.id);
            }
            this.chains.push(chain);
        }

        // 5. Loose Metal Pieces (twin_islands spawns a gleaming Magnetic Central Boulevard for magnet snowballs!)
        for (let i = 0; i < this.blueprint.looseMetalCount; i++) {
            const mType = LOOSE_METAL_POOL[Math.floor(this._rng() * LOOSE_METAL_POOL.length)];
            const lp = this._sampleFormationLoosePoint(
                this.blueprint.formation,
                i,
                minX,
                maxX,
                minY,
                maxY,
                randRange,
                true,
                this.blueprint.looseMetalCount
            );
            this._spawnItem(mType, lp.x, lp.y, randRange(-Math.PI, Math.PI));
        }

        // 6. Remaining Loose Clutter (placed harmoniously with the stage's spatial formation!)
        const loosePools: readonly (readonly TidyItemType[])[] = [
            LOOSE_TECH_POOL,
            LOOSE_CLOTHING_POOL,
            LOOSE_DAILY_NONMETAL_POOL,
        ];
        for (let i = 0; i < this.blueprint.looseOtherCount; i++) {
            const pool = loosePools[i % 3];
            const itemType = pool[Math.floor(this._rng() * pool.length)];
            let c1: string | undefined;
            let c2: string | undefined;
            if (itemType === 'sock') {
                const pal = SOCK_PALETTES[Math.floor(this._rng() * SOCK_PALETTES.length)];
                c1 = pal[0];
                c2 = pal[1];
            }
            const lp = this._sampleFormationLoosePoint(
                this.blueprint.formation,
                i + this.blueprint.looseMetalCount,
                minX,
                maxX,
                minY,
                maxY,
                randRange,
                false,
                this.blueprint.looseOtherCount
            );
            this._spawnItem(itemType, lp.x, lp.y, randRange(-Math.PI, Math.PI), c1, c2);
        }

        // 7. v1.1 Tactical Masking Tape & v7.0 Elite X-Cross Heavy Tape (ring_fortress seals outer ring first!)
        const nonTrayAnchors = spawnedAnchors.filter((a) => a.item.type !== 'wooden_tray');
        const orderedTapeCandidates =
            this.blueprint.formation === 'ring_fortress'
                ? [
                      ...nonTrayAnchors.filter((a) => a.ringRole === 'outer'),
                      ...nonTrayAnchors.filter((a) => a.ringRole !== 'outer'),
                  ].map((a) => a.item)
                : nonTrayAnchors.map((a) => a.item);

        // DDA level 2 softens Elite X-Cross Tape back to standard tape for fair mercy!
        const activeCrossCount = this.ddaAssistLevel >= 2 ? 0 : this.blueprint.crossTapeCount;
        for (let t = 0; t < Math.min(this.blueprint.tapeSealCount, orderedTapeCandidates.length); t++) {
            const target = orderedTapeCandidates[t];
            const isCross = t < activeCrossCount;
            const hp = isCross ? 3 : 2;
            this.tapeSeals.push({
                id: this._nextId++,
                targetItemId: target.id,
                hp,
                maxHp: hp,
                angle: (t % 2 === 0 ? 1 : -1) * (0.32 + this._rng() * 0.25),
                ripped: false,
                isCross,
            });
        }
        const tapeCandidates = orderedTapeCandidates;

        // 7b. v4.0 Special Themed Level Event Mechanics!
        const ev = this.blueprint.eventKind;
        if (ev === 'time_rush_clock') {
            // Spawn 1 signature Twin-Bell Golden Alarm Clock (+8s rescue bonus, crisp & never timer-bloated!)
            this._spawnItem(
                'alarm_clock',
                randRange(minX, maxX),
                randRange(minY, maxY),
                randRange(-0.25, 0.25),
                undefined,
                undefined,
                true
            );
        } else if (ev === 'magnet_overdrive') {
            // Extra shimmering gold coins & metal watch for satisfying snowball madness!
            for (let m = 0; m < 3; m++) {
                this._spawnItem(
                    m === 0 ? 'watch_metal' : 'coin',
                    randRange(minX - 18, maxX + 18),
                    randRange(minY, maxY),
                    randRange(-Math.PI, Math.PI)
                );
            }
        } else if (ev === 'frost_chill') {
            // Freeze calibrated frostSealCount targets (1 un-taped anchor + loose items) inside sparkling ice cubes!
            const targetFrostCount = Math.max(2, this.blueprint.frostSealCount || 2);
            const frostTargets: TidyItem[] = [];
            const freeAnchor = tapeCandidates.find((a) => !this.getTapeForItem(a.id));
            if (freeAnchor) frostTargets.push(freeAnchor);
            for (let i = 0; i < this.items.length && frostTargets.length < targetFrostCount; i++) {
                const it = this.items[i];
                if (!it.isAnchor && it.chainId === null && !frostTargets.includes(it)) {
                    frostTargets.push(it);
                }
            }
            for (let f = 0; f < frostTargets.length; f++) {
                this.frostSeals.push({
                    id: this._nextId++,
                    targetItemId: frostTargets[f].id,
                    hp: 2,
                    maxHp: 2,
                    shattered: false,
                });
            }
        }

        if (ev === 'golden_piggy' || ev === 'mega_fiesta') {
            this.goldenPiggy = {
                active: true,
                x: LAYOUT.deskLeft + 74,
                y: LAYOUT.deskTop + 92 + this._rng() * 240,
                vx: 95,
                vy: 42 * (this._rng() > 0.5 ? 1 : -1),
                radius: 44,
                lifeSec: 0,
                maxLifeSec: 22,
                caught: false,
            };
        }

        // Difficulty-Tier & DDA Calibrated Layering Curve:
        // Depth 0 (Onboarding / Breather / DDA 2+): All anchors cleanly on top!
        // Depth 1 (Normal / Fiesta): Gentle playful layering; Depth 2 (Hard) & 3 (Elite): Tactical buried puzzles!
        const effectiveBury = Math.max(0, this.blueprint.anchorBuryDepth - this.ddaAssistLevel);
        if (effectiveBury === 0) {
            this._elevateAnchorsToTop();
        } else if (effectiveBury === 1) {
            for (let i = 0; i < this.items.length; i++) {
                if (this.items[i].isAnchor && this.items[i].type !== 'wooden_tray') {
                    this.items[i].z += 18;
                }
            }
        } else if (effectiveBury === 2) {
            for (let i = 0; i < this.items.length; i++) {
                if (this.items[i].isAnchor && this.items[i].type !== 'wooden_tray') {
                    this.items[i].z += 6;
                }
            }
        } else {
            // Elite depth 3: anchors sit genuinely under the outer clutter wave (rewarding Avalanche, X-Ray & Scatter!)
            for (let i = 0; i < this.items.length; i++) {
                if (this.items[i].isAnchor && this.items[i].type !== 'wooden_tray') {
                    this.items[i].z -= 8;
                }
            }
        }

        // Soft 4-pass spatial separation + companion sanctuary corner guard so clutter never sits on your desk pet!
        const petGuardX = LAYOUT.deskRight - 118;
        const petGuardY = LAYOUT.deskBottom - 112;
        for (let pass = 0; pass < 4; pass++) {
            for (let i = 0; i < this.items.length; i++) {
                const a = this.items[i];
                if (a.chainId === null && a.x > petGuardX && a.y > petGuardY) {
                    a.x = this._clampDeskX(a.x - 42, 34);
                    a.y = this._clampDeskY(a.y - 38, 34);
                }
                if (a.chainId !== null) continue;
                for (let j = i + 1; j < this.items.length; j++) {
                    const b = this.items[j];
                    const dx = a.x - b.x;
                    const dy = a.y - b.y;
                    const dist = Math.hypot(dx, dy);
                    const minDist = (a.radius + b.radius) * 0.80;
                    if (dist > 0.1 && dist < minDist) {
                        const push = (minDist - dist) * 0.56;
                        const nx = dx / dist;
                        const ny = dy / dist;
                        a.x = this._clampDeskX(a.x + nx * push, 30);
                        a.y = this._clampDeskY(a.y + ny * push, 30);
                        if (b.chainId === null) {
                            b.x = this._clampDeskX(b.x - nx * push, 30);
                            b.y = this._clampDeskY(b.y - ny * push, 30);
                        }
                    }
                }
            }
        }

        // Adaptive readability scale on high-density Fiesta & late-game boards (60+ items stay airy & crisp!)
        const boardScale =
            this.items.length >= 68 ? 0.86 : this.items.length >= 56 ? 0.90 : this.items.length >= 44 ? 0.94 : 1.0;
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            it.baseScale = it.isAnchor ? Math.min(1.0, Math.max(0.92, boardScale + 0.04)) : boardScale;
            it.scale = it.baseScale;
            this.getBin(it.category).totalCount++;
        }
        this.initialItemCount = this.items.length;

        // v7.0 Priority Rush Order Bin (Hard / Elite / Daily: clear this category first for +5s & +20% Fever!)
        if (this.blueprint.hasRushOrder) {
            const eligible = this.bins.filter((b) => b.totalCount >= 6);
            if (eligible.length > 0) {
                const chosen = eligible[(this.level + seed) % eligible.length];
                this.rushOrderCat = chosen.category;
                this.rushOrderActive = true;
                this.rushOrderCompleted = false;
            }
        }

        this.phase = 'play';
    }

    /** Generates art-directed anchor placement slots preserving structural roles for each Spatial Formation. */
    private _generateFormationAnchors(
        formation: LevelBlueprint['formation'],
        count: number,
        minX: number,
        maxX: number,
        minY: number,
        maxY: number,
        randRange: (lo: number, hi: number) => number
    ): Array<{ x: number; y: number; ringRole: 'core' | 'outer' | 'mid' }> {
        const coords: Array<{ x: number; y: number; ringRole: 'core' | 'outer' | 'mid' }> = [];
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const spanX = (maxX - minX) * 0.5;
        const spanY = (maxY - minY) * 0.5;

        if (formation === 'twin_islands') {
            // Two distinct left & right clutter islands framing a central Magnetic Boulevard!
            for (let i = 0; i < count; i++) {
                const isLeft = i % 2 === 0;
                const rowIdx = Math.floor(i / 2);
                const rowsPerSide = Math.max(1, Math.ceil(count / 2));
                const t = rowsPerSide === 1 ? 0.5 : rowIdx / (rowsPerSide - 1);
                const ax = isLeft ? minX + randRange(8, spanX * 0.40) : maxX - randRange(8, spanX * 0.40);
                const ay = minY + t * (maxY - minY) + randRange(-24, 24);
                coords.push({
                    x: Math.max(minX, Math.min(maxX, ax)),
                    y: Math.max(minY, Math.min(maxY, ay)),
                    ringRole: 'outer',
                });
            }
        } else if (formation === 'layered_mountain') {
            // Summit core slot(s) at center (for Wooden Tray mountain peak!) + concentric slope ring!
            for (let i = 0; i < count; i++) {
                const isSummit = i === 0;
                const ang = ((i - 1) / Math.max(1, count - 1)) * Math.PI * 2 + 0.35;
                const radX = isSummit ? 14 : spanX * (0.52 + (i % 2) * 0.16);
                const radY = isSummit ? 14 : spanY * (0.48 + (i % 2) * 0.16);
                coords.push({
                    x: Math.max(minX, Math.min(maxX, cx + (isSummit ? randRange(-14, 14) : Math.cos(ang) * radX + randRange(-16, 16)))),
                    y: Math.max(minY, Math.min(maxY, cy + (isSummit ? randRange(-14, 14) : Math.sin(ang) * radY + randRange(-16, 16)))),
                    ringRole: isSummit ? 'core' : 'outer',
                });
            }
        } else if (formation === 'ring_fortress') {
            // 1–2 core treasure anchors in center + outer elliptical fortress ring (sealed first!)
            const coreCount = count >= 5 ? 2 : 1;
            const ringCount = Math.max(1, count - coreCount);
            for (let i = 0; i < coreCount; i++) {
                coords.push({
                    x: cx + (coreCount === 2 ? (i === 0 ? -56 : 56) : 0) + randRange(-14, 14),
                    y: cy + randRange(-24, 24),
                    ringRole: 'core',
                });
            }
            for (let i = 0; i < ringCount; i++) {
                const ang = (i / ringCount) * Math.PI * 2 - Math.PI * 0.5;
                coords.push({
                    x: Math.max(minX, Math.min(maxX, cx + Math.cos(ang) * spanX * 0.86)),
                    y: Math.max(minY, Math.min(maxY, cy + Math.sin(ang) * spanY * 0.84)),
                    ringRole: 'outer',
                });
            }
        } else if (formation === 'diagonal_cascade') {
            // Ordered cascading river from top-left toward bottom-right!
            for (let i = 0; i < count; i++) {
                const t = count <= 1 ? 0.5 : i / (count - 1);
                const perp = (i % 2 === 0 ? -1 : 1) * randRange(34, 84);
                const ax = minX + t * (maxX - minX) + perp * 0.65;
                const ay = minY + t * (maxY - minY) - perp * 0.45;
                coords.push({
                    x: Math.max(minX, Math.min(maxX, ax)),
                    y: Math.max(minY, Math.min(maxY, ay)),
                    ringRole: 'mid',
                });
            }
        } else {
            // classic_spread & fiesta_mosaic: balanced stratified Poisson grid!
            const cols = count <= 4 ? 2 : 3;
            const rows = Math.ceil(count / cols);
            for (let idx = 0; idx < count; idx++) {
                const col = idx % cols;
                const row = Math.floor(idx / cols);
                const cellW = (maxX - minX) / cols;
                const cellH = (maxY - minY) / Math.max(1, rows);
                const ax = minX + (col + 0.5) * cellW + randRange(-cellW * 0.14, cellW * 0.14);
                const ay = minY + (row + 0.5) * cellH + randRange(-cellH * 0.14, cellH * 0.14);
                coords.push({
                    x: Math.max(minX + 14, Math.min(maxX - 14, ax)),
                    y: Math.max(minY + 14, Math.min(maxY - 14, ay)),
                    ringRole: 'mid',
                });
            }
            // Organic shuffle only for non-structural spread formations
            for (let i = coords.length - 1; i > 0; i--) {
                const j = Math.floor(this._rng() * (i + 1));
                const tmp = coords[i];
                coords[i] = coords[j];
                coords[j] = tmp;
            }
        }
        return coords;
    }

    /** Samples loose clutter positions shaped harmoniously to each BoardFormation. */
    private _sampleFormationLoosePoint(
        formation: LevelBlueprint['formation'],
        idx: number,
        minX: number,
        maxX: number,
        minY: number,
        maxY: number,
        randRange: (lo: number, hi: number) => number,
        isMetal = false,
        poolTotal = 6
    ): { x: number; y: number } {
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const spanX = (maxX - minX) * 0.5;
        const spanY = (maxY - minY) * 0.5;

        if (formation === 'twin_islands') {
            if (isMetal) {
                // Gleaming Magnetic Central Boulevard so dragging Horseshoe Magnet up the middle snowballs a huge streak!
                const t = poolTotal <= 1 ? 0.5 : idx / (poolTotal - 1);
                const x = cx + randRange(-42, 42);
                const y = minY + 18 + t * (maxY - minY - 36) + randRange(-14, 14);
                return { x: this._clampDeskX(x, 32), y: this._clampDeskY(y, 32) };
            }
            const isLeft = idx % 2 === 0;
            const x = isLeft ? randRange(minX - 24, cx - 56) : randRange(cx + 56, maxX + 24);
            const y = randRange(minY - 14, maxY + 14);
            return { x: this._clampDeskX(x, 32), y: this._clampDeskY(y, 32) };
        }
        if (formation === 'layered_mountain') {
            const ang = randRange(0, Math.PI * 2);
            const r = Math.pow(this._rng(), 0.72); // denser toward center mound, tapering nicely!
            const x = cx + Math.cos(ang) * spanX * 0.92 * r;
            const y = cy + Math.sin(ang) * spanY * 0.88 * r;
            return { x: this._clampDeskX(x, 32), y: this._clampDeskY(y, 32) };
        }
        if (formation === 'ring_fortress') {
            const ang = randRange(0, Math.PI * 2);
            const r = idx % 4 === 0 ? randRange(0.1, 0.36) : randRange(0.70, 1.04);
            const x = cx + Math.cos(ang) * spanX * r;
            const y = cy + Math.sin(ang) * spanY * r;
            return { x: this._clampDeskX(x, 32), y: this._clampDeskY(y, 32) };
        }
        if (formation === 'diagonal_cascade') {
            const t = randRange(0, 1);
            const spread = randRange(-115, 115);
            const x = minX + t * (maxX - minX) + spread * 0.7;
            const y = minY + t * (maxY - minY) - spread * 0.5;
            return { x: this._clampDeskX(x, 32), y: this._clampDeskY(y, 32) };
        }
        return {
            x: this._clampDeskX(randRange(minX - 28, maxX + 28), 32),
            y: this._clampDeskY(randRange(minY - 14, maxY + 20), 32),
        };
    }

    private _spawnItem(
        type: TidyItemType,
        x: number,
        y: number,
        rot: number,
        overrideColor?: string,
        overrideAccent?: string,
        elevate = false
    ): TidyItem {
        const spec = ITEM_CATALOG[type];
        const z = elevate ? ++this._zCounter + 20 : ++this._zCounter;
        const item: TidyItem = {
            id: this._nextId++,
            type,
            category: spec.category,
            x,
            y,
            vx: 0,
            vy: 0,
            rot,
            vrot: 0,
            radius: spec.radiusLogical * COORD_SCALE,
            scale: 1,
            baseScale: 1,
            z,
            isAnchor: spec.isAnchor,
            isMetal: spec.isMetal,
            chainId: null,
            offsetX: 0,
            offsetY: 0,
            colorPrimary: overrideColor ?? spec.defaultColor,
            colorAccent: overrideAccent ?? spec.accentColor,
            slotIndex: 0,
            swayAngle: 0,
            swayVel: 0,
            popFlash: 0,
            magnetTremble: 0,
        };
        this.items.push(item);
        return item;
    }

    private _computeMagnetSlotOffset(slotIdx: number): { ox: number; oy: number } {
        const ring = Math.floor(slotIdx / 6);
        const angle = (slotIdx % 6) * (Math.PI / 3) + ring * 0.52 + 0.35;
        const dist = (38 + ring * 24) * COORD_SCALE;
        return {
            ox: Math.cos(angle) * dist,
            oy: Math.sin(angle) * dist,
        };
    }

    private _clampDeskX(x: number, pad: number): number {
        return Math.max(LAYOUT.deskLeft + pad, Math.min(LAYOUT.deskRight - pad, x));
    }

    private _clampDeskY(y: number, pad: number): number {
        return Math.max(LAYOUT.deskTop + pad, Math.min(LAYOUT.deskBottom - pad, y));
    }

    private _elevateAnchorsToTop(): void {
        let maxZ = this._zCounter;
        for (let i = 0; i < this.items.length; i++) {
            if (this.items[i].z > maxZ) maxZ = this.items[i].z;
        }
        this._zCounter = maxZ + 1;
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (it.isAnchor && it.chainId !== null && it.type !== 'wooden_tray') {
                const chain = this.getChainById(it.chainId);
                if (chain) {
                    for (let c = 0; c < chain.childIds.length; c++) {
                        const ch = this.getItemById(chain.childIds[c]);
                        if (ch) ch.z = ++this._zCounter;
                    }
                }
            }
        }
        for (let i = 0; i < this.items.length; i++) {
            if (this.items[i].isAnchor && this.items[i].type !== 'wooden_tray') {
                this.items[i].z = ++this._zCounter;
            }
        }
        // Keep wooden trays slightly lifted above loose clutter while keeping their riding items right on top!
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (it.type === 'wooden_tray') {
                it.z = ++this._zCounter;
                const ch = this.getChainById(it.chainId);
                if (ch && !ch.trayDumped) {
                    for (let c = 0; c < ch.childIds.length; c++) {
                        const rider = this.getItemById(ch.childIds[c]);
                        if (rider) rider.z = ++this._zCounter;
                    }
                }
            }
        }
    }

    /** Unified pointer down on playfield (handles Tape Rip, Pull-Out Tray, Anchor Pick & Fever Vacuum!). */
    public onPointerDown(x: number, y: number): boolean {
        if (this.phase !== 'play') return false;
        this.pointerDown = true;
        this.pointerX = x;
        this.pointerY = y;
        this.pointerVelX = 0;
        this.pointerVelY = 0;
        this.swipeActiveForTape = false;
        this._swipeGestureDmg.clear();

        if (this.isFeverActive()) {
            this.draggingItemId = null;
            if (this.goldenPiggy.active && !this.goldenPiggy.caught) {
                if (Math.hypot(x - this.goldenPiggy.x, y - this.goldenPiggy.y) <= this.goldenPiggy.radius + 36) {
                    this._catchGoldenPiggy();
                }
            }
            return true;
        }

        // 0. Check tap on Golden Lucky Piggy Patrol first!
        if (this.goldenPiggy.active && !this.goldenPiggy.caught) {
            if (Math.hypot(x - this.goldenPiggy.x, y - this.goldenPiggy.y) <= this.goldenPiggy.radius + 16) {
                this._catchGoldenPiggy();
                return true;
            }
        }

        // First check if tapping/swiping a Frost Seal or Tape-Sealed Anchor!
        for (let i = 0; i < this.frostSeals.length; i++) {
            const fs = this.frostSeals[i];
            if (fs.shattered) continue;
            const target = this.getItemById(fs.targetItemId);
            if (!target) {
                fs.shattered = true;
                continue;
            }
            if (Math.hypot(x - target.x, y - target.y) <= target.radius * 1.25 + 12) {
                this.swipeActiveForTape = true;
                this._hitFrostSeal(fs, target, 1);
                return true;
            }
        }

        for (let i = 0; i < this.tapeSeals.length; i++) {
            const seal = this.tapeSeals[i];
            if (seal.ripped) continue;
            const target = this.getItemById(seal.targetItemId);
            if (!target) {
                seal.ripped = true;
                continue;
            }
            const dist = Math.hypot(x - target.x, y - target.y);
            if (dist <= target.radius * 1.25 + 10) {
                this.swipeActiveForTape = true;
                this._swipeGestureDmg.set(seal.id, 1);
                this._hitTapeSeal(seal, target, 1);
                return true;
            }
        }

        const picked = this._pickTopItemAt(x, y);
        if (!picked) {
            this.swipeActiveForTape = true; // Allow swiping from empty desk across a tape seal!
            return false;
        }

        // Double check seal on picked item (Tape OR Frost!)
        const fSeal = this.getFrostForItem(picked.id);
        if (fSeal) {
            this.swipeActiveForTape = true;
            this._hitFrostSeal(fSeal, picked, 1);
            return true;
        }
        const seal = this.getTapeForItem(picked.id);
        if (seal) {
            this.swipeActiveForTape = true;
            this._swipeGestureDmg.set(seal.id, 1);
            this._hitTapeSeal(seal, picked, 1);
            return true;
        }

        // Mark onboarding tutorial completed once player interacts with an anchor
        if (picked.isAnchor && !this.profile.tutorialDone) {
            this.profile.tutorialDone = true;
        }

        // GDD §3.1 Unbind rule: grabbing an individual bound child auto-unbinds cleanly!
        if (!picked.isAnchor && picked.chainId !== null) {
            this._unbindChildFromChain(picked);
        }

        this.draggingItemId = picked.id;
        this.dragGrabOffsetX = picked.x - x;
        this.dragGrabOffsetY = picked.y - y;
        picked.vx = 0;
        picked.vy = 0;
        picked.vrot = 0;
        picked.popFlash = 0.25;

        let chainSize = 1;
        if (picked.type === 'wooden_tray' && picked.chainId !== null) {
            const ch = this.getChainById(picked.chainId);
            if (ch && !ch.trayDumped) {
                ch.trayOriginX = picked.x;
                ch.trayOriginY = picked.y;
                chainSize = 1 + ch.childIds.length;
            } else {
                picked.z = ++this._zCounter;
            }
        } else if (picked.isAnchor && picked.chainId !== null) {
            const chain = this.getChainById(picked.chainId);
            if (chain) {
                chainSize = 1 + chain.childIds.length;
                for (let i = 0; i < chain.childIds.length; i++) {
                    const ch = this.getItemById(chain.childIds[i]);
                    if (ch) ch.z = ++this._zCounter - 1;
                }
                picked.z = ++this._zCounter;
            }
        } else {
            picked.z = ++this._zCounter;
        }

        this._applyAvalancheBump(picked.x, picked.y, picked.id, picked.chainId, 1.0);
        this.events.push({
            type: 'pickup',
            x: picked.x,
            y: picked.y,
            isAnchor: picked.isAnchor,
            chainSize,
        });
        return true;
    }

    public onPointerMove(x: number, y: number): void {
        if (this.phase !== 'play') return;
        const dx = x - this.pointerX;
        const dy = y - this.pointerY;
        this.pointerVelX = this.pointerVelX * 0.55 + dx * 28 * 0.45;
        this.pointerVelY = this.pointerVelY * 0.55 + dy * 28 * 0.45;
        this.pointerX = x;
        this.pointerY = y;

        // Desktop crisp hover highlight preview when cursor glides across clutter
        if (!this.pointerDown && this.draggingItemId === null && !this.isFeverActive()) {
            const hov = this._pickTopItemAt(x, y);
            this.hoveredItemId = hov ? hov.id : null;
        } else {
            this.hoveredItemId = null;
        }

        // Swiping briskly across a Masking Tape Seal or Frost Seal rips/shatters it!
        // Standard Tape (hp=2) rips in 1 brisk swipe; Elite X-Cross Heavy Tape (hp=3) strips up to 2 HP per gesture (2 crisp swipes)!
        if (this.pointerDown && this.swipeActiveForTape && this.draggingItemId === null) {
            const moveSpd = Math.hypot(dx, dy);
            if (moveSpd > 6) {
                for (let i = 0; i < this.tapeSeals.length; i++) {
                    const seal = this.tapeSeals[i];
                    if (seal.ripped) continue;
                    const cap = seal.isCross ? 2 : seal.maxHp;
                    const dealt = this._swipeGestureDmg.get(seal.id) ?? 0;
                    if (dealt >= cap) continue;
                    const target = this.getItemById(seal.targetItemId);
                    if (!target) continue;
                    if (Math.hypot(x - target.x, y - target.y) <= target.radius * 1.25 + 14) {
                        const addDmg = Math.min(seal.hp, cap - dealt);
                        this._swipeGestureDmg.set(seal.id, dealt + addDmg);
                        this._hitTapeSeal(seal, target, addDmg);
                    }
                }
                for (let i = 0; i < this.frostSeals.length; i++) {
                    const fs = this.frostSeals[i];
                    if (fs.shattered) continue;
                    const target = this.getItemById(fs.targetItemId);
                    if (!target) continue;
                    if (Math.hypot(x - target.x, y - target.y) <= target.radius * 1.25 + 14) {
                        this._hitFrostSeal(fs, target, fs.hp); // Instant swipe shatter!
                    }
                }
            }
        }
    }

    public onPointerUp(): void {
        this.pointerDown = false;
        this.swipeActiveForTape = false;
        this._swipeGestureDmg.clear();
        if (this.phase !== 'play') {
            this.draggingItemId = null;
            return;
        }
        const dragged = this.getItemById(this.draggingItemId);
        this.draggingItemId = null;

        for (let i = 0; i < this.bins.length; i++) {
            this.bins[i].hoverState = 'none';
        }
        if (!dragged) return;

        // 1. Direct bin drop (with seam-forgiving snap to matching bin!)
        const targetBin = this._findDropBin(dragged.x, dragged.y, this.pointerX, this.pointerY, dragged.category);
        if (targetBin) {
            if (targetBin.category === dragged.category) {
                this._collectDraggedGroup(dragged, targetBin);
            } else {
                targetBin.wrongFlash = 0.55;
                targetBin.bounce = -0.35;
                dragged.y = Math.max(dragged.y, LAYOUT.deskTop + dragged.radius + 14);
                dragged.vy = 480;
                dragged.vx = (this._rng() - 0.5) * 260;
                dragged.vrot = (this._rng() - 0.5) * 9;
                this.events.push({
                    type: 'wrong_bin',
                    x: targetBin.centerX,
                    y: targetBin.centerY,
                    category: targetBin.category,
                });
            }
            return;
        }

        // 2. Smart Flick-to-Bin Trajectory Assist (one-handed upward flick into matching bin!)
        if (dragged.y < 640 && this.pointerVelY < -360) {
            const binY = LAYOUT.binsY + LAYOUT.binsHeight * 0.5;
            const timeToBin = (binY - dragged.y) / Math.min(-1, this.pointerVelY);
            const predictedX = dragged.x + this.pointerVelX * timeToBin * 0.55;
            const matchBin = this.getBin(dragged.category);
            if (predictedX >= matchBin.x - 24 && predictedX <= matchBin.x + matchBin.w + 24) {
                this.events.push({
                    type: 'flick_assist',
                    x: dragged.x,
                    y: dragged.y,
                    category: dragged.category,
                });
                this._collectDraggedGroup(dragged, matchBin);
                return;
            }
        }

        // 3. Released on desk -> smooth toss inertia
        dragged.vx = Math.max(-520, Math.min(520, this.pointerVelX * 0.42));
        dragged.vy = Math.max(-520, Math.min(520, this.pointerVelY * 0.42));
        dragged.vrot = dragged.vx * 0.008;
        if (dragged.y < LAYOUT.deskTop + dragged.radius * 0.6) {
            dragged.y = LAYOUT.deskTop + dragged.radius * 0.6;
            dragged.vy = Math.abs(dragged.vy) * 0.5 + 140;
        }
    }

    private _hitTapeSeal(seal: TapeSeal, target: TidyItem, dmg: number): void {
        if (seal.ripped) return;
        seal.hp -= dmg;
        target.popFlash = 0.25;
        this.timeSinceLastCollectSec = 0;
        this.idleHintItemId = null;
        if (seal.hp <= 0) {
            seal.ripped = true;
            this.score += seal.isCross ? TIDY_RULES.crossTapeRipScore : TIDY_RULES.tapeRipScore;
            if (seal.isCross && !this.isFeverActive()) {
                this.fever = Math.min(TIDY_RULES.feverMax, this.fever + TIDY_RULES.crossTapeFeverGain);
                if (this.fever >= TIDY_RULES.feverMax) {
                    this._activateFever(TIDY_RULES.feverAutoDurationSec, false);
                }
            }
            recordQuestProgress(this.profile, 'obstacles_broken', 1, false, this.dailyDateKey);
            this.events.push({
                type: 'tape_rip',
                x: target.x,
                y: target.y,
                angle: seal.angle,
                isCross: seal.isCross,
            });
        } else {
            this.events.push({
                type: 'tape_damage',
                x: target.x,
                y: target.y,
                isCross: seal.isCross,
            });
        }
    }

    private _hitFrostSeal(seal: FrostSeal, target: TidyItem, dmg: number): void {
        if (seal.shattered) return;
        seal.hp -= dmg;
        target.popFlash = 0.28;
        this.timeSinceLastCollectSec = 0;
        this.idleHintItemId = null;
        if (seal.hp <= 0) {
            seal.shattered = true;
            this.score += TIDY_RULES.frostShatterScore;
            recordQuestProgress(this.profile, 'obstacles_broken', 1, false, this.dailyDateKey);
            this.events.push({
                type: 'frost_shatter',
                x: target.x,
                y: target.y,
            });
        } else {
            this.events.push({
                type: 'frost_damage',
                x: target.x,
                y: target.y,
            });
        }
    }

    private _catchGoldenPiggy(): void {
        if (!this.goldenPiggy.active || this.goldenPiggy.caught) return;
        this.goldenPiggy.caught = true;
        this.goldenPiggy.active = false;
        const bonusCoins = TIDY_RULES.goldenPiggyBonusCoins;
        this.profile.coins += bonusCoins;
        this.hitstopTimer = 0.025;
        this._triggerCompanionJoy('★');
        if (!this.isFeverActive()) {
            this.fever = Math.min(TIDY_RULES.feverMax, this.fever + TIDY_RULES.goldenPiggyBonusFever);
            if (this.fever >= TIDY_RULES.feverMax) {
                this._activateFever(TIDY_RULES.feverAutoDurationSec, false);
            }
        }
        this.events.push({
            type: 'piggy_catch',
            x: this.goldenPiggy.x,
            y: this.goldenPiggy.y,
            coins: bonusCoins,
        });
    }

    /** Activate any of the 6 tactical one-handed props (GDD §3.4 + v4.0 Boosters!). */
    public useProp(kind: PropKind): boolean {
        if (this.phase !== 'play') return false;
        if (this.props[kind] <= 0) return false;

        if (kind === 'xray') {
            this.props.xray--;
            this.xrayTimerSec = TIDY_RULES.xrayDurationSec;
            this.events.push({ type: 'xray_start', durationSec: TIDY_RULES.xrayDurationSec });
            return true;
        }

        if (kind === 'vacuum') {
            if (this.isFeverActive()) return false;
            this.props.vacuum--;
            this._activateFever(TIDY_RULES.feverPropDurationSec, true);
            return true;
        }

        if (kind === 'freeze') {
            this.props.freeze--;
            this.freezeTimerSec = TIDY_RULES.freezeDurationSec;
            this._triggerCompanionJoy('♪');
            this.events.push({ type: 'freeze_start', durationSec: TIDY_RULES.freezeDurationSec });
            return true;
        }

        if (kind === 'sort_storm') {
            if (this.items.length === 0) return false;
            // Pick the remaining category with the highest item count!
            const counts: Record<TidyCategory, number> = { tech: 0, clothing: 0, daily: 0 };
            for (let i = 0; i < this.items.length; i++) counts[this.items[i].category]++;
            let bestCat: TidyCategory = 'tech';
            if (counts.clothing > counts[bestCat]) bestCat = 'clothing';
            if (counts.daily > counts[bestCat]) bestCat = 'daily';
            const picks = this.items.filter((it) => it.category === bestCat).slice(0, TIDY_RULES.sortStormMaxCount);
            if (picks.length === 0) return false;

            this.props.sort_storm--;
            this.draggingItemId = null;
            this._triggerCompanionJoy('★');
            for (let i = 0; i < picks.length; i++) {
                this._breakSealsOnItem(picks[i]);
                this._collectSingleVacuumItem(picks[i], i * 0.055);
            }
            this.hitstopTimer = 0.024;
            this.events.push({ type: 'sort_storm', category: bestCat, count: picks.length });
            return true;
        }

        if (kind === 'magnet_surge') {
            const metalPicks = this.items
                .filter((it) => it.isMetal || it.type === 'magnet')
                .slice(0, 12);
            if (metalPicks.length === 0) return false;

            this.props.magnet_surge--;
            this.draggingItemId = null;
            this._triggerCompanionJoy('★');
            const targets: Array<{ x: number; y: number }> = [];
            for (let i = 0; i < metalPicks.length; i++) {
                const it = metalPicks[i];
                targets.push({ x: it.x, y: it.y });
                this._breakSealsOnItem(it);
                this._collectSingleVacuumItem(it, i * 0.05);
            }
            this.hitstopTimer = 0.026;
            this.events.push({ type: 'magnet_surge', count: metalPicks.length, targets });
            return true;
        }

        if (kind === 'scatter') {
            this.props.scatter--;
            this.draggingItemId = null;
            // Rip all tape seals & shatter all frost seals cleanly during Scatter blast!
            for (let i = 0; i < this.tapeSeals.length; i++) {
                const s = this.tapeSeals[i];
                if (!s.ripped) {
                    const t = this.getItemById(s.targetItemId);
                    s.ripped = true;
                    if (t) this.events.push({ type: 'tape_rip', x: t.x, y: t.y, angle: s.angle, isCross: s.isCross });
                }
            }
            for (let i = 0; i < this.frostSeals.length; i++) {
                const fs = this.frostSeals[i];
                if (!fs.shattered) {
                    const t = this.getItemById(fs.targetItemId);
                    fs.shattered = true;
                    if (t) this.events.push({ type: 'frost_shatter', x: t.x, y: t.y });
                }
            }
            const cx = (LAYOUT.deskLeft + LAYOUT.deskRight) * 0.5;
            const cy = (LAYOUT.deskTop + LAYOUT.deskBottom) * 0.5;
            for (let i = 0; i < this.items.length; i++) {
                const it = this.items[i];
                let dx = it.x - cx;
                let dy = it.y - cy;
                const d = Math.hypot(dx, dy);
                if (d < 8) {
                    const a = this._rng() * Math.PI * 2;
                    dx = Math.cos(a);
                    dy = Math.sin(a);
                } else {
                    dx /= d;
                    dy /= d;
                }
                const power = it.isAnchor ? 240 + this._rng() * 140 : 420 + this._rng() * 260;
                it.vx += dx * power + (this._rng() - 0.5) * 120;
                it.vy += dy * power + (this._rng() - 0.5) * 120;
                it.vrot += (this._rng() - 0.5) * 11;
            }
            this._elevateAnchorsToTop();
            this.events.push({ type: 'scatter', count: this.items.length });
            return true;
        }

        return false;
    }

    public grantPropFromAd(kind: PropKind): void {
        this.props[kind] = (this.props[kind] ?? 0) + 1;
    }

    public applyClutchRevive(): boolean {
        if (this.phase !== 'revive') return false;
        this.reviveUsedThisLevel = true;
        this.timeLeftSec = TIDY_RULES.reviveBonusTimeSec;
        this._lastUrgentWholeSec = TIDY_RULES.urgentThresholdSec + 1;
        this.phase = 'play';
        this._activateFever(TIDY_RULES.reviveVacuumSec, true);
        return true;
    }

    private _recordCampaignFail(): void {
        if (this.mode !== 'campaign') return;
        this.profile.winStreak = 0;
        if (this.profile.lastFailedLevel === this.level) {
            this.profile.consecutiveFailsOnLevel = (this.profile.consecutiveFailsOnLevel ?? 0) + 1;
        } else {
            this.profile.lastFailedLevel = this.level;
            this.profile.consecutiveFailsOnLevel = 1;
        }
    }

    public declineClutchRevive(): void {
        if (this.phase !== 'revive') return;
        this._recordCampaignFail();
        this.phase = 'fail';
        this.events.push({ type: 'fail', remaining: this.items.length });
    }

    public claimDoubleVictoryCoins(): number {
        if (this.phase !== 'victory' || this.doubleClaimedThisLevel) return 0;
        this.doubleClaimedThisLevel = true;
        const extra = this.lastCoinsEarned;
        this.profile.coins += extra;
        this.lastCoinsEarned += extra;
        return extra;
    }

    public togglePause(): void {
        if (this.phase === 'play') {
            this.phase = 'paused';
            this.draggingItemId = null;
            this.pointerDown = false;
        } else if (this.phase === 'paused') {
            this.phase = 'play';
        }
    }

    /** Main fixed-timestep simulation update. */
    public step(dt: number): void {
        if (dt <= 0) return;
        const clampedDt = Math.min(0.05, dt);

        // Micro hit-stop freeze for massive juicy impact moments!
        if (this.hitstopTimer > 0) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedDt);
            return;
        }

        for (let i = 0; i < this.bins.length; i++) {
            const b = this.bins[i];
            if (Math.abs(b.bounce) > 0.002) b.bounce *= Math.exp(-14 * clampedDt);
            else b.bounce = 0;
            if (b.wrongFlash > 0) b.wrongFlash = Math.max(0, b.wrongFlash - clampedDt);
        }

        if (this.phase === 'play' || this.phase === 'victory') {
            this._stepFlyingItems(clampedDt);
        }

        if (this.phase !== 'play') return;

        // 1. Countdown Timer (paused cleanly while Time Freeze booster is active!) & Last-10s Tick Alert
        if (this.freezeTimerSec > 0) {
            this.freezeTimerSec = Math.max(0, this.freezeTimerSec - clampedDt);
        }
        if (this.companionHappyTimer > 0) {
            this.companionHappyTimer = Math.max(0, this.companionHappyTimer - clampedDt);
        }

        // 1b. Golden Lucky Piggy Patrol movement
        if (this.goldenPiggy.active && !this.goldenPiggy.caught) {
            this.goldenPiggy.lifeSec += clampedDt;
            this.goldenPiggy.x += this.goldenPiggy.vx * clampedDt;
            this.goldenPiggy.y += this.goldenPiggy.vy * clampedDt;
            const pad = 54;
            if (this.goldenPiggy.x < LAYOUT.deskLeft + pad) {
                this.goldenPiggy.x = LAYOUT.deskLeft + pad;
                this.goldenPiggy.vx = Math.abs(this.goldenPiggy.vx);
            } else if (this.goldenPiggy.x > LAYOUT.deskRight - pad) {
                this.goldenPiggy.x = LAYOUT.deskRight - pad;
                this.goldenPiggy.vx = -Math.abs(this.goldenPiggy.vx);
            }
            if (this.goldenPiggy.y < LAYOUT.deskTop + pad) {
                this.goldenPiggy.y = LAYOUT.deskTop + pad;
                this.goldenPiggy.vy = Math.abs(this.goldenPiggy.vy);
            } else if (this.goldenPiggy.y > LAYOUT.deskBottom - pad - 40) {
                this.goldenPiggy.y = LAYOUT.deskBottom - pad - 40;
                this.goldenPiggy.vy = -Math.abs(this.goldenPiggy.vy);
            }
            if (this.goldenPiggy.lifeSec >= this.goldenPiggy.maxLifeSec) {
                this.goldenPiggy.active = false;
            }
        }

        if (this.items.length > 0 && this.freezeTimerSec <= 0) {
            this.timeLeftSec = Math.max(0, this.timeLeftSec - clampedDt);
            if (this.timeLeftSec <= TIDY_RULES.urgentThresholdSec && this.timeLeftSec > 0) {
                const whole = Math.ceil(this.timeLeftSec);
                if (whole < this._lastUrgentWholeSec) {
                    this._lastUrgentWholeSec = whole;
                    this.events.push({ type: 'urgent_tick', secLeft: whole });
                }
            }
            if (this.timeLeftSec <= 0) {
                this.draggingItemId = null;
                this.pointerDown = false;
                if (!this.reviveUsedThisLevel && this.items.length <= TIDY_RULES.reviveMaxRemaining) {
                    this.phase = 'revive';
                    this.events.push({ type: 'clutch_revive', remaining: this.items.length });
                } else {
                    this._recordCampaignFail();
                    this.phase = 'fail';
                    this.events.push({ type: 'fail', remaining: this.items.length });
                }
                return;
            }
        }

        // 2. Combo Decay Timer (3.2s + Teacup Bunny bonus, slowed 50% during Time Freeze!)
        if (this.combo > 0) {
            const decayMult = this.freezeTimerSec > 0 ? 0.5 : 1.0;
            this.comboTimerSec -= clampedDt * decayMult;
            if (this.comboTimerSec <= 0) {
                this.combo = 0;
                this.comboTimerSec = 0;
            }
        }

        // 3. X-Ray Timer (5.0s), Level Intro Ribbon Timer & Anti-Stuck Idle Hint Pulse (4.5s)
        if (this.xrayTimerSec > 0) {
            this.xrayTimerSec = Math.max(0, this.xrayTimerSec - clampedDt);
        }
        if (this.levelIntroTimer > 0) {
            this.levelIntroTimer = Math.max(0, this.levelIntroTimer - clampedDt);
        }
        if (this.items.length > 0 && !this.isFeverActive() && this.draggingItemId === null) {
            this.timeSinceLastCollectSec += clampedDt;
            if (this.timeSinceLastCollectSec >= TIDY_RULES.idleHintDelaySec) {
                if (this.idleHintItemId === null || !this.getItemById(this.idleHintItemId)) {
                    this.idleHintItemId = this._pickBestIdleHintItemId();
                }
            }
        } else if (this.draggingItemId !== null || this.isFeverActive()) {
            this.idleHintItemId = null;
        }

        // 4. Fever Vacuum Mode Timer & Interactive Suction
        if (this.feverTimerSec > 0) {
            this.feverTimerSec = Math.max(0, this.feverTimerSec - clampedDt);
            this.fever = (this.feverTimerSec / Math.max(0.1, this.feverDurationSec)) * TIDY_RULES.feverMax;
            if (this.pointerDown) {
                this._stepVacuumSuction(clampedDt);
            }
            if (this.feverTimerSec <= 0) {
                this.fever = 0;
                this.events.push({ type: 'fever_end' });
            }
        }

        // Reset magnetic tremble hints before checking active magnet
        for (let i = 0; i < this.items.length; i++) {
            this.items[i].magnetTremble = 0;
        }

        // 5. Dragged Item Tracking + Magnet Snowballing + Pull-Out Tray Avalanche + Bin Hover
        const dragged = this.getItemById(this.draggingItemId);
        if (dragged && !this.isFeverActive()) {
            const targetX = this.pointerX + this.dragGrabOffsetX;
            const targetY = this.pointerY + this.dragGrabOffsetY;
            const follow = 1 - Math.exp(-28 * clampedDt);
            const prevX = dragged.x;
            const prevY = dragged.y;
            dragged.x += (targetX - dragged.x) * follow;
            dragged.y += (targetY - dragged.y) * follow;
            dragged.vx = (dragged.x - prevX) / Math.max(0.004, clampedDt);
            dragged.vy = (dragged.y - prevY) / Math.max(0.004, clampedDt);
            dragged.scale += (dragged.baseScale * 1.12 - dragged.scale) * Math.min(1, clampedDt * 18);

            if (dragged.type === 'magnet') {
                this._stepMagnetAttraction(dragged);
            } else if (dragged.type === 'wooden_tray') {
                this._stepWoodenTrayPull(dragged);
            }

            const hovBin = this._findDropBin(dragged.x, dragged.y, this.pointerX, this.pointerY, dragged.category);
            for (let i = 0; i < this.bins.length; i++) {
                const b = this.bins[i];
                if (hovBin && hovBin.category === b.category) {
                    b.hoverState = b.category === dragged.category ? 'valid' : 'invalid';
                } else {
                    b.hoverState = 'none';
                }
            }
        } else {
            for (let i = 0; i < this.bins.length; i++) {
                this.bins[i].hoverState = 'none';
            }
        }

        // 6. Spring-Damped Chain Following & Clothesline Sock Swing
        this._stepChains(clampedDt);

        // 7. Loose Item Velocity Integration, Friction & Desk Containment
        const friction = Math.exp(-7.2 * clampedDt);
        const rotFriction = Math.exp(-6.5 * clampedDt);
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (it.popFlash > 0) it.popFlash = Math.max(0, it.popFlash - clampedDt);
            if (it.id === this.draggingItemId) continue;

            it.scale += (it.baseScale - it.scale) * Math.min(1, clampedDt * 14);
            if (!it.isAnchor && it.chainId !== null) continue;

            it.x += it.vx * clampedDt;
            it.y += it.vy * clampedDt;
            it.rot += it.vrot * clampedDt;
            it.vx *= friction;
            it.vy *= friction;
            it.vrot *= rotFriction;

            if (Math.abs(it.vx) < 2) it.vx = 0;
            if (Math.abs(it.vy) < 2) it.vy = 0;
            if (Math.abs(it.vrot) < 0.02) it.vrot = 0;

            const pad = Math.max(24, it.radius * 0.72);
            if (it.x < LAYOUT.deskLeft + pad) {
                it.x = LAYOUT.deskLeft + pad;
                it.vx = Math.abs(it.vx) * 0.45;
            } else if (it.x > LAYOUT.deskRight - pad) {
                it.x = LAYOUT.deskRight - pad;
                it.vx = -Math.abs(it.vx) * 0.45;
            }
            if (it.y < LAYOUT.deskTop + pad) {
                it.y = LAYOUT.deskTop + pad;
                it.vy = Math.abs(it.vy) * 0.45;
            } else if (it.y > LAYOUT.deskBottom - pad) {
                it.y = LAYOUT.deskBottom - pad;
                it.vy = -Math.abs(it.vy) * 0.45;
            }
        }

        // 8. Check Victory Condition
        if (this.items.length === 0 && this.flyingItems.length === 0) {
            this._triggerVictory();
        }
    }

    /** v1.1 Pull-Out Wooden Tray: swift slide dumps riding items into a gravity-avalanche cascade! */
    private _stepWoodenTrayPull(tray: TidyItem): void {
        const ch = this.getChainById(tray.chainId);
        if (!ch || ch.trayDumped || ch.childIds.length === 0) return;

        const movedDist = Math.hypot(tray.x - ch.trayOriginX, tray.y - ch.trayOriginY);
        const speed = Math.hypot(tray.vx, tray.vy);
        if (movedDist >= TIDY_RULES.trayAvalancheDist || speed >= TIDY_RULES.trayAvalancheSpeed) {
            ch.trayDumped = true;
            const dumpCount = ch.childIds.length;
            const pullDx = tray.x - ch.trayOriginX;
            const pullDy = tray.y - ch.trayOriginY;
            const pullLen = Math.max(1, Math.hypot(pullDx, pullDy));
            const revX = -pullDx / pullLen;
            const revY = -pullDy / pullLen;

            for (let i = 0; i < ch.childIds.length; i++) {
                const rider = this.getItemById(ch.childIds[i]);
                if (!rider) continue;
                rider.chainId = null;
                rider.offsetX = 0;
                rider.offsetY = 0;
                const spreadAngle = Math.atan2(revY, revX) + (i - (dumpCount - 1) * 0.5) * 0.72;
                const burst = 240 + this._rng() * 190;
                rider.vx = Math.cos(spreadAngle) * burst;
                rider.vy = Math.sin(spreadAngle) * burst;
                rider.vrot = (this._rng() - 0.5) * 11;
                rider.popFlash = 0.35;
            }
            ch.childIds.length = 0;
            tray.z = ++this._zCounter;
            this.score += TIDY_RULES.trayAvalancheScore;
            if (!this.isFeverActive()) {
                this.fever = Math.min(TIDY_RULES.feverMax, this.fever + TIDY_RULES.trayAvalancheFever);
                if (this.fever >= TIDY_RULES.feverMax) {
                    this._activateFever(TIDY_RULES.feverAutoDurationSec, false);
                }
            }
            this.hitstopTimer = 0.026;
            this.events.push({
                type: 'tray_avalanche',
                x: ch.trayOriginX,
                y: ch.trayOriginY,
                count: dumpCount,
            });
        }
    }

    private _stepChains(dt: number): void {
        for (let ci = 0; ci < this.chains.length; ci++) {
            const ch = this.chains[ci];
            const anchor = this.getItemById(ch.anchorId);
            if (!anchor) continue;
            const anchorDragged = anchor.id === this.draggingItemId;

            if (ch.type === 'wooden_tray') {
                if (ch.trayDumped) continue;
                // Riding items gently ride with slow nudges before the avalanche triggers
                for (let k = 0; k < ch.childIds.length; k++) {
                    const rider = this.getItemById(ch.childIds[k]);
                    if (!rider) continue;
                    const tx = anchor.x + rider.offsetX;
                    const ty = anchor.y + rider.offsetY;
                    rider.x += (tx - rider.x) * Math.min(1, dt * 10);
                    rider.y += (ty - rider.y) * Math.min(1, dt * 10);
                }
                continue;
            }

            for (let k = 0; k < ch.childIds.length; k++) {
                const child = this.getItemById(ch.childIds[k]);
                if (!child) continue;

                const targetX = anchor.x + child.offsetX;
                const targetY = anchor.y + child.offsetY;
                const stiffness =
                    ch.type === 'magnet'
                        ? 320
                        : ch.type === 'ribbon_bundle'
                          ? 275
                          : ch.type === 'clothesline'
                            ? Math.max(95, 175 - k * 18)
                            : Math.max(105, 185 - k * 16);
                const damping = ch.type === 'magnet' || ch.type === 'ribbon_bundle' ? 21 : 14.5;

                const ax = (targetX - child.x) * stiffness - child.vx * damping;
                const ay = (targetY - child.y) * stiffness - child.vy * damping;
                child.vx += ax * dt;
                child.vy += ay * dt;
                child.x += child.vx * dt;
                child.y += child.vy * dt;

                if (!anchorDragged) {
                    const pad = 26;
                    child.x = Math.max(LAYOUT.deskLeft + pad, Math.min(LAYOUT.deskRight - pad, child.x));
                    child.y = Math.max(LAYOUT.deskTop + pad, Math.min(LAYOUT.deskBottom - pad, child.y));
                }

                if (ch.type === 'clothesline') {
                    const desiredSway = Math.max(-0.82, Math.min(0.82, -child.vx * 0.0016));
                    const swayAcc = (desiredSway - child.swayAngle) * 75 - child.swayVel * 9;
                    child.swayVel += swayAcc * dt;
                    child.swayAngle += child.swayVel * dt;
                    child.rot = child.swayAngle;
                } else if (ch.type === 'power_strip') {
                    const toAnchorAngle = Math.atan2(anchor.y - child.y, anchor.x - child.x) + Math.PI * 0.5;
                    const diff = Math.atan2(Math.sin(toAnchorAngle - child.rot), Math.cos(toAnchorAngle - child.rot));
                    child.rot += diff * Math.min(1, dt * 8);
                } else {
                    child.rot += child.vrot * dt;
                    child.vrot *= Math.exp(-8 * dt);
                }
            }
        }
    }

    /** GDD §3.1 Dynamic Magnet Attraction (75px logical) + Magnetic Tremble Anticipation! */
    private _stepMagnetAttraction(magnet: TidyItem): void {
        let chain = this.getChainById(magnet.chainId);
        if (!chain) {
            chain = {
                id: this._nextId++,
                type: 'magnet',
                anchorId: magnet.id,
                childIds: [],
                cordColor: '#FACC15',
                trayOriginX: magnet.x,
                trayOriginY: magnet.y,
                trayDumped: false,
            };
            magnet.chainId = chain.id;
            this.chains.push(chain);
        }

        const overdriveMult = this.blueprint.eventKind === 'magnet_overdrive' ? 1.35 : 1.0;
        const attractR = TIDY_RULES.magnetAttractRadius * overdriveMult;
        const trembleR = TIDY_RULES.magnetTrembleRadius * (overdriveMult > 1 ? 1.3 : 1.0);
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (!it.isMetal || it.chainId !== null || it.id === magnet.id) continue;
            const dx = it.x - magnet.x;
            const dy = it.y - magnet.y;
            const dist = Math.hypot(dx, dy);
            if (dist <= attractR) {
                const slot = this._computeMagnetSlotOffset(chain.childIds.length);
                it.chainId = chain.id;
                it.offsetX = slot.ox;
                it.offsetY = slot.oy;
                it.slotIndex = chain.childIds.length;
                it.z = magnet.z - 1;
                it.popFlash = 0.42;
                chain.childIds.push(it.id);
                this.events.push({
                    type: 'magnet_snap',
                    ax: magnet.x,
                    ay: magnet.y,
                    ix: it.x,
                    iy: it.y,
                    chainSize: 1 + chain.childIds.length,
                });
            } else if (dist <= trembleR) {
                it.magnetTremble = Math.max(0, 1 - (dist - attractR) / Math.max(1, trembleR - attractR));
            }
        }
    }

    /** GDD §3.2 Fever Vacuum Mode: pulls items within 96px logical & rips Tape Seals cleanly! */
    private _stepVacuumSuction(dt: number): void {
        const pullR = TIDY_RULES.vacuumSuctionRadius;
        const collectR = TIDY_RULES.vacuumCollectRadius;
        const toCollect: TidyItem[] = [];

        // Vacuum instantly rips nearby tape seals, shatters frost seals & catches Golden Piggy!
        if (this.goldenPiggy.active && !this.goldenPiggy.caught) {
            if (Math.hypot(this.pointerX - this.goldenPiggy.x, this.pointerY - this.goldenPiggy.y) <= pullR) {
                this._catchGoldenPiggy();
            }
        }
        for (let i = 0; i < this.tapeSeals.length; i++) {
            const s = this.tapeSeals[i];
            if (s.ripped) continue;
            const t = this.getItemById(s.targetItemId);
            if (t && Math.hypot(this.pointerX - t.x, this.pointerY - t.y) <= pullR) {
                this._hitTapeSeal(s, t, s.hp);
            }
        }
        for (let i = 0; i < this.frostSeals.length; i++) {
            const fs = this.frostSeals[i];
            if (fs.shattered) continue;
            const t = this.getItemById(fs.targetItemId);
            if (t && Math.hypot(this.pointerX - t.x, this.pointerY - t.y) <= pullR) {
                this._hitFrostSeal(fs, t, fs.hp);
            }
        }

        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            const dx = this.pointerX - it.x;
            const dy = this.pointerY - it.y;
            const dist = Math.hypot(dx, dy);
            if (dist > pullR) continue;

            if (!it.isAnchor && it.chainId !== null) {
                this._unbindChildFromChain(it, true);
            }
            const nx = dist > 1 ? dx / dist : 0;
            const ny = dist > 1 ? dy / dist : 0;
            const pullStrength = 1480 * (1.28 - (dist / pullR) * 0.55);
            it.vx += (nx * pullStrength - ny * 260) * dt;
            it.vy += (ny * pullStrength + nx * 260) * dt;
            it.x += it.vx * dt * 0.72;
            it.y += it.vy * dt * 0.72;
            it.vrot += 14 * dt;
            it.scale = Math.max(0.68, 1 - (1 - dist / pullR) * 0.28);

            if (dist < collectR) {
                toCollect.push(it);
            }
        }

        for (let i = 0; i < toCollect.length; i++) {
            this._collectSingleVacuumItem(toCollect[i], i * 0.045);
        }
    }

    private _breakSealsOnItem(item: TidyItem): void {
        const tape = this.getTapeForItem(item.id);
        if (tape) {
            tape.ripped = true;
            this.events.push({ type: 'tape_rip', x: item.x, y: item.y, angle: tape.angle, isCross: tape.isCross });
        }
        const frost = this.getFrostForItem(item.id);
        if (frost) {
            frost.shattered = true;
            this.events.push({ type: 'frost_shatter', x: item.x, y: item.y });
        }
    }

    private _recordCodexItem(type: TidyItemType): void {
        this.profile.codexCounts[type] = (this.profile.codexCounts[type] ?? 0) + 1;
        this.profile.totalItemsTidied++;
    }

    private _bumpComboAndScore(): { combo: number; score: number } {
        this.timeSinceLastCollectSec = 0;
        this.idleHintItemId = null;
        this.combo++;
        if (this.combo > this.maxComboRun) this.maxComboRun = this.combo;
        recordQuestProgress(this.profile, 'max_combo', this.combo, true, this.dailyDateKey);
        const perks = getActiveCompanionPerks(this.profile);
        this.comboTimerSec = TIDY_RULES.comboDecaySec + perks.comboDecayBonusSec;
        const pts = computeItemScore(this.combo);
        this.score += pts;
        const tier = getComboTierBanner(this.combo);
        if (tier) {
            this.events.push({ type: 'combo_tier', label: tier.label, color: tier.color, combo: this.combo });
        }
        return { combo: this.combo, score: pts };
    }

    private _checkSpecialCollectedItem(item: TidyItem): void {
        if (item.type === 'alarm_clock') {
            const bonus = TIDY_RULES.alarmClockBonusSec;
            this.timeLeftSec = Math.min(this.maxTimeSec + bonus, this.timeLeftSec + bonus);
            this._triggerCompanionJoy('♪');
            this.events.push({ type: 'alarm_bonus', x: item.x, y: item.y, bonusSec: bonus });
        }
    }

    private _collectSingleVacuumItem(item: TidyItem, delaySec: number): void {
        if (item.isAnchor && item.chainId !== null) {
            this._dissolveChainReleaseChildren(item.chainId);
        } else if (item.chainId !== null) {
            this._unbindChildFromChain(item, true);
        }
        const idx = this.items.indexOf(item);
        if (idx < 0) return;
        this.items.splice(idx, 1);

        this._recordCodexItem(item.type);
        this._checkSpecialCollectedItem(item);
        const { combo, score } = this._bumpComboAndScore();
        const bin = this.getBin(item.category);
        this.flyingItems.push({
            item,
            startX: item.x,
            startY: item.y,
            targetX: bin.centerX,
            targetY: bin.centerY,
            category: item.category,
            delaySec,
            elapsedSec: 0,
            durSec: TIDY_RULES.flyDurationSec * 0.88,
            scoreAwarded: score,
            comboAtCollect: combo,
            popTriggered: false,
            landed: false,
        });
    }

    private _collectDraggedGroup(anchorOrSingle: TidyItem, bin: BinState): void {
        const group: TidyItem[] = [anchorOrSingle];
        let chainToRemove: TidyChain | undefined;

        if (anchorOrSingle.isAnchor && anchorOrSingle.chainId !== null) {
            chainToRemove = this.getChainById(anchorOrSingle.chainId);
            if (chainToRemove) {
                if (chainToRemove.type === 'wooden_tray') {
                    // If player drags an undumped tray directly into bin, spill its non-matching riders gently onto desk!
                    for (let i = 0; i < chainToRemove.childIds.length; i++) {
                        const rider = this.getItemById(chainToRemove.childIds[i]);
                        if (rider) {
                            rider.chainId = null;
                            rider.vx = (this._rng() - 0.5) * 280;
                            rider.vy = 220 + this._rng() * 140;
                        }
                    }
                } else {
                    for (let i = 0; i < chainToRemove.childIds.length; i++) {
                        const ch = this.getItemById(chainToRemove.childIds[i]);
                        if (ch) group.push(ch);
                    }
                }
            }
        }

        const idSet = new Set(group.map((g) => g.id));
        this.items = this.items.filter((it) => !idSet.has(it.id));
        if (chainToRemove) {
            this.chains = this.chains.filter((c) => c.id !== chainToRemove!.id);
        }

        this._applyAvalancheBump(anchorOrSingle.x, anchorOrSingle.y, -1, null, 0.85);

        const burstN = group.length;
        if (burstN >= 2) {
            recordQuestProgress(this.profile, 'chains_pulled', 1, false, this.dailyDateKey);
        }
        if (burstN >= 3) {
            this._triggerCompanionJoy('♥');
        }
        if (burstN >= 4) {
            this.hitstopTimer = 0.028;
        }
        for (let i = 0; i < group.length; i++) {
            const it = group[i];
            this._recordCodexItem(it.type);
            this._checkSpecialCollectedItem(it);
            const { combo, score } = this._bumpComboAndScore();

            this.flyingItems.push({
                item: it,
                startX: it.x,
                startY: it.y,
                targetX: bin.centerX + (i === 0 ? 0 : (i % 2 === 0 ? 1 : -1) * 14),
                targetY: bin.centerY,
                category: it.category,
                delaySec: i * TIDY_RULES.chainStaggerSec,
                elapsedSec: 0,
                durSec: TIDY_RULES.flyDurationSec,
                scoreAwarded: score,
                comboAtCollect: combo,
                popTriggered: false,
                landed: false,
            });
        }

        // v7.0 Skill-Expression Flow Bonus: Mega Magnet Snowball (>= 6 items in one haul!) awards +2s!
        if (
            chainToRemove?.type === 'magnet' &&
            burstN >= TIDY_RULES.megaMagnetThreshold &&
            this.items.length > 0
        ) {
            const bonusSec = TIDY_RULES.megaMagnetBonusSec;
            this.timeLeftSec = Math.min(this.maxTimeSec + 10, this.timeLeftSec + bonusSec);
            this.events.push({
                type: 'flow_time_bonus',
                x: bin.centerX,
                y: bin.centerY,
                bonusSec,
                reason: 'mega_magnet',
            });
        }

        // Final-clear excitement bonus when the very last item(s) are swept in a multi-chain or Fever!
        if (this.items.length === 0 && (burstN >= 2 || this.isFeverActive())) {
            this.score += 200;
        }

        if (!this.isFeverActive()) {
            const perks = getActiveCompanionPerks(this.profile);
            const isRibbonBonus = chainToRemove?.type === 'ribbon_bundle' ? 1.25 : 1.0;
            const chainMult = burstN >= 2 ? perks.chainFeverMult * isRibbonBonus : 1.0;
            const gain = Math.round(computeFeverGain(burstN) * chainMult);
            this.fever = Math.min(TIDY_RULES.feverMax, this.fever + gain);
            if (this.fever >= TIDY_RULES.feverMax) {
                this._activateFever(TIDY_RULES.feverAutoDurationSec, false);
            }
        }
    }

    private _stepFlyingItems(dt: number): void {
        for (let i = this.flyingItems.length - 1; i >= 0; i--) {
            const f = this.flyingItems[i];
            if (f.delaySec > 0) {
                f.delaySec -= dt;
                continue;
            }
            if (!f.popTriggered) {
                f.popTriggered = true;
                this.events.push({
                    type: 'collect_pop',
                    x: f.startX,
                    y: f.startY,
                    category: f.category,
                    combo: f.comboAtCollect,
                    score: f.scoreAwarded,
                    chainBurst: this.flyingItems.length,
                });
            }
            f.elapsedSec += dt;
            const t = Math.min(1, f.elapsedSec / Math.max(0.01, f.durSec));
            const ease = 1 - Math.pow(1 - t, 3);
            f.item.x = f.startX + (f.targetX - f.startX) * ease;
            f.item.y = f.startY + (f.targetY - f.startY) * ease - Math.sin(ease * Math.PI) * TIDY_RULES.flyLiftHeight;
            f.item.scale = 1 - (1 - TIDY_RULES.flyEndScale) * ease;
            f.item.rot += dt * 7;

            if (t >= 1) {
                f.landed = true;
                const bin = this.getBin(f.category);
                bin.collectedCount++;
                bin.bounce = 0.30;
                bin.recentItems.push({ type: f.item.type, colorPrimary: f.item.colorPrimary });
                if (bin.recentItems.length > 4) bin.recentItems.shift();
                this.events.push({
                    type: 'bin_land',
                    x: bin.centerX,
                    y: bin.centerY,
                    category: f.category,
                });
                if (!bin.clearedAwarded && bin.totalCount > 0 && bin.collectedCount >= bin.totalCount) {
                    bin.clearedAwarded = true;
                    bin.bounce = 0.50;
                    const perks = getActiveCompanionPerks(this.profile);
                    const isRushHit = this.rushOrderActive && this.rushOrderCat === f.category;
                    if (this.rushOrderActive) {
                        this.rushOrderActive = false;
                        if (isRushHit) this.rushOrderCompleted = true;
                    }
                    const bonusScore =
                        TIDY_RULES.binClearBonusScore +
                        (perks.binClearBonusCoins > 0 ? 100 : 0) +
                        (isRushHit ? TIDY_RULES.rushOrderBonusScore : 0);
                    const bonusCoins = perks.binClearBonusCoins;
                    this.score += bonusScore;
                    if (bonusCoins > 0) this.profile.coins += bonusCoins;
                    recordQuestProgress(this.profile, 'bins_cleared', 1, false, this.dailyDateKey);
                    this._triggerCompanionJoy(isRushHit ? '★' : '♪');
                    if (isRushHit && this.items.length > 0) {
                        const rSec = TIDY_RULES.rushOrderBonusSec;
                        this.timeLeftSec = Math.min(this.maxTimeSec + 12, this.timeLeftSec + rSec);
                        this.events.push({
                            type: 'rush_order_complete',
                            x: bin.centerX,
                            y: bin.centerY,
                            category: f.category,
                            bonusSec: rSec,
                            bonusScore: TIDY_RULES.rushOrderBonusScore,
                        });
                    } else if (
                        this.items.length > 0 &&
                        (this.blueprint.difficultyTier === 'hard' ||
                            this.blueprint.difficultyTier === 'elite' ||
                            this.mode === 'daily')
                    ) {
                        const fSec = TIDY_RULES.binClearTimeBonusSec;
                        this.timeLeftSec = Math.min(this.maxTimeSec + 10, this.timeLeftSec + fSec);
                        this.events.push({
                            type: 'flow_time_bonus',
                            x: bin.centerX,
                            y: bin.centerY,
                            bonusSec: fSec,
                            reason: 'bin_clear',
                        });
                    }
                    if (!this.isFeverActive() && this.items.length > 0) {
                        const extraFever = TIDY_RULES.binClearFeverGain + (isRushHit ? TIDY_RULES.rushOrderBonusFever : 0);
                        this.fever = Math.min(TIDY_RULES.feverMax, this.fever + extraFever);
                        if (this.fever >= TIDY_RULES.feverMax) {
                            this._activateFever(TIDY_RULES.feverAutoDurationSec, false);
                        }
                    }
                    this.events.push({
                        type: 'bin_cleared',
                        x: bin.centerX,
                        y: bin.centerY,
                        category: f.category,
                        bonusScore,
                        bonusCoins,
                    });
                }
                this.flyingItems.splice(i, 1);
            }
        }
    }

    private _activateFever(durationSec: number, fromProp: boolean): void {
        this.feverDurationSec = durationSec;
        this.feverTimerSec = durationSec;
        this.fever = TIDY_RULES.feverMax;
        this.draggingItemId = null;
        this.hitstopTimer = 0.030;
        recordQuestProgress(this.profile, 'fever_triggers', 1, false, this.dailyDateKey);
        this._triggerCompanionJoy('★');
        this.events.push({ type: 'fever_start', durationSec, fromProp });
    }

    private _applyAvalancheBump(
        cx: number,
        cy: number,
        excludeId: number,
        excludeChainId: number | null,
        strengthMult: number
    ): void {
        const bumpRadius =
            TIDY_RULES.avalancheMinRadius +
            this._rng() * (TIDY_RULES.avalancheMaxRadius - TIDY_RULES.avalancheMinRadius);
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (it.id === excludeId) continue;
            if (excludeChainId !== null && it.chainId === excludeChainId) continue;
            const dx = it.x - cx;
            const dy = it.y - cy;
            const dist = Math.hypot(dx, dy);
            if (dist > 0.5 && dist <= bumpRadius) {
                const falloff = 1 - dist / bumpRadius;
                const push = (165 + falloff * 240) * strengthMult;
                it.vx += (dx / dist) * push;
                it.vy += (dy / dist) * push;
                it.vrot += (this._rng() - 0.5) * 6.5 * (0.4 + falloff);
            }
        }
    }

    private _unbindChildFromChain(child: TidyItem, silent = false): void {
        if (child.chainId === null) return;
        const chain = this.getChainById(child.chainId);
        if (chain) {
            const idx = chain.childIds.indexOf(child.id);
            if (idx >= 0) chain.childIds.splice(idx, 1);
        }
        child.chainId = null;
        child.offsetX = 0;
        child.offsetY = 0;
        if (!silent) {
            this.events.push({ type: 'unbind', x: child.x, y: child.y });
        }
    }

    private _dissolveChainReleaseChildren(chainId: number): void {
        const chain = this.getChainById(chainId);
        if (!chain) return;
        for (let i = 0; i < chain.childIds.length; i++) {
            const ch = this.getItemById(chain.childIds[i]);
            if (ch) {
                ch.chainId = null;
                ch.offsetX = 0;
                ch.offsetY = 0;
            }
        }
        this.chains = this.chains.filter((c) => c.id !== chainId);
    }

    private _pickTopItemAt(x: number, y: number): TidyItem | null {
        let best: TidyItem | null = null;
        let bestScore = -Infinity;
        let topAnchorCandidate: TidyItem | null = null;
        let topAnchorScore = -Infinity;

        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            const hitR = it.radius * 1.18 + 6;
            const dx = x - it.x;
            const dy = y - it.y;
            const dSq = dx * dx + dy * dy;
            if (dSq <= hitR * hitR) {
                // Allow grabbing the wooden tray cleanly by its outer handle edges even while riders sit in center!
                const isTrayHandleGrab =
                    it.type === 'wooden_tray' && Math.abs(dx) >= it.radius * 0.45 && Math.abs(dy) <= it.radius * 0.72;
                const score =
                    it.z +
                    (isTrayHandleGrab ? 5000 : it.isAnchor && dSq <= it.radius * it.radius ? 4.0 : 0);
                if (score > bestScore) {
                    bestScore = score;
                    best = it;
                }
                // Track direct center hit on an unsealed anchor for smart anti-misclick assist!
                if (
                    it.isAnchor &&
                    it.type !== 'wooden_tray' &&
                    dSq <= it.radius * it.radius * 0.76 &&
                    !this.getTapeForItem(it.id) &&
                    !this.getFrostForItem(it.id) &&
                    it.z > topAnchorScore
                ) {
                    topAnchorScore = it.z;
                    topAnchorCandidate = it;
                }
            }
        }

        // Smart Anti-Misclick Assist: if player clicked directly on an anchor's center and only a tiny
        // peripheral clutter piece (< 38px radius, center > 24px away) grazed the cursor, favor the anchor!
        if (
            best &&
            topAnchorCandidate &&
            !best.isAnchor &&
            best.radius < 38 &&
            Math.hypot(x - best.x, y - best.y) > 24 &&
            best.z - topAnchorCandidate.z < 28
        ) {
            return topAnchorCandidate;
        }
        return best;
    }

    /** Picks highest-value visible target when player pauses >= 4.5s so nobody ever stalls hunting clutter! */
    private _pickBestIdleHintItemId(): number | null {
        if (this.items.length === 0) return null;
        // 1. Prefer an unsealed chain anchor (prioritizing active Rush Order category!)
        let bestAnchor: TidyItem | null = null;
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (!it.isAnchor) continue;
            if (this.getTapeForItem(it.id) || this.getFrostForItem(it.id)) continue;
            if (!bestAnchor) {
                bestAnchor = it;
            } else if (
                this.rushOrderActive &&
                it.category === this.rushOrderCat &&
                bestAnchor.category !== this.rushOrderCat
            ) {
                bestAnchor = it;
            } else if (it.z > bestAnchor.z && (it.category === bestAnchor.category || !this.rushOrderActive)) {
                bestAnchor = it;
            }
        }
        if (bestAnchor) return bestAnchor.id;

        // 2. Otherwise highlight the top-most sealed anchor so player sees which tape/frost to rip!
        let bestSealed: TidyItem | null = null;
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (this.getTapeForItem(it.id) || this.getFrostForItem(it.id)) {
                if (!bestSealed || it.z > bestSealed.z) bestSealed = it;
            }
        }
        if (bestSealed) return bestSealed.id;

        // 3. Otherwise highlight an item matching active Rush Order or top remaining item!
        if (this.rushOrderActive && this.rushOrderCat) {
            const rushIt = this.items.find((it) => it.category === this.rushOrderCat);
            if (rushIt) return rushIt.id;
        }
        let top = this.items[0];
        for (let i = 1; i < this.items.length; i++) {
            if (this.items[i].z > top.z) top = this.items[i];
        }
        return top.id;
    }

    /** Context-aware post-fail diagnostic coaching tip tailored to what actually slowed the player down! */
    public getFailDiagnosticTip(): string {
        const unrippedTapes = this.tapeSeals.filter((s) => !s.ripped).length;
        const unshatteredFrost = this.frostSeals.filter((s) => !s.shattered).length;
        const sealsLeft = unrippedTapes + unshatteredFrost;
        if (sealsLeft > 0) {
            return `还有 ${sealsLeft} 处胶带/霜冻未破，开局快划或点「震散」一键破障!`;
        }
        const anchorsLeft = this.getRemainingAnchorCount();
        if (anchorsLeft > 0) {
            return `桌面上还剩 ${anchorsLeft} 个关键件未抽，优先拉排插/磁铁极速攒狂热!`;
        }
        if (this.rushOrderActive && this.rushOrderCat) {
            const catName = CATEGORIES.find((c) => c.id === this.rushOrderCat)?.nameZh ?? '急单筐';
            return `优先清空顶部「${catName}」急单，可直接白嫖 +5 秒加时与狂热!`;
        }
        return '技巧：把磁铁沿桌面横扫吸满 6 件金属，可触发 +2s 磁吸狂潮奖励!';
    }

    /** 0..1 completion progress for Fail Modal progress bar! */
    public getCompletionRatio(): number {
        if (this.initialItemCount <= 0) return 0;
        const done = Math.max(0, this.initialItemCount - this.items.length);
        return Math.max(0, Math.min(1, done / this.initialItemCount));
    }

    private _findDropBin(
        itemX: number,
        itemY: number,
        ptrX: number,
        ptrY: number,
        preferredCategory?: TidyCategory
    ): BinState | null {
        const dropZoneBottom = LAYOUT.binsY + LAYOUT.binsHeight + 28;
        const checkY = Math.min(itemY, ptrY);
        if (checkY > dropZoneBottom) return null;
        const checkX = ptrY <= dropZoneBottom ? ptrX : itemX;

        // v7.0 Seam-Forgiving Magnetic Snap: if dragging right on the 18px border between two bins,
        // snap cleanly into the adjacent matching bin instead of punishing a fast flick!
        if (preferredCategory) {
            const prefBin = this.getBin(preferredCategory);
            if (checkX >= prefBin.x - 18 && checkX <= prefBin.x + prefBin.w + 18) {
                return prefBin;
            }
        }

        for (let i = 0; i < this.bins.length; i++) {
            const b = this.bins[i];
            if (checkX >= b.x - 8 && checkX <= b.x + b.w + 8) {
                return b;
            }
        }
        let nearest = this.bins[0];
        let minDx = Math.abs(checkX - nearest.centerX);
        for (let i = 1; i < this.bins.length; i++) {
            const dx = Math.abs(checkX - this.bins[i].centerX);
            if (dx < minDx) {
                minDx = dx;
                nearest = this.bins[i];
            }
        }
        return nearest;
    }

    private _triggerVictory(): void {
        this.phase = 'victory';
        this.draggingItemId = null;
        this.hoveredItemId = null;
        this.idleHintItemId = null;
        this.pointerDown = false;
        this.feverTimerSec = 0;
        const stars = computeStarRating(this.timeLeftSec, this.maxTimeSec, this.blueprint.difficultyTier);
        const perks = getActiveCompanionPerks(this.profile);
        const stageCoinMult = this.blueprint.coinMult;
        if (this.mode === 'campaign') {
            this.profile.winStreak = (this.profile.winStreak ?? 0) + 1;
            if (this.profile.winStreak > (this.profile.bestWinStreak ?? 0)) {
                this.profile.bestWinStreak = this.profile.winStreak;
            }
            // Clear DDA consecutive fail counter cleanly upon winning!
            this.profile.consecutiveFailsOnLevel = 0;
            this.profile.lastFailedLevel = 0;
        }
        const streakBonus =
            this.mode === 'campaign' && this.profile.winStreak >= 2
                ? Math.min(TIDY_RULES.streakCoinCap, (this.profile.winStreak - 1) * TIDY_RULES.streakCoinStep)
                : 0;
        const baseCoins = this.level * 15 + stars * 25 + Math.floor(this.score / 40);
        const coinsEarned = Math.round(baseCoins * stageCoinMult * (1 + perks.bonusCoinsPct / 100)) + streakBonus;
        this.lastStars = stars;
        this.lastCoinsEarned = coinsEarned;
        this.lastStreakBonusCoins = streakBonus;

        this.profile.coins += coinsEarned;
        this.profile.totalScore += this.score;
        this.profile.totalStars += stars;
        recordQuestProgress(this.profile, 'levels_won', 1, false, this.dailyDateKey);
        if (this.blueprint.eventKind !== 'none') {
            this.profile.eventsClearedCount = (this.profile.eventsClearedCount ?? 0) + 1;
        }
        if (this.maxComboRun > this.profile.bestCombo) {
            this.profile.bestCombo = this.maxComboRun;
        }

        if (this.mode === 'daily') {
            if (this.profile.dailyDateKey !== this.dailyDateKey) {
                this.profile.dailyDateKey = this.dailyDateKey;
                this.profile.dailyBestScore = this.score;
                this.profile.dailyCleared = true;
            } else {
                this.profile.dailyCleared = true;
                if (this.score > this.profile.dailyBestScore) {
                    this.profile.dailyBestScore = this.score;
                }
            }
        } else {
            this.profile.currentLevel = this.level + 1;
            if (this.profile.currentLevel > this.profile.highestLevel) {
                this.profile.highestLevel = this.profile.currentLevel;
            }
        }

        this.events.push({
            type: 'victory',
            stars,
            coinsEarned,
            score: this.score,
        });
    }

    public drainEvents(): TidyEvent[] {
        if (this.events.length === 0) return [];
        const out = this.events.slice();
        this.events.length = 0;
        return out;
    }
}
