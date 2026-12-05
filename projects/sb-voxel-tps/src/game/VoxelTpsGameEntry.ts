import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { Scene3DHelper } from '../framework/mvp/Scene3DHelper';
import { StageViewport } from '../framework/mvp/StageViewport';
import {
    easeOutBack,
    roundRectPath,
    UiFeedbackState,
    UiIcons,
    UiKit,
    UiMicroAudio,
} from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import {
    VoxelEnemy,
    VoxelTpsAudio,
    VoxelTpsModel,
    VTPS_FIXED_DT,
    VTPS_MAX_FRAME_DT,
    VTPS_OBSTACLES,
    VTPS_WAVES,
} from './VoxelTpsModel';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

interface HeroRig3D {
    root: Laya.Sprite3D;
    legL: Laya.Sprite3D;
    legR: Laya.Sprite3D;
    armR: Laya.Sprite3D;
    flameL: Laya.Sprite3D;
    flameR: Laya.Sprite3D;
}

interface EnemyRig3D {
    root: Laya.Sprite3D;
    bodyMat: Laya.BlinnPhongMaterial;
    baseHex: string;
    legL: Laya.Sprite3D;
    legR: Laya.Sprite3D;
}

interface WorldFloatPopup {
    wx: number;
    wy: number;
    wz: number;
    text: string;
    color: string;
    size: number;
    life: number;
    maxLife: number;
}

interface VoxelDebris3D {
    node: Laya.Sprite3D;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    active: boolean;
}

const SOUND_CX = W - 104;
const SOUND_CY = 38;
const PAUSE_CX = W - 44;
const PAUSE_CY = 38;
const OD_PILL_X = W * 0.5 - 110;
const OD_PILL_Y = H - 64;
const OD_PILL_W = 220;
const OD_PILL_H = 44;

/**
 * 1:1 Real LayaAir 3.4 WebGL 3D Recreation of Video #1 (00:00–00:01 @RicardoDeZoete):
 * 《体素牛仔 TPS / Voxel Overdrive》
 */
export class VoxelTpsGameEntry extends BaseGameEntry {
    private _scene!: Laya.Scene3D;
    private _camera!: Laya.Camera;
    private _vp!: StageViewport;
    private _hud!: Laya.Sprite;

    private readonly _model = new VoxelTpsModel();
    private readonly _sfx = new VoxelTpsAudio();
    private readonly _ui = new UiFeedbackState();
    private readonly _uiSfx = new UiMicroAudio();

    private _heroRig!: HeroRig3D;
    private _eagleNode!: Laya.Sprite3D;
    private _eagleWingL!: Laya.Sprite3D;
    private _eagleWingR!: Laya.Sprite3D;
    private readonly _enemyRigs = new Map<number, EnemyRig3D>();
    private readonly _bulletNodes = new Map<number, Laya.Sprite3D>();
    private readonly _pickupNodes = new Map<number, Laya.Sprite3D>();
    private readonly _debris: VoxelDebris3D[] = [];
    private _debrisCursor = 0;

    private _matPlayerBullet!: Laya.UnlitMaterial;
    private _matOdBullet!: Laya.UnlitMaterial;
    private _matEnemyBullet!: Laya.UnlitMaterial;
    private _matPickupHp!: Laya.UnlitMaterial;
    private _matPickupOd!: Laya.UnlitMaterial;
    private _matDebris!: Laya.BlinnPhongMaterial;

    private _phase: 'title' | 'play' | 'pause' | 'result' = 'title';
    private _time = 0;
    private _accum = 0;
    private _modalAnim = 0;
    private _shake = 0;
    private _hitMarker = 0;
    private _hitMarkerKill = false;
    private _hurtFlash = 0;
    private _hpTrail = 1;
    private _jetTrail = 1;
    private _odTrail = 0.35;
    private readonly _popups: WorldFloatPopup[] = [];

    // Camera / aiming state
    private _aimYaw = Math.PI;
    private _aimPitch = -0.04;
    private _pointerLocked = false;
    private _mouseDown = false;
    private _jumpQueued = false;
    private _dashQueued = false;
    private _odQueued = false;
    private _keys = { w: false, s: false, a: false, d: false, space: false, left: false, right: false };

    private _onKeyDown!: (e: KeyboardEvent) => void;
    private _onKeyUp!: (e: KeyboardEvent) => void;
    private _onWinMouseMove!: (e: MouseEvent) => void;
    private _onWinMouseDown!: (e: MouseEvent) => void;
    private _onWinMouseUp!: (e: MouseEvent) => void;
    private _onCtxMenu!: (e: MouseEvent) => void;
    private _onPointerLockChange!: () => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        // 1. Build Real LayaAir 3.4 3D Voxel Canyon World!
        this._build3DScene();

        // 2. Build Transparent 2D Commercial HUD Layer right on top of Scene3D!
        this._vp = new StageViewport(this.root, 'transparent');
        this._hud = new Laya.Sprite();
        this._hud.size(W, H);
        this._hud.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._vp.content.addChild(this._hud);

