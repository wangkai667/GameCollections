import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';
import { format2048, getTierColors, JELLY_SKINS, JellyAudio, JellyRunModel } from './JellyRunModel';

type TrackObjKind = 'cube' | 'barrier' | 'wedge' | 'roller' | 'ring' | 'cash';
type TrackLayout = 'full' | 'narrow' | 'split_rails';

interface TrackObject {
    id: number;
    z: number;
    vz: number;
    laneX: number;
    baseLaneX: number;
    sweepAmp: number;
    sweepSpeed: number;
    vxLane: number;
    width: number;
    kind: TrackObjKind;
    value: number;
    hit: boolean;
    closeCalled: boolean;
}

interface TrackSegment {
    zStart: number;
    zEnd: number;
    layout: TrackLayout;
}

interface PlayerCube {
    laneX: number;
    vxLane: number;
    value: number;
    yLift: number;
    vyLift: number;
    sx: number;
    vsx: number;
    falling: boolean;
    crushedTimer: number;
}

interface MelonChip {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    life: number;
}

const W = VerticalViewport.WIDTH;
const H = VerticalViewport.HEIGHT;

const HORIZON_Y = 210;
const VIEW_DIST = 1180;
const PLAYER_SCREEN_Y = 910;
const TRACK_HALF_W_BOTTOM = 268;
const TRACK_HALF_W_TOP = 88;
const DISC_MULTS = [2, 3, 4, 5, 8, 10, 15];

