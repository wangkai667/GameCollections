import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import { SliceAudio } from './SliceAudio';
import { BLADES, BladeDef, FINISH_SLOTS, FinishSlotDef, PropKind, SliceMasterModel } from './SliceMasterModel';

const ALL_PROP_KINDS: PropKind[] = [
    'watermelon',
    'pineapple',
    'dragonfruit',
    'kiwi',
    'orange',
    'golden',
    'donut',
    'cake',
    'soap',
    'sushi',
    'piggy',
    'bomb',
];

interface SlicePlatform {
    x: number;
    y: number;
    w: number;
    h: number;
    kind: 'normal' | 'spring' | 'moving';
    baseY: number;
    moveAmp: number;
    moveSpeed: number;
    springAnim: number;
}

interface SliceTarget {
    x: number;
    y: number;
    baseX: number;
    baseY: number;
    r: number;
    kind: PropKind;
    sliced: boolean;
    orbitRadius: number;
    orbitSpeed: number;
    orbitPhase: number;
}

interface SlicedHalf {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    angVel: number;
    r: number;
    kind: PropKind;
    side: -1 | 1;
    life: number;
    bounces: number;
}

interface SlashLine {
    x: number;
    y: number;
    angle: number;
    len: number;
    color: string;
    life: number;
    maxLife: number;
}

interface JuiceStain {
    x: number;
    y: number;
    w: number;
    color: string;
}

interface SpikeStrip {
    x: number;
    y: number;
    w: number;
}

const W = VerticalViewport.WIDTH;
const H = VerticalViewport.HEIGHT;
const WALL_TOP = 165;
const WALL_BOT = 1005;

export class SliceMasterGameEntry extends BaseGameEntry {
    private _vp!: VerticalViewport;
    private _layer!: Laya.Sprite;
    private readonly _atlas = new TextureAtlasManager();
    private readonly _model = new SliceMasterModel();
    private readonly _sfx = new SliceAudio();

    // Knife physics in world coordinates
    private _kx = 175;
    private _ky = 755;
    private _kvx = 0;
    private _kvy = 0;
    private _kAngle = 1.05;
    private _kAngVel = 0;
    private _stuck = true;
    private _stickWobble = 0;
    private _trail: Array<{ x: number; y: number; alpha: number }> = [];

    // Stage geometry & props
    private _courseLen = 2900;
    private _checkpointX = 1450;
    private _checkpointY = 760;
    private _checkpointHit = false;
    private _platforms: SlicePlatform[] = [];
    private _targets: SliceTarget[] = [];
    private _halves: SlicedHalf[] = [];
    private _slashLines: SlashLine[] = [];
    private _stains: JuiceStain[] = [];
    private _spikes: SpikeStrip[] = [];

    // BONUS Piggy-Bank Frenzy Round state
    private _inBonusRound = false;
    private _bonusTimer = 0;
    private _bonusSweetSpotBonus = false;

    // Camera & UI flow
    private _camX = 0;
    private _hitStop = 0;
    private _finished = false;
    private _finishSlot: FinishSlotDef = FINISH_SLOTS[0];
    private _finishFinalScore = 0;
    private _finishPayout = 0;
    private _finishUnlockedBlade: BladeDef | null = null;
    private _finishMysteryCoins = 0;
    private _doubledReward = false;
    private _failed = false;
    private _failReason = '';
    private _revivedUsed = false;
    private _shopOpen = false;
    private _bonusSweetY = 460;

