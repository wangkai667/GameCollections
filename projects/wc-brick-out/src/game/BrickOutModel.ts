/**
 * 《积木滑出局：Brick Out》 — Pure TypeScript Core Gameplay Model & Deterministic 60Hz Simulation.
 * Strictly zero Laya dependency so every rule, mechanic, booster, undo, DDA & solver integration
 * can be verified headlessly in Node tests.
 */

import {
    BoardMaskKind,
    BoosterKind,
    BRICK_FEEL,
    BRICK_RULES,
    BrickColor,
    BrickConfig,
    BrickDir,
    BrickShapeId,
    computeBrickClearScore,
    computeFlowGain,
    computeLevelBlueprint,
    computeStarRating,
    DifficultyTier,
    DIR_VECTORS,
    GameMode,
    GateSide,
    getComboTierBanner,
    GridCoord,
    LAYOUT,
    LevelBlueprint,
    LevelConfig,
    LevelGates,
} from './BrickOutConfig';
import { applyPickup, previewPickup, safeDeck, CRUSHER_CAPACITY } from './BrickOutCrusher';
export { CRUSHER_CAPACITY } from './BrickOutCrusher';
import { generateLevelConfig, DeterministicRng } from './BrickOutGenerator';
import {
    advanceDailyQuest,
    BrickOutProfileV1,
    CodexEntryId,
    createDefaultProfile,
    getTodayDateKey,
    WORKSHOP_THEME_MAP,
} from './BrickOutMeta';
import {
    buildOccupancyGrid,
    evaluateBrickDag,
    solveStateSpace,
    sweepBrickOnGrid,
} from './BrickOutSolver';

export type BrickGamePhase = 'title' | 'play' | 'paused' | 'revive' | 'deadlock' | 'victory' | 'fail';

export type BrickAnimState = 'idle' | 'exiting' | 'sliding_stop' | 'bumping' | 'rattling';

export interface LiveBrick {
    layers?: readonly BrickColor[];
    concealed?: boolean;
    id: number;
    color: BrickColor;
    dir: BrickDir;
    shape: BrickShapeId;
    cells: GridCoord[];
    initialCells: GridCoord[];
    iceCount: number;
    maxIceCount: number;
    lockId: number | null;
    keyForLockId: number | null;
    slideStop: boolean;

    // Interpolated pixel offsets relative to logical grid `cells`
    animState: BrickAnimState;
    animTimer: number;
    offsetX: number;
    offsetY: number;
    prevOffsetX: number;
    prevOffsetY: number;
    velPx: number;
    stretchScale: number;

    // Micro-juice & Shredder Gate ingestion state
    squashTimer: number;
    squashAmp: number;
    squashAxis: 'x' | 'y';
    flashTimer: number;
    awakeTimer: number;
    iceCrackTimer: number;
    lockSnapTimer: number;
    marchingAntsTimer: number;
    pressHeld: boolean;
    dragPreviewX: number;
    dragPreviewY: number;

    // Shredder Gate progressive clipping & stud-ratchet telemetry
    shredActive: boolean;
    shredProgress: number;
    studsShredded: number;
    totalSpanAlongDir: number;
    shredGateIndices: number[];
}

export interface BoardLayoutMetrics {
    rows: number;
    cols: number;
    cellSize: number;
    gridW: number;
    gridH: number;
    gridLeft: number;
    gridTop: number;
    frameLeft: number;
    frameTop: number;
    frameW: number;
    frameH: number;
}

export interface BlockedRayFeedback {
    active: boolean;
    brickId: number;
    color: BrickColor;
    dir: BrickDir;
    originCells: GridCoord[];
    blockingCells: GridCoord[];
    hitObstacle: boolean;
    hitClosedGate: boolean;
    closedGateInfo: { side: GateSide; index: number } | null;
    maxAdvanceSteps: number;
    ttlSec: number;
    maxTtlSec: number;
}

export type BrickDomainEvent =
    | { type: 'pickup'; color: BrickColor; slot: number; matched: boolean; chain: number; held: number; x: number; y: number }
    | { type: 'crusher_full' }
    | {
          type: 'brick_press';
          brickId: number;
          color: BrickColor;
          cx: number;
          cy: number;
      }
    | {
          type: 'brick_exit';
          brickId: number;
          color: BrickColor;
          dir: BrickDir;
          originCells: GridCoord[];
          gateIndices: number[];
          cx: number;
          cy: number;
          combo: number;
          rapidChain: number;
          scoreGain: number;
          unlockBurst: number;
          viaBooster: boolean;
      }
    | {
          type: 'shred_stud_tick';
          brickId: number;
          color: BrickColor;
          dir: BrickDir;
          gateIndices: number[];
          studIndex: number;
          totalStuds: number;
          combo: number;
      }
    | {
          type: 'shred_complete';
          brickId: number;
          color: BrickColor;
          dir: BrickDir;
          gateIndices: number[];
      }
    | {
          type: 'brick_slide_stop';
          brickId: number;
          color: BrickColor;
          dir: BrickDir;
          advanceSteps: number;
          cx: number;
          cy: number;
      }
    | {
          type: 'brick_blocked';
          brickId: number;
          color: BrickColor;
          dir: BrickDir;
          cx: number;
          cy: number;
          impactX: number;
          impactY: number;
          mercyFree: boolean;
          hitClosedGate: boolean;
          hitObstacle: boolean;
      }
    | {
          type: 'brick_locked_rattle';
          brickId: number;
          reason: 'ice' | 'lock';
          cx: number;
          cy: number;
      }
    | {
          type: 'brick_smashed';
          brickId: number;
          color: BrickColor;
          cx: number;
          cy: number;
          unlockBurst: number;
      }
    | {
          type: 'chokepoint_burst';
          brickId: number;
          unlockBurst: number;
          cx: number;
          cy: number;
      }
    | {
          type: 'ice_shatter';
          brickId: number;
          cx: number;
          cy: number;
      }
    | {
          type: 'key_launch';
          lockId: number;
          fromX: number;
          fromY: number;
          toX: number;
          toY: number;
          targetBrickId: number;
      }
    | {
          type: 'flow_activated';
          bonusMoves: number;
      }
    | {
          type: 'combo_tier';
          combo: number;
          label: string;
          color: string;
      }
    | {
          type: 'hint_highlighted';
          brickId: number;
          actionKind: 'exit' | 'slide';
          cx: number;
          cy: number;
      }
    | {
          type: 'deadlock_detected';
      }
    | {
          type: 'level_out_of_moves';
          remainingBricks: number;
      }
    | {
          type: 'level_victory';
          stars: 1 | 2 | 3;
          coinsEarned: number;
          streakBonusCoins: number;
      };

interface UndoSnapshot {
    shuffleUsed: boolean;
    matchChain: number;
    chainLeft: number;
    slots: BrickColor[];
    maxCombo: number;
    bricks: BrickConfig[];
    movesLeft: number;
    movesUsed: number;
    clearedCount: number;
    unlockedLockIds: number[];
    score: number;
    combo: number;
    comboTimerSec: number;
    rapidChain: number;
    rapidChainTimerSec: number;
    flow: number;
    flowTimerSec: number;
    flowBonusMovesGranted: number;
}

export function computeBoardLayout(rows: number, cols: number): BoardLayoutMetrics {
    const pad = LAYOUT.gateThickness + LAYOUT.framePadding;
    const availW = LAYOUT.maxBoardOuterW - pad * 2;
    const availH = LAYOUT.maxBoardOuterH - pad * 2;
    const cellSize = Math.floor(Math.min(120, availW / Math.max(1, cols), availH / Math.max(1, rows)));
    const gridW = cols * cellSize;
    const gridH = rows * cellSize;
    const gridLeft = Math.round(LAYOUT.boardCenterX - gridW * 0.5);
    const gridTop = Math.round(LAYOUT.boardCenterY - gridH * 0.5);
    return {
        rows,
        cols,
        cellSize,
        gridW,
        gridH,
        gridLeft,
        gridTop,
        frameLeft: gridLeft - pad,
        frameTop: gridTop - pad,
        frameW: gridW + pad * 2,
        frameH: gridH + pad * 2,
    };
}

export class BrickOutModel {
    public profile: BrickOutProfileV1 = createDefaultProfile();
    public phase: BrickGamePhase = 'title';
    public mode: GameMode = 'campaign';
    public dailyDateKey: string = getTodayDateKey();

    public levelConfig!: LevelConfig;
    public blueprint!: LevelBlueprint;
    public boardLayout!: BoardLayoutMetrics;

    public bricks: LiveBrick[] = [];
    public exitingBricks: LiveBrick[] = [];
    public obstacles: GridCoord[] = [];
    public gates!: LevelGates;
    public mask: number[][] | null = null;
    public maskKind: BoardMaskKind = 'RECT';
    public difficulty: DifficultyTier = 'EASY';

    public totalInitialBricks = 0;
    public clearedCount = 0;
    public moveLimit = 0;
    public movesLeft = 0;
    public movesUsed = 0;
    public ddaBonusMovesApplied = 0;

    public readonly slots: BrickColor[] = [];
    public slotPulse = 0;
    public shuffleUsed = false;
    public matchChain = 0;
    public chainLeft = 0;
    public score = 0;
    public combo = 0;
    public maxCombo = 0;
    public comboTimerSec = 0;
    public rapidChain = 0;
    public rapidChainTimerSec = 0;
    public flow = 0;
    public flowTimerSec = 0;

