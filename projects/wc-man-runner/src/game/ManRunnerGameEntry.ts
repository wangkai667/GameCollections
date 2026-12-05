import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';
import {
    applyGateOp,
    formatPower,
    GateDef,
    HatId,
    HitZone,
    IslandBossDef,
    ManRunnerAudio,
    ManRunnerModel,
    resolveWeaponTier,
    RUNNER_HATS,
} from './ManRunnerModel';

interface GatePair {
    z: number;
    left: GateDef;
    right: GateDef;
    moving: boolean;
    isFinale: boolean;
    hit: boolean;
}

interface TrackItem {
    z: number;
    laneX: number;
    kind: 'npc' | 'spikes' | 'skybomb' | 'diamond';
    value: number;
    phaseOffset: number;
    hit: boolean;
    closeCalled: boolean;
}

interface SlidingBridge {
    zStart: number;
    zEnd: number;
    amp: number;
    speed: number;
    phase: number;
}

interface ActiveRocket {
    t: number;
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    color: string;
    isClutchNuke: boolean;
}

interface BossDebris {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    life: number;
}

const W = VerticalViewport.WIDTH;
const H = VerticalViewport.HEIGHT;
const HORIZON_Y = 215;
const VIEW_DIST = 1160;
const PLAYER_Y = 935;
const TRACK_HALF_BOT = 275;
const TRACK_HALF_TOP = 92;