export class JellyRunGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;
    private readonly _model = new JellyRunModel();
    private readonly _sfx = new JellyAudio();

    private _cubes: PlayerCube[] = [];
    private _splitHeld = false;
    private _splitSpread = 0;
    private _steerX = 0;
    private _z = 0;
    private _baseSpeed = 375;
    private _trackLen = 4900;
    private _nextSpawnZ = 0;
    private _segCounter = 0;
    private _objSeq = 1;
    private _objects: TrackObject[] = [];
    private _segments: TrackSegment[] = [];

    // Fair Anti-Frustration & Adrenaline Tension state
    private _invulnTimer = 0;     // 0.85s post-hit grace shield (prevents chain double-hits!)
    private _streak = 0;          // consecutive merges / close calls -> Overdrive Turbo!
    private _closeCalls = 0;
    private _cliffDanger = 0;     // 0..1 red heartbeat edge glow when near cliff drop!
    private _sprintBoosted = false;
    private _sprintCursor = 0;

    // Finish launch state
    private _phase: 'ready' | 'run' | 'launch' | 'win' | 'fail' = 'ready';
    private _launchZ = 0;
    private _landedDiscIdx = 0;
    private _targetMult = 2;
    private _lastPayout = 0;
    private _doubled = false;
    private _revived = false;
    private _shopOpen = false;

    // Decoupled Input (Left/Right = pure steer; Swipe Down = Split, Swipe Up = Merge!)
    private _dragging = false;
    private _dragStartX = 0;
    private _dragStartY = 0;
    private _dragStartSteer = 0;
    private _swipeSplitConsumed = false;
    private _keyLeft = false;
    private _keyRight = false;

    // Juice
    private _time = 0;
    private _shake = 0;
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];
    private _melonChips: MelonChip[] = [];
    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _keyUpHandler!: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._model.load();
        this._sfx.muted = this._model.muted;

        this._vp = new VerticalViewport(this.root, '#38BDF8');
        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._vp.content.addChild(this._layer);

        this._resetRun(false);

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onUp);

        this._keyDownHandler = (e: KeyboardEvent) => {
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this._keyLeft = true;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this._keyRight = true;
            if (e.code === 'ArrowDown' || e.code === 'KeyS') {
                e.preventDefault();
                if (this._phase === 'run' && !this._splitHeld) this._setSplit(true);
            }
            if (e.code === 'ArrowUp' || e.code === 'KeyW') {
                e.preventDefault();
                if (this._phase === 'run' && this._splitHeld) this._setSplit(false);
            }
            if (e.code === 'Space') {
                e.preventDefault();
                if (this._phase === 'ready') this._phase = 'run';
                else if (this._phase === 'run') {
                    if (!this._tryFinishTimingTap()) this._setSplit(!this._splitHeld);
                } else if (this._phase === 'win' || this._phase === 'fail') this._resetRun(true);
            }
        };
        this._keyUpHandler = (e: KeyboardEvent) => {
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this._keyLeft = false;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this._keyRight = false;
        };
        window.addEventListener('keydown', this._keyDownHandler);
        window.addEventListener('keyup', this._keyUpHandler);
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onUp);
        window.removeEventListener('keydown', this._keyDownHandler);
        window.removeEventListener('keyup', this._keyUpHandler);
        this._vp.dispose();
    }

    private _resetRun(autoStart: boolean): void {
        const startVal = this._model.endlessMode ? 8 : Math.min(32, Math.pow(2, 1 + Math.floor((this._model.level - 1) / 3)));
        this._cubes = [this._makePlayerCube(0, startVal)];
        this._splitHeld = false;
        this._splitSpread = 0;
        this._steerX = 0;
        this._z = 0;
        this._baseSpeed = 375 + Math.min(125, (this._model.level - 1) * 14);
        this._trackLen = this._model.endlessMode ? 999999 : 4900 + Math.min(2000, (this._model.level - 1) * 350);
        this._objects = [];
        this._segments = [];
        this._melonChips = [];
        this._invulnTimer = 0;
        this._streak = 0;
        this._closeCalls = 0;
        this._cliffDanger = 0;
        this._sprintBoosted = false;
        this._model.runCash = 0;
        this._model.mergeChain = 0;
        this._phase = autoStart ? 'run' : 'ready';
        this._doubled = false;
        this._revived = false;

        this._nextSpawnZ = 420;
        this._segCounter = 0;
        // Dynamically spawn just ahead (1500px window) so every segment adapts LIVE to the player's current cube values!
        this._ensureAdaptiveCourseAhead();
    }

    private _makePlayerCube(laneX: number, value: number): PlayerCube {
        return {
            laneX,
            vxLane: 0,
            value,
            yLift: 0,
            vyLift: 0,
            sx: 1,
            vsx: 0,
            falling: false,
            crushedTimer: 0,
        };
    }

    /**
     * LIVE-ADAPTIVE SPAWNER (Zero dead-end mismatches!):
     * Spawns track segments ~1450px ahead anchored directly to player's LIVE cube values.
     * - If player has 2 unequal halves (e.g., 32 & 16), automatically spawns a matching 16 to complete the snap-merge!
     * - If player was halved down to 8, immediately feeds matching 8/16 recovery ramps!
     */
    private _ensureAdaptiveCourseAhead(): void {
        const horizonLimit = this._model.endlessMode ? this._z + 1550 : Math.min(this._trackLen - 420, this._z + 1550);
        while (this._nextSpawnZ < horizonLimit) {
            const z = this._nextSpawnZ;
            const alive = this._cubes.filter((c) => !c.falling);
            const vals = alive.map((c) => c.value).sort((a, b) => a - b);
            const minVal = vals[0] ?? 2;
            const maxVal = vals[vals.length - 1] ?? 2;
            const hasUnequalPair = vals.length === 2 && vals[0] !== vals[1];

            // Priority Rescue: If player has unequal halves, spawn a clean matching rescue cube for the smaller half!
            if (hasUnequalPair) {
                const rescueSide = alive[0].value === minVal ? -0.46 : 0.46;
                this._objects.push(this._makeObj(z, rescueSide, 0.36, 'cube', minVal));
                this._objects.push(this._makeObj(z + 180, 0, 0.36, 'cube', maxVal * 2));
                this._nextSpawnZ += 360;
                this._segCounter++;
                continue;
            }

            const pattern = this._segCounter % 7;
            const curVal = Math.max(2, maxVal);
            const half = JellyRunModel.splitValue(curVal);

            if (pattern === 0) {
                // Chain-push merge setup! Push smaller half into matching half ahead -> live chain surge!
                const lane = this._segCounter % 2 === 0 ? -0.42 : 0.42;
                this._objects.push(this._makeObj(z, lane, 0.36, 'cube', curVal));
                this._objects.push(this._makeObj(z + 155, -lane, 0.35, 'cube', half));
                this._objects.push(this._makeObj(z + 255, -lane, 0.35, 'cube', half));
            } else if (pattern === 1 && curVal >= 4) {
                // TWIN RAILS CHASM + WEDGE SPLITTER! High-tension split over open blue sky!
                this._segments.push({ zStart: z + 55, zEnd: z + 335, layout: 'split_rails' });
                this._objects.push(this._makeObj(z, 0, 0.32, 'wedge', 0));
                this._objects.push(this._makeObj(z + 195, -0.62, 0.34, 'cube', half));
                this._objects.push(this._makeObj(z + 195, 0.62, 0.34, 'cube', half));
            } else if (pattern === 2) {
                // Yellow Jump Ring over SWEEPING Pink-Yellow Steamroller into Cash Bonus!
                this._objects.push(this._makeObj(z, 0, 0.56, 'ring', 0));
                const roller = this._makeObj(z + 165, 0, 0.54, 'roller', 0);
                roller.sweepAmp = 0.36;
                roller.sweepSpeed = 2.6;
                this._objects.push(roller);
                this._objects.push(this._makeObj(z + 240, 0, 0.34, 'cash', 60));
            } else if (pattern === 3) {
                // NARROW CENTER BRIDGE! Converge tightly -> high-stakes merge cube in dead center!
                this._segments.push({ zStart: z + 40, zEnd: z + 305, layout: 'narrow' });
                this._objects.push(this._makeObj(z + 165, 0, 0.36, 'cube', curVal));
            } else if (pattern === 4 && curVal >= 4) {
                // Center Red-White Barrier + Twin Flank Half-Cubes (classic split-grab-snap!)
                this._objects.push(this._makeObj(z, 0, 0.4, 'barrier', 0));
                this._objects.push(this._makeObj(z + 15, -0.64, 0.34, 'cube', half));
                this._objects.push(this._makeObj(z + 15, 0.64, 0.34, 'cube', half));
            } else if (pattern === 5) {
                // Sweeping Steamroller + High-Value Matching Cube + Cash
                const roller = this._makeObj(z, 0, 0.46, 'roller', 0);
                roller.sweepAmp = 0.48;
                roller.sweepSpeed = 2.9;
                this._objects.push(roller);
                const side = this._segCounter % 4 === 1 ? -0.5 : 0.5;
                this._objects.push(this._makeObj(z + 145, side, 0.36, 'cube', curVal));
                this._objects.push(this._makeObj(z + 225, -side, 0.34, 'cash', 75));
            } else {
                // Side Barriers -> Thread the center needle at high speed for matching cube!
                this._objects.push(this._makeObj(z, -0.68, 0.4, 'barrier', 0));
                this._objects.push(this._makeObj(z, 0.68, 0.4, 'barrier', 0));
                this._objects.push(this._makeObj(z + 25, 0, 0.36, 'cube', curVal));
            }

            this._nextSpawnZ += 405;
            this._segCounter++;
        }
    }

    private _makeObj(z: number, laneX: number, width: number, kind: TrackObjKind, value: number): TrackObject {
        return {
            id: this._objSeq++,
            z,
            vz: 0,
            laneX,
            baseLaneX: laneX,
            sweepAmp: 0,
            sweepSpeed: 0,
            vxLane: 0,
            width,
            kind,
            value,
            hit: false,
            closeCalled: false,
        };
    }

    private _layoutAt(z: number): TrackLayout {
        for (const seg of this._segments) {
            if (z >= seg.zStart && z <= seg.zEnd) return seg.layout;
        }
        return 'full';
    }

    private _isSupportedOnTrack(laneX: number, z: number): boolean {
        const lay = this._layoutAt(z);
        if (lay === 'full') return Math.abs(laneX) <= 0.98;
        if (lay === 'narrow') return Math.abs(laneX) <= 0.40; // slightly generous edge tolerance!
        return Math.abs(laneX) >= 0.25 && Math.abs(laneX) <= 0.98;
    }

    private _setSplit(wantSplit: boolean): void {
        if (this._phase !== 'run') return;
        const alive = this._cubes.filter((c) => !c.falling);
        if (alive.length === 0) return;

        if (wantSplit) {
            if (alive.length === 1 && alive[0].value >= 4) {
                const c = alive[0];
                const half = JellyRunModel.splitValue(c.value);
                const cL = this._makePlayerCube(c.laneX - 0.14, half);
                const cR = this._makePlayerCube(c.laneX + 0.14, half);
                cL.yLift = c.yLift; cL.vyLift = c.vyLift; cL.vsx = 4.5;
                cR.yLift = c.yLift; cR.vyLift = c.vyLift; cR.vsx = 4.5;
                this._cubes = [cL, cR];
                this._splitHeld = true;
                this._sfx.playSplit(true);
                VfxDraw.spawnBurst(this._particles, this._laneToScreenX(c.laneX, 0), PLAYER_SCREEN_Y - c.yLift, 14, getTierColors(half).top, 190, 6, 220, true);
            } else if (alive.length === 2) {
                this._splitHeld = true;
                this._sfx.playSplit(true);
            } else {
                this._floats.push({ x: W * 0.5, y: 785, vy: -50, text: '需要 ≥4 才能分裂!', color: '#FEF08A', size: 24, life: 0.7, maxLife: 0.7 });
            }
        } else {
            this._splitHeld = false;
            this._sfx.playSplit(false);
            this._tryAutoSnapMerge();
        }
    }

    private _tryAutoSnapMerge(): void {
        if (this._splitHeld) return;
        const alive = this._cubes.filter((c) => !c.falling);
        if (alive.length < 2) return;
        const a = alive[0];
        const b = alive[1];
        if (a.value === b.value && Math.abs(a.laneX - b.laneX) < 0.44) {
            const combined = a.value * 2;
            const merged = this._makePlayerCube((a.laneX + b.laneX) * 0.5, combined);
            merged.yLift = Math.max(a.yLift, b.yLift);
            merged.vyLift = Math.max(a.vyLift, b.vyLift) + 145;
            merged.sx = 1.45;
            merged.vsx = -5.5;
            this._cubes = [merged];
            this._streak++;
            this._model.mergeChain++;
            this._model.recordValue(combined);
            this._sfx.playMerge(this._model.mergeChain);
            const sx = this._laneToScreenX(merged.laneX, 0);
            VfxDraw.spawnBurst(this._particles, sx, PLAYER_SCREEN_Y - merged.yLift - 25, 22, getTierColors(combined).top, 250, 7.5, 220, true);
            this._floats.push({
                x: sx,
                y: PLAYER_SCREEN_Y - merged.yLift - 92,
                vy: -78,
                text: `✨ 合体 ${format2048(combined)}!${this._streak >= 3 ? ` 🔥×${this._streak}` : ''}`,
                color: '#FDE047',
                size: 32,
                life: 0.85,
                maxLife: 0.85,
            });
        }
    }

    /** Clutch last-second golden timing boost right before the Finish Ramp! */
    private _tryFinishTimingTap(): boolean {
        if (this._model.endlessMode || this._sprintBoosted) return false;
        const rem = this._trackLen - this._z;
        if (rem > 420 || rem <= 0) return false;
        const inSweetZone = Math.abs(this._sprintCursor - 0.5) < 0.18;
        this._sprintBoosted = true;
        if (inSweetZone) {
            this._sfx.playWin();
            this._shake = 12;
            VfxDraw.spawnBurst(this._particles, W * 0.5, 760, 28, '#FDE047', 270, 8, 200, true);
            this._floats.push({ x: W * 0.5, y: 690, vy: -70, text: '🚀 完美起跳! 靶盘射程 +1 档!', color: '#FDE047', size: 32, life: 1.1, maxLife: 1.1 });
        } else {
            this._floats.push({ x: W * 0.5, y: 710, vy: -50, text: '普通起跳!', color: '#CBD5E1', size: 24, life: 0.7, maxLife: 0.7 });
        }
        return true;
    }

    private _onDown(): void {
        const pt = this._vp.getPointerVirtual();

        if (this._shopOpen) {
            if (VfxDraw.hitRect(pt.x, pt.y, 588, 175, 68, 54) || pt.y < 160 || pt.y > 1060) {
                this._shopOpen = false;
                return;
            }
            for (let i = 0; i < JELLY_SKINS.length; i++) {
                const col = i % 2;
                const row = Math.floor(i / 2);
                const cx = 74 + col * 296;
                const cy = 280 + row * 330;
                if (VfxDraw.hitRect(pt.x, pt.y, cx + 16, cy + 230, 244, 56)) {
                    const res = this._model.buyOrEquipSkin(JELLY_SKINS[i].id);
                    if (res !== 'insufficient') this._sfx.playWin();
                    else {
                        this._sfx.playHit();
                        this._floats.push({ x: W * 0.5, y: 240, vy: -40, text: '🪙 金币不足!', color: '#FCA5A5', size: 26, life: 0.9, maxLife: 0.9 });
                    }
                    return;
                }
            }
            return;
        }

        if (VfxDraw.hitRect(pt.x, pt.y, 442, 22, 118, 62)) { this._shopOpen = true; return; }
        if (VfxDraw.hitRect(pt.x, pt.y, 568, 22, 132, 62)) {
            this._model.endlessMode = !this._model.endlessMode;
            this._resetRun(false);
            return;
        }
        if (VfxDraw.hitRect(pt.x, pt.y, 20, 96, 66, 52)) {
            this._model.muted = !this._model.muted;
            this._sfx.muted = this._model.muted;
            this._model.save();
            return;
        }

        if (this._phase === 'win') {
            if (!this._doubled && VfxDraw.hitRect(pt.x, pt.y, 110, 745, 500, 80)) {
                void this.platform.requestRewardAd('run_double').then((ok) => {
                    if (ok) {
                        this._doubled = true;
                        this._model.coins += this._lastPayout;
                        this._model.save();
                        this._sfx.playWin();
                        this._floats.push({ x: W * 0.5, y: 630, vy: -55, text: `+${this._lastPayout} 🪙 双倍到账!`, color: '#FDE047', size: 34, life: 1.2, maxLife: 1.2 });
                    }
                });
                return;
            }
            if (VfxDraw.hitRect(pt.x, pt.y, 150, 848, 420, 80)) { this._resetRun(true); return; }
            return;
        }

        if (this._phase === 'fail') {
            if (!this._revived && VfxDraw.hitRect(pt.x, pt.y, 110, 725, 500, 80)) {
                void this.platform.requestRewardAd('boss_continue').then((ok) => {
                    if (ok) {
                        this._revived = true;
                        this._phase = 'run';
                        const revVal = Math.max(8, Math.floor(this._model.bestValue / 4));
                        const c = this._makePlayerCube(0, revVal);
                        c.yLift = 130; c.vyLift = 260;
                        this._cubes = [c];
                        this._splitHeld = false;
                        this._invulnTimer = 1.5;
                        this._sfx.playWin();
                    }
                });
                return;
            }
            if (VfxDraw.hitRect(pt.x, pt.y, 155, 830, 410, 78)) { this._resetRun(true); return; }
            return;
        }

        // Dedicated Bottom Tactile Button (Split / Merge OR Clutch Finish Boost!)
        if (this._phase === 'run' && VfxDraw.hitRect(pt.x, pt.y, 150, 1132, 420, 102)) {
            if (!this._tryFinishTimingTap()) this._setSplit(!this._splitHeld);
            return;
        }

        if (this._phase === 'ready') this._phase = 'run';
        this._dragging = true;
        this._dragStartX = pt.x;
        this._dragStartY = pt.y;
        this._dragStartSteer = this._steerX;
        this._swipeSplitConsumed = false;
    }

    private _onMove(): void {
        if (!this._dragging || this._phase !== 'run') return;
        const pt = this._vp.getPointerVirtual();
        const dx = pt.x - this._dragStartX;
        const dy = pt.y - this._dragStartY;

        // DECOUPLED VERTICAL SWIPE: Down = Split, Up = Merge (Zero accidental misclicks during horizontal steering!)
        if (!this._swipeSplitConsumed && Math.abs(dy) > 38 && Math.abs(dy) > Math.abs(dx) * 1.15) {
            this._swipeSplitConsumed = true;
            this._setSplit(dy > 0);
            this._dragStartY = pt.y;
        }

        const limit = this._splitHeld ? 0.36 : 0.88;
        this._steerX = Math.max(-limit, Math.min(limit, this._dragStartSteer + dx / 245));
    }

    private _onUp(): void {
        // Notice: Lifting finger after small horizontal micro-adjustment NEVER misfires split!
        this._dragging = false;
    }

    private _update(dt: number): void {
        const clamped = Math.min(dt, 0.04);
        this._time += clamped;
        this._sprintCursor = Math.sin(this._time * 6.5) * 0.5 + 0.5;
        if (this._invulnTimer > 0) this._invulnTimer = Math.max(0, this._invulnTimer - clamped);

        if (this._shake > 0) {
            this._shake = Math.max(0, this._shake - clamped * 30);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        if (!this._shopOpen) {
            if (this._phase === 'run') this._stepRun(clamped);
            else if (this._phase === 'launch') this._stepFinishLaunch(clamped);
        }

        for (let i = this._melonChips.length - 1; i >= 0; i--) {
            const c = this._melonChips[i];
            c.life -= clamped;
            if (c.life <= 0) { this._melonChips.splice(i, 1); continue; }
            c.x += c.vx * clamped;
            c.y += c.vy * clamped;
            c.vy += 280 * clamped;
            c.rot += 6 * clamped;
        }

        this._render(clamped);
    }

    private _stepRun(dt: number): void {
        const limit = this._splitHeld ? 0.36 : 0.88;
        if (this._keyLeft) this._steerX = Math.max(-limit, this._steerX - dt * 2.4);
        if (this._keyRight) this._steerX = Math.min(limit, this._steerX + dt * 2.4);

        // OVERDRIVE TURBO SPEED: Streak >= 3 ramps adrenaline speed +18%!
        const overdriveMult = this._streak >= 3 ? 1.18 : 1.0 + this._streak * 0.04;
        const endlessBoost = this._model.endlessMode ? Math.min(240, this._z * 0.015) : 0;
        const curSpeed = (this._baseSpeed + endlessBoost) * overdriveMult;
        this._z += curSpeed * dt;

        // Live-adaptive spawning guarantees player ALWAYS gets fair merge paths ahead!
        this._ensureAdaptiveCourseAhead();

        // Update sweeping rollers & pushed cubes
        for (const o of this._objects) {
            if (o.hit) continue;
            if (o.sweepAmp > 0) {
                o.laneX = o.baseLaneX + Math.sin(this._time * o.sweepSpeed + o.id) * o.sweepAmp;
            }
            if (o.kind === 'cube' && (Math.abs(o.vz) > 1 || Math.abs(o.vxLane) > 0.01)) {
                o.z += o.vz * dt;
                o.laneX += o.vxLane * dt;
                o.vz *= Math.pow(0.25, dt);
                o.vxLane *= Math.pow(0.2, dt);

                for (const other of this._objects) {
                    if (other === o || other.hit || other.kind !== 'cube') continue;
                    if (Math.abs(other.z - o.z) < 44 && Math.abs(other.laneX - o.laneX) < 0.34 && other.value === o.value) {
                        o.hit = true;
                        other.value *= 2;
                        this._sfx.playMerge(this._model.mergeChain + 1);
                        const proj = this._project(Math.max(0, other.z - this._z));
                        const sx = W * 0.5 + other.laneX * proj.halfW;
                        VfxDraw.spawnBurst(this._particles, sx, proj.y - 25, 16, getTierColors(other.value).top, 200, 6, 180, true);
                        this._floats.push({ x: sx, y: proj.y - 55, vy: -65, text: `连锁合成 ${format2048(other.value)}!`, color: '#4ADE80', size: 26, life: 0.8, maxLife: 0.8 });
                        break;
                    }
                }
            }
        }

        // Elastic spring-damper physics + cliff-edge tension detector!
        const aliveList = this._cubes.filter((c) => !c.falling);
        const targetSpread = this._splitHeld && aliveList.length >= 2
            ? 0.58
            : aliveList.length >= 2 && aliveList[0].value !== aliveList[1].value
            ? 0.22
            : 0;
        this._splitSpread += (targetSpread - this._splitSpread) * Math.min(1, dt * 15);

        let maxCliffTension = 0;
        const layNow = this._layoutAt(this._z);
        const laySoon = this._layoutAt(this._z + 180);

        for (let i = this._cubes.length - 1; i >= 0; i--) {
            const c = this._cubes[i];
            const springF = (1 - c.sx) * 165 - c.vsx * 11;
            c.vsx += springF * dt;
            c.sx = Math.max(0.62, Math.min(1.55, c.sx + c.vsx * dt));
            if (c.crushedTimer > 0) c.crushedTimer = Math.max(0, c.crushedTimer - dt);

            if (c.falling) {
                c.vyLift -= 1550 * dt;
                c.yLift += c.vyLift * dt;
                if (c.yLift < -420) this._cubes.splice(i, 1);
                continue;
            }

            const aliveIdx = aliveList.indexOf(c);
            const targetLane = aliveList.length >= 2
                ? this._steerX + (aliveIdx === 0 ? -this._splitSpread : this._splitSpread)
                : this._steerX;

            c.laneX += (targetLane - c.laneX) * Math.min(1, dt * 15) + c.vxLane * dt;
            c.vxLane *= Math.pow(0.05, dt);

            if (c.yLift > 0 || c.vyLift !== 0) {
                c.vyLift -= 1380 * dt;
                c.yLift += c.vyLift * dt;
                if (c.yLift <= 0) { c.yLift = 0; c.vyLift = 0; c.sx = 1.32; c.vsx = -4.0; }
            }

            // Compute cliff proximity tension glow!
            if (layNow === 'narrow' || laySoon === 'narrow') {
                maxCliffTension = Math.max(maxCliffTension, Math.min(1, Math.max(0, (Math.abs(c.laneX) - 0.22) / 0.2)));
            } else if (layNow === 'split_rails' || laySoon === 'split_rails') {
                maxCliffTension = Math.max(maxCliffTension, Math.min(1, Math.max(0, (0.38 - Math.abs(c.laneX)) / 0.2)));
            }

            if (c.yLift <= 2 && this._invulnTimer <= 0 && !this._isSupportedOnTrack(c.laneX, this._z)) {
                c.falling = true;
                c.vyLift = -80;
                this._streak = 0;
                this._sfx.playHit();
                this._floats.push({ x: this._laneToScreenX(c.laneX, 0), y: PLAYER_SCREEN_Y - 70, vy: -55, text: '💨 掉下悬崖!', color: '#FCA5A5', size: 26, life: 0.8, maxLife: 0.8 });
                continue;
            }

            if (this._model.equippedSkin === 'watermelon' && c.yLift < 10 && Math.random() < 0.25) {
                const sx = this._laneToScreenX(c.laneX, 0);
                this._melonChips.push({ x: sx + (Math.random() - 0.5) * 44, y: PLAYER_SCREEN_Y + 34, vx: (Math.random() - 0.5) * 90, vy: 90 + Math.random() * 80, rot: Math.random() * 6, life: 0.75 });
            }
        }

        this._cliffDanger += (maxCliffTension - this._cliffDanger) * Math.min(1, dt * 10);
        this._tryAutoSnapMerge();

        if (this._cubes.filter((c) => !c.falling).length === 0) {
            this._phase = 'fail';
            this._model.save();
            return;
        }

        // Collisions + NEAR-MISS "⚡ 极限擦身" Adrenaline Rewards!
        for (const o of this._objects) {
            if (o.hit) continue;
            const dz = o.z - this._z;
            if (dz < -50 || dz > 52) continue;

            for (let i = this._cubes.length - 1; i >= 0; i--) {
                const c = this._cubes[i];
                if (c.falling) continue;
                const isHazard = o.kind === 'barrier' || o.kind === 'roller';
                // Player-friendly forgiving hazard hitbox (-16% narrower!) vs generous pickup hitbox (+8%)!
                const halfReach = isHazard ? o.width * 0.42 + 0.13 : o.width * 0.54 + 0.19;
                const latDist = Math.abs(c.laneX - o.laneX);
                const sx = this._laneToScreenX(c.laneX, 0);

                // CLOSE CALL adrenaline detection when skimming right past a hazard!
                if (isHazard && !o.closeCalled && dz < -10 && latDist > halfReach && latDist < halfReach + 0.17 && c.yLift < 45) {
                    o.closeCalled = true;
                    this._closeCalls++;
                    this._streak++;
                    this._model.runCash += 25;
                    this._sfx.playSplit(false);
                    VfxDraw.spawnBurst(this._particles, sx, PLAYER_SCREEN_Y - 35, 12, '#38BDF8', 210, 5.5, 160, true);
                    this._floats.push({ x: sx, y: PLAYER_SCREEN_Y - 105, vy: -82, text: '⚡ 极限擦身 +$25!', color: '#7DD3FC', size: 26, life: 0.85, maxLife: 0.85 });
                }

                if (latDist > halfReach) continue;

                if (o.kind === 'ring') {
                    o.hit = true;
                    for (const cc of this._cubes) if (!cc.falling) { cc.vyLift = 620; cc.sx = 0.72; cc.vsx = 6; }
                    this._sfx.playJump();
                    VfxDraw.spawnBurst(this._particles, sx, PLAYER_SCREEN_Y - 20, 18, '#FACC15', 230, 6.5, 160, true);
                    break;
                }

                if (o.kind === 'cash') {
                    o.hit = true;
                    const mult = this._streak >= 3 ? 2 : 1;
                    this._model.runCash += o.value * mult;
                    this._sfx.playMerge(this._model.mergeChain + 2);
                    VfxDraw.spawnBurst(this._particles, sx, PLAYER_SCREEN_Y - 30, 16, '#FACC15', 220, 6, 200, true);
                    this._floats.push({ x: sx, y: PLAYER_SCREEN_Y - 85, vy: -75, text: `+$${o.value * mult}`, color: '#FDE047', size: 28, life: 0.8, maxLife: 0.8 });
                    break;
                }

                if (o.kind === 'wedge' && c.yLift < 45) {
                    o.hit = true;
                    if (c.value >= 4 && this._cubes.filter((x) => !x.falling).length === 1) {
                        const half = JellyRunModel.splitValue(c.value);
                        const cL = this._makePlayerCube(c.laneX - 0.32, half);
                        const cR = this._makePlayerCube(c.laneX + 0.32, half);
                        cL.vsx = 5; cR.vsx = 5;
                        this._cubes = [cL, cR];
                        this._splitHeld = true;
                        this._sfx.playSplit(true);
                        VfxDraw.spawnBurst(this._particles, sx, PLAYER_SCREEN_Y - 25, 16, '#FFFFFF', 220, 6, 200, true);
                        this._floats.push({ x: sx, y: PLAYER_SCREEN_Y - 90, vy: -65, text: '⚔️ 切半分裂!', color: '#7DD3FC', size: 28, life: 0.8, maxLife: 0.8 });
                    }
                    break;
                }

                if (o.kind === 'cube') {
                    if (c.value === o.value) {
                        o.hit = true;
                        c.value *= 2;
                        c.sx = 1.44; c.vsx = -5.5;
                        c.vyLift = Math.max(c.vyLift, 160);
                        this._streak++;
                        this._model.mergeChain++;
                        this._model.recordValue(c.value);
                        this._sfx.playMerge(this._model.mergeChain);
                        VfxDraw.spawnBurst(this._particles, sx, PLAYER_SCREEN_Y - c.yLift - 20, 18, getTierColors(c.value).top, 240, 7, 220, true);
                        this._floats.push({
                            x: sx,
                            y: PLAYER_SCREEN_Y - c.yLift - 85,
                            vy: -78,
                            text: `${format2048(c.value)}!${this._streak >= 3 ? ' 🔥极速!' : ''}`,
                            color: this._streak >= 3 ? '#FDE047' : '#FFFFFF',
                            size: 30,
                            life: 0.8,
                            maxLife: 0.8,
                        });
                        this._tryAutoSnapMerge();
                    } else if (c.value > o.value) {
                        o.vz = curSpeed + 580;
                        o.vxLane = (o.laneX - c.laneX) * 1.4;
                        c.sx = 0.84; c.vsx = 4;
                        this._sfx.playSplit(false);
                    } else {
                        o.hit = true;
                        c.vxLane = (c.laneX >= o.laneX ? 1 : -1) * 2.2;
                        c.sx = 0.68; c.vsx = 5;
                        this._shake = 8;
                        this._sfx.playHit();
                        this._floats.push({ x: sx, y: PLAYER_SCREEN_Y - 85, vy: -60, text: `需 ${format2048(o.value)} 合并`, color: '#FCA5A5', size: 24, life: 0.8, maxLife: 0.8 });
                    }
                    break;
                }

                if (isHazard && c.yLift < 45 && this._invulnTimer <= 0) {
                    o.hit = true;
                    this._invulnTimer = 0.85; // Prevents double-hit wipeouts!
                    this._shake = 14;
                    this._streak = 0;
                    this._model.mergeChain = 0;
                    this._sfx.playHit();
                    VfxDraw.spawnBurst(this._particles, sx, PLAYER_SCREEN_Y - 10, 18, '#EF4444', 240, 7, 260, true);
                    if (this._cubes.filter((x) => !x.falling).length > 1) {
                        this._cubes.splice(i, 1);
                        this._splitHeld = false;
                        this._floats.push({ x: sx, y: PLAYER_SCREEN_Y - 80, vy: -60, text: '💥 压碎一半!', color: '#FCA5A5', size: 28, life: 0.85, maxLife: 0.85 });
                    } else if (c.value >= 4) {
                        c.value = JellyRunModel.splitValue(c.value);
                        c.crushedTimer = 0.35;
                        c.sx = 1.48; c.vsx = -4;
                        this._floats.push({ x: sx, y: PLAYER_SCREEN_Y - 80, vy: -60, text: `÷2 → ${format2048(c.value)}`, color: '#FCA5A5', size: 28, life: 0.85, maxLife: 0.85 });
                    } else {
                        this._cubes = [];
                        this._phase = 'fail';
                        this._model.save();
                        return;
                    }
                    break;
                }
            }
        }

        // Finish Ramp Launch!
        if (!this._model.endlessMode && this._z >= this._trackLen) {
            const alive = this._cubes.filter((c) => !c.falling);
            const sumVal = alive.reduce((s, c) => s + c.value, 0);
            let finalPow = 2;
            while (finalPow * 2 <= sumVal) finalPow *= 2;
            this._cubes = [this._makePlayerCube(0, finalPow)];
            this._splitHeld = false;

            const exp = Math.max(1, Math.round(Math.log2(finalPow)));
            const bonusTier = this._sprintBoosted ? 1 : 0;
            this._landedDiscIdx = Math.min(DISC_MULTS.length - 1, Math.max(0, Math.floor((exp - 3) / 1.6) + bonusTier));
            this._targetMult = DISC_MULTS[this._landedDiscIdx];
            this._launchZ = 0;
            this._phase = 'launch';
            this._sfx.playJump();
        }
    }

    private _stepFinishLaunch(dt: number): void {
        this._launchZ += dt * 0.78;
        if (this._launchZ >= 1) {
            this._phase = 'win';
            const finalVal = this._cubes[0]?.value ?? 2;
            this._lastPayout = this._model.settleStageWin(finalVal, this._targetMult);
            this._sfx.playWin();
            VfxDraw.spawnBurst(this._particles, W * 0.5, 360, 36, '#FACC15', 300, 9, 220, true);
        }
    }

    private _project(dz: number): { y: number; scale: number; halfW: number } {
        const t = Math.max(0, Math.min(1, dz / VIEW_DIST));
        const depth = Math.pow(1 - t, 1.55);
        return {
            y: HORIZON_Y + (PLAYER_SCREEN_Y - HORIZON_Y) * depth,
            halfW: TRACK_HALF_W_TOP + (TRACK_HALF_W_BOTTOM - TRACK_HALF_W_TOP) * depth,
            scale: 0.34 + 0.66 * depth,
        };
    }

    private _laneToScreenX(laneX: number, dz: number): number {
        const p = this._project(dz);
        return W * 0.5 + laneX * p.halfW;
    }

    private _render(dt: number): void {
        const g = this._layer.graphics;
        g.clear();

        g.drawRect(0, 0, W, 420, '#7DD3FC');
        g.drawRect(0, 420, W, 860, '#93E0FF');

        // Overdrive Anime Speedlines along screen edges when streak >= 3!
        const speedLineCount = this._streak >= 3 ? 12 : 6;
        VfxDraw.withAlpha(g, this._streak >= 3 ? 0.65 : 0.32, () => {
            for (let i = 0; i < speedLineCount; i++) {
                const lx = i < speedLineCount / 2 ? 22 + i * 24 : W - 22 - (i - speedLineCount / 2) * 24;
                const ly = (this._time * (this._streak >= 3 ? 980 : 520) + i * 170) % H;
                g.drawLine(lx, ly, lx, ly + (this._streak >= 3 ? 88 : 44), this._streak >= 3 ? '#FDE047' : '#FFFFFF', this._streak >= 3 ? 4 : 3);
            }
        });

        // Segmented Runway with clear painted warnings BEFORE chasms & narrow bridges!
        const slices = 22;
        const sliceDz = VIEW_DIST / slices;
        for (let i = slices - 1; i >= 0; i--) {
            const zN = i * sliceDz;
            const zF = (i + 1) * sliceDz;
            const lay = this._layoutAt(this._z + zN);
            const pN = this._project(zN);
            const pF = this._project(zF);

            if (lay === 'full') {
                g.drawPoly(0, 0, [W * 0.5 - pF.halfW, pF.y, W * 0.5 + pF.halfW, pF.y, W * 0.5 + pN.halfW, pN.y + 1, W * 0.5 - pN.halfW, pN.y + 1], '#FFFFFF');
                g.drawLine(W * 0.5 - pF.halfW, pF.y, W * 0.5 - pN.halfW, pN.y, '#BAE6FD', 3);
                g.drawLine(W * 0.5 + pF.halfW, pF.y, W * 0.5 + pN.halfW, pN.y, '#BAE6FD', 3);
            } else if (lay === 'narrow') {
                const nF = pF.halfW * 0.40;
                const nN = pN.halfW * 0.40;
                g.drawPoly(0, 0, [W * 0.5 - nF, pF.y, W * 0.5 + nF, pF.y, W * 0.5 + nN, pN.y + 1, W * 0.5 - nN, pN.y + 1], '#F8FAFC', '#22C55E', 3);
            } else {
                for (const side of [-1, 1]) {
                    const iF = side * pF.halfW * 0.25;
                    const oF = side * pF.halfW * 0.96;
                    const iN = side * pN.halfW * 0.25;
                    const oN = side * pN.halfW * 0.96;
                    g.drawPoly(0, 0, [W * 0.5 + iF, pF.y, W * 0.5 + oF, pF.y, W * 0.5 + oN, pN.y + 1, W * 0.5 + iN, pN.y + 1], '#F8FAFC', '#FB7185', 2.5);
                }
            }
        }
        if (this._layoutAt(this._z) === 'full') {
            g.drawPoly(0, 0, [W * 0.5 - TRACK_HALF_W_BOTTOM, PLAYER_SCREEN_Y, W * 0.5 + TRACK_HALF_W_BOTTOM, PLAYER_SCREEN_Y, W * 0.5 + TRACK_HALF_W_BOTTOM + 74, H, W * 0.5 - TRACK_HALF_W_BOTTOM - 74, H], '#FFFFFF');
        }

        // EARLY TELEGRAPH FLOOR WARNINGS (480px before Twin Rails or Narrow Bridge!)
        for (const seg of this._segments) {
            const warnDz = seg.zStart - 220 - this._z;
            if (warnDz > 0 && warnDz < VIEW_DIST) {
                const p = this._project(warnDz);
                const pulse = 0.65 + Math.sin(this._time * 16) * 0.35;
                VfxDraw.withAlpha(g, pulse, () => {
                    const txt = seg.layout === 'split_rails' ? '◀  前方双轨! 下滑分裂  ▶' : '▶  前方独木桥! 上滑合拢  ◀';
                    const col = seg.layout === 'split_rails' ? '#EF4444' : '#16A34A';
                    VfxDraw.drawText(g, txt, W * 0.5, p.y - 16 * p.scale, `bold ${Math.round(24 * p.scale)}px PingFang SC`, col, '#FFFFFF', 2.5, 'center');
                });
            }
        }

        // Multiplier Landing Discs beyond Finish Ramp
        if (!this._model.endlessMode) {
            const finishDz = this._trackLen - this._z;
            if (finishDz < VIEW_DIST + 300 || this._phase === 'launch' || this._phase === 'win') {
                const baseProg = this._phase === 'launch' || this._phase === 'win' ? 1 : Math.max(0, 1 - finishDz / VIEW_DIST);
                for (let k = DISC_MULTS.length - 1; k >= 0; k--) {
                    const discY = 122 + (DISC_MULTS.length - 1 - k) * 40 + (1 - baseProg) * 35;
                    const s = 0.48 + (DISC_MULTS.length - 1 - k) * 0.085;
                    const rx = 112 * s;
                    const ry = 30 * s;
                    const hl = (this._phase === 'launch' || this._phase === 'win') && k === this._landedDiscIdx;
                    const poly: number[] = [];
                    for (let i = 0; i < 18; i++) {
                        const a = (i / 18) * Math.PI * 2;
                        poly.push(W * 0.5 + Math.cos(a) * rx, discY + Math.sin(a) * ry);
                    }
                    g.drawPoly(0, 0, poly, hl ? '#FDE047' : '#FEF9C3', hl ? '#EF4444' : '#F97316', 7 * s);
                    VfxDraw.drawText(g, `×${DISC_MULTS[k]}`, W * 0.5, discY - 12 * s, `bold ${Math.round(26 * s)}px PingFang SC`, '#0F172A', '#FFFFFF', 2, 'center');
                }
            }
        }

        // Runway Objects
        const visible = this._objects
            .filter((o) => !o.hit && o.z - this._z >= -20 && o.z - this._z <= VIEW_DIST)
            .sort((a, b) => b.z - a.z);

        for (const o of visible) {
            const proj = this._project(o.z - this._z);
            const sx = W * 0.5 + o.laneX * proj.halfW;
            const sy = proj.y;
            const s = proj.scale;

            if (o.kind === 'cube') {
                this._drawJellyCube(g, sx, sy, 92 * s, o.value, 1, false);
            } else if (o.kind === 'cash') {
                this._drawCashCube(g, sx, sy, 84 * s);
            } else if (o.kind === 'ring') {
                const ringPoly: number[] = [];
                for (let i = 0; i < 18; i++) {
                    const a = (i / 18) * Math.PI * 2;
                    ringPoly.push(sx + Math.cos(a) * 86 * s, sy + Math.sin(a) * 30 * s);
                }
                g.drawPoly(0, 0, ringPoly, undefined, '#FACC15', 10 * s);
            } else if (o.kind === 'wedge') {
                g.drawPoly(0, 0, [sx, sy - 76 * s, sx + 34 * s, sy + 6 * s, sx - 34 * s, sy + 6 * s], '#E2E8F0', '#0F172A', 3 * s);
                g.drawLine(sx, sy - 74 * s, sx, sy + 4 * s, '#EF4444', 5 * s);
            } else if (o.kind === 'barrier') {
                const bw = o.width * proj.halfW * 1.12;
                const bh = 44 * s;
                g.drawRect(sx - bw * 0.42, sy - 6 * s, 10 * s, 26 * s, '#78350F');
                g.drawRect(sx + bw * 0.42 - 10 * s, sy - 6 * s, 10 * s, 26 * s, '#78350F');
                g.drawRect(sx - bw * 0.5, sy - bh, bw, bh * 0.72, '#FFFFFF', '#7F1D1D', 2.5 * s);
                const stripeW = bw / 5;
                for (let k = 0; k < 5; k += 2) g.drawRect(sx - bw * 0.5 + k * stripeW, sy - bh, stripeW, bh * 0.72, '#EF4444');
            } else if (o.kind === 'roller') {
                const rw = o.width * proj.halfW * 1.12;
                const rh = 62 * s;
                g.drawRect(sx - rw * 0.5 - 8 * s, sy - rh * 0.8, 12 * s, rh * 0.85, '#FACC15', '#B45309', 2);
                g.drawRect(sx + rw * 0.5 - 4 * s, sy - rh * 0.8, 12 * s, rh * 0.85, '#FACC15', '#B45309', 2);
                g.drawRect(sx - rw * 0.5, sy - rh, rw, rh, '#FB7185', '#9F1239', 3 * s);
                const barY = sy - rh + ((this._time * 120) % rh);
                VfxDraw.withAlpha(g, 0.5, () => g.drawRect(sx - rw * 0.48, barY, rw * 0.96, 10 * s, '#FFF1F2'));
            }
        }

        // Trails & Watermelon Chips
        const skinDef = JELLY_SKINS.find((s) => s.id === this._model.equippedSkin) ?? JELLY_SKINS[0];
        for (const c of this._cubes) {
            if (c.falling || c.yLift > 25) continue;
            const sx = this._laneToScreenX(c.laneX, 0);
            const trailCol = this._streak >= 3 ? '#FDE047' : this._model.equippedSkin === 'classic' ? getTierColors(c.value).top : skinDef.trailColor;
            VfxDraw.withAlpha(g, 0.44, () => {
                g.drawPoly(0, 0, [sx - 42, PLAYER_SCREEN_Y + 8, sx + 42, PLAYER_SCREEN_Y + 8, sx + 66, H, sx - 66, H], trailCol);
            });
        }
        for (const m of this._melonChips) {
            g.drawCircle(m.x, m.y, 14, '#EF4444', '#16A34A', 4);
            g.drawCircle(m.x - 3, m.y - 2, 2, '#0F172A');
            g.drawCircle(m.x + 4, m.y + 1, 2, '#0F172A');
        }

        // Player Jelly Cubes (blink gently when invuln shield active)
        const blinkHide = this._invulnTimer > 0 && Math.floor(this._time * 22) % 2 === 0;
        if (!blinkHide) {
            for (const c of this._cubes) {
                let sx = this._laneToScreenX(c.laneX, 0);
                let sy = PLAYER_SCREEN_Y - c.yLift;
                let sz = 104;
                if (this._phase === 'launch') {
                    const targetY = 122 + (DISC_MULTS.length - 1 - this._landedDiscIdx) * 40;
                    sx = W * 0.5;
                    sy = PLAYER_SCREEN_Y + (targetY - PLAYER_SCREEN_Y) * this._launchZ - Math.sin(this._launchZ * Math.PI) * 240;
                    sz = 104 * (1 - this._launchZ * 0.38);
                }
                if (!c.falling && this._phase !== 'launch') {
                    VfxDraw.withAlpha(g, Math.max(0.12, 0.35 - c.yLift * 0.0012), () => g.drawRect(sx - sz * 0.48, PLAYER_SCREEN_Y + 8, sz * 0.96, 18, '#0F172A'));
                }
                this._drawJellyCube(g, sx, sy, sz, c.value, c.crushedTimer > 0 ? 1.55 : c.sx, true);
            }
        }

        // Heartbeat Red Border Pulse when dangerously close to cliff edge!
        if (this._cliffDanger > 0.12 && this._phase === 'run') {
            VfxDraw.withAlpha(g, this._cliffDanger * 0.42, () => {
                g.drawRect(0, 0, 26, H, '#EF4444');
                g.drawRect(W - 26, 0, 26, H, '#EF4444');
            });
        }

        VfxDraw.updateAndDrawParticles(g, this._particles, dt);
        VfxDraw.updateAndDrawFloats(g, this._floats, dt);

        this._drawHud(g);
        if (this._shopOpen) this._drawShop(g);
        else if (this._phase === 'win') this._drawWinOverlay(g);
        else if (this._phase === 'fail') this._drawFailOverlay(g);
    }

    private _drawJellyCube(g: Laya.Graphics, x: number, y: number, size: number, val: number, sx: number, isPlayer: boolean): void {
        const w = size * sx;
        const h = size / Math.sqrt(Math.max(0.55, sx));
        const topDepth = h * 0.34;
        const colors = getTierColors(val);

        let topCol = colors.top;
        let frontCol = colors.front;
        if (isPlayer && this._model.equippedSkin === 'watermelon') {
            topCol = '#FB7185'; frontCol = '#E11D48';
        } else if (isPlayer && this._model.equippedSkin === 'rainbow') {
            const rb = ['#F472B6', '#FACC15', '#4ADE80', '#38BDF8', '#C084FC'];
            const idx = Math.floor(this._time * 6) % 5;
            topCol = rb[idx]; frontCol = rb[(idx + 2) % 5];
        } else if (isPlayer && this._model.equippedSkin === 'gold') {
            topCol = '#FEF08A'; frontCol = '#EAB308';
        }

        g.drawPoly(0, 0, [x - w * 0.42, y - h - topDepth, x + w * 0.42, y - h - topDepth, x + w * 0.5, y - h, x - w * 0.5, y - h], topCol, '#FFFFFF', 2.5);
        g.drawRect(x - w * 0.5, y - h, w, h, frontCol, '#0F172A', 3);
        if (isPlayer && this._model.equippedSkin === 'watermelon') g.drawRect(x - w * 0.5 + 2, y - 12, w - 4, 10, '#22C55E');
        VfxDraw.withAlpha(g, 0.3, () => g.drawRect(x - w * 0.42, y - h + 6, w * 0.84, 10, '#FFFFFF'));

        const label = format2048(val);
        const fz = Math.round(Math.max(14, size * (label.length >= 4 ? 0.25 : 0.32)));
        VfxDraw.drawText(g, label, x, y - h - topDepth * 0.78, `bold ${Math.round(fz * 0.82)}px PingFang SC`, '#FFFFFF', '#0F172A', 2.5, 'center');
        VfxDraw.drawText(g, label, x, y - h * 0.62, `bold ${fz}px PingFang SC`, '#FFFFFF', '#0F172A', 3, 'center');
    }

    private _drawCashCube(g: Laya.Graphics, x: number, y: number, size: number): void {
        g.drawPoly(0, 0, [x - size * 0.4, y - size * 1.25, x + size * 0.4, y - size * 1.25, x + size * 0.5, y - size, x - size * 0.5, y - size], '#F87171', '#FFFFFF', 2);
        g.drawRect(x - size * 0.5, y - size, size, size, '#EF4444', '#7F1D1D', 3);
        VfxDraw.drawText(g, '$', x, y - size * 0.68, `bold ${Math.round(size * 0.48)}px PingFang SC`, '#FFFFFF', '#0F172A', 3, 'center');
    }

    private _drawHud(g: Laya.Graphics): void {
        VfxDraw.drawButton(g, 20, 22, 180, 62, `🪙 ${this._model.coins}`, '#0F172A', '#FACC15', '#FDE047', 23);
        const lvLabel = this._model.endlessMode ? `∞ 最高 ${format2048(this._model.endlessBest)}` : `第 ${this._model.level} 关`;
        VfxDraw.drawButton(g, 212, 22, 218, 62, lvLabel, '#0F172A', '#38BDF8', '#FFFFFF', 22);
        VfxDraw.drawButton(g, 442, 22, 118, 62, '🎨 皮肤', '#EC4899', '#FBCFE8', '#FFFFFF', 20);
        VfxDraw.drawButton(g, 568, 22, 132, 62, this._model.endlessMode ? '∞ 关卡' : '∞ 无尽', this._model.endlessMode ? '#22C55E' : '#8B5CF6', '#FFFFFF', '#FFFFFF', 20);
        VfxDraw.drawButton(g, 20, 96, 66, 52, this._model.muted ? '🔇' : '🔊', '#0F172A', '#94A3B8', '#FFFFFF', 22);

        if (!this._model.endlessMode) {
            const prog = Math.max(0, Math.min(1, this._z / this._trackLen));
            VfxDraw.drawHpBar(g, W * 0.5 + 30, 122, 420, 20, prog, this._streak >= 3 ? '#FACC15' : '#22C55E', '#0F172A', '#FFFFFF');
        }

        // Overdrive Streak Banner!
        if (this._phase === 'run' && this._streak >= 2) {
            VfxDraw.drawText(
                g,
                this._streak >= 3 ? `🔥 极速超载 ×${this._streak}! (双倍现金!)` : `⚡ 连击 ×${this._streak}`,
                W * 0.5,
                156,
                `bold ${this._streak >= 3 ? 28 : 22}px PingFang SC`,
                this._streak >= 3 ? '#FDE047' : '#FFFFFF',
                '#0F172A',
                3,
                'center'
            );
        }

        if (this._phase === 'ready') {
            VfxDraw.withAlpha(g, 0.82, () => g.drawRect(64, 535, 592, 152, '#0F172A'));
            VfxDraw.drawText(g, '🍓 Jelly Run 2048 极速平衡版', W * 0.5, 558, 'bold 32px PingFang SC', '#FDE047', '', 0, 'center');
            VfxDraw.drawText(g, '左右滑纯转向（零误触）· 下滑分裂 / 上滑合体', W * 0.5, 608, 'bold 19px PingFang SC', '#7DD3FC', '', 0, 'center');
            VfxDraw.drawText(g, '连合触发极速超载 · 贴边躲障赢 ⚡极限擦身 奖励!', W * 0.5, 644, 'bold 18px PingFang SC', '#FFFFFF', '', 0, 'center');
        }

        // Clutch Finish Timing Bar right before ramp!
        if (this._phase === 'run' && !this._model.endlessMode && !this._sprintBoosted && this._trackLen - this._z < 420) {
            g.drawRect(140, 1052, 440, 44, '#0F172A', '#FFFFFF', 3);
            g.drawRect(292, 1056, 136, 36, '#FACC15'); // Golden sweet zone!
            const cx = 148 + this._sprintCursor * 424;
            g.drawRect(cx - 6, 1044, 12, 60, '#EF4444', '#FFFFFF', 2);
            VfxDraw.drawButton(g, 150, 1132, 420, 102, '🚀 拍停金区 · 终极飞跃 (+1档)!', '#EC4899', '#FEF08A', '#FFFFFF', 24);
        } else if (this._phase === 'run') {
            const alive = this._cubes.filter((c) => !c.falling);
            const unequalPair = !this._splitHeld && alive.length === 2 && alive[0].value !== alive[1].value;
            VfxDraw.drawButton(
                g,
                150,
                1132,
                420,
                102,
                this._splitHeld ? '⬆ 上滑 / 点此合拢 (自动×2!)' : unequalPair ? '⬇ 再次分开 (前方已刷补齐块!)' : '⬇ 下滑 / 点此一分为二',
                this._splitHeld ? '#22C55E' : '#F97316',
                '#FFFFFF',
                '#FFFFFF',
                23
            );
        }
    }

    private _drawShop(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.84, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.drawRect(44, 160, W - 88, 900, '#111827', '#38BDF8', 4);
        VfxDraw.drawText(g, '🎨 果冻皮肤工坊', 76, 188, 'bold 32px PingFang SC', '#FFFFFF', '', 0, 'left');
        VfxDraw.drawButton(g, 588, 175, 68, 54, '✕', '#EF4444', '#FECACA', '#FFFFFF', 24);

        for (let i = 0; i < JELLY_SKINS.length; i++) {
            const skin = JELLY_SKINS[i];
            const col = i % 2;
            const row = Math.floor(i / 2);
            const cx = 74 + col * 296;
            const cy = 280 + row * 330;
            const owned = this._model.ownedSkins.includes(skin.id);
            const active = this._model.equippedSkin === skin.id;

            g.drawRect(cx, cy, 276, 304, active ? '#1E293B' : '#0F172A', active ? '#4ADE80' : '#334155', active ? 4 : 2);
            g.drawCircle(cx + 138, cy + 95, 48, skin.trailColor, '#FFFFFF', 4);
            VfxDraw.drawText(g, skin.id === 'watermelon' ? '🍉' : skin.id === 'gold' ? '👑' : skin.id === 'rainbow' ? '🌈' : '🧊', cx + 138, cy + 72, 'bold 42px PingFang SC', '#FFFFFF', '', 0, 'center');
            VfxDraw.drawText(g, skin.name, cx + 138, cy + 162, 'bold 24px PingFang SC', '#FFFFFF', '', 0, 'center');
            VfxDraw.drawText(g, skin.desc, cx + 138, cy + 195, 'bold 14px PingFang SC', '#94A3B8', '', 0, 'center');
            const label = active ? '✅ 已装备' : owned ? '装备皮肤' : `🪙 ${skin.price} 解锁`;
            const btnCol = active ? '#16A34A' : owned ? '#0284C7' : this._model.coins >= skin.price ? '#F59E0B' : '#475569';
            VfxDraw.drawButton(g, cx + 16, cy + 230, 244, 56, label, btnCol, '#FFFFFF', '#FFFFFF', 20);
        }
    }

    private _drawWinOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.drawRect(72, 330, 576, 635, '#1E1B4B', '#FACC15', 4);
        const finalVal = this._cubes[0]?.value ?? 2;
        VfxDraw.drawText(g, `🎉 飞跃落中 ×${this._targetMult} 靶盘!`, W * 0.5, 378, 'bold 40px PingFang SC', '#FDE047', '#0F172A', 4, 'center');
        VfxDraw.drawText(g, `最终果冻: ${format2048(finalVal)}   |   极限擦身: ${this._closeCalls} 次`, W * 0.5, 468, 'bold 24px PingFang SC', '#7DD3FC', '', 0, 'center');
        VfxDraw.drawText(g, `结算奖励: +${this._lastPayout} 🪙`, W * 0.5, 540, 'bold 38px PingFang SC', '#4ADE80', '#0F172A', 3, 'center');
        if (!this._doubled) {
            VfxDraw.drawButton(g, 110, 745, 500, 80, `🎬 看激励视频 双倍领 +${this._lastPayout} 🪙`, '#EC4899', '#FBCFE8', '#FFFFFF', 24);
        }
        VfxDraw.drawButton(g, 150, 848, 420, 80, '➡️ 挑战下一关 (Space)', '#22C55E', '#BBF7D0', '#FFFFFF', 28);
    }

    private _drawFailOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.drawRect(76, 355, 568, 585, '#1F1224', '#EF4444', 4);
        VfxDraw.drawText(g, '💥 果冻坠毁啦!', W * 0.5, 412, 'bold 44px PingFang SC', '#FCA5A5', '#0F172A', 4, 'center');
        VfxDraw.drawText(g, `历史最高果冻: ${format2048(this._model.bestValue)} · 擦身 ${this._closeCalls} 次`, W * 0.5, 508, 'bold 25px PingFang SC', '#FFFFFF', '', 0, 'center');
        if (!this._revived) {
            VfxDraw.drawButton(g, 110, 725, 500, 80, '🎬 看激励视频 无敌护盾复活继续冲!', '#16A34A', '#BBF7D0', '#FFFFFF', 23);
        }
        VfxDraw.drawButton(g, 155, 830, 410, 78, '🔄 重新出发 (Space)', '#F59E0B', '#FEF3C7', '#FFFFFF', 26);
    }
}