    public unlockedLockIds = new Set<number>();
    public hammerArmed = false;
    public hintBrickId: number | null = null;
    public hintActionKind: 'exit' | 'slide' = 'exit';
    public hintTimerSec = 0;
    public hoveredBrickId: number | null = null;

    public levelIntroTimerSec = 0;
    public hitstopTimerSec = 0;
    public reviveUsedThisRun = false;
    public doubleCoinsClaimedThisRun = false;
    public onboardingMercyUsed = false;
    public hasSlideStopBricks = false;
    private _flowBonusMovesGrantedThisLevel = 0;

    public lastStars: 1 | 2 | 3 = 3;
    public lastBaseCoinsEarned = 0;
    public lastStreakBonusCoins = 0;
    public lastTotalCoinsEarned = 0;

    public readonly blockedRay: BlockedRayFeedback = {
        active: false,
        brickId: -1,
        color: 'RED',
        dir: 0,
        originCells: [],
        blockingCells: [],
        hitObstacle: false,
        hitClosedGate: false,
        closedGateInfo: null,
        maxAdvanceSteps: 0,
        ttlSec: 0,
        maxTtlSec: BRICK_FEEL.BLOCKED_RAY_SEC,
    };

    public blockedBumpMaxDistPx = 0;
    private _heldBrickId: number | null = null;
    private _pressStartX = 0;
    private _pressStartY = 0;
    private _bufferedTap: { brickId: number; ttlSec: number } | null = null;
    private readonly _pendingSweepQueue: { brickId: number; delaySec: number }[] = [];
    private readonly _undoStack: UndoSnapshot[] = [];
    private readonly _events: BrickDomainEvent[] = [];
    private _victoryCountdownSec = -1;

    public startLevel(
        levelId: number,
        options?: {
            mode?: GameMode;
            dailyDateKey?: string;
            customSeed?: number;
            customConfig?: LevelConfig;
            headstartBuff?: boolean;
        }
    ): void {
        this.mode = options?.mode ?? 'campaign';
        this.dailyDateKey = options?.dailyDateKey ?? getTodayDateKey();
        const lv = Math.max(1, Math.floor(levelId));

        this.blueprint = computeLevelBlueprint(lv, this.mode);
        const cfg =
            options?.customConfig ??
            generateLevelConfig(lv, {
                mode: this.mode,
                dailyDateKey: this.dailyDateKey,
                customSeed: options?.customSeed,
            });

        this.loadLevelConfig(cfg, Boolean(options?.headstartBuff));
    }

    public loadLevelConfig(cfg: LevelConfig, headstartBuff = false): void {
        this.shuffleUsed = false;
        this.matchChain = this.chainLeft = 0;
        this.slots.length = 0;
        this.slotPulse = 0;
        this.levelConfig = cfg;
        if (!this.blueprint || this.blueprint.levelId !== cfg.levelId) {
            this.blueprint = computeLevelBlueprint(cfg.levelId, this.mode);
        }
        this.difficulty = cfg.difficulty;
        this.maskKind = cfg.shapeName;
        this.mask = cfg.grid.mask ? cfg.grid.mask.map((r) => r.slice()) : null;
        this.obstacles = cfg.obstacles.map((o) => ({ r: o.r, c: o.c }));
        this.gates = {
            top: { ...cfg.gates.top, range: [...cfg.gates.top.range], openCells: [...cfg.gates.top.openCells] },
            right: { ...cfg.gates.right, range: [...cfg.gates.right.range], openCells: [...cfg.gates.right.openCells] },
            bottom: { ...cfg.gates.bottom, range: [...cfg.gates.bottom.range], openCells: [...cfg.gates.bottom.openCells] },
            left: { ...cfg.gates.left, range: [...cfg.gates.left.range], openCells: [...cfg.gates.left.openCells] },
        };
        this.boardLayout = computeBoardLayout(cfg.grid.rows, cfg.grid.cols);

        this.bricks = cfg.bricks.map((b) => this._createLiveBrick(b));
        this.exitingBricks.length = 0;
        this.totalInitialBricks = this.bricks.reduce((n,b) => n + 1 + (b.layers?.length ?? 0), 0);
        this.clearedCount = 0;
        this.hasSlideStopBricks = this.bricks.some((b) => b.slideStop);

        // Silent DDA Grace Moves when retrying a sticky level (>= 2 consecutive fails on same level)
        let ddaBonus = 0;
        if (
            this.mode === 'campaign' &&
            this.profile.lastFailedLevelId === cfg.levelId &&
            this.profile.consecutiveFailsOnLevel >= BRICK_RULES.ddaFailThreshold
        ) {
            ddaBonus = Math.min(
                BRICK_RULES.ddaMaxBonusMoves,
                this.profile.consecutiveFailsOnLevel - BRICK_RULES.ddaFailThreshold + 1
            );
        }
        this.ddaBonusMovesApplied = ddaBonus;

        const headstartMoves = headstartBuff ? BRICK_RULES.headstartBonusMoves : 0;
        this.moveLimit = cfg.moveLimit + ddaBonus + headstartMoves;
        this.movesLeft = this.moveLimit;
        this.movesUsed = 0;

        const themeSpec = WORKSHOP_THEME_MAP[this.profile.equippedTheme] ?? WORKSHOP_THEME_MAP.walnut_brass;
        const baseFlow = Math.max(
            this.blueprint.startFlowPct,
            headstartBuff ? BRICK_RULES.headstartInitFlow : 0
        );
        this.flow = Math.min(95, baseFlow + themeSpec.bonusStartFlow);
        this.flowTimerSec = 0;
        this._flowBonusMovesGrantedThisLevel = 0;

        this.score = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.comboTimerSec = 0;
        this.rapidChain = 0;
        this.rapidChainTimerSec = 0;

        this.unlockedLockIds.clear();
        this.hammerArmed = false;
        this.hintBrickId = null;
        this.hintTimerSec = 0;
        this.hoveredBrickId = null;
        this.blockedRay.active = false;
        this.blockedRay.ttlSec = 0;
        this._heldBrickId = null;
        this._bufferedTap = null;
        this._pendingSweepQueue.length = 0;
        this._undoStack.length = 0;
        this._events.length = 0;
        this._victoryCountdownSec = -1;

        this.reviveUsedThisRun = false;
        this.doubleCoinsClaimedThisRun = false;
        this.onboardingMercyUsed = false;
        this.hitstopTimerSec = 0;
        this.levelIntroTimerSec = this.blueprint.introMechanicTag ? 2.4 : 0;

        // Track discovered board mechanics in Codex
        if (this.obstacles.length > 0 && this.profile.codexCounts.stone_pillar === 0) {
            this.profile.codexCounts.stone_pillar = 1;
        }
        if (this.hasSegmentedGates() && this.profile.codexCounts.segmented_gate === 0) {
            this.profile.codexCounts.segmented_gate = 1;
        }

        this.phase = 'play';
    }

    public hasSegmentedGates(): boolean {
        const { rows, cols } = this.boardLayout;
        return (
            this.gates.top.openCells.length < cols ||
            this.gates.bottom.openCells.length < cols ||
            this.gates.left.openCells.length < rows ||
            this.gates.right.openCells.length < rows
        );
    }

    public isFlowActive(): boolean {
        return this.flowTimerSec > 0;
    }

    public getClearProgress(): number {
        if (this.totalInitialBricks <= 0) return 1;
        return Math.max(0, Math.min(1, this.clearedCount / this.totalInitialBricks));
    }

    public canUndo(): boolean {
        return this.phase === 'play' && this._undoStack.length > 0 && this._victoryCountdownSec < 0;
    }

    public getBrickById(id: number): LiveBrick | undefined {
        return this.bricks.find((b) => b.id === id);
    }

    public getBrickPixelCenter(b: { cells: readonly GridCoord[]; offsetX?: number; offsetY?: number }): {
        x: number;
        y: number;
    } {
        let sumR = 0;
        let sumC = 0;
        for (let i = 0; i < b.cells.length; i++) {
            sumR += b.cells[i].r;
            sumC += b.cells[i].c;
        }
        const avgR = sumR / Math.max(1, b.cells.length);
        const avgC = sumC / Math.max(1, b.cells.length);
        const cs = this.boardLayout.cellSize;
        return {
            x: this.boardLayout.gridLeft + (avgC + 0.5) * cs + (b.offsetX ?? 0),
            y: this.boardLayout.gridTop + (avgR + 0.5) * cs + (b.offsetY ?? 0),
        };
    }

