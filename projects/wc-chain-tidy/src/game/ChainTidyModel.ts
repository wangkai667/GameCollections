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
    DESIGN_W,
    getComboTierBanner,
    ITEM_CATALOG,
    LAYOUT,
    LevelBlueprint,
    LevelEventKind,
    LOOSE_CLOTHING_POOL,
    LOOSE_METAL_POOL,
    LOOSE_SNACK_POOL,
    LOOSE_STUDY_POOL,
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
    /** True when visibly covered by a higher-Z item on the desk -> must clear covering item first! */
    occluded: boolean;
    /** Brief horizontal shake timer when player taps an occluded item. */
    blockedShake: number;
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

export interface OrderBox {
    id: number;
    category: TidyCategory;
    capacity: number;
    assignedCount: number;
    landedCount: number;
    recentItems: Array<{ type: TidyItemType; colorPrimary: string }>;
    bounce: number;
    slideInAnim: number;
    isRushOrder: boolean;
}

export interface HoldSlotItem {
    uid: number;
    item: TidyItem;
    category: TidyCategory;
    arrived: boolean;
    popAnim: number;
    displayX?: number;
}

export interface FlyingItem {
    item: TidyItem;
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    category: TidyCategory;
    dest: 'box' | 'hold' | 'direct';
    targetBoxId: number | null;
    targetHoldUid: number | null;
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
    | { type: 'item_blocked'; x: number; y: number }
    | { type: 'item_unburied'; x: number; y: number; category: TidyCategory }
    | { type: 'hold_park'; x: number; y: number; category: TidyCategory; count: number; max: number }
    | { type: 'hold_danger'; count: number; max: number }
    | { type: 'hold_flush'; count: number; category: TidyCategory; clutchSave: boolean }
    | { type: 'hold_clear'; count: number; reason: 'fever' | 'prop' | 'revive' }
    | { type: 'box_sealed'; x: number; y: number; category: TidyCategory; bonusScore: number; bonusCoins: number; remainingBoxes: number }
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
    | { type: 'bin_land'; x: number; y: number; category: TidyCategory; fillRatio: number }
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
    | { type: 'clutch_revive'; remaining: number; reason?: 'timeout' | 'hold_full' }
    | { type: 'fail'; remaining: number; reason?: 'timeout' | 'hold_full' };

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
    /** Top 2 Active Rotating Order Boxes + Upcoming Queue + 6-Slot Hold Bar (v8.0 Strategic Core!) */
    public activeBoxes: Array<OrderBox | null> = [null, null];
    public boxQueue: OrderBox[] = [];
    public holdSlots: HoldSlotItem[] = [];
    public holdMaxSlots: number = TIDY_RULES.holdBarCapacity;
    public holdDangerFlash = 0;
    public failReason: 'timeout' | 'hold_full' | null = null;
    public sealedBoxCount = 0;
    public totalBoxCount = 0;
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
        const count = Math.max(1, CATEGORIES.length);
        const binW = (totalW - LAYOUT.binsGap * (count - 1)) / count;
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

    /** Normalized 0..1 level clear progress (drives smooth rhythmic BGM tempo & final sprint cues). */
    public getClearProgress(): number {
        if (this.initialItemCount <= 0) return 0;
        const cleared = this.initialItemCount - this.getRemainingCount();
        return Math.max(0, Math.min(1, cleared / this.initialItemCount));
    }

    /** Triggers joyful music-note bop on the desk companion during high combo milestones. */
    public celebrateComboMilestone(): void {
        this._triggerCompanionJoy('♪');
    }

    private _triggerCompanionJoy(emote: '♥' | '★' | '♪' = '♥'): void {
        if (this.profile.equippedCompanion === 'none') return;
        this.companionHappyTimer = 1.65;
        this.companionEmote = emote;
    }

    /** Cozy Easter egg: tapping the resting desk companion makes it hop, purr and cycle emotes! */
    public petCompanion(): boolean {
        if (this.profile.equippedCompanion === 'none') return false;
        const next: '♥' | '★' | '♪' =
            this.companionEmote === '♥' ? '♪' : this.companionEmote === '♪' ? '★' : '♥';
        this._triggerCompanionJoy(next);
        return true;
    }

    public getRemainingCount(): number {
        return this.items.length + this.holdSlots.length;
    }

    public isHoldBarDanger(): boolean {
        return this.holdSlots.length >= this.holdMaxSlots - 1;
    }

    public getActiveBoxRect(slotIdx: 0 | 1): { x: number; y: number; w: number; h: number; centerX: number; centerY: number } {
        const x = LAYOUT.binsPadX + slotIdx * (LAYOUT.activeBoxW + LAYOUT.binsGap);
        const y = LAYOUT.binsY;
        const w = LAYOUT.activeBoxW;
        const h = LAYOUT.binsHeight;
        return { x, y, w, h, centerX: x + w * 0.5, centerY: y + h * 0.52 };
    }

    public getQueueBoxRect(): { x: number; y: number; w: number; h: number; centerX: number; centerY: number } {
        const x = LAYOUT.binsPadX + 2 * (LAYOUT.activeBoxW + LAYOUT.binsGap);
        const y = LAYOUT.binsY;
        const w = LAYOUT.queueBoxW;
        const h = LAYOUT.binsHeight;
        return { x, y, w, h, centerX: x + w * 0.5, centerY: y + h * 0.52 };
    }

    public getHoldSlotRect(slotIdx: number): { x: number; y: number; w: number; h: number; centerX: number; centerY: number } {
        const clamped = Math.max(0, Math.min(this.holdMaxSlots - 1, slotIdx));
        const barW = DESIGN_W - LAYOUT.holdBarPadX * 2;
        const pad = 12;
        const gap = 10;
        const slotW = (barW - pad * 2 - gap * (this.holdMaxSlots - 1)) / this.holdMaxSlots;
        const slotH = LAYOUT.holdBarH - 22;
        const x = LAYOUT.holdBarPadX + pad + clamped * (slotW + gap);
        const y = LAYOUT.holdBarY + 11;
        return { x, y, w: slotW, h: slotH, centerX: x + slotW * 0.5, centerY: y + slotH * 0.5 };
    }

    public getNextQueuedBox(): OrderBox | null {
        return this.boxQueue.length > 0 ? this.boxQueue[0] : null;
    }

    public findActiveBoxSlotForCategory(cat: TidyCategory): 0 | 1 | -1 {
        for (let i = 0; i < 2; i++) {
            const b = this.activeBoxes[i];
            if (b && b.category === cat && b.assignedCount < b.capacity) {
                return i as 0 | 1;
            }
        }
        return -1;
    }