    // Juice
    private _time = 0;
    private _shake = 0;
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];
    private _keyDownHandler!: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._model.load();
        this._sfx.muted = this._model.muted;

        this._vp = new VerticalViewport(this.root, '#0B1120');
        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._vp.content.addChild(this._layer);

        // Preload all 36 baked 2.5D prop sprites + 9 baked 2.5D blade sprites (45 total!)
        const manifest: Record<string, string> = {};
        for (const k of ALL_PROP_KINDS) {
            manifest[`prop_${k}`] = `assets/textures/prop_${k}.png`;
            manifest[`prop_${k}_L`] = `assets/textures/prop_${k}_L.png`;
            manifest[`prop_${k}_R`] = `assets/textures/prop_${k}_R.png`;
        }
        for (const b of BLADES) {
            manifest[`blade_${b.id}`] = `assets/textures/blade_${b.id}.png`;
        }
        void this._atlas.preload(manifest);

        this._buildStage();

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        this._keyDownHandler = (e: KeyboardEvent) => {
            if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
                e.preventDefault();
                if (this._shopOpen) return;
                if (this._finished) {
                    this._nextStage();
                } else if (this._failed) {
                    this._buildStage();
                } else {
                    this._flipKnife();
                }
            } else if (e.code === 'KeyR' && !this._shopOpen && !this._inBonusRound) {
                this._buildStage();
            } else if (e.code === 'KeyB' && !this._inBonusRound) {
                this._shopOpen = !this._shopOpen;
            }
        };
        window.addEventListener('keydown', this._keyDownHandler);
        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        // Ready immediately
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        window.removeEventListener('keydown', this._keyDownHandler);
        this._atlas.clear();
        this._vp.dispose();
    }

    private _buildStage(): void {
        const s = this._model.stageIdx;
        this._courseLen = 2900 + Math.min(1300, s * 220);
        this._platforms = [];
        this._targets = [];
        this._halves = [];
        this._slashLines = [];
        this._stains = [];
        this._spikes = [];
        this._trail = [];

        this._model.resetStageProgress();
        this._inBonusRound = false;
        this._bonusTimer = 0;
        this._bonusSweetSpotBonus = false;
        this._kx = 175;
        this._ky = 755;
        this._kvx = 0;
        this._kvy = 0;
        this._kAngle = 1.05;
        this._kAngVel = 0;
        this._stuck = true;
        this._stickWobble = 0;
        this._camX = 0;
        this._hitStop = 0;
        this._finished = false;
        this._finishUnlockedBlade = null;
        this._finishMysteryCoins = 0;
        this._doubledReward = false;
        this._failed = false;
        this._failReason = '';
        this._revivedUsed = false;
        this._checkpointHit = false;

        // Starting 2.5D tabletop launch deck
        this._platforms.push({
            x: 55,
            y: 800,
            w: 270,
            h: 42,
            kind: 'normal',
            baseY: 800,
            moveAmp: 0,
            moveSpeed: 0,
            springAnim: 0,
        });
        this._targets.push(this._makeTarget(268, 760, 36, s % 2 === 0 ? 'watermelon' : 'cake'));

        const pool: PropKind[] = [
            'watermelon',
            'donut',
            'pineapple',
            'cake',
            'dragonfruit',
            'soap',
            'kiwi',
            'sushi',
            'orange',
        ];
        let cursor = 400;
        let idx = 0;
        let cpPlaced = false;

        while (cursor < this._courseLen - 320) {
            const isSpring = idx > 0 && idx % 4 === 2;
            const isMoving = s >= 1 && !isSpring && idx % 4 === 3;
            const pw = isSpring ? 170 : 235 + ((idx * 41 + s * 17) % 85);
            const py = 745 + Math.sin(idx * 1.1 + s * 0.7) * 102;

            this._platforms.push({
                x: cursor,
                y: py,
                w: pw,
                h: 40,
                kind: isSpring ? 'spring' : isMoving ? 'moving' : 'normal',
                baseY: py,
                moveAmp: isMoving ? 55 : 0,
                moveSpeed: isMoving ? 1.8 + (idx % 2) * 0.45 : 0,
                springAnim: 0,
            });

            if (!cpPlaced && cursor >= this._courseLen * 0.48 && !isSpring && !isMoving) {
                this._checkpointX = cursor + pw * 0.5;
                this._checkpointY = py - 45;
                cpPlaced = true;
            }

            if (isSpring) {
                for (let a = 0; a < 4; a++) {
                    const ax = cursor + pw * 0.5 + a * 68;
                    const ay = py - 185 - Math.sin((a / 3) * Math.PI) * 145;
                    const kind: PropKind = a === 2 ? 'piggy' : pool[(idx + a) % pool.length];
                    this._targets.push(this._makeTarget(ax, ay, kind === 'piggy' ? 38 : 34, kind));
                }
            } else if (idx % 3 === 1) {
                // Tall 3-stack ASMR tower (e.g., Donut + Cake + Soap or Fruit stack!)
                const tx = cursor + pw * 0.5;
                for (let h = 0; h < 3; h++) {
                    const kind: PropKind = h === 2 ? 'soap' : pool[(idx * 2 + h + s) % pool.length];
                    this._targets.push(this._makeTarget(tx, py - 38 - h * 68, 34, kind));
                }
                this._targets.push(this._makeTarget(cursor + 48, py - 36, 32, pool[(idx + 5) % pool.length]));
            } else {
                const count = 3;
                for (let j = 0; j < count; j++) {
                    const fx = cursor + 46 + j * ((pw - 92) / (count - 1));
                    const spawnBomb = s >= 1 && idx % 3 === 2 && j === 1 && !cpPlaced;
                    const kind: PropKind = spawnBomb
                        ? 'bomb'
                        : j === 2 && idx % 2 === 0
                        ? (idx % 4 === 0 ? 'piggy' : 'golden')
                        : pool[(idx * 3 + j + s) % pool.length];
                    this._targets.push(this._makeTarget(fx, py - 38, kind === 'bomb' ? 30 : 35, kind));
                }
            }

            // Orbiting pinwheel props between tables
            if (idx % 2 === 0 && cursor + pw + 95 < this._courseLen - 260) {
                const cx = cursor + pw + 75;
                const cy = py - 150;
                const spokes = s >= 2 ? 3 : 2;
                for (let k = 0; k < spokes; k++) {
                    const t = this._makeTarget(cx, cy, 32, k === 0 ? 'donut' : pool[(idx + k * 2) % pool.length]);
                    t.orbitRadius = 56;
                    t.orbitSpeed = 2.0 + (s % 3) * 0.35;
                    t.orbitPhase = (Math.PI * 2 * k) / spokes;
                    this._targets.push(t);
                }
            }

            this._spikes.push({ x: cursor + pw + 10, y: 1008, w: 128 });
            cursor += pw + 150;
            idx++;
        }

        if (!cpPlaced) {
            this._checkpointX = 175;
            this._checkpointY = 755;
        }
    }

    /** Launches the signature Slice Master 10-second BONUS Piggy-Bank Frenzy Stage! */
    private _startBonusRound(hitSweetSpot: boolean): void {
        this._inBonusRound = true;
        this._bonusTimer = 10.0;
        this._bonusSweetSpotBonus = hitSweetSpot;
        this._platforms = [
            { x: 20, y: 950, w: W - 40, h: 46, kind: 'spring', baseY: 950, moveAmp: 0, moveSpeed: 0, springAnim: 0 },
        ];
        this._spikes = [];
        this._stains = [];
        this._halves = [];
        this._targets = [];
        this._trail = [];
        this._camX = 0;
        this._kx = W * 0.5;
        this._ky = 840;
        this._kvx = 120;
        this._kvy = -780;
        this._kAngle = 0;
        this._kAngVel = 12;
        this._stuck = false;

        // 15 plump Golden Piggy Banks & Golden Fruits floating in a joyous bonus grid!
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 5; c++) {
                const tx = 110 + c * 125;
                const ty = 285 + r * 155;
                const kind: PropKind = (r + c) % 3 === 0 ? 'golden' : 'piggy';
                const t = this._makeTarget(tx, ty, 38, kind);
                t.orbitRadius = 18;
                t.orbitSpeed = 2.2;
                t.orbitPhase = (r * 5 + c) * 0.8;
                this._targets.push(t);
            }
        }

        this._sfx.playFever();
        this._floats.push({
            x: W * 0.5,
            y: 440,
            vy: -40,
            text: '🎁 BONUS 奖励关! 10秒狂切金猪存钱罐!',
            color: '#FDE047',
            size: 32,
            life: 1.6,
            maxLife: 1.6,
        });
    }

    private _concludeBonusRound(): void {
        this._inBonusRound = false;
        this._finished = true;
        this._finishSlot = FINISH_SLOTS[0];
        const settled = this._model.settleFinishSlot(this._finishSlot, this._bonusSweetSpotBonus);
        this._finishFinalScore = settled.finalScore;
        this._finishPayout = settled.payoutCoins;
        this._finishUnlockedBlade = settled.unlockedBlade;
        this._finishMysteryCoins = settled.mysteryBonusCoins;
        this._sfx.playJackpot(true);
    }

    private _makeTarget(x: number, y: number, r: number, kind: PropKind): SliceTarget {
        return {
            x,
            y,
            baseX: x,
            baseY: y,
            r,
            kind,
            sliced: false,
            orbitRadius: 0,
            orbitSpeed: 0,
            orbitPhase: 0,
        };
    }

    private _nextStage(): void {
        this._model.advanceStage();
        this._buildStage();
    }

    private _onDown(): void {
        const pt = this._vp.getPointerVirtual();

        // 1. 9-Blade Compact 3x3 Shop Overlay
        if (this._shopOpen) {
            if (VfxDraw.hitRect(pt.x, pt.y, 600, 114, 68, 54) || pt.y < 100 || pt.y > 1175) {
                this._shopOpen = false;
                return;
            }
            for (let i = 0; i < BLADES.length; i++) {
                const col = i % 3;
                const row = Math.floor(i / 3);
                const cx = 52 + col * 210;
                const cy = 200 + row * 292;
                const blade = BLADES[i];
                const owned = this._model.ownedBlades.includes(blade.id);

                if (VfxDraw.hitRect(pt.x, pt.y, cx + 10, cy + 216, 178, 48)) {
                    const res = this._model.buyOrEquipBlade(blade.id);
                    if (res === 'bought' || res === 'equipped') {
                        this._sfx.playJackpot(false);
                        this._floats.push({
                            x: W * 0.5,
                            y: 185,
                            vy: -45,
                            text: res === 'bought' ? `🎉 解锁并装备 ${blade.name}!` : `⚔️ 已装备 ${blade.name}`,
                            color: '#4ADE80',
                            size: 26,
                            life: 1.1,
                            maxLife: 1.1,
                        });
                    } else {
                        this._sfx.playFail();
                        this._floats.push({
                            x: W * 0.5,
                            y: 185,
                            vy: -40,
                            text: `🪙 还差 ${blade.price - this._model.coins} 金币`,
                            color: '#FCA5A5',
                            size: 24,
                            life: 1.0,
                            maxLife: 1.0,
                        });
                    }
                    return;
                }
                if (!owned && VfxDraw.hitRect(pt.x, pt.y, cx + 96, cy + 10, 92, 30)) {
                    void this.platform.requestRewardAd('overdrive_trial').then((ok) => {
                        if (ok) {
                            this._model.grantTrialBlade(blade.id);
                            this._shopOpen = false;
                            this._sfx.playFever();
                            this._floats.push({
                                x: W * 0.5,
                                y: 360,
                                vy: -50,
                                text: `✨ 免费试用「${blade.name}」1关!`,
                                color: '#FDE047',
                                size: 30,
                                life: 1.4,
                                maxLife: 1.4,
                            });
                        }
                    });
                    return;
                }
            }
            return;
        }

        // 2. Top HUD buttons (Shop & Audio Mute)
        if (!this._inBonusRound && VfxDraw.hitRect(pt.x, pt.y, 466, 22, 146, 62)) {
            this._shopOpen = true;
            return;
        }
        if (VfxDraw.hitRect(pt.x, pt.y, 624, 22, 74, 62)) {
            this._model.muted = !this._model.muted;
            this._sfx.muted = this._model.muted;
            this._model.save();
            return;
        }

        // 3. Stage Clear Screen
        if (this._finished) {
            if (!this._doubledReward && VfxDraw.hitRect(pt.x, pt.y, 110, 815, 500, 78)) {
                void this.platform.requestRewardAd('run_double').then((ok) => {
                    if (ok) {
                        this._doubledReward = true;
                        this._model.coins += this._finishPayout;
                        this._model.save();
                        this._sfx.playJackpot(true);
                        VfxDraw.spawnBurst(this._particles, W * 0.5, 620, 32, '#FACC15', 280, 9, 220, true);
                        this._floats.push({
                            x: W * 0.5,
                            y: 590,
                            vy: -55,
                            text: `+${this._finishPayout} 🪙 双倍到账!`,
                            color: '#FDE047',
                            size: 36,
                            life: 1.3,
                            maxLife: 1.3,
                        });
                    }
                });
                return;
            }
            if (VfxDraw.hitRect(pt.x, pt.y, 150, 912, 420, 80)) {
                this._nextStage();
                return;
            }
            return;
        }

        // 4. Failed / Revive Screen
        if (this._failed) {
            if (!this._revivedUsed && VfxDraw.hitRect(pt.x, pt.y, 110, 720, 500, 82)) {
                void this.platform.requestRewardAd('boss_continue').then((ok) => {
                    if (ok) {
                        this._revivedUsed = true;
                        this._failed = false;
                        this._kx = this._checkpointHit ? this._checkpointX : Math.max(175, this._kx - 160);
                        this._ky = this._checkpointHit ? this._checkpointY : 600;
                        this._kvx = 0;
                        this._kvy = -260;
                        this._kAngle = 0.8;
                        this._kAngVel = 7;
                        this._stuck = false;
                        this._model.feverTimer = Math.max(this._model.feverTimer, 3.5);
                        this._sfx.playFever();
                        this._floats.push({
                            x: W * 0.5,
                            y: 440,
                            vy: -50,
                            text: '🔥 金刀护体复活!',
                            color: '#FDE047',
                            size: 34,
                            life: 1.2,
                            maxLife: 1.2,
                        });
                    }
                });
                return;
            }
            if (VfxDraw.hitRect(pt.x, pt.y, 160, 825, 400, 78)) {
                this._buildStage();
                return;
            }
            return;
        }

        // 5. Bottom Reset button
        if (!this._inBonusRound && VfxDraw.hitRect(pt.x, pt.y, 24, 1188, 134, 66)) {
            this._buildStage();
            return;
        }

        // 6. Core Unlimited Rhythm Flip (or directional Bonus Flip!)
        if (this._inBonusRound) {
            const dir = pt.x < this._kx ? -1 : 1;
            this._flipKnife(dir);
        } else {
            this._flipKnife(1);
        }
    }

    /** Authentic Slice Master unlimited mid-air rhythmic flip! */
    private _flipKnife(dir: -1 | 1 = 1): void {
        if (this._finished || this._failed || this._shopOpen) return;
        const blade = this._model.activeBlade;
        const fromStuck = this._stuck;
        this._stuck = false;
        this._kvx = dir * (fromStuck ? 315 : 285);
        this._kvy = fromStuck ? -725 : -635;
        this._kAngVel = dir * (fromStuck ? 11.2 : 12.2) * blade.spinBonus;

        this._sfx.playFlip(fromStuck ? 1.0 : 1.18);
        VfxDraw.spawnBurst(
            this._particles,
            this._kx - this._camX,
            this._ky,
            fromStuck ? 8 : 11,
            this._model.isFever || this._inBonusRound ? '#FDE047' : blade.trailColor,
            165,
            5.5,
            140,
            true
        );
    }

    private _update(dt: number): void {
        const clamped = Math.min(dt, 0.04);
        this._time += clamped;
        this._bonusSweetY = WALL_TOP + 60 + (Math.sin(this._time * 2.5) * 0.5 + 0.5) * (WALL_BOT - WALL_TOP - 120);

        if (this._shake > 0) {
            this._shake = Math.max(0, this._shake - clamped * 34);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        if (this._hitStop > 0) {
            this._hitStop = Math.max(0, this._hitStop - clamped);
            this._render(clamped * 0.15);
            return;
        }

        if (!this._shopOpen && !this._finished && !this._failed) {
            this._model.tickTimers(clamped);

            if (this._inBonusRound) {
                this._bonusTimer -= clamped;
                const allSliced = this._targets.every((t) => t.sliced);
                if (this._bonusTimer <= 0 || allSliced) {
                    this._concludeBonusRound();
                }
            }

            for (const p of this._platforms) {
                if (p.springAnim > 0) p.springAnim = Math.max(0, p.springAnim - clamped * 5);
                if (p.kind === 'moving') {
                    const prevY = p.y;
                    p.y = p.baseY + Math.sin(this._time * p.moveSpeed) * p.moveAmp;
                    if (this._stuck && this._kx >= p.x - 10 && this._kx <= p.x + p.w + 10 && Math.abs(this._ky - (prevY - 38)) < 20) {
                        this._ky += p.y - prevY;
                    }
                }
            }

            for (const t of this._targets) {
                if (!t.sliced && t.orbitRadius > 0) {
                    const a = this._time * t.orbitSpeed + t.orbitPhase;
                    t.x = t.baseX + Math.cos(a) * t.orbitRadius;
                    t.y = t.baseY + Math.sin(a) * t.orbitRadius;
                }
            }

            if (this._stickWobble > 0) this._stickWobble = Math.max(0, this._stickWobble - clamped * 6);

            if (!this._stuck && !this._finished) {
                this._stepKnife(clamped);
            }
        }

        // Update tumbling sliced halves WITH REAL TABLETOP BOUNCE PHYSICS!
        for (let i = this._halves.length - 1; i >= 0; i--) {
            const h = this._halves[i];
            h.life -= clamped;
            if (h.life <= 0) {
                this._halves.splice(i, 1);
                continue;
            }
            const prevY = h.y;
            h.vy += 1120 * clamped;
            h.x += h.vx * clamped;
            h.y += h.vy * clamped;
            h.rot += h.angVel * clamped;

            // Collide & bounce on 2.5D tabletops!
            if (h.vy > 0) {
                for (const p of this._platforms) {
                    if (h.x >= p.x + 6 && h.x <= p.x + p.w - 6 && prevY + h.r * 0.55 <= p.y + 12 && h.y + h.r * 0.55 >= p.y) {
                        h.y = p.y - h.r * 0.55;
                        h.vy = -Math.abs(h.vy) * 0.44;
                        h.vx *= 0.82;
                        h.angVel *= 0.65;
                        h.bounces++;
                        if (Math.abs(h.vy) < 55) h.vy = 0;
                        break;
                    }
                }
            }
        }

        for (let i = this._slashLines.length - 1; i >= 0; i--) {
            this._slashLines[i].life -= clamped;
            if (this._slashLines[i].life <= 0) this._slashLines.splice(i, 1);
        }

        for (let i = this._trail.length - 1; i >= 0; i--) {
            this._trail[i].alpha -= clamped * 4.8;
            if (this._trail[i].alpha <= 0) this._trail.splice(i, 1);
        }

        if (this._inBonusRound) {
            this._camX = 0;
        } else {
            const targetCamX = Math.max(0, Math.min(this._courseLen - W + 215, this._kx - 235));
            this._camX += (targetCamX - this._camX) * Math.min(1, clamped * 8.5);
        }

        this._render(clamped);
    }

    private _stepKnife(dt: number): void {
        const prevY = this._ky;
        this._kvy += 1620 * dt;
        this._kx += this._kvx * dt;
        this._ky += this._kvy * dt;
        this._kAngle += this._kAngVel * dt;

        // Bonus arena wall rebounds
        if (this._inBonusRound) {
            if (this._kx < 48) {
                this._kx = 48;
                this._kvx = Math.abs(this._kvx) * 0.85;
            } else if (this._kx > W - 48) {
                this._kx = W - 48;
                this._kvx = -Math.abs(this._kvx) * 0.85;
            }
        } else if (this._kx < 65) {
            this._kx = 65;
            this._kvx = Math.abs(this._kvx) * 0.5;
        }

        if (this._ky < 145) {
            this._ky = 145;
            this._kvy = Math.abs(this._kvy) * 0.35;
        }

        const tipX = this._kx + Math.cos(this._kAngle) * 62;
        const tipY = this._ky + Math.sin(this._kAngle) * 62;
        this._trail.push({ x: tipX, y: tipY, alpha: 1 });
        if (this._trail.length > 28) this._trail.shift();

        if (!this._inBonusRound && !this._checkpointHit && this._kx >= this._checkpointX) {
            this._checkpointHit = true;
            this._sfx.playBounce(true);
            VfxDraw.spawnBurst(this._particles, this._checkpointX - this._camX, this._checkpointY - 40, 20, '#4ADE80', 220, 7, 180, true);
            this._floats.push({ x: W * 0.5, y: 350, vy: -50, text: '🚩 检查点已激活!', color: '#86EFAC', size: 30, life: 1.1, maxLife: 1.1 });
        }

        // 1. Prop Slicing Detection + Micro Cut-Drag
        const blade = this._model.activeBlade;
        const hitRadius = 48 + blade.hitBonus + (this._model.isFever || this._inBonusRound ? 22 : 0);
        let slicedThisFrame = 0;

        for (const t of this._targets) {
            if (t.sliced) continue;
            if (Math.hypot(this._kx - t.x, this._ky - t.y) < t.r + hitRadius) {
                if (t.kind === 'bomb' && !this._model.isFever) {
                    t.sliced = true;
                    this._triggerFail('💣 切中黑刺炸弹!', t.x - this._camX, t.y);
                    return;
                }

                t.sliced = true;
                slicedThisFrame++;
                // Authentic tactile cut-resistance drag when slicing through thick props!
                this._kvy *= 0.82;

                const res = this._model.recordSlice(t.kind, this._inBonusRound);
                const sx = t.x - this._camX;
                const color = this._propJuiceColor(t.kind);

                this._sfx.playSlice(this._model.combo, t.kind, blade.shape);
                if (res.ignitedFever) {
                    this._sfx.playFever();
                    this._shake = 16;
                    this._floats.push({
                        x: W * 0.5,
                        y: 310,
                        vy: -45,
                        text: '🔥 FEVER 狂热金刀! 双倍得分+斩弹!',
                        color: '#FDE047',
                        size: 34,
                        life: 1.5,
                        maxLife: 1.5,
                    });
                }

                this._shake = Math.min(13, 4.5 + this._model.combo * 1.1);
                this._slashLines.push({
                    x: t.x,
                    y: t.y,
                    angle: this._kAngle,
                    len: t.r * 3.5,
                    color: this._model.isFever || this._inBonusRound ? '#FDE047' : blade.edgeColor,
                    life: 0.22,
                    maxLife: 0.22,
                });

                VfxDraw.spawnBurst(this._particles, sx, t.y, t.kind === 'piggy' ? 28 : 20, color, 280, 7.5, 290, true);
                if (t.kind === 'watermelon') {
                    VfxDraw.spawnBurst(this._particles, sx, t.y, 7, '#0F172A', 210, 4, 340, false);
                } else if (t.kind === 'soap') {
                    VfxDraw.spawnBurst(this._particles, sx, t.y, 14, '#E0F2FE', 180, 6, -40, true);
                } else if (t.kind === 'piggy') {
                    VfxDraw.spawnBurst(this._particles, sx, t.y, 18, '#FACC15', 310, 8, 320, true);
                }

                // Leave splatter stain on tabletop below
                for (const p of this._platforms) {
                    if (t.x >= p.x + 12 && t.x <= p.x + p.w - 12 && t.y < p.y && p.y - t.y < 240) {
                        this._stains.push({ x: t.x, y: p.y + 4, w: 32 + Math.random() * 24, color });
                        if (this._stains.length > 52) this._stains.shift();
                        break;
                    }
                }

                const label = res.convertedBomb
                    ? `💥 金刀斩弹 +${res.points}!`
                    : res.directCoins > 0
                    ? `🐷 +${res.directCoins} 🪙`
                    : t.kind === 'golden'
                    ? `✨ 黄金果 +${res.points}!`
                    : `+${res.points}${this._model.combo >= 3 ? ` 🔥x${this._model.combo}` : ''}`;

                this._floats.push({
                    x: sx,
                    y: t.y - 26,
                    vy: -88,
                    text: label,
                    color: res.directCoins > 0 || t.kind === 'golden' || this._model.isFever ? '#FEF08A' : '#FFFFFF',
                    size: res.directCoins > 0 || this._model.combo >= 4 ? 32 : 26,
                    life: 0.9,
                    maxLife: 0.9,
                });

                for (const side of [-1, 1] as const) {
                    this._halves.push({
                        x: t.x + side * 8,
                        y: t.y,
                        vx: side * (125 + Math.random() * 55) + 35,
                        vy: -225 - Math.random() * 85,
                        rot: 0,
                        angVel: side * (4.6 + Math.random() * 3.2),
                        r: t.r,
                        kind: t.kind,
                        side,
                        life: 2.2,
                        bounces: 0,
                    });
                }
            }
        }

        if (slicedThisFrame > 0) {
            this._hitStop = slicedThisFrame >= 2 ? 0.04 : 0.022;
        }

        // 2. End-of-Stage Risk-Reward Target Wall!
        if (!this._inBonusRound) {
            const pillarX = this._courseLen - 95;
            if (this._kx + 46 >= pillarX) {
                this._kx = pillarX - 40;
                this._kvx = 0;
                this._kvy = 0;
                this._kAngVel = 0;
                this._kAngle = 0;
                this._stuck = true;
                this._stickWobble = 1;

                const slotH = (WALL_BOT - WALL_TOP) / FINISH_SLOTS.length;
                const rawIdx = Math.floor((this._ky - WALL_TOP) / slotH);
                const slotIdx = Math.max(0, Math.min(FINISH_SLOTS.length - 1, rawIdx));
                const slot = FINISH_SLOTS[slotIdx];
                const hitSweetSpot = Math.abs(this._ky - this._bonusSweetY) < 40;

                if (slot.op === 'bonus') {
                    this._startBonusRound(hitSweetSpot);
                    return;
                }

                this._finished = true;
                this._finishSlot = slot;
                const settled = this._model.settleFinishSlot(slot, hitSweetSpot);
                this._finishFinalScore = settled.finalScore;
                this._finishPayout = settled.payoutCoins;
                this._finishUnlockedBlade = settled.unlockedBlade;
                this._finishMysteryCoins = settled.mysteryBonusCoins;

                if (slot.isTrap) {
                    this._sfx.playTrap();
                    this._shake = 18;
                    VfxDraw.spawnBurst(this._particles, this._kx - this._camX + 42, this._ky, 26, '#EF4444', 260, 8, 220, true);
                    this._floats.push({
                        x: W * 0.5,
                        y: 380,
                        vy: -45,
                        text: `😱 惨中 ${slot.label}! 结算 +${settled.payoutCoins} 🪙`,
                        color: '#FCA5A5',
                        size: 34,
                        life: 1.5,
                        maxLife: 1.5,
                    });
                } else {
                    this._sfx.playJackpot(slot.value >= 5 || hitSweetSpot);
                    this._shake = 15;
                    VfxDraw.spawnBurst(this._particles, this._kx - this._camX + 42, this._ky, 34, '#FACC15', 300, 9, 220, true);
                    this._floats.push({
                        x: W * 0.5,
                        y: 380,
                        vy: -55,
                        text: hitSweetSpot
                            ? `🎯 命中光标! ${slot.label} (+3x) → +${settled.payoutCoins} 🪙`
                            : `⚔️ 命中 ${slot.label}! +${settled.payoutCoins} 🪙`,
                        color: '#FDE047',
                        size: 34,
                        life: 1.6,
                        maxLife: 1.6,
                    });
                }
                return;
            }
        }

        // 3. Platform Contact: Blade Edge Sticks vs Authentic Handle BACKWARD RECOIL vs Spring Launch!
        for (const p of this._platforms) {
            if (this._kx >= p.x - 16 && this._kx <= p.x + p.w + 16 && prevY <= p.y + 12 && this._ky >= p.y - 40 && this._kvy > 0) {
                if (p.kind === 'spring') {
                    this._ky = p.y - 42;
                    this._kvy = this._inBonusRound ? -920 : -960;
                    if (!this._inBonusRound) this._kvx = 340;
                    this._kAngVel = (this._kvx >= 0 ? 1 : -1) * 13;
                    p.springAnim = 1;
                    this._sfx.playBounce(true);
                    VfxDraw.spawnBurst(this._particles, this._kx - this._camX, p.y, 18, '#F472B6', 230, 7, 200, true);
                    if (!this._inBonusRound) {
                        this._floats.push({ x: this._kx - this._camX, y: p.y - 48, vy: -70, text: '🚀 弹跳冲天!', color: '#F9A8D4', size: 28, life: 0.8, maxLife: 0.8 });
                    }
                    return;
                }

                // Authentic Blade-Edge vs Handle Recoil check!
                const bladeEdgeDown = Math.sin(this._kAngle) > 0.06;
                if (bladeEdgeDown) {
                    this._ky = p.y - 38;
                    this._kvx = 0;
                    this._kvy = 0;
                    this._kAngVel = 0;
                    this._kAngle = 1.05;
                    this._stuck = true;
                    this._stickWobble = 1;
                    this._sfx.playStick();
                    VfxDraw.spawnBurst(this._particles, this._kx - this._camX, p.y, 10, '#E0F2FE', 140, 5, 210, false);
                } else {
                    // Authentic Slice Master BACKWARD RECOIL when handle/spine hits tabletop!
                    this._ky = p.y - 42;
                    this._kvy = -485;
                    this._kvx = -195;
                    this._kAngVel = -7.8;
                    this._sfx.playRecoil();
                    VfxDraw.spawnBurst(this._particles, this._kx - this._camX, p.y, 8, '#FDE68A', 150, 5, 220, false);
                    this._floats.push({
                        x: this._kx - this._camX,
                        y: p.y - 52,
                        vy: -60,
                        text: '↩ 刀柄倒弹!',
                        color: '#BAE6FD',
                        size: 23,
                        life: 0.7,
                        maxLife: 0.7,
                    });
                }
                return;
            }
        }

        // 4. Spikes or Bottom Abyss
        if (!this._inBonusRound) {
            for (const sp of this._spikes) {
                if (this._kx >= sp.x - 10 && this._kx <= sp.x + sp.w + 10 && this._ky >= sp.y - 40) {
                    this._triggerFail('💥 撞上绯红尖刺!', this._kx - this._camX, sp.y - 20);
                    return;
                }
            }
            if (this._ky > 1135) {
                this._triggerFail('💨 飞刀坠落深渊!', this._kx - this._camX, 1060);
            }
        }
    }

    private _triggerFail(reason: string, sx: number, sy: number): void {
        this._failed = true;
        this._failReason = reason;
        this._stuck = true;
        this._shake = 16;
        this._sfx.playFail();
        VfxDraw.spawnBurst(this._particles, sx, sy, 26, '#EF4444', 270, 8.5, 280, true);
    }

    private _propJuiceColor(kind: PropKind): string {
        switch (kind) {
            case 'watermelon': return '#EF4444';
            case 'pineapple': return '#FACC15';
            case 'dragonfruit': return '#EC4899';
            case 'kiwi': return '#4ADE80';
            case 'orange': return '#FB923C';
            case 'golden': return '#FDE047';
            case 'donut': return '#F472B6';
            case 'cake': return '#FFF1F2';
            case 'soap': return '#22D3EE';
            case 'sushi': return '#FB923C';
            case 'piggy': return '#FACC15';
            case 'bomb': return '#F97316';
        }
    }

    private _render(dt: number): void {
        const g = this._layer.graphics;
        g.clear();
        const theme = this._model.currentTheme;

        // 1. Studio Backdrop (or Golden-Violet BONUS Frenzy Arena!)
        if (this._inBonusRound) {
            g.drawRect(0, 0, W, 420, '#4C1D95');
            g.drawRect(0, 420, W, 440, '#7E22CE');
            g.drawRect(0, 860, W, 420, '#B45309');
            VfxDraw.withAlpha(g, 0.2, () => {
                g.drawPoly(0, 0, [140, 0, 320, 0, 120, H, -60, H], '#FDE047');
                g.drawPoly(0, 0, [440, 0, 620, 0, 460, H, 280, H], '#FDE047');
            });
        } else {
            g.drawRect(0, 0, W, 380, theme.skyTop);
            g.drawRect(0, 380, W, 390, theme.skyMid);
            g.drawRect(0, 770, W, 510, theme.skyBot);
            VfxDraw.withAlpha(g, 0.13, () => {
                g.drawPoly(0, 0, [60, 0, 260, 0, 30, H, -170, H], theme.beamColor);
                g.drawPoly(0, 0, [410, 0, 620, 0, 370, H, 160, H], theme.beamColor);
            });
            VfxDraw.withAlpha(g, 0.11, () => {
                for (let i = 0; i < 9; i++) {
                    const gx = ((i * 140 - this._camX * 0.28) % (W + 140) + (W + 140)) % (W + 140) - 70;
                    g.drawLine(gx, 0, gx, H, '#FFFFFF', 2);
                }
            });
        }

        if (this._model.isFever || this._inBonusRound) {
            const pulse = 0.22 + Math.sin(this._time * 22) * 0.12;
            VfxDraw.withAlpha(g, pulse, () => {
                g.drawRect(0, 0, 24, H, '#FDE047');
                g.drawRect(W - 24, 0, 24, H, '#FDE047');
            });
        }

        // 2. 2.5D Extruded Tabletops + Spring Pads
        for (const p of this._platforms) {
            const sx = p.x - this._camX;
            if (sx + p.w < -40 || sx > W + 40) continue;
            // Pillar shadow underneath
            VfxDraw.withAlpha(g, 0.28, () => {
                g.drawRect(sx + 20, p.y + p.h, p.w - 40, H - p.y, '#090D16');
            });

            if (p.kind === 'spring') {
                const lift = p.springAnim * 16;
                // 2.5D beveled top face + front thickness
                g.drawPoly(0, 0, [sx + 10, p.y - 10 - lift, sx + p.w - 10, p.y - 10 - lift, sx + p.w, p.y - lift, sx, p.y - lift], '#F472B6', '#FFFFFF', 2.5);
                g.drawRect(sx, p.y - lift, p.w, p.h, '#DB2777', '#831843', 3);
                g.drawRect(sx + 10, p.y + 6 - lift, p.w - 20, 8, '#FBCFE8');
                VfxDraw.drawText(
                    g,
                    this._inBonusRound ? '✨ 黄金蹦床 · 点击屏幕左右追切金猪! ✨' : '▲ 弹跳垫 ▲',
                    sx + p.w * 0.5,
                    p.y + 13 - lift,
                    'bold 18px PingFang SC',
                    '#FFFFFF',
                    '#831843',
                    2,
                    'center'
                );
            } else {
                // 2.5D angled top slab + glossy front vertical edge!
                g.drawPoly(0, 0, [sx + 12, p.y - 12, sx + p.w - 12, p.y - 12, sx + p.w, p.y, sx, p.y], theme.platTop, theme.platBorder, 2.5);
                g.drawRect(sx, p.y, p.w, p.h, theme.platFront, theme.platBorder, 3);
                g.drawRect(sx + 6, p.y + p.h - 11, p.w - 12, 8, theme.platTrim);
                VfxDraw.withAlpha(g, 0.5, () => {
                    g.drawRect(sx + 12, p.y + 3, p.w - 24, 6, '#FFFFFF');
                });
                if (p.kind === 'moving') {
                    VfxDraw.drawText(g, '⇅', sx + p.w * 0.5, p.y + 10, 'bold 18px PingFang SC', theme.platBorder, '', 0, 'center');
                }
            }
        }

        // Tabletop Juice Splatter Decals
        for (const st of this._stains) {
            const sx = st.x - this._camX;
            if (sx < -40 || sx > W + 40) continue;
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawRect(sx - st.w * 0.5, st.y - 9, st.w, 8, st.color);
                g.drawCircle(sx - st.w * 0.35, st.y - 4, 5, st.color);
                g.drawCircle(sx + st.w * 0.35, st.y - 3, 4, st.color);
            });
        }

        // Mid-Course Checkpoint Flag
        if (!this._inBonusRound) {
            const cpSx = this._checkpointX - this._camX;
            if (cpSx > -50 && cpSx < W + 50 && this._checkpointX > 300) {
                g.drawRect(cpSx - 3, this._checkpointY - 68, 6, 112, '#E2E8F0', '#0F172A', 2);
                const flagCol = this._checkpointHit ? '#4ADE80' : '#FACC15';
                g.drawPoly(0, 0, [cpSx + 3, this._checkpointY - 66, cpSx + 54, this._checkpointY - 50, cpSx + 3, this._checkpointY - 34], flagCol, '#0F172A', 2);
            }
        }

        // 3. Crimson Spikes
        for (const sp of this._spikes) {
            const sx = sp.x - this._camX;
            if (sx + sp.w < -40 || sx > W + 40) continue;
            g.drawRect(sx, sp.y, sp.w, 16, '#7F1D1D', '#0F172A', 2);
            for (let tx = sx; tx < sx + sp.w - 12; tx += 21) {
                g.drawPoly(0, 0, [tx, sp.y, tx + 10.5, sp.y - 34, tx + 21, sp.y], '#EF4444', '#7F1D1D', 2.5);
            }
        }

        // 4. Original Slice Master Risk-Reward Target Wall!
        if (!this._inBonusRound) {
            const px = this._courseLen - 95 - this._camX;
            if (px < W + 150) {
                const slotH = (WALL_BOT - WALL_TOP) / FINISH_SLOTS.length;
                for (let i = 0; i < FINISH_SLOTS.length; i++) {
                    const slot = FINISH_SLOTS[i];
                    const sy = WALL_TOP + i * slotH;
                    // 2.5D side bevel on finish pillar
                    g.drawRect(px + 8, sy, 146, slotH, slot.color, slot.rim, 3.5);
                    g.drawRect(px, sy, 10, slotH, '#0F172A');
                    VfxDraw.drawText(
                        g,
                        slot.label,
                        px + 80,
                        sy + slotH * 0.5 - 12,
                        `bold ${slot.label.length > 4 ? 20 : 28}px PingFang SC`,
                        '#FFFFFF',
                        '#0F172A',
                        2.5,
                        'center'
                    );
                }
                // Moving +3x golden sweet-spot bar!
                VfxDraw.drawGlowCircle(g, px + 4, this._bonusSweetY, 24, '#FDE047', 0.72);
                g.drawRect(px - 8, this._bonusSweetY - 12, 166, 24, '#FDE047', '#78350F', 2.5);
                VfxDraw.drawText(g, '🎯 +3x 光标', px + 76, this._bonusSweetY - 9, 'bold 15px PingFang SC', '#78350F', '', 0, 'center');
            }
        }

        // 5. Real Cast Tabletop Shadows under intact props!
        for (const t of this._targets) {
            if (t.sliced) continue;
            const sx = t.x - this._camX;
            if (sx < -70 || sx > W + 70) continue;
            for (const p of this._platforms) {
                if (t.x >= p.x + 8 && t.x <= p.x + p.w - 8 && t.y < p.y && p.y - t.y < 240) {
                    const distRatio = Math.max(0.25, 1 - (p.y - t.y) / 260);
                    VfxDraw.withAlpha(g, 0.28 * distRatio, () => {
                        g.drawRect(sx - t.r * 0.75 * distRatio, p.y - 8, t.r * 1.5 * distRatio, 8, '#090D16');
                    });
                    break;
                }
            }
        }

        // 6. Intact 2.5D Props
        for (const t of this._targets) {
            if (t.sliced) continue;
            const sx = t.x - this._camX;
            if (sx < -70 || sx > W + 70) continue;
            this._drawProp(g, sx, t.y, t.r, t.kind, 0, 0);
        }

        // 7. Tabletop-Bouncing Sliced Halves!
        for (const h of this._halves) {
            const sx = h.x - this._camX;
            VfxDraw.withAlpha(g, Math.min(1, h.life * 1.3), () => {
                this._drawProp(g, sx, h.y, h.r * 0.9, h.kind, h.rot, h.side);
            });
        }

        // 8. Directional Slash Cut Flash Lines
        for (const sl of this._slashLines) {
            const r = sl.life / sl.maxLife;
            const sx = sl.x - this._camX;
            const dx = Math.cos(sl.angle) * sl.len * 0.5;
            const dy = Math.sin(sl.angle) * sl.len * 0.5;
            VfxDraw.withAlpha(g, r * 0.85, () => {
                g.drawLine(sx - dx, sl.y - dy, sx + dx, sl.y + dy, sl.color, 16 * r);
                g.drawLine(sx - dx, sl.y - dy, sx + dx, sl.y + dy, '#FFFFFF', 6 * r);
            });
        }

        // 9. Blade Ribbon Trail
        const blade = this._model.activeBlade;
        const trailCol = this._model.isFever || this._inBonusRound ? '#FDE047' : blade.trailColor;
        if (this._trail.length > 2) {
            for (let i = 1; i < this._trail.length; i++) {
                const a = this._trail[i - 1];
                const b = this._trail[i];
                const widthScale = blade.shape === 'saber' || blade.shape === 'greatsword' || this._model.isFever ? 1.5 : 1.0;
                VfxDraw.withAlpha(g, b.alpha * 0.78, () => {
                    g.drawLine(a.x - this._camX, a.y, b.x - this._camX, b.y, trailCol, 15 * b.alpha * widthScale);
                    g.drawLine(a.x - this._camX, a.y, b.x - this._camX, b.y, '#FFFFFF', 5.5 * b.alpha);
                });
            }
        }

        // 10. Equipped Blade
        if (!this._failed) {
            const wobble = this._stickWobble > 0 ? Math.sin(this._time * 52) * 0.14 * this._stickWobble : 0;
            this._drawBlade(g, this._kx - this._camX, this._ky, this._kAngle + wobble, blade, 1);
        }

        // 11. Particles & floating pops
        VfxDraw.updateAndDrawParticles(g, this._particles, dt);
        VfxDraw.updateAndDrawFloats(g, this._floats, dt);

        // 12. HUD & Overlays
        this._drawHud(g);
        if (this._shopOpen) this._drawShopOverlay(g);
        else if (this._finished) this._drawFinishOverlay(g);
        else if (this._failed) this._drawFailOverlay(g);
    }

    private _drawHud(g: Laya.Graphics): void {
        const theme = this._model.currentTheme;
        VfxDraw.drawButton(g, 20, 22, 185, 62, `🪙 ${this._model.coins}`, '#0F172A', '#FACC15', '#FDE047', 24);

        if (this._inBonusRound) {
            VfxDraw.drawButton(g, 218, 22, 394, 62, `🎁 BONUS 金猪狂切 · ${Math.max(0, this._bonusTimer).toFixed(1)}s`, '#F59E0B', '#FEF9C3', '#FFFFFF', 22);
        } else {
            VfxDraw.drawButton(g, 218, 22, 236, 62, `第${this._model.stageIdx + 1}关 · ${theme.name.slice(0, 4)}`, '#0F172A', '#38BDF8', '#FFFFFF', 20);
            VfxDraw.drawButton(g, 466, 22, 146, 62, '🔪 刀库', '#EC4899', '#FBCFE8', '#FFFFFF', 22);
        }
        VfxDraw.drawButton(g, 624, 22, 74, 62, this._model.muted ? '🔇' : '🔊', '#1E293B', '#94A3B8', '#FFFFFF', 24);

        if (!this._inBonusRound) {
            const feverRatio = this._model.isFever
                ? this._model.feverTimer / (6 + this._model.activeBlade.feverBonus)
                : this._model.feverGauge / 100;
            VfxDraw.drawHpBar(g, W * 0.5, 112, 460, 22, feverRatio, this._model.isFever ? '#FACC15' : '#FB923C', '#0F172A', '#FFFFFF');
            VfxDraw.drawText(
                g,
                this._model.isFever
                    ? `🔥 FEVER 狂热金刀 ${this._model.feverTimer.toFixed(1)}s (双倍+斩弹!)`
                    : `🔥 狂热充能 ${Math.round(this._model.feverGauge)}%  |  本关 +${this._model.stageScore}`,
                W * 0.5,
                101,
                'bold 17px PingFang SC',
                '#FFFFFF',
                '#0F172A',
                2,
                'center'
            );
        }

        if (this._model.combo >= 2) {
            const pulse = 1 + Math.sin(this._time * 18) * 0.08;
            VfxDraw.drawText(
                g,
                `⚡ COMBO x${this._model.combo}!`,
                W * 0.5,
                148,
                `bold ${Math.round(40 * pulse)}px PingFang SC`,
                this._model.isFever || this._inBonusRound ? '#FDE047' : '#FB923C',
                '#0F172A',
                4,
                'center'
            );
        } else if (!this._inBonusRound && this._stuck && this._kx < 220) {
            VfxDraw.withAlpha(g, 0.74, () => g.drawRect(84, 148, 552, 42, '#0F172A'));
            VfxDraw.drawText(
                g,
                '👆 点击翻刀控角度：刀刃扎台 / 刀柄倒弹 · 冲刺终点 BONUS!',
                W * 0.5,
                158,
                'bold 19px PingFang SC',
                '#FFFFFF',
                '',
                0,
                'center'
            );
        }

        if (!this._inBonusRound) {
            const prog = Math.max(0, Math.min(1, this._kx / (this._courseLen - 95)));
            VfxDraw.drawButton(g, 24, 1188, 134, 66, '↺ 重来', '#F59E0B', '#FEF3C7', '#FFFFFF', 22);
            VfxDraw.drawHpBar(g, 434, 1221, 496, 26, prog, this._model.isFever ? '#FACC15' : '#22D3EE', '#0F172A', '#FFFFFF');
            VfxDraw.drawText(g, `${Math.round(prog * 100)}% 🏁`, 434, 1210, 'bold 17px PingFang SC', '#FFFFFF', '#0F172A', 2, 'center');
        }
    }

    private _drawProp(g: Laya.Graphics, x: number, y: number, r: number, kind: PropKind, rot: number, half: -1 | 0 | 1): void {
        // Atmospheric VFX aura behind special 2.5D props
        if (half === 0) {
            if (kind === 'golden') {
                VfxDraw.drawGlowCircle(g, x, y, r * 1.55, '#FDE047', 0.6);
            } else if (kind === 'piggy') {
                VfxDraw.drawGlowCircle(g, x, y, r * 1.48, '#FACC15', 0.52);
            } else if (kind === 'soap') {
                VfxDraw.drawGlowCircle(g, x, y, r * 1.32, '#E9D5FF', 0.36);
            } else if (kind === 'bomb') {
                const pulse = 1 + Math.sin(this._time * 14) * 0.1;
                VfxDraw.drawGlowCircle(g, x, y, r * 1.48 * pulse, '#EF4444', 0.5);
            }
        }

        // Render baked 2.5D high-craft hand-painted sprite (12 intact + 24 true sliced halves!)
        const key = half === 0 ? `prop_${kind}` : half === -1 ? `prop_${kind}_L` : `prop_${kind}_R`;
        const bobScale = half === 0 && (kind === 'golden' || kind === 'piggy') ? 1 + Math.sin(this._time * 6 + x * 0.03) * 0.045 : 1;
        const spriteBox = r * 2.42 * bobScale;
        if (VfxDraw.drawSpriteFit(g, this._atlas, key, x, y, spriteBox, spriteBox, rot, 1)) {
            return;
        }

        // Procedural vector fallback while textures preload
        if (half === 0 && kind !== 'bomb') {
            VfxDraw.withAlpha(g, 0.25, () => g.drawCircle(x + 5, y + 6, r, '#090D16'));
        }

        if (kind === 'watermelon') {
            if (half === 0) {
                g.drawCircle(x, y, r, '#15803D', '#052E16', 3.5);
                g.drawCircle(x, y, r * 0.84, '#BBF7D0');
                g.drawCircle(x, y, r * 0.76, '#EF4444');
                for (let i = 0; i < 6; i++) {
                    const a = (i / 6) * Math.PI * 2;
                    g.drawCircle(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, 3.2, '#0F172A');
                }
                VfxDraw.withAlpha(g, 0.4, () => g.drawCircle(x - r * 0.3, y - r * 0.3, r * 0.2, '#FFFFFF'));
            } else {
                g.drawPoly(0, 0, this._halfDiscPoly(x, y, r, rot, half), '#EF4444', '#16A34A', 5);
            }
        } else if (kind === 'pineapple') {
            if (half === 0) {
                g.drawPoly(0, 0, [x - 14, y - r + 6, x - 20, y - r - 18, x - 4, y - r - 2, x, y - r - 24, x + 6, y - r - 2, x + 20, y - r - 18, x + 14, y - r + 6], '#22C55E', '#14532D', 2.5);
                g.drawCircle(x, y + 3, r * 0.94, '#FACC15', '#B45309', 3.5);
                g.drawLine(x - 16, y - 10, x + 16, y + 18, '#D97706', 2.5);
                g.drawLine(x + 16, y - 10, x - 16, y + 18, '#D97706', 2.5);
                g.drawCircle(x - 10, y - 8, 6, '#FEF9C3');
            } else {
                g.drawPoly(0, 0, this._halfDiscPoly(x, y, r * 0.95, rot, half), '#FEF08A', '#D97706', 4);
            }
        } else if (kind === 'dragonfruit') {
            if (half === 0) {
                g.drawCircle(x, y, r, '#EC4899', '#831843', 3.5);
                g.drawCircle(x, y, r * 0.78, '#FFF1F2');
                for (let i = 0; i < 8; i++) {
                    const a = (i / 8) * Math.PI * 2 + 0.3;
                    g.drawCircle(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, 2.5, '#0F172A');
                }
                g.drawPoly(0, 0, [x - r, y, x - r - 12, y - 8, x - r + 2, y - 12], '#4ADE80', '#166534', 2);
                g.drawPoly(0, 0, [x + r, y, x + r + 12, y - 8, x + r - 2, y - 12], '#4ADE80', '#166534', 2);
            } else {
                g.drawPoly(0, 0, this._halfDiscPoly(x, y, r, rot, half), '#FFF1F2', '#EC4899', 5);
            }
        } else if (kind === 'kiwi') {
            if (half === 0) {
                g.drawCircle(x, y, r, '#92400E', '#451A03', 3.5);
                g.drawCircle(x, y, r * 0.84, '#4ADE80');
                g.drawCircle(x, y, r * 0.32, '#ECFCCB');
                for (let i = 0; i < 8; i++) {
                    const a = (i / 8) * Math.PI * 2;
                    g.drawCircle(x + Math.cos(a) * r * 0.48, y + Math.sin(a) * r * 0.48, 2.5, '#0F172A');
                }
            } else {
                g.drawPoly(0, 0, this._halfDiscPoly(x, y, r, rot, half), '#4ADE80', '#92400E', 4.5);
            }
        } else if (kind === 'orange') {
            if (half === 0) {
                g.drawCircle(x, y, r, '#F97316', '#9A3412', 3.5);
                g.drawCircle(x, y, r * 0.84, '#FFEDD5');
                g.drawCircle(x, y, r * 0.75, '#FB923C');
                for (let i = 0; i < 6; i++) {
                    const a = (i / 6) * Math.PI * 2;
                    g.drawLine(x, y, x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, '#FFEDD5', 2.5);
                }
                g.drawCircle(x + 8, y - r, 8, '#22C55E', '#166534', 2);
            } else {
                g.drawPoly(0, 0, this._halfDiscPoly(x, y, r, rot, half), '#FB923C', '#F97316', 4.5);
            }
        } else if (kind === 'donut') {
            // Glossy Strawberry Glazed Sprinkle Donut!
            if (half === 0) {
                g.drawCircle(x, y, r, '#D97706', '#78350F', 3.5);
                g.drawCircle(x, y - 2, r * 0.86, '#F472B6');
                g.drawCircle(x, y, r * 0.32, '#0EA5E9', '#78350F', 2.5);
                // Colorful sprinkles
                g.drawLine(x - 16, y - 14, x - 9, y - 18, '#FDE047', 4);
                g.drawLine(x + 10, y - 16, x + 17, y - 11, '#4ADE80', 4);
                g.drawLine(x - 15, y + 12, x - 8, y + 16, '#FFFFFF', 4);
                g.drawLine(x + 12, y + 13, x + 18, y + 8, '#38BDF8', 4);
            } else {
                g.drawPoly(0, 0, this._halfDiscPoly(x, y, r, rot, half), '#F472B6', '#D97706', 4.5);
            }
        } else if (kind === 'cake') {
            // 2.5D Layered Strawberry Cream Cake!
            if (half === 0) {
                g.drawRect(x - r, y - r * 0.65, r * 2, r * 1.45, '#FEF3C7', '#92400E', 3);
                g.drawRect(x - r, y - r * 0.05, r * 2, r * 0.35, '#FDA4AF');
                g.drawRect(x - r - 2, y - r * 0.82, r * 2 + 4, r * 0.42, '#FFFFFF', '#E2E8F0', 2);
                // Glossy red cherry on top
                g.drawCircle(x, y - r * 0.95, 10, '#EF4444', '#7F1D1D', 2.5);
                g.drawCircle(x - 3, y - r * 0.98, 3, '#FFFFFF');
            } else {
                g.drawPoly(0, 0, this._halfDiscPoly(x, y, r * 0.95, rot, half), '#FEF3C7', '#FDA4AF', 5);
            }
        } else if (kind === 'soap') {
            // Translucent Glossy ASMR Rainbow Soap Bar!
            const s = half === 0 ? r * 0.92 : r * 0.68;
            VfxDraw.drawGlowCircle(g, x, y, r * 1.35, '#22D3EE', 0.4);
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);
            const poly: number[] = [];
            for (const [lx, ly] of [[-s, -s * 0.72], [s, -s * 0.72], [s, s * 0.72], [-s, s * 0.72]] as Array<[number, number]>) {
                poly.push(x + lx * cos - ly * sin, y + lx * sin + ly * cos);
            }
            g.drawPoly(0, 0, poly, '#38BDF8', '#E0F2FE', 3.5);
            VfxDraw.withAlpha(g, 0.45, () => g.drawCircle(x - 10, y - 8, 8, '#FFFFFF'));
            VfxDraw.withAlpha(g, 0.35, () => g.drawCircle(x + 12, y + 6, 6, '#F472B6'));
        } else if (kind === 'sushi') {
            // Salmon Sushi Maki Roll!
            if (half === 0) {
                g.drawCircle(x, y, r, '#0F172A', '#334155', 3.5);
                g.drawCircle(x, y, r * 0.84, '#F8FAFC');
                g.drawCircle(x, y, r * 0.45, '#FB923C', '#EA580C', 2.5);
                g.drawCircle(x + 8, y - 6, 5, '#4ADE80');
            } else {
                g.drawPoly(0, 0, this._halfDiscPoly(x, y, r, rot, half), '#F8FAFC', '#0F172A', 5);
            }
        } else if (kind === 'piggy') {
            // Plump Golden-Pink Coin Piggy Bank!
            VfxDraw.drawGlowCircle(g, x, y, r * 1.5, '#FACC15', 0.55);
            if (half === 0) {
                // Ears
                g.drawCircle(x - 18, y - 22, 10, '#F472B6', '#9D174D', 2.5);
                g.drawCircle(x + 16, y - 22, 10, '#F472B6', '#9D174D', 2.5);
                // Body
                g.drawCircle(x, y, r, '#FB7185', '#9D174D', 3.5);
                // Coin slot + golden coin sticking out!
                g.drawRect(x - 11, y - r - 6, 22, 10, '#FACC15', '#B45309', 2);
                // Cute snout & eyes
                g.drawCircle(x + 10, y + 4, 12, '#FDA4AF', '#9D174D', 2.5);
                g.drawCircle(x + 6, y + 4, 2.5, '#831843');
                g.drawCircle(x + 14, y + 4, 2.5, '#831843');
                g.drawCircle(x - 8, y - 6, 4, '#0F172A');
            } else {
                g.drawPoly(0, 0, this._halfDiscPoly(x, y, r, rot, half), '#FB7185', '#FACC15', 4.5);
            }
        } else if (kind === 'golden') {
            VfxDraw.drawGlowCircle(g, x, y, r * 1.55, '#FDE047', 0.65);
            if (half === 0) {
                g.drawCircle(x, y, r, '#FACC15', '#FFFFFF', 3.5);
                g.drawCircle(x - 8, y - 9, 8, '#FEF9C3');
                VfxDraw.drawText(g, '★', x, y - 14, 'bold 28px PingFang SC', '#B45309', '#FEF9C3', 2, 'center');
            } else {
                g.drawPoly(0, 0, this._halfDiscPoly(x, y, r, rot, half), '#FDE047', '#D97706', 4);
            }
        } else {
            const pulse = 1 + Math.sin(this._time * 14) * 0.08;
            VfxDraw.drawGlowCircle(g, x, y, r * 1.45 * pulse, '#EF4444', 0.45);
            g.drawCircle(x, y, r * 0.94, '#1E293B', '#EF4444', 3.5);
            g.drawLine(x + 8, y - r * 0.8, x + 22, y - r - 14, '#CBD5E1', 4);
            VfxDraw.drawGlowCircle(g, x + 24, y - r - 16, 12 * pulse, '#FDE047', 0.95);
            VfxDraw.drawText(g, '💣', x, y - 15, 'bold 26px PingFang SC', '#FFFFFF', '', 0, 'center');
        }
    }

    private _halfDiscPoly(x: number, y: number, r: number, rot: number, side: -1 | 1): number[] {
        const poly: number[] = [];
        const start = side === 1 ? 0 : Math.PI;
        for (let i = 0; i <= 8; i++) {
            const a = rot + start + (i / 8) * Math.PI;
            poly.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
        }
        return poly;
    }

    private _drawBlade(g: Laya.Graphics, x: number, y: number, angle: number, blade: BladeDef, scale: number): void {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const fever = (this._model.isFever || this._inBonusRound) && scale === 1;
        const edge = fever ? '#FACC15' : blade.edgeColor;

        // Radiant glow aura behind Fever / Plasma / Dragon blades
        if (fever) {
            VfxDraw.drawGlowCircle(g, x + cos * 22 * scale, y + sin * 22 * scale, 56 * scale, '#FDE047', 0.58);
        } else if (blade.shape === 'saber' || blade.id === 'dragon_gold') {
            VfxDraw.drawGlowCircle(g, x + cos * 22 * scale, y + sin * 22 * scale, 44 * scale, edge, 0.36);
        }

        // Render baked 2.5D high-craft hand-painted blade sprite!
        const cx = x + cos * 12 * scale;
        const cy = y + sin * 12 * scale;
        if (VfxDraw.drawSpriteFit(g, this._atlas, `blade_${blade.id}`, cx, cy, 168 * scale, 84 * scale, angle, 1)) {
            return;
        }

        // Procedural vector fallback while textures preload
        const pt = (lx: number, ly: number): [number, number] => [
            x + (lx * cos - ly * sin) * scale,
            y + (lx * sin + ly * cos) * scale,
        ];
        const fill = fever ? '#FEF9C3' : blade.bladeColor;

        // Comical Frying Pan special render!
        if (blade.shape === 'pan') {
            const [h1x, h1y] = pt(-52, 0);
            const [h2x, h2y] = pt(-4, 0);
            g.drawLine(h1x, h1y, h2x, h2y, blade.hiltColor, 13 * scale);
            const [px, py] = pt(30, 0);
            if (fever) VfxDraw.drawGlowCircle(g, px, py, 48 * scale, '#FACC15', 0.5);
            g.drawCircle(px, py, 32 * scale, fill, edge, 4 * scale);
            g.drawCircle(px, py, 22 * scale, '#334155');
            g.drawCircle(px - 8 * scale, py - 8 * scale, 5 * scale, '#94A3B8');
            return;
        }

        // Comical Salted Fish Sword render!
        if (blade.shape === 'fish') {
            const pts: Array<[number, number]> = [[-52, -16], [-32, 0], [-52, 16], [-22, 6], [24, 18], [76, 0], [24, -18], [-22, -6]];
            const poly: number[] = [];
            for (const [lx, ly] of pts) {
                const [wx, wy] = pt(lx, ly);
                poly.push(wx, wy);
            }
            if (fever) VfxDraw.drawGlowCircle(g, x + cos * 20 * scale, y + sin * 20 * scale, 48 * scale, '#FACC15', 0.45);
            g.drawPoly(0, 0, poly, fill, edge, 3.5 * scale);
            const [ex, ey] = pt(48, -5);
            g.drawCircle(ex, ey, 5 * scale, '#FFFFFF', '#0F172A', 2 * scale);
            g.drawCircle(ex + 1, ey, 2 * scale, '#0F172A');
            return;
        }

        let shapePts: Array<[number, number]>;
        if (blade.shape === 'cleaver') {
            shapePts = [[-10, -18], [58, -18], [64, -4], [58, 18], [-10, 16]];
        } else if (blade.shape === 'kunai') {
            shapePts = [[-8, -13], [32, -16], [76, 0], [32, 16], [-8, 13]];
        } else if (blade.shape === 'saber') {
            shapePts = [[-10, -10], [74, -8], [84, 0], [74, 8], [-10, 10]];
        } else if (blade.shape === 'greatsword') {
            shapePts = [[-12, -15], [64, -13], [88, 0], [64, 13], [-12, 15]];
        } else {
            shapePts = [[-12, -9], [58, -8], [82, -1], [58, 9], [-12, 9]];
        }

        const poly: number[] = [];
        for (const [lx, ly] of shapePts) {
            const [wx, wy] = pt(lx, ly);
            poly.push(wx, wy);
        }

        if (fever || blade.shape === 'saber' || blade.shape === 'greatsword') {
            VfxDraw.drawGlowCircle(g, x + cos * 30 * scale, y + sin * 30 * scale, 48 * scale, edge, 0.45);
        }
        g.drawPoly(0, 0, poly, fill, edge, 3.5 * scale);

        const [e1x, e1y] = pt(-6, -5);
        const [e2x, e2y] = pt(72, -1);
        g.drawLine(e1x, e1y, e2x, e2y, edge, 4 * scale);

        const [g1x, g1y] = pt(-14, -20);
        const [g2x, g2y] = pt(-14, 20);
        g.drawLine(g1x, g1y, g2x, g2y, blade.guardColor, 8.5 * scale);

        const [h1x, h1y] = pt(-18, 0);
        const [h2x, h2y] = pt(-54, 0);
        g.drawLine(h1x, h1y, h2x, h2y, blade.hiltColor, 13 * scale);
        g.drawLine(h1x, h1y, h2x, h2y, blade.guardColor, 3.5 * scale);
    }

    private _drawShopOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.86, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.drawRect(32, 102, W - 64, 1072, '#111827', '#38BDF8', 4);
        VfxDraw.drawText(g, '🔪 9 大名刀收藏库', 56, 126, 'bold 30px PingFang SC', '#FFFFFF', '', 0, 'left');
        VfxDraw.drawText(g, `🪙 ${this._model.coins}`, 575, 130, 'bold 26px PingFang SC', '#FDE047', '', 0, 'right');
        VfxDraw.drawButton(g, 600, 114, 68, 54, '✕', '#EF4444', '#FECACA', '#FFFFFF', 24);

        for (let i = 0; i < BLADES.length; i++) {
            const blade = BLADES[i];
            const col = i % 3;
            const row = Math.floor(i / 3);
            const cx = 52 + col * 210;
            const cy = 200 + row * 292;
            const owned = this._model.ownedBlades.includes(blade.id);
            const active = this._model.activeBlade.id === blade.id;

            g.drawRect(cx, cy, 198, 274, active ? '#1E293B' : '#0F172A', active ? '#4ADE80' : '#334155', active ? 3.5 : 2);
            this._drawBlade(g, cx + 99, cy + 92, -0.25, blade, 0.82);

            VfxDraw.drawText(g, blade.name, cx + 99, cy + 146, 'bold 19px PingFang SC', '#FFFFFF', '', 0, 'center');
            VfxDraw.drawText(g, blade.perk.slice(0, 13), cx + 99, cy + 174, 'bold 13px PingFang SC', '#94A3B8', '', 0, 'center');

            if (!owned) {
                VfxDraw.drawButton(g, cx + 96, cy + 10, 92, 30, '🎬 试用', '#9333EA', '#E9D5FF', '#FFFFFF', 14);
            }
            const btnLabel = active ? '✅ 已装备' : owned ? '装备' : `🪙 ${blade.price}`;
            const btnCol = active ? '#16A34A' : owned ? '#0284C7' : this._model.coins >= blade.price ? '#F59E0B' : '#475569';
            VfxDraw.drawButton(g, cx + 10, cy + 216, 178, 48, btnLabel, btnCol, '#FFFFFF', '#FFFFFF', 18);
        }

        VfxDraw.drawText(
            g,
            `累计切碎 ${this._model.totalSliced} 个  ·  最高连击 x${this._model.bestCombo}  ·  盲盒进度 ${this._model.mysteryProgress}%`,
            W * 0.5,
            1112,
            'bold 19px PingFang SC',
            '#94A3B8',
            '',
            0,
            'center'
        );
    }

    private _drawFinishOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.drawRect(66, 260, 588, 760, '#1E1B4B', this._finishSlot.isTrap ? '#EF4444' : '#FACC15', 4);
        const header = this._finishSlot.isTrap
            ? `😱 命中 ${this._finishSlot.label} 仍通关!`
            : `⚔️ 第 ${this._model.stageIdx + 1} 关通关!`;
        VfxDraw.drawText(g, header, W * 0.5, 305, 'bold 40px PingFang SC', this._finishSlot.isTrap ? '#FCA5A5' : '#FDE047', '#0F172A', 4, 'center');
        VfxDraw.drawText(g, `切碎物体: ${this._model.stageSlicedCount} 个   |   最高连击: x${this._model.bestCombo}`, W * 0.5, 380, 'bold 23px PingFang SC', '#CBD5E1', '', 0, 'center');
        VfxDraw.drawText(
            g,
            `终点格 [${this._finishSlot.label}] → 终局分 ${this._finishFinalScore}`,
            W * 0.5,
            435,
            'bold 26px PingFang SC',
            '#7DD3FC',
            '',
            0,
            'center'
        );
        VfxDraw.drawText(
            g,
            `结算奖励: +${this._finishPayout} 🪙${this._model.bonusCoinsEarned > 0 ? ` (+${this._model.bonusCoinsEarned} 金猪)` : ''}`,
            W * 0.5,
            495,
            'bold 34px PingFang SC',
            '#4ADE80',
            '#0F172A',
            3,
            'center'
        );

        // Progressive Mystery Blade Unlock Box!
        g.drawRect(110, 575, 500, 195, '#0F172A', '#A855F7', 3);
        if (this._finishUnlockedBlade) {
            VfxDraw.drawText(g, `🎁 盲盒已满! 自动解锁新刀:`, W * 0.5, 595, 'bold 22px PingFang SC', '#FDE047', '', 0, 'center');
            this._drawBlade(g, W * 0.5, 678, -0.1, this._finishUnlockedBlade, 1.05);
            VfxDraw.drawText(g, `${this._finishUnlockedBlade.name} (已自动装备!)`, W * 0.5, 728, 'bold 22px PingFang SC', '#4ADE80', '', 0, 'center');
        } else if (this._finishMysteryCoins > 0) {
            VfxDraw.drawText(g, `🎁 全刀库已集齐! 盲盒额外赠送 +${this._finishMysteryCoins} 🪙`, W * 0.5, 655, 'bold 24px PingFang SC', '#FDE047', '', 0, 'center');
        } else {
            VfxDraw.drawText(g, `🎁 神秘新刀盲盒进度 (+25%/关)`, W * 0.5, 608, 'bold 22px PingFang SC', '#E9D5FF', '', 0, 'center');
            VfxDraw.drawHpBar(g, W * 0.5, 682, 390, 32, this._model.mysteryProgress / 100, '#A855F7', '#1E293B', '#FFFFFF');
            VfxDraw.drawText(g, `${this._model.mysteryProgress}% / 100%`, W * 0.5, 668, 'bold 20px PingFang SC', '#FFFFFF', '#0F172A', 2, 'center');
            VfxDraw.drawText(g, `再通 ${(100 - this._model.mysteryProgress) / 25} 关免费解锁随机新刀!`, W * 0.5, 722, 'bold 18px PingFang SC', '#94A3B8', '', 0, 'center');
        }

        if (!this._doubledReward) {
            VfxDraw.drawButton(g, 110, 815, 500, 78, `🎬 看激励视频 双倍领 +${this._finishPayout} 🪙`, '#EC4899', '#FBCFE8', '#FFFFFF', 24);
        }
        VfxDraw.drawButton(g, 150, 912, 420, 80, '➡️ 挑战下一关 (Space)', '#22C55E', '#BBF7D0', '#FFFFFF', 28);
    }

    private _drawFailOverlay(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.drawRect(78, 355, 564, 585, '#1F1224', '#EF4444', 4);
        VfxDraw.drawText(g, this._failReason, W * 0.5, 410, 'bold 42px PingFang SC', '#FCA5A5', '#0F172A', 4, 'center');
        VfxDraw.drawText(g, `本关已切碎 ${this._model.stageSlicedCount} 个物体 · 得分 ${this._model.stageScore}`, W * 0.5, 505, 'bold 25px PingFang SC', '#FFFFFF', '', 0, 'center');
        VfxDraw.drawText(
            g,
            this._checkpointHit ? '🚩 已激活检查点，复活直接从半程起飞!' : '复活附赠 3.5 秒狂热金刀无敌护体!',
            W * 0.5,
            565,
            'bold 21px PingFang SC',
            '#FDE047',
            '',
            0,
            'center'
        );

        if (!this._revivedUsed) {
            VfxDraw.drawButton(g, 110, 720, 500, 82, '🎬 看激励视频 原地金刀复活', '#16A34A', '#BBF7D0', '#FFFFFF', 25);
        }
        VfxDraw.drawButton(g, 160, 825, 400, 78, '🔄 立即重来 (Space)', '#F59E0B', '#FEF3C7', '#FFFFFF', 26);
    }
}