    /**
     * Finds the brick under virtual pointer `(px, py)` with Player-Favored Touch Forgiveness (`14px` margin).
     */
    public pickBrickAtVirtualPos(px: number, py: number): LiveBrick | null {
        const { gridLeft, gridTop, gridW, gridH, cellSize } = this.boardLayout;
        // Scale edge forgiveness proportionally on dense 10x10..12x11 boards so adjacent mini-bricks stay crisp!
        const margin = Math.min(BRICK_FEEL.TOUCH_FORGIVE_PX, Math.max(8, cellSize * 0.22));
        if (
            px < gridLeft - margin ||
            px > gridLeft + gridW + margin ||
            py < gridTop - margin ||
            py > gridTop + gridH + margin
        ) {
            return null;
        }

        // 1. Direct cell hit (respecting current visual offset of sliding_stop / bumping bricks)
        for (let i = this.bricks.length - 1; i >= 0; i--) {
            const b = this.bricks[i];
            for (let j = 0; j < b.cells.length; j++) {
                const cx = gridLeft + b.cells[j].c * cellSize + b.offsetX;
                const cy = gridTop + b.cells[j].r * cellSize + b.offsetY;
                if (px >= cx && px <= cx + cellSize && py >= cy && py <= cy + cellSize) {
                    return b;
                }
            }
        }

        // 2. Player-favored edge forgiveness within `TOUCH_FORGIVE_PX`
        let bestBrick: LiveBrick | null = null;
        let bestDist: number = margin;
        const grid = this._buildCurrentGrid();

        for (let i = 0; i < this.bricks.length; i++) {
            const b = this.bricks[i];
            let minDist = Infinity;
            for (let j = 0; j < b.cells.length; j++) {
                const x0 = gridLeft + b.cells[j].c * cellSize + b.offsetX;
                const y0 = gridTop + b.cells[j].r * cellSize + b.offsetY;
                const dx = px < x0 ? x0 - px : px > x0 + cellSize ? px - (x0 + cellSize) : 0;
                const dy = py < y0 ? y0 - py : py > y0 + cellSize ? py - (y0 + cellSize) : 0;
                const d = Math.hypot(dx, dy);
                if (d < minDist) minDist = d;
            }
            if (minDist <= margin) {
                // Slightly bias toward immediately clearable bricks on near-tie seam taps
                const isReady =
                    b.iceCount === 0 &&
                    !this._isBrickLocked(b) &&
                    sweepBrickOnGrid(this.boardLayout.rows, this.boardLayout.cols, grid, this.gates, b).canExit;
                const effectiveDist = isReady ? Math.max(0, minDist - 4.5) : minDist;
                if (effectiveDist < bestDist) {
                    bestDist = effectiveDist;
                    bestBrick = b;
                }
            }
        }

        return bestBrick;
    }

    public updateHoverAtVirtualPos(px: number, py: number): void {
        if (this.phase !== 'play') {
            this.hoveredBrickId = null;
            return;
        }
        const b = this.pickBrickAtVirtualPos(px, py);
        this.hoveredBrickId = b ? b.id : null;
    }

    /**
     * Tactile Press-Down + Elastic Drag-Flick Dual Input (matches & surpasses reference video touch feel!):
     * - Pressing down squishes the LEGO block into the baseplate (`0.92x`) with a crisp plastic click;
     * - Nudging >= 16px along its slide direction fires mid-gesture; releasing fires immediately as a tap!
     */
    public beginBrickPress(px: number, py: number): boolean {
        if (this.phase !== 'play' || this._victoryCountdownSec >= 0) return false;
        const brick = this.pickBrickAtVirtualPos(px, py);
        if (!brick) return false;

        if (this.hammerArmed) {
            return this.tapBrickById(brick.id);
        }

        this._releaseHeldBrickVisual();
        this._heldBrickId = brick.id;
        this._pressStartX = px;
        this._pressStartY = py;
        brick.pressHeld = true;
        brick.dragPreviewX = 0;
        brick.dragPreviewY = 0;

        const c = this.getBrickPixelCenter(brick);
        this._events.push({ type: 'brick_press', brickId: brick.id, color: brick.color, cx: c.x, cy: c.y });
        return true;
    }

    public updateBrickDrag(px: number, py: number): void {
        if (this._heldBrickId === null || this.phase !== 'play') return;
        const brick = this.getBrickById(this._heldBrickId);
        if (!brick) {
            this._heldBrickId = null;
            return;
        }
        const dx = px - this._pressStartX;
        const dy = py - this._pressStartY;
        const { dr, dc } = DIR_VECTORS[brick.dir];
        const along = dx * dc + dy * dr;
        const perp = Math.abs(dx * dr + dy * dc);

        // If user flicks >= 16px toward the brick's exit axis (or >= 22px total drag), trigger immediately mid-swipe!
        if (along >= BRICK_FEEL.FLICK_TRIGGER_PX) {
            const id = brick.id;
            this._releaseHeldBrickVisual();
            this.tapBrickById(id);
            return;
        }

        // Otherwise physically spring-nudge the LEGO block under the player's thumb!
        const clampedAlong = Math.max(-5, Math.min(BRICK_FEEL.DRAG_PREVIEW_MAX_PX, along * 0.72));
        const clampedCross = Math.max(-3.5, Math.min(3.5, (dx * Math.abs(dr) + dy * Math.abs(dc)) * 0.18));
        if (perp > 68 && along < -24) {
            // Dragged far off sideways -> cancel hold cleanly without firing accidental wrong move
            this._releaseHeldBrickVisual();
            return;
        }
        brick.dragPreviewX = dc * clampedAlong + (dr !== 0 ? clampedCross : 0);
        brick.dragPreviewY = dr * clampedAlong + (dc !== 0 ? clampedCross : 0);
    }

    public endBrickPress(): boolean {
        if (this._heldBrickId === null) return false;
        const id = this._heldBrickId;
        this._releaseHeldBrickVisual();
        return this.tapBrickById(id);
    }

    private _releaseHeldBrickVisual(): void {
        if (this._heldBrickId !== null) {
            const b = this.getBrickById(this._heldBrickId);
            if (b) {
                b.pressHeld = false;
                b.dragPreviewX = 0;
                b.dragPreviewY = 0;
            }
            this._heldBrickId = null;
        }
    }

    /** Primary single-finger board tap handler (returns true if tap interacted with a brick) */
    public onBoardTap(px: number, py: number): boolean {
        if (this.phase !== 'play' || this._victoryCountdownSec >= 0) return false;
        const brick = this.pickBrickAtVirtualPos(px, py);
        if (!brick) return false;
        return this.tapBrickById(brick.id);
    }

    /** Direct tap by `brickId` (used by pointer input, input buffer & deterministic unit tests) */
    public tapBrickById(brickId: number): boolean {
        if (this.phase !== 'play' || this._victoryCountdownSec >= 0) return false;
        const brick = this.getBrickById(brickId);
        if (!brick) return false;

        // Armed Hammer Mode: smash ANY brick on the board immediately with 0 move cost!
        if (this.hammerArmed) {
            if (brick.concealed) return false;
            return this._executeHammerOnBrick(brick);
        }

        // If a Sweep stagger is mid-flight, buffer the tap so it auto-fires as soon as Sweep finishes;
        // if this brick was still recoiling from an earlier bump/rattle, cancel recoil and act immediately!
        if (this._pendingSweepQueue.length > 0) {
            this._bufferedTap = { brickId: brick.id, ttlSec: Math.max(0.22, BRICK_FEEL.INPUT_BUFFER_SEC) };
            return true;
        }
        if (brick.animState === 'bumping' || brick.animState === 'rattling') {
            brick.animState = 'idle';
            brick.animTimer = 0;
            brick.offsetX = 0;
            brick.offsetY = 0;
        }

        return this._attemptMoveBrick(brick);
    }