    public getRemainingBoxCapacityForCategory(cat: TidyCategory): number {
        let sum = 0;
        for (let i = 0; i < 2; i++) {
            const b = this.activeBoxes[i];
            if (b && b.category === cat) sum += Math.max(0, b.capacity - b.assignedCount);
        }
        for (let i = 0; i < this.boxQueue.length; i++) {
            const b = this.boxQueue[i];
            if (b.category === cat) sum += Math.max(0, b.capacity - b.assignedCount);
        }
        return sum;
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

        const headstartTime = opts?.startFeverBuff ? TIDY_RULES.headstartBonusSec : 0;
        this.maxTimeSec = this.blueprint.maxTimeSec + perks.bonusTimeSec + this.ddaBonusTimeSec + headstartTime;
        this.timeLeftSec = this.maxTimeSec;
        this.score = 0;
        this.combo = 0;
        this.maxComboRun = 0;
        this.comboTimerSec = 0;

        // Starting Golden Flow Gauge from Companion Perk + Fiesta Bonus + DDA Momentum + optional Headstart Buff
        let initFever = perks.bonusFeverPct;
        if (this.blueprint.isFiesta && this.mode === 'campaign') initFever += 35;
        if (this.ddaAssistLevel >= 2) initFever += 15;
        if (opts?.startFeverBuff) {
            initFever = Math.max(initFever, 35);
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
        this.activeBoxes = [null, null];
        this.boxQueue = [];
        this.holdSlots = [];
        this.holdMaxSlots = TIDY_RULES.holdBarCapacity;
        this.holdDangerFlash = 0;
        this.failReason = null;
        this.sealedBoxCount = 0;
        this.totalBoxCount = 0;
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

        const padX = 76;
        const padTop = 64;
        const padBot = 68;
        const minX = LAYOUT.deskLeft + padX;
        const maxX = LAYOUT.deskRight - padX;
        const minY = LAYOUT.deskTop + padTop;
        const maxY = LAYOUT.deskBottom - padBot;

        const randRange = (lo: number, hi: number): number => lo + this._rng() * (hi - lo);
        const activeCats: TidyCategory[] =
            this.blueprint.activeCategoryCount === 3
                ? ['tech', 'clothing', 'daily']
                : this.blueprint.activeCategoryCount === 4
                  ? ['tech', 'clothing', 'daily', 'snack']
                  : ['tech', 'clothing', 'daily', 'snack', 'study'];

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

        // 1. Power Strip Chains (tech: 2..3 attached cables/adapters -> 3..4 item treasure pull!)
        for (let g = 0; g < this.blueprint.powerStripGroups; g++) {
            const pos = takeMainSlot();
            const childCount = 2 + (this._rng() > 0.55 ? 1 : 0);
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

        // 2. Clothesline Chains (clothing: 2..3 striped socks -> 3..4 item treasure pull!)
        for (let g = 0; g < this.blueprint.clotheslineGroups; g++) {
            const pos = takeMainSlot();
            const childCount = 2 + (this._rng() > 0.50 ? 1 : 0);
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

        // 3. Horseshoe Magnet Chains (daily/metal: 2 attached metal pieces + dynamic nearby metal snap!)
        for (let g = 0; g < this.blueprint.magnetGroups; g++) {
            const pos = takeMainSlot();
            const childCount = 2;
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
            const allRiders: readonly TidyItemType[] = [
                'boba_tea',
                'matcha_donut',
                'pen_set',
                'sticky_notes',
                'coin',
                'key',
                'mouse',
                'beanie',
            ];
            const riderPools = allRiders.filter((t) => activeCats.includes(ITEM_CATALOG[t].category));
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
            const count = 2 + (this._rng() > 0.55 ? 1 : 0);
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

        // 6. Lush Multi-Layer Loose Clutter Mountain across ALL Active Color-Coded Categories!
        // Weight snack (green) & study (purple) generously so all 5 categories get balanced 2..4 boxes each!
        const loosePools: Array<readonly TidyItemType[]> =
            this.blueprint.activeCategoryCount === 3
                ? [LOOSE_TECH_POOL, LOOSE_CLOTHING_POOL, LOOSE_METAL_POOL]
                : this.blueprint.activeCategoryCount === 4
                  ? [LOOSE_SNACK_POOL, LOOSE_SNACK_POOL, LOOSE_TECH_POOL, LOOSE_CLOTHING_POOL, LOOSE_METAL_POOL]
                  : [
                        LOOSE_SNACK_POOL,
                        LOOSE_STUDY_POOL,
                        LOOSE_SNACK_POOL,
                        LOOSE_STUDY_POOL,
                        LOOSE_TECH_POOL,
                        LOOSE_CLOTHING_POOL,
                        LOOSE_METAL_POOL,
                    ];
        for (let i = 0; i < this.blueprint.looseOtherCount; i++) {
            const pool = loosePools[i % loosePools.length];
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
            const spawned = this._spawnItem(itemType, lp.x, lp.y, randRange(-Math.PI, Math.PI), c1, c2);
            // Stratified 3..4 vertical depth tiers so upper clutter naturally nests atop deeper layers!
            const layerTier = i % 4;
            spawned.z = 24 + layerTier * 26 + (i % 11);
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

        // Soft 2-pass intra-layer separation (preserves genuine 3..4 layer vertical clutter-mountain depth!)
        // + companion sanctuary corner guard so clutter never sits on your desk pet!
        const petGuardX = LAYOUT.deskRight - 118;
        const petGuardY = LAYOUT.deskBottom - 112;
        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < this.items.length; i++) {
                const a = this.items[i];
                if (a.chainId === null && a.x > petGuardX && a.y > petGuardY) {
                    a.x = this._clampDeskX(a.x - 42, 34);
                    a.y = this._clampDeskY(a.y - 38, 34);
                }
                if (a.chainId !== null) continue;
                for (let j = i + 1; j < this.items.length; j++) {
                    const b = this.items[j];
                    // Allow distinct vertical Z-layers to nestle naturally on top of each other like a real clutter mountain!
                    if (Math.abs(a.z - b.z) > 18) continue;
                    const dx = a.x - b.x;
                    const dy = a.y - b.y;
                    const dist = Math.hypot(dx, dy);
                    const minDist = (a.radius + b.radius) * 0.62;
                    if (dist > 0.1 && dist < minDist) {
                        const push = (minDist - dist) * 0.42;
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

        // Chunky, appetizing mobile readability scale even on lush 60..76 item mountains!
        const boardScale =
            this.items.length >= 72 ? 0.88 : this.items.length >= 58 ? 0.91 : this.items.length >= 46 ? 0.95 : 1.0;
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            it.baseScale = it.isAnchor ? Math.min(1.0, Math.max(0.93, boardScale + 0.04)) : boardScale;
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

        // v8.0 True Spatial Occlusion Covers (Lv 2+: deliberately place 1..2 covering items over buried anchors!)
        this._spawnOcclusionCovers(effectiveBury);

        // v9.0 Build Interleaved 5-Category Rotating Order Box Queue + Activate Top 2 Distinct Boxes!
        this._initOrderBoxes();

        // Opening Flow Guarantee: ensure at least 3 unoccluded desk items immediately match the first 2 active boxes!
        this.recomputeOcclusion(false);
        const topMatchCount = this.items.filter(
            (it) => !it.occluded && this.findActiveBoxSlotForCategory(it.category) !== -1
        ).length;
        if (topMatchCount < 3) {
            let lifted = 0;
            for (let i = 0; i < this.items.length && topMatchCount + lifted < 4; i++) {
                const it = this.items[i];
                if (it.occluded && !it.isAnchor && this.findActiveBoxSlotForCategory(it.category) !== -1) {
                    it.z = ++this._zCounter + 120;
                    lifted++;
                }
            }
            this.recomputeOcclusion(false);
        }

        this.phase = 'play';
    }

    private _splitBoxCapacities(total: number, target = TIDY_RULES.boxTargetCapacity): number[] {
        if (total <= 0) return [];
        if (total <= 5) return [total];
        const count = Math.max(2, Math.round(total / target));
        const base = Math.floor(total / count);
        const rem = total % count;
        const out: number[] = [];
        for (let i = 0; i < count; i++) out.push(base + (i < rem ? 1 : 0));
        return out;
    }

    private _initOrderBoxes(): void {
        this.activeBoxes = [null, null];
        this.boxQueue = [];
        this.sealedBoxCount = 0;

        // Dynamically build boxes for all active categories (3 on Lv1, 4 on Lv2, full 5 on Lv3+!)
        const allCats: TidyCategory[] = CATEGORIES.map((c) => c.id);
        const baseOrder: TidyCategory[] = allCats.filter((c) => this.getBin(c).totalCount > 0);
        // Rotate starting order subtly on Lv 3+ so Snack (Green) and Study (Purple) frequently lead!
        if (this.level >= 3 && baseOrder.length >= 4) {
            const shift = (this.level - 1) % baseOrder.length;
            const rotated = [...baseOrder.slice(shift), ...baseOrder.slice(0, shift)];
            baseOrder.length = 0;
            baseOrder.push(...rotated);
        }
        if (this.rushOrderActive && this.rushOrderCat) {
            const idx = baseOrder.indexOf(this.rushOrderCat);
            if (idx > 0) {
                baseOrder.splice(idx, 1);
                baseOrder.unshift(this.rushOrderCat);
            }
        }

        const perCatQueues: Record<TidyCategory, OrderBox[]> = {
            tech: [],
            clothing: [],
            daily: [],
            snack: [],
            study: [],
        };
        for (let c = 0; c < baseOrder.length; c++) {
            const cat = baseOrder[c];
            const total = this.getBin(cat).totalCount;
            const caps = this._splitBoxCapacities(total);
            for (let k = 0; k < caps.length; k++) {
                perCatQueues[cat].push({
                    id: this._nextId++,
                    category: cat,
                    capacity: caps[k],
                    assignedCount: 0,
                    landedCount: 0,
                    recentItems: [],
                    bounce: 0,
                    slideInAnim: 1,
                    isRushOrder: this.rushOrderActive && this.rushOrderCat === cat && k === 0,
                });
            }
        }

        // Interleave round-robin so players constantly rotate across categories & flush Hold Bar!
        let added = true;
        while (added) {
            added = false;
            for (let c = 0; c < baseOrder.length; c++) {
                const q = perCatQueues[baseOrder[c]];
                if (q.length > 0) {
                    this.boxQueue.push(q.shift()!);
                    added = true;
                }
            }
        }

        this.totalBoxCount = this.boxQueue.length;
        this._promoteBoxIntoSlot(0, false);
        this._promoteBoxIntoSlot(1, false);
    }

    private _promoteBoxIntoSlot(slotIdx: 0 | 1, animate = true): void {
        if (this.boxQueue.length === 0) {
            this.activeBoxes[slotIdx] = null;
            return;
        }
        const other = this.activeBoxes[slotIdx === 0 ? 1 : 0];
        // Prefer a category distinct from the other active slot so 2 distinct categories stay open!
        let pickIdx = 0;
        if (other) {
            const distinctIdx = this.boxQueue.findIndex((b) => b.category !== other.category);
            if (distinctIdx >= 0) pickIdx = distinctIdx;
        }
        const [next] = this.boxQueue.splice(pickIdx, 1);
        next.slideInAnim = animate ? 0 : 1;
        next.bounce = animate ? 0.25 : 0;
        this.activeBoxes[slotIdx] = next;
    }

    /** Places 1..2 loose covering items visibly over key anchors on Normal/Hard/Elite stages for real "peel-the-onion" depth! */
    private _spawnOcclusionCovers(effectiveBury: number): void {
        if (effectiveBury <= 0) {
            this.recomputeOcclusion(false);
            return;
        }
        const anchorCandidates = this.items.filter(
            (it) => it.isAnchor && it.type !== 'wooden_tray' && !this.getTapeForItem(it.id) && !this.getFrostForItem(it.id)
        );
        const loosePool = this.items.filter(
            (it) => !it.isAnchor && it.chainId === null && it.type !== 'alarm_clock' && !this.getFrostForItem(it.id)
        );
        const usedLooseIds = new Set<number>();
        const targetAnchors = Math.min(anchorCandidates.length, effectiveBury === 1 ? 1 : effectiveBury === 2 ? 2 : 3);
        const coversPerAnchor = effectiveBury >= 3 ? 2 : 1;

        for (let a = 0; a < targetAnchors; a++) {
            const anchor = anchorCandidates[a];
            for (let c = 0; c < coversPerAnchor; c++) {
                // Prefer a loose item of a DIFFERENT category so digging forces smart Hold Bar planning!
                let cover = loosePool.find((l) => !usedLooseIds.has(l.id) && l.category !== anchor.category);
                if (!cover) cover = loosePool.find((l) => !usedLooseIds.has(l.id));
                if (!cover) break;
                usedLooseIds.add(cover.id);

                const ang = (c === 0 ? -0.55 : 2.35) + a * 0.9;
                const dist = (anchor.radius + cover.radius) * 0.32;
                cover.x = this._clampDeskX(anchor.x + Math.cos(ang) * dist, 34);
                cover.y = this._clampDeskY(anchor.y + Math.sin(ang) * dist, 34);
                cover.z = Math.max(anchor.z + 18, ++this._zCounter + 45);
            }
        }
        this.recomputeOcclusion(false);
    }

    /** Computes strict Z-layered spatial occlusion DAG (top item is NEVER blocked -> 100% deadlock-free!). */
    public recomputeOcclusion(triggerUnburyPop = false): void {
        const ratio = TIDY_RULES.occlusionOverlapRatio;
        for (let i = 0; i < this.items.length; i++) {
            const a = this.items[i];
            const wasOccluded = a.occluded;
            a.occluded = false;
            if (a.type === 'wooden_tray') continue;

            for (let j = 0; j < this.items.length; j++) {
                const b = this.items[j];
                if (b.id === a.id || b.z <= a.z) continue;
                if (b.type === 'wooden_tray') continue;
                if (a.chainId !== null && b.chainId === a.chainId) continue;
                const dx = a.x - b.x;
                const dy = a.y - b.y;
                const thresh = (a.radius + b.radius) * ratio;
                if (dx * dx + dy * dy < thresh * thresh) {
                    a.occluded = true;
                    break;
                }
            }
            if (triggerUnburyPop && wasOccluded && !a.occluded) {
                a.popFlash = Math.max(a.popFlash, 0.48);
                this.events.push({ type: 'item_unburied', x: a.x, y: a.y, category: a.category });
            }
        }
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
        } else if (formation === 'crossroads_plaza') {
            // High-Level Crossroads Plaza: 1 hub anchor at exact center + 4 cardinal avenue arms!
            const cardinalOffsets: readonly [number, number][] = [
                [0, -0.76],
                [0.78, 0],
                [0, 0.76],
                [-0.78, 0],
                [0.44, 0],
                [-0.44, 0],
                [0, -0.42],
                [0, 0.42],
            ];
            for (let i = 0; i < count; i++) {
                if (i === 0) {
                    coords.push({
                        x: cx + randRange(-14, 14),
                        y: cy + randRange(-14, 14),
                        ringRole: 'core',
                    });
                } else {
                    const [ox, oy] = cardinalOffsets[(i - 1) % cardinalOffsets.length];
                    coords.push({
                        x: Math.max(minX, Math.min(maxX, cx + ox * spanX + randRange(-14, 14))),
                        y: Math.max(minY, Math.min(maxY, cy + oy * spanY + randRange(-14, 14))),
                        ringRole: i <= 4 ? 'outer' : 'mid',
                    });
                }
            }
        } else if (formation === 'hourglass_vault') {
            // High-Level Hourglass Vault: wide upper & lower treasure chambers pinching through a tense central waist!
            const vaultSlots: readonly [number, number, 'core' | 'outer' | 'mid'][] = [
                [0, 0, 'core'],
                [-0.64, -0.72, 'outer'],
                [0.64, -0.72, 'outer'],
                [-0.64, 0.72, 'outer'],
                [0.64, 0.72, 'outer'],
                [0, -0.78, 'mid'],
                [0, 0.78, 'mid'],
                [-0.22, 0.04, 'mid'],
            ];
            for (let i = 0; i < count; i++) {
                const [ox, oy, role] = vaultSlots[i % vaultSlots.length];
                coords.push({
                    x: Math.max(minX, Math.min(maxX, cx + ox * spanX + randRange(-16, 16))),
                    y: Math.max(minY, Math.min(maxY, cy + oy * spanY + randRange(-14, 14))),
                    ringRole: role,
                });
            }
        } else if (formation === 'triple_terraces') {
            // High-Level Triple Terraces: 3 distinct horizontal shelf bands (top / mid / bottom) for layered shelf-clearing!
            const shelfYs = [minY + spanY * 0.24, cy, maxY - spanY * 0.24];
            for (let i = 0; i < count; i++) {
                const shelf = i % 3;
                const posOnShelf = Math.floor(i / 3);
                const xBias = posOnShelf % 2 === 0 ? -0.52 + (shelf - 1) * 0.14 : 0.52 - (shelf - 1) * 0.14;
                coords.push({
                    x: Math.max(minX, Math.min(maxX, cx + xBias * spanX + randRange(-18, 18))),
                    y: Math.max(minY, Math.min(maxY, shelfYs[shelf] + randRange(-16, 16))),
                    ringRole: shelf === 1 ? 'core' : 'outer',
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
        if (formation === 'crossroads_plaza') {
            // Intersecting horizontal & vertical clutter avenues meeting at the central plaza!
            const horizontal = idx % 2 === 0;
            if (horizontal) {
                const x = randRange(minX - 18, maxX + 18);
                const y = cy + randRange(-88, 88);
                return { x: this._clampDeskX(x, 34), y: this._clampDeskY(y, 34) };
            }
            const x = cx + randRange(-92, 92);
            const y = randRange(minY - 12, maxY + 12);
            return { x: this._clampDeskX(x, 34), y: this._clampDeskY(y, 34) };
        }
        if (formation === 'hourglass_vault') {
            // Wide symmetric top & bottom chambers funneling through a narrow sparkling waist!
            const u = isMetal
                ? randRange(0.34, 0.66)
                : idx % 2 === 0
                  ? randRange(0.02, 0.44)
                  : randRange(0.56, 0.98);
            const distFromMid = Math.abs(u * 2 - 1);
            const halfW = spanX * (0.26 + 0.74 * Math.pow(distFromMid, 1.25));
            const x = cx + randRange(-halfW, halfW);
            const y = minY - 6 + u * (maxY - minY + 12);
            return { x: this._clampDeskX(x, 34), y: this._clampDeskY(y, 34) };
        }
        if (formation === 'triple_terraces') {
            // Three clean horizontal terraced shelves with balanced horizontal spread!
            const row = idx % 3;
            const shelfY = row === 0 ? minY + spanY * 0.24 : row === 1 ? cy : maxY - spanY * 0.24;
            const nPerShelf = Math.max(1, Math.ceil(poolTotal / 3));
            const colT = ((Math.floor(idx / 3) % nPerShelf) + 0.5) / nPerShelf;
            const x = minX - 16 + colT * (maxX - minX + 32) + randRange(-26, 26);
            const y = shelfY + randRange(-38, 38);
            return { x: this._clampDeskX(x, 34), y: this._clampDeskY(y, 34) };
        }
        // Default classic_spread & fiesta_mosaic: balanced golden-angle oval clutter mound (never lopsided!)
        const n = Math.max(1, poolTotal);
        const normIdx = (idx % n) + 0.5;
        const ang = idx * 2.3999632 + randRange(-0.22, 0.22);
        const rad = Math.sqrt(normIdx / n) * randRange(0.84, 1.02);
        return {
            x: this._clampDeskX(cx + Math.cos(ang) * spanX * 0.96 * rad, 34),
            y: this._clampDeskY(cy + Math.sin(ang) * spanY * 0.94 * rad, 34),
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
            occluded: false,
            blockedShake: 0,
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

    /** Unified tap-to-fly pointer down on playfield (always respects occlusion, boxes & Hold Bar — zero OP vacuum cheat!). */
    public onPointerDown(x: number, y: number): boolean {
        if (this.phase !== 'play') return false;
        this.pointerDown = true;
        this.pointerX = x;
        this.pointerY = y;
        this.pointerVelX = 0;
        this.pointerVelY = 0;
        this.swipeActiveForTape = false;
        this._swipeGestureDmg.clear();
        this.draggingItemId = null;

        // 0. Check tap on Golden Lucky Piggy Patrol first!
        if (this.goldenPiggy.active && !this.goldenPiggy.caught) {
            if (Math.hypot(x - this.goldenPiggy.x, y - this.goldenPiggy.y) <= this.goldenPiggy.radius + 16) {
                this._catchGoldenPiggy();
                return true;
            }
        }

        // 1. Check if tapping a Frost Seal or Tape-Sealed Anchor!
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

        this.recomputeOcclusion(false);
        const picked = this._pickTopItemAt(x, y);
        if (!picked) {
            this.swipeActiveForTape = true; // Allow swiping across tape/frost seals from empty desk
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

        // Check spatial occlusion before flying (buried item shudders AND blocking top cover items wiggle-pop to guide the eye!)
        if (picked.occluded) {
            picked.blockedShake = 0.28;
            for (let i = 0; i < this.items.length; i++) {
                const other = this.items[i];
                if (other.id === picked.id || other.z <= picked.z) continue;
                const thresh = (other.radius + picked.radius) * TIDY_RULES.occlusionOverlapRatio;
                const dx = other.x - picked.x;
                const dy = other.y - picked.y;
                if (dx * dx + dy * dy < thresh * thresh) {
                    other.blockedShake = Math.max(other.blockedShake, 0.22);
                    other.popFlash = Math.max(other.popFlash, 0.75);
                }
            }
            this.events.push({ type: 'item_blocked', x: picked.x, y: picked.y });
            return true;
        }

        // Guard: if Hold Bar is already full (6/6) waiting for an in-flight item to land, only allow matching taps!
        const matchesActiveBox = this.findActiveBoxSlotForCategory(picked.category) >= 0;
        if (!matchesActiveBox && this.holdSlots.length >= this.holdMaxSlots) {
            this.holdDangerFlash = 0.55;
            picked.blockedShake = 0.22;
            this.events.push({ type: 'hold_danger', count: this.holdSlots.length, max: this.holdMaxSlots });
            return true;
        }

        // Mark onboarding tutorial completed once player taps an anchor
        if (picked.isAnchor && !this.profile.tutorialDone) {
            this.profile.tutorialDone = true;
        }

        // GDD §3.1 Unbind rule: tapping an individual bound child auto-unbinds and flies only that child!
        if (!picked.isAnchor && picked.chainId !== null) {
            this._unbindChildFromChain(picked);
        }

        this.hoveredItemId = null;
        picked.vx = 0;
        picked.vy = 0;
        picked.vrot = 0;
        picked.popFlash = 0.25;

        // Special Anchor 1: Pull-Out Wooden Tray -> single tap triggers avalanche dump AND routes tray!
        if (picked.type === 'wooden_tray' && picked.chainId !== null) {
            const ch = this.getChainById(picked.chainId);
            if (ch && !ch.trayDumped && ch.childIds.length > 0) {
                this._triggerWoodenTrayAvalanche(picked, ch);
            }
            this.events.push({
                type: 'pickup',
                x: picked.x,
                y: picked.y,
                isAnchor: true,
                chainSize: 1,
            });
            this._routeTapGroup(picked);
            return true;
        }

        // Special Anchor 2: Horseshoe Magnet -> single tap snaps nearby loose metal pieces AND routes whole cluster!
        if (picked.type === 'magnet') {
            this._stepMagnetAttraction(picked);
        }

        let chainSize = 1;
        if (picked.isAnchor && picked.chainId !== null) {
            const chain = this.getChainById(picked.chainId);
            if (chain) {
                chainSize = 1 + chain.childIds.length;
            }
        }

        this.events.push({
            type: 'pickup',
            x: picked.x,
            y: picked.y,
            isAnchor: picked.isAnchor,
            chainSize,
        });
        this._routeTapGroup(picked);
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

        // Desktop crisp hover cursor preview when cursor glides across clutter
        if (!this.pointerDown && !this.isFeverActive()) {
            const hov = this._pickTopItemAt(x, y);
            this.hoveredItemId = hov ? hov.id : null;
        } else {
            this.hoveredItemId = null;
        }

        // Swiping briskly across a Masking Tape Seal or Frost Seal also rips/shatters it (in addition to tapping)!
        if (this.pointerDown && this.swipeActiveForTape) {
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
        this.draggingItemId = null;
        for (let i = 0; i < this.bins.length; i++) {
            this.bins[i].hoverState = 'none';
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

        if (kind === 'hold_clear') {
            if (this.holdSlots.length === 0 && this.items.length === 0) return false;
            this.props.hold_clear--;
            this.draggingItemId = null;
            this._triggerCompanionJoy('★');
            if (this.holdSlots.length > 0) {
                this._flushHoldBarPartial(TIDY_RULES.holdClearPropCount, 'prop');
            } else {
                // If Hold Bar is empty, pack up to 2 unoccluded matching items cleanly so the prop is never wasted!
                this.recomputeOcclusion(false);
                const picks = this.items
                    .filter((it) => !it.occluded && this.findActiveBoxSlotForCategory(it.category) !== -1)
                    .slice(0, 2);
                const fallback = picks.length > 0 ? picks : this.items.filter((it) => !it.occluded).slice(0, 2);
                for (let i = 0; i < fallback.length; i++) {
                    this._breakSealsOnItem(fallback[i]);
                    this._collectSingleDirectItem(fallback[i], i * 0.055);
                }
                this.recomputeOcclusion(true);
                this.events.push({ type: 'hold_clear', count: fallback.length, reason: 'prop' });
            }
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
            this.props.sort_storm--;
            this.draggingItemId = null;
            this._triggerCompanionJoy('★');
            this.recomputeOcclusion(false);

            // Pick an active box category (else dominant desk category) and cleanly pack up to 3 unoccluded items!
            const activeCat = this.activeBoxes[0]?.category ?? this.activeBoxes[1]?.category;
            let bestCat: TidyCategory = activeCat ?? 'tech';
            if (!activeCat) {
                const counts: Record<TidyCategory, number> = { tech: 0, clothing: 0, daily: 0, snack: 0, study: 0 };
                for (let i = 0; i < this.items.length; i++) counts[this.items[i].category]++;
                for (let c = 0; c < CATEGORIES.length; c++) {
                    const cid = CATEGORIES[c].id;
                    if (counts[cid] > counts[bestCat]) bestCat = cid;
                }
            }
            const freeMatches = this.items.filter((it) => it.category === bestCat && !it.occluded);
            const allMatches = freeMatches.length >= TIDY_RULES.sortStormMaxCount
                ? freeMatches
                : [...freeMatches, ...this.items.filter((it) => it.category === bestCat && it.occluded)];
            const picks = allMatches.slice(0, TIDY_RULES.sortStormMaxCount);
            for (let i = 0; i < picks.length; i++) {
                this._breakSealsOnItem(picks[i]);
                this._collectSingleDirectItem(picks[i], i * 0.055);
            }
            this.recomputeOcclusion(true);
            this.hitstopTimer = 0.024;
            this.events.push({ type: 'sort_storm', category: bestCat, count: picks.length });
            return true;
        }

        if (kind === 'magnet_surge') {
            this.recomputeOcclusion(false);
            const freeMetals = this.items.filter((it) => !it.occluded && (it.isMetal || it.type === 'magnet'));
            const buriedMetals = this.items.filter((it) => it.occluded && (it.isMetal || it.type === 'magnet'));
            const deskMetals = [...freeMetals, ...buriedMetals].slice(0, TIDY_RULES.magnetSurgeMaxCount);
            if (deskMetals.length === 0) return false;

            this.props.magnet_surge--;
            this.draggingItemId = null;
            this._triggerCompanionJoy('★');
            const targets: Array<{ x: number; y: number }> = [];
            for (let i = 0; i < deskMetals.length; i++) {
                const it = deskMetals[i];
                targets.push({ x: it.x, y: it.y });
                this._breakSealsOnItem(it);
                this._collectSingleDirectItem(it, i * 0.055);
            }
            this.recomputeOcclusion(true);
            this.hitstopTimer = 0.026;
            this.events.push({ type: 'magnet_surge', count: deskMetals.length, targets });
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
            this.recomputeOcclusion(true);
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
        const wasHoldFull = this.failReason === 'hold_full';
        this.failReason = null;
        this.timeLeftSec = wasHoldFull
            ? Math.min(this.maxTimeSec + 10, Math.max(TIDY_RULES.reviveHoldBonusTimeSec, this.timeLeftSec + TIDY_RULES.reviveHoldBonusTimeSec))
            : TIDY_RULES.reviveBonusTimeSec;
        this._lastUrgentWholeSec = TIDY_RULES.urgentThresholdSec + 1;
        this.phase = 'play';
        this._flushAllHoldBarDirect('revive');
        if (!wasHoldFull) {
            // Timeout rescue breaks active tape & frost seals cleanly (fair tactical assist — zero OP vacuum!)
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
        }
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
        this.events.push({ type: 'fail', remaining: this.getRemainingCount(), reason: this.failReason ?? 'timeout' });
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
        for (let i = 0; i < 2; i++) {
            const box = this.activeBoxes[i];
            if (!box) continue;
            if (Math.abs(box.bounce) > 0.002) box.bounce *= Math.exp(-14 * clampedDt);
            else box.bounce = 0;
            if (box.slideInAnim < 1) box.slideInAnim = Math.min(1, box.slideInAnim + clampedDt * 5.2);
        }
        const glideFactor = 1 - Math.exp(-18 * clampedDt);
        for (let i = 0; i < this.holdSlots.length; i++) {
            const slot = this.holdSlots[i];
            if (slot.popAnim > 0) {
                slot.popAnim = Math.max(0, slot.popAnim - clampedDt);
            }
            const targetX = this.getHoldSlotRect(i).centerX;
            if (slot.displayX === undefined) {
                slot.displayX = targetX;
            } else if (Math.abs(targetX - slot.displayX) < 0.5) {
                slot.displayX = targetX;
            } else {
                slot.displayX += (targetX - slot.displayX) * glideFactor;
            }
        }
        if (this.holdDangerFlash > 0) {
            this.holdDangerFlash = Math.max(0, this.holdDangerFlash - clampedDt);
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

        if (this.getRemainingCount() > 0 && this.freezeTimerSec <= 0 && !this.isFeverActive()) {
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
                this.failReason = 'timeout';
                const rem = this.getRemainingCount();
                if (!this.reviveUsedThisLevel && rem <= TIDY_RULES.reviveMaxRemaining) {
                    this.phase = 'revive';
                    this.events.push({ type: 'clutch_revive', remaining: rem, reason: 'timeout' });
                } else {
                    this._recordCampaignFail();
                    this.phase = 'fail';
                    this.events.push({ type: 'fail', remaining: rem, reason: 'timeout' });
                }
                return;
            }
        }

        // 2. Combo Decay Timer (3.2s + Teacup Bunny bonus, slowed 50% during Time Freeze or Golden Flow!)
        if (this.combo > 0) {
            const decayMult = this.freezeTimerSec > 0 || this.isFeverActive() ? 0.5 : 1.0;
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

        // 4. Golden Flow Timer (5s timer pause + 2× score — pure skill, ZERO OP vacuum suction!)
        if (this.feverTimerSec > 0) {
            this.feverTimerSec = Math.max(0, this.feverTimerSec - clampedDt);
            this.fever = (this.feverTimerSec / Math.max(0.1, this.feverDurationSec)) * TIDY_RULES.feverMax;
            if (this.feverTimerSec <= 0) {
                this.fever = 0;
                this.events.push({ type: 'fever_end' });
            }
        }

        // Reset magnetic tremble hints before checking active magnet
        for (let i = 0; i < this.items.length; i++) {
            this.items[i].magnetTremble = 0;
        }

        // 5. Keep bins idle (tap-to-fly never drag-hovers bins)
        this.draggingItemId = null;
        for (let i = 0; i < this.bins.length; i++) {
            this.bins[i].hoverState = 'none';
        }

        // 6. Spring-Damped Chain Following & Clothesline Sock Swing
        this._stepChains(clampedDt);

        // 7. Loose Item Velocity Integration, Friction & Desk Containment
        const friction = Math.exp(-7.2 * clampedDt);
        const rotFriction = Math.exp(-6.5 * clampedDt);
        let anyMoved = false;
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (it.popFlash > 0) it.popFlash = Math.max(0, it.popFlash - clampedDt);
            if (it.blockedShake > 0) it.blockedShake = Math.max(0, it.blockedShake - clampedDt);
            if (it.id === this.draggingItemId) continue;

            it.scale += (it.baseScale - it.scale) * Math.min(1, clampedDt * 14);
            if (!it.isAnchor && it.chainId !== null) continue;

            if (it.vx !== 0 || it.vy !== 0) anyMoved = true;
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
        if (anyMoved) {
            this.recomputeOcclusion(true);
        }

        // 8. Check Hold Bar Overflow (only when nothing is in flight and Hold Bar is jammed full!)
        if (this._checkHoldBarOverflow()) return;

        // 9. Check Victory Condition
        if (this.items.length === 0 && this.holdSlots.length === 0 && this.flyingItems.length === 0) {
            this._triggerVictory();
        }
    }

    /** Pull-Out Wooden Tray: tapping the tray dumps riding items into a radial avalanche cascade! */
    private _triggerWoodenTrayAvalanche(tray: TidyItem, ch: TidyChain): void {
        if (ch.trayDumped || ch.childIds.length === 0) return;
        ch.trayDumped = true;
        const dumpCount = ch.childIds.length;

        for (let i = 0; i < ch.childIds.length; i++) {
            const rider = this.getItemById(ch.childIds[i]);
            if (!rider) continue;
            rider.chainId = null;
            rider.offsetX = 0;
            rider.offsetY = 0;
            const spreadAngle = (i / Math.max(1, dumpCount)) * Math.PI * 2 + 0.35 + (this._rng() - 0.5) * 0.35;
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
            x: tray.x,
            y: tray.y,
            count: dumpCount,
        });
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
        const pts = computeItemScore(this.combo) * (this.isFeverActive() ? TIDY_RULES.goldenFlowScoreMult : 1);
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

    /** Allocates 1 box slot for a direct-collected item (Fever / Sort Storm / Magnet Surge / Revive), preserving 100% total parity! */
    private _consumeDirectBoxCapacity(cat: TidyCategory): {
        dest: 'box' | 'direct';
        boxId: number | null;
        targetX: number;
        targetY: number;
    } {
        const activeIdx = this.findActiveBoxSlotForCategory(cat);
        if (activeIdx !== -1) {
            const box = this.activeBoxes[activeIdx]!;
            box.assignedCount++;
            const rect = this.getActiveBoxRect(activeIdx);
            return { dest: 'box', boxId: box.id, targetX: rect.centerX, targetY: rect.centerY };
        }
        // Decrement earliest queued box of same category (remove if capacity hits 0)
        for (let i = 0; i < this.boxQueue.length; i++) {
            if (this.boxQueue[i].category === cat && this.boxQueue[i].capacity > 0) {
                this.boxQueue[i].capacity--;
                if (this.boxQueue[i].capacity <= 0) {
                    this.boxQueue.splice(i, 1);
                    this.sealedBoxCount++;
                }
                break;
            }
        }
        const qRect = this.getQueueBoxRect();
        return { dest: 'direct', boxId: null, targetX: qRect.centerX, targetY: qRect.centerY };
    }

    /** Borrows 1 capacity slot from a queued box of the same category so a matching chain never spills into the Hold Bar! */
    private _borrowQueuedCapacity(cat: TidyCategory): boolean {
        for (let i = 0; i < this.boxQueue.length; i++) {
            const qb = this.boxQueue[i];
            if (qb.category === cat && qb.capacity > 0) {
                qb.capacity--;
                if (qb.capacity <= 0) {
                    this.boxQueue.splice(i, 1);
                    this.sealedBoxCount++;
                }
                return true;
            }
        }
        return false;
    }

    private _collectSingleDirectItem(item: TidyItem, delaySec: number): void {
        if (item.isAnchor && item.chainId !== null) {
            this._dissolveChainReleaseChildren(item.chainId);
        } else if (item.chainId !== null) {
            this._unbindChildFromChain(item, true);
        }
        const idx = this.items.indexOf(item);
        if (idx < 0) return;
        this.items.splice(idx, 1);
        this.recomputeOcclusion(true);

        this._recordCodexItem(item.type);
        this._checkSpecialCollectedItem(item);
        const { combo, score } = this._bumpComboAndScore();
        const alloc = this._consumeDirectBoxCapacity(item.category);
        this.flyingItems.push({
            item,
            startX: item.x,
            startY: item.y,
            targetX: alloc.targetX,
            targetY: alloc.targetY,
            category: item.category,
            dest: alloc.dest,
            targetBoxId: alloc.boxId,
            targetHoldUid: null,
            delaySec,
            elapsedSec: 0,
            durSec: TIDY_RULES.flyDurationSec * 0.88,
            scoreAwarded: score,
            comboAtCollect: combo,
            popTriggered: false,
            landed: false,
        });
    }

    private _collectSingleFromHoldDirect(holdIdx: number, delaySec: number): void {
        const slot = this.holdSlots[holdIdx];
        if (!slot) return;
        const rect = this.getHoldSlotRect(holdIdx);
        this.holdSlots.splice(holdIdx, 1);
        const it = slot.item;
        it.x = rect.centerX;
        it.y = rect.centerY;
        this._recordCodexItem(it.type);
        this._checkSpecialCollectedItem(it);
        const { combo, score } = this._bumpComboAndScore();
        const alloc = this._consumeDirectBoxCapacity(it.category);
        this.flyingItems.push({
            item: it,
            startX: rect.centerX,
            startY: rect.centerY,
            targetX: alloc.targetX,
            targetY: alloc.targetY,
            category: it.category,
            dest: alloc.dest,
            targetBoxId: alloc.boxId,
            targetHoldUid: null,
            delaySec,
            elapsedSec: 0,
            durSec: TIDY_RULES.flyDurationSec * 0.85,
            scoreAwarded: score,
            comboAtCollect: combo,
            popTriggered: false,
            landed: false,
        });
    }

    /** Clears up to `maxCount` items from the Hold Bar straight into boxes (fair tactical relief!). */
    private _flushHoldBarPartial(maxCount: number, reason: 'fever' | 'prop' | 'revive'): number {
        const count = Math.min(maxCount, this.holdSlots.length);
        if (count === 0) return 0;
        const targets = this.holdSlots.slice(0, count);
        const uidSet = new Set(targets.map((s) => s.uid));
        for (let i = this.flyingItems.length - 1; i >= 0; i--) {
            if (this.flyingItems[i].dest === 'hold' && this.flyingItems[i].targetHoldUid !== null && uidSet.has(this.flyingItems[i].targetHoldUid!)) {
                this.flyingItems.splice(i, 1);
            }
        }
        for (let seq = 0; seq < count; seq++) {
            this._collectSingleFromHoldDirect(0, seq * 0.05);
        }
        if (this.holdSlots.length < this.holdMaxSlots - 1) {
            this.holdDangerFlash = 0;
        }
        this.events.push({ type: 'hold_clear', count, reason });
        return count;
    }

    /** Clears ALL items from the Hold Bar straight into boxes/completion (Clutch Revive rescue). */
    private _flushAllHoldBarDirect(reason: 'fever' | 'prop' | 'revive'): number {
        const count = this.holdSlots.length;
        if (count === 0) return 0;
        // Cancel any in-flight desk->hold animations pointing to slots we're about to flush directly
        const uidSet = new Set(this.holdSlots.map((s) => s.uid));
        for (let i = this.flyingItems.length - 1; i >= 0; i--) {
            if (this.flyingItems[i].dest === 'hold' && this.flyingItems[i].targetHoldUid !== null && uidSet.has(this.flyingItems[i].targetHoldUid!)) {
                this.flyingItems.splice(i, 1);
            }
        }
        let seq = 0;
        while (this.holdSlots.length > 0) {
            this._collectSingleFromHoldDirect(0, seq++ * 0.045);
        }
        this.holdDangerFlash = 0;
        this.events.push({ type: 'hold_clear', count, reason });
        return count;
    }

    /** Auto-flushes arrived Hold Bar items whose category matches an open Active Box (cascading "一抽清槽" thrill!). */
    private _flushHoldBarToActiveBoxes(): number {
        if (this.holdSlots.length === 0) return 0;
        const beforeCount = this.holdSlots.length;
        let flushed = 0;
        let firstCat: TidyCategory = 'tech';
        let i = 0;
        while (i < this.holdSlots.length) {
            const slot = this.holdSlots[i];
            if (!slot.arrived) {
                i++;
                continue;
            }
            const activeIdx = this.findActiveBoxSlotForCategory(slot.category);
            if (activeIdx === -1) {
                i++;
                continue;
            }
            const box = this.activeBoxes[activeIdx]!;
            const rect = this.getActiveBoxRect(activeIdx);
            const hRect = this.getHoldSlotRect(i);
            this.holdSlots.splice(i, 1);
            box.assignedCount++;

            const it = slot.item;
            it.x = hRect.centerX;
            it.y = hRect.centerY;
            this._recordCodexItem(it.type);
            this._checkSpecialCollectedItem(it);
            const { combo, score } = this._bumpComboAndScore();
            if (flushed === 0) firstCat = it.category;

            this.flyingItems.push({
                item: it,
                startX: hRect.centerX,
                startY: hRect.centerY,
                targetX: rect.centerX + (flushed % 2 === 0 ? -12 : 12),
                targetY: rect.centerY,
                category: it.category,
                dest: 'box',
                targetBoxId: box.id,
                targetHoldUid: null,
                delaySec: flushed * 0.055,
                elapsedSec: 0,
                durSec: TIDY_RULES.flyDurationSec * 0.92,
                scoreAwarded: score,
                comboAtCollect: combo,
                popTriggered: false,
                landed: false,
            });
            flushed++;
        }

        if (flushed > 0) {
            if (!this.isFeverActive()) {
                const gain = computeFeverGain(flushed);
                this.fever = Math.min(TIDY_RULES.feverMax, this.fever + gain);
                if (this.fever >= TIDY_RULES.feverMax) {
                    this._activateFever(TIDY_RULES.feverAutoDurationSec, false);
                }
            }
            const clutchSave = beforeCount >= this.holdMaxSlots - 1 && this.holdSlots.length <= this.holdMaxSlots - 2;
            if (clutchSave) this._triggerCompanionJoy('★');
            this.events.push({ type: 'hold_flush', count: flushed, category: firstCat, clutchSave });
        }
        return flushed;
    }

    /** Routes a tapped item or chain either straight into a matching Active Box OR into the 6-Slot Hold Bar! */
    private _routeTapGroup(anchorOrSingle: TidyItem): void {
        const group: TidyItem[] = [anchorOrSingle];
        let chainToRemove: TidyChain | undefined;

        if (anchorOrSingle.isAnchor && anchorOrSingle.chainId !== null) {
            chainToRemove = this.getChainById(anchorOrSingle.chainId);
            if (chainToRemove) {
                if (chainToRemove.type === 'wooden_tray') {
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

        this.recomputeOcclusion(true);
        this._applyAvalancheBump(anchorOrSingle.x, anchorOrSingle.y, -1, null, 1.0);

        const activeSlotIdx = this.findActiveBoxSlotForCategory(anchorOrSingle.category);
        const burstN = group.length;

        if (activeSlotIdx !== -1) {
            // MATCHES AN ACTIVE TOP BOX -> Direct staggered parabolic flight + Chain Overflow Borrowing!
            const box = this.activeBoxes[activeSlotIdx]!;
            const rect = this.getActiveBoxRect(activeSlotIdx);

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
                let destBox = box;
                let destRect = rect;
                if (destBox.assignedCount >= destBox.capacity) {
                    if (this._borrowQueuedCapacity(it.category)) {
                        destBox.capacity++;
                    } else {
                        const otherIdx = (activeSlotIdx === 0 ? 1 : 0) as 0 | 1;
                        const otherBox = this.activeBoxes[otherIdx];
                        if (otherBox && otherBox.category === it.category && otherBox.assignedCount < otherBox.capacity) {
                            destBox = otherBox;
                            destRect = this.getActiveBoxRect(otherIdx);
                        }
                    }
                }
                destBox.assignedCount++;
                this._recordCodexItem(it.type);
                this._checkSpecialCollectedItem(it);
                const { combo, score } = this._bumpComboAndScore();

                this.flyingItems.push({
                    item: it,
                    startX: it.x,
                    startY: it.y,
                    targetX: destRect.centerX + (i === 0 ? 0 : (i % 2 === 0 ? 1 : -1) * 14),
                    targetY: destRect.centerY,
                    category: it.category,
                    dest: 'box',
                    targetBoxId: destBox.id,
                    targetHoldUid: null,
                    delaySec: i * TIDY_RULES.chainStaggerSec,
                    elapsedSec: 0,
                    durSec: TIDY_RULES.flyDurationSec,
                    scoreAwarded: score,
                    comboAtCollect: combo,
                    popTriggered: false,
                    landed: false,
                });
            }

            if (
                chainToRemove?.type === 'magnet' &&
                burstN >= TIDY_RULES.megaMagnetThreshold &&
                this.getRemainingCount() > 0
            ) {
                const bonusSec = TIDY_RULES.megaMagnetBonusSec;
                this.timeLeftSec = Math.min(this.maxTimeSec + 10, this.timeLeftSec + bonusSec);
                this.events.push({
                    type: 'flow_time_bonus',
                    x: rect.centerX,
                    y: rect.centerY,
                    bonusSec,
                    reason: 'mega_magnet',
                });
            }

            if (this.items.length === 0 && this.holdSlots.length === 0 && (burstN >= 2 || this.isFeverActive())) {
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
            return;
        }

        // DOES NOT MATCH EITHER ACTIVE BOX -> Smart Same-Category Grouping inside Bottom 7-Slot Hold Bar!
        this.timeSinceLastCollectSec = 0;
        this.idleHintItemId = null;
        for (let i = 0; i < group.length; i++) {
            const it = group[i];
            // Group matching categories neatly side-by-side (like top-grossing Emergency Tidy / Slot-Sort!)
            let insertIdx = this.holdSlots.length;
            for (let s = this.holdSlots.length - 1; s >= 0; s--) {
                if (this.holdSlots[s].category === it.category) {
                    insertIdx = s + 1;
                    break;
                }
            }
            // Snapshot current displayX on existing slots before splice so shifted tiles glide smoothly right!
            for (let s = 0; s < this.holdSlots.length; s++) {
                if (this.holdSlots[s].displayX === undefined) {
                    this.holdSlots[s].displayX = this.getHoldSlotRect(s).centerX;
                }
            }
            const uid = this._nextId++;
            const hRect = this.getHoldSlotRect(Math.min(insertIdx, this.holdMaxSlots - 1));
            this.holdSlots.splice(insertIdx, 0, {
                uid,
                item: it,
                category: it.category,
                arrived: false,
                popAnim: 0,
                displayX: hRect.centerX,
            });
            // Re-target any already in-flight Hold Bar items whose slot index just shifted right
            for (let fIdx = 0; fIdx < this.flyingItems.length; fIdx++) {
                const fl = this.flyingItems[fIdx];
                if (fl.dest === 'hold' && fl.targetHoldUid !== null) {
                    const curIdx = this.holdSlots.findIndex((sl) => sl.uid === fl.targetHoldUid);
                    if (curIdx >= 0) {
                        fl.targetX = this.getHoldSlotRect(Math.min(curIdx, this.holdMaxSlots - 1)).centerX;
                    }
                }
            }
            this.flyingItems.push({
                item: it,
                startX: it.x,
                startY: it.y,
                targetX: hRect.centerX,
                targetY: hRect.centerY,
                category: it.category,
                dest: 'hold',
                targetBoxId: null,
                targetHoldUid: uid,
                delaySec: i * 0.045,
                elapsedSec: 0,
                durSec: TIDY_RULES.holdFlyDurationSec,
                scoreAwarded: 0,
                comboAtCollect: this.combo,
                popTriggered: false,
                landed: false,
            });
        }
        this.events.push({
            type: 'hold_park',
            x: anchorOrSingle.x,
            y: anchorOrSingle.y,
            category: anchorOrSingle.category,
            count: this.holdSlots.length,
            max: this.holdMaxSlots,
        });
        if (this.holdSlots.length >= this.holdMaxSlots - 1) {
            this.holdDangerFlash = 0.75;
            this.events.push({
                type: 'hold_danger',
                count: this.holdSlots.length,
                max: this.holdMaxSlots,
            });
        }
    }

    private _completeAndRotateBox(slotIdx: 0 | 1): void {
        const box = this.activeBoxes[slotIdx];
        if (!box) return;
        const rect = this.getActiveBoxRect(slotIdx);
        const perks = getActiveCompanionPerks(this.profile);
        const isRushHit = box.isRushOrder && this.rushOrderActive;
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
        this.sealedBoxCount++;
        recordQuestProgress(this.profile, 'bins_cleared', 1, false, this.dailyDateKey);
        this._triggerCompanionJoy(isRushHit ? '★' : '♪');

        const remItems = this.getRemainingCount();
        if (isRushHit && remItems > 0) {
            const rSec = TIDY_RULES.rushOrderBonusSec;
            this.timeLeftSec = Math.min(this.maxTimeSec + 12, this.timeLeftSec + rSec);
            this.events.push({
                type: 'rush_order_complete',
                x: rect.centerX,
                y: rect.centerY,
                category: box.category,
                bonusSec: rSec,
                bonusScore: TIDY_RULES.rushOrderBonusScore,
            });
        } else if (
            remItems > 0 &&
            (this.blueprint.difficultyTier === 'hard' ||
                this.blueprint.difficultyTier === 'elite' ||
                this.mode === 'daily')
        ) {
            const fSec = TIDY_RULES.binClearTimeBonusSec;
            this.timeLeftSec = Math.min(this.maxTimeSec + 10, this.timeLeftSec + fSec);
            this.events.push({
                type: 'flow_time_bonus',
                x: rect.centerX,
                y: rect.centerY,
                bonusSec: fSec,
                reason: 'bin_clear',
            });
        }

        if (!this.isFeverActive() && remItems > 0) {
            const extraFever = TIDY_RULES.binClearFeverGain + (isRushHit ? TIDY_RULES.rushOrderBonusFever : 0);
            this.fever = Math.min(TIDY_RULES.feverMax, this.fever + extraFever);
            if (this.fever >= TIDY_RULES.feverMax) {
                this._activateFever(TIDY_RULES.feverAutoDurationSec, false);
            }
        }

        const bin = this.getBin(box.category);
        if (bin.totalCount > 0 && bin.collectedCount >= bin.totalCount) {
            bin.clearedAwarded = true;
        }

        this.events.push({
            type: 'box_sealed',
            x: rect.centerX,
            y: rect.centerY,
            category: box.category,
            bonusScore,
            bonusCoins,
            remainingBoxes: this.boxQueue.length,
        });
        this.events.push({
            type: 'bin_cleared',
            x: rect.centerX,
            y: rect.centerY,
            category: box.category,
            bonusScore,
            bonusCoins,
        });

        // Slide in the next distinct-category box & auto-flush matching Hold Bar items immediately!
        this._promoteBoxIntoSlot(slotIdx, true);
        this._flushHoldBarToActiveBoxes();
    }

    private _checkHoldBarOverflow(): boolean {
        if (this.phase !== 'play') return false;
        if (this.holdSlots.length < this.holdMaxSlots) return false;
        // Wait until all flying items land (an in-flight box fill might seal a box and flush Hold Bar!)
        if (this.flyingItems.length > 0) return false;
        // Try one final flush in case an active box matches
        if (this._flushHoldBarToActiveBoxes() > 0) return false;
        if (this.holdSlots.length < this.holdMaxSlots) return false;

        this.draggingItemId = null;
        this.pointerDown = false;
        this.failReason = 'hold_full';
        const rem = this.getRemainingCount();
        if (!this.reviveUsedThisLevel) {
            this.phase = 'revive';
            this.events.push({ type: 'clutch_revive', remaining: rem, reason: 'hold_full' });
        } else {
            this._recordCampaignFail();
            this.phase = 'fail';
            this.events.push({ type: 'fail', remaining: rem, reason: 'hold_full' });
        }
        return true;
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
                if (f.dest !== 'hold') {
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
            }
            f.elapsedSec += dt;
            const t = Math.min(1, f.elapsedSec / Math.max(0.01, f.durSec));
            const ease = 1 - Math.pow(1 - t, 3);
            f.item.x = f.startX + (f.targetX - f.startX) * ease;
            const lift = f.dest === 'hold' ? TIDY_RULES.flyLiftHeight * 0.45 : TIDY_RULES.flyLiftHeight;
            f.item.y = f.startY + (f.targetY - f.startY) * ease - Math.sin(ease * Math.PI) * lift;
            const endSc = f.dest === 'hold' ? 0.68 : TIDY_RULES.flyEndScale;
            const peakPop = Math.sin(ease * Math.PI) * (f.dest === 'hold' ? 0.14 : 0.24);
            f.item.scale = f.item.baseScale * (1.02 + peakPop - (1.02 - endSc) * ease);
            f.item.rot += dt * (f.dest === 'hold' ? 4.5 : 7);

            if (t >= 1) {
                f.landed = true;
                this.flyingItems.splice(i, 1);

                if (f.dest === 'hold') {
                    const slot = this.holdSlots.find((s) => s.uid === f.targetHoldUid);
                    if (slot) {
                        slot.arrived = true;
                        slot.popAnim = 0.24;
                    }
                    this._flushHoldBarToActiveBoxes();
                    continue;
                }

                // Landed in Active Box or Direct Queue Completion
                const bin = this.getBin(f.category);
                bin.collectedCount++;
                bin.bounce = 0.30;
                bin.recentItems.push({ type: f.item.type, colorPrimary: f.item.colorPrimary });
                if (bin.recentItems.length > 4) bin.recentItems.shift();

                if (f.dest === 'box' && f.targetBoxId !== null) {
                    const slotIdx = this.activeBoxes.findIndex((b) => b && b.id === f.targetBoxId);
                    if (slotIdx === 0 || slotIdx === 1) {
                        const box = this.activeBoxes[slotIdx]!;
                        const rect = this.getActiveBoxRect(slotIdx);
                        box.landedCount++;
                        box.bounce = 0.30;
                        box.recentItems.push({ type: f.item.type, colorPrimary: f.item.colorPrimary });
                        if (box.recentItems.length > 6) box.recentItems.shift();
                        this.events.push({
                            type: 'bin_land',
                            x: rect.centerX,
                            y: rect.centerY,
                            category: f.category,
                            fillRatio: Math.min(1, box.landedCount / Math.max(1, box.capacity)),
                        });
                        if (box.landedCount >= box.capacity) {
                            this._completeAndRotateBox(slotIdx);
                        }
                        continue;
                    }
                }

                const qRect = this.getQueueBoxRect();
                this.events.push({
                    type: 'bin_land',
                    x: qRect.centerX,
                    y: qRect.centerY,
                    category: f.category,
                    fillRatio: 1,
                });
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
        // Fair tactical reward: Golden Flow frees up to 2 parked Hold Bar items (never wipes the desk!)
        this._flushHoldBarPartial(TIDY_RULES.goldenFlowFreeHoldCount, 'fever');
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
        let bestDirectFree: TidyItem | null = null;
        let bestDirectFreeScore = -Infinity;
        let bestMarginFree: TidyItem | null = null;
        let bestMarginFreeScore = -Infinity;
        let bestBlocked: TidyItem | null = null;
        let bestBlockedScore = -Infinity;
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
                const isDirectBodyHit = dSq <= it.radius * it.radius || isTrayHandleGrab;
                const score =
                    it.z +
                    (isTrayHandleGrab ? 5000 : it.isAnchor && dSq <= it.radius * it.radius ? 4.0 : 0);
                if (!it.occluded) {
                    if (isDirectBodyHit) {
                        if (score > bestDirectFreeScore) {
                            bestDirectFreeScore = score;
                            bestDirectFree = it;
                        }
                    } else if (score > bestMarginFreeScore) {
                        bestMarginFreeScore = score;
                        bestMarginFree = it;
                    }
                } else if (score > bestBlockedScore) {
                    bestBlockedScore = score;
                    bestBlocked = it;
                }
                // Track direct center hit on an unsealed, unoccluded anchor for smart anti-misclick assist!
                if (
                    it.isAnchor &&
                    it.type !== 'wooden_tray' &&
                    !it.occluded &&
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

        const best = bestDirectFree ?? bestMarginFree ?? bestBlocked;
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

    /** Picks highest-value unoccluded target matching an active box when player pauses >= 4.5s! */
    private _pickBestIdleHintItemId(): number | null {
        if (this.items.length === 0) return null;
        const isActiveCat = (cat: TidyCategory): boolean => this.findActiveBoxSlotForCategory(cat) >= 0;

        // 1. Prefer an unoccluded, unsealed chain anchor whose category matches an active box!
        let bestAnchor: TidyItem | null = null;
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (!it.isAnchor || it.occluded) continue;
            if (this.getTapeForItem(it.id) || this.getFrostForItem(it.id)) continue;
            const match = isActiveCat(it.category);
            if (!bestAnchor) {
                bestAnchor = it;
            } else if (match && !isActiveCat(bestAnchor.category)) {
                bestAnchor = it;
            } else if (
                match === isActiveCat(bestAnchor.category) &&
                this.rushOrderActive &&
                it.category === this.rushOrderCat &&
                bestAnchor.category !== this.rushOrderCat
            ) {
                bestAnchor = it;
            } else if (match === isActiveCat(bestAnchor.category) && it.z > bestAnchor.z) {
                bestAnchor = it;
            }
        }
        if (bestAnchor) return bestAnchor.id;

        // 2. Otherwise highlight an unoccluded loose item matching an active box!
        let bestMatchLoose: TidyItem | null = null;
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (it.occluded || !isActiveCat(it.category)) continue;
            if (!bestMatchLoose || it.z > bestMatchLoose.z) bestMatchLoose = it;
        }
        if (bestMatchLoose) return bestMatchLoose.id;

        // 3. Otherwise highlight top-most sealed item or unoccluded item!
        let bestSealed: TidyItem | null = null;
        for (let i = 0; i < this.items.length; i++) {
            const it = this.items[i];
            if (this.getTapeForItem(it.id) || this.getFrostForItem(it.id)) {
                if (!bestSealed || it.z > bestSealed.z) bestSealed = it;
            }
        }
        if (bestSealed) return bestSealed.id;

        let top = this.items[0];
        for (let i = 1; i < this.items.length; i++) {
            if (!this.items[i].occluded && (top.occluded || this.items[i].z > top.z)) top = this.items[i];
        }
        return top.id;
    }

    /** Context-aware post-fail diagnostic coaching tip tailored to what actually slowed the player down! */
    public getFailDiagnosticTip(): string {
        if (this.failReason === 'hold_full') {
            return '暂存槽塞满啦！优先点顶部当前箱子品类，或用「风暴」一键清槽!';
        }
        const unrippedTapes = this.tapeSeals.filter((s) => !s.ripped).length;
        const unshatteredFrost = this.frostSeals.filter((s) => !s.shattered).length;
        const sealsLeft = unrippedTapes + unshatteredFrost;
        if (sealsLeft > 0) {
            return `还有 ${sealsLeft} 处胶带/霜冻未破，连点破封或用「震散」一键清障!`;
        }
        const anchorsLeft = this.getRemainingAnchorCount();
        if (anchorsLeft > 0) {
            return `桌面上还剩 ${anchorsLeft} 个关键件未点，清开遮挡后一抽直接装满整箱!`;
        }
        if (this.rushOrderActive && this.rushOrderCat) {
            const catName = CATEGORIES.find((c) => c.id === this.rushOrderCat)?.nameZh ?? '急单箱';
            return `优先装满顶部「${catName}」急单，可直接赢取 +5 秒加时与黄金蓄力!`;
        }
        return '技巧：对照顶部 2 个当前箱子点选杂物，攒满箱子自动清空暂存槽!';
    }

    /** 0..1 completion progress for Fail Modal progress bar! */
    public getCompletionRatio(): number {
        if (this.initialItemCount <= 0) return 0;
        const done = Math.max(0, this.initialItemCount - this.getRemainingCount());
        return Math.max(0, Math.min(1, done / this.initialItemCount));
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