export class ManRunnerGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;
    private readonly _model = new ManRunnerModel();
    private readonly _sfx = new ManRunnerAudio();

    // Runner state
    private _phase: 'lobby' | 'run' | 'boss' | 'clutch' | 'result' = 'lobby';
    private _power = 2;
    private _laneX = 0;
    private _z = 0;
    private _trackLen = 4600;
    private _baseSpeed = 390;
    private _gates: GatePair[] = [];
    private _items: TrackItem[] = [];
    private _bridges: SlidingBridge[] = [];
    private _pulse = 1;
    private _rescueLift = 0;      // parabolic rescue bounce when slipping off a moving bridge!
    private _rescueVy = 0;
    private _invulnTimer = 0;     // 0.9s post-hit grace blink shield
    private _mathStreak = 0;      // consecutive optimal gate picks -> Speed Turbo!
    private _closeCalls = 0;
    private _hatShopOpen = false;

    // Crosshair Sniper Boss + Enrage Timer + Clutch Nuke state!
    private _boss!: IslandBossDef;
    private _bossHp = 720;
    private _bossMaxHp = 720;
    private _bossX = W * 0.5;
    private _bossFlash = 0;
    private _bossRecoil = 0;
    private _bossRageTimer = 9.0; // Countdown until Boss unleashes counter-slam!
    private _bossStunTimer = 0;   // Headshot interrupts & staggers Boss!
    private _rocketsLeft = 3;
    private _clutchUsed = false;
    private _aimX = W * 0.5;
    private _aimY = 335;
    private _aiming = false;
    private _activeRockets: ActiveRocket[] = [];
    private _debris: BossDebris[] = [];
    private _hitStop = 0;
    private _bossDefeated = false;
    private _lastPayout = 0;
    private _doubled = false;
    private _startBoosted = false;

    // Input
    private _dragging = false;
    private _dragStartX = 0;
    private _dragStartLane = 0;
    private _keyLeft = false;
    private _keyRight = false;

    // Juice
    private _time = 0;
    private _shake = 0;
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];
    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _keyUpHandler!: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._model.load();
        this._sfx.muted = this._model.muted;

        this._vp = new VerticalViewport(this.root, '#0EA5E9');
        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._vp.content.addChild(this._layer);

        this._setupRun();

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onUp);

        this._keyDownHandler = (e: KeyboardEvent) => {
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this._keyLeft = true;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this._keyRight = true;
            if (e.code === 'Space') {
                e.preventDefault();
                if (this._hatShopOpen) return;
                if (this._phase === 'lobby') this._phase = 'run';
                else if (this._phase === 'boss') this._launchRocket(this._aimX, this._aimY, false);
                else if (this._phase === 'result') this._setupRun();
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

    private _setupRun(): void {
        this._phase = 'lobby';
        this._startBoosted = false;
        this._power = this._model.startPower;
        this._laneX = 0;
        this._z = 0;
        this._trackLen = 4700 + Math.min(1800, (this._model.island - 1) * 320);
        this._baseSpeed = 390 + Math.min(110, (this._model.island - 1) * 15);
        this._model.runDiamonds = 0;
        this._boss = this._model.currentBoss;
        this._bossMaxHp = this._boss.hp;
        this._bossHp = this._boss.hp;
        this._bossX = W * 0.5;
        this._bossFlash = 0;
        this._bossRecoil = 0;
        this._bossRageTimer = 9.0;
        this._bossStunTimer = 0;
        this._clutchUsed = false;
        this._activeRockets = [];
        this._debris = [];
        this._rescueLift = 0;
        this._rescueVy = 0;
        this._invulnTimer = 0;
        this._mathStreak = 0;
        this._closeCalls = 0;
        this._doubled = false;

        this._buildCourse();
    }

    private _buildCourse(): void {
        this._gates = [];
        this._items = [];
        this._bridges = [];

        const pairTemplates: Array<[GateDef, GateDef]> = [
            [{ op: 'div', value: 2, label: '÷2', isPositive: false }, { op: 'mul', value: 4, label: '×4', isPositive: true }],
            [{ op: 'mul', value: 2, label: '×2', isPositive: true }, { op: 'sub', value: 16, label: '-16', isPositive: false }],
            [{ op: 'add', value: 64, label: '+64', isPositive: true }, { op: 'mul', value: 2, label: '×2', isPositive: true }],
            [{ op: 'div', value: 4, label: '÷4', isPositive: false }, { op: 'mul', value: 2, label: '×2', isPositive: true }],
            [{ op: 'add', value: 128, label: '+128', isPositive: true }, { op: 'mul', value: 4, label: '×4', isPositive: true }],
            [{ op: 'sub', value: 128, label: '-128', isPositive: false }, { op: 'mul', value: 2, label: '×2', isPositive: true }],
        ];

        let z = 490;
        let idx = 0;
        let expected = this._power;

        while (z < this._trackLen - 760) {
            const tpl = pairTemplates[(idx + this._model.island - 1) % pairTemplates.length];
            const flip = idx % 2 === 1;
            this._gates.push({
                z,
                left: flip ? tpl[1] : tpl[0],
                right: flip ? tpl[0] : tpl[1],
                moving: idx >= 3 && idx % 3 === 0,
                isFinale: false,
                hit: false,
            });

            const midZ = z + 275;
            if (idx > 0 && idx % 3 === 2 && midZ + 210 < this._trackLen - 640) {
                this._bridges.push({
                    zStart: midZ - 60,
                    zEnd: midZ + 170,
                    amp: 0.42,
                    speed: 1.7 + (this._model.island % 3) * 0.25,
                    phase: idx * 1.1,
                });
            } else {
                const npcLane = idx % 2 === 0 ? -0.48 : 0.48;
                this._items.push({ z: midZ - 55, laneX: npcLane, kind: 'npc', value: Math.min(2048, expected), phaseOffset: 0, hit: false, closeCalled: false });

                if (idx % 2 === 0) {
                    this._items.push({ z: midZ + 45, laneX: -npcLane, kind: 'spikes', value: 0, phaseOffset: idx * 1.4, hit: false, closeCalled: false });
                } else {
                    this._items.push({ z: midZ + 45, laneX: -npcLane, kind: 'skybomb', value: 0, phaseOffset: 0, hit: false, closeCalled: false });
                }

                for (let d = 0; d < 3; d++) {
                    this._items.push({
                        z: midZ - 35 + d * 48,
                        laneX: npcLane * (1 - d * 0.45),
                        kind: 'diamond',
                        value: 1,
                        phaseOffset: 0,
                        hit: false,
                        closeCalled: false,
                    });
                }
            }

            expected = Math.min(4096, expected * 2);
            z += 560; // Slightly wider gate spacing gives crisp heart-pounding time for mental math!
            idx++;
        }

        // FINAL HIGH-STAKES SPRINT GATE right before the Boss Bridge (Moving ×4 vs ÷2!)
        this._gates.push({
            z: this._trackLen - 400,
            left: { op: 'mul', value: 4, label: '×4 决胜!', isPositive: true },
            right: { op: 'div', value: 2, label: '÷2 险门', isPositive: false },
            moving: true,
            isFinale: true,
            hit: false,
        });
    }

    private _bridgeAt(z: number): SlidingBridge | null {
        for (const b of this._bridges) {
            if (z >= b.zStart && z <= b.zEnd) return b;
        }
        return null;
    }

    private _bridgeCenter(b: SlidingBridge): number {
        return Math.sin(this._time * b.speed + b.phase) * b.amp;
    }

    private _enterBossPhase(): void {
        this._phase = 'boss';
        this._activeRockets = [];
        this._debris = [];
        this._rocketsLeft = 3;
        this._bossRageTimer = 9.0;
        this._bossStunTimer = 0;
        this._aimX = W * 0.5;
        this._aimY = 335;
        this._aiming = false;
        const wInfo = resolveWeaponTier(this._power);
        this._sfx.playGate(true);
        this._floats.push({
            x: W * 0.5,
            y: 255,
            vy: -35,
            text: `${wInfo.name} 就绪! 爆头打断 Boss 蓄力!`,
            color: '#FDE047',
            size: 25,
            life: 2.0,
            maxLife: 2.0,
        });
    }

    private _launchRocket(tx: number, ty: number, isClutchNuke: boolean): void {
        if ((this._phase !== 'boss' && !isClutchNuke) || (!isClutchNuke && this._rocketsLeft <= 0) || this._activeRockets.length > 0) return;
        if (!isClutchNuke) this._rocketsLeft--;
        const wInfo = resolveWeaponTier(this._power);
        this._activeRockets.push({
            t: 0,
            startX: W * 0.5,
            startY: 1030,
            targetX: tx,
            targetY: ty,
            color: isClutchNuke || wInfo.tier === 'nuke' ? '#FDE047' : wInfo.tier === 'bazooka' ? '#FB923C' : '#38BDF8',
            isClutchNuke,
        });
        this._shake = isClutchNuke ? 14 : 8;
        this._sfx.playRocketLaunch();
        VfxDraw.spawnBurst(this._particles, W * 0.5, 1000, isClutchNuke ? 26 : 14, '#FDE047', 230, 7, 120, true);
    }

    private _onDown(): void {
        const pt = this._vp.getPointerVirtual();

        if (this._hatShopOpen) {
            if (VfxDraw.hitRect(pt.x, pt.y, 588, 150, 68, 54) || pt.y < 140 || pt.y > 1085) {
                this._hatShopOpen = false;
                return;
            }
            for (let i = 0; i < RUNNER_HATS.length; i++) {
                const cy = 235 + i * 162;
                if (VfxDraw.hitRect(pt.x, pt.y, 446, cy + 44, 186, 62)) {
                    const res = this._model.buyOrEquipHat(RUNNER_HATS[i].id);
                    if (res !== 'insufficient') this._sfx.playVictory();
                    else {
                        this._sfx.playGate(false);
                        this._floats.push({ x: W * 0.5, y: 215, vy: -40, text: '💎 粉钻不足!', color: '#F9A8D4', size: 26, life: 0.9, maxLife: 0.9 });
                    }
                    return;
                }
            }
            return;
        }

        if (VfxDraw.hitRect(pt.x, pt.y, 624, 22, 74, 62)) {
            this._model.muted = !this._model.muted;
            this._sfx.muted = this._model.muted;
            this._model.save();
            return;
        }

        // Emergency Clutch Nuke Offer (Boss survived with < 40% HP!)
        if (this._phase === 'clutch') {
            if (VfxDraw.hitRect(pt.x, pt.y, 96, 690, 528, 86)) {
                void this.platform.requestRewardAd('boss_continue').then((ok) => {
                    if (ok) {
                        this._clutchUsed = true;
                        this._phase = 'boss';
                        this._bossRageTimer = 6.0;
                        this._launchRocket(this._bossX, 335, true);
                    }
                });
                return;
            }
            if (VfxDraw.hitRect(pt.x, pt.y, 185, 798, 350, 70)) {
                this._finishBossBattle(false);
                return;
            }
            return;
        }

        if (this._phase === 'lobby') {
            if (VfxDraw.hitRect(pt.x, pt.y, 20, 96, 134, 54)) { this._hatShopOpen = true; return; }
            if (VfxDraw.hitRect(pt.x, pt.y, 34, 1088, 206, 134)) {
                if (this._model.upgradeStartPower()) {
                    this._power = this._model.startPower * (this._startBoosted ? 2 : 1);
                    this._pulse = 1.38;
                    this._sfx.playGate(true);
                } else this._sfx.playGate(false);
                return;
            }
            if (VfxDraw.hitRect(pt.x, pt.y, 257, 1088, 206, 134)) {
                if (this._model.upgradeCannon()) this._sfx.playGate(true);
                else this._sfx.playGate(false);
                return;
            }
            if (VfxDraw.hitRect(pt.x, pt.y, 480, 1088, 206, 134)) {
                if (!this._startBoosted) {
                    void this.platform.requestRewardAd('overdrive_trial').then((ok) => {
                        if (ok) {
                            this._startBoosted = true;
                            this._power *= 2;
                            this._pulse = 1.45;
                            this._sfx.playGate(true);
                            this._floats.push({ x: W * 0.5, y: 740, vy: -50, text: `⚡ 开局战力翻倍 → ${formatPower(this._power)}!`, color: '#FDE047', size: 30, life: 1.2, maxLife: 1.2 });
                        }
                    });
                }
                return;
            }

            this._phase = 'run';
            this._dragging = true;
            this._dragStartX = pt.x;
            this._dragStartLane = this._laneX;
            return;
        }

        if (this._phase === 'run') {
            this._dragging = true;
            this._dragStartX = pt.x;
            this._dragStartLane = this._laneX;
            return;
        }

        if (this._phase === 'boss') {
            if (VfxDraw.hitRect(pt.x, pt.y, 175, 1110, 370, 92)) {
                this._launchRocket(this._aimX, this._aimY, false);
                return;
            }
            this._aiming = true;
            this._aimX = Math.max(90, Math.min(W - 90, pt.x));
            this._aimY = Math.max(220, Math.min(680, pt.y));
            return;
        }

        if (this._phase === 'result') {
            if (!this._doubled && VfxDraw.hitRect(pt.x, pt.y, 110, 745, 500, 80)) {
                void this.platform.requestRewardAd('run_double').then((ok) => {
                    if (ok) {
                        this._doubled = true;
                        this._model.coins += this._lastPayout;
                        this._model.save();
                        this._sfx.playVictory();
                        this._floats.push({ x: W * 0.5, y: 630, vy: -55, text: `+${this._lastPayout} 🪙 双倍到账!`, color: '#FDE047', size: 34, life: 1.2, maxLife: 1.2 });
                    }
                });
                return;
            }
            if (VfxDraw.hitRect(pt.x, pt.y, 150, 848, 420, 80)) {
                this._setupRun();
            }
        }
    }

    private _onMove(): void {
        const pt = this._vp.getPointerVirtual();
        if (this._phase === 'boss' && this._aiming) {
            this._aimX = Math.max(90, Math.min(W - 90, pt.x));
            this._aimY = Math.max(220, Math.min(680, pt.y));
            return;
        }
        if (!this._dragging || this._phase !== 'run') return;
        const dx = pt.x - this._dragStartX;
        this._laneX = Math.max(-0.82, Math.min(0.82, this._dragStartLane + dx / 250));
    }

    private _onUp(): void {
        if (this._phase === 'boss' && this._aiming) {
            this._aiming = false;
            this._launchRocket(this._aimX, this._aimY, false);
        }
        this._dragging = false;
    }

    private _update(dt: number): void {
        const clamped = Math.min(dt, 0.04);
        this._time += clamped;
        this._pulse += (1 - this._pulse) * Math.min(1, clamped * 10);
        if (this._invulnTimer > 0) this._invulnTimer = Math.max(0, this._invulnTimer - clamped);
        if (this._bossFlash > 0) this._bossFlash = Math.max(0, this._bossFlash - clamped);
        if (this._bossRecoil > 0) this._bossRecoil = Math.max(0, this._bossRecoil - clamped * 4.5);

        if (this._shake > 0) {
            this._shake = Math.max(0, this._shake - clamped * 32);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        if (this._hitStop > 0) {
            this._hitStop = Math.max(0, this._hitStop - clamped);
            this._render(clamped * 0.15);
            return;
        }

        for (let i = this._debris.length - 1; i >= 0; i--) {
            const d = this._debris[i];
            d.life -= clamped;
            if (d.life <= 0) { this._debris.splice(i, 1); continue; }
            d.vy += 980 * clamped;
            d.x += d.vx * clamped;
            d.y += d.vy * clamped;
        }

        if (!this._hatShopOpen) {
            if (this._phase === 'run') this._stepRun(clamped);
            else if (this._phase === 'boss') this._stepBoss(clamped);
        }

        this._render(clamped);
    }

    private _stepRun(dt: number): void {
        if (this._keyLeft) this._laneX = Math.max(-0.82, this._laneX - dt * 2.45);
        if (this._keyRight) this._laneX = Math.min(0.82, this._laneX + dt * 2.45);

        // Jetpack Rescue bounce arc when recovering from a bridge slip!
        if (this._rescueLift > 0 || this._rescueVy !== 0) {
            this._rescueVy -= 1450 * dt;
            this._rescueLift += this._rescueVy * dt;
            if (this._rescueLift <= 0) {
                this._rescueLift = 0;
                this._rescueVy = 0;
                this._pulse = 0.78;
            }
        }

        const turboMult = this._mathStreak >= 3 ? 1.15 : 1.0 + this._mathStreak * 0.03;
        this._z += this._baseSpeed * turboMult * dt;

        // Moving Bridge Check -> NEVER steals Boss Climax! Jetpack bounce rescue (÷2 + 1s invuln)!
        const br = this._bridgeAt(this._z);
        if (br && this._rescueLift <= 2 && this._invulnTimer <= 0) {
            const bc = this._bridgeCenter(br);
            if (Math.abs(this._laneX - bc) > 0.48) {
                this._power = Math.max(2, Math.floor(this._power / 2));
                this._laneX = bc;
                this._rescueLift = 40;
                this._rescueVy = 540;
                this._invulnTimer = 1.05;
                this._mathStreak = 0;
                this._shake = 12;
                this._sfx.playGate(false);
                VfxDraw.spawnBurst(this._particles, this._laneToScreenX(bc, 0), PLAYER_Y - 20, 18, '#38BDF8', 230, 7, 180, true);
                this._floats.push({ x: W * 0.5, y: PLAYER_Y - 145, vy: -70, text: '🛟 滑落喷气救回! ÷2', color: '#7DD3FC', size: 28, life: 0.95, maxLife: 0.95 });
            }
        }

        // 1. Red vs Green Math Gates + OPTIMAL MENTAL-MATH BONUS!
        for (const gp of this._gates) {
            if (gp.hit) continue;
            const dz = gp.z - this._z;
            if (dz > 36) break;
            if (dz < -36) continue;

            gp.hit = true;
            const shift = gp.moving ? Math.sin(this._time * (gp.isFinale ? 3.2 : 2.3) + gp.z * 0.01) * 0.35 : 0;
            const chosen = this._laneX < shift ? gp.left : gp.right;
            const other = this._laneX < shift ? gp.right : gp.left;
            const chosenVal = applyGateOp(this._power, chosen);
            const otherVal = applyGateOp(this._power, other);
            const isOptimal = chosenVal >= otherVal && chosen.isPositive;

            this._power = chosenVal;
            this._pulse = chosen.isPositive ? 1.44 : 0.66;
            this._sfx.playGate(chosen.isPositive);

            if (isOptimal) {
                this._mathStreak++;
                if (this._mathStreak >= 2) this._model.runDiamonds++;
            } else {
                this._mathStreak = 0;
            }

            const sx = this._laneToScreenX(this._laneX, 0);
            VfxDraw.spawnBurst(this._particles, sx, PLAYER_Y - 70, 22, isOptimal ? '#FDE047' : chosen.isPositive ? '#4ADE80' : '#EF4444', 250, 7, 200, true);
            const optTag = isOptimal && this._mathStreak >= 2 ? ` 🧠最优×${this._mathStreak}!` : '';
            this._floats.push({
                x: sx,
                y: PLAYER_Y - 145,
                vy: -80,
                text: `${chosen.label} → ${formatPower(this._power)}${optTag}`,
                color: isOptimal ? '#FDE047' : chosen.isPositive ? '#4ADE80' : '#FCA5A5',
                size: isOptimal ? 31 : 28,
                life: 0.95,
                maxLife: 0.95,
            });
            if (!chosen.isPositive) this._shake = 12;
        }

        // 2. NPCs, Rising Spikes, Falling Sky Bombs, Pink Diamonds + CLOSE-CALL ADRENALINE!
        for (const it of this._items) {
            if (it.hit) continue;
            const dz = it.z - this._z;
            if (dz > 48 || dz < -48) continue;

            const isHazard = it.kind === 'spikes' || it.kind === 'skybomb';
            // Player-friendly forgiving hazard hitbox (-16%) vs generous pickup hitbox!
            const reach = isHazard ? 0.27 : 0.37;
            const latDist = Math.abs(this._laneX - it.laneX);
            const sx = this._laneToScreenX(it.laneX, 0);

            if (isHazard && !it.closeCalled && dz < -10 && latDist > reach && latDist < reach + 0.19 && this._rescueLift < 20) {
                it.closeCalled = true;
                this._closeCalls++;
                this._model.runDiamonds += 2;
                this._sfx.playGate(true);
                VfxDraw.spawnBurst(this._particles, this._laneToScreenX(this._laneX, 0), PLAYER_Y - 60, 12, '#EC4899', 200, 6, 160, true);
                this._floats.push({ x: this._laneToScreenX(this._laneX, 0), y: PLAYER_Y - 140, vy: -82, text: '⚡ 极限擦身 +2 💎!', color: '#FBCFE8', size: 26, life: 0.85, maxLife: 0.85 });
            }

            if (latDist > reach) continue;

            if (it.kind === 'diamond') {
                it.hit = true;
                this._model.runDiamonds++;
                this._sfx.playGate(true);
                VfxDraw.spawnBurst(this._particles, sx, PLAYER_Y - 50, 10, '#F472B6', 170, 5, 160, true);
            } else if (it.kind === 'npc') {
                it.hit = true;
                if (this._power === it.value) {
                    this._power = Math.min(262144, this._power * 2);
                    this._pulse = 1.48;
                    this._sfx.playGate(true);
                    VfxDraw.spawnBurst(this._particles, sx, PLAYER_Y - 60, 24, '#FDE047', 250, 7.5, 200, true);
                    this._floats.push({ x: sx, y: PLAYER_Y - 140, vy: -80, text: `✨ 同数 ×2 → ${formatPower(this._power)}!`, color: '#FDE047', size: 30, life: 0.9, maxLife: 0.9 });
                } else if (this._power > it.value) {
                    this._power = Math.min(262144, this._power + it.value);
                    this._pulse = 1.3;
                    this._sfx.playGate(true);
                    VfxDraw.spawnBurst(this._particles, sx, PLAYER_Y - 60, 14, '#4ADE80', 200, 6, 200, true);
                    this._floats.push({ x: sx, y: PLAYER_Y - 135, vy: -75, text: `+${formatPower(it.value)}`, color: '#86EFAC', size: 28, life: 0.8, maxLife: 0.8 });
                } else if (this._invulnTimer <= 0) {
                    this._power = Math.max(2, Math.floor(this._power / 2));
                    this._invulnTimer = 0.9;
                    this._mathStreak = 0;
                    this._pulse = 0.65;
                    this._shake = 14;
                    this._sfx.playGate(false);
                    VfxDraw.spawnBurst(this._particles, sx, PLAYER_Y - 50, 20, '#EF4444', 240, 7, 240, true);
                    this._floats.push({ x: sx, y: PLAYER_Y - 135, vy: -65, text: '💥 强敌撞击 ÷2!', color: '#FCA5A5', size: 28, life: 0.85, maxLife: 0.85 });
                }
            } else if (it.kind === 'spikes' && this._invulnTimer <= 0 && this._rescueLift < 25) {
                const spikeUp = Math.sin(this._time * 4.2 + it.phaseOffset) > 0.25;
                if (spikeUp) {
                    it.hit = true;
                    this._power = Math.max(2, Math.floor(this._power / 2));
                    this._invulnTimer = 0.9;
                    this._mathStreak = 0;
                    this._pulse = 0.64;
                    this._shake = 14;
                    this._sfx.playGate(false);
                    VfxDraw.spawnBurst(this._particles, sx, PLAYER_Y - 30, 18, '#EF4444', 240, 7, 250, true);
                    this._floats.push({ x: sx, y: PLAYER_Y - 130, vy: -65, text: '💥 伸缩地刺 ÷2!', color: '#FCA5A5', size: 28, life: 0.85, maxLife: 0.85 });
                }
            } else if (it.kind === 'skybomb' && this._invulnTimer <= 0 && this._rescueLift < 25) {
                it.hit = true;
                this._power = Math.max(2, Math.floor(this._power / 2));
                this._invulnTimer = 0.9;
                this._mathStreak = 0;
                this._pulse = 0.62;
                this._shake = 18;
                this._sfx.playExplosion(false);
                VfxDraw.spawnBurst(this._particles, sx, PLAYER_Y - 40, 26, '#FB923C', 280, 8, 250, true);
                this._floats.push({ x: sx, y: PLAYER_Y - 135, vy: -70, text: '💣 天降炸弹 ÷2!', color: '#FCA5A5', size: 30, life: 0.9, maxLife: 0.9 });
            }
        }

        if (this._z >= this._trackLen) {
            this._enterBossPhase();
        }
    }

    private _stepBoss(dt: number): void {
        // Boss sways dynamically unless staggered by a Weak-Point Headshot!
        if (this._bossStunTimer > 0) {
            this._bossStunTimer = Math.max(0, this._bossStunTimer - dt);
        } else {
            this._bossX = W * 0.5 + Math.sin(this._time * (1.35 + this._model.island * 0.14)) * 125;
            if (this._activeRockets.length === 0) {
                this._bossRageTimer -= dt;
                if (this._bossRageTimer <= 0) {
                    // Boss unleashes crimson slam counter-attack!
                    this._shake = 22;
                    this._sfx.playExplosion(false);
                    this._triggerBossEndOrClutch();
                    return;
                }
            }
        }

        for (let i = this._activeRockets.length - 1; i >= 0; i--) {
            const rk = this._activeRockets[i];
            rk.t += dt * (rk.isClutchNuke ? 2.1 : 2.6);
            const tx = rk.isClutchNuke ? this._bossX : rk.targetX;
            const rx = rk.startX + (tx - rk.startX) * rk.t;
            const ry = rk.startY + (rk.targetY - rk.startY) * rk.t - Math.sin(rk.t * Math.PI) * 90;

            if (Math.random() < 0.78) {
                this._particles.push({
                    x: rx + (Math.random() - 0.5) * 10,
                    y: ry + 14,
                    vx: (Math.random() - 0.5) * 50,
                    vy: 50 + Math.random() * 40,
                    life: 0.35,
                    maxLife: 0.35,
                    size: (rk.isClutchNuke ? 15 : 10) * (1 - rk.t * 0.45),
                    color: rk.isClutchNuke ? '#FDE047' : '#F8FAFC',
                    gravity: -20,
                    glow: rk.isClutchNuke,
                });
            }

            if (rk.t >= 1) {
                this._activeRockets.splice(i, 1);
                this._resolveRocketImpact(tx, rk.targetY, rk.isClutchNuke);
            }
        }

        if (this._phase === 'boss' && this._rocketsLeft <= 0 && this._activeRockets.length === 0 && this._bossHp > 0) {
            this._triggerBossEndOrClutch();
        }
    }

    /** Golden benign-tension conversion: if Boss survives with < 42% HP, offer 1 emergency homing nuke! */
    private _triggerBossEndOrClutch(): void {
        if (!this._clutchUsed && this._bossHp > 0 && this._bossHp / this._bossMaxHp <= 0.42) {
            this._phase = 'clutch';
            this._sfx.playGate(false);
        } else {
            this._finishBossBattle(false);
        }
    }

    private _resolveRocketImpact(ix: number, iy: number, isClutchNuke: boolean): void {
        const bx = this._bossX;
        const headY = 335;
        const bodyY = 475;
        const dHead = Math.hypot(ix - bx, iy - headY);
        const dBody = Math.hypot(ix - bx, iy - bodyY);

        let zone: HitZone | 'miss' = isClutchNuke ? 'weakpoint' : 'miss';
        if (!isClutchNuke) {
            if (dHead <= 84) zone = 'weakpoint';
            else if (dBody <= 130 || dHead <= 132) zone = 'body';
            else if (Math.abs(ix - bx) <= 178 && iy >= 260 && iy <= 600) zone = 'limb';
        }

        if (zone === 'miss') {
            this._sfx.playExplosion(false);
            VfxDraw.spawnBurst(this._particles, ix, iy, 16, '#94A3B8', 180, 7, 220, false);
            this._floats.push({ x: ix, y: iy - 25, vy: -55, text: '💨 打偏了!', color: '#CBD5E1', size: 28, life: 0.85, maxLife: 0.85 });
            return;
        }

        const dmg = isClutchNuke ? Math.max(this._bossHp + 100, this._model.calcShotDamage(this._power, 'weakpoint') * 2) : this._model.calcShotDamage(this._power, zone);
        const isCrit = zone === 'weakpoint';
        this._bossHp = Math.max(0, this._bossHp - dmg);
        this._bossFlash = isCrit ? 0.25 : 0.14;
        this._bossRecoil = isCrit ? 1.6 : 0.85;
        this._shake = isCrit ? 22 : 12;
        if (isCrit) {
            this._hitStop = 0.048;
            // Weak-point Headshot INTERRUPTS & STUNS Boss charge!
            this._bossStunTimer = 1.6;
            this._bossRageTimer = Math.min(9.0, this._bossRageTimer + 2.2);
        }
        this._sfx.playExplosion(isCrit);

        VfxDraw.spawnBurst(this._particles, ix, iy, isCrit ? 38 : 20, isCrit ? '#FDE047' : '#FB923C', isCrit ? 340 : 230, isCrit ? 9.5 : 7, 220, true);
        this._floats.push({
            x: ix,
            y: iy - 35,
            vy: -88,
            text: isClutchNuke ? `☢️ 终极必杀核弹 -${dmg}!!` : isCrit ? `🎯 弱点爆头打断! -${dmg}!!` : `-${dmg}`,
            color: isCrit ? '#FDE047' : '#FFFFFF',
            size: isCrit ? 38 : 30,
            life: 1.05,
            maxLife: 1.05,
        });

        if (this._bossHp <= 0) {
            for (let k = 0; k < 26; k++) {
                const a = Math.random() * Math.PI * 2;
                const sp = 180 + Math.random() * 290;
                this._debris.push({
                    x: bx + (Math.random() - 0.5) * 90,
                    y: 420 + (Math.random() - 0.5) * 110,
                    vx: Math.cos(a) * sp,
                    vy: Math.sin(a) * sp - 240,
                    size: 14 + Math.random() * 14,
                    color: k % 2 === 0 ? this._boss.bodyColor : this._boss.hornColor,
                    life: 1.6,
                });
            }
            this._finishBossBattle(true);
        }
    }

    private _finishBossBattle(won: boolean): void {
        this._phase = 'result';
        this._bossDefeated = won;
        this._lastPayout = this._model.settleBossResult(won, this._power);
        if (won) {
            this._sfx.playVictory();
            VfxDraw.spawnBurst(this._particles, this._bossX, 400, 44, '#FACC15', 340, 10, 220, true);
        } else {
            this._sfx.playGate(false);
        }
    }

    private _project(dz: number): { y: number; scale: number; halfW: number } {
        const t = Math.max(0, Math.min(1, dz / VIEW_DIST));
        const depth = Math.pow(1 - t, 1.55);
        return {
            y: HORIZON_Y + (PLAYER_Y - HORIZON_Y) * depth,
            halfW: TRACK_HALF_TOP + (TRACK_HALF_BOT - TRACK_HALF_TOP) * depth,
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

        g.drawRect(0, 0, W, 420, '#0EA5E9');
        g.drawRect(0, 420, W, 860, '#38BDF8');

        // Turbo speedlines during Math Streak >= 3!
        if (this._phase === 'run' && this._mathStreak >= 3) {
            VfxDraw.withAlpha(g, 0.55, () => {
                for (let i = 0; i < 10; i++) {
                    const lx = i < 5 ? 18 + i * 24 : W - 18 - (i - 5) * 24;
                    const ly = (this._time * 950 + i * 180) % H;
                    g.drawLine(lx, ly, lx, ly + 82, '#FDE047', 4);
                }
            });
        }

        if (this._phase === 'boss' || this._phase === 'clutch' || this._phase === 'result') {
            this._renderBossArena(g);
        } else {
            this._renderRunway(g);
        }

        for (const d of this._debris) {
            VfxDraw.withAlpha(g, Math.min(1, d.life), () => g.drawRect(d.x - d.size * 0.5, d.y - d.size * 0.5, d.size, d.size, d.color, '#0F172A', 2));
        }

        VfxDraw.updateAndDrawParticles(g, this._particles, dt);
        VfxDraw.updateAndDrawFloats(g, this._floats, dt);

        this._drawHud(g);
        if (this._hatShopOpen) this._drawHatShop(g);
        else if (this._phase === 'clutch') this._drawClutchOverlay(g);
        else if (this._phase === 'result') this._drawResultOverlay(g);
    }

    private _renderRunway(g: Laya.Graphics): void {
        const slices = 22;
        const sliceDz = VIEW_DIST / slices;
        for (let i = slices - 1; i >= 0; i--) {
            const zN = i * sliceDz;
            const zF = (i + 1) * sliceDz;
            const pN = this._project(zN);
            const pF = this._project(zF);
            const br = this._bridgeAt(this._z + zN);
            if (br) {
                const bc = this._bridgeCenter(br);
                const hw = 0.45;
                g.drawPoly(0, 0, [W * 0.5 + (bc - hw) * pF.halfW, pF.y, W * 0.5 + (bc + hw) * pF.halfW, pF.y, W * 0.5 + (bc + hw) * pN.halfW, pN.y + 1, W * 0.5 + (bc - hw) * pN.halfW, pN.y + 1], '#FEF08A', '#D97706', 2.5);
            } else {
                g.drawPoly(0, 0, [W * 0.5 - pF.halfW, pF.y, W * 0.5 + pF.halfW, pF.y, W * 0.5 + pN.halfW, pN.y + 1, W * 0.5 - pN.halfW, pN.y + 1], '#FFFFFF');
                g.drawLine(W * 0.5 - pF.halfW, pF.y, W * 0.5 - pN.halfW, pN.y, '#BAE6FD', 3);
                g.drawLine(W * 0.5 + pF.halfW, pF.y, W * 0.5 + pN.halfW, pN.y, '#BAE6FD', 3);
            }
        }
        if (!this._bridgeAt(this._z)) {
            g.drawPoly(0, 0, [W * 0.5 - TRACK_HALF_BOT, PLAYER_Y, W * 0.5 + TRACK_HALF_BOT, PLAYER_Y, W * 0.5 + TRACK_HALF_BOT + 78, H, W * 0.5 - TRACK_HALF_BOT - 78, H], '#FFFFFF');
        }

        // Early bridge floor warning banner!
        for (const br of this._bridges) {
            const warnDz = br.zStart - 220 - this._z;
            if (warnDz > 0 && warnDz < VIEW_DIST) {
                const p = this._project(warnDz);
                VfxDraw.drawText(g, '⚠️ 前方移动窄桥! 跟紧走位!', W * 0.5, p.y - 16 * p.scale, `bold ${Math.round(23 * p.scale)}px PingFang SC`, '#D97706', '#FFFFFF', 2.5, 'center');
            }
        }

        type DrawEntry = { z: number; draw: () => void };
        const queue: DrawEntry[] = [];

        for (const it of this._items) {
            if (it.hit || it.z - this._z < -15 || it.z - this._z > VIEW_DIST) continue;
            queue.push({
                z: it.z,
                draw: () => {
                    const dz = it.z - this._z;
                    const proj = this._project(dz);
                    const sx = W * 0.5 + it.laneX * proj.halfW;
                    const sy = proj.y;
                    const s = proj.scale;
                    if (it.kind === 'npc') {
                        if (it.value > this._power) VfxDraw.drawGlowCircle(g, sx, sy - 60 * s, 54 * s, '#EF4444', 0.48);
                        this._drawRunnerChar(g, sx, sy, 0.72 * s, it.value, false, 'none');
                    } else if (it.kind === 'diamond') {
                        const r = 24 * s;
                        g.drawPoly(0, 0, [sx, sy - r * 1.4, sx + r, sy - r * 0.4, sx, sy + r * 0.5, sx - r, sy - r * 0.4], '#EC4899', '#FBCFE8', 2.5);
                    } else if (it.kind === 'spikes') {
                        const ext = Math.max(0, Math.sin(this._time * 4.2 + it.phaseOffset));
                        g.drawRect(sx - 44 * s, sy - 10 * s, 88 * s, 18 * s, '#334155', '#EF4444', 2);
                        if (ext > 0.08) {
                            const sh = 46 * s * ext;
                            for (const ox of [-26, 0, 26]) g.drawPoly(0, 0, [sx + (ox - 10) * s, sy, sx + ox * s, sy - sh, sx + (ox + 10) * s, sy], '#EF4444', '#7F1D1D', 2);
                        }
                    } else {
                        const pulse = 1 + Math.sin(this._time * 16) * 0.14;
                        VfxDraw.withAlpha(g, 0.42, () => g.drawCircle(sx, sy, 46 * s * pulse, '#EF4444'));
                        g.drawCircle(sx, sy, 42 * s, undefined, '#EF4444', 3 * s);
                        const dropH = Math.max(0, (dz / VIEW_DIST) * 520);
                        g.drawCircle(sx, sy - dropH - 22 * s, 26 * s, '#1E293B', '#EF4444', 3);
                        VfxDraw.drawGlowCircle(g, sx + 12 * s, sy - dropH - 44 * s, 12 * s, '#FDE047', 0.9);
                    }
                },
            });
        }

        for (const gp of this._gates) {
            if (gp.hit || gp.z - this._z < -15 || gp.z - this._z > VIEW_DIST) continue;
            queue.push({
                z: gp.z,
                draw: () => {
                    const proj = this._project(gp.z - this._z);
                    const shift = gp.moving ? Math.sin(this._time * (gp.isFinale ? 3.2 : 2.3) + gp.z * 0.01) * 0.35 : 0;
                    const cx = W * 0.5 + shift * proj.halfW;
                    const gw = proj.halfW * 0.96;
                    const gh = (gp.isFinale ? 210 : 185) * proj.scale;
                    this._drawGatePane(g, cx - gw, proj.y - gh, gw - 4, gh, gp.left, proj.scale, gp.isFinale);
                    this._drawGatePane(g, cx + 4, proj.y - gh, gw - 4, gh, gp.right, proj.scale, gp.isFinale);
                },
            });
        }

        queue.sort((a, b) => b.z - a.z);
        for (const q of queue) q.draw();

        const blinkHide = this._invulnTimer > 0 && Math.floor(this._time * 22) % 2 === 0;
        if (!blinkHide) {
            const px = this._laneToScreenX(this._laneX, 0);
            const sizeScale = (0.95 + Math.min(0.45, Math.log2(Math.max(2, this._power)) * 0.042)) * this._pulse;
            this._drawRunnerChar(g, px, PLAYER_Y - this._rescueLift, sizeScale, this._power, true, this._model.equippedHat);
        }
    }

    private _drawGatePane(g: Laya.Graphics, x: number, y: number, w: number, h: number, gate: GateDef, scale: number, isFinale: boolean): void {
        const fill = gate.isPositive ? (isFinale ? '#F59E0B' : '#22C55E') : '#EF4444';
        VfxDraw.withAlpha(g, 0.8, () => g.drawRect(x, y, w, h, fill));
        g.drawRect(x, y, w, h, undefined, isFinale ? '#FEF08A' : '#FFFFFF', Math.max(2, 4.5 * scale));
        VfxDraw.withAlpha(g, 0.32, () => g.drawRect(x + 4, y + 4, w - 8, h * 0.25, '#FFFFFF'));
        VfxDraw.drawText(
            g,
            gate.label,
            x + w * 0.5,
            y + h * 0.38,
            `bold ${Math.round(Math.max(16, (gate.label.length > 4 ? 34 : 46) * scale))}px PingFang SC`,
            '#FFFFFF',
            '#0F172A',
            Math.max(2, 4 * scale),
            'center'
        );
    }

    private _drawRunnerChar(g: Laya.Graphics, x: number, y: number, scale: number, val: number, isPlayer: boolean, hat: HatId): void {
        const runCycle = this._phase === 'run' || !isPlayer ? Math.sin(this._time * 16 + x) : Math.sin(this._time * 4);
        const bob = Math.abs(runCycle) * 10 * scale;
        const isRainbow = val >= 512;
        const exp = Math.max(1, Math.round(Math.log2(Math.max(2, val))));
        const pal = ['#38BDF8', '#4ADE80', '#FACC15', '#FB923C', '#F43F5E', '#A855F7', '#EC4899'];
        const bodyCol = isRainbow ? '#A855F7' : pal[(exp - 1) % pal.length];

        VfxDraw.withAlpha(g, 0.26, () => g.drawCircle(x, (isPlayer ? PLAYER_Y : y) + 6, 46 * scale, '#0F172A'));

        const legOff = runCycle * 16 * scale;
        g.drawLine(x - 16 * scale, y - 34 * scale - bob, x - 20 * scale, y - 4 * scale + legOff, bodyCol, 15 * scale);
        g.drawLine(x + 16 * scale, y - 34 * scale - bob, x + 20 * scale, y - 4 * scale - legOff, bodyCol, 15 * scale);
        g.drawCircle(x, y - 58 * scale - bob, 32 * scale, bodyCol, '#0F172A', 3 * scale);
        g.drawLine(x - 28 * scale, y - 62 * scale - bob, x - 48 * scale, y - 36 * scale - legOff, bodyCol, 13 * scale);
        g.drawLine(x + 28 * scale, y - 62 * scale - bob, x + 48 * scale, y - 36 * scale + legOff, bodyCol, 13 * scale);

        const headY = y - 122 * scale - bob;
        const headR = 54 * scale;
        if (isRainbow) {
            g.drawCircle(x, headY, headR, '#A855F7', '#0F172A', 4 * scale);
            VfxDraw.withAlpha(g, 0.72, () => g.drawCircle(x - 12 * scale, headY - 12 * scale, headR * 0.72, '#FACC15'));
            VfxDraw.withAlpha(g, 0.65, () => g.drawCircle(x + 14 * scale, headY + 10 * scale, headR * 0.62, '#38BDF8'));
            VfxDraw.withAlpha(g, 0.55, () => g.drawCircle(x - 16 * scale, headY + 14 * scale, headR * 0.52, '#4ADE80'));
        } else {
            g.drawCircle(x, headY, headR, bodyCol, '#0F172A', 3.5 * scale);
        }
        g.drawCircle(x + 10 * scale, headY - 26 * scale, 10 * scale, '#FFFFFF');

        const hy = headY - headR + 4 * scale;
        if (hat === 'crown') {
            g.drawPoly(0, 0, [x - 32 * scale, hy + 6 * scale, x - 36 * scale, hy - 26 * scale, x - 12 * scale, hy - 8 * scale, x, hy - 34 * scale, x + 12 * scale, hy - 8 * scale, x + 36 * scale, hy - 26 * scale, x + 32 * scale, hy + 6 * scale], '#FACC15', '#92400E', 3 * scale);
        } else if (hat === 'cowboy') {
            g.drawRect(x - 52 * scale, hy - 4 * scale, 104 * scale, 12 * scale, '#92400E', '#451A03', 2.5 * scale);
            g.drawRect(x - 30 * scale, hy - 32 * scale, 60 * scale, 30 * scale, '#B45309', '#451A03', 2.5 * scale);
        } else if (hat === 'wizard') {
            g.drawRect(x - 48 * scale, hy - 4 * scale, 96 * scale, 11 * scale, '#4C1D95', '#FACC15', 2.5 * scale);
            g.drawPoly(0, 0, [x - 32 * scale, hy - 4 * scale, x + 10 * scale, hy - 58 * scale, x + 32 * scale, hy - 4 * scale], '#6D28D9', '#FACC15', 2.5 * scale);
        } else if (hat === 'viking') {
            g.drawCircle(x, hy + 2 * scale, 34 * scale, '#64748B', '#0F172A', 3 * scale);
            g.drawPoly(0, 0, [x - 30 * scale, hy, x - 58 * scale, hy - 32 * scale, x - 22 * scale, hy - 14 * scale], '#FEF9C3', '#78350F', 2.5 * scale);
            g.drawPoly(0, 0, [x + 30 * scale, hy, x + 58 * scale, hy - 32 * scale, x + 22 * scale, hy - 14 * scale], '#FEF9C3', '#78350F', 2.5 * scale);
        }

        const label = formatPower(val);
        const fz = Math.round(Math.max(16, (label.length >= 4 ? 32 : 40) * scale));
        VfxDraw.drawText(g, label, x, headY - fz * 0.45, `bold ${fz}px PingFang SC`, '#FFFFFF', '#0F172A', Math.max(2, 4 * scale), 'center');
    }

    private _renderBossArena(g: Laya.Graphics): void {
        g.drawRect(0, 560, W, 720, '#0284C7');
        g.drawCircle(W * 0.5, 595, 310, '#FDE68A', '#D97706', 5);
        g.drawCircle(W * 0.5, 600, 250, '#4ADE80', '#16A34A', 4);

        const bx = this._bossX;
        const bob = Math.sin(this._time * 4.2) * 8 - this._bossRecoil * 22;
        const headY = 335 + bob;
        const bodyY = 475 + bob;
        const col = this._bossFlash > 0 ? '#FFFFFF' : this._boss.bodyColor;

        // Pulsing Crimson Boss Enrage Warning Halo when countdown < 3.5s!
        if (this._phase === 'boss' && this._bossRageTimer < 3.5 && this._bossStunTimer <= 0) {
            const p = 0.18 + Math.sin(this._time * 20) * 0.14;
            VfxDraw.withAlpha(g, p, () => {
                g.drawRect(0, 0, 28, H, '#EF4444');
                g.drawRect(W - 28, 0, 28, H, '#EF4444');
            });
        }

        if (this._bossHp > 0) {
            VfxDraw.withAlpha(g, 0.35, () => g.drawCircle(bx, 585, 130, '#0F172A'));
            g.drawLine(bx - 95, bodyY - 20, bx - 155, bodyY + 60, col, 36);
            g.drawLine(bx + 95, bodyY - 20, bx + 155, bodyY + 60, col, 36);
            g.drawCircle(bx, bodyY, 108, col, '#0F172A', 5);
            g.drawPoly(0, 0, [bx - 52, headY - 48, bx - 88, headY - 118, bx - 18, headY - 64], this._boss.hornColor, '#0F172A', 4);
            g.drawPoly(0, 0, [bx + 52, headY - 48, bx + 88, headY - 118, bx + 18, headY - 64], this._boss.hornColor, '#0F172A', 4);
            g.drawCircle(bx, headY, 76, col, '#0F172A', 5);
            g.drawCircle(bx - 24, headY - 8, 16, this._boss.eyeColor, '#0F172A', 3);
            g.drawCircle(bx + 24, headY - 8, 16, this._boss.eyeColor, '#0F172A', 3);
            g.drawCircle(bx - 22, headY - 6, 6, '#0F172A');
            g.drawCircle(bx + 22, headY - 6, 6, '#0F172A');
            g.drawRect(bx - 32, headY + 26, 64, 18, '#450A0A', '#0F172A', 2.5);

            const wpPulse = 1 + Math.sin(this._time * 12) * 0.12;
            VfxDraw.drawGlowCircle(g, bx, headY - 6, 44 * wpPulse, '#FDE047', 0.44);
            g.drawCircle(bx, headY - 6, 38 * wpPulse, undefined, '#EF4444', 3);
            VfxDraw.drawText(
                g,
                this._bossStunTimer > 0 ? '💫 眩晕僵直! 快补刀!' : '🎯 头部弱点 ×2.5',
                bx,
                headY - 108,
                'bold 20px PingFang SC',
                this._bossStunTimer > 0 ? '#4ADE80' : '#FDE047',
                '#0F172A',
                3,
                'center'
            );
        }

        // Boss HP Bar + Enrage Countdown!
        VfxDraw.drawText(g, `👹 第 ${this._model.island} 岛 Boss · ${this._boss.name}`, W * 0.5, 108, 'bold 25px PingFang SC', '#FFFFFF', '#0F172A', 3, 'center');
        VfxDraw.drawHpBar(g, W * 0.5, 158, 520, 28, this._bossHp / this._bossMaxHp, '#EF4444', '#0F172A', '#FFFFFF');
        VfxDraw.drawText(g, `${Math.ceil(this._bossHp)} / ${this._bossMaxHp} HP`, W * 0.5, 145, 'bold 19px PingFang SC', '#FFFFFF', '#0F172A', 2.5, 'center');

        if (this._phase === 'boss') {
            const urgent = this._bossRageTimer < 3.5;
            VfxDraw.drawText(
                g,
                this._bossStunTimer > 0
                    ? `💫 Boss 蓄力已被爆头打断! (+2.2s)`
                    : `⏱️ Boss 反击蓄力倒计时: ${Math.max(0, this._bossRageTimer).toFixed(1)}s`,
                W * 0.5,
                192,
                `bold ${urgent ? 24 : 20}px PingFang SC`,
                this._bossStunTimer > 0 ? '#86EFAC' : urgent ? '#FCA5A5' : '#FEF08A',
                '#0F172A',
                3,
                'center'
            );
        }

        // Flying Rockets
        for (const rk of this._activeRockets) {
            const tx = rk.isClutchNuke ? this._bossX : rk.targetX;
            const rx = rk.startX + (tx - rk.startX) * rk.t;
            const ry = rk.startY + (rk.targetY - rk.startY) * rk.t - Math.sin(rk.t * Math.PI) * 90;
            const s = (rk.isClutchNuke ? 1.8 : 1.3) - rk.t * 0.72;
            VfxDraw.drawGlowCircle(g, rx, ry, 44 * s, rk.color, 0.75);
            g.drawCircle(rx, ry, 24 * s, rk.color, '#0F172A', 3);
            g.drawCircle(rx, ry, 10 * s, '#FFFFFF');
        }

        // Sniper Crosshair
        if (this._phase === 'boss') {
            const locked = Math.hypot(this._aimX - bx, this._aimY - headY) <= 84;
            const aimCol = locked ? '#FDE047' : '#FFFFFF';
            g.drawCircle(this._aimX, this._aimY, 46, undefined, aimCol, 4);
            g.drawCircle(this._aimX, this._aimY, 10, locked ? '#EF4444' : '#38BDF8');
            g.drawLine(this._aimX - 62, this._aimY, this._aimX - 24, this._aimY, aimCol, 4);
            g.drawLine(this._aimX + 24, this._aimY, this._aimX + 62, this._aimY, aimCol, 4);
            g.drawLine(this._aimX, this._aimY - 62, this._aimX, this._aimY - 24, aimCol, 4);
            g.drawLine(this._aimX, this._aimY + 24, this._aimX, this._aimY + 62, aimCol, 4);
            if (locked) VfxDraw.drawText(g, '🎯 锁定爆头 CRIT!', this._aimX, this._aimY + 56, 'bold 20px PingFang SC', '#FDE047', '#0F172A', 3, 'center');
        }

        // Bazooka Launcher
        const wInfo = resolveWeaponTier(this._power);
        const angle = Math.atan2(this._aimY - 1030, this._aimX - W * 0.5);
        const bx2 = W * 0.5 + Math.cos(angle) * 118;
        const by2 = 1030 + Math.sin(angle) * 118;
        const barrelCol = wInfo.tier === 'nuke' ? '#FACC15' : wInfo.tier === 'bazooka' ? '#FB923C' : '#38BDF8';
        g.drawLine(W * 0.5, 1030, bx2, by2, '#0F172A', wInfo.tier === 'nuke' ? 54 : 42);
        g.drawLine(W * 0.5, 1030, bx2, by2, barrelCol, wInfo.tier === 'nuke' ? 38 : 26);
        g.drawCircle(W * 0.5, 1030, 52, '#1E293B', '#FFFFFF', 4);
        VfxDraw.drawText(g, formatPower(this._power), W * 0.5, 1014, 'bold 26px PingFang SC', '#FDE047', '#0F172A', 3, 'center');

        if (this._phase === 'boss') {
            VfxDraw.drawButton(g, 175, 1110, 370, 92, `🚀 发射火箭! (余 ${this._rocketsLeft} 发 · 拖准星)`, '#EF4444', '#FEF08A', '#FFFFFF', 22);
        }
    }

    private _drawClutchOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.72, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.drawRect(66, 470, 588, 435, '#2A0F1F', '#FACC15', 4);
        const pct = Math.max(1, Math.round((this._bossHp / this._bossMaxHp) * 100));
        VfxDraw.drawText(g, `🔥 Boss 只剩 ${pct}% 丝血!!`, W * 0.5, 515, 'bold 42px PingFang SC', '#FDE047', '#0F172A', 4, 'center');
        VfxDraw.drawText(g, '差最后临门一脚！立刻追加 1 发自动追踪必杀核弹？', W * 0.5, 595, 'bold 22px PingFang SC', '#FFFFFF', '', 0, 'center');
        VfxDraw.drawButton(g, 96, 690, 528, 86, '☢️ 看激励视频 · 发射必杀追踪核弹!', '#EC4899', '#FEF08A', '#FFFFFF', 25);
        VfxDraw.drawButton(g, 185, 798, 350, 70, '跳过，直接结算', '#475569', '#CBD5E1', '#FFFFFF', 22);
    }

    private _drawHud(g: Laya.Graphics): void {
        VfxDraw.drawButton(g, 20, 22, 182, 62, `🪙 ${this._model.coins}`, '#0F172A', '#FACC15', '#FDE047', 23);
        VfxDraw.drawButton(g, 214, 22, 170, 62, `💎 ${this._model.diamonds + this._model.runDiamonds}`, '#0F172A', '#EC4899', '#FBCFE8', 23);
        VfxDraw.drawButton(g, 396, 22, 216, 62, `🏝 第 ${this._model.island} 岛`, '#0F172A', '#4ADE80', '#FFFFFF', 22);
        VfxDraw.drawButton(g, 624, 22, 74, 62, this._model.muted ? '🔇' : '🔊', '#1E293B', '#94A3B8', '#FFFFFF', 24);

        if (this._phase === 'run') {
            const prog = Math.max(0, Math.min(1, this._z / this._trackLen));
            VfxDraw.drawHpBar(g, W * 0.5, 110, 480, 20, prog, this._mathStreak >= 3 ? '#FACC15' : '#22C55E', '#0F172A', '#FFFFFF');
            if (this._mathStreak >= 2) {
                VfxDraw.drawText(g, `🧠 最优解连击 ×${this._mathStreak} (+粉钻 & 加速!)`, W * 0.5, 140, 'bold 22px PingFang SC', '#FDE047', '#0F172A', 3, 'center');
            }
        }

        if (this._phase === 'lobby') {
            VfxDraw.drawButton(g, 20, 96, 134, 54, '🎩 帽子', '#9333EA', '#E9D5FF', '#FFFFFF', 20);
            VfxDraw.withAlpha(g, 0.8, () => g.drawRect(64, 460, 592, 146, '#0F172A'));
            VfxDraw.drawText(g, '🏃 Man Runner 2048 生死狙击版', W * 0.5, 484, 'bold 31px PingFang SC', '#FDE047', '', 0, 'center');
            VfxDraw.drawText(g, '选最优算术门加速 · 掉桥喷气救回必进终点 Boss 战!', W * 0.5, 534, 'bold 18px PingFang SC', '#7DD3FC', '', 0, 'center');
            VfxDraw.drawText(g, '终点 9 秒内拖准星爆头打断 Boss 蓄力 · 丝血可召必杀核弹!', W * 0.5, 568, 'bold 18px PingFang SC', '#FFFFFF', '', 0, 'center');

            VfxDraw.drawButton(g, 34, 1088, 206, 134, `⬆ 初始:${this._model.startPower} 🪙${this._model.startUpgradeCost}`, this._model.coins >= this._model.startUpgradeCost ? '#0284C7' : '#475569', '#BAE6FD', '#FFFFFF', 18);
            VfxDraw.drawButton(g, 257, 1088, 206, 134, `🚀 火箭Lv.${this._model.cannonLevel} 🪙${this._model.cannonUpgradeCost}`, this._model.coins >= this._model.cannonUpgradeCost ? '#EA580C' : '#475569', '#FED7AA', '#FFFFFF', 18);
            VfxDraw.drawButton(g, 480, 1088, 206, 134, this._startBoosted ? '⚡ 已翻倍!' : '🎬 开局×2战力', this._startBoosted ? '#16A34A' : '#9333EA', '#E9D5FF', '#FFFFFF', 20);
        }
    }

    private _drawHatShop(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.85, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.drawRect(44, 140, W - 88, 945, '#111827', '#EC4899', 4);
        VfxDraw.drawText(g, '🎩 粉钻帽子商店', 72, 162, 'bold 30px PingFang SC', '#FFFFFF', '', 0, 'left');
        VfxDraw.drawText(g, `💎 ${this._model.diamonds}`, 560, 166, 'bold 26px PingFang SC', '#FBCFE8', '', 0, 'right');
        VfxDraw.drawButton(g, 588, 150, 68, 54, '✕', '#EF4444', '#FECACA', '#FFFFFF', 24);

        for (let i = 0; i < RUNNER_HATS.length; i++) {
            const h = RUNNER_HATS[i];
            const cy = 235 + i * 162;
            const owned = this._model.ownedHats.includes(h.id);
            const active = this._model.equippedHat === h.id;
            g.drawRect(72, cy, W - 144, 142, active ? '#1E293B' : '#0F172A', active ? '#4ADE80' : '#334155', active ? 3.5 : 2);
            VfxDraw.drawText(g, h.name, 102, cy + 28, 'bold 26px PingFang SC', '#FFFFFF', '', 0, 'left');
            VfxDraw.drawText(g, h.perk, 102, cy + 78, 'bold 18px PingFang SC', '#94A3B8', '', 0, 'left');
            const label = active ? '✅ 已佩戴' : owned ? '佩戴' : `💎 ${h.gemPrice} 解锁`;
            const col = active ? '#16A34A' : owned ? '#0284C7' : this._model.diamonds >= h.gemPrice ? '#EC4899' : '#475569';
            VfxDraw.drawButton(g, 446, cy + 44, 186, 62, label, col, '#FFFFFF', '#FFFFFF', 20);
        }
    }

    private _drawResultOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.drawRect(72, 330, 576, 635, '#1E1B4B', this._bossDefeated ? '#FACC15' : '#FB923C', 4);
        VfxDraw.drawText(
            g,
            this._bossDefeated ? '🏆 击杀岛屿 Boss 胜利!' : '🔥 Boss 逃跑了!',
            W * 0.5,
            382,
            'bold 40px PingFang SC',
            this._bossDefeated ? '#FDE047' : '#FCA5A5',
            '#0F172A',
            4,
            'center'
        );
        VfxDraw.drawText(g, `战力: ${formatPower(this._power)}  |  擦身 ${this._closeCalls} 次  |  💎 ${this._model.runDiamonds}`, W * 0.5, 470, 'bold 22px PingFang SC', '#7DD3FC', '', 0, 'center');
        VfxDraw.drawText(g, `战斗奖励: +${this._lastPayout} 🪙`, W * 0.5, 540, 'bold 38px PingFang SC', '#4ADE80', '#0F172A', 3, 'center');

        if (!this._doubled) {
            VfxDraw.drawButton(g, 110, 745, 500, 80, `🎬 看激励视频 双倍领 +${this._lastPayout} 🪙`, '#EC4899', '#FBCFE8', '#FFFFFF', 24);
        }
        VfxDraw.drawButton(
            g,
            150,
            848,
            420,
            80,
            this._bossDefeated ? '➡️ 进攻下一座岛屿 (Space)' : '🔄 升级再战 (Space)',
            '#22C55E',
            '#BBF7D0',
            '#FFFFFF',
            26
        );
    }
}