    private _attemptMoveBrick(brick: LiveBrick): boolean {
        const center = this.getBrickPixelCenter(brick);

        // 1. Check Ice Lock (no move penalty — friendly rattle feedback)
        if (brick.iceCount > 0) {
            brick.animState = 'rattling';
            brick.animTimer = BRICK_FEEL.LOCKED_RATTLE_SEC;
            this._events.push({ type: 'brick_locked_rattle', brickId: brick.id, reason: 'ice', cx: center.x, cy: center.y });
            return true;
        }

        // 2. Check Brass Padlock (no move penalty — friendly rattle feedback)
        if (this._isBrickLocked(brick)) {
            brick.animState = 'rattling';
            brick.animTimer = BRICK_FEEL.LOCKED_RATTLE_SEC;
            this._events.push({ type: 'brick_locked_rattle', brickId: brick.id, reason: 'lock', cx: center.x, cy: center.y });
            return true;
        }

        const { rows, cols, cellSize } = this.boardLayout;
        const grid = this._buildCurrentGrid();
        const sw = sweepBrickOnGrid(rows, cols, grid, this.gates, brick);

        // Clear Hint highlight once player acts
        if (this.hintBrickId === brick.id) {
            this.hintBrickId = null;
            this.hintTimerSec = 0;
        }

        // 3. Unobstructed Path -> Instant Logical Unregister + High-Juice Slide-Out!
        if (sw.canExit) {
            this._pushUndoSnapshot();
            this.movesLeft = Math.max(0, this.movesLeft - 1);
            this.movesUsed++;
            this.profile.tutorialDone = true;
            this.blockedRay.active = false;

            this._launchBrickExit(brick, false);
            return true;
        }

        // 4. Dynamic Slide-Stop Brick with >= 1 free cell ahead -> Glide & Dock Flush!
        if (brick.slideStop && sw.maxAdvanceSteps >= 1) {
            this._pushUndoSnapshot();
            this.movesLeft = Math.max(0, this.movesLeft - 1);
            this.movesUsed++;
            this.blockedRay.active = false;

            const { dr, dc } = DIR_VECTORS[brick.dir];
            const adv = sw.maxAdvanceSteps;
            for (let i = 0; i < brick.cells.length; i++) {
                brick.cells[i] = {
                    r: brick.cells[i].r + dr * adv,
                    c: brick.cells[i].c + dc * adv,
                };
            }
            brick.offsetX = -dc * adv * cellSize;
            brick.offsetY = -dr * adv * cellSize;
            brick.prevOffsetX = brick.offsetX;
            brick.prevOffsetY = brick.offsetY;
            brick.animState = 'sliding_stop';
            brick.animTimer = 0;

            if (this.profile.codexCounts.slide_rail === 0) {
                this.profile.codexCounts.slide_rail = 1;
            }
            const newCenter = this.getBrickPixelCenter(brick);
            this._events.push({
                type: 'brick_slide_stop',
                brickId: brick.id,
                color: brick.color,
                dir: brick.dir,
                advanceSteps: adv,
                cx: newCenter.x,
                cy: newCenter.y,
            });

            this._checkPostActionState(true);
            return true;
        }

        // 5. Blocked Path -> Bump & Elastic Recoil + Highlight Exact Offending Blocker(s) + Raycast Flash!
        const isOnboardingMercy =
            this.mode === 'campaign' &&
            this.levelConfig.levelId <= BRICK_RULES.onboardingMercyMaxLevel &&
            !this.onboardingMercyUsed;

        if (isOnboardingMercy || this.mode === 'daily') {
            this.onboardingMercyUsed = true;
        } else {
            this._pushUndoSnapshot();
            this.movesLeft = Math.max(0, this.movesLeft - 1);
            this.movesUsed++;
        }

        // Break combo & rapid-chain streak gently on blocked collision
        this.combo = 0;
        this.comboTimerSec = 0;
        this.rapidChain = 0;
        this.rapidChainTimerSec = 0;

        brick.animState = 'bumping';
        brick.animTimer = 0;
        brick.marchingAntsTimer = BRICK_FEEL.MARCHING_ANTS_SEC;
        // Lunge across partial free gap (up to 0.85 cell) so impact visibly kisses the obstacle!
        const lungeCells = Math.min(0.85, sw.maxAdvanceSteps * 0.42 + BRICK_FEEL.BLOCKED_BUMP_CELL_FRAC);
        this.blockedBumpMaxDistPx = cellSize * lungeCells;

        // Trigger directional Squash & Stretch + Flash on first-contact blockers + Sympathetic Domino Jiggle behind them!
        const impactAxis: 'x' | 'y' = brick.dir === 1 || brick.dir === 3 ? 'x' : 'y';
        const { dr, dc } = DIR_VECTORS[brick.dir];
        for (let i = 0; i < sw.firstBlockerBrickIds.length; i++) {
            const blocker = this.getBrickById(sw.firstBlockerBrickIds[i]);
            if (blocker) {
                blocker.squashTimer = BRICK_FEEL.BLOCKER_SQUASH_SEC;
                blocker.squashAmp = 1.0;
                blocker.squashAxis = impactAxis;
                blocker.flashTimer = BRICK_FEEL.BLOCKER_FLASH_SEC;

                // Secondary sympathetic jiggle on bricks touching behind `blocker` along impact vector!
                for (let c = 0; c < blocker.cells.length; c++) {
                    const behindR = blocker.cells[c].r + dr;
                    const behindC = blocker.cells[c].c + dc;
                    if (behindR >= 0 && behindR < rows && behindC >= 0 && behindC < cols) {
                        const behindId = grid[behindR][behindC];
                        if (behindId > 0 && behindId !== blocker.id && behindId !== brick.id) {
                            const neighbor = this.getBrickById(behindId);
                            if (neighbor && neighbor.squashTimer <= 0.05) {
                                neighbor.squashTimer = BRICK_FEEL.BLOCKER_SQUASH_SEC * 0.72;
                                neighbor.squashAmp = 0.48;
                                neighbor.squashAxis = impactAxis;
                            }
                        }
                    }
                }
            }
        }

        // Populate visual Blocked Sweep Ray so player instantly sees the exact 1-cell Near-Miss or Gate Wall!
        this.blockedRay.active = true;
        this.blockedRay.brickId = brick.id;
        this.blockedRay.color = brick.color;
        this.blockedRay.dir = brick.dir;
        this.blockedRay.originCells = brick.cells.map((c) => ({ r: c.r, c: c.c }));
        this.blockedRay.blockingCells = sw.firstBlockingCells.map((c) => ({ r: c.r, c: c.c }));
        this.blockedRay.hitObstacle = sw.hitObstacle;
        this.blockedRay.hitClosedGate = sw.hitClosedGate;
        this.blockedRay.closedGateInfo = sw.closedGateInfo;
        this.blockedRay.maxAdvanceSteps = sw.maxAdvanceSteps;
        this.blockedRay.ttlSec = BRICK_FEEL.BLOCKED_RAY_SEC;

        let impactX = center.x;
        let impactY = center.y;
        if (sw.firstBlockingCells.length > 0) {
            const bc = sw.firstBlockingCells[0];
            impactX = this.boardLayout.gridLeft + (bc.c + 0.5) * cellSize;
            impactY = this.boardLayout.gridTop + (bc.r + 0.5) * cellSize;
        }

        this._events.push({
            type: 'brick_blocked',
            brickId: brick.id,
            color: brick.color,
            dir: brick.dir,
            cx: center.x,
            cy: center.y,
            impactX,
            impactY,
            mercyFree: isOnboardingMercy || this.mode === 'daily',
            hitClosedGate: sw.hitClosedGate,
            hitObstacle: sw.hitObstacle,
        });

        this._checkPostActionState(false);
        return true;
    }

    private _launchBrickExit(brick: LiveBrick, viaBooster: boolean): void {
        // Measure pre-removal DAG ready set so we know exact immediate `unlockBurst`!
        const readyBefore = this._computeCurrentlyExitableBrickIds();

        const center = this.getBrickPixelCenter(brick);
        const idx = this.bricks.findIndex((b) => b.id === brick.id);
        if (idx >= 0) {
            this.bricks.splice(idx, 1);
        }

        brick.pressHeld = false;
        brick.dragPreviewX = 0;
        brick.dragPreviewY = 0;
        brick.animState = 'exiting';
        brick.animTimer = 0;
        brick.velPx = BRICK_FEEL.SLIDE_INIT_SPEED_PX;
        brick.stretchScale = 1;
        brick.flashTimer = 0.065;
        brick.shredActive = false;
        brick.shredProgress = 0;
        brick.studsShredded = 0;

        let minAlong = Infinity;
        let maxAlong = -Infinity;
        const gateIdxSet = new Set<number>();
        for (let i = 0; i < brick.cells.length; i++) {
            const cell = brick.cells[i];
            const along = brick.dir === 0 || brick.dir === 2 ? cell.r : cell.c;
            const perp = brick.dir === 0 || brick.dir === 2 ? cell.c : cell.r;
            if (along < minAlong) minAlong = along;
            if (along > maxAlong) maxAlong = along;
            gateIdxSet.add(perp);
        }
        brick.totalSpanAlongDir = Math.max(1, maxAlong - minAlong + 1);
        brick.shredGateIndices = Array.from(gateIdxSet);

        this.exitingBricks.push(brick);

        this._onBrickRemovedFromGrid(brick, center.x, center.y, readyBefore, viaBooster, false);
    }

