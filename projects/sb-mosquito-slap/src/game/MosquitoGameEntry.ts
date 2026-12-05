import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { StageViewport } from '../framework/mvp/StageViewport';
import {
    easeOutBack,
    hexPoly,
    octaPoly,
    roundRectPath,
    UiFeedbackState,
    UiIcons,
    UiKit,
    UiMicroAudio,
} from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import {
    CACTUS_WORLD_X,
    CACTUS_WORLD_Y,
    COMBO_WINDOW_SEC,
    DINING_LAMP_X,
    DINING_LAMP_Y,
    FEVER_DURATION_SEC,
    MOSQ_FIXED_DT,
    MOSQ_HITSTOP_COUNTER_SEC,
    MOSQ_HITSTOP_KILL_SEC,
    MOSQ_MAX_FRAME_DT,
    MOSQ_SLAP_BUFFER_SEC,
    MOSQ_WORLD_H,
    MOSQ_WORLD_W,
    MosqPerkIcon,
    MosquitoAudio,
    MosquitoEntity,
    MosquitoNightModel,
    NIGHT_MUTATORS,
    NIGHT_SPECS,
    SLAP_WEAPONS,
    SlapWeaponId,
    STUDY_LAMP_X,
    STUDY_LAMP_Y,
} from './MosquitoModel';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

interface SplatMark {
    x: number;
    y: number;
    seed: number;
}

interface SparkDot {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    color: string;
    size: number;
    life: number;
    maxLife: number;
}

interface ImpactRing {
    active: boolean;
    x: number;
    y: number;
    r: number;
    maxR: number;
    color: string;
    life: number;
    maxLife: number;
}

interface GhostSoul {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    life: number;
    maxLife: number;
    isQueen: boolean;
}

interface ChainBoltFx {
    active: boolean;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    life: number;
    maxLife: number;
}

const MOSQUITO_MANIFEST: Record<string, string> = {
    room_study: './assets/textures/room_study.jpg',
    room_dining: './assets/textures/room_dining.jpg',
    hands_open: './assets/textures/hands_open.png',
    hands_clap: './assets/textures/hands_clap.png',
    book_idle: './assets/textures/book_idle.png',
    book_slam: './assets/textures/book_slam.png',
    zapper_idle: './assets/textures/zapper_idle.png',
    zapper_slam: './assets/textures/zapper_slam.png',
    mosq_0: './assets/textures/mosquito_3d_f0.png',
    mosq_1: './assets/textures/mosquito_3d_f1.png',
    mosq_2: './assets/textures/mosquito_3d_f2.png',
    mosq_3: './assets/textures/mosquito_3d_f3.png',
    mosq_4: './assets/textures/mosquito_3d_f4.png',
    mosq_5: './assets/textures/mosquito_3d_f5.png',
    mosq_arm_0: './assets/textures/mosquito_armored_f0.png',
    mosq_arm_1: './assets/textures/mosquito_armored_f1.png',
    mosq_arm_2: './assets/textures/mosquito_armored_f2.png',
    mosq_arm_3: './assets/textures/mosquito_armored_f3.png',
    mosq_arm_4: './assets/textures/mosquito_armored_f4.png',
    mosq_arm_5: './assets/textures/mosquito_armored_f5.png',
};

const DOCK_SLOT_W = 72;
const DOCK_SLOT_H = 62;
const DOCK_GAP = 10;
const DOCK_X0 = W * 0.5 - (4 * DOCK_SLOT_W + 3 * DOCK_GAP) * 0.5;
const DOCK_Y = H - 80;
const CLAP_CX = W - 62;
const CLAP_CY = H - 56;
const SOUND_CX = W - 92;
const SOUND_CY = 36;
const PAUSE_CX = W - 40;
const PAUSE_CY = 36;
const LAMP_CX = W * 0.5 - 186;
const LAMP_CY = 36;
const FAN_CX = W * 0.5 + 186;
const FAN_CY = 36;

// Midnight Brass & Slate unified commercial palette (game-ui-craft Motif: Unified Chrome, Colored Signals)
const UI_SLATE_BG = '#0E1324';
const UI_BRASS = '#CFA45A';
const UI_BRASS_DIM = '#4B5574';

/**
 * Commercial-Grade Midnight Brass & Comic Noir 《深夜拍蚊子》:
 * - Volumetric moonlight window shafts, fixture-aligned warm desk/pendant cones, drifting dust motes & ceiling fan breeze
 * - Silent bare-hand perch kills, Zapper chain-lightning arcs, Clap Fever mode, Ceiling Fan [F] wind sweep & 2-Phase Blood Queen Boss
 * - Unified Midnight Slate & Brushed Brass UI chrome, open 75% title stage, peripheral reticle arcs & monumental Boss bar
 */
export class MosquitoGameEntry extends BaseGameEntry {
    private _vp!: StageViewport;
    private _layer!: Laya.Sprite;
    private readonly _atlas = new TextureAtlasManager();
    private readonly _model = new MosquitoNightModel();
    private readonly _sfx = new MosquitoAudio();
    private readonly _ui = new UiFeedbackState();
    private readonly _uiSfx = new UiMicroAudio();

    private _phase: 'title' | 'play' | 'perk' | 'pause' | 'result' = 'title';
    private _wonNight = false;
    private _titleEndlessSelected = false;
    private _pendingNextMode: 'campaign' | 'endless' = 'campaign';
    private _pendingNextNight = 1;
    private _time = 0;
    private _accum = 0;
    private _hitStop = 0;
    private _shake = 0;
    private _zoom = 1;
    private _modalAnim = 0;
    private _gradeStampPlayed = false;

    // Animated trailing delta bars for AAA gauge feel
    private _biteTrail = 0.15;
    private _focusTrail = 1.0;
    private _noiseTrail = 0;

    private _camX = 680;
    private _camY = 470;
    private _prevCamX = 680;
    private _prevCamY = 470;
    private _reticleX = W * 0.5;
    private _reticleY = H * 0.5;

    private _slapAnim = 0;
    private _slapCooldown = 0;
    private _slapBuffer = 0;
    private _headlineText = '';
    private _headlineColor = '#FACC15';
    private _headlineTimer = 0;
    private _biteFlash = 0;
    private _killReticleFlash = 0;
    private _nearestDx = 0;
    private _nearestDist = 9999;
    private _splats: SplatMark[] = [];
    private readonly _sparks: SparkDot[] = [];
    private _sparkCursor = 0;
    private readonly _impactRings: ImpactRing[] = [];
    private _ringCursor = 0;
    private readonly _ghostSouls: GhostSoul[] = [];
    private _soulCursor = 0;
    private readonly _chainBolts: ChainBoltFx[] = [];
    private _boltCursor = 0;