        this._model.startRun();
        this._sync3DEntities(0);

        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onStageMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onStageDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onStageUp);

        this._onKeyDown = (e: KeyboardEvent) => {
            if (e.code === 'KeyW') this._keys.w = true;
            if (e.code === 'KeyS') this._keys.s = true;
            if (e.code === 'KeyA') this._keys.a = true;
            if (e.code === 'KeyD') this._keys.d = true;
            if (e.code === 'ArrowLeft') this._keys.left = true;
            if (e.code === 'ArrowRight') this._keys.right = true;
            if (e.code === 'Space') {
                e.preventDefault();
                if (!this._keys.space) this._jumpQueued = true;
                this._keys.space = true;
                if (this._phase === 'title' || this._phase === 'result') this._startPlay();
            }
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._dashQueued = true;
            if (e.code === 'KeyE' || e.code === 'KeyQ') this._odQueued = true;
            if (e.code === 'KeyP' || e.code === 'Escape') {
                if (this._phase === 'play' && !this._pointerLocked) this._setPhase('pause');
                else if (this._phase === 'pause') this._setPhase('play');
            }
        };
        this._onKeyUp = (e: KeyboardEvent) => {
            if (e.code === 'KeyW') this._keys.w = false;
            if (e.code === 'KeyS') this._keys.s = false;
            if (e.code === 'KeyA') this._keys.a = false;
            if (e.code === 'KeyD') this._keys.d = false;
            if (e.code === 'ArrowLeft') this._keys.left = false;
            if (e.code === 'ArrowRight') this._keys.right = false;
            if (e.code === 'Space') this._keys.space = false;
        };
        this._onWinMouseMove = (e: MouseEvent) => {
            if (this._phase !== 'play') return;
            if (this._pointerLocked) {
                this._aimYaw -= e.movementX * 0.0028;
                this._aimPitch = Math.max(-0.48, Math.min(0.54, this._aimPitch - e.movementY * 0.0022));
            }
        };
        this._onWinMouseDown = (e: MouseEvent) => {
            if (e.button === 2 && this._phase === 'play') this._dashQueued = true;
        };
        this._onWinMouseUp = () => {
            this._mouseDown = false;
        };
        this._onCtxMenu = (e: MouseEvent) => e.preventDefault();
        this._onPointerLockChange = () => {
            this._pointerLocked = typeof document !== 'undefined' && Boolean(document.pointerLockElement);
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
            window.addEventListener('mousemove', this._onWinMouseMove);
            window.addEventListener('mousedown', this._onWinMouseDown);
            window.addEventListener('mouseup', this._onWinMouseUp);
            window.addEventListener('contextmenu', this._onCtxMenu);
            document.addEventListener('pointerlockchange', this._onPointerLockChange);
        }

        this.loop.register({ update: (dt: number) => this._onFrame(dt) });
    }

    protected override onStart(): void {
        this._renderHud();
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onStageMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onStageDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onStageUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
            window.removeEventListener('mousemove', this._onWinMouseMove);
            window.removeEventListener('mousedown', this._onWinMouseDown);
            window.removeEventListener('mouseup', this._onWinMouseUp);
            window.removeEventListener('contextmenu', this._onCtxMenu);
            document.removeEventListener('pointerlockchange', this._onPointerLockChange);
        }
        this._scene?.destroy(true);
        this._vp?.dispose();
    }

    // ==================== 1:1 3D Voxel Canyon World Construction ====================

    private _build3DScene(): void {
        this._scene = new Laya.Scene3D();
        Laya.stage.addChildAt(this._scene, 0);

        // Bright daylight sky + soft aerial canyon haze matching 00:00–00:01!
        this._scene.ambientMode = Laya.AmbientMode.SolidColor;
        this._scene.ambientColor = Scene3DHelper.hexColor('#8FBCE0');
        this._scene.enableFog = true;
        this._scene.fogMode = Laya.FogMode.Linear;
        this._scene.fogColor = Scene3DHelper.hexColor('#AEE0FF');
        this._scene.fogStart = 36;
        this._scene.fogEnd = 92;

        // Warm Canyon Sun Directional Light
        const sunSp = new Laya.Sprite3D();
        const sun = sunSp.addComponent(Laya.DirectionLightCom);
        sun.color = Scene3DHelper.hexColor('#FFF8E7');
        sun.intensity = 1.28;
        sunSp.transform.localRotationEuler = new Laya.Vector3(-48, 32, 0);
        this._scene.addChild(sunSp);

        // Over-the-Shoulder Third-Person Camera
        this._camera = new Laya.Camera(0, 0.25, 160);
        this._camera.clearFlag = Laya.CameraClearFlags.SolidColor;
        this._camera.clearColor = Scene3DHelper.hexColor('#7BC8FF');
        this._camera.fieldOfView = 62;
        this._scene.addChild(this._camera);

        // Procedural Voxel Textures (Point-Filtered 16x16 Crisp Minecraft-Like Voxel Shading!)
        const sandTex = Scene3DHelper.createCanvasTexture(
            64,
            (ctx, s) => {
                const cols = ['#D69C5E', '#CC9052', '#DFAA6B', '#C4884B'];
                const cell = s / 8;
                for (let y = 0; y < 8; y++) {
                    for (let x = 0; x < 8; x++) {
                        ctx.fillStyle = cols[(x * 7 + y * 13) % cols.length];
                        ctx.fillRect(x * cell, y * cell, cell, cell);
                    }
                }
            },
            true
        );
        const stoneTex = Scene3DHelper.createCanvasTexture(
            64,
            (ctx, s) => {
                const cols = ['#8A939C', '#78818A', '#98A1AA', '#6E7780'];
                const cell = s / 8;
                for (let y = 0; y < 8; y++) {
                    for (let x = 0; x < 8; x++) {
                        ctx.fillStyle = cols[(x * 5 + y * 11) % cols.length];
                        ctx.fillRect(x * cell, y * cell, cell, cell);
                    }
                }
            },
            true
        );
        const grassTex = Scene3DHelper.createCanvasTexture(
            64,
            (ctx, s) => {
                const cols = ['#4FB53B', '#5EC446', '#42A031', '#69CE52'];
                const cell = s / 8;
                for (let y = 0; y < 8; y++) {
                    for (let x = 0; x < 8; x++) {
                        ctx.fillStyle = cols[(x * 3 + y * 7) % cols.length];
                        ctx.fillRect(x * cell, y * cell, cell, cell);
                    }
                }
            },
            true
        );
        const woodTex = Scene3DHelper.createCanvasTexture(
            64,
            (ctx, s) => {
                ctx.fillStyle = '#6A584C';
                ctx.fillRect(0, 0, s, s);
                ctx.fillStyle = '#53443A';
                for (let y = 0; y < s; y += 16) ctx.fillRect(0, y, s, 3);
                ctx.fillStyle = '#7D6A5C';
                for (let y = 6; y < s; y += 16) ctx.fillRect(4, y, s - 8, 4);
            },
            true
        );

        const matSand = Scene3DHelper.makeLitMat('#FFFFFF', sandTex, 18, 18, 0.04, 0.05);
        const matStone = Scene3DHelper.makeLitMat('#FFFFFF', stoneTex, 3, 2, 0.04, 0.05);
        const matGrass = Scene3DHelper.makeLitMat('#FFFFFF', grassTex, 3, 3, 0.04, 0.05);
        const matDirt = Scene3DHelper.makeLitMat('#8B5A3C', null, 1, 1, 0.04, 0.04);
        const matWood = Scene3DHelper.makeLitMat('#FFFFFF', woodTex, 2, 1, 0.05, 0.08);
        const matTrunk = Scene3DHelper.makeLitMat('#9C4D27');
        const matLeaf = Scene3DHelper.makeLitMat('#3F9D2F');

        // Shared bullet / FX materials
        this._matPlayerBullet = Scene3DHelper.makeUnlitMat('#FEF08A');
        this._matOdBullet = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matEnemyBullet = Scene3DHelper.makeUnlitMat('#FB7185');
        this._matPickupHp = Scene3DHelper.makeUnlitMat('#4ADE80');
        this._matPickupOd = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matDebris = Scene3DHelper.makeLitMat('#F97316');

        // Sandy Canyon Floor
        Scene3DHelper.addBox(this._scene, 74, 1, 74, matSand, 0, -0.5, -8);

        // Stepped Grass Edges along Foreground Left & Right (Exact 00:01 detail!)
        for (let i = 0; i < 12; i++) {
            const z = 12 - i * 3.6;
            const hL = 1.4 + (i % 3) * 0.7;
            Scene3DHelper.addBox(this._scene, 2.2, hL, 3.6, matDirt, -19.5, hL * 0.5, z);
            Scene3DHelper.addBox(this._scene, 2.3, 0.45, 3.6, matGrass, -19.5, hL + 0.22, z);
            const hR = 1.2 + ((i + 1) % 3) * 0.65;
            Scene3DHelper.addBox(this._scene, 2.2, hR, 3.6, matDirt, 20.0, hR * 0.5, z);
            Scene3DHelper.addBox(this._scene, 2.3, 0.45, 3.6, matGrass, 20.0, hR + 0.22, z);
        }

        // Tall Stepped Grey Voxel Canyon Cliffs framing the valley!
        const cliffs = [
            { x: -24, y: 6.5, z: -12, sx: 8, sy: 13, sz: 46 },
            { x: 25, y: 7.0, z: -12, sx: 8, sy: 14, sz: 46 },
            { x: -12, y: 8.5, z: -33, sx: 16, sy: 17, sz: 8 },
            { x: 12, y: 9.5, z: -33, sx: 18, sy: 19, sz: 8 },
            { x: 0, y: 5.5, z: -34, sx: 14, sy: 11, sz: 6 },
        ];
        for (const c of cliffs) {
            Scene3DHelper.addBox(this._scene, c.sx, c.sy, c.sz, matStone, c.x, c.y, c.z);
            Scene3DHelper.addBox(this._scene, c.sx + 0.2, 0.7, c.sz + 0.2, matGrass, c.x, c.y + c.sy * 0.5 + 0.35, c.z);
        }

        // Iconic 00:00–00:01 Floating Voxel Sky-Islands + Savanna Acacia Trees!
        const islands = [
            { x: -2.0, y: 11.2, z: -15.0, s: 1.0 },
            { x: 11.5, y: 12.6, z: -23.0, s: 0.85 },
        ];
        for (const isl of islands) {
            const g = new Laya.Sprite3D();
            g.transform.localPosition = new Laya.Vector3(isl.x, isl.y, isl.z);
            g.transform.localScale = new Laya.Vector3(isl.s, isl.s, isl.s);
            Scene3DHelper.addBox(g, 9.0, 1.2, 7.5, matGrass, 0, 0.6, 0);
            Scene3DHelper.addBox(g, 8.4, 1.6, 7.0, matDirt, 0, -0.8, 0);
            Scene3DHelper.addBox(g, 6.2, 2.0, 5.2, matStone, 0, -2.5, 0);
            Scene3DHelper.addBox(g, 3.6, 1.8, 3.2, matStone, 0, -4.3, 0);
            // Savanna Voxel Tree on island
            Scene3DHelper.addBox(g, 0.9, 3.4, 0.9, matTrunk, 1.8, 2.8, 0.4);
            Scene3DHelper.addBox(g, 4.6, 0.9, 4.2, matLeaf, 1.8, 4.7, 0.4);
            Scene3DHelper.addBox(g, 2.8, 0.7, 2.6, matLeaf, 1.8, 5.4, 0.4);
            this._scene.addChild(g);
        }

        // Canyon Rim Savanna Trees (Exact 00:01 silhouette on left/right cliffs!)
        const trees = [
            { x: -16.5, y: 7.5, z: -8.0 },
            { x: 17.0, y: 7.5, z: -9.5 },
            { x: -14.5, y: 8.5, z: -20.0 },
            { x: 15.0, y: 8.5, z: -20.5 },
        ];
        for (const tr of trees) {
            Scene3DHelper.addBox(this._scene, 0.85, 3.8, 0.85, matTrunk, tr.x, tr.y + 1.9, tr.z);
            Scene3DHelper.addBox(this._scene, 5.2, 0.85, 4.6, matLeaf, tr.x, tr.y + 4.0, tr.z);
            Scene3DHelper.addBox(this._scene, 3.2, 0.7, 3.0, matLeaf, tr.x, tr.y + 4.7, tr.z);
        }

        // Combat Cover Walls & Pillars matching VTPS_OBSTACLES 1:1
        for (const ob of VTPS_OBSTACLES) {
            if (ob.kind === 'cover') {
                Scene3DHelper.addBox(this._scene, ob.sx, ob.sy, ob.sz, matWood, ob.x, ob.y, ob.z);
            } else {
                Scene3DHelper.addBox(this._scene, ob.sx, ob.sy, ob.sz, matStone, ob.x, ob.y, ob.z);
                Scene3DHelper.addBox(this._scene, ob.sx + 0.15, 0.55, ob.sz + 0.15, matGrass, ob.x, ob.y + ob.sy * 0.5 + 0.25, ob.z);
            }
        }

        // Exact 00:01 Soaring Voxel Eagle high overhead!
        this._eagleNode = new Laya.Sprite3D();
        const matEagle = Scene3DHelper.makeLitMat('#7C4D2B');
        const matBeak = Scene3DHelper.makeLitMat('#FACC15');
        Scene3DHelper.addBox(this._eagleNode, 0.8, 0.45, 1.5, matEagle, 0, 0, 0);
        Scene3DHelper.addBox(this._eagleNode, 0.35, 0.3, 0.5, matBeak, 0, 0.05, 0.9);
        this._eagleWingL = Scene3DHelper.addBox(this._eagleNode, 2.2, 0.16, 0.85, matEagle, -1.3, 0.05, 0);
        this._eagleWingR = Scene3DHelper.addBox(this._eagleNode, 2.2, 0.16, 0.85, matEagle, 1.3, 0.05, 0);
        this._scene.addChild(this._eagleNode);

        // 3D Articulated Voxel Cowboy Hero (Exact 00:00–00:01 Hat + Duster + Cyan-Gold Poncho + Jetpack!)
        this._heroRig = this._createCowboyRig();

        // Pre-allocated 3D Voxel Debris Pool
        for (let i = 0; i < 36; i++) {
            const node = Scene3DHelper.addBox(this._scene, 0.32, 0.32, 0.32, this._matDebris, 0, -50, 0);
            node.active = false;
            this._debris.push({ node, vx: 0, vy: 0, vz: 0, life: 0, active: false });
        }
    }

    private _createCowboyRig(): HeroRig3D {
        const root = new Laya.Sprite3D();
        const matHat = Scene3DHelper.makeLitMat('#633E20');
        const matBand = Scene3DHelper.makeLitMat('#261C15');
        const matSkin = Scene3DHelper.makeLitMat('#F1C29B');
        const matCoat = Scene3DHelper.makeLitMat('#8B5A32');
        const matTrim = Scene3DHelper.makeLitMat('#38BDF8');
        const matGold = Scene3DHelper.makeLitMat('#FACC15');
        const matPants = Scene3DHelper.makeLitMat('#2E4057');
        const matJet = Scene3DHelper.makeLitMat('#475569');
        const matGun = Scene3DHelper.makeLitMat('#334155');
        const matFlame = Scene3DHelper.makeUnlitMat('#FB923C');

        // Legs
        const legL = Scene3DHelper.addBox(root, 0.28, 0.72, 0.28, matPants, -0.18, 0.36, 0);
        const legR = Scene3DHelper.addBox(root, 0.28, 0.72, 0.28, matPants, 0.18, 0.36, 0);
        // Torso + Poncho stripes
        Scene3DHelper.addBox(root, 0.68, 0.78, 0.42, matCoat, 0, 1.08, 0);
        Scene3DHelper.addBox(root, 0.72, 0.14, 0.46, matTrim, 0, 1.32, 0);
        Scene3DHelper.addBox(root, 0.72, 0.1, 0.46, matGold, 0, 0.84, 0);
        // Head + Wide-Brim Voxel Cowboy Hat!
        Scene3DHelper.addBox(root, 0.48, 0.48, 0.48, matSkin, 0, 1.72, 0);
        Scene3DHelper.addBox(root, 1.08, 0.1, 1.08, matHat, 0, 1.96, 0);
        Scene3DHelper.addBox(root, 0.56, 0.3, 0.56, matHat, 0, 2.15, 0);
        Scene3DHelper.addBox(root, 0.58, 0.08, 0.58, matBand, 0, 2.04, 0);
        // Twin Jetpack Thrusters on Back (-Z in local space)
        Scene3DHelper.addBox(root, 0.22, 0.62, 0.24, matJet, -0.18, 1.12, -0.32);
        Scene3DHelper.addBox(root, 0.22, 0.62, 0.24, matJet, 0.18, 1.12, -0.32);
        const flameL = Scene3DHelper.addBox(root, 0.16, 0.48, 0.16, matFlame, -0.18, 0.56, -0.32);
        const flameR = Scene3DHelper.addBox(root, 0.16, 0.48, 0.16, matFlame, 0.18, 0.56, -0.32);
        flameL.active = false;
        flameR.active = false;
        // Arms + Right Revolver pointing +Z!
        Scene3DHelper.addBox(root, 0.22, 0.62, 0.22, matCoat, -0.45, 1.12, 0.05);
        const armR = new Laya.Sprite3D();
        armR.transform.localPosition = new Laya.Vector3(0.45, 1.24, 0.12);
        Scene3DHelper.addBox(armR, 0.22, 0.24, 0.62, matCoat, 0, 0, 0.22);
        Scene3DHelper.addBox(armR, 0.12, 0.16, 0.52, matGun, 0, 0.04, 0.62);
        root.addChild(armR);

        this._scene.addChild(root);
        return { root, legL, legR, armR, flameL, flameR };
    }

    private _createEnemyRig(e: VoxelEnemy): EnemyRig3D {
        const root = new Laya.Sprite3D();
        const isBoss = e.kind === 'boss';
        const isFlyer = e.kind === 'flyer';
        const baseHex = isBoss ? '#991B1B' : isFlyer ? '#7C3AED' : '#DC2626';
        const bodyMat = Scene3DHelper.makeLitMat(baseHex);
        const matDark = Scene3DHelper.makeLitMat('#1E293B');
        const matVisor = Scene3DHelper.makeUnlitMat('#FACC15');

        const s = isBoss ? 1.65 : 1.0;
        const legL = Scene3DHelper.addBox(root, 0.28 * s, 0.7 * s, 0.28 * s, matDark, -0.18 * s, 0.35 * s, 0);
        const legR = Scene3DHelper.addBox(root, 0.28 * s, 0.7 * s, 0.28 * s, matDark, 0.18 * s, 0.35 * s, 0);
        Scene3DHelper.addBox(root, 0.74 * s, 0.82 * s, 0.46 * s, bodyMat, 0, 1.1 * s, 0);
        Scene3DHelper.addBox(root, 0.52 * s, 0.5 * s, 0.52 * s, matDark, 0, 1.72 * s, 0);
        Scene3DHelper.addBox(root, 0.42 * s, 0.14 * s, 0.12 * s, matVisor, 0, 1.75 * s, 0.26 * s);
        if (isFlyer) {
            Scene3DHelper.addBox(root, 1.6, 0.14, 0.42, matVisor, 0, 1.25, -0.35);
        }
        if (isBoss) {
            Scene3DHelper.addBox(root, 0.42, 0.42, 1.1, matDark, -0.82, 2.2, 0.3);
            Scene3DHelper.addBox(root, 0.42, 0.42, 1.1, matDark, 0.82, 2.2, 0.3);
        }

        this._scene.addChild(root);
        return { root, bodyMat, baseHex, legL, legR };
    }

    private _spawnDebris(wx: number, wy: number, wz: number, count: number): void {
        for (let i = 0; i < count; i++) {
            const d = this._debris[this._debrisCursor];
            this._debrisCursor = (this._debrisCursor + 1) % this._debris.length;
            d.active = true;
            d.life = 0.45 + Math.random() * 0.35;
            d.vx = (Math.random() - 0.5) * 10;
            d.vy = 3 + Math.random() * 7;
            d.vz = (Math.random() - 0.5) * 10;
            d.node.active = true;
            d.node.transform.localPosition = new Laya.Vector3(wx, wy, wz);
        }
    }

    // ==================== Controls & UI Input ====================

    private _unlockAudio(): void {
        this._sfx.unlock();
        this._uiSfx.unlock();
    }

    private _setPhase(p: 'title' | 'play' | 'pause' | 'result'): void {
        this._phase = p;
        this._modalAnim = 0;
        this._ui.setPressed(null);
        if (p !== 'play' && typeof document !== 'undefined' && document.pointerLockElement) {
            document.exitPointerLock?.();
        }
    }

    private _startPlay(): void {
        this._unlockAudio();
        this._model.startRun();
        this._aimYaw = Math.PI;
        this._aimPitch = -0.04;
        this._hpTrail = 1;
        this._jetTrail = 1;
        this._odTrail = 0.35;
        this._popups.length = 0;
        this._clear3DPools();
        this._sync3DEntities(0);
        this._setPhase('play');
    }

    private _clear3DPools(): void {
        for (const r of this._enemyRigs.values()) r.root.destroy(true);
        this._enemyRigs.clear();
        for (const b of this._bulletNodes.values()) b.destroy(true);
        this._bulletNodes.clear();
        for (const p of this._pickupNodes.values()) p.destroy(true);
        this._pickupNodes.clear();
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._phase === 'title') {
            if (VfxDraw.hitRect(px, py, W * 0.5 - 140, 476, 280, 72)) return 'start_btn';
            return null;
        }
        if (this._phase === 'pause') {
            if (Math.hypot(px - (W * 0.5 - 88), py - (H * 0.5 + 16)) <= 38) return 'p_resume';
            if (Math.hypot(px - (W * 0.5 + 88), py - (H * 0.5 + 16)) <= 38) return 'p_restart';
            return null;
        }
        if (this._phase === 'result') {
            if (VfxDraw.hitRect(px, py, W * 0.5 - 120, 444, 240, 70)) return 'res_retry';
            return null;
        }
        if (Math.hypot(px - SOUND_CX, py - SOUND_CY) <= 24) return 'sound_btn';
        if (Math.hypot(px - PAUSE_CX, py - PAUSE_CY) <= 24) return 'pause_btn';
        if (VfxDraw.hitRect(px, py, OD_PILL_X, OD_PILL_Y, OD_PILL_W, OD_PILL_H)) return 'od_btn';
        return null;
    }

    private _onStageMove(): void {
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        if (this._ui.setHover(hit)) this._uiSfx.playHoverTick();

        // Fallback non-locked smooth aim so players can aim effortlessly even without pointer lock!
        if (this._phase === 'play' && !this._pointerLocked && !hit) {
            const nx = (pt.x / W - 0.5) * 2;
            const ny = (pt.y / H - 0.5) * 2;
            this._aimYaw = Math.PI - nx * 0.95;
            this._aimPitch = Math.max(-0.36, Math.min(0.42, -ny * 0.42));
        }
    }

    private _onStageDown(): void {
        this._unlockAudio();
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        this._ui.setPressed(hit);

        if (this._phase === 'title') {
            if (hit === 'start_btn') {
                this._ui.triggerPop('start_btn', pt.x, pt.y, '#FACC15', 56);
                this._uiSfx.playClickPop(1.15);
                this._startPlay();
            }
            return;
        }
        if (this._phase === 'pause') {
            if (hit === 'p_restart') {
                this._uiSfx.playClickPop(0.95);
                this._startPlay();
            } else {
                this._uiSfx.playClickPop(1.1);
                this._setPhase('play');
            }
            return;
        }
        if (this._phase === 'result') {
            if (hit === 'res_retry') {
                this._uiSfx.playClickPop(1.15);
                this._startPlay();
            }
            return;
        }

        if (hit === 'sound_btn') {
            this._sfx.muted = !this._sfx.muted;
            this._uiSfx.muted = this._sfx.muted;
            this._ui.triggerPop('sound_btn', SOUND_CX, SOUND_CY, '#38BDF8', 36);
            if (!this._sfx.muted) this._uiSfx.playClickPop(1.2);
            return;
        }
        if (hit === 'pause_btn') {
            this._ui.triggerPop('pause_btn', PAUSE_CX, PAUSE_CY, '#FACC15', 36);
            this._uiSfx.playClickPop(0.9);
            this._setPhase('pause');
            return;
        }
        if (hit === 'od_btn') {
            this._odQueued = true;
            this._ui.triggerPop('od_btn', OD_PILL_X + OD_PILL_W * 0.5, OD_PILL_Y + OD_PILL_H * 0.5, '#FACC15', 54);
            return;
        }

        this._mouseDown = true;
    }

    private _onStageUp(): void {
        this._ui.setPressed(null);
        this._mouseDown = false;
    }

    // ==================== Fixed Loop & 3D Synchronization ====================

    private _onFrame(rawDt: number): void {
        const dt = Math.min(VTPS_MAX_FRAME_DT, Math.max(0, rawDt));
        this._accum += dt;
        let steps = 0;
        while (this._accum >= VTPS_FIXED_DT && steps < 4) {
            this._stepFixed(VTPS_FIXED_DT);
            this._accum -= VTPS_FIXED_DT;
            steps++;
        }
        if (steps === 4 && this._accum > VTPS_FIXED_DT) this._accum = 0;
        this._renderHud();
    }

    private _stepFixed(dt: number): void {
        this._time += dt;
        this._ui.update(dt);
        if (this._phase !== 'play') this._modalAnim = Math.min(1, this._modalAnim + dt * 3.6);

        // Animate soaring voxel eagle across the sky
        const ea = this._time * 0.42;
        this._eagleNode.transform.localPosition = new Laya.Vector3(Math.cos(ea) * 16, 15.5 + Math.sin(this._time * 1.3) * 0.8, -18 + Math.sin(ea) * 10);
        this._eagleNode.transform.localRotationEuler = new Laya.Vector3(0, (-ea * 180) / Math.PI, 0);
        const flap = Math.sin(this._time * 8.5) * 26;
        this._eagleWingL.transform.localRotationEuler = new Laya.Vector3(0, 0, flap);
        this._eagleWingR.transform.localRotationEuler = new Laya.Vector3(0, 0, -flap);

        // Update trailing gauges
        this._hpTrail += (this._model.hp / this._model.maxHp - this._hpTrail) * Math.min(1, dt * 4.5);
        this._jetTrail += (this._model.jetFuel / 100 - this._jetTrail) * Math.min(1, dt * 6);
        this._odTrail += (Math.min(1, this._model.overdrive / 100) - this._odTrail) * Math.min(1, dt * 6);

        if (this._hitMarker > 0) this._hitMarker = Math.max(0, this._hitMarker - dt * 5.2);
        if (this._hurtFlash > 0) this._hurtFlash = Math.max(0, this._hurtFlash - dt * 3.4);
        if (this._shake > 0.05) this._shake = Math.max(0, this._shake - dt * 32);

        for (let i = this._popups.length - 1; i >= 0; i--) {
            const p = this._popups[i];
            p.wy += dt * 1.4;
            p.life -= dt;
            if (p.life <= 0) this._popups.splice(i, 1);
        }

        for (const d of this._debris) {
            if (!d.active) continue;
            d.life -= dt;
            if (d.life <= 0) {
                d.active = false;
                d.node.active = false;
                continue;
            }
            d.vy -= 22 * dt;
            const lp = d.node.transform.localPosition;
            d.node.transform.localPosition = new Laya.Vector3(lp.x + d.vx * dt, Math.max(0.16, lp.y + d.vy * dt), lp.z + d.vz * dt);
        }

        if (this._phase === 'play') {
            if (this._keys.left) this._aimYaw += dt * 2.1;
            if (this._keys.right) this._aimYaw -= dt * 2.1;

            const ev = this._model.step(dt, {
                forward: (this._keys.w ? 1 : 0) - (this._keys.s ? 1 : 0),
                right: (this._keys.d ? 1 : 0) - (this._keys.a ? 1 : 0),
                jumpHeld: this._keys.space,
                jumpPressed: this._jumpQueued,
                dashPressed: this._dashQueued,
                fireHeld: this._mouseDown,
                overdrivePressed: this._odQueued,
                aimYaw: this._aimYaw,
                aimPitch: this._aimPitch,
            });
            this._jumpQueued = false;
            this._dashQueued = false;
            this._odQueued = false;

            if (ev.fired) {
                this._sfx.playShot(this._model.isOverdriveActive);
                this._shake = Math.max(this._shake, this._model.isOverdriveActive ? 4.5 : 2.5);
            }
            if (ev.overdriveActivated) {
                this._sfx.playOverdrive();
                this._shake = 8;
            }
            if (ev.playerHit) {
                this._hurtFlash = 1.0;
                this._shake = 9;
                this._sfx.playHurt();
            }
            if (ev.pickedUp) {
                this._uiSfx.playStarPop(ev.pickedUp === 'hp' ? 1 : 2);
            }
            for (const pop of ev.popups) {
                this._hitMarker = 1.0;
                this._hitMarkerKill = pop.kill;
                this._sfx.playHit(pop.crit, pop.kill);
                if (pop.kill) {
                    this._shake = Math.max(this._shake, 7);
                    this._spawnDebris(pop.x, pop.y - 0.6, pop.z, 8);
                }
                this._popups.push({
                    wx: pop.x + (Math.random() - 0.5) * 0.5,
                    wy: pop.y,
                    wz: pop.z,
                    text: pop.crit ? `${pop.amount}!` : `${pop.amount}`,
                    color: pop.kill ? '#FACC15' : pop.crit ? '#38BDF8' : '#FEF08A',
                    size: pop.kill ? 32 : pop.crit ? 28 : 24,
                    life: 0.65,
                    maxLife: 0.65,
                });
            }
            if (ev.wonGame || ev.lostGame) {
                this._uiSfx.playStarPop(ev.wonGame ? 3 : 0);
                this._setPhase('result');
            }
        }

        this._sync3DEntities(dt);
    }

    private _sync3DEntities(dt: number): void {
        const m = this._model;

        // 1. Hero 3D Transform + Running Stride + Recoil + Jetpack Flame!
        this._heroRig.root.transform.localPosition = new Laya.Vector3(m.px, m.py, m.pz);
        this._heroRig.root.transform.localRotationEuler = new Laya.Vector3(0, (m.yaw * 180) / Math.PI, 0);
        const spd = Math.hypot(m.vx, m.vz);
        const stride = spd > 0.5 && m.grounded ? Math.sin(this._time * 13) * 32 : 0;
        this._heroRig.legL.transform.localRotationEuler = new Laya.Vector3(stride, 0, 0);
        this._heroRig.legR.transform.localRotationEuler = new Laya.Vector3(-stride, 0, 0);
        this._heroRig.armR.transform.localRotationEuler = new Laya.Vector3(-m.pitch * 55 - m.recoil * 26, 0, 0);
        const jetOn = m.jetActive || m.isOverdriveActive;
        this._heroRig.flameL.active = jetOn;
        this._heroRig.flameR.active = jetOn;
        if (jetOn) {
            const sc = 0.75 + Math.sin(this._time * 38) * 0.35;
            this._heroRig.flameL.transform.localScale = new Laya.Vector3(0.18, 0.55 * sc, 0.18);
            this._heroRig.flameR.transform.localScale = new Laya.Vector3(0.18, 0.55 * sc, 0.18);
        }

        // 2. Exact 00:00–00:01 Over-the-Shoulder Third-Person Camera!
        const targetFov = m.isOverdriveActive ? 70 : 62;
        this._camera.fieldOfView += (targetFov - this._camera.fieldOfView) * Math.min(1, dt * 8 + 0.05);
        const fwdX = Math.sin(m.yaw) * Math.cos(m.pitch);
        const fwdY = Math.sin(m.pitch);
        const fwdZ = Math.cos(m.yaw) * Math.cos(m.pitch);
        const rightX = -Math.cos(m.yaw);
        const rightZ = Math.sin(m.yaw);

        const shkX = (Math.random() - 0.5) * this._shake * 0.03;
        const shkY = (Math.random() - 0.5) * this._shake * 0.03;
        const camX = m.px - fwdX * 5.8 + rightX * 1.15 + shkX;
        const camY = Math.max(1.2, m.py + 2.55 - fwdY * 2.2 + shkY);
        const camZ = m.pz - fwdZ * 5.8 + rightZ * 1.15;
        this._camera.transform.position = new Laya.Vector3(camX, camY, camZ);
        this._camera.transform.lookAt(
            new Laya.Vector3(m.px + fwdX * 14 + rightX * 0.6, m.py + 1.55 + fwdY * 14, m.pz + fwdZ * 14 + rightZ * 0.6),
            new Laya.Vector3(0, 1, 0),
            false,
            true
        );

        // 3. Sync 3D Enemy Rigs
        const aliveEnemyIds = new Set<number>();
        for (const e of m.enemies) {
            if (!e.alive) continue;
            aliveEnemyIds.add(e.id);
            let rig = this._enemyRigs.get(e.id);
            if (!rig) {
                rig = this._createEnemyRig(e);
                this._enemyRigs.set(e.id, rig);
            }
            rig.root.transform.localPosition = new Laya.Vector3(e.x, e.y, e.z);
            rig.root.transform.localRotationEuler = new Laya.Vector3(0, (e.yaw * 180) / Math.PI, 0);
            const eStride = e.kind === 'flyer' ? 0 : Math.sin(this._time * 10 + e.id) * 24;
            rig.legL.transform.localRotationEuler = new Laya.Vector3(eStride, 0, 0);
            rig.legR.transform.localRotationEuler = new Laya.Vector3(-eStride, 0, 0);
            rig.bodyMat.albedoColor = Scene3DHelper.hexColor(e.flashTimer > 0 ? '#FFFFFF' : rig.baseHex);
        }
        for (const [id, rig] of this._enemyRigs) {
            if (!aliveEnemyIds.has(id)) {
                rig.root.destroy(true);
                this._enemyRigs.delete(id);
            }
        }

        // 4. Sync 3D Bullets
        const aliveBullets = new Set<number>();
        for (const b of m.bullets) {
            if (!b.active) continue;
            aliveBullets.add(b.id);
            let node = this._bulletNodes.get(b.id);
            if (!node) {
                const mat = b.fromPlayer ? (b.overdrive ? this._matOdBullet : this._matPlayerBullet) : this._matEnemyBullet;
                const d = b.overdrive ? 0.34 : b.fromPlayer ? 0.24 : 0.32;
                node = Scene3DHelper.addSphere(this._scene, d, mat, b.x, b.y, b.z);
                this._bulletNodes.set(b.id, node);
            }
            node.transform.localPosition = new Laya.Vector3(b.x, b.y, b.z);
        }
        for (const [id, node] of this._bulletNodes) {
            if (!aliveBullets.has(id)) {
                node.destroy(true);
                this._bulletNodes.delete(id);
            }
        }

        // 5. Sync 3D Pickups
        const alivePickups = new Set<number>();
        for (const pk of m.pickups) {
            if (!pk.active) continue;
            alivePickups.add(pk.id);
            let node = this._pickupNodes.get(pk.id);
            if (!node) {
                node = Scene3DHelper.addBox(this._scene, 0.55, 0.55, 0.55, pk.kind === 'hp' ? this._matPickupHp : this._matPickupOd, pk.x, pk.y, pk.z);
                this._pickupNodes.set(pk.id, node);
            }
            node.transform.localPosition = new Laya.Vector3(pk.x, pk.y + Math.sin(this._time * 5 + pk.id) * 0.22, pk.z);
            node.transform.localRotationEuler = new Laya.Vector3(25, this._time * 120, 0);
        }
        for (const [id, node] of this._pickupNodes) {
            if (!alivePickups.has(id)) {
                node.destroy(true);
                this._pickupNodes.delete(id);
            }
        }
    }

    // ==================== Commercial Icon-First 2D HUD Overlay ====================

    private _renderHud(): void {
        const g = this._hud.graphics;
        g.clear();
        const m = this._model;

        // 1. 3D-Projected Floating Comic Damage Popups (Exact 00:01 Bold Yellow Numbers!)
        for (const p of this._popups) {
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, p.wx, p.wy, p.wz);
            if (!pt.visible) continue;
            const alpha = Math.min(1, (p.life / p.maxLife) * 1.8);
            VfxDraw.withAlpha(g, alpha, () => {
                VfxDraw.drawText(g, p.text, pt.x, pt.y, `bold ${p.size}px PingFang SC`, p.color, '#18181B', 4);
            });
        }

        // 2. Enemy Overhead Mini HP Bars (only when damaged or boss!)
        for (const e of m.enemies) {
            if (!e.alive || (e.hp >= e.maxHp && e.kind !== 'boss')) continue;
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, e.x, e.y + e.height + 0.55, e.z);
            if (!pt.visible) continue;
            const bw = e.kind === 'boss' ? 88 : 48;
            UiKit.drawCapsuleGauge(g, pt.x - bw * 0.5, pt.y - 5, bw, 9, e.hp / e.maxHp, e.hp / e.maxHp, e.kind === 'boss' ? '#F43F5E' : '#FACC15', '#FFFFFF', '#18181B', '#090B12', 0);
            if (e.kind === 'boss') UiIcons.drawCrown(g, pt.x, pt.y - 16, 10, '#FACC15', '#18181B');
        }

        // 3. Hurt & Overdrive Screen Vignette
        if (this._hurtFlash > 0.01) {
            VfxDraw.withAlpha(g, this._hurtFlash * 0.38, () => {
                g.drawRect(0, 0, 26, H, '#EF4444');
                g.drawRect(W - 26, 0, 26, H, '#EF4444');
                g.drawRect(0, 0, W, 22, '#EF4444');
                g.drawRect(0, H - 22, W, 22, '#EF4444');
            });
        }
        if (m.isOverdriveActive) {
            VfxDraw.withAlpha(g, 0.22 + Math.sin(this._time * 14) * 0.08, () => {
                g.drawRect(0, 0, 14, H, '#FACC15');
                g.drawRect(W - 14, 0, 14, H, '#FACC15');
            });
        }

        // 4. Center Dynamic TPS Crosshair + Hitmarker
        if (this._phase === 'play') {
            const cx = W * 0.5;
            const cy = H * 0.5;
            const gap = 8 + m.recoil * 14;
            const col = m.isOverdriveActive ? '#FACC15' : '#FFFFFF';
            g.drawLine(cx - gap - 9, cy, cx - gap, cy, col, 2.8);
            g.drawLine(cx + gap, cy, cx + gap + 9, cy, col, 2.8);
            g.drawLine(cx, cy - gap - 9, cx, cy - gap, col, 2.8);
            g.drawLine(cx, cy + gap, cx, cy + gap + 9, col, 2.8);
            g.drawCircle(cx, cy, 2.5, col, '#18181B', 1);

            if (this._hitMarker > 0.01) {
                const hc = this._hitMarkerKill ? '#FACC15' : '#EF4444';
                const d = 14 + (1 - this._hitMarker) * 8;
                VfxDraw.withAlpha(g, this._hitMarker, () => {
                    g.drawLine(cx - d, cy - d, cx - 5, cy - 5, hc, 3.2);
                    g.drawLine(cx + d, cy - d, cx + 5, cy - 5, hc, 3.2);
                    g.drawLine(cx - d, cy + d, cx - 5, cy + 5, hc, 3.2);
                    g.drawLine(cx + d, cy + d, cx + 5, cy + 5, hc, 3.2);
                });
            }
        }

        // 5. Top-Left Rounded HP + Jetpack Fuel Capsules (Zero Words!)
        UiKit.drawRoundedCard(g, 18, 16, 212, 42, 21, '#181C2E', '#FACC15', '#090B12', 2.8, 4, 0.12);
        UiIcons.drawShield(g, 40, 37, 11, m.hp <= 30 ? '#EF4444' : '#4ADE80', '#090B12');
        UiKit.drawCapsuleGauge(g, 58, 30, 118, 14, m.hp / m.maxHp, this._hpTrail, m.hp <= 30 ? '#EF4444' : '#4ADE80', '#FFFFFF', '#0B0E1A', '#090B12', m.hp <= 30 ? 0.6 : 0);
        VfxDraw.drawText(g, `${Math.ceil(m.hp)}`, 198, 28, 'bold 16px PingFang SC', '#FFFFFF', 'transparent', 0);

        UiKit.drawRoundedCard(g, 18, 66, 174, 30, 15, '#181C2E', '#38BDF8', '#090B12', 2.2, 3, 0.1);
        UiIcons.drawFlame(g, 36, 81, 9, '#38BDF8');
        UiKit.drawCapsuleGauge(g, 52, 75, 108, 12, m.jetFuel / 100, this._jetTrail, '#38BDF8', '#E0F2FE', '#0B0E1A', '#090B12', 0);

        // 6. Top-Center Wave Pill + Enemy Pips + Combo Flame
        UiKit.drawRoundedCard(g, W * 0.5 - 116, 14, 232, 46, 23, '#181C2E', '#FACC15', '#090B12', 2.8, 4, 0.12);
        g.drawPath(W * 0.5 - 106, 21, roundRectPath(56, 32, 16), { fillStyle: '#FACC15' }, { strokeStyle: '#14110F', lineWidth: 2 });
        VfxDraw.drawText(g, `W${m.waveIndex + 1}`, W * 0.5 - 78, 28, 'bold 17px PingFang SC', '#14110F', 'transparent', 0);
        const totalE = m.enemies.length;
        const pGap = Math.min(20, 140 / Math.max(1, totalE));
        const px0 = W * 0.5 + 32 - ((totalE - 1) * pGap) * 0.5;
        for (let i = 0; i < totalE; i++) {
            const e = m.enemies[i];
            if (e.kind === 'boss') {
                if (e.alive) UiIcons.drawCrown(g, px0 + i * pGap, 37, 7, '#F43F5E', '#FEF08A');
                else g.drawCircle(px0 + i * pGap, 37, 4, '#334155');
            } else {
                g.drawCircle(px0 + i * pGap, 37, e.alive ? 5.2 : 3.5, e.alive ? '#FB7185' : '#334155', '#090B12', 1.4);
            }
        }
        if (m.combo >= 2 && m.comboTimer > 0) {
            UiKit.drawRoundedCard(g, W * 0.5 - 52, 68, 104, 34, 17, '#7C2D12', '#FACC15', '#090B12', 2.4, 3, 0.14);
            UiIcons.drawFlame(g, W * 0.5 - 24, 85, 11, '#FB923C');
            VfxDraw.drawText(g, `×${m.combo}`, W * 0.5 + 14, 75, 'bold 20px PingFang SC', '#FEF08A', '#14110F', 2);
        }

        // 7. Top-Right Circular Icon Buttons
        const sndBtn = UiKit.drawCircleButton(g, {
            cx: SOUND_CX,
            cy: SOUND_CY,
            r: 22,
            fill: '#1E243B',
            lipColor: '#0F1322',
            border: '#475569',
            borderW: 2.5,
            activeGlow: '#38BDF8',
            spring: this._ui.getSpring('sound_btn'),
        });
        UiIcons.drawSound(g, sndBtn.cx, sndBtn.cy, 11 * sndBtn.scale, this._sfx.muted, '#F8FAFC');

        const pauseBtn = UiKit.drawCircleButton(g, {
            cx: PAUSE_CX,
            cy: PAUSE_CY,
            r: 22,
            fill: '#1E243B',
            lipColor: '#0F1322',
            border: '#FACC15',
            borderW: 2.5,
            activeGlow: '#FACC15',
            spring: this._ui.getSpring('pause_btn'),
        });
        UiIcons.drawPause(g, pauseBtn.cx, pauseBtn.cy, 11 * pauseBtn.scale, '#FEF08A');

        // 8. Exact 00:00 Bottom-Center `OVERDRIVE 123` Iconic Pill Gauge!
        const odReady = m.overdrive >= 100 || m.isOverdriveActive;
        const odBtn = UiKit.drawSquircleButton(g, {
            x: OD_PILL_X,
            y: OD_PILL_Y,
            w: OD_PILL_W,
            h: OD_PILL_H,
            r: 22,
            fill: m.isOverdriveActive ? '#F59E0B' : odReady ? '#FACC15' : '#261C15',
            lipColor: m.isOverdriveActive ? '#B45309' : odReady ? '#CA8A04' : '#140F0B',
            border: odReady ? '#FEF08A' : '#785A42',
            borderW: 2.8,
            activeGlow: '#FACC15',
            active: odReady,
            spring: this._ui.getSpring('od_btn'),
        });
        if (!odReady) {
            UiKit.drawCapsuleGauge(g, OD_PILL_X + 12, OD_PILL_Y + 30, OD_PILL_W - 24, 7, m.overdrive / 100, this._odTrail, '#FACC15', '#FEF08A', '#140F0B', '#090B12', 0);
        }
        VfxDraw.drawText(
            g,
            `OVERDRIVE ${Math.round(m.overdrive)}`,
            odBtn.cx - 8,
            odBtn.cy - (odReady ? 10 : 14),
            'bold 16px PingFang SC',
            odReady ? '#14110F' : '#FEF3C7',
            'transparent',
            0
        );
        UiKit.drawKeycapBadge(g, odBtn.cx + 84, odBtn.cy, 'E', !odReady);

        // 9. Modals (Title / Pause / Result)
        if (this._phase === 'title') this._drawTitleModal(g);
        else if (this._phase === 'pause') this._drawPauseModal(g);
        else if (this._phase === 'result') this._drawResultModal(g);

        this._ui.drawRipples(g);
    }

    private _drawTitleModal(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.56 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#0F172A'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        UiKit.drawRoundedCard(g, W * 0.5 - 290, 150, 580, 428, 30, '#1B1F33', '#FACC15', '#090B12', 4, 8, 0.14);
        UiIcons.drawCrosshair(g, W * 0.5, 214, 24, '#FACC15');
        VfxDraw.drawText(g, 'VOXEL OVERDRIVE', W * 0.5, 250, 'bold 40px PingFang SC', '#FACC15', '#14110F', 5);
        VfxDraw.drawText(g, '体素牛仔 3D TPS', W * 0.5, 302, 'bold 18px PingFang SC', '#BAE6FD', 'transparent', 0);

        const chips = [
            { tag: 'WASD · 空格喷射', icon: 'jet' },
            { tag: 'LMB · 右键翻滚', icon: 'aim' },
            { tag: 'E · OVERDRIVE', icon: 'od' },
        ];
        for (let i = 0; i < 3; i++) {
            const cx = W * 0.5 - 178 + i * 178;
            UiKit.drawRoundedCard(g, cx - 80, 356, 160, 74, 18, '#262C47', '#475569', '#090B12', 2.2, 3, 0.08);
            if (chips[i].icon === 'jet') UiIcons.drawFlame(g, cx, 382, 13, '#38BDF8');
            else if (chips[i].icon === 'aim') UiIcons.drawCrosshair(g, cx, 382, 13, '#FACC15');
            else UiIcons.drawCrown(g, cx, 382, 13, '#FACC15', '#090B12');
            VfxDraw.drawText(g, chips[i].tag, cx, 404, 'bold 13px PingFang SC', '#F8FAFC', 'transparent', 0);
        }

        const btn = UiKit.drawSquircleButton(g, {
            x: W * 0.5 - 140,
            y: 476,
            w: 280,
            h: 72,
            r: 24,
            fill: '#FACC15',
            lipColor: '#CA8A04',
            border: '#14110F',
            borderW: 3.6,
            activeGlow: '#FEF08A',
            active: true,
            spring: this._ui.getSpring('start_btn'),
        });
        UiIcons.drawPlay(g, btn.cx - 56, btn.cy, 17 * btn.scale, '#14110F', '#14110F');
        VfxDraw.drawText(g, 'PLAY 3D', btn.cx + 22, btn.cy - 14, 'bold 26px PingFang SC', '#14110F', 'transparent', 0);
        g.restore();
    }

    private _drawPauseModal(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.56, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        UiKit.drawRoundedCard(g, W * 0.5 - 170, H * 0.5 - 92, 340, 184, 28, '#1B1F33', '#FACC15', '#090B12', 3.5, 6, 0.12);
        UiIcons.drawPause(g, W * 0.5, H * 0.5 - 48, 16, '#FACC15');
        const b1 = UiKit.drawCircleButton(g, { cx: W * 0.5 - 88, cy: H * 0.5 + 16, r: 36, fill: '#4ADE80', lipColor: '#15803D', spring: this._ui.getSpring('p_resume') });
        UiIcons.drawPlay(g, b1.cx + 2, b1.cy, 16 * b1.scale, '#14110F', '#14110F');
        const b2 = UiKit.drawCircleButton(g, { cx: W * 0.5 + 88, cy: H * 0.5 + 16, r: 36, fill: '#FACC15', lipColor: '#CA8A04', spring: this._ui.getSpring('p_restart') });
        UiIcons.drawReset(g, b2.cx, b2.cy, 16 * b2.scale, '#14110F');
        g.restore();
    }

    private _drawResultModal(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.68, () => g.drawRect(0, 0, W, H, '#090D16'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        const win = this._model.won;
        UiKit.drawRoundedCard(g, W * 0.5 - 230, 166, 460, 382, 30, '#1B1F33', win ? '#4ADE80' : '#EF4444', '#090B12', 4, 8, 0.14);
        if (win) UiIcons.drawCrown(g, W * 0.5, 232, 30, '#FACC15', '#14110F');
        else UiIcons.drawCrosshair(g, W * 0.5, 232, 26, '#EF4444');
        VfxDraw.drawText(g, win ? 'VICTORY!' : 'DEFEATED', W * 0.5, 274, 'bold 36px PingFang SC', win ? '#86EFAC' : '#FCA5A5', '#14110F', 4);

        const stats = [
            { label: 'SCORE', val: `${this._model.score}` },
            { label: 'KILLS', val: `${this._model.kills}` },
            { label: 'WAVE', val: `${this._model.waveIndex + 1}/${VTPS_WAVES.length}` },
        ];
        for (let i = 0; i < 3; i++) {
            const cx = W * 0.5 - 134 + i * 134;
            UiKit.drawRoundedCard(g, cx - 58, 344, 116, 70, 16, '#262C47', '#475569', '#090B12', 2.2, 3, 0.08);
            VfxDraw.drawText(g, stats[i].label, cx, 356, 'bold 12px PingFang SC', '#94A3B8', 'transparent', 0);
            VfxDraw.drawText(g, stats[i].val, cx, 380, 'bold 22px PingFang SC', '#FACC15', 'transparent', 0);
        }

        const btn = UiKit.drawSquircleButton(g, {
            x: W * 0.5 - 120,
            y: 444,
            w: 240,
            h: 70,
            r: 22,
            fill: '#FACC15',
            lipColor: '#CA8A04',
            border: '#14110F',
            borderW: 3.5,
            active: true,
            spring: this._ui.getSpring('res_retry'),
        });
        UiIcons.drawReset(g, btn.cx - 46, btn.cy, 16 * btn.scale, '#14110F');
        VfxDraw.drawText(g, 'PLAY AGAIN', btn.cx + 22, btn.cy - 12, 'bold 22px PingFang SC', '#14110F', 'transparent', 0);
        g.restore();
    }
}