    private _onBrickRemovedFromGrid(
        brick: LiveBrick,
        cx: number,
        cy: number,
        readyBefore: Set<number>,
        viaBooster: boolean,
        smashedByHammer: boolean
    ): void {
        if (this.mode === 'daily') {
            if (brick.layers?.length) {
                const next = this._createLiveBrick({
                    ...brick, id: brick.id + 1, color: brick.layers[0], layers: brick.layers.slice(1),
                });
                next.awakeTimer = BRICK_FEEL.UNLOCK_AWAKE_SEC;
                const index = this.bricks.findIndex(b => b.id > next.id);
                this.bricks.splice(index < 0 ? this.bricks.length : index, 0, next);
            }
            const pickup = applyPickup(this.slots, brick.color);
            // Count settled pickups only. Pauses, hints and blocked taps cost no moves.
            if (pickup.matched) {
                this.score += 150;
                this.matchChain++;
                this.chainLeft = BRICK_FEEL.DAILY_CHAIN_MOVES;
            } else if (this.chainLeft > 0 && --this.chainLeft === 0) {
                this.matchChain = 0;
            }
            const bl = this.boardLayout;
            const dir = brick.dir;
            this._events.push({
                type: 'pickup', color: brick.color, slot: pickup.slot, matched: pickup.matched,
                chain: this.matchChain, held: this.slots.length,
                x: smashedByHammer ? cx : dir === 1 ? bl.gridLeft+bl.gridW : dir === 3 ? bl.gridLeft : cx,
                y: smashedByHammer ? cy : dir === 0 ? bl.gridTop : dir === 2 ? bl.gridTop+bl.gridH : cy,
            });
            this.slotPulse = 0.24;
        }
        this.clearedCount++;
        this.profile.totalBricksCleared++;
        this._recordShapeCodex(brick.shape);
        advanceDailyQuest(this.profile, 'clear_bricks', 1, this.dailyDateKey);

        // 1. Decrement Ice Counters on all remaining iced bricks!
        for (let i = 0; i < this.bricks.length; i++) {
            const other = this.bricks[i];
            if (other.iceCount > 0) {
                other.iceCount = Math.max(0, other.iceCount - 1);
                other.iceCrackTimer = 0.2;
                if (other.iceCount === 0) {
                    other.awakeTimer = BRICK_FEEL.UNLOCK_AWAKE_SEC;
                    this.profile.codexCounts.ice_crystal = (this.profile.codexCounts.ice_crystal ?? 0) + 1;
                    const oc = this.getBrickPixelCenter(other);
                    this._events.push({ type: 'ice_shatter', brickId: other.id, cx: oc.x, cy: oc.y });
                }
            }
        }

        // 2. Unlock matching Brass Padlock if this brick carried a Key!
        if (brick.keyForLockId !== null && !this.unlockedLockIds.has(brick.keyForLockId)) {
            const lid = brick.keyForLockId;
            this.unlockedLockIds.add(lid);
            this.profile.codexCounts.brass_key_lock = (this.profile.codexCounts.brass_key_lock ?? 0) + 1;
            for (let i = 0; i < this.bricks.length; i++) {
                const lockedTarget = this.bricks[i];
                if (lockedTarget.lockId === lid) {
                    lockedTarget.lockSnapTimer = BRICK_FEEL.KEY_FLIGHT_SEC;
                    lockedTarget.awakeTimer = BRICK_FEEL.UNLOCK_AWAKE_SEC;
                    const tc = this.getBrickPixelCenter(lockedTarget);
                    this._events.push({
                        type: 'key_launch',
                        lockId: lid,
                        fromX: cx,
                        fromY: cy,
                        toX: tc.x,
                        toY: tc.y,
                        targetBrickId: lockedTarget.id,
                    });
                }
            }
        }

        // 3. Measure newly unlocked ready bricks (`unlockBurst`)!
        const readyAfter = this._computeCurrentlyExitableBrickIds();
        let unlockBurst = 0;
        readyAfter.forEach((id) => {
            if (!readyBefore.has(id)) {
                unlockBurst++;
                const newlyFree = this.getBrickById(id);
                if (newlyFree) {
                    newlyFree.concealed = false;
                    newlyFree.awakeTimer = BRICK_FEEL.UNLOCK_AWAKE_SEC;
                }
            }
        });

        // 4. Combo, Rapid-Chain (<0.95s speed streak!), Score & Flow Gauge Escalation
        this.combo++;
        this.comboTimerSec = BRICK_RULES.comboWindowSec;
        if (this.rapidChainTimerSec > 0) {
            this.rapidChain++;
        } else {
            this.rapidChain = 1;
        }
        this.rapidChainTimerSec = BRICK_FEEL.RAPID_CHAIN_WINDOW_SEC;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        if (this.combo > this.profile.bestCombo) this.profile.bestCombo = this.combo;

        const scoreGain = computeBrickClearScore(this.combo, unlockBurst, this.isFlowActive());
        this.score += scoreGain;

        const tier = getComboTierBanner(this.combo);
        if (tier) {
            this._events.push({ type: 'combo_tier', combo: this.combo, label: tier.label, color: tier.color });
        }

        if (!this.isFlowActive()) {
            const rawGain = computeFlowGain(this.combo, unlockBurst, brick.cells.length);
            // On large high-brick boards (>28 bricks), pace Flow fill so fever feels earned across long chains
            const paceScale = this.totalInitialBricks > 28 ? Math.max(0.55, 28 / this.totalInitialBricks) : 1;
            this.flow = Math.min(BRICK_RULES.flowMax, this.flow + Math.max(4, Math.round(rawGain * paceScale)));
            if (this.flow >= BRICK_RULES.flowMax) {
                this.flow = BRICK_RULES.flowMax;
                this.flowTimerSec = BRICK_RULES.flowDurationSec;
                // Cap Flow bonus moves: 0 on zero-tolerance SUPER_HARD peaks, at most +1 once per level elsewhere!
                const grantBonus =
                    this.mode === 'campaign' && this.difficulty !== 'SUPER_HARD' && this._flowBonusMovesGrantedThisLevel === 0
                        ? BRICK_RULES.flowBonusMoves
                        : 0;
                if (grantBonus > 0) {
                    this.movesLeft += grantBonus;
                    this._flowBonusMovesGrantedThisLevel += grantBonus;
                }
                this._events.push({ type: 'flow_activated', bonusMoves: grantBonus });
            }
        }

        if (smashedByHammer) {
            this.hitstopTimerSec = Math.max(this.hitstopTimerSec, BRICK_FEEL.HITSTOP_HAMMER_SEC);
            this._events.push({
                type: 'brick_smashed',
                brickId: brick.id,
                color: brick.color,
                cx,
                cy,
                unlockBurst,
            });
        } else {
            this._events.push({
                type: 'brick_exit',
                brickId: brick.id,
                color: brick.color,
                dir: brick.dir,
                originCells: brick.cells.map((c) => ({ r: c.r, c: c.c })),
                gateIndices: brick.shredGateIndices.slice(),
                cx,
                cy,
                combo: this.combo,
                rapidChain: this.rapidChain,
                scoreGain,
                unlockBurst,
                viaBooster,
            });
        }

        if (unlockBurst >= BRICK_FEEL.CHOKEPOINT_BURST_MIN) {
            this.profile.totalChokepointBursts++;
            advanceDailyQuest(this.profile, 'chokepoint_bursts', 1, this.dailyDateKey);
            this.hitstopTimerSec = Math.max(this.hitstopTimerSec, BRICK_FEEL.HITSTOP_BURST_SEC);
            this._events.push({
                type: 'chokepoint_burst',
                brickId: brick.id,
                unlockBurst,
                cx,
                cy,
            });
        }

        this._checkPostActionState(false);
    }

    /** Boosters: Hint, Hammer, Sweep & Undo */
    public useBooster(kind: BoosterKind): 'activated' | 'armed' | 'disarmed' | 'empty' | 'no_target' {
        if (this.phase !== 'play' || this._victoryCountdownSec >= 0) return 'no_target';

        if (this.mode === 'daily' && kind === 'sweep') return 'no_target';
        if (kind === 'hammer') {
            if (this.hammerArmed) {
                this.hammerArmed = false;
                return 'disarmed';
            }
            if (this.profile.boosters.hammer <= 0) return 'empty';
            if (this.bricks.length === 0) return 'no_target';
            this.hammerArmed = true;
            return 'armed';
        }

        this.hammerArmed = false;

        if (kind === 'hint') {
            if (this.profile.boosters.hint <= 0) return 'empty';
            const action = this._computeOptimalHintAction();
            if (!action) return 'no_target';
            this.profile.boosters.hint--;
            this.hintBrickId = action.brickId;
            this.hintActionKind = action.kind;
            this.hintTimerSec = 4.5;
            const target = this.getBrickById(action.brickId);
            const center = target ? this.getBrickPixelCenter(target) : { x: LAYOUT.boardCenterX, y: LAYOUT.boardCenterY };
            this._events.push({
                type: 'hint_highlighted',
                brickId: action.brickId,
                actionKind: action.kind,
                cx: center.x,
                cy: center.y,
            });
            return 'activated';
        }

        if (kind === 'sweep') {
            if (this.profile.boosters.sweep <= 0) return 'empty';
            const readyIds = Array.from(this._computeCurrentlyExitableBrickIds());
            if (readyIds.length === 0) return 'no_target';
            this.profile.boosters.sweep--;
            this._pushUndoSnapshot();
            const count = Math.min(BRICK_RULES.sweepMaxBricks, readyIds.length);
            // Launch first immediately, second staggered by 70ms for crisp ASMR double-whoosh!
            const first = this.getBrickById(readyIds[0]);
            if (first) this._launchBrickExit(first, true);
            for (let i = 1; i < count; i++) {
                this._pendingSweepQueue.push({ brickId: readyIds[i], delaySec: i * 0.07 });
            }
            return 'activated';
        }

        return 'no_target';
    }

    private _executeHammerOnBrick(brick: LiveBrick): boolean {
        if (this.profile.boosters.hammer <= 0) {
            this.hammerArmed = false;
            return false;
        }
        this._pushUndoSnapshot();
        this.profile.boosters.hammer--;
        this.hammerArmed = false;
        this.blockedRay.active = false;
        if (this.hintBrickId === brick.id) {
            this.hintBrickId = null;
            this.hintTimerSec = 0;
        }

        const readyBefore = this._computeCurrentlyExitableBrickIds();
        const center = this.getBrickPixelCenter(brick);
        const idx = this.bricks.findIndex((b) => b.id === brick.id);
        if (idx >= 0) this.bricks.splice(idx, 1);

        this._onBrickRemovedFromGrid(brick, center.x, center.y, readyBefore, true, true);
        return true;
    }