    private _keys = { up: false, down: false, left: false, right: false, shift: false };
    private _rightMouseDown = false;
    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _keyUpHandler!: (e: KeyboardEvent) => void;
    private _ctxMenuHandler!: (e: MouseEvent) => void;
    private _mouseDownWinHandler!: (e: MouseEvent) => void;
    private _mouseUpWinHandler!: (e: MouseEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._model.loadSave();
        this._sfx.muted = this._model.muted;
        this._uiSfx.muted = this._model.muted;

        this._vp = new StageViewport(this.root, '#090C18');
        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._layer.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._vp.content.addChild(this._layer);

        for (let i = 0; i < 120; i++) {
            this._sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, color: '#EF4444', size: 6, life: 0, maxLife: 0.4 });
        }
        for (let i = 0; i < 12; i++) {
            this._impactRings.push({ active: false, x: 0, y: 0, r: 10, maxR: 110, color: '#FACC15', life: 0, maxLife: 0.3 });
            this._ghostSouls.push({ active: false, x: 0, y: 0, vx: 0, life: 0, maxLife: 1.1, isQueen: false });
            this._chainBolts.push({ active: false, x1: 0, y1: 0, x2: 0, y2: 0, life: 0, maxLife: 0.26 });
        }

        this._model.startNight(0);
        this._modalAnim = 0;
        void this._atlas.preload(MOSQUITO_MANIFEST);
        this._applyUrlShowcaseIfRequested();

        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onUp);

        this._ctxMenuHandler = (e: MouseEvent) => e.preventDefault();
        this._mouseDownWinHandler = (e: MouseEvent) => {
            if (e.button === 2) this._rightMouseDown = true;
        };
        this._mouseUpWinHandler = (e: MouseEvent) => {
            if (e.button === 2) this._rightMouseDown = false;
        };

        this._keyDownHandler = (e: KeyboardEvent) => {
            if (e.code === 'KeyW' || e.code === 'ArrowUp') this._keys.up = true;
            if (e.code === 'KeyS' || e.code === 'ArrowDown') this._keys.down = true;
            if (e.code === 'KeyA' || e.code === 'ArrowLeft') this._keys.left = true;
            if (e.code === 'KeyD' || e.code === 'ArrowRight') this._keys.right = true;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._keys.shift = true;
            if (e.code === 'Space') {
                e.preventDefault();
                this._unlockAudio();
                if (this._phase === 'title') {
                    this._uiSfx.playClickPop(1.1);
                    if (this._titleEndlessSelected) this._beginEndlessNight(6, true);
                    else this._beginNight(this._model.nightIndex, true);
                } else if (this._phase === 'play') {
                    this._slapBuffer = MOSQ_SLAP_BUFFER_SEC;
                    this._ui.triggerPop('clap_btn', CLAP_CX, CLAP_CY, '#FACC15', 52);
                } else if (this._phase === 'result') {
                    this._uiSfx.playClickPop(1.1);
                    this._handleResultPrimary();
                }
            }
            if (this._phase === 'perk') {
                if (e.code === 'Digit1') this._choosePerk(0);
                if (e.code === 'Digit2') this._choosePerk(1);
                if (e.code === 'Digit3') this._choosePerk(2);
                return;
            }
            if (e.code === 'KeyQ' || e.code === 'Tab') {
                e.preventDefault();
                this._cycleWeapon();
            }
            if (e.code === 'Digit1') this._selectWeapon('hands', 0);
            if (e.code === 'Digit2') this._selectWeapon('book', 1);
            if (e.code === 'Digit3') this._selectWeapon('zapper', 2);
            if (e.code === 'Digit4' || e.code === 'KeyC') this._tryDeployCoil();
            if (e.code === 'KeyL') this._toggleLampAction();
            if (e.code === 'KeyF') this._toggleFanAction();
            if (e.code === 'KeyP' || e.code === 'Escape') {
                if (this._phase === 'play') this._setPhase('pause');
                else if (this._phase === 'pause') this._setPhase('play');
            }
        };
        this._keyUpHandler = (e: KeyboardEvent) => {
            if (e.code === 'KeyW' || e.code === 'ArrowUp') this._keys.up = false;
            if (e.code === 'KeyS' || e.code === 'ArrowDown') this._keys.down = false;
            if (e.code === 'KeyA' || e.code === 'ArrowLeft') this._keys.left = false;
            if (e.code === 'KeyD' || e.code === 'ArrowRight') this._keys.right = false;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._keys.shift = false;
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._keyDownHandler);
            window.addEventListener('keyup', this._keyUpHandler);
            window.addEventListener('contextmenu', this._ctxMenuHandler);
            window.addEventListener('mousedown', this._mouseDownWinHandler);
            window.addEventListener('mouseup', this._mouseUpWinHandler);
        }

        this.loop.register({ update: (dt: number) => this._onFrame(dt) });
    }

    private _applyUrlShowcaseIfRequested(): void {
        if (typeof window === 'undefined' || !window.location?.search) return;
        const params = new URLSearchParams(window.location.search);
        const mode = params.get('showcase');
        if (!mode) return;
        if (mode === 'play') {
            this._beginNight(0);
        } else if (mode === 'zapper') {
            this._model.highestUnlockedNight = 2;
            this._beginNight(2);
            this._model.weapon = 'zapper';
            this._model.fanOn = true;
            this._model.comboCount = 3;
            this._model.comboTimer = COMBO_WINDOW_SEC;
            this._model.feverTimer = 4.8;
            this._model.deployCoil(540, 460);
            const q = this._model.getActiveQueen();
            if (q) {
                q.x = 760;
                q.y = 350;
                q.hp = 3;
                q.state = 'perch';
            }
            this._spawnChainBolt(540, 420, 740, 355);
            this._spawnImpactRing(540, 420, '#38BDF8', 110);
        } else if (mode === 'boss') {
            this._model.highestUnlockedNight = 2;
            this._beginNight(2);
            this._model.weapon = 'book';
            const q = this._model.getActiveQueen();
            if (q) {
                q.x = 690;
                q.y = 350;
                q.hp = 2;
                q.state = 'dive';
                q.diveProgress = 0.52;
            }
        } else if (mode === 'result') {
            this._beginNight(0);
            this._model.killsThisNight = 4;
            this._model.maxComboThisNight = 3;
            this._model.counterKillsThisNight = 1;
            this._model.bitePercent = 12;
            this._wonNight = true;
            this._setPhase('result');
            this._modalAnim = 1;
        } else if (mode === 'endless') {
            this._beginEndlessNight(9, true);
            this._model.applyPerk('chain_surge');
            this._model.applyPerk('fever_spark');
            this._model.applyPerk('coil_nova');
            this._model.weapon = 'zapper';
            this._model.comboCount = 3;
            this._model.comboTimer = COMBO_WINDOW_SEC;
            this._model.feverTimer = 5.4;
            const q = this._model.getActiveQueen();
            if (q) {
                q.x = 760;
                q.y = 365;
                q.hp = 4;
                q.state = 'perch';
            }
        } else if (mode === 'endless_n15') {
            this._beginEndlessNight(15, true);
            this._model.applyPerk('chain_surge');
            this._model.applyPerk('chain_surge');
            this._model.applyPerk('fever_spark');
            this._model.applyPerk('coil_nova');
            this._model.applyPerk('iron_skin');
            this._model.weapon = 'zapper';
            const q = this._model.getActiveQueen();
            if (q) {
                q.x = 740;
                q.y = 355;
                q.hp = Math.max(2, Math.floor(q.maxHp * 0.4));
                q.state = 'dive';
                q.diveProgress = 0.52;
            }
        } else if (mode === 'perk') {
            this._beginEndlessNight(6, true);
            this._model.applyPerk('chain_surge');
            this._model.rollPerkDraft();
            this._pendingNextMode = 'endless';
            this._pendingNextNight = 7;
            this._setPhase('perk');
            this._modalAnim = 1;
        } else if (mode === 'title_endless') {
            this._model.highestUnlockedNight = 4;
            this._model.nightGrades = ['S', 'S', 'A', 'S', 'A'];
            this._model.bestEndlessNight = 11;
            this._model.totalKills = 86;
            this._titleEndlessSelected = true;
            this._setPhase('title');
            this._modalAnim = 1;
        }
    }

    protected override onStart(): void {
        this._render(1);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._keyDownHandler);
            window.removeEventListener('keyup', this._keyUpHandler);
            window.removeEventListener('contextmenu', this._ctxMenuHandler);
            window.removeEventListener('mousedown', this._mouseDownWinHandler);
            window.removeEventListener('mouseup', this._mouseUpWinHandler);
        }
        if (typeof document !== 'undefined' && document.body) document.body.style.cursor = 'default';
        this._sfx.dispose();
        this._vp?.dispose();
    }

    private _unlockAudio(): void {
        this._sfx.unlock();
        this._uiSfx.unlock();
    }

    private _setPhase(next: 'title' | 'play' | 'perk' | 'pause' | 'result'): void {
        this._phase = next;
        this._modalAnim = 0;
        this._gradeStampPlayed = false;
        this._ui.setPressed(null);
    }

    private _beginNight(idx: number, resetPerks = true): void {
        this._model.startNight(idx, Math.random, resetPerks);
        this._resetStageVisuals();
        this._setPhase('play');
    }

    private _beginEndlessNight(nightNum: number, resetRun = false): void {
        this._model.startEndlessNight(nightNum, resetRun);
        this._resetStageVisuals();
        this._setPhase('play');
    }

    private _resetStageVisuals(): void {
        this._camX = 680;
        this._camY = 470;
        this._prevCamX = this._camX;
        this._prevCamY = this._camY;
        this._biteTrail = this._model.bitePercent / 100;
        this._focusTrail = 1.0;
        this._noiseTrail = 0;
        this._slapAnim = 0;
        this._slapCooldown = 0;
        this._headlineTimer = 0;
        this._biteFlash = 0;
        this._killReticleFlash = 0;
        this._zoom = 1;
        this._splats = [];
        for (const r of this._impactRings) r.active = false;
        for (const s of this._ghostSouls) s.active = false;
        for (const b of this._chainBolts) b.active = false;
    }

    private _handleResultPrimary(): void {
        if (!this._wonNight) {
            if (this._model.endlessMode) this._beginEndlessNight(this._model.endlessNight, false);
            else this._beginNight(this._model.nightIndex, false);
            return;
        }
        // Won the night! Queue next stage (seamlessly entering Endless Night 6 after Night 5!) and open 3-Choice Sleep Perk Draft!
        if (this._model.endlessMode) {
            this._pendingNextMode = 'endless';
            this._pendingNextNight = this._model.endlessNight + 1;
        } else if (this._model.nightIndex >= NIGHT_SPECS.length - 1) {
            this._pendingNextMode = 'endless';
            this._pendingNextNight = 6;
        } else {
            this._pendingNextMode = 'campaign';
            this._pendingNextNight = this._model.nightIndex + 1;
        }
        this._model.rollPerkDraft();
        this._setPhase('perk');
    }

    private _choosePerk(slotIdx: number): void {
        const picks = this._model.pendingPerkDraft;
        if (!picks || slotIdx < 0 || slotIdx >= picks.length) return;
        const chosen = picks[slotIdx];
        this._model.applyPerk(chosen.id);
        const cx = W * 0.5 - 400 + slotIdx * 276 + 124;
        this._ui.triggerPop(`perk_${slotIdx}`, cx, 356, chosen.color, 64);
        this._uiSfx.playStarPop(2);
        this._spawnSparks(cx, 330, chosen.color, 24);
        if (this._pendingNextMode === 'endless') {
            this._beginEndlessNight(this._pendingNextNight, false);
        } else {
            this._beginNight(this._pendingNextNight, false);
        }
    }

    private _selectWeapon(w: SlapWeaponId, slotIdx: number): void {
        const sx = DOCK_X0 + slotIdx * (DOCK_SLOT_W + DOCK_GAP) + DOCK_SLOT_W * 0.5;
        const sy = DOCK_Y + DOCK_SLOT_H * 0.5;
        if (!this._model.isWeaponUnlocked(w)) {
            this._ui.triggerReject(`slot_${slotIdx}`);
            this._uiSfx.playReject();
            return;
        }
        this._model.weapon = w;
        this._ui.triggerPop(`slot_${slotIdx}`, sx, sy, '#FACC15', 44);
        this._uiSfx.playClickPop(1.0 + slotIdx * 0.12);
    }

    private _cycleWeapon(): void {
        if (this._model.weapon === 'hands') this._selectWeapon('book', 1);
        else if (this._model.weapon === 'book' && this._model.isWeaponUnlocked('zapper')) this._selectWeapon('zapper', 2);
        else this._selectWeapon('hands', 0);
    }

    private _toggleLampAction(): void {
        this._model.toggleLamp();
        this._ui.triggerPop('lamp_btn', LAMP_CX, LAMP_CY, '#FEF08A', 36);
        this._uiSfx.playClickPop(this._model.lampWarmOn ? 1.25 : 0.85);
    }

    private _toggleFanAction(): void {
        this._model.toggleFan();
        this._ui.triggerPop('fan_btn', FAN_CX, FAN_CY, '#67E8F9', 38);
        this._sfx.playFanToggle(this._model.fanOn);
    }

    private _tryDeployCoil(): void {
        const sx = DOCK_X0 + 3 * (DOCK_SLOT_W + DOCK_GAP) + DOCK_SLOT_W * 0.5;
        const sy = DOCK_Y + DOCK_SLOT_H * 0.5;
        if (this._phase !== 'play') return;
        const wx = this._camX - W * 0.5 + this._reticleX;
        const wy = this._camY - H * 0.5 + this._reticleY;
        if (this._model.deployCoil(wx, wy)) {
            this._ui.triggerPop('slot_3', sx, sy, '#4ADE80', 48);
            this._sfx.playCoilLight();
            this._spawnSparks(this._reticleX, this._reticleY, '#4ADE80', 18);
            this._spawnImpactRing(wx, wy, '#4ADE80', 120);
            this._headlineText = 'COIL LIT!';
            this._headlineColor = '#4ADE80';
            this._headlineTimer = 0.85;
        } else {
            this._ui.triggerReject('slot_3');
            this._uiSfx.playReject();
        }
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._phase === 'title') {
            for (let i = 0; i < NIGHT_SPECS.length; i++) {
                const bx = W * 0.5 - 304 + i * 102;
                if (VfxDraw.hitRect(px, py, bx, 514, 92, 62)) return `night_${i}`;
            }
            if (VfxDraw.hitRect(px, py, W * 0.5 - 304 + 5 * 102, 514, 92, 62)) return 'night_endless';
            if (VfxDraw.hitRect(px, py, W * 0.5 - 145, 594, 290, 66)) return 'play_btn';
            return null;
        }
        if (this._phase === 'perk') {
            const picks = this._model.pendingPerkDraft ?? [];
            for (let i = 0; i < picks.length; i++) {
                const cx = W * 0.5 - 400 + i * 276;
                if (VfxDraw.hitRect(px, py, cx, 204, 248, 304)) return `perk_${i}`;
            }
            return null;
        }
        if (this._phase === 'pause') {
            if (Math.hypot(px - (W * 0.5 - 104), py - (H * 0.5 + 16)) <= 38) return 'pause_resume';
            if (Math.hypot(px - W * 0.5, py - (H * 0.5 + 16)) <= 38) return 'pause_restart';
            if (Math.hypot(px - (W * 0.5 + 104), py - (H * 0.5 + 16)) <= 38) return 'pause_menu';
            return null;
        }
        if (this._phase === 'result') {
            if (VfxDraw.hitRect(px, py, W * 0.5 - 160, 468, 224, 68)) return 'res_primary';
            if (Math.hypot(px - (W * 0.5 + 114), py - 502) <= 34) return 'res_menu';
            return null;
        }

        // Play HUD interactive hit targets
        if (Math.hypot(px - SOUND_CX, py - SOUND_CY) <= 22) return 'sound_btn';
        if (Math.hypot(px - PAUSE_CX, py - PAUSE_CY) <= 22) return 'pause_btn';
        if (Math.hypot(px - LAMP_CX, py - LAMP_CY) <= 22) return 'lamp_btn';
        if (Math.hypot(px - FAN_CX, py - FAN_CY) <= 22) return 'fan_btn';
        for (let i = 0; i < 4; i++) {
            const sx = DOCK_X0 + i * (DOCK_SLOT_W + DOCK_GAP);
            if (VfxDraw.hitRect(px, py, sx, DOCK_Y, DOCK_SLOT_W, DOCK_SLOT_H)) return `slot_${i}`;
        }
        if (Math.hypot(px - CLAP_CX, py - CLAP_CY) <= 40) return 'clap_btn';
        const activePerks = this._model.getActivePerks();
        for (let i = 0; i < activePerks.length; i++) {
            if (Math.hypot(px - (34 + i * 34), py - 102) <= 16) return `hud_perk_${i}`;
        }
        return null;
    }

    private _onMove(): void {
        const pt = this._vp.getPointerVirtual();
        this._reticleX = Math.max(36, Math.min(W - 36, pt.x));
        this._reticleY = Math.max(36, Math.min(H - 36, pt.y));
        const hit = this._hitTestUi(pt.x, pt.y);
        if (this._ui.setHover(hit)) {
            this._uiSfx.playHoverTick();
        }
    }

    private _onUp(): void {
        this._ui.setPressed(null);
    }

    private _onDown(e: Laya.Event): void {
        if ((e.nativeEvent as MouseEvent | undefined)?.button === 2) return;

        this._unlockAudio();
        const pt = this._vp.getPointerVirtual();
        this._reticleX = pt.x;
        this._reticleY = pt.y;
        const hit = this._hitTestUi(pt.x, pt.y);
        this._ui.setPressed(hit);

        if (this._phase === 'title') {
            if (hit === 'night_endless') {
                this._titleEndlessSelected = true;
                this._ui.triggerPop('night_endless', pt.x, pt.y, '#C084FC', 46);
                this._uiSfx.playClickPop(1.22);
                return;
            }
            if (hit && hit.startsWith('night_')) {
                const idx = parseInt(hit.slice(6), 10);
                if (idx <= this._model.highestUnlockedNight) {
                    this._titleEndlessSelected = false;
                    this._model.nightIndex = idx;
                    this._ui.triggerPop(hit, pt.x, pt.y, '#FACC15', 44);
                    this._uiSfx.playClickPop(1.1);
                } else {
                    this._ui.triggerReject(hit);
                    this._uiSfx.playReject();
                }
                return;
            }
            if (hit === 'play_btn') {
                this._ui.triggerPop('play_btn', pt.x, pt.y, this._titleEndlessSelected ? '#C084FC' : '#FACC15', 60);
                this._uiSfx.playClickPop(1.18);
                if (this._titleEndlessSelected) this._beginEndlessNight(6, true);
                else this._beginNight(this._model.nightIndex, true);
            }
            return;
        }
        if (this._phase === 'perk') {
            if (hit && hit.startsWith('perk_')) {
                const idx = parseInt(hit.slice(5), 10);
                this._choosePerk(idx);
            }
            return;
        }
        if (this._phase === 'pause') {
            if (hit === 'pause_resume' || !hit) {
                this._uiSfx.playClickPop(1.1);
                this._setPhase('play');
            } else if (hit === 'pause_restart') {
                this._uiSfx.playClickPop(0.95);
                if (this._model.endlessMode) this._beginEndlessNight(this._model.endlessNight, false);
                else this._beginNight(this._model.nightIndex, false);
            } else if (hit === 'pause_menu') {
                this._uiSfx.playClickPop(0.85);
                this._setPhase('title');
            }
            return;
        }
        if (this._phase === 'result') {
            if (hit === 'res_primary') {
                this._uiSfx.playClickPop(1.15);
                this._handleResultPrimary();
            } else if (hit === 'res_menu') {
                this._uiSfx.playClickPop(0.9);
                this._setPhase('title');
            }
            return;
        }

        // Play HUD clicks
        if (hit === 'sound_btn') {
            this._model.muted = !this._model.muted;
            this._sfx.muted = this._model.muted;
            this._uiSfx.muted = this._model.muted;
            this._model.saveProgress();
            this._ui.triggerPop('sound_btn', SOUND_CX, SOUND_CY, '#38BDF8', 36);
            if (!this._model.muted) this._uiSfx.playClickPop(1.2);
            return;
        }
        if (hit === 'pause_btn') {
            this._ui.triggerPop('pause_btn', PAUSE_CX, PAUSE_CY, '#FACC15', 36);
            this._uiSfx.playClickPop(0.9);
            this._setPhase('pause');
            return;
        }
        if (hit === 'lamp_btn') {
            this._toggleLampAction();
            return;
        }
        if (hit === 'fan_btn') {
            this._toggleFanAction();
            return;
        }
        if (hit === 'slot_0') {
            this._selectWeapon('hands', 0);
            return;
        }
        if (hit === 'slot_1') {
            this._selectWeapon('book', 1);
            return;
        }
        if (hit === 'slot_2') {
            this._selectWeapon('zapper', 2);
            return;
        }
        if (hit === 'slot_3') {
            this._tryDeployCoil();
            return;
        }
        if (hit === 'clap_btn') {
            this._ui.triggerPop('clap_btn', CLAP_CX, CLAP_CY, '#FACC15', 52);
            this._slapBuffer = MOSQ_SLAP_BUFFER_SEC;
            return;
        }

        // Lamp Lure Clickable In-World Switches (Study Desk Lamp OR Dining Wall Switch!)
        const ox = W * 0.5 - this._camX;
        const oy = H * 0.5 - this._camY;
        if (
            Math.hypot(pt.x - (STUDY_LAMP_X + ox), pt.y - (STUDY_LAMP_Y + oy)) < 60 ||
            Math.hypot(pt.x - (1955 + ox), pt.y - (460 + oy)) < 46
        ) {
            this._toggleLampAction();
            this._spawnSparks(pt.x, pt.y, '#FEF08A', 12);
            return;
        }

        this._slapBuffer = MOSQ_SLAP_BUFFER_SEC;
        this._ui.triggerPop('clap_btn', pt.x, pt.y, '#FFFFFF', 36);
    }

    private _onFrame(rawDt: number): void {
        const dt = Math.min(MOSQ_MAX_FRAME_DT, Math.max(0, rawDt));
        this._accum += dt;
        let steps = 0;
        while (this._accum >= MOSQ_FIXED_DT && steps < 4) {
            this._stepFixed(MOSQ_FIXED_DT);
            this._accum -= MOSQ_FIXED_DT;
            steps++;
        }
        if (steps === 4 && this._accum > MOSQ_FIXED_DT) this._accum = 0;
        this._render(this._accum / MOSQ_FIXED_DT);
    }

    private _stepFixed(dt: number): void {
        this._time += dt;
        this._ui.update(dt);
        if (this._phase !== 'play') {
            this._modalAnim = Math.min(1, this._modalAnim + dt * 3.4);
            if (this._phase === 'result' && this._modalAnim > 0.55 && !this._gradeStampPlayed) {
                this._gradeStampPlayed = true;
                this._uiSfx.playStarPop(this._wonNight ? 2 : 0);
                this._shake = 6;
            }
        }

        // Smooth trailing gauges
        const biteTarget = this._model.bitePercent / 100;
        this._biteTrail += (biteTarget - this._biteTrail) * Math.min(1, dt * (biteTarget > this._biteTrail ? 14 : 3.5));
        const focusTarget = this._model.focusEnergy / 100;
        this._focusTrail += (focusTarget - this._focusTrail) * Math.min(1, dt * 4.5);
        const noiseTarget = this._model.noisePercent / 100;
        this._noiseTrail += (noiseTarget - this._noiseTrail) * Math.min(1, dt * 4.0);

        this._prevCamX = this._camX;
        this._prevCamY = this._camY;

        const targetZoom = this._model.focusing ? 1.075 : 1.0;
        this._zoom += (targetZoom - this._zoom) * Math.min(1, dt * 8);

        if (this._shake > 0.1) {
            this._shake = Math.max(0, this._shake - dt * 42);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        if (this._slapBuffer > 0) this._slapBuffer = Math.max(0, this._slapBuffer - dt);
        if (this._slapCooldown > 0) this._slapCooldown = Math.max(0, this._slapCooldown - dt);
        if (this._slapAnim > 0) this._slapAnim = Math.max(0, this._slapAnim - dt * 4.6);
        if (this._headlineTimer > 0) this._headlineTimer = Math.max(0, this._headlineTimer - dt);
        if (this._biteFlash > 0) this._biteFlash = Math.max(0, this._biteFlash - dt * 2.4);
        if (this._killReticleFlash > 0) this._killReticleFlash = Math.max(0, this._killReticleFlash - dt * 3.8);

        for (const sp of this._sparks) {
            if (!sp.active) continue;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy += 280 * dt;
            sp.life -= dt;
            if (sp.life <= 0) sp.active = false;
        }
        for (const r of this._impactRings) {
            if (!r.active) continue;
            r.life -= dt;
            if (r.life <= 0) r.active = false;
            else r.r = 12 + (r.maxR - 12) * (1 - r.life / r.maxLife);
        }
        for (const s of this._ghostSouls) {
            if (!s.active) continue;
            s.life -= dt;
            s.y -= 54 * dt;
            s.x += (s.vx + Math.sin(this._time * 6 + s.y * 0.04) * 26) * dt;
            if (s.life <= 0) s.active = false;
        }
        for (const b of this._chainBolts) {
            if (!b.active) continue;
            b.life -= dt;
            if (b.life <= 0) b.active = false;
        }

        // Gentle atmospheric title-stage camera sway & lazy mosquito flutter!
        if (this._phase === 'title') {
            this._camX = 690 + Math.sin(this._time * 0.32) * 44;
            this._camY = 468 + Math.cos(this._time * 0.25) * 14;
            for (const m of this._model.mosquitoes) {
                if (!m.alive) continue;
                m.wingPhase += dt * 28;
            }
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            return;
        }

        if (this._phase !== 'play') {
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
            return;
        }

        if (this._hitStop > 0) {
            this._hitStop = Math.max(0, this._hitStop - dt);
            return;
        }

        const normX = (this._reticleX / W - 0.5) * 2;
        const normY = (this._reticleY / H - 0.5) * 2;
        const keyX = (this._keys.right ? 1 : 0) - (this._keys.left ? 1 : 0);
        const keyY = (this._keys.down ? 1 : 0) - (this._keys.up ? 1 : 0);

        const targetCamX = Math.max(W * 0.5, Math.min(MOSQ_WORLD_W - W * 0.5, this._camX + (keyX * 620 + (Math.abs(normX) > 0.24 ? normX * 460 : 0)) * dt));
        const targetCamY = Math.max(H * 0.5, Math.min(MOSQ_WORLD_H - H * 0.5, this._camY + (keyY * 420 + (Math.abs(normY) > 0.28 ? normY * 260 : 0)) * dt));
        this._camX += (targetCamX - this._camX) * Math.min(1, dt * 11);
        this._camY += (targetCamY - this._camY) * Math.min(1, dt * 11);

        const aimWorldX = this._camX - W * 0.5 + this._reticleX;
        const aimWorldY = this._camY - H * 0.5 + this._reticleY;

        if (this._slapBuffer > 0 && this._slapCooldown <= 0 && this._model.handStunTimer <= 0) {
            this._slapBuffer = 0;
            const w = SLAP_WEAPONS[this._model.weapon];
            this._slapCooldown = w.cooldown;
            this._slapAnim = 1.0;

            const res = this._model.performSlap(aimWorldX, aimWorldY);
            this._sfx.playSlap(this._model.weapon, res.hits.length > 0, res.comboAfter, res.counterKill, res.chainArcs.length > 0);
            this._shake = res.counterKill ? 12 : res.kills.length > 0 ? 9 : res.prickedCactus ? 8 : this._model.weapon === 'book' ? 6 : 3;

            const ringCol =
                this._model.weapon === 'zapper'
                    ? '#38BDF8'
                    : this._model.feverTimer > 0
                      ? '#FACC15'
                      : this._model.weapon === 'book'
                        ? '#FDE047'
                        : '#FFFFFF';
            this._spawnImpactRing(aimWorldX, aimWorldY, ringCol, w.radius * (this._model.feverTimer > 0 ? 1.5 : 1.15));

            for (const arc of res.chainArcs) {
                this._spawnChainBolt(arc.x1, arc.y1, arc.x2, arc.y2);
            }

            if (res.prickedCactus) {
                this._spawnSparks(this._reticleX, this._reticleY, '#22C55E', 18);
                this._sfx.playBite();
            } else if (res.kills.length > 0) {
                this._hitStop = res.counterKill ? MOSQ_HITSTOP_COUNTER_SEC : MOSQ_HITSTOP_KILL_SEC;
                this._zoom = res.counterKill ? 1.09 : 1.05;
                this._killReticleFlash = 1.0;
                for (const k of res.kills) {
                    this._splats.push({ x: k.x, y: k.y, seed: k.id * 17.3 });
                    this._spawnGhostSoul(k.x, k.y, k.kind === 'queen');
                    this._spawnSparks(
                        this._reticleX,
                        this._reticleY,
                        res.counterKill ? '#FDE047' : this._model.weapon === 'zapper' ? '#38BDF8' : '#EF4444',
                        res.counterKill ? 26 : 20
                    );
                }
            } else {
                this._spawnSparks(this._reticleX, this._reticleY, '#FEF08A', 8);
            }

            if (res.headline) {
                this._headlineText = res.headline;
                this._headlineColor = res.counterKill || res.chainArcs.length > 0
                    ? '#38BDF8'
                    : res.silentKill
                      ? '#86EFAC'
                      : res.prickedCactus
                        ? '#4ADE80'
                        : '#FACC15';
                this._headlineTimer = 1.05;
            }
        }

        const wantsFocus = this._keys.shift || this._rightMouseDown;
        const step = this._model.step(dt, aimWorldX, aimWorldY, wantsFocus);
        this._nearestDist = step.nearestDist;
        this._nearestDx = step.nearestDx;
        this._sfx.updateBuzz(true, step.nearestDist, step.nearestDx, this._time, this._model.focusing);

        if (step.coilNovaBurst) {
            this._shake = 10;
            this._sfx.playCoilLight();
            this._spawnImpactRing(this._model.coil.x, this._model.coil.y, '#4ADE80', 460);
            this._headlineText = 'COIL NOVA!!';
            this._headlineColor = '#4ADE80';
            this._headlineTimer = 1.05;
        }
        if (step.reinforcementsSpawned > 0) {
            this._shake = 8;
            this._sfx.playBite();
            this._headlineText = `援军来袭 +${step.reinforcementsSpawned}!!`;
            this._headlineColor = '#F43F5E';
            this._headlineTimer = 1.15;
        }
        if (step.bitten) {
            this._biteFlash = 1.0;
            this._shake = 8;
            this._sfx.playBite();
            if (step.gutsTriggered) {
                this._headlineText = 'LAST STAND!';
                this._headlineColor = '#FCA5A5';
                this._headlineTimer = 1.0;
            }
        }
        if (step.won || step.lost) {
            this._wonNight = step.won;
            this._setPhase('result');
            this._sfx.updateBuzz(false, 9999, 0, this._time, false);
        }
    }

    private _spawnImpactRing(wx: number, wy: number, color: string, maxR: number): void {
        const r = this._impactRings[this._ringCursor];
        this._ringCursor = (this._ringCursor + 1) % this._impactRings.length;
        r.active = true;
        r.x = wx;
        r.y = wy;
        r.r = 12;
        r.maxR = maxR;
        r.color = color;
        r.maxLife = 0.28;
        r.life = 0.28;
    }

    private _spawnGhostSoul(wx: number, wy: number, isQueen: boolean): void {
        const s = this._ghostSouls[this._soulCursor];
        this._soulCursor = (this._soulCursor + 1) % this._ghostSouls.length;
        s.active = true;
        s.x = wx;
        s.y = wy;
        s.vx = (Math.random() - 0.5) * 24;
        s.maxLife = isQueen ? 1.5 : 1.05;
        s.life = s.maxLife;
        s.isQueen = isQueen;
    }

    private _spawnChainBolt(x1: number, y1: number, x2: number, y2: number): void {
        const b = this._chainBolts[this._boltCursor];
        this._boltCursor = (this._boltCursor + 1) % this._chainBolts.length;
        b.active = true;
        b.x1 = x1;
        b.y1 = y1;
        b.x2 = x2;
        b.y2 = y2;
        b.maxLife = 0.28;
        b.life = 0.28;
    }

    private _spawnSparks(sx: number, sy: number, color: string, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd = 100 + Math.random() * 260;
            p.active = true;
            p.x = sx;
            p.y = sy;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - 70;
            p.color = color;
            p.size = 4 + Math.random() * 5.5;
            p.maxLife = 0.25 + Math.random() * 0.26;
            p.life = p.maxLife;
        }
    }

    // ==================== Atmospheric Midnight Cel-Shaded World + Commercial Brass UI ====================

    private _render(alpha: number): void {
        const g = this._layer.graphics;
        g.clear();

        const cx = this._prevCamX + (this._camX - this._prevCamX) * alpha;
        const cy = this._prevCamY + (this._camY - this._prevCamY) * alpha;
        const ox = W * 0.5 - cx;
        const oy = H * 0.5 - cy;

        const zoomed = Math.abs(this._zoom - 1) > 0.002;
        if (zoomed) {
            g.save();
            g.translate(W * 0.5 * (1 - this._zoom), H * 0.5 * (1 - this._zoom));
            g.scale(this._zoom, this._zoom);
        }

        // 1. Two-Room Midnight Panorama + Volumetric Moonlight, Fixture-Aligned Lamp Cones & Dust Motes
        this._draw3DCelRooms(g, ox, oy);

        // 2. Deployed Mosquito Coil with Emerald Smoke Plumes & Radial Countdown Ring
        if (this._model.coil.active) {
            const cl = this._model.coil;
            const sx = cl.x + ox;
            const sy = cl.y + oy;
            VfxDraw.withAlpha(g, 0.14, () => g.drawCircle(sx, sy, cl.radius, '#4ADE80'));
            const ringFrac = (this._time * 0.55) % 1;
            VfxDraw.withAlpha(g, (1 - ringFrac) * 0.52, () => {
                g.drawCircle(sx, sy, cl.radius * (0.25 + ringFrac * 0.75), undefined, '#86EFAC', 2.4);
            });
            // Rising gentle emerald incense wisps
            for (let k = 0; k < 4; k++) {
                const ph = (this._time * 0.65 + k * 0.25) % 1;
                const wx = sx + Math.sin(ph * 6.2 + k) * 18;
                const wy = sy - 16 - ph * 68;
                VfxDraw.withAlpha(g, (1 - ph) * 0.48, () => g.drawCircle(wx, wy, 5 + ph * 9, '#86EFAC'));
            }
            g.drawPoly(0, 0, octaPoly(sx, sy, 28), '#072A18', '#4ADE80', 2.2);
            const remainDeg = -90 + (cl.life / cl.maxLife) * 360;
            VfxDraw.withAlpha(g, 0.36, () => g.drawPie(sx, sy, 24, -90, remainDeg, '#4ADE80'));
            UiIcons.drawCoil(g, sx, sy, 16, true);
        }

        // 3. Organic Crimson Splats, Impact Shockwaves, Chain Lightning, Mosquitoes & Rising Ghost Souls
        for (const s of this._splats) {
            const sx = s.x + ox;
            const sy = s.y + oy;
            VfxDraw.withAlpha(g, 0.76, () => {
                g.drawCircle(sx, sy, 7.5, '#B91C1C', '#450A0A', 1.4);
                for (let k = 0; k < 5; k++) {
                    const a = s.seed + k * 1.25;
                    const dist = 7 + ((s.seed * (k + 1)) % 8);
                    g.drawCircle(sx + Math.cos(a) * dist, sy + Math.sin(a) * dist, 2.2 + (k % 2) * 1.4, '#DC2626');
                }
            });
        }
        for (const r of this._impactRings) {
            if (!r.active) continue;
            const p = r.life / r.maxLife;
            VfxDraw.withAlpha(g, p * 0.72, () => {
                g.drawCircle(r.x + ox, r.y + oy, r.r, undefined, r.color, 3.2 * p + 1);
            });
        }
        for (const m of this._model.mosquitoes) {
            if (!m.alive) continue;
            this._drawTripoMosquito(g, m, ox, oy);
        }
        for (const b of this._chainBolts) {
            if (!b.active) continue;
            VfxDraw.withAlpha(g, b.life / b.maxLife, () => {
                VfxDraw.drawLightning(
                    g,
                    b.x1 + ox,
                    b.y1 + oy,
                    b.x2 + ox,
                    b.y2 + oy,
                    '#38BDF8',
                    '#ECFEFF',
                    7,
                    18,
                    Math.floor(this._time * 40),
                    4.2
                );
            });
        }
        for (const gs of this._ghostSouls) {
            if (!gs.active) continue;
            const p = gs.life / gs.maxLife;
            const sx = gs.x + ox;
            const sy = gs.y + oy;
            VfxDraw.withAlpha(g, Math.min(1, p * 1.6) * 0.85, () => {
                const rad = gs.isQueen ? 15 : 8.5;
                g.drawCircle(sx, sy, rad, '#F8FAFC', '#94A3B8', 1.4);
                g.drawCircle(sx - rad * 0.35, sy - 1, 1.8, '#0F172A');
                g.drawCircle(sx + rad * 0.35, sy - 1, 1.8, '#0F172A');
                // Tiny golden angel halo floating overhead!
                g.drawCircle(sx, sy - rad - 5, rad * 0.65, undefined, '#FDE047', 2.0);
            });
        }

        // 4. Atmospheric Dimming / Dual Night Mutator Rim / Focus Bullet-Time / Fever Gold Rim / Bite Pulse
        const blackout = this._model.hasMutator('blackout');
        if (!this._model.lampWarmOn || blackout) {
            VfxDraw.withAlpha(g, blackout ? 0.42 : 0.28, () => g.drawRect(0, 0, W, H, '#060A18'));
        }
        if (this._model.hasMutator('blood_moon') && this._phase === 'play') {
            VfxDraw.withAlpha(g, 0.1 + Math.sin(this._time * 3) * 0.03, () => {
                g.drawRect(0, 0, W, 12, '#BE123C');
                g.drawRect(0, H - 12, W, 12, '#BE123C');
            });
        }
        if (this._model.focusing && this._phase === 'play') {
            VfxDraw.withAlpha(g, 0.14, () => g.drawRect(0, 0, W, H, '#0369A1'));
            for (let k = 0; k < 3; k++) {
                const t = 14 + k * 18;
                VfxDraw.withAlpha(g, 0.24 - k * 0.07, () => {
                    g.drawRect(0, 0, t, H, '#38BDF8');
                    g.drawRect(W - t, 0, t, H, '#38BDF8');
                });
            }
        }
        if (this._model.feverTimer > 0 && this._phase === 'play') {
            const fa = 0.12 + Math.sin(this._time * 10) * 0.05;
            VfxDraw.withAlpha(g, fa, () => {
                g.drawRect(0, 0, W, 14, '#FACC15');
                g.drawRect(0, H - 14, W, 14, '#FACC15');
                g.drawRect(0, 0, 14, H, '#FACC15');
                g.drawRect(W - 14, 0, 14, H, '#FACC15');
            });
        }
        if (this._biteFlash > 0.01 && this._phase === 'play') {
            for (let k = 0; k < 3; k++) {
                const band = 12 + k * 14;
                VfxDraw.withAlpha(g, this._biteFlash * (0.32 - k * 0.09), () => {
                    g.drawRect(0, 0, band, H, '#EF4444');
                    g.drawRect(W - band, 0, band, H, '#EF4444');
                    g.drawRect(0, 0, W, band * 0.65, '#EF4444');
                    g.drawRect(0, H - band * 0.65, W, band * 0.65, '#EF4444');
                });
            }
        }

        // 5. First-Person Cartoon Hands / Book / Electric Zapper (ONLY in play/pause, NEVER cluttering Title!)
        if (this._phase !== 'title') {
            this._drawFirstPersonWeapon(g);
        }

        // 6. Sparks & Punchy Comic Impact Headline Stamp
        for (const p of this._sparks) {
            if (!p.active) continue;
            VfxDraw.withAlpha(g, p.life / p.maxLife, () => {
                g.drawCircle(p.x, p.y, p.size, p.color, '#14110F', 1.2);
            });
        }
        if (this._headlineTimer > 0 && this._phase === 'play') {
            const t = Math.min(1, (1.05 - this._headlineTimer) * 7.2);
            const pop = easeOutBack(t);
            VfxDraw.withAlpha(g, Math.min(1, this._headlineTimer * 2.4), () => {
                VfxDraw.drawText(
                    g,
                    this._headlineText,
                    W * 0.5,
                    H * 0.44,
                    `bold ${Math.round(52 * pop)}px PingFang SC`,
                    this._headlineColor,
                    '#0C0F1C',
                    5.5
                );
            });
        }

        if (zoomed) g.restore();

        // 7. Clean Phase Separation: NEVER bleed combat HUD behind the Title stage!
        if (this._phase === 'title') {
            this._drawTitleOverlay(g);
        } else {
            this._drawHud(g);
            if (this._phase === 'perk') this._drawPerkDraftOverlay(g);
            else if (this._phase === 'pause') this._drawPauseOverlay(g);
            else if (this._phase === 'result') this._drawResultOverlay(g);
        }

        // 8. Global Touch Ripple Layer
        this._ui.drawRipples(g);
    }

    private _draw3DCelRooms(g: Laya.Graphics, ox: number, oy: number): void {
        g.drawRect(0, 0, W, H, '#0E1222');
        const studyTex = this._atlas.get('room_study');
        const diningTex = this._atlas.get('room_dining');
        const roomW = 1040;
        const roomH = MOSQ_WORLD_H;

        if (studyTex && diningTex) {
            g.drawTexture(studyTex, ox, oy, roomW + 20, roomH);
            g.drawTexture(diningTex, ox + roomW - 20, oy, MOSQ_WORLD_W - roomW + 40, roomH);
            g.drawRect(ox + roomW - 14, oy, 28, roomH, '#251D20', '#0E0C12', 3.5);

            // Volumetric Diagonal Moonlight Shafts streaming through the Study Window (supports Dual Mutators!)
            const wx0 = 515 + ox;
            const wy0 = 125 + oy;
            const isBlood = this._model.hasMutator('blood_moon');
            const stormFlash =
                this._model.hasMutator('thunderstorm') &&
                (Math.sin(this._time * 2.1) > 0.94 || Math.sin(this._time * 5.7) > 0.985);
            const shaftOuter = stormFlash ? '#E0F2FE' : isBlood ? '#F43F5E' : '#BAE6FD';
            const shaftInner = stormFlash ? '#FFFFFF' : isBlood ? '#FDA4AF' : '#E0F2FE';
            VfxDraw.withAlpha(g, stormFlash ? 0.28 : isBlood ? 0.16 : 0.085, () => {
                g.drawPoly(0, 0, [wx0, wy0, wx0 + 365, wy0 + 18, wx0 + 195, wy0 + 700, wx0 - 170, wy0 + 680], shaftOuter);
            });
            VfxDraw.withAlpha(g, stormFlash ? 0.22 : isBlood ? 0.11 : 0.06, () => {
                g.drawPoly(0, 0, [wx0 + 70, wy0 + 10, wx0 + 280, wy0 + 20, wx0 + 110, wy0 + 660, wx0 - 80, wy0 + 640], shaftInner);
            });

            // Fixture-Aligned Volumetric Warm Lamp Light Cone (brighter spotlight during Blackout!)
            const lx = (this._model.lampWarmOn ? STUDY_LAMP_X : DINING_LAMP_X) + ox;
            const ly = (this._model.lampWarmOn ? STUDY_LAMP_Y : DINING_LAMP_Y) + oy;
            const flicker = Math.sin(this._time * 3.8) * 10;
            const isBlackout = this._model.hasMutator('blackout');
            VfxDraw.withAlpha(g, isBlackout ? 0.22 : 0.14, () => {
                g.drawPoly(0, 0, [lx - 38, ly - 10, lx + 38, ly - 10, lx + 170, ly + 290, lx - 170, ly + 290], '#FEF08A');
            });
            VfxDraw.drawGlowCircle(g, lx, ly + 10, (isBlackout ? 180 : 150) + flicker, '#FDE68A', isBlackout ? 0.34 : 0.24);
            VfxDraw.drawGlowCircle(g, lx, ly + 6, 72 + flicker * 0.4, '#FFFBEB', isBlackout ? 0.28 : 0.2);

            // Subtle Floating Brass Bulb Indicator cleanly above active lamp fixture
            if (this._phase === 'play') {
                const bob = Math.sin(this._time * 3.2) * 3.5;
                VfxDraw.withAlpha(g, 0.88, () => {
                    g.drawPoly(0, 0, octaPoly(lx, ly - 48 + bob, 16), UI_SLATE_BG, UI_BRASS, 1.8);
                    UiIcons.drawBulb(g, lx, ly - 48 + bob, 9.5, true);
                });
            }

            // Drifting Warm Midnight Dust Motes shimmering lazily in lamp & moonlight
            for (let i = 0; i < 24; i++) {
                const seed = i * 137.5;
                const mx = ((seed * 17 + this._time * (this._model.fanOn ? 62 : 9 + (i % 5) * 2.5)) % (MOSQ_WORLD_W - 120)) + 60 + ox;
                const my = ((seed * 29 + Math.sin(this._time * 0.9 + i) * 36) % (MOSQ_WORLD_H - 180)) + 90 + oy;
                if (mx < -10 || mx > W + 10 || my < -10 || my > H + 10) continue;
                const twinkle = 0.22 + 0.35 * (0.5 + 0.5 * Math.sin(this._time * 2.4 + i));
                const nearLamp = Math.hypot(mx - lx, my - ly) < 250;
                VfxDraw.withAlpha(g, nearLamp ? twinkle * 1.45 : twinkle * 0.7, () => {
                    g.drawCircle(mx, my, nearLamp ? 2.4 : 1.7, nearLamp ? '#FEF08A' : '#BAE6FD');
                });
            }

            // Animated Ceiling Fan Breeze Ribbons across room when Fan [F] is active!
            if (this._model.fanOn) {
                for (let k = 0; k < 6; k++) {
                    const bx = (((this._time * 260 + k * 240) % (W + 240)) - 120);
                    const by = 180 + k * 78 + Math.sin(this._time * 4 + k) * 14;
                    VfxDraw.withAlpha(g, 0.22, () => {
                        g.drawLines(0, 0, [bx, by, bx + 48, by + 6, bx + 102, by - 4], '#67E8F9', 2.2);
                    });
                }
            }

            // Contextual Cactus Thorn Warning Ring ONLY when bare-hand aiming near cactus!
            const cx = CACTUS_WORLD_X + ox;
            const cy = CACTUS_WORLD_Y + oy;
            if (this._phase === 'play' && this._model.weapon === 'hands' && Math.hypot(this._reticleX - cx, this._reticleY - cy) < 120) {
                const pulse = 0.55 + Math.sin(this._time * 12) * 0.35;
                VfxDraw.withAlpha(g, pulse, () => {
                    UiKit.drawCornerBrackets(g, cx - 38, cy - 38, 76, 76, 12, '#4ADE80', 2.4);
                    VfxDraw.drawText(g, '!', cx, cy - 58, 'bold 24px PingFang SC', '#4ADE80', '#052E16', 3);
                });
            }

            // Dining wall light switch
            g.drawPath(ox + 1940, oy + 436, roundRectPath(30, 48, 6), { fillStyle: '#F8FAFC' }, { strokeStyle: '#14110F', lineWidth: 2.5 });
            g.drawPath(ox + 1949, oy + (this._model.lampWarmOn ? 445 : 464), roundRectPath(12, 15, 3), { fillStyle: '#FACC15' }, { strokeStyle: '#14110F', lineWidth: 1.5 });
        } else {
            g.drawRect(ox, oy, roomW, roomH, '#7A4A28');
            g.drawRect(ox + roomW, oy, MOSQ_WORLD_W - roomW, roomH, '#1E2340');
        }
    }

    private _drawTripoMosquito(g: Laya.Graphics, m: MosquitoEntity, ox: number, oy: number): void {
        const sx = m.x + ox;
        const sy = m.y + oy;
        if (sx < -95 || sx > W + 95 || sy < -95 || sy > H + 95) return;

        const isQueen = m.kind === 'queen';
        const isArmor = m.kind === 'armored';
        const isSwift = m.kind === 'swift' || m.kind === 'gnat';
        const queenPhase2 = isQueen && m.hp <= Math.max(2, Math.floor(m.maxHp * 0.45));
        const size = isQueen ? 160 : isArmor ? 104 : isSwift ? 72 : 84;

        // Grounded wall contact shadow when perched (subtle, natural offset shadow!)
        if (m.state === 'perch') {
            VfxDraw.withAlpha(g, 0.24, () => {
                g.drawCircle(sx + 5, sy + 12, isQueen ? 24 : 10, '#090B14');
            });
            // Subtle Silent-Kill precision corner ticks when holding bare hands!
            if (this._phase === 'play') {
                const tickCol = this._model.weapon === 'hands' ? '#4ADE80' : '#FACC15';
                const rBox = isQueen ? 52 : 28;
                VfxDraw.withAlpha(g, 0.72 + Math.sin(this._time * 8) * 0.2, () => {
                    UiKit.drawCornerBrackets(g, sx - rBox, sy - rBox, rBox * 2, rBox * 2, 9, tickCol, 1.8);
                });
            }
        } else if (m.state === 'dive') {
            // Crisp expanding Counter-Slap Lock-On Telegraph!
            const readyCounter = m.diveProgress >= 0.32;
            const ringR = (isQueen ? 58 : 34) + (1 - m.diveProgress) * 28;
            VfxDraw.withAlpha(g, 0.22 + m.diveProgress * 0.34, () => {
                g.drawCircle(sx, sy, ringR, readyCounter ? '#38BDF8' : '#EF4444');
            });
            const col = readyCounter ? '#67E8F9' : '#FCA5A5';
            g.drawCircle(sx, sy, isQueen ? 58 : 34, undefined, col, 2.8);
            if (readyCounter) {
                const b = isQueen ? 46 : 26;
                UiKit.drawCornerBrackets(g, sx - b, sy - b, b * 2, b * 2, 10, '#FEF08A', 2.4);
            }
        } else if (m.state === 'stunned') {
            VfxDraw.withAlpha(g, 0.26, () => g.drawCircle(sx, sy, isQueen ? 56 : 32, '#38BDF8'));
        } else {
            // Subtle concentric sonic buzz wave ripple (replaces flat solid yellow disc!)
            const waveR = 24 + ((this._time * 66 + m.id * 11) % 26);
            VfxDraw.withAlpha(g, Math.max(0, 0.34 - (waveR - 24) * 0.012), () => {
                g.drawCircle(sx, sy, waveR, undefined, queenPhase2 ? '#FB7185' : '#FEF08A', 1.6);
            });
        }

        if (isQueen) {
            VfxDraw.drawGlowCircle(g, sx, sy, queenPhase2 ? 92 : 76, queenPhase2 ? '#EF4444' : '#F43F5E', queenPhase2 ? 0.44 : 0.3);
        }

        const frameIdx = Math.floor(Math.abs(m.wingPhase * 0.55)) % 6;
        const key = isArmor || isQueen ? `mosq_arm_${frameIdx}` : `mosq_${frameIdx}`;
        const flipX = m.vx < -15;
        const tilt = Math.max(-0.35, Math.min(0.35, m.vx * 0.001));
        const drew = VfxDraw.drawSpriteFit(
            g,
            this._atlas,
            key,
            sx,
            sy,
            size,
            size,
            tilt,
            1,
            flipX,
            m.flashTimer > 0 ? '#FFFFFF' : null
        );
        if (!drew) g.drawCircle(sx, sy, 12, isQueen ? '#F43F5E' : '#1E293B', '#0F172A', 2);

        // Clean Diegetic Status Emblems
        if (isQueen) {
            UiIcons.drawCrown(g, sx, sy - 88, 13, '#FACC15', '#14110F');
            if (m.state === 'perch' || m.state === 'stunned') {
                UiIcons.drawCrosshair(g, sx, sy, 36, '#FEF08A');
            }
        } else if (m.state === 'dive') {
            const ready = m.diveProgress >= 0.32;
            g.drawPoly(0, 0, hexPoly(sx, sy - 46, 13), ready ? '#0369A1' : '#991B1B', ready ? '#FEF08A' : '#FCA5A5', 1.8);
            if (ready) UiIcons.drawBolt(g, sx, sy - 46, 7.5, '#FEF08A');
            else VfxDraw.drawText(g, '!', sx, sy - 54, 'bold 15px PingFang SC', '#FFFFFF', 'transparent', 0);
        } else if (m.state === 'stunned') {
            for (let i = 0; i < 3; i++) {
                const a = this._time * 6 + (i * Math.PI * 2) / 3;
                UiIcons.drawStar(g, sx + Math.cos(a) * 24, sy - 38 + Math.sin(a) * 8, 6.5, true, '#0F172A', '#FDE047');
            }
        } else if (isArmor && m.hp > 1) {
            UiIcons.drawShield(g, sx + 34, sy - 26, 11, '#CBD5E1', '#0F172A');
        }
    }

    private _drawFirstPersonWeapon(g: Laya.Graphics): void {
        const rx = this._reticleX;
        const ry = this._reticleY;
        const wSpec = SLAP_WEAPONS[this._model.weapon];
        const feverMult = this._model.feverTimer > 0 ? 1.25 : 1.0;

        // Titanfall-style Precision Reticle + Peripheral Focus (Left) & Cooldown/Fever (Right) Micro-Arcs!
        const retCol = this._killReticleFlash > 0.1 ? '#FACC15' : this._model.focusing ? '#67E8F9' : '#FFFFFF';
        const retR = this._model.focusing ? 15 : 19;
        VfxDraw.withAlpha(g, 0.9, () => {
            g.drawCircle(rx, ry, retR, undefined, retCol, 2.0);
            g.drawLine(rx - retR - 9, ry, rx - retR + 3, ry, retCol, 2.0);
            g.drawLine(rx + retR - 3, ry, rx + retR + 9, ry, retCol, 2.0);
            g.drawLine(rx, ry - retR - 9, rx, ry - retR + 3, retCol, 2.0);
            g.drawLine(rx, ry + retR - 3, rx, ry + retR + 9, retCol, 2.0);
            g.drawCircle(rx, ry, 2.2, this._model.feverTimer > 0 ? '#FACC15' : retCol);
        });
        // Peripheral Diegetic Micro-Arcs hugging reticle (r = 34px)
        const focusRatio = this._model.focusEnergy / 100;
        const cdReady = 1 - Math.max(0, Math.min(1, this._slapCooldown / Math.max(0.01, wSpec.cooldown)));
        VfxDraw.withAlpha(g, this._model.focusing || focusRatio < 0.95 ? 0.86 : 0.4, () => {
            UiKit.drawArcMeter(g, rx, ry, 34, 212, 148, focusRatio, this._model.focusing ? '#67E8F9' : '#38BDF8', '#0C1020', 2.8);
        });
        VfxDraw.withAlpha(g, this._model.feverTimer > 0 || cdReady < 0.98 ? 0.88 : 0.36, () => {
            const rightVal = this._model.feverTimer > 0 ? this._model.feverTimer / FEVER_DURATION_SEC : cdReady;
            const rightCol = this._model.feverTimer > 0 ? '#FACC15' : this._model.weapon === 'zapper' ? '#38BDF8' : '#FEF08A';
            UiKit.drawArcMeter(g, rx, ry, 34, 32, -32, rightVal, rightCol, '#0C1020', 2.8);
        });
        VfxDraw.withAlpha(g, 0.14, () => {
            g.drawCircle(rx, ry, wSpec.radius * feverMult, undefined, this._model.weapon === 'zapper' ? '#38BDF8' : '#FEF08A', 1.6);
        });

        // Kill X-marker burst on reticle
        if (this._killReticleFlash > 0.05) {
            const d0 = 6;
            const d1 = 13 + (1 - this._killReticleFlash) * 5;
            VfxDraw.withAlpha(g, this._killReticleFlash, () => {
                g.drawLine(rx - d1, ry - d1, rx - d0, ry - d0, '#FACC15', 3);
                g.drawLine(rx + d0, ry - d0, rx + d1, ry - d1, '#FACC15', 3);
                g.drawLine(rx - d1, ry + d1, rx - d0, ry + d0, '#FACC15', 3);
                g.drawLine(rx + d0, ry + d0, rx + d1, ry + d1, '#FACC15', 3);
            });
        }

        const clapT = Math.sin(this._slapAnim * Math.PI);
        const stunWiggle = this._model.handStunTimer > 0 ? Math.sin(this._time * 42) * 18 : 0;
        const bob = Math.sin(this._time * 3.0) * 6;

        if (this._model.weapon === 'hands') {
            const isClapped = clapT > 0.42;
            const key = isClapped ? 'hands_clap' : 'hands_open';
            const handW = isClapped ? 1160 : 1260 - clapT * 180;
            const handH = isClapped ? 420 : 395;
            const drawX = (isClapped ? rx : W * 0.5 + (rx - W * 0.5) * 0.36) + stunWiggle;
            const drawY = isClapped ? Math.max(ry + 55, H - 185) : H - 165 + (ry - H * 0.5) * 0.18 + bob;

            VfxDraw.drawSpriteFit(g, this._atlas, key, drawX, drawY, handW, handH, 0, 1, false);
            if (isClapped) {
                for (let k = 0; k < 10; k++) {
                    const a = (k * Math.PI) / 5 + 0.15;
                    g.drawLine(rx + Math.cos(a) * 48, ry + Math.sin(a) * 48, rx + Math.cos(a) * 108, ry + Math.sin(a) * 108, '#FEF08A', 4.0);
                }
            }
        } else if (this._model.weapon === 'book') {
            // Ergonomic ready pose inside viewport (fixes bottom-right clipping!) + decisive slam arc!
            const isSlam = clapT > 0.38;
            const idleX = Math.min(W - 148, Math.max(W * 0.55, rx + 135));
            const idleY = Math.min(H - 132, Math.max(H * 0.52, ry + 112)) + bob;
            const bx = idleX + (rx - idleX) * clapT;
            const by = idleY + (ry - idleY) * clapT;
            const bSize = isSlam ? 310 : 255;
            VfxDraw.drawSpriteFit(g, this._atlas, isSlam ? 'book_slam' : 'book_idle', bx, by, bSize, bSize, isSlam ? -0.06 : 0.14);
        } else {
            // Ergonomic Electric Zapper ready pose + sizzling micro-sparks on idle grid!
            const isSlam = clapT > 0.38;
            const idleX = Math.min(W - 144, Math.max(W * 0.55, rx + 132));
            const idleY = Math.min(H - 134, Math.max(H * 0.52, ry + 108)) + bob;
            const zx = idleX + (rx - idleX) * clapT;
            const zy = idleY + (ry - idleY) * clapT;
            const zSize = isSlam ? 320 : 265;
            VfxDraw.drawSpriteFit(g, this._atlas, isSlam ? 'zapper_slam' : 'zapper_idle', zx, zy, zSize, zSize, isSlam ? -0.08 : 0.16);
            if (isSlam) {
                VfxDraw.drawLightning(g, rx - 56, ry - 28, rx + 56, ry + 20, '#38BDF8', '#FFFFFF', 6, 16, Math.floor(this._time * 36), 4.2);
            } else if (Math.sin(this._time * 18) > 0.65) {
                VfxDraw.withAlpha(g, 0.72, () => {
                    VfxDraw.drawLightning(g, zx - 26, zy - 44, zx + 22, zy - 12, '#38BDF8', '#ECFEFF', 4, 9, Math.floor(this._time * 24), 2.2);
                });
            }
        }
    }

    private _drawHud(g: Laya.Graphics): void {
        const biteDanger = this._model.bitePercent >= 70;

        // ===== 1. Top-Left Unified Midnight-Brass Vitals Plate (5-Segment Skewed Bite Bar + Focus Strip) =====
        UiKit.drawChamferPlate(g, 18, 14, 224, 68, {
            cutTL: 0,
            cutTR: 12,
            cutBR: 12,
            cutBL: 0,
            fill: UI_SLATE_BG,
            fillAlpha: 0.86,
            border: biteDanger ? '#EF4444' : UI_BRASS,
            borderW: biteDanger ? 1.8 : 1.35,
            accentCol: biteDanger ? '#EF4444' : UI_BRASS,
            accentEdge: 'left',
            brackets: biteDanger,
            bracketColor: '#EF4444',
        });
        UiIcons.drawDrop(g, 38, 32, 7.5, biteDanger ? '#EF4444' : '#FACC15', '#090B12');
        UiKit.drawSegmentedBar(
            g,
            54,
            26,
            124,
            12,
            this._model.bitePercent / 100,
            this._biteTrail,
            5,
            4.5,
            biteDanger ? '#EF4444' : '#F59E0B',
            '#FCA5A5',
            '#182036'
        );
        VfxDraw.drawText(
            g,
            `${Math.round(this._model.bitePercent)}%`,
            210,
            23,
            'bold 14px PingFang SC',
            biteDanger ? '#FCA5A5' : '#FAF3E0',
            'transparent',
            0
        );
        // Integrated Slim Focus Strip underneath Bite bar (1 unified module instead of 2 floating pills!)
        UiIcons.drawEyeFocus(g, 38, 60, 8.2, this._model.focusing ? '#67E8F9' : '#38BDF8', this._model.focusing);
        UiKit.drawSegmentedBar(
            g,
            54,
            56,
            124,
            8,
            this._model.focusEnergy / 100,
            this._focusTrail,
            4,
            3.5,
            this._model.focusing ? '#67E8F9' : '#38BDF8',
            '#E0F2FE',
            '#182036'
        );
        UiKit.drawTacticalKeycap(g, 210, 60, 'RMB', this._model.focusing ? '#67E8F9' : UI_BRASS_DIM);

        // Active Roguelite Sleep Perk Hex Medallions cleanly docked under Vitals Plate
        const activePerks = this._model.getActivePerks();
        for (let i = 0; i < activePerks.length; i++) {
            const ap = activePerks[i];
            const hx = 34 + i * 34;
            const hy = 102;
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawPoly(0, 0, hexPoly(hx, hy, 14), UI_SLATE_BG, ap.spec.color, 1.8);
            });
            this._drawPerkIcon(g, ap.spec.icon, hx, hy, 7.5, ap.spec.color);
            if (ap.stacks > 1) {
                g.drawCircle(hx + 10, hy + 9, 6.5, '#090C18', ap.spec.color, 1.2);
                VfxDraw.drawText(g, `${ap.stacks}`, hx + 10, hy + 3.5, 'bold 10px PingFang SC', '#FFFFFF', 'transparent', 0);
            }
            if (this._ui.hoverId === `hud_perk_${i}` && this._phase === 'play') {
                UiKit.drawTooltip(g, hx + 40, hy + 34, `${ap.spec.name} · ${ap.spec.shortStat}`, true);
            }
        }

        // ===== 2. Top-Center Flush Bedside Alarm Clock Visor + Lamp [L] & Fan [F] Octagonal Pods =====
        const clk = this._model.formatClock();
        UiKit.drawChamferPlate(g, W * 0.5 - 150, 8, 300, 56, {
            cutTL: 0,
            cutTR: 0,
            cutBR: 16,
            cutBL: 16,
            fill: UI_SLATE_BG,
            fillAlpha: 0.88,
            border: UI_BRASS,
            borderW: 1.4,
            accentCol: this._model.feverTimer > 0 ? '#FACC15' : UI_BRASS,
            accentEdge: 'top',
        });
        VfxDraw.drawText(g, clk.timeText, W * 0.5 - 64, 15, 'bold 21px PingFang SC', '#FEF3C7', 'transparent', 0);
        g.drawLine(W * 0.5 + 4, 16, W * 0.5 + 4, 36, '#334155', 1.2);
        UiIcons.drawMoon(g, W * 0.5 + 24, 26, 8, '#FDE047', UI_SLATE_BG);
        VfxDraw.drawText(g, clk.sleepText, W * 0.5 + 78, 17, 'bold 15px PingFang SC', '#CBD5E1', 'transparent', 0);

        // Live Mosquito Pips (Gold = Alive, Crimson Crown = Queen, Dim = Swatted!)
        const count = this._model.mosquitoes.length;
        const pipGap = Math.min(18, 224 / Math.max(1, count));
        const pipX0 = W * 0.5 - ((count - 1) * pipGap) * 0.5;
        for (let i = 0; i < count; i++) {
            const mq = this._model.mosquitoes[i];
            const px = pipX0 + i * pipGap;
            if (mq.kind === 'queen') {
                if (mq.alive) UiIcons.drawCrown(g, px, 50, 6.2, '#F43F5E', '#FEF08A');
                else g.drawCircle(px, 50, 3.2, '#334155');
            } else {
                g.drawCircle(px, 50, mq.alive ? 4.2 : 3.0, mq.alive ? '#FACC15' : '#334155', mq.alive ? '#0C0F1C' : undefined, mq.alive ? 1.1 : 0);
            }
        }

        // Flanking Octagonal Room Control Pods: Left = Phototaxis Lamp [L], Right = Ceiling Fan [F]!
        const lampSp = this._ui.getSpring('lamp_btn');
        const lampSc = 1 + lampSp.hoverT * 0.08 - lampSp.pressT * 0.08;
        g.drawPoly(0, 0, octaPoly(LAMP_CX, LAMP_CY, 20 * lampSc), this._model.lampWarmOn ? '#422D0A' : UI_SLATE_BG, this._model.lampWarmOn ? '#FACC15' : UI_BRASS_DIM, 1.8);
        UiIcons.drawBulb(g, LAMP_CX, LAMP_CY, 9.5 * lampSc, this._model.lampWarmOn);
        UiKit.drawTacticalKeycap(g, LAMP_CX - 14, LAMP_CY + 16, 'L', this._model.lampWarmOn ? '#FACC15' : UI_BRASS_DIM);

        const fanSp = this._ui.getSpring('fan_btn');
        const fanSc = 1 + fanSp.hoverT * 0.08 - fanSp.pressT * 0.08;
        g.drawPoly(0, 0, octaPoly(FAN_CX, FAN_CY, 20 * fanSc), this._model.fanOn ? '#0A3547' : UI_SLATE_BG, this._model.fanOn ? '#67E8F9' : UI_BRASS_DIM, 1.8);
        UiIcons.drawFan(g, FAN_CX, FAN_CY, 10.5 * fanSc, this._model.fanOn ? this._time * 11 : 0.4, this._model.fanOn);
        UiKit.drawTacticalKeycap(g, FAN_CX + 14, FAN_CY + 16, 'F', this._model.fanOn ? '#67E8F9' : UI_BRASS_DIM);

        // Monumental Destiny 2 / Hades Style Blood Queen Boss Bar cleanly below clock during active combat!
        const activeQueen = this._model.getActiveQueen();
        if (activeQueen && (this._phase === 'play' || this._phase === 'pause')) {
            const p2 = activeQueen.hp <= Math.max(2, Math.floor(activeQueen.maxHp * 0.45));
            UiKit.drawBossBar(g, {
                cx: W * 0.5,
                y: 72,
                w: 320,
                title: p2
                    ? `BLOOD QUEEN (${activeQueen.hp}/${activeQueen.maxHp})  //  FRENZY`
                    : `BLOOD QUEEN (${activeQueen.hp}/${activeQueen.maxHp})  //  MATRIARCH`,
                hpRatio: activeQueen.hp / activeQueen.maxHp,
                phaseNotch: 0.4,
                accentCol: p2 ? '#F97316' : '#F43F5E',
            });
        }

        // Endless Threat Tier Plate cleanly seated in open upper-right gap between Fan Pod & Sound Pod!
        const threat = this._model.endlessThreat;
        if (threat && (this._phase === 'play' || this._phase === 'pause')) {
            const tx = 954;
            const ty = 18;
            const tw = 184;
            const th = 36;
            UiKit.drawChamferPlate(g, tx, ty, tw, th, {
                cutTL: 8,
                cutTR: 0,
                cutBR: 8,
                cutBL: 0,
                fill: threat.isMilestoneBoss ? '#2A0B18' : UI_SLATE_BG,
                fillAlpha: 0.9,
                border: threat.color,
                borderW: threat.isMilestoneBoss ? 1.8 : 1.35,
                accentCol: threat.color,
                accentEdge: 'left',
                brackets: threat.isMilestoneBoss,
                bracketColor: threat.color,
            });
            for (let k = 0; k < 4; k++) {
                const dx = tx + 20 + k * 14;
                const dy = ty + th * 0.5;
                const lit = k < threat.tier;
                g.drawPoly(dx, dy, [0, -5, 5, 0, 0, 5, -5, 0], lit ? threat.color : '#1E293B', lit ? '#FEF3C7' : '#475569', 1.1);
            }
            const roman = ['', 'I', 'II', 'III', 'IV'][threat.tier];
            VfxDraw.drawText(
                g,
                `${roman} · ${threat.label}`,
                tx + 128,
                ty + 11,
                'bold 13px PingFang SC',
                threat.isMilestoneBoss ? '#FDA4AF' : '#FEF3C7',
                'transparent',
                0
            );
        }

        // ===== 3. Top-Right Octagonal Sound & Pause Pods + Charming Skewed Sticky Note =====
        const drawTopOcta = (cx: number, cy: number, id: string, border: string) => {
            const sp = this._ui.getSpring(id);
            const sc = 1 + sp.hoverT * 0.08 - sp.pressT * 0.08;
            g.drawPoly(0, 0, octaPoly(cx, cy, 18 * sc), UI_SLATE_BG, sp.hoverT > 0.1 ? '#FFFFFF' : border, 1.8);
            return sc;
        };
        const sndSc = drawTopOcta(SOUND_CX, SOUND_CY, 'sound_btn', UI_BRASS_DIM);
        UiIcons.drawSound(g, SOUND_CX, SOUND_CY, 8.8 * sndSc, this._model.muted, '#FAF3E0');
        const pauseSc = drawTopOcta(PAUSE_CX, PAUSE_CY, 'pause_btn', UI_BRASS);
        UiIcons.drawPause(g, PAUSE_CX, PAUSE_CY, 8.8 * pauseSc, '#FEF08A');

        // Compact Tilted Warm Parchment Sticky-Note (Preserves Midnight Study charm + Single/Dual Mutator tags!)
        const mutSpec = NIGHT_MUTATORS[this._model.activeMutator];
        const mutList = this._model.activeMutators.length > 0 ? this._model.activeMutators : this._model.activeMutator !== 'none' ? [this._model.activeMutator] : [];
        const hasMut = mutList.length > 0;
        const dualMut = mutList.length >= 2;
        const noteW = dualMut ? 132 : 116;
        g.save();
        g.translate(W - (dualMut ? 84 : 76), 98);
        g.rotate(0.035);
        UiKit.drawChamferPlate(g, -noteW * 0.5, -24, noteW, 48, {
            cutTL: 0,
            cutTR: 0,
            cutBR: 10,
            cutBL: 0,
            fill: '#FEF3C7',
            fillAlpha: 0.94,
            border: hasMut ? mutSpec.color : '#B45309',
            borderW: 1.6,
            accentCol: hasMut ? mutSpec.color : '#F59E0B',
            accentEdge: 'top',
        });
        const mutTags = mutList.map((id) => NIGHT_MUTATORS[id].shortTag).join('+');
        const stickyHead = this._model.endlessMode
            ? hasMut
                ? `∞N${this._model.endlessNight} · ${mutTags}`
                : `∞ NIGHT ${this._model.endlessNight}`
            : `NIGHT ${this._model.spec.night}`;
        VfxDraw.drawText(
            g,
            stickyHead,
            0,
            -18,
            dualMut ? 'bold 9.5px PingFang SC' : 'bold 10px PingFang SC',
            this._model.endlessMode ? '#6D28D9' : '#92400E',
            'transparent',
            0
        );
        const noteShort =
            this._model.feverTimer > 0
                ? 'FEVER!'
                : this._model.noisePenaltyTimer > 0
                  ? 'SHH!!'
                  : this._model.coil.active
                    ? 'COIL ON'
                    : this._model.fanOn
                      ? 'FAN ON'
                      : activeQueen
                        ? 'BOSS!'
                        : hasMut
                          ? mutSpec.label
                          : 'Shh...';
        VfxDraw.drawText(g, noteShort, 0, -2, 'bold 15px PingFang SC', '#1C1917', 'transparent', 0);
        g.restore();

        // Right-Edge Kinetic Combo & Clap Fever Plate (Unified with AAA Action Rhythm!)
        if (this._model.comboCount >= 2 && this._model.comboTimer > 0) {
            const hot = this._model.feverTimer > 0;
            const cw = 96;
            const ch = 56;
            const cx = W - 18 - cw;
            const cy = 140;
            UiKit.drawChamferPlate(g, cx, cy, cw, ch, {
                cutTL: 10,
                cutTR: 0,
                cutBR: 10,
                cutBL: 0,
                fill: hot ? '#451A03' : UI_SLATE_BG,
                fillAlpha: 0.9,
                border: hot ? '#FACC15' : UI_BRASS,
                borderW: 1.6,
                accentCol: hot ? '#FACC15' : '#FB923C',
                accentEdge: 'left',
                brackets: hot,
                bracketColor: '#FACC15',
            });
            UiIcons.drawFlame(g, cx + 24, cy + 22, 11, hot ? '#FACC15' : '#FB923C');
            VfxDraw.drawText(g, `×${this._model.comboCount}`, cx + 62, cy + 8, 'bold 23px PingFang SC', '#FEF08A', '#0C0F1C', 2.8);
            UiKit.drawSegmentedBar(
                g,
                cx + 12,
                cy + ch - 13,
                cw - 22,
                6.5,
                this._model.comboTimer / COMBO_WINDOW_SEC,
                this._model.comboTimer / COMBO_WINDOW_SEC,
                4,
                3,
                hot ? '#FACC15' : '#FB923C',
                '#FFFFFF',
                '#1E243B'
            );
        }

        // Off-Screen Pure-Icon Buzz Radar
        if (this._phase === 'play' && this._nearestDist > 520 && Math.abs(this._nearestDx) > 360) {
            const goRight = this._nearestDx > 0;
            const ix = goRight ? W - 44 : 44;
            const iy = H * 0.48;
            const pulse = 0.74 + Math.sin(this._time * 10) * 0.22;
            VfxDraw.withAlpha(g, pulse, () => {
                UiKit.drawChamferPlate(g, ix - 30, iy - 24, 60, 48, {
                    cutTL: 8,
                    cutTR: 8,
                    cutBR: 8,
                    cutBL: 8,
                    fill: UI_SLATE_BG,
                    fillAlpha: 0.88,
                    border: '#FACC15',
                    borderW: 1.6,
                });
                VfxDraw.drawSpriteFit(g, this._atlas, 'mosq_0', ix + (goRight ? -7 : 7), iy, 32, 32, 0, 1, !goRight);
                VfxDraw.drawText(g, goRight ? '›' : '‹', ix + (goRight ? 16 : -16), iy - 13, 'bold 24px PingFang SC', '#FEF08A', 'transparent', 0);
            });
        }

        // ===== 4. Bottom-Center Unified Midnight-Brass 4-Slot Tool Belt =====
        const dockPad = 10;
        const dockTotalW = 4 * DOCK_SLOT_W + 3 * DOCK_GAP + dockPad * 2;
        UiKit.drawChamferPlate(g, DOCK_X0 - dockPad, DOCK_Y - 8, dockTotalW, DOCK_SLOT_H + 16, {
            cutTL: 12,
            cutTR: 12,
            cutBR: 0,
            cutBL: 0,
            fill: '#0A0E1C',
            fillAlpha: 0.8,
            border: '#334155',
            borderW: 1.2,
        });

        const slots: {
            id: SlapWeaponId | 'coil';
            key: string;
            tip: string;
            active: boolean;
            unlocked: boolean;
            accent: string;
        }[] = [
            { id: 'hands', key: '1', tip: '徒手 (静默)', active: this._model.weapon === 'hands', unlocked: true, accent: '#FACC15' },
            { id: 'book', key: '2', tip: '厚书 (震晕)', active: this._model.weapon === 'book', unlocked: true, accent: '#F59E0B' },
            { id: 'zapper', key: '3', tip: '电拍 (连锁)', active: this._model.weapon === 'zapper', unlocked: this._model.isWeaponUnlocked('zapper'), accent: '#38BDF8' },
            { id: 'coil', key: '4', tip: '蚊香诱捕', active: this._model.coil.active, unlocked: this._model.coilsLeft > 0 || this._model.coil.active, accent: '#4ADE80' },
        ];

        for (let i = 0; i < slots.length; i++) {
            const sl = slots[i];
            const sx = DOCK_X0 + i * (DOCK_SLOT_W + DOCK_GAP);
            const isCoil = sl.id === 'coil';
            const res = UiKit.drawChamferButton(g, {
                x: sx,
                y: DOCK_Y,
                w: DOCK_SLOT_W,
                h: DOCK_SLOT_H,
                cut: 10,
                fill: sl.active ? (isCoil ? '#0F3D23' : '#2E230E') : '#141A2E',
                border: sl.active ? sl.accent : UI_BRASS_DIM,
                accentCol: sl.active ? sl.accent : undefined,
                glowCol: sl.active ? sl.accent : undefined,
                active: sl.active,
                disabled: !sl.unlocked,
                spring: this._ui.getSpring(`slot_${i}`),
            });

            if (!sl.unlocked) {
                UiIcons.drawLock(g, res.cx, res.cy + 2, 15 * res.scale, '#94A3B8');
            } else if (sl.id === 'hands') {
                VfxDraw.drawSpriteFit(g, this._atlas, 'hands_open', res.cx, res.cy + 4, 62 * res.scale, 44 * res.scale);
            } else if (sl.id === 'book') {
                VfxDraw.drawSpriteFit(g, this._atlas, 'book_idle', res.cx, res.cy + 2, 46 * res.scale, 44 * res.scale);
            } else if (sl.id === 'zapper') {
                VfxDraw.drawSpriteFit(g, this._atlas, 'zapper_idle', res.cx, res.cy + 2, 46 * res.scale, 44 * res.scale);
            } else {
                UiIcons.drawCoil(g, res.cx, res.cy + 2, 18 * res.scale, sl.active);
                const qx = res.cx + (DOCK_SLOT_W * 0.5 - 11) * res.scale;
                const qy = res.cy + (DOCK_SLOT_H * 0.5 - 11) * res.scale;
                g.drawPoly(qx, qy, [0, -10, 10, 0, 0, 10, -10, 0], '#064E3B', '#4ADE80', 1.6);
                VfxDraw.drawText(g, `${this._model.coilsLeft}`, qx, qy - 6.5, 'bold 11px PingFang SC', '#FFFFFF', 'transparent', 0);
            }
            UiKit.drawTacticalKeycap(
                g,
                res.cx - (DOCK_SLOT_W * 0.5 - 13) * res.scale,
                res.cy - (DOCK_SLOT_H * 0.5 - 11) * res.scale,
                sl.key,
                sl.active ? sl.accent : UI_BRASS_DIM
            );

            if (this._ui.hoverId === `slot_${i}` && this._phase === 'play') {
                UiKit.drawTooltip(g, res.cx, DOCK_Y - 14, sl.unlocked ? sl.tip : '第2夜解锁', true);
            }
        }

        if (this._phase === 'play') {
            if (this._ui.hoverId === 'lamp_btn') UiKit.drawTooltip(g, LAMP_CX, LAMP_CY + 52, this._model.lampWarmOn ? '书房暖灯' : '餐厅吊灯', true);
            if (this._ui.hoverId === 'fan_btn') UiKit.drawTooltip(g, FAN_CX, FAN_CY + 52, this._model.fanOn ? '风道已开' : '吊扇风道 [F]', true);
            if (this._ui.hoverId === 'sound_btn') UiKit.drawTooltip(g, SOUND_CX, SOUND_CY + 52, this._model.muted ? '开音' : '静音', true);
            if (this._ui.hoverId === 'pause_btn') UiKit.drawTooltip(g, PAUSE_CX, PAUSE_CY + 52, '暂停', true);
        }

        // ===== 5. Bottom-Right Segmented Decibel VU Meter + Octagonal Golden CLAP Pod =====
        const noiseHigh = this._model.noisePercent >= 75;
        UiKit.drawChamferPlate(g, W - 266, H - 72, 148, 36, {
            cutTL: 10,
            cutTR: 0,
            cutBR: 0,
            cutBL: 10,
            fill: UI_SLATE_BG,
            fillAlpha: 0.86,
            border: noiseHigh ? '#EF4444' : UI_BRASS_DIM,
            borderW: 1.3,
        });
        UiIcons.drawWaveBars(g, W - 246, H - 54, 10, Math.max(0.2, this._model.noisePercent / 100), noiseHigh ? '#EF4444' : '#38BDF8');
        UiKit.drawSegmentedBar(
            g,
            W - 226,
            H - 60,
            96,
            11,
            this._model.noisePercent / 100,
            this._noiseTrail,
            6,
            3.5,
            noiseHigh ? '#EF4444' : '#38BDF8',
            '#BAE6FD',
            '#182036'
        );

        const maxCd = SLAP_WEAPONS[this._model.weapon].cooldown;
        const cdRatio = Math.max(0, Math.min(1, this._slapCooldown / Math.max(0.01, maxCd)));
        const ready = cdRatio <= 0.01;
        const clapSp = this._ui.getSpring('clap_btn');
        const clapSc = 1 + clapSp.hoverT * 0.07 - clapSp.pressT * 0.08 + Math.sin(clapSp.popT * Math.PI) * 0.1;
        if (ready) {
            const p = 0.5 + 0.5 * Math.sin(this._time * 4.5);
            VfxDraw.withAlpha(g, 0.16 + p * 0.16, () => {
                g.drawPoly(0, 0, octaPoly(CLAP_CX, CLAP_CY, (41 + p * 3) * clapSc), '#FACC15');
            });
        }
        g.drawPoly(
            0,
            0,
            octaPoly(CLAP_CX, CLAP_CY, 36 * clapSc),
            ready ? '#F59E0B' : '#1E293B',
            ready ? '#FEF08A' : '#475569',
            ready ? 2.6 : 1.8
        );
        if (!ready) {
            VfxDraw.withAlpha(g, 0.45, () => g.drawPie(CLAP_CX, CLAP_CY, 30 * clapSc, -90, -90 + (1 - cdRatio) * 360, '#FACC15'));
        }
        UiIcons.drawClapBurst(g, CLAP_CX, CLAP_CY, 18 * clapSc, ready ? '#14110F' : '#94A3B8');
    }

    private _drawTitleOverlay(g: Laya.Graphics): void {
        const fade = Math.min(1, this._modalAnim * 2.2);

        // Seamless feathered cinema edge vignette (75%+ of the warm midnight room stays open & alive!)
        for (let k = 0; k < 12; k++) {
            const t = 1 - k / 12;
            VfxDraw.withAlpha(g, t * t * 0.5 * fade, () => g.drawRect(0, k * 10, W, 10.5, '#070914'));
            VfxDraw.withAlpha(g, t * t * 0.72 * fade, () => g.drawRect(0, H - (k + 1) * 20, W, 20.5, '#070914'));
        }

        // Top-Left Architectural Midnight-Brass Wordmark
        g.drawRect(32, 24, 4.5, 50, '#FACC15');
        VfxDraw.drawText(g, '深夜拍蚊子', 136, 20, 'bold 34px PingFang SC', '#FEF3C7', '#090C18', 4);
        VfxDraw.drawText(g, 'MIDNIGHT SWAT  //  02:49 AM', 142, 60, 'bold 11px PingFang SC', UI_BRASS, '#090C18', 2.6);

        // Top-Right Unified Brass Telemetry Strip (Cleared Nights + Total Kills)
        let cleared = 0;
        for (const gr of this._model.nightGrades) if (gr !== '-') cleared++;
        UiKit.drawChamferPlate(g, W - 260, 24, 228, 40, {
            cutTL: 10,
            cutTR: 0,
            cutBR: 10,
            cutBL: 0,
            fill: UI_SLATE_BG,
            fillAlpha: 0.86,
            border: UI_BRASS,
            borderW: 1.3,
            accentCol: UI_BRASS,
            accentEdge: 'left',
        });
        UiIcons.drawMoon(g, W - 234, 44, 8.5, '#FACC15', UI_SLATE_BG);
        VfxDraw.drawText(g, `${cleared}/5`, W - 196, 35, 'bold 16px PingFang SC', '#FEF3C7', 'transparent', 0);
        g.drawLine(W - 154, 33, W - 154, 55, '#334155', 1.2);
        VfxDraw.drawSpriteFit(g, this._atlas, 'mosq_0', W - 126, 44, 28, 28);
        VfxDraw.drawText(g, `${this._model.totalKills}`, W - 78, 35, 'bold 16px PingFang SC', '#FDE047', 'transparent', 0);

        // Bottom Cinema Stage Dock: 5 Campaign Night Blades + 6th Endless (∞) Blade + 1 Dominant Hero CTA!
        for (let i = 0; i < NIGHT_SPECS.length; i++) {
            const bx = W * 0.5 - 304 + i * 102;
            const unlocked = i <= this._model.highestUnlockedNight;
            const selected = !this._titleEndlessSelected && i === this._model.nightIndex;
            const grade = this._model.nightGrades[i];
            const btn = UiKit.drawChamferButton(g, {
                x: bx,
                y: 514,
                w: 92,
                h: 62,
                cut: 10,
                fill: selected ? '#3B2B0B' : unlocked ? '#13192E' : '#0B0F1D',
                border: selected ? '#FACC15' : unlocked ? UI_BRASS_DIM : '#232B42',
                accentCol: selected ? '#FACC15' : undefined,
                glowCol: selected ? '#FACC15' : undefined,
                active: selected,
                disabled: !unlocked,
                spring: this._ui.getSpring(`night_${i}`),
            });
            VfxDraw.drawText(g, `N${i + 1}`, btn.cx, btn.cy - 21, 'bold 17px PingFang SC', selected ? '#FEF08A' : '#E2E8F0', 'transparent', 0);
            if (!unlocked) {
                UiIcons.drawLock(g, btn.cx, btn.cy + 12, 10, '#64748B');
            } else if (grade !== '-') {
                g.drawPoly(0, 0, hexPoly(btn.cx, btn.cy + 13, 12), grade === 'S' ? '#F59E0B' : '#0284C7', '#FEF08A', 1.4);
                VfxDraw.drawText(g, grade, btn.cx, btn.cy + 6, 'bold 12px PingFang SC', '#FFFFFF', 'transparent', 0);
            } else {
                UiIcons.drawMoon(g, btn.cx, btn.cy + 13, 7.5, selected ? '#FACC15' : '#94A3B8', selected ? '#3B2B0B' : '#13192E');
            }
        }

        // 6th Blade: Endless Midnight Roguelite Mode (∞ 无限 — always accessible!)
        const endSel = this._titleEndlessSelected;
        const endBtn = UiKit.drawChamferButton(g, {
            x: W * 0.5 - 304 + 5 * 102,
            y: 514,
            w: 92,
            h: 62,
            cut: 10,
            fill: endSel ? '#3B1760' : '#1B1336',
            border: endSel ? '#E9D5FF' : '#7C3AED',
            accentCol: '#C084FC',
            glowCol: '#A855F7',
            active: endSel,
            spring: this._ui.getSpring('night_endless'),
        });
        VfxDraw.drawText(g, '∞ 无限', endBtn.cx, endBtn.cy - 21, 'bold 16px PingFang SC', endSel ? '#F5D0FE' : '#DDD6FE', 'transparent', 0);
        if (this._model.bestEndlessNight >= 6) {
            g.drawPoly(0, 0, hexPoly(endBtn.cx, endBtn.cy + 13, 13), '#7C3AED', '#F5D0FE', 1.4);
            VfxDraw.drawText(g, `N${this._model.bestEndlessNight}`, endBtn.cx, endBtn.cy + 7, 'bold 10px PingFang SC', '#FFFFFF', 'transparent', 0);
        } else {
            UiIcons.drawFlame(g, endBtn.cx, endBtn.cy + 13, 8.5, endSel ? '#FACC15' : '#C084FC');
        }

        // Single Dominant Primary CTA Button (game-ui-craft Strict CTA Hierarchy!)
        const playBtn = UiKit.drawChamferButton(g, {
            x: W * 0.5 - 145,
            y: 594,
            w: 290,
            h: 66,
            cut: 14,
            fill: endSel ? '#7C3AED' : '#D97706',
            border: endSel ? '#F5D0FE' : '#FEF08A',
            accentCol: endSel ? '#C084FC' : '#FACC15',
            glowCol: endSel ? '#A855F7' : '#F59E0B',
            active: true,
            spring: this._ui.getSpring('play_btn'),
        });
        UiIcons.drawPlay(g, playBtn.cx - 82, playBtn.cy, 15 * playBtn.scale, '#FFFBEB', endSel ? '#3B0764' : '#451A03');
        VfxDraw.drawText(
            g,
            endSel ? '无尽失眠 ∞' : `NIGHT ${this._model.nightIndex + 1}`,
            playBtn.cx + 16,
            playBtn.cy - 13,
            'bold 24px PingFang SC',
            '#FFFBEB',
            endSel ? '#3B0764' : '#451A03',
            2.5
        );
    }

    private _drawPauseOverlay(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.66 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#050712'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        UiKit.drawChamferPlate(g, W * 0.5 - 196, H * 0.5 - 102, 392, 204, {
            cutTL: 18,
            cutTR: 0,
            cutBR: 18,
            cutBL: 0,
            fill: UI_SLATE_BG,
            fillAlpha: 0.96,
            border: UI_BRASS,
            borderW: 2.0,
            accentCol: UI_BRASS,
            accentEdge: 'top',
            brackets: true,
            bracketColor: UI_BRASS,
        });
        UiIcons.drawPause(g, W * 0.5, H * 0.5 - 58, 14, '#FEF08A');
        UiKit.drawHeaderDivider(g, W * 0.5, H * 0.5 - 32, 110, UI_BRASS);

        const drawPod = (id: string, cx: number, cy: number, fill: string, border: string): number => {
            const sp = this._ui.getSpring(id);
            const sc = 1 + sp.hoverT * 0.08 - sp.pressT * 0.08;
            if (sp.hoverT > 0.05) {
                VfxDraw.withAlpha(g, sp.hoverT * 0.24, () => g.drawPoly(0, 0, octaPoly(cx, cy, 42 * sc), border));
            }
            g.drawPoly(0, 0, octaPoly(cx, cy, 36 * sc), fill, border, 2.2);
            return sc;
        };

        const sc1 = drawPod('pause_resume', W * 0.5 - 104, H * 0.5 + 16, '#059669', '#A7F3D0');
        UiIcons.drawPlay(g, W * 0.5 - 102, H * 0.5 + 16, 15 * sc1, '#FFFFFF', '#064E3B');

        const sc2 = drawPod('pause_restart', W * 0.5, H * 0.5 + 16, '#D97706', '#FEF08A');
        UiIcons.drawReset(g, W * 0.5, H * 0.5 + 16, 15 * sc2, '#FFFFFF');

        const sc3 = drawPod('pause_menu', W * 0.5 + 104, H * 0.5 + 16, '#1E293B', '#94A3B8');
        UiIcons.drawGrid(g, W * 0.5 + 104, H * 0.5 + 16, 15 * sc3, '#F8FAFC');

        g.restore();

        if (this._ui.hoverId === 'pause_resume') UiKit.drawTooltip(g, W * 0.5 - 104, H * 0.5 - 26, '继续', true);
        if (this._ui.hoverId === 'pause_restart') UiKit.drawTooltip(g, W * 0.5, H * 0.5 - 26, '重来', true);
        if (this._ui.hoverId === 'pause_menu') UiKit.drawTooltip(g, W * 0.5 + 104, H * 0.5 - 26, '选夜', true);
    }

    private _drawResultOverlay(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.72 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#050712'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const accent = this._wonNight ? '#4ADE80' : '#EF4444';
        UiKit.drawChamferPlate(g, W * 0.5 - 270, 134, 540, 444, {
            cutTL: 22,
            cutTR: 0,
            cutBR: 22,
            cutBL: 0,
            fill: UI_SLATE_BG,
            fillAlpha: 0.96,
            border: accent,
            borderW: 2.0,
            accentCol: accent,
            accentEdge: 'top',
            brackets: true,
            bracketColor: accent,
        });

        // Oversized Animated Hexagonal Medal Stamp (S/A/B) or Bite Emblem
        const stampT = Math.max(0, Math.min(1, (this._modalAnim - 0.32) * 2.4));
        const stampScale = stampT > 0 ? easeOutBack(stampT) : 0.01;
        if (this._wonNight) {
            const grade = this._model.computeNightGrade();
            const gCol = grade === 'S' ? '#FACC15' : grade === 'A' ? '#38BDF8' : '#CBD5E1';
            VfxDraw.withAlpha(g, 0.22, () => g.drawPoly(0, 0, hexPoly(W * 0.5, 218, 58 * stampScale), gCol));
            g.drawPoly(0, 0, hexPoly(W * 0.5, 218, 48 * stampScale), '#0B0F1E', gCol, 3.4);
            g.drawPoly(0, 0, hexPoly(W * 0.5, 218, 39 * stampScale), undefined, gCol, 1.2);
            VfxDraw.drawText(g, grade, W * 0.5, 218 - 25 * stampScale, `bold ${Math.round(46 * stampScale)}px PingFang SC`, gCol, '#090C18', 3);
        } else {
            VfxDraw.withAlpha(g, 0.22, () => g.drawPoly(0, 0, hexPoly(W * 0.5, 218, 56 * stampScale), '#EF4444'));
            g.drawPoly(0, 0, hexPoly(W * 0.5, 218, 46 * stampScale), '#450A0A', '#EF4444', 3.2);
            UiIcons.drawDrop(g, W * 0.5, 218, 22 * stampScale, '#EF4444', '#FEF2F2');
        }

        const resTitle = this._model.endlessMode
            ? this._wonNight
                ? `∞ NIGHT ${this._model.endlessNight} CLEAR`
                : `∞ NIGHT ${this._model.endlessNight} FAILED`
            : this._wonNight
              ? `NIGHT ${this._model.spec.night} CLEAR`
              : `NIGHT ${this._model.spec.night} FAILED`;
        VfxDraw.drawText(
            g,
            resTitle,
            W * 0.5,
            278,
            'bold 24px PingFang SC',
            this._wonNight ? '#86EFAC' : '#FCA5A5',
            '#090C18',
            3
        );
        UiKit.drawHeaderDivider(g, W * 0.5, 314, 150, accent);

        // 4 Clean Chamfered Stat Tiles
        const stats = [
            { kind: 'kill', val: `${this._model.killsThisNight}`, col: '#FACC15' },
            { kind: 'combo', val: `×${this._model.maxComboThisNight}`, col: '#FB923C' },
            { kind: 'counter', val: `${this._model.counterKillsThisNight}`, col: '#38BDF8' },
            { kind: 'bite', val: `${Math.round(this._model.bitePercent)}%`, col: '#F87171' },
        ];
        for (let i = 0; i < stats.length; i++) {
            const cx = W * 0.5 - 177 + i * 118;
            UiKit.drawChamferPlate(g, cx - 52, 332, 104, 72, {
                cutTL: 8,
                cutTR: 0,
                cutBR: 8,
                cutBL: 0,
                fill: '#151B30',
                fillAlpha: 0.92,
                border: '#334155',
                borderW: 1.2,
                accentCol: stats[i].col,
                accentEdge: 'top',
            });
            if (stats[i].kind === 'kill') VfxDraw.drawSpriteFit(g, this._atlas, 'mosq_0', cx, 356, 30, 30);
            else if (stats[i].kind === 'combo') UiIcons.drawFlame(g, cx, 356, 12, '#FB923C');
            else if (stats[i].kind === 'counter') UiIcons.drawShield(g, cx, 356, 12, '#38BDF8', '#090B12');
            else UiIcons.drawDrop(g, cx, 356, 11, '#EF4444', '#090B12');
            VfxDraw.drawText(g, stats[i].val, cx, 376, 'bold 19px PingFang SC', '#FAF3E0', 'transparent', 0);
        }

        // Zapper 3D Unlock Ribbon on Campaign Night 1 Clear
        if (!this._model.endlessMode && this._wonNight && this._model.nightIndex === 0) {
            UiKit.drawChamferPlate(g, W * 0.5 - 120, 414, 240, 40, {
                cutTL: 8,
                cutTR: 0,
                cutBR: 8,
                cutBL: 0,
                fill: '#082F49',
                fillAlpha: 0.92,
                border: '#38BDF8',
                borderW: 1.4,
                accentCol: '#38BDF8',
                accentEdge: 'left',
            });
            VfxDraw.drawSpriteFit(g, this._atlas, 'zapper_idle', W * 0.5 - 76, 434, 34, 32);
            VfxDraw.drawText(g, 'UNLOCKED · [3] ZAPPER', W * 0.5 + 22, 426, 'bold 13px PingFang SC', '#67E8F9', 'transparent', 0);
        }

        // Primary Hero Action + Calm Secondary Octagonal Grid Button
        const nextBtn = UiKit.drawChamferButton(g, {
            x: W * 0.5 - 160,
            y: 468,
            w: 224,
            h: 68,
            cut: 14,
            fill: '#D97706',
            border: '#FEF08A',
            accentCol: '#FACC15',
            glowCol: '#F59E0B',
            active: true,
            spring: this._ui.getSpring('res_primary'),
        });
        if (this._wonNight) {
            UiIcons.drawPlay(g, nextBtn.cx - 72, nextBtn.cy, 13 * nextBtn.scale, '#FFFBEB', '#451A03');
            const nextLabel =
                this._model.endlessMode || this._model.nightIndex >= NIGHT_SPECS.length - 1
                    ? '赐福 · ∞下夜'
                    : '赐福 · 下一夜';
            VfxDraw.drawText(g, nextLabel, nextBtn.cx + 16, nextBtn.cy - 12, 'bold 21px PingFang SC', '#FFFBEB', '#451A03', 2.4);
        } else {
            UiIcons.drawReset(g, nextBtn.cx - 44, nextBtn.cy, 14 * nextBtn.scale, '#FFFBEB');
            VfxDraw.drawText(g, 'RETRY', nextBtn.cx + 22, nextBtn.cy - 12, 'bold 23px PingFang SC', '#FFFBEB', '#451A03', 2.5);
        }

        const mSp = this._ui.getSpring('res_menu');
        const mSc = 1 + mSp.hoverT * 0.08 - mSp.pressT * 0.08;
        g.drawPoly(0, 0, octaPoly(W * 0.5 + 114, 502, 34 * mSc), '#1E293B', mSp.hoverT > 0.1 ? '#FFFFFF' : '#94A3B8', 2.0);
        UiIcons.drawGrid(g, W * 0.5 + 114, 502, 15 * mSc, '#F8FAFC');

        g.restore();
    }

    private _drawPerkIcon(g: Laya.Graphics, icon: MosqPerkIcon, cx: number, cy: number, r: number, color: string): void {
        if (icon === 'bolt') UiIcons.drawBolt(g, cx, cy, r * 1.05, color);
        else if (icon === 'hand') UiIcons.drawClapBurst(g, cx, cy, r * 1.02, color);
        else if (icon === 'book') UiIcons.drawShield(g, cx, cy, r, color, '#090C18');
        else if (icon === 'coil') UiIcons.drawCoil(g, cx, cy, r * 1.08, true);
        else if (icon === 'eye') UiIcons.drawEyeFocus(g, cx, cy, r * 1.08, color, true);
        else if (icon === 'flame') UiIcons.drawFlame(g, cx, cy, r * 1.05, color);
        else if (icon === 'fan') UiIcons.drawFan(g, cx, cy, r * 1.12, this._time * 3.5, true);
        else UiIcons.drawDrop(g, cx, cy, r, color, '#090C18');
    }

    private _drawPerkDraftOverlay(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.78 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#050712'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        // Ceremonial Midnight-Brass Draft Header
        const nextTag =
            this._pendingNextMode === 'endless'
                ? `准备进入 · ∞ 第 ${this._pendingNextNight} 夜`
                : `准备进入 · 第 ${this._pendingNextNight + 1} 夜`;
        VfxDraw.drawText(g, '午夜赐福 · 三选一', W * 0.5, 96, 'bold 34px PingFang SC', '#FEF3C7', '#090C18', 4);
        UiKit.drawHeaderDivider(g, W * 0.5, 146, 220, UI_BRASS);
        VfxDraw.drawText(g, `${nextTag}  ·  按 [1][2][3] 或点击选择`, W * 0.5, 160, 'bold 14px PingFang SC', UI_BRASS, 'transparent', 0);

        const picks = this._model.pendingPerkDraft ?? [];
        for (let i = 0; i < picks.length; i++) {
            const p = picks[i];
            const cardX = W * 0.5 - 400 + i * 276;
            const cardY = 204;
            const cardW = 248;
            const cardH = 304;
            const sp = this._ui.getSpring(`perk_${i}`);
            const hovered = sp.hoverT > 0.08;
            const curStacks = this._model.getPerkStacks(p.id);

            const btn = UiKit.drawChamferButton(g, {
                x: cardX,
                y: cardY,
                w: cardW,
                h: cardH,
                cut: 16,
                fill: hovered ? '#19213D' : '#101528',
                border: hovered ? p.color : UI_BRASS,
                accentCol: p.color,
                glowCol: p.color,
                active: hovered,
                spring: sp,
            });

            // Glowing Hexagonal Relic Crest
            const crestY = btn.cy - 68 * btn.scale;
            VfxDraw.withAlpha(g, hovered ? 0.3 : 0.18, () => {
                g.drawPoly(0, 0, hexPoly(btn.cx, crestY, 46 * btn.scale), p.color);
            });
            g.drawPoly(0, 0, hexPoly(btn.cx, crestY, 37 * btn.scale), '#090D1C', p.color, 2.6);
            this._drawPerkIcon(g, p.icon, btn.cx, crestY, 20 * btn.scale, p.color);

            // Perk Title
            VfxDraw.drawText(g, p.name, btn.cx, btn.cy - 10, 'bold 21px PingFang SC', '#FEF3C7', 'transparent', 0);

            // Chamfered Stat Plate
            UiKit.drawChamferPlate(g, btn.cx - 104 * btn.scale, btn.cy + 24, 208 * btn.scale, 46, {
                cutTL: 8,
                cutTR: 0,
                cutBR: 8,
                cutBL: 0,
                fill: '#0A0E1C',
                fillAlpha: 0.92,
                border: '#334155',
                borderW: 1.2,
                accentCol: p.color,
                accentEdge: 'left',
            });
            VfxDraw.drawText(g, p.shortStat, btn.cx + 3, btn.cy + 39, 'bold 13px PingFang SC', p.color, 'transparent', 0);

            // Stack Upgrade Pips (showing current -> next stack!)
            const pipGap = 18;
            const px0 = btn.cx - ((p.maxStacks - 1) * pipGap) * 0.5;
            for (let k = 0; k < p.maxStacks; k++) {
                const owned = k < curStacks;
                const nextPip = k === curStacks;
                g.drawPoly(
                    px0 + k * pipGap,
                    btn.cy + 92,
                    [0, -5.5, 5.5, 0, 0, 5.5, -5.5, 0],
                    owned ? p.color : nextPip ? '#FEF08A' : '#1E293B',
                    owned || nextPip ? '#FFFFFF' : '#475569',
                    1.2
                );
            }

            // Bottom Tactical Keycap [1] [2] [3]
            UiKit.drawTacticalKeycap(g, btn.cx, btn.cy + 124, `${i + 1}`, hovered ? '#FEF08A' : p.color);
        }

        g.restore();
    }
}