    public shuffleDaily(): 'ok' | 'unavailable' | 'undo' {
        if (this.mode !== 'daily' || this.phase !== 'play' || this.shuffleUsed ||
            this._victoryCountdownSec >= 0 || this._heldBrickId !== null) return 'unavailable';

        // All layers of a footprint have the same direction. Removing any subset
        // cannot obstruct the original ID-ordered path. Only colors change.
        const pool: BrickColor[] = [];
        for (const b of this.bricks) {
            pool.push(b.color);
            if (b.layers) pool.push(...b.layers);
        }
        const rng = new DeterministicRng((this.levelConfig.metrics.seedUsed ?? 0) ^ this.clearedCount ^ 0x91b4);
        const deck = safeDeck(pool, this.slots, () => rng.next());
        if (!deck) return 'undo';
        if (deck.every((color,i) => color === pool[i])) return 'unavailable';

        this._pushUndoSnapshot();
        this.shuffleUsed = true;
        this.hintBrickId = null;
        this.hammerArmed = false;
        this.blockedRay.active = false;
        let cursor = 0;
        for (const b of this.bricks) {
            b.color = deck[cursor++];
            const count = b.layers?.length ?? 0;
            b.layers = deck.slice(cursor, cursor + count);
            cursor += count;
            b.awakeTimer = BRICK_FEEL.UNLOCK_AWAKE_SEC;
        }
        return 'ok';
    }

    public undoLastMove(): boolean {
        if (this._victoryCountdownSec >= 0 || (this.phase !== 'play' && this.phase !== 'deadlock') || this._undoStack.length === 0) {
            return false;
        }
        const snap = this._undoStack.pop()!;
        this.bricks = snap.bricks.map((b) => this._createLiveBrick(b));
        this.exitingBricks.length = 0;
        this._pendingSweepQueue.length = 0;
        this._bufferedTap = null;
        this._heldBrickId = null;
        this.shuffleUsed = snap.shuffleUsed;
        this.matchChain = snap.matchChain;
        this.chainLeft = snap.chainLeft;
        this.slots.splice(0, this.slots.length, ...snap.slots);
        this.slotPulse = 0;
        this.maxCombo = snap.maxCombo;
        this.hintBrickId = null;
        this.movesLeft = snap.movesLeft;
        this.movesUsed = snap.movesUsed;
        this.clearedCount = snap.clearedCount;
        this.unlockedLockIds = new Set<number>(snap.unlockedLockIds);
        this.score = snap.score;
        this.combo = snap.combo;
        this.comboTimerSec = snap.comboTimerSec;
        this.rapidChain = snap.rapidChain;
        this.rapidChainTimerSec = snap.rapidChainTimerSec;
        this.flow = snap.flow;
        this.flowTimerSec = snap.flowTimerSec;
        this._flowBonusMovesGrantedThisLevel = snap.flowBonusMovesGranted;
        this.hammerArmed = false;
        this.blockedRay.active = false;
        this.phase = 'play';
        return true;
    }

    /** Clutch Revive: +3 Moves + thaws 1 layer of ice on all iced bricks (and resets trapped slide-stop offsets if deadlocked!) */
    public applyClutchRevive(): boolean {
        if (this.phase !== 'revive' && this.phase !== 'deadlock') return false;
        const wasDeadlock = this.phase === 'deadlock';
        this.reviveUsedThisRun = true;
        this.movesLeft += BRICK_RULES.reviveBonusMoves;
        for (let i = 0; i < this.bricks.length; i++) {
            const b = this.bricks[i];
            if (b.animState === 'bumping' || b.animState === 'rattling') {
                b.animState = 'idle';
                b.animTimer = 0;
                b.offsetX = 0;
                b.offsetY = 0;
            }
            if (b.iceCount > 0) {
                b.iceCount = Math.max(0, b.iceCount - 1);
                if (b.iceCount === 0) b.awakeTimer = BRICK_FEEL.UNLOCK_AWAKE_SEC;
            }
            if (wasDeadlock && b.slideStop) {
                // Return slide-stop bricks to initial cells if space is empty so deadlock unlocks cleanly
                const otherBricks = this.bricks.filter((o) => o.id !== b.id);
                const occ = buildOccupancyGrid(this.boardLayout.rows, this.boardLayout.cols, this.obstacles, otherBricks);
                const canRestore = b.initialCells.every((c) => occ[c.r][c.c] === -1);
                if (canRestore) {
                    b.cells = b.initialCells.map((c) => ({ r: c.r, c: c.c }));
                    b.offsetX = 0;
                    b.offsetY = 0;
                    b.prevOffsetX = 0;
                    b.prevOffsetY = 0;
                }
            }
        }
        this.phase = 'play';
        return true;
    }

    public declineReviveAndFail(): void {
        if (this.phase !== 'revive' && this.phase !== 'deadlock') return;
        this._completeFail();
    }

    public claimDoubleVictoryCoins(): number {
        if (this.phase !== 'victory' || this.doubleCoinsClaimedThisRun || this.lastTotalCoinsEarned <= 0) {
            return 0;
        }
        this.doubleCoinsClaimedThisRun = true;
        const extra = this.lastTotalCoinsEarned;
        this.profile.coins += extra;
        return extra;
    }

    /** Fixed 60Hz Simulation Step (`dt = 1/60`) */
    public step(dt: number): void {
        this.slotPulse = Math.max(0, this.slotPulse - dt);
        // Snapshot previous visual offsets for 60Hz/120Hz render interpolation
        for (let i = 0; i < this.bricks.length; i++) {
            const b = this.bricks[i];
            b.prevOffsetX = b.offsetX;
            b.prevOffsetY = b.offsetY;
        }
        for (let i = 0; i < this.exitingBricks.length; i++) {
            const eb = this.exitingBricks[i];
            eb.prevOffsetX = eb.offsetX;
            eb.prevOffsetY = eb.offsetY;
        }

        if (this.levelIntroTimerSec > 0) {
            this.levelIntroTimerSec = Math.max(0, this.levelIntroTimerSec - dt);
        }
        if (this.hintTimerSec > 0) {
            this.hintTimerSec = Math.max(0, this.hintTimerSec - dt);
            if (this.hintTimerSec <= 0) this.hintBrickId = null;
        }
        if (this.blockedRay.active) {
            this.blockedRay.ttlSec -= dt;
            if (this.blockedRay.ttlSec <= 0) {
                this.blockedRay.active = false;
            }
        }

        // Micro-hitstop pauses board VFX motion briefly for impact punch, never input!
        if (this.hitstopTimerSec > 0) {
            this.hitstopTimerSec = Math.max(0, this.hitstopTimerSec - dt);
            return;
        }

        if (this.phase !== 'play') return;

        // Combo, Rapid-Chain & Golden Flow timers
        if (this.combo > 0) {
            this.comboTimerSec -= dt;
            if (this.comboTimerSec <= 0) {
                this.combo = 0;
                this.comboTimerSec = 0;
            }
        }
        if (this.rapidChain > 0) {
            this.rapidChainTimerSec -= dt;
            if (this.rapidChainTimerSec <= 0) {
                this.rapidChain = 0;
                this.rapidChainTimerSec = 0;
            }
        }
        if (this.flowTimerSec > 0) {
            this.flowTimerSec -= dt;
            this.flow = Math.max(0, (this.flowTimerSec / BRICK_RULES.flowDurationSec) * BRICK_RULES.flowMax);
            if (this.flowTimerSec <= 0) {
                this.flowTimerSec = 0;
                this.flow = 0;
            }
        }

        // Staggered Sweep booster launches
        if (this._pendingSweepQueue.length > 0) {
            for (let i = this._pendingSweepQueue.length - 1; i >= 0; i--) {
                const item = this._pendingSweepQueue[i];
                item.delaySec -= dt;
                if (item.delaySec <= 0) {
                    this._pendingSweepQueue.splice(i, 1);
                    const target = this.getBrickById(item.brickId);
                    if (target) {
                        const grid = this._buildCurrentGrid();
                        const sw = sweepBrickOnGrid(
                            this.boardLayout.rows,
                            this.boardLayout.cols,
                            grid,
                            this.gates,
                            target
                        );
                        if (sw.canExit && target.iceCount === 0 && !this._isBrickLocked(target)) {
                            this._launchBrickExit(target, true);
                        }
                    }
                }
            }
        }

        // Animate active board bricks (bumping, rattling, sliding_stop, squash, flash, awake)
        const cs = this.boardLayout.cellSize;
        for (let i = 0; i < this.bricks.length; i++) {
            const b = this.bricks[i];
            if (b.squashTimer > 0) b.squashTimer = Math.max(0, b.squashTimer - dt);
            if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - dt);
            if (b.awakeTimer > 0) b.awakeTimer = Math.max(0, b.awakeTimer - dt);
            if (b.iceCrackTimer > 0) b.iceCrackTimer = Math.max(0, b.iceCrackTimer - dt);
            if (b.lockSnapTimer > 0) b.lockSnapTimer = Math.max(0, b.lockSnapTimer - dt);
            if (b.marchingAntsTimer > 0) b.marchingAntsTimer = Math.max(0, b.marchingAntsTimer - dt);

            if (b.animState === 'bumping') {
                b.animTimer += dt;
                const dur = BRICK_FEEL.BLOCKED_BUMP_SEC;
                if (b.animTimer >= dur) {
                    b.animState = 'idle';
                    b.animTimer = 0;
                    b.offsetX = 0;
                    b.offsetY = 0;
                } else {
                    const p = b.animTimer / dur;
                    // Fast lunge forward (0..0.28), then juicy damped spring wobble rebound (0.28..1.0)!
                    const amp =
                        p < 0.28
                            ? Math.sin((p / 0.28) * (Math.PI * 0.5))
                            : Math.cos(((p - 0.28) / 0.72) * Math.PI * 1.65) * Math.exp(-4.2 * (p - 0.28));
                    const maxDist = this.blockedBumpMaxDistPx > 0 ? this.blockedBumpMaxDistPx : cs * BRICK_FEEL.BLOCKED_BUMP_CELL_FRAC;
                    const dist = maxDist * amp;
                    const { dr, dc } = DIR_VECTORS[b.dir];
                    b.offsetX = dc * dist;
                    b.offsetY = dr * dist;
                }
            } else if (b.animState === 'rattling') {
                b.animTimer -= dt;
                if (b.animTimer <= 0) {
                    b.animState = 'idle';
                    b.animTimer = 0;
                    b.offsetX = 0;
                    b.offsetY = 0;
                } else {
                    const decay = b.animTimer / BRICK_FEEL.LOCKED_RATTLE_SEC;
                    b.offsetX = Math.sin(b.animTimer * 75) * 4.5 * decay;
                    b.offsetY = 0;
                }
            } else if (b.animState === 'sliding_stop') {
                const stepPx = BRICK_FEEL.SLIDE_STOP_SPEED_PX * dt;
                const dist = Math.hypot(b.offsetX, b.offsetY);
                if (dist <= stepPx) {
                    b.offsetX = 0;
                    b.offsetY = 0;
                    b.animState = 'idle';
                    b.squashTimer = BRICK_FEEL.SLIDE_STOP_BOUNCE_SEC;
                    b.squashAmp = 0.85;
                    b.squashAxis = b.dir === 1 || b.dir === 3 ? 'x' : 'y';
                } else {
                    b.offsetX -= (b.offsetX / dist) * stepPx;
                    b.offsetY -= (b.offsetY / dist) * stepPx;
                }
            }
        }

        // Animate exiting bricks: EaseInBack squish -> high-speed acceleration -> Progressive Shredder Gate Ingestion!
        const { rows, cols } = this.boardLayout;
        for (let i = this.exitingBricks.length - 1; i >= 0; i--) {
            const eb = this.exitingBricks[i];
            eb.animTimer += dt;
            const { dr, dc } = DIR_VECTORS[eb.dir];
            if (eb.animTimer < BRICK_FEEL.SLIDE_ANTICIPATE_SEC) {
                const t = eb.animTimer / BRICK_FEEL.SLIDE_ANTICIPATE_SEC;
                const back = -BRICK_FEEL.SLIDE_ANTICIPATE_PX * Math.sin(t * Math.PI * 0.5);
                eb.offsetX = dc * back;
                eb.offsetY = dr * back;
                eb.stretchScale = 0.92;
                continue;
            }

            if (eb.shredActive) {
                // Engage tactile shredder-blade ingestion pace so every stud visibly slices into the white-hot gate!
                // Gently speeds up during rapid chains so fast tapping never feels bottlenecked.
                const feedCap = BRICK_FEEL.SHRED_FEED_SPEED_PX + Math.min(280, Math.max(0, this.rapidChain - 1) * 70);
                eb.velPx = Math.min(eb.velPx, feedCap);
            } else {
                eb.velPx += BRICK_FEEL.SLIDE_ACCEL_PX * dt;
            }
            eb.offsetX += dc * eb.velPx * dt;
            eb.offsetY += dr * eb.velPx * dt;
            eb.stretchScale = eb.shredActive
                ? 1.0
                : Math.min(1.08, 1 + Math.max(0, eb.velPx - BRICK_FEEL.SLIDE_INIT_SPEED_PX) / 12000);

            // Exact leading & trailing pixel distance remaining to inner mouth of the Color Shredder Gate!
            let minR = Infinity;
            let maxR = -Infinity;
            let minC = Infinity;
            let maxC = -Infinity;
            for (let k = 0; k < eb.cells.length; k++) {
                const cell = eb.cells[k];
                if (cell.r < minR) minR = cell.r;
                if (cell.r > maxR) maxR = cell.r;
                if (cell.c < minC) minC = cell.c;
                if (cell.c > maxC) maxC = cell.c;
            }

            let leadRem = 0;
            let trailRem = 0;
            if (eb.dir === 0) {
                leadRem = minR * cs + eb.offsetY;
                trailRem = (maxR + 1) * cs + eb.offsetY;
            } else if (eb.dir === 2) {
                leadRem = (rows - 1 - maxR) * cs - eb.offsetY;
                trailRem = (rows - minR) * cs - eb.offsetY;
            } else if (eb.dir === 1) {
                leadRem = (cols - 1 - maxC) * cs - eb.offsetX;
                trailRem = (cols - minC) * cs - eb.offsetX;
            } else {
                leadRem = minC * cs + eb.offsetX;
                trailRem = (maxC + 1) * cs + eb.offsetX;
            }

            if (leadRem <= 4) {
                eb.shredActive = true;
                const totalLen = Math.max(cs, trailRem - leadRem);
                const eatenPx = Math.max(0, -leadRem + 4);
                eb.shredProgress = Math.min(1, eatenPx / totalLen);

                const studsNow = Math.min(eb.totalSpanAlongDir, Math.floor(eatenPx / (cs * 0.82)) + 1);
                while (eb.studsShredded < studsNow) {
                    eb.studsShredded++;
                    this._events.push({
                        type: 'shred_stud_tick',
                        brickId: eb.id,
                        color: eb.color,
                        dir: eb.dir,
                        gateIndices: eb.shredGateIndices,
                        studIndex: eb.studsShredded,
                        totalStuds: eb.totalSpanAlongDir,
                        combo: Math.max(1, this.combo),
                    });
                }
            }

            // Remove the brick the exact instant its trailing edge finishes feeding into the Shredder Gate!
            if (trailRem <= -2) {
                this._events.push({
                    type: 'shred_complete',
                    brickId: eb.id,
                    color: eb.color,
                    dir: eb.dir,
                    gateIndices: eb.shredGateIndices,
                });
                this.exitingBricks.splice(i, 1);
            }
        }

        // Consume Input Buffer if target brick is now idle & ready!
        if (this._bufferedTap && this._pendingSweepQueue.length === 0) {
            this._bufferedTap.ttlSec -= dt;
            const target = this.getBrickById(this._bufferedTap.brickId);
            if (!target || this._bufferedTap.ttlSec <= 0) {
                this._bufferedTap = null;
            } else if (target.animState === 'idle') {
                const id = target.id;
                this._bufferedTap = null;
                this._attemptMoveBrick(target);
            }
        }

        // Victory celebration countdown after final brick clears!
        if (this._victoryCountdownSec >= 0) {
            this._victoryCountdownSec -= dt;
            if (this._victoryCountdownSec <= 0) {
                this._victoryCountdownSec = -1;
                this._completeVictory();
            }
        }
    }

    public drainEvents(): BrickDomainEvent[] {
        if (this._events.length === 0) return [];
        return this._events.splice(0, this._events.length);
    }

    private _checkPostActionState(didSlideStop: boolean): void {
        if (this.mode === 'daily' && this.slots.length >= CRUSHER_CAPACITY) {
            this._events.push({ type: 'crusher_full' });
            this._completeFail();
            return;
        }
        // Priority 1: All bricks cleared -> VICTORY (even if movesLeft just hit 0 on the final brick!)
        if (this.bricks.length === 0) {
            this._pendingSweepQueue.length = 0;
            this.hitstopTimerSec = Math.max(this.hitstopTimerSec, BRICK_FEEL.HITSTOP_FINAL_SEC);
            this._victoryCountdownSec = BRICK_FEEL.VICTORY_CELEBRATE_SEC;
            return;
        }

        if (this._pendingSweepQueue.length > 0) return;

        if (this.mode === 'daily') return;
        // Priority 2: Out of moves while bricks remain -> Clutch Revive (first time) or Fail
        if (this.movesLeft <= 0) {
            if (!this.reviveUsedThisRun) {
                this.phase = 'revive';
                this._events.push({ type: 'level_out_of_moves', remainingBricks: this.bricks.length });
            } else {
                this._completeFail();
            }
            return;
        }

        // Priority 3: Dynamic Slide-Stop Instant Deadlock Fuse (§5.3 #3)
        if (didSlideStop || this.hasSlideStopBricks) {
            const curConfigs = this._exportLiveBrickConfigs();
            const res = solveStateSpace(
                this.boardLayout.rows,
                this.boardLayout.cols,
                this.obstacles,
                this.gates,
                curConfigs,
                0, // curConfigs already carry live decremented iceCount!
                this.unlockedLockIds,
                BRICK_RULES.deadlockCheckNodeCap
            );
            if (!res.solvable) {
                this.phase = 'deadlock';
                this._events.push({ type: 'deadlock_detected' });
            }
        }
    }

    private _completeVictory(): void {
        this.phase = 'victory';
        const minMoves = this.levelConfig.metrics.minMoves || this.totalInitialBricks;
        this.lastStars = computeStarRating(this.movesUsed, minMoves, this.moveLimit);
        if (this.mode === 'daily') this.movesLeft = 0;
        this.score += this.movesLeft * BRICK_RULES.unusedMoveBonusScore;

        const diffMult =
            this.difficulty === 'REWARD'
                ? 1.6
                : this.difficulty === 'SUPER_HARD'
                  ? 1.55
                  : this.difficulty === 'HARD'
                    ? 1.35
                    : this.difficulty === 'RELIEF'
                      ? 1.15
                      : 1.0;
        const themeBonusPct = WORKSHOP_THEME_MAP[this.profile.equippedTheme]?.bonusCoinPct ?? 0;
        const unusedCoinBonus = Math.min(
            BRICK_RULES.maxUnusedMoveCoinBonus,
            this.movesLeft * BRICK_RULES.unusedMoveCoins
        );
        const rawCoins = Math.round(
            (BRICK_RULES.baseClearCoins + unusedCoinBonus) * diffMult * (1 + themeBonusPct / 100)
        );

        this.profile.winStreak++;
        const streakBonus = Math.min(30, Math.max(0, (this.profile.winStreak - 1) * 5));

        this.lastBaseCoinsEarned = rawCoins;
        this.lastStreakBonusCoins = streakBonus;
        this.lastTotalCoinsEarned = rawCoins + streakBonus;
        this.profile.coins += this.lastTotalCoinsEarned;

        if (this.mode === 'campaign') {
            if (this.levelConfig.levelId === this.profile.lastFailedLevelId) {
                this.profile.consecutiveFailsOnLevel = 0;
            }
            if (this.levelConfig.levelId > this.profile.highestLevelCleared) {
                this.profile.highestLevelCleared = this.levelConfig.levelId;
            }
            if (this.levelConfig.levelId >= this.profile.currentLevel) {
                this.profile.currentLevel = this.levelConfig.levelId + 1;
            }
        } else {
            const prevBest = this.profile.dailyBestByDate[this.dailyDateKey] ?? 0;
            if (this.score > prevBest) {
                this.profile.dailyBestByDate[this.dailyDateKey] = this.score;
            }
        }

        advanceDailyQuest(this.profile, 'win_levels', 1, this.dailyDateKey);

        this._events.push({
            type: 'level_victory',
            stars: this.lastStars,
            coinsEarned: this.lastTotalCoinsEarned,
            streakBonusCoins: streakBonus,
        });
    }

    private _completeFail(): void {
        this.phase = 'fail';
        if (this.mode === 'campaign') {
            this.profile.winStreak = 0;
            const lvId = this.levelConfig.levelId;
            if (this.profile.lastFailedLevelId === lvId) {
                this.profile.consecutiveFailsOnLevel++;
            } else {
                this.profile.lastFailedLevelId = lvId;
                this.profile.consecutiveFailsOnLevel = 1;
            }
        }
    }

    private _computeOptimalHintAction(): { brickId: number; kind: 'exit' | 'slide' } | null {
        if (this.mode === 'daily') {
            const ready = this._computeCurrentlyExitableBrickIds();
            let target: LiveBrick | undefined;
            for (const brick of this.bricks) {
                if (!ready.has(brick.id)) continue;
                const pickup = previewPickup(this.slots, brick.color);
                if (pickup.matched) return { brickId: brick.id, kind: 'exit' };
                if (!pickup.full && !target) target = brick;
            }
            return target ? {brickId: target.id, kind: 'exit'} : null;
        }
        const curConfigs = this._exportLiveBrickConfigs();
        const res = solveStateSpace(
            this.boardLayout.rows,
            this.boardLayout.cols,
            this.obstacles,
            this.gates,
            curConfigs,
            0, // curConfigs already carry current decremented iceCount!
            this.unlockedLockIds,
            BRICK_RULES.deadlockCheckNodeCap
        );
        if (res.solvable && res.firstAction) {
            return { brickId: res.firstAction.brickId, kind: res.firstAction.kind };
        }
        // Fallback: pick any currently exitable brick with highest downstream DAG out-degree
        const dag = evaluateBrickDag(
            this.boardLayout.rows,
            this.boardLayout.cols,
            this.obstacles,
            this.gates,
            curConfigs,
            this.unlockedLockIds
        );
        const readyIds = Array.from(this._computeCurrentlyExitableBrickIds());
        if (readyIds.length === 0) return null;
        readyIds.sort((a, b) => (dag.immediateUnlockMap.get(b) ?? 0) - (dag.immediateUnlockMap.get(a) ?? 0));
        return { brickId: readyIds[0], kind: 'exit' };
    }

    public getTutorialTargetBrick(): LiveBrick | null {
        const readyIds = Array.from(this._computeCurrentlyExitableBrickIds());
        if (readyIds.length === 0) return null;
        return this.getBrickById(readyIds[0]) ?? null;
    }

    private _computeCurrentlyExitableBrickIds(): Set<number> {
        const set = new Set<number>();
        const grid = this._buildCurrentGrid();
        const { rows, cols } = this.boardLayout;
        for (let i = 0; i < this.bricks.length; i++) {
            const b = this.bricks[i];
            if (b.iceCount > 0 || this._isBrickLocked(b)) continue;
            const sw = sweepBrickOnGrid(rows, cols, grid, this.gates, b);
            if (sw.canExit) set.add(b.id);
        }
        return set;
    }

    private _isBrickLocked(b: { lockId: number | null }): boolean {
        return b.lockId !== null && !this.unlockedLockIds.has(b.lockId);
    }

    private _buildCurrentGrid(): number[][] {
        return buildOccupancyGrid(this.boardLayout.rows, this.boardLayout.cols, this.obstacles, this.bricks);
    }

    private _exportLiveBrickConfigs(): BrickConfig[] {
        return this.bricks.map((b) => ({
            id: b.id,
            color: b.color,
            dir: b.dir,
            shape: b.shape,
            cells: b.cells.map((c) => ({ r: c.r, c: c.c })),
            iceCount: b.iceCount,
            lockId: this._isBrickLocked(b) ? b.lockId : null,
            keyForLockId: b.keyForLockId,
            slideStop: b.slideStop,
        }));
    }

    private _pushUndoSnapshot(): void {
        if (this._undoStack.length >= 24) {
            this._undoStack.shift();
        }
        this._undoStack.push({
            shuffleUsed: this.shuffleUsed,
            matchChain: this.matchChain,
            chainLeft: this.chainLeft,
            slots: this.slots.slice(),
            maxCombo: this.maxCombo,
            bricks: this.bricks.map((b) => ({
                layers: b.layers,
                concealed: b.concealed,
                id: b.id,
                color: b.color,
                dir: b.dir,
                shape: b.shape,
                cells: b.cells.map((c) => ({ r: c.r, c: c.c })),
                iceCount: b.iceCount,
                lockId: b.lockId,
                keyForLockId: b.keyForLockId,
                slideStop: b.slideStop,
            })),
            movesLeft: this.movesLeft,
            movesUsed: this.movesUsed,
            clearedCount: this.clearedCount,
            unlockedLockIds: Array.from(this.unlockedLockIds),
            score: this.score,
            combo: this.combo,
            comboTimerSec: this.comboTimerSec,
            rapidChain: this.rapidChain,
            rapidChainTimerSec: this.rapidChainTimerSec,
            flow: this.flow,
            flowTimerSec: this.flowTimerSec,
            flowBonusMovesGranted: this._flowBonusMovesGrantedThisLevel,
        });
    }

    private _recordShapeCodex(shape: BrickShapeId): void {
        let key: CodexEntryId = 'cube_1x1';
        if (shape === '1x2' || shape === '2x1') key = 'bar_1x2';
        else if (shape === '1x3' || shape === '3x1') key = 'beam_1x3';
        else if (shape.startsWith('L3') || shape.startsWith('T4') || shape.startsWith('L4')) key = 'corner_l3';
        else if (shape === '2x2') key = 'heavy_2x2';
        this.profile.codexCounts[key] = (this.profile.codexCounts[key] ?? 0) + 1;
    }

    private _createLiveBrick(cfg: BrickConfig): LiveBrick {
        return {
            id: cfg.id,
            layers: cfg.layers,
            concealed: cfg.concealed,
            color: cfg.color,
            dir: cfg.dir,
            shape: cfg.shape,
            cells: cfg.cells.map((c) => ({ r: c.r, c: c.c })),
            initialCells: cfg.cells.map((c) => ({ r: c.r, c: c.c })),
            iceCount: cfg.iceCount,
            maxIceCount: cfg.iceCount,
            lockId: cfg.lockId,
            keyForLockId: cfg.keyForLockId,
            slideStop: Boolean(cfg.slideStop),
            animState: 'idle',
            animTimer: 0,
            offsetX: 0,
            offsetY: 0,
            prevOffsetX: 0,
            prevOffsetY: 0,
            velPx: 0,
            stretchScale: 1,
            squashTimer: 0,
            squashAmp: 1,
            squashAxis: 'x',
            flashTimer: 0,
            awakeTimer: 0,
            iceCrackTimer: 0,
            lockSnapTimer: 0,
            marchingAntsTimer: 0,
            pressHeld: false,
            dragPreviewX: 0,
            dragPreviewY: 0,
            shredActive: false,
            shredProgress: 0,
            studsShredded: 0,
            totalSpanAlongDir: 1,
            shredGateIndices: [],
        };
    }
}
