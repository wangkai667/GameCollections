/**
 * Modular 3D World, Per-Kind Independent Enemy Pool (ID-Bound Zero-Flicker), True 3D Mage/Spire Skins
 * & Dual-Orientation Camera Controller for 《星穹魔塔 / Arcane Spire》.
 */

import { GlbInstance, Scene3DHelper } from '../framework/mvp/Scene3DHelper';
import {
    MT_SKIN_MAP,
    MT_SPIRE_SKIN_MAP,
    MT_WORLDS,
    MtSkinId,
    MtSpireSkinId,
} from './MageTowerConfig';
import { MageTowerModel, MT_FIXED_DT, MtEnemy, MtEnemyKind } from './MageTowerModel';
import { MageTowerVfx, MtQualityTier } from './MageTowerVfx';

type EnemyRigGroup = 'goblin' | 'caster' | 'golem' | 'boss';

interface EnemyPoolSlot {
    group: EnemyRigGroup;
    inUseById: number | null;
    root: Laya.Sprite3D;
    fallbackRoot: Laya.Sprite3D;
    body: Laya.Sprite3D;
    head: Laya.Sprite3D;
    accentA: Laya.Sprite3D;
    accentB: Laya.Sprite3D;
    shadow: Laya.Sprite3D;
    bodyMr: Laya.MeshRenderer;
    headMr: Laya.MeshRenderer;
    accentAMr: Laya.MeshRenderer;
    accentBMr: Laya.MeshRenderer;
    glbHolder: Laya.Sprite3D;
    glbInst: GlbInstance | null;
    archetypeAura: Laya.Sprite3D;
    archetypeAuraMr: Laya.MeshRenderer;
    specialProp: Laya.Sprite3D;
    specialPropMr: Laya.MeshRenderer;
    shieldDome: Laya.Sprite3D;
    chillRing: Laya.Sprite3D;
    activeKind: MtEnemyKind | null;
    flashing: boolean;
    chilled: boolean;
}

interface CrystalPoolSlot {
    root: Laya.Sprite3D;
    fallback: Laya.Sprite3D;
    glbHolder: Laya.Sprite3D;
    glbInst: GlbInstance | null;
    ring: Laya.Sprite3D;
    ringMr: Laya.MeshRenderer;
    beacon: Laya.Sprite3D;
    beaconMr: Laya.MeshRenderer;
}

interface DeathBurstSlot {
    root: Laya.Sprite3D;
    core: Laya.Sprite3D;
    coreMr: Laya.MeshRenderer;
    ring: Laya.Sprite3D;
    x: number;
    z: number;
    vx: number;
    vz: number;
    scale: number;
    life: number;
    maxLife: number;
}

interface SparkSlot {
    node: Laya.Sprite3D;
    mr: Laya.MeshRenderer;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
}

function getRigGroup(kind: MtEnemyKind): EnemyRigGroup {
    if (kind === 'boss') return 'boss';
    if (kind === 'golem' || kind === 'siege') return 'golem';
    if (kind === 'caster' || kind === 'priest') return 'caster';
    return 'goblin';
}

export class MageTowerScene3D {
    public readonly scene: Laya.Scene3D;
    public readonly camera: Laya.Camera;
    public readonly vfx: MageTowerVfx;

    public trauma = 0;
    public fovPunch = 0;
    public orientCheckMode = false;

    private _sunLight!: Laya.DirectionLightCom;
    private _groundNode!: Laya.Sprite3D;
    private _groundMr!: Laya.MeshRenderer;
    private _groundTex: Laya.Texture2D | null = null;
    private _groundMat: Laya.BlinnPhongMaterial | null = null;
    private _biomePropsRoot!: Laya.Sprite3D;
    private _biomeMats: Laya.Material[] = [];

    private _castleRoot!: Laya.Sprite3D;
    private _castleFallback!: Laya.Sprite3D;
    private _castleBaseRing!: Laya.Sprite3D;
    private _castleBaseRingMat!: Laya.UnlitMaterial;
    private readonly _castleTierPylons: Laya.Sprite3D[] = [];
    private readonly _cornerWisps: Laya.Sprite3D[] = [];
    private readonly _wispHaloMrs: Laya.MeshRenderer[] = [];

    private _mageRoot!: Laya.Sprite3D;
    private _mageFallback!: Laya.Sprite3D;
    private _mageRobeMr!: Laya.MeshRenderer;
    private _mageHatMr!: Laya.MeshRenderer;
    private _mageEyeLMr!: Laya.MeshRenderer;
    private _mageEyeRMr!: Laya.MeshRenderer;
    private _mageStaffOrb!: Laya.Sprite3D;
    private _mageStaffOrbMr!: Laya.MeshRenderer;
    private _mageFootHalo!: Laya.Sprite3D;
    private _mageFootHaloMat!: Laya.UnlitMaterial;
    private _mageGrimoireRoot!: Laya.Sprite3D;
    private readonly _grimoireOrbMrs: Laya.MeshRenderer[] = [];

    private _castleGlb: GlbInstance | null = null;
    private _mageGlb: GlbInstance | null = null;
    private _prefabs: Record<EnemyRigGroup, Laya.Prefab | null> = {
        goblin: null,
        caster: null,
        golem: null,
        boss: null,
    };
    private _treePrefab: Laya.Prefab | null = null;
    private _obeliskPrefab: Laya.Prefab | null = null;
    private _modelsLoaded = false;

    private _rangeRingNode!: Laya.Sprite3D;
    private _flameRingNode!: Laya.Sprite3D;
    private _flameRingMat!: Laya.UnlitMaterial;

    private readonly _orbNodes: Laya.Sprite3D[] = [];
    private readonly _projNodes: Array<{ node: Laya.Sprite3D; mr: Laya.MeshRenderer }> = [];
    private readonly _crystalPool: CrystalPoolSlot[] = [];
    private readonly _sparkPool: SparkSlot[] = [];
    private readonly _deathPool: DeathBurstSlot[] = [];

    // P0 FIX: Per-kind independent enemy pools + stable entity ID binding (max 74 skeletons vs 288, zero splice flicker!)
    private readonly _enemyPools: Record<EnemyRigGroup, EnemyPoolSlot[]> = {
        goblin: [],
        caster: [],
        golem: [],
        boss: [],
    };
    private readonly _activeEnemySlots = new Map<number, EnemyPoolSlot>();
    private readonly _seenAliveIds = new Set<number>();

    private _sparkCursor = 0;
    private _deathCursor = 0;
    private _mageCastAnimTimer = 0;
    private _mageVisualYawRad = 0;
    private _mageUltPulse = 0;
    private _mageUltKind: 'meteor' | 'frost' = 'meteor';
    private _currentWorldIdx = -1;
    private _currentSkinId: MtSkinId = 'arcane_violet';
    private _currentSpireSkinId: MtSpireSkinId = 'stone_keep';
    private _bossTrail = 1;

    // Shared cached materials (zero per-frame material allocation!)
    private _matFlashWhite!: Laya.UnlitMaterial;
    private _matChillIce!: Laya.BlinnPhongMaterial;
    private _matShadow!: Laya.UnlitMaterial;
    private _matBoltPlayer!: Laya.UnlitMaterial;
    private _matBoltCrit!: Laya.UnlitMaterial;
    private _matBoltEnemy!: Laya.UnlitMaterial;
    private _matSparkGold!: Laya.UnlitMaterial;
    private _matSparkPurple!: Laya.UnlitMaterial;
    private _matSparkCyan!: Laya.UnlitMaterial;
    private _matDustPuff!: Laya.UnlitMaterial;
    private _matDeathEmber!: Laya.UnlitMaterial;
    private _matDeathGold!: Laya.UnlitMaterial;
    private _matChillAura!: Laya.UnlitMaterial;
    private _matShieldDome!: Laya.UnlitMaterial;
    private _matObeliskBeacon!: Laya.UnlitMaterial;
    private _matShrineGold!: Laya.UnlitMaterial;
    private _matShrineCyan!: Laya.UnlitMaterial;
    private readonly _auraMats: Record<string, Laya.UnlitMaterial> = {};
    private readonly _skinFallbackMats = new Map<MtSkinId, { robe: Laya.BlinnPhongMaterial; eye: Laya.UnlitMaterial; orb: Laya.UnlitMaterial }>();
    private readonly _skinGlbMats = new Map<MtSkinId, Laya.Material[][]>();
    private readonly _spireGlowMats = new Map<MtSpireSkinId, Laya.UnlitMaterial>();
    private readonly _enemyMats: Record<MtEnemyKind, { body: Laya.BlinnPhongMaterial; head: Laya.BlinnPhongMaterial; accent: Laya.UnlitMaterial }> =
        {} as Record<MtEnemyKind, { body: Laya.BlinnPhongMaterial; head: Laya.BlinnPhongMaterial; accent: Laya.UnlitMaterial }>;

    private readonly _tmpCamPos = new Laya.Vector3();
    private readonly _tmpCamTarget = new Laya.Vector3();
    private readonly _tmpUp = new Laya.Vector3(0, 1, 0);
    private readonly _tmpV1 = new Laya.Vector3();
    private readonly _tmpV2 = new Laya.Vector3();
    private readonly _tmpV3 = new Laya.Vector3();
    private readonly _rayScratch = new Laya.Ray(new Laya.Vector3(), new Laya.Vector3());
    private readonly _rayPtScratch = new Laya.Vector2();

    private _onContextLost: ((e: Event) => void) | null = null;
    private _onContextLostCallback: (() => void) | null = null;

    constructor(qualityPref: 'auto' | MtQualityTier, onContextLost?: () => void) {
        this._onContextLostCallback = onContextLost ?? null;
        this.scene = new Laya.Scene3D();
        Laya.stage.addChildAt(this.scene, 0);

        this.scene.ambientMode = Laya.AmbientMode.SolidColor;
        this.scene.ambientColor = Scene3DHelper.hexColor('#6F8B78');
        this.scene.enableFog = true;
        this.scene.fogMode = Laya.FogMode.Linear;
        this.scene.fogColor = Scene3DHelper.hexColor('#2B513D');
        this.scene.fogStart = 32;
        this.scene.fogEnd = 74;

        const sunSp = new Laya.Sprite3D();
        this._sunLight = sunSp.addComponent(Laya.DirectionLightCom);
        this._sunLight.color = Scene3DHelper.hexColor('#FFF6D8');
        this._sunLight.intensity = 1.18;
        sunSp.transform.localRotationEuler = new Laya.Vector3(-56, 36, 0);
        this.scene.addChild(sunSp);

        const fillSp = new Laya.Sprite3D();
        const fill = fillSp.addComponent(Laya.DirectionLightCom);
        fill.color = Scene3DHelper.hexColor('#A5B4FC');
        fill.intensity = 0.44;
        fillSp.transform.localRotationEuler = new Laya.Vector3(-34, -142, 0);
        this.scene.addChild(fillSp);

        this.camera = new Laya.Camera(0, 0.5, 135);
        this.camera.clearFlag = Laya.CameraClearFlags.SolidColor;
        this.camera.clearColor = Scene3DHelper.hexColor('#203E2E');
        this.camera.fieldOfView = 42;
        this.scene.addChild(this.camera);

        this._initSharedMaterials();
        this._buildArenaAndPools();
        this.vfx = new MageTowerVfx(this.scene);
        this.vfx.qualityMode = qualityPref;
        this._bindWebGLRecovery();
    }

    public get bossTrail(): number {
        return this._bossTrail;
    }

    public set bossTrail(v: number) {
        this._bossTrail = v;
    }

    public get mageVisualYawRad(): number {
        return this._mageVisualYawRad;
    }

    public set mageVisualYawRad(v: number) {
        this._mageVisualYawRad = v;
    }

    public triggerMageCast(durationSec = 0.55, ultPulse = 0, kind: 'meteor' | 'frost' = 'meteor'): void {
        this._mageCastAnimTimer = Math.max(this._mageCastAnimTimer, durationSec);
        if (ultPulse > 0) {
            this._mageUltPulse = Math.max(this._mageUltPulse, ultPulse);
            this._mageUltKind = kind;
        }
    }

    private _bindWebGLRecovery(): void {
        try {
            const canvas = (Laya.Browser?.canvas?.source ?? null) as HTMLCanvasElement | null;
            if (canvas && typeof canvas.addEventListener === 'function') {
                this._onContextLost = (e: Event) => {
                    e.preventDefault();
                    this._onContextLostCallback?.();
                };
                canvas.addEventListener('webglcontextlost', this._onContextLost, false);
            }
        } catch {
            // headless safe
        }
    }

    private _initSharedMaterials(): void {
        this._matFlashWhite = Scene3DHelper.makeUnlitMat('#FFFFFF', 1);
        this._matChillIce = Scene3DHelper.makeLitMat('#67E8F9', null, 1, 1, 0.3, 0.45);
        this._matBoltPlayer = Scene3DHelper.makeUnlitMat('#C084FC', 1);
        this._matBoltCrit = Scene3DHelper.makeUnlitMat('#FACC15', 1);
        this._matBoltEnemy = Scene3DHelper.makeUnlitMat('#38BDF8', 1);
        this._matSparkGold = Scene3DHelper.makeUnlitMat('#FDE047', 1);
        this._matSparkPurple = Scene3DHelper.makeUnlitMat('#E879F9', 1);
        this._matSparkCyan = Scene3DHelper.makeUnlitMat('#67E8F9', 1);
        this._matDustPuff = Scene3DHelper.makeUnlitMat('#CBD5E1', 0.65);
        this._matDeathEmber = Scene3DHelper.makeUnlitMat('#C084FC', 0.92);
        this._matDeathGold = Scene3DHelper.makeUnlitMat('#FACC15', 0.96);
        this._matShieldDome = Scene3DHelper.makeUnlitMat('#38BDF8', 0.30);
        this._matObeliskBeacon = Scene3DHelper.makeUnlitMat('#E879F9', 0.96);
        this._matShrineGold = Scene3DHelper.makeUnlitMat('#FACC15', 0.96);
        this._matShrineCyan = Scene3DHelper.makeUnlitMat('#38BDF8', 0.96);

        const shadowTex = Scene3DHelper.createCanvasTexture(64, (ctx, s) => {
            const grd = ctx.createRadialGradient(s * 0.5, s * 0.5, 2, s * 0.5, s * 0.5, s * 0.48);
            grd.addColorStop(0, 'rgba(0,0,0,0.52)');
            grd.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grd;
            ctx.fillRect(0, 0, s, s);
        });
        this._matShadow = Scene3DHelper.makeDecalMat(shadowTex, '#000000', 0.65, false);

        const fxRingTex = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            const cx = s * 0.5;
            const grd = ctx.createRadialGradient(cx, cx, s * 0.30, cx, cx, s * 0.49);
            grd.addColorStop(0, 'rgba(255,255,255,0)');
            grd.addColorStop(0.7, 'rgba(255,255,255,0.85)');
            grd.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = grd;
            ctx.beginPath();
            ctx.arc(cx, cx, s * 0.49, 0, Math.PI * 2);
            ctx.fill();
        });
        this._flameRingMat = Scene3DHelper.makeDecalMat(fxRingTex, '#FB923C', 0.01, true);
        this._matChillAura = Scene3DHelper.makeDecalMat(fxRingTex, '#67E8F9', 0.78, true);

        const auraColors: Record<string, string> = {
            imp: '#C084FC',
            caster: '#38BDF8',
            golem: '#FB923C',
            bomber: '#EF4444',
            priest: '#FACC15',
            slime: '#4ADE80',
            siege: '#F97316',
            treasure: '#FDE047',
            boss_behemoth: '#F43F5E',
            boss_scorpion: '#F59E0B',
            boss_frost_titan: '#38BDF8',
            boss_void_weaver: '#C084FC',
            obelisk: '#E879F9',
        };
        for (const [k, hex] of Object.entries(auraColors)) {
            this._auraMats[k] = Scene3DHelper.makeDecalMat(fxRingTex, hex, 0.68, true);
        }

        const mkEnemyMat = (body: string, head: string, accent: string) => ({
            body: Scene3DHelper.makeLitMat(body),
            head: Scene3DHelper.makeLitMat(head),
            accent: Scene3DHelper.makeUnlitMat(accent, 0.96),
        });
        this._enemyMats.goblin = mkEnemyMat('#4B5563', '#65C466', '#FEF08A');
        this._enemyMats.imp = mkEnemyMat('#4C1D95', '#7C3AED', '#FB923C');
        this._enemyMats.caster = mkEnemyMat('#1E3A8A', '#312E81', '#38BDF8');
        this._enemyMats.golem = mkEnemyMat('#64748B', '#475569', '#F97316');
        this._enemyMats.bomber = mkEnemyMat('#991B1B', '#DC2626', '#FEF08A');
        this._enemyMats.priest = mkEnemyMat('#1E3A5F', '#E2E8F0', '#FACC15');
        this._enemyMats.slime = mkEnemyMat('#16A34A', '#4ADE80', '#BBF7D0');
        this._enemyMats.siege = mkEnemyMat('#334155', '#475569', '#FB923C');
        this._enemyMats.treasure = mkEnemyMat('#B45309', '#FACC15', '#FEF08A');
        this._enemyMats.boss = mkEnemyMat('#7F1D1D', '#1E293B', '#FACC15');

        // Pre-cache all Mage & Spire skin materials (zero runtime allocation!)
        for (const id of Object.keys(MT_SKIN_MAP) as MtSkinId[]) {
            const sk = MT_SKIN_MAP[id];
            this._skinFallbackMats.set(id, {
                robe: Scene3DHelper.makeLitMat(sk.robeHex),
                eye: Scene3DHelper.makeUnlitMat(sk.eyeHex, 1),
                orb: Scene3DHelper.makeUnlitMat(sk.staffHex, 1),
            });
        }
        for (const id of Object.keys(MT_SPIRE_SKIN_MAP) as MtSpireSkinId[]) {
            const sp = MT_SPIRE_SKIN_MAP[id];
            this._spireGlowMats.set(id, Scene3DHelper.makeUnlitMat(sp.glowHex, 0.65));
        }
    }

    private _buildArenaAndPools(): void {
        const initGroundMat = Scene3DHelper.makeLitMat('#FFFFFF', null, 16, 16, 0.04, 0.06);
        this._groundMat = initGroundMat;
        this._groundNode = Scene3DHelper.addMeshNode(this.scene, Scene3DHelper.getUnitPlane(), initGroundMat, 62, 1, 62, 0, 0, 0);
        this._groundMr = this._groundNode.getComponent(Laya.MeshRenderer)!;

        this._biomePropsRoot = new Laya.Sprite3D();
        this.scene.addChild(this._biomePropsRoot);

        // Glowing White Range Ring
        const ringTex = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            ctx.clearRect(0, 0, s, s);
            const cx = s * 0.5;
            const r = s * 0.465;
            ctx.beginPath();
            ctx.arc(cx, cx, r, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.22)';
            ctx.lineWidth = 10;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx, cx, r, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.94)';
            ctx.lineWidth = 4;
            ctx.stroke();
        });
        const rangeMat = Scene3DHelper.makeDecalMat(ringTex, '#FFFFFF', 0.86, false);
        this._rangeRingNode = Scene3DHelper.addGroundDecal(this.scene, 17, 17, rangeMat, 0, 0.04, 0);

        this._flameRingNode = Scene3DHelper.addGroundDecal(this.scene, 4, 4, this._flameRingMat, 0, 0.08, 0);
        this._flameRingNode.active = false;

        this._buildCastleAndMage();

        // Orbiting Arcane Orbs Pool (6)
        const orbMat = Scene3DHelper.makeUnlitMat('#38BDF8', 1);
        const orbGlowMat = Scene3DHelper.makeUnlitMat('#E0F2FE', 0.55);
        for (let i = 0; i < 6; i++) {
            const orbRoot = new Laya.Sprite3D();
            Scene3DHelper.addSphere(orbRoot, 0.62, orbMat, 0, 0, 0);
            Scene3DHelper.addSphere(orbRoot, 0.92, orbGlowMat, 0, 0, 0);
            orbRoot.active = false;
            this.scene.addChild(orbRoot);
            this._orbNodes.push(orbRoot);
        }

        // Projectile Pool (60)
        for (let i = 0; i < 60; i++) {
            const p = Scene3DHelper.addSphere(this.scene, 0.38, this._matBoltPlayer, 0, -20, 0);
            p.active = false;
            this._projNodes.push({ node: p, mr: p.getComponent(Laya.MeshRenderer)! });
        }

        // P0 FIX: Per-Kind Independent Enemy Pools (48 Goblin + 14 Caster + 10 Golem + 2 Boss = 74 total max!)
        const poolCounts: Record<EnemyRigGroup, number> = { goblin: 48, caster: 14, golem: 10, boss: 2 };
        for (const group of ['goblin', 'caster', 'golem', 'boss'] as EnemyRigGroup[]) {
            for (let i = 0; i < poolCounts[group]; i++) {
                this._enemyPools[group].push(this._createEnemyPoolSlot(group));
            }
        }

        // Hit Spark Pool (64)
        for (let i = 0; i < 64; i++) {
            const sp = Scene3DHelper.addBox(this.scene, 0.2, 0.2, 0.2, this._matSparkGold, 0, -20, 0);
            sp.active = false;
            this._sparkPool.push({ node: sp, mr: sp.getComponent(Laya.MeshRenderer)!, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.3 });
        }

        // Death Pop-Burst Pool (18)
        for (let i = 0; i < 18; i++) {
            const dRoot = new Laya.Sprite3D();
            dRoot.active = false;
            const dCore = Scene3DHelper.addSphere(dRoot, 0.92, this._matDeathEmber, 0, 0.65, 0);
            const dRing = Scene3DHelper.addGroundDecal(dRoot, 1.8, 1.8, this._flameRingMat, 0, 0.07, 0);
            this.scene.addChild(dRoot);
            this._deathPool.push({
                root: dRoot,
                core: dCore,
                coreMr: dCore.getComponent(Laya.MeshRenderer)!,
                ring: dRing,
                x: 0,
                z: 0,
                vx: 0,
                vz: 0,
                scale: 1,
                life: 0,
                maxLife: 0.32,
            });
        }

        // Interactive 3D Shrines / Void Obelisks Pool (4)
        for (let i = 0; i < 4; i++) {
            const cRoot = new Laya.Sprite3D();
            cRoot.active = false;
            const cFallback = new Laya.Sprite3D();
            Scene3DHelper.addBox(cFallback, 0.72, 1.9, 0.72, this._matShrineCyan, 0, 0.95, 0, 45);
            cRoot.addChild(cFallback);
            const cGlbHolder = new Laya.Sprite3D();
            cRoot.addChild(cGlbHolder);
            const cRing = Scene3DHelper.addGroundDecal(cRoot, 2.7, 2.7, this._auraMats.caster, 0, 0.08, 0);
            const cBeacon = Scene3DHelper.addSphere(cRoot, 0.44, this._matShrineGold, 0, 2.55, 0);
            this.scene.addChild(cRoot);
            this._crystalPool.push({
                root: cRoot,
                fallback: cFallback,
                glbHolder: cGlbHolder,
                glbInst: null,
                ring: cRing,
                ringMr: cRing.getComponent(Laya.MeshRenderer)!,
                beacon: cBeacon,
                beaconMr: cBeacon.getComponent(Laya.MeshRenderer)!,
            });
        }
    }

    private _createEnemyPoolSlot(group: EnemyRigGroup): EnemyPoolSlot {
        const root = new Laya.Sprite3D();
        root.active = false;
        const shadow = Scene3DHelper.addGroundDecal(root, 1.2, 1.2, this._matShadow, 0, 0.05, 0);
        const fallbackRoot = new Laya.Sprite3D();
        root.addChild(fallbackRoot);
        const body = Scene3DHelper.addBox(fallbackRoot, 0.65, 0.75, 0.55, this._enemyMats.goblin.body, 0, 0.42, 0);
        const head = Scene3DHelper.addSphere(fallbackRoot, 0.65, this._enemyMats.goblin.head, 0, 1.05, 0);
        const accentA = Scene3DHelper.addBox(fallbackRoot, 0.22, 0.22, 0.22, this._enemyMats.goblin.accent, -0.22, 1.35, 0.12);
        const accentB = Scene3DHelper.addBox(fallbackRoot, 0.22, 0.22, 0.22, this._enemyMats.goblin.accent, 0.22, 1.35, 0.12);
        const glbHolder = new Laya.Sprite3D();
        root.addChild(glbHolder);

        const archetypeAura = Scene3DHelper.addGroundDecal(root, 1.6, 1.6, this._auraMats.imp, 0, 0.075, 0);
        archetypeAura.active = false;
        const specialProp = Scene3DHelper.addSphere(glbHolder, 0.34, this._matShrineGold, 0, 1.55, 0.28);
        specialProp.active = false;
        const shieldDome = Scene3DHelper.addSphere(root, 1.95, this._matShieldDome, 0, 1.05, 0);
        shieldDome.active = false;
        const chillRing = Scene3DHelper.addGroundDecal(root, 1.9, 1.9, this._matChillAura, 0, 0.09, 0);
        chillRing.active = false;

        this.scene.addChild(root);
        return {
            group,
            inUseById: null,
            root,
            fallbackRoot,
            body,
            head,
            accentA,
            accentB,
            shadow,
            bodyMr: body.getComponent(Laya.MeshRenderer)!,
            headMr: head.getComponent(Laya.MeshRenderer)!,
            accentAMr: accentA.getComponent(Laya.MeshRenderer)!,
            accentBMr: accentB.getComponent(Laya.MeshRenderer)!,
            glbHolder,
            glbInst: null,
            archetypeAura,
            archetypeAuraMr: archetypeAura.getComponent(Laya.MeshRenderer)!,
            specialProp,
            specialPropMr: specialProp.getComponent(Laya.MeshRenderer)!,
            shieldDome,
            chillRing,
            activeKind: null,
            flashing: false,
            chilled: false,
        };
    }

    private _buildCastleAndMage(): void {
        this._castleRoot = new Laya.Sprite3D();
        this.scene.addChild(this._castleRoot);

        const stoneLight = Scene3DHelper.makeLitMat('#94A3B8');
        const stoneMid = Scene3DHelper.makeLitMat('#64748B');
        const stoneDark = Scene3DHelper.makeLitMat('#334155');
        const doorMat = Scene3DHelper.makeLitMat('#1E293B');
        const shieldRim = Scene3DHelper.makeLitMat('#EAB308');
        const shieldCore = Scene3DHelper.makeLitMat('#38BDF8');

        Scene3DHelper.addGroundDecal(this._castleRoot, 4.6, 4.6, this._matShadow, 0, 0.04, 0);

        // Spire Skin Glowing Base Ring
        const baseRingTex = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(c, c, s * 0.43, 0, Math.PI * 2);
            ctx.stroke();
        });
        this._castleBaseRingMat = Scene3DHelper.makeDecalMat(baseRingTex, '#FB923C', 0.45, true);
        this._castleBaseRing = Scene3DHelper.addGroundDecal(this._castleRoot, 4.2, 4.2, this._castleBaseRingMat, 0, 0.07, 0);

        this._castleFallback = new Laya.Sprite3D();
        this._castleRoot.addChild(this._castleFallback);
        Scene3DHelper.addBox(this._castleFallback, 2.75, 0.32, 2.75, stoneDark, 0, 0.16, 0);
        Scene3DHelper.addBox(this._castleFallback, 2.35, 1.55, 2.35, stoneMid, 0, 1.05, 0);
        Scene3DHelper.addBox(this._castleFallback, 2.55, 0.28, 2.55, stoneLight, 0, 1.88, 0);
        Scene3DHelper.addBox(this._castleFallback, 1.85, 0.12, 1.85, stoneDark, 0, 2.02, 0);
        Scene3DHelper.addBox(this._castleFallback, 0.72, 0.92, 0.18, doorMat, 0, 0.62, 1.18);
        Scene3DHelper.addCylinder(this._castleFallback, 1.05, 0.16, shieldRim, 0, 1.18, 1.24).transform.localRotationEuler =
            new Laya.Vector3(90, 0, 0);
        Scene3DHelper.addCylinder(this._castleFallback, 0.78, 0.20, shieldCore, 0, 1.18, 1.26).transform.localRotationEuler =
            new Laya.Vector3(90, 0, 0);

        Scene3DHelper.addBox(this._castleRoot, 1.92, 0.24, 1.92, stoneDark, 0, 2.15, 0);

        // 4 Mid-Run Evolution Pylons (rise & glow as in-run upgrade tiers unlock!)
        const pylonMat = Scene3DHelper.makeUnlitMat('#FACC15', 0.88);
        const pylonCoords: Array<[number, number]> = [
            [-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9],
        ];
        for (const [px, pz] of pylonCoords) {
            const pRoot = new Laya.Sprite3D();
            pRoot.transform.localPosition = new Laya.Vector3(px, 0, pz);
            Scene3DHelper.addBox(pRoot, 0.28, 1.15, 0.28, stoneDark, 0, 0.58, 0, 45);
            Scene3DHelper.addSphere(pRoot, 0.30, pylonMat, 0, 1.38, 0);
            pRoot.active = false;
            this._castleRoot.addChild(pRoot);
            this._castleTierPylons.push(pRoot);
        }

        // 4 Layered Corner Brazier Wisps
        const wispCoreMat = Scene3DHelper.makeUnlitMat('#FEF08A', 1);
        const wispHaloMat = Scene3DHelper.makeUnlitMat('#FB923C', 0.46);
        const wispCoords: Array<[number, number]> = [
            [-1.18, -1.18], [1.18, -1.18], [-1.18, 1.18], [1.18, 1.18],
        ];
        for (const [wx, wz] of wispCoords) {
            const wispRoot = new Laya.Sprite3D();
            wispRoot.transform.localPosition = new Laya.Vector3(wx, 2.86, wz);
            Scene3DHelper.addSphere(wispRoot, 0.16, wispCoreMat, 0, 0, 0);
            const halo = Scene3DHelper.addSphere(wispRoot, 0.30, wispHaloMat, 0, 0.04, 0);
            this._wispHaloMrs.push(halo.getComponent(Laya.MeshRenderer)!);
            this._castleRoot.addChild(wispRoot);
            this._cornerWisps.push(wispRoot);
        }

        // Chibi Mage perched on castle battlements
        this._mageRoot = new Laya.Sprite3D();
        this._mageRoot.transform.localPosition = new Laya.Vector3(0, 2.26, 0);
        this._castleRoot.addChild(this._mageRoot);
        this._mageFallback = new Laya.Sprite3D();
        this._mageRoot.addChild(this._mageFallback);

        const initMats = this._skinFallbackMats.get('arcane_violet')!;
        const faceMat = Scene3DHelper.makeLitMat('#0F172A');
        const staffWood = Scene3DHelper.makeLitMat('#92400E');

        const robe = Scene3DHelper.addCylinder(this._mageFallback, 0.82, 0.76, initMats.robe, 0, 0.38, 0);
        this._mageRobeMr = robe.getComponent(Laya.MeshRenderer)!;
        Scene3DHelper.addSphere(this._mageFallback, 0.56, faceMat, 0, 0.88, 0.04);
        const eyeL = Scene3DHelper.addSphere(this._mageFallback, 0.11, initMats.eye, -0.11, 0.90, 0.28);
        const eyeR = Scene3DHelper.addSphere(this._mageFallback, 0.11, initMats.eye, 0.11, 0.90, 0.28);
        this._mageEyeLMr = eyeL.getComponent(Laya.MeshRenderer)!;
        this._mageEyeRMr = eyeR.getComponent(Laya.MeshRenderer)!;
        Scene3DHelper.addCylinder(this._mageFallback, 1.08, 0.12, initMats.robe, 0, 1.12, 0);
        const hatTop = Scene3DHelper.addCylinder(this._mageFallback, 0.54, 0.62, initMats.robe, 0, 1.44, -0.04);
        hatTop.transform.localRotationEuler = new Laya.Vector3(-12, 0, 0);
        this._mageHatMr = hatTop.getComponent(Laya.MeshRenderer)!;
        Scene3DHelper.addCylinder(this._mageFallback, 0.10, 1.25, staffWood, 0.52, 0.78, 0.16);

        const staffOrbRoot = new Laya.Sprite3D();
        staffOrbRoot.transform.localPosition = new Laya.Vector3(0.68, 1.48, 0.28);
        const orbCore = Scene3DHelper.addSphere(staffOrbRoot, 0.20, initMats.orb, 0, 0, 0);
        Scene3DHelper.addSphere(staffOrbRoot, 0.36, Scene3DHelper.makeUnlitMat('#E879F9', 0.34), 0, 0, 0);
        this._mageRoot.addChild(staffOrbRoot);
        this._mageStaffOrb = staffOrbRoot;
        this._mageStaffOrbMr = orbCore.getComponent(Laya.MeshRenderer)!;

        // Tower Summit Heroic Foot Halo + Orbiting Crown Motes
        const haloTex = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const cx = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(cx, cx, s * 0.42, 0, Math.PI * 2);
            ctx.stroke();
        });
        this._mageFootHaloMat = Scene3DHelper.makeDecalMat(haloTex, '#FACC15', 0.42, true);
        this._mageFootHalo = Scene3DHelper.addGroundDecal(this._castleRoot, 2.25, 2.25, this._mageFootHaloMat, 0, 2.31, 0);

        this._mageGrimoireRoot = new Laya.Sprite3D();
        this._mageGrimoireRoot.transform.localPosition = new Laya.Vector3(0, 3.25, 0);
        this._castleRoot.addChild(this._mageGrimoireRoot);
        const moteCoords: Array<[number, number, number]> = [
            [0.98, 0.12, 0],
            [-0.98, -0.04, 0],
            [0, 0.08, 0.98],
        ];
        for (const [mx, my, mz] of moteCoords) {
            const m = Scene3DHelper.addSphere(this._mageGrimoireRoot, 0.12, initMats.orb, mx, my, mz);
            this._grimoireOrbMrs.push(m.getComponent(Laya.MeshRenderer)!);
        }
    }

    /** Load all 8 Tripo+Mixamo GLBs (works for Web/TapTap `assets/models` AND WeChat `subpackages/models`). */
    public loadTripoGlbModelsAsync(forceReload = false): void {
        if (this._modelsLoaded && !forceReload) return;
        this._modelsLoaded = true;
        const base =
            ((globalThis as { __MT_ASSET_BASE_MODELS__?: string }).__MT_ASSET_BASE_MODELS__ || 'assets/models').replace(/\/$/, '');

        Scene3DHelper.loadGlbPrefab(`${base}/castle_tower.glb`).then((prefab) => {
            if (!prefab || !this.scene || this.scene.destroyed || this._castleGlb) return;
            this._castleGlb = Scene3DHelper.instantiateGlb(prefab, this._castleRoot, 2.65, -90, 1.32);
            this._castleFallback.active = false;
            this.applySpireSkinVisuals(this._currentSpireSkinId);
        });

        Scene3DHelper.loadGlbPrefab(`${base}/mage_hero.glb`).then((prefab) => {
            if (!prefab || !this.scene || this.scene.destroyed || this._mageGlb) return;
            const inst = Scene3DHelper.instantiateGlb(prefab, this._mageRoot, 1.95, -90, 0);
            Scene3DHelper.playGlbAnim(inst, 'idle', 1.0, true);
            this._mageGlb = inst;
            this._mageFallback.active = false;
            this._buildMageSkinGlbCache(inst);
            this.applyMageSkinVisuals(this._currentSkinId);
        });

        const loadEnemyRig = (group: EnemyRigGroup, file: string, anim: string, spd: number): void => {
            Scene3DHelper.loadGlbPrefab(`${base}/${file}`).then((prefab) => {
                if (!prefab || !this.scene || this.scene.destroyed) return;
                this._prefabs[group] = prefab;
                // Warm up 1st slot per group immediately so first spawn in battle never stutters!
                const slots = this._enemyPools[group];
                for (let i = 0; i < Math.min(slots.length, group === 'boss' ? 2 : 4); i++) {
                    if (!slots[i].glbInst) {
                        const inst = Scene3DHelper.instantiateGlb(prefab, slots[i].glbHolder, 1.0, -90, 0);
                        if (inst) {
                            slots[i].glbInst = inst;
                            Scene3DHelper.playGlbAnim(inst, anim, spd, true);
                            if (slots[i].root.active) slots[i].fallbackRoot.active = false;
                        }
                    }
                }
            });
        };

        loadEnemyRig('goblin', 'enemy_goblin.glb', 'run', 1.15);
        loadEnemyRig('caster', 'enemy_caster.glb', 'walk', 1.0);
        loadEnemyRig('golem', 'enemy_golem.glb', 'walk', 1.0);
        loadEnemyRig('boss', 'enemy_boss.glb', 'walk', 1.0);

        Scene3DHelper.loadGlbPrefab(`${base}/prop_fantasy_tree.glb`).then((prefab) => {
            if (!prefab || !this.scene || this.scene.destroyed) return;
            this._treePrefab = prefab;
            if (this._currentWorldIdx >= 0) this.applyWorldBiome(this._currentWorldIdx, true);
        });

        Scene3DHelper.loadGlbPrefab(`${base}/prop_rune_obelisk.glb`).then((prefab) => {
            if (!prefab || !this.scene || this.scene.destroyed) return;
            this._obeliskPrefab = prefab;
            for (const cSlot of this._crystalPool) {
                if (!cSlot.glbInst) {
                    cSlot.glbInst = Scene3DHelper.instantiateGlb(prefab, cSlot.glbHolder, 2.25, 0, 0);
                    cSlot.fallback.active = false;
                }
            }
            if (this._currentWorldIdx >= 0) this.applyWorldBiome(this._currentWorldIdx, true);
        });
    }

    /** Clone & tint original PBR materials per skin ID so all 6 3D Mage Skins look genuinely distinct! */
    private _buildMageSkinGlbCache(inst: GlbInstance): void {
        this._skinGlbMats.clear();
        for (const id of Object.keys(MT_SKIN_MAP) as MtSkinId[]) {
            const sk = MT_SKIN_MAP[id];
            if (id === 'arcane_violet') continue;
            const tint = Scene3DHelper.hexColor(sk.tintHex, 1);
            const perRenderer: Laya.Material[][] = [];
            for (const slot of inst.renderers) {
                const clonedList: Laya.Material[] = [];
                for (const m of slot.orig) {
                    const cloned = m.clone() as Laya.Material & { albedoColor?: Laya.Color; baseColor?: Laya.Color };
                    if (cloned.albedoColor) cloned.albedoColor = tint;
                    else if (cloned.baseColor) cloned.baseColor = tint;
                    clonedList.push(cloned);
                }
                perRenderer.push(clonedList);
            }
            this._skinGlbMats.set(id, perRenderer);
        }
    }

    public applyMageSkinVisuals(skinId: MtSkinId): void {
        this._currentSkinId = skinId;
        const skin = MT_SKIN_MAP[skinId] ?? MT_SKIN_MAP.arcane_violet;
        const cached = this._skinFallbackMats.get(skinId) ?? this._skinFallbackMats.get('arcane_violet')!;
        this._mageRobeMr.sharedMaterial = cached.robe;
        this._mageHatMr.sharedMaterial = cached.robe;
        this._mageEyeLMr.sharedMaterial = cached.eye;
        this._mageEyeRMr.sharedMaterial = cached.eye;
        this._mageStaffOrbMr.sharedMaterial = cached.orb;
        for (let i = 0; i < this._grimoireOrbMrs.length; i++) {
            this._grimoireOrbMrs[i].sharedMaterial = cached.orb;
        }
        if (this._mageFootHaloMat) {
            this._mageFootHaloMat.albedoColor = Scene3DHelper.hexColor(skin.staffHex, 0.52);
        }
        if (this._mageGlb) {
            const custom = this._skinGlbMats.get(skinId);
            if (custom) {
                for (let i = 0; i < this._mageGlb.renderers.length; i++) {
                    this._mageGlb.renderers[i].r.sharedMaterials = custom[i];
                }
            } else {
                for (let i = 0; i < this._mageGlb.renderers.length; i++) {
                    this._mageGlb.renderers[i].r.sharedMaterials = this._mageGlb.renderers[i].orig;
                }
            }
        }
    }

    public applySpireSkinVisuals(skinId: MtSpireSkinId): void {
        this._currentSpireSkinId = skinId;
        const sp = MT_SPIRE_SKIN_MAP[skinId] ?? MT_SPIRE_SKIN_MAP.stone_keep;
        this._castleBaseRingMat.albedoColor = Scene3DHelper.hexColor(sp.glowHex, 0.52);
        const wMat = this._spireGlowMats.get(skinId) ?? this._spireGlowMats.get('stone_keep')!;
        for (let i = 0; i < this._wispHaloMrs.length; i++) {
            this._wispHaloMrs[i].sharedMaterial = wMat;
        }
    }

    public applyWorldBiome(worldIndex: number, forceRebuild = false): void {
        if (!forceRebuild && this._currentWorldIdx === worldIndex) return;
        this._currentWorldIdx = worldIndex;
        const ws = MT_WORLDS[worldIndex] ?? MT_WORLDS[0];

        this.scene.ambientColor = Scene3DHelper.hexColor(ws.ambientHex);
        this.scene.fogColor = Scene3DHelper.hexColor(ws.fogHex);
        this._sunLight.color = Scene3DHelper.hexColor(ws.sunHex);
        this.camera.clearColor = Scene3DHelper.hexColor(ws.skyHex);
        this.vfx.applyBiome(worldIndex);

        // P0 FIX: Properly destroy old ground Texture2D & biome materials to eliminate WebGL leaks!
        const oldTex = this._groundTex;
        const oldMat = this._groundMat;
        const checkerTex = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            const half = s * 0.5;
            ctx.fillStyle = ws.checkerA;
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = ws.checkerB;
            ctx.fillRect(0, 0, half, half);
            ctx.fillRect(half, half, half, half);
        });
        const newGroundMat = Scene3DHelper.makeLitMat('#FFFFFF', checkerTex, 16, 16, 0.04, 0.05);
        this._groundMr.sharedMaterial = newGroundMat;
        this._groundTex = checkerTex;
        this._groundMat = newGroundMat;
        if (oldMat) oldMat.destroy();
        if (oldTex) oldTex.destroy();

        this._biomePropsRoot.destroyChildren();
        for (let i = 0; i < this._biomeMats.length; i++) this._biomeMats[i].destroy();
        this._biomeMats.length = 0;

        const mainMat = Scene3DHelper.makeLitMat(ws.propMain);
        const accentMat = Scene3DHelper.makeLitMat(ws.propAccent);
        const trunkMat = Scene3DHelper.makeLitMat('#6B4423');
        const crystalGlow = Scene3DHelper.makeUnlitMat(ws.accentHex, 0.92);
        this._biomeMats.push(mainMat, accentMat, trunkMat, crystalGlow);

        for (let i = 0; i < 24; i++) {
            const angle = (i / 24) * Math.PI * 2 + (i % 2) * 0.08;
            const r = 16.0 + (i % 3) * 2.2;
            const px = Math.cos(angle) * r;
            const pz = Math.sin(angle) * r;
            const scale = 0.85 + (i % 4) * 0.22;

            if (worldIndex === 0) {
                if (i % 6 === 0 && this._obeliskPrefab) {
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, 3.1 * scale, i * 43, 0);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else if (this._treePrefab) {
                    const tr = Scene3DHelper.instantiateGlb(this._treePrefab, this._biomePropsRoot, 3.2 * scale, i * 57, 0);
                    tr.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    Scene3DHelper.addCylinder(this._biomePropsRoot, 0.45 * scale, 1.2 * scale, trunkMat, px, 0.6 * scale, pz);
                    Scene3DHelper.addSphere(this._biomePropsRoot, 1.9 * scale, mainMat, px, 1.65 * scale, pz);
                }
            } else if (worldIndex === 1) {
                if (this._obeliskPrefab) {
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, 2.9 * scale, i * 37, 0);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    Scene3DHelper.addBox(this._biomePropsRoot, 1.4 * scale, 2.6 * scale, 1.2 * scale, mainMat, px, 1.3 * scale, pz, i * 27);
                }
            } else if (worldIndex === 2) {
                if (this._obeliskPrefab && i % 2 === 0) {
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, 3.3 * scale, i * 41, 0);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else if (this._treePrefab) {
                    const tr = Scene3DHelper.instantiateGlb(this._treePrefab, this._biomePropsRoot, 2.8 * scale, i * 63, 0);
                    tr.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    Scene3DHelper.addBox(this._biomePropsRoot, 0.85 * scale, 2.8 * scale, 0.85 * scale, crystalGlow, px, 1.35 * scale, pz, i * 33);
                }
            } else {
                if (this._obeliskPrefab) {
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, 3.5 * scale, i * 29, 0.45);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    Scene3DHelper.addBox(this._biomePropsRoot, 0.9 * scale, 3.0 * scale, 0.9 * scale, mainMat, px, 1.85 * scale, pz, i * 25);
                }
                Scene3DHelper.addBox(this._biomePropsRoot, 0.42 * scale, 0.42 * scale, 0.42 * scale, crystalGlow, px, 3.85 * scale, pz, 45);
            }
        }
    }

    public spawnSparks(wx: number, wy: number, wz: number, count: number, color: 'gold' | 'purple' | 'cyan' | 'dust'): void {
        const mat =
            color === 'gold' ? this._matSparkGold : color === 'cyan' ? this._matSparkCyan : color === 'dust' ? this._matDustPuff : this._matSparkPurple;
        for (let i = 0; i < count; i++) {
            const slot = this._sparkPool[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparkPool.length;
            slot.node.active = true;
            this._tmpV1.setValue(wx, wy, wz);
            slot.node.transform.localPosition = this._tmpV1;
            slot.mr.sharedMaterial = mat;
            const a = Math.random() * Math.PI * 2;
            const spd = color === 'dust' ? 1.2 + Math.random() * 1.8 : 2.5 + Math.random() * 4.5;
            slot.vx = Math.cos(a) * spd;
            slot.vy = color === 'dust' ? 0.9 + Math.random() * 1.4 : 2.8 + Math.random() * 3.8;
            slot.vz = Math.sin(a) * spd;
            slot.maxLife = color === 'dust' ? 0.24 + Math.random() * 0.12 : 0.28 + Math.random() * 0.16;
            slot.life = slot.maxLife;
        }
    }

    public spawnDeathBurst(wx: number, wz: number, kind: MtEnemyKind = 'goblin', knockX = 0, knockZ = 0): void {
        const slot = this._deathPool[this._deathCursor];
        this._deathCursor = (this._deathCursor + 1) % this._deathPool.length;
        slot.x = wx;
        slot.z = wz;
        slot.vx = knockX * 0.45;
        slot.vz = knockZ * 0.45;
        slot.scale = kind === 'boss' ? 2.6 : kind === 'golem' || kind === 'siege' ? 1.55 : kind === 'imp' ? 0.88 : 1.1;
        slot.maxLife = kind === 'boss' ? 0.46 : 0.30;
        slot.life = slot.maxLife;
        slot.coreMr.sharedMaterial = kind === 'boss' || kind === 'treasure' ? this._matDeathGold : this._matDeathEmber;
        slot.root.active = true;
        this._tmpV1.setValue(wx, 0, wz);
        slot.root.transform.localPosition = this._tmpV1;
    }

    public raycastGround(rawClientX: number, rawClientY: number): { x: number; z: number } | null {
        this._rayPtScratch.setValue(rawClientX, rawClientY);
        this.camera.viewportPointToRay(this._rayPtScratch, this._rayScratch);
        const dirY = this._rayScratch.direction.y;
        if (Math.abs(dirY) <= 0.001) return null;
        const t = -this._rayScratch.origin.y / dirY;
        if (t <= 0 || t >= 120) return null;
        let wx = this._rayScratch.origin.x + this._rayScratch.direction.x * t;
        let wz = this._rayScratch.origin.z + this._rayScratch.direction.z * t;
        const r = Math.hypot(wx, wz);
        if (r > 14.5) {
            wx = (wx / r) * 14.5;
            wz = (wz / r) * 14.5;
        }
        return { x: wx, z: wz };
    }

    /** Per-frame zero-GC 3D sync with dual-orientation camera & ID-bound enemy pools. */
    public sync(
        dt: number,
        time: number,
        isTitle: boolean,
        isPortrait: boolean,
        paused: boolean,
        accum: number,
        shakeEnabled: boolean,
        worldIdx: number,
        skinId: MtSkinId,
        model: MageTowerModel
    ): void {
        if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 2.6);
        if (this.fovPunch > 0) this.fovPunch = Math.max(0, this.fovPunch - dt * 9.5);

        const shakeMult = shakeEnabled ? 1 : 0;
        const shakeAmt = this.trauma * this.trauma * 0.44 * shakeMult;
        const sx = shakeAmt > 0.002 ? (Math.random() - 0.5) * shakeAmt * 2 : 0;
        const sz = shakeAmt > 0.002 ? (Math.random() - 0.5) * shakeAmt * 2 : 0;

        // Dual-Orientation Camera Framing:
        // Portrait 9:16 uses wider vFOV=58 & elevated pull-back so the full circular range ring fits inside 720w above the bottom 37% deck!
        const baseFov = isPortrait ? (isTitle ? 50 : 58) : 42;
        this.camera.fieldOfView = baseFov - this.fovPunch * shakeMult;

        if (this.orientCheckMode) {
            this._tmpCamPos.setValue(0, 7.6, 11.4);
            this._tmpCamTarget.setValue(0, 1.45, 1.1);
        } else if (isTitle) {
            const orbitA = time * 0.22;
            const r = isPortrait ? 16.2 : 13.5;
            const camY = isPortrait ? 13.6 : 11.2;
            this._tmpCamPos.setValue(Math.sin(orbitA) * r, camY, Math.cos(orbitA) * r);
            this._tmpCamTarget.setValue(0, 1.35, isPortrait ? 1.5 : 0);
        } else if (isPortrait) {
            const rScale = Math.max(0, model.stats.range - 8.4) * 0.85;
            this._tmpCamPos.setValue(sx, 26.2 + rScale * 1.35, 22.4 + rScale * 1.1 + sz);
            // Offset target south (+z) so Castle centers cleanly in upper 55% playable arena above bottom 2x3 deck!
            this._tmpCamTarget.setValue(sx * 0.5, 0.3, 5.15 + sz * 0.5);
        } else {
            const rScale = Math.max(0, model.stats.range - 8.4) * 0.65;
            this._tmpCamPos.setValue(sx, 17.8 + rScale * 1.15, 16.4 + rScale + sz);
            this._tmpCamTarget.setValue(sx * 0.5, 0.4, 2.55 + sz * 0.5);
        }
        this.camera.transform.position = this._tmpCamPos;
        this.camera.transform.lookAt(this._tmpCamTarget, this._tmpUp, false);

        // Castle Tier Evolution Pylons (rise at 8 / 20 / 40 in-run upgrades!)
        const activePylons = isTitle ? 4 : model.upgradesBoughtRun >= 40 ? 4 : model.upgradesBoughtRun >= 20 ? 2 : model.upgradesBoughtRun >= 8 ? 1 : 0;
        for (let i = 0; i < this._castleTierPylons.length; i++) {
            const p = this._castleTierPylons[i];
            p.active = i < activePylons;
            if (p.active) {
                const pos = p.transform.localPosition;
                this._tmpV1.setValue(pos.x, Math.sin(time * 3.0 + i * 1.6) * 0.14, pos.z);
                p.transform.localPosition = this._tmpV1;
            }
        }

        // Reactive Castle Corner Wisps & Grimoire
        const streakBoost = !isTitle && model.killStreak >= 5 ? 0.32 : 0;
        const wispScale = 1 + this._mageUltPulse * 0.55 + streakBoost + Math.sin(time * 7) * 0.08;
        for (let i = 0; i < this._cornerWisps.length; i++) {
            const w = this._cornerWisps[i];
            const pos = w.transform.localPosition;
            this._tmpV1.setValue(pos.x, 2.84 + Math.sin(time * 3.8 + i * 1.5) * 0.12 + this._mageUltPulse * 0.14, pos.z);
            w.transform.localPosition = this._tmpV1;
            this._tmpV2.setValue(wispScale, wispScale * 1.15, wispScale);
            w.transform.localScale = this._tmpV2;
        }
        if (this._mageUltPulse > 0) this._mageUltPulse = Math.max(0, this._mageUltPulse - dt * 1.65);
        this._tmpV1.setValue(0, time * 42, 0);
        this._mageGrimoireRoot.transform.localRotationEuler = this._tmpV1;
        this._tmpV2.setValue(0, 3.25 + Math.sin(time * 2.4) * 0.08 + this._mageUltPulse * 0.22, 0);
        this._mageGrimoireRoot.transform.localPosition = this._tmpV2;

        const skinAccent = (MT_SKIN_MAP[skinId] ?? MT_SKIN_MAP.arcane_violet).staffHex;
        const isOverdrive = !isTitle && model.overdriveTimer > 0;
        const haloScale = 2.15 + this._mageUltPulse * 1.25 + (isOverdrive ? 0.55 : 0) + Math.sin(time * (isOverdrive ? 8 : 3.2)) * 0.1;
        this._tmpV1.setValue(haloScale, 1, haloScale);
        this._mageFootHalo.transform.localScale = this._tmpV1;
        this._tmpV2.setValue(0, time * 35, 0);
        this._mageFootHalo.transform.localRotationEuler = this._tmpV2;
        this._mageFootHaloMat.albedoColor = Scene3DHelper.hexColor(
            this._mageUltPulse > 0.2 ? (this._mageUltKind === 'frost' ? '#38BDF8' : '#FB923C') : isOverdrive ? '#FACC15' : skinAccent,
            0.38 + this._mageUltPulse * 0.5 + (isOverdrive ? 0.35 : 0)
        );

        // Smooth Mage yaw tracking & cast recoil
        const targetYaw = isTitle ? Math.sin(time * 0.6) * 0.45 : model.mageYawRad;
        const yawDiff = Math.atan2(Math.sin(targetYaw - this._mageVisualYawRad), Math.cos(targetYaw - this._mageVisualYawRad));
        this._mageVisualYawRad += yawDiff * Math.min(1, dt * 14);
        const yawDeg = (this._mageVisualYawRad * 180) / Math.PI;
        const castRecoil = model.mageCastRecoil;
        this._tmpV1.setValue(0, 2.26 + this._mageUltPulse * 0.24 + castRecoil * 0.05, 0);
        this._mageRoot.transform.localPosition = this._tmpV1;
        this._tmpV2.setValue(castRecoil * 7.5, yawDeg, 0);
        this._mageRoot.transform.localRotationEuler = this._tmpV2;
        this._tmpV1.setValue(0.68, 1.48 + castRecoil * 0.14, 0.28 + castRecoil * 0.26);
        this._mageStaffOrb.transform.localPosition = this._tmpV1;
        const orbSc = 1 + castRecoil * 0.45 + this._mageUltPulse * 0.35;
        this._tmpV2.setValue(orbSc, orbSc, orbSc);
        this._mageStaffOrb.transform.localScale = this._tmpV2;
        if (this._mageCastAnimTimer > 0) this._mageCastAnimTimer = Math.max(0, this._mageCastAnimTimer - dt);
        if (this._mageGlb) {
            if (!isTitle && this._mageCastAnimTimer > 0) {
                Scene3DHelper.playGlbAnim(this._mageGlb, 'cast', 1.75, false, 0.1);
            } else {
                Scene3DHelper.playGlbAnim(this._mageGlb, 'idle', 1.0, false, 0.16);
            }
        }

        // Range ring dynamic scale
        const rangeDiameter = model.stats.range * 2;
        this._tmpV1.setValue(rangeDiameter, 1, rangeDiameter);
        this._rangeRingNode.transform.localScale = this._tmpV1;

        // Orbiting Arcane Orbs
        for (let i = 0; i < this._orbNodes.length; i++) {
            const node = this._orbNodes[i];
            if (i < model.orbs.length && !isTitle) {
                const o = model.orbs[i];
                node.active = true;
                this._tmpV1.setValue(o.x, 1.05 + Math.sin(time * 5 + i) * 0.15, o.z);
                node.transform.localPosition = this._tmpV1;
            } else {
                node.active = false;
            }
        }

        // Frost Dome & Flame Ring VFX
        let frostState = { active: false, radius: 4.0, alpha: 0.22, color: '#67E8F9' };
        let activeRing: { radius: number; alpha: number; color: string } | null = null;
        for (let i = 0; i < model.rings.length; i++) {
            const r = model.rings[i];
            const a = Math.max(0, r.timer / r.maxTimer);
            if (r.kind === 'frost' || r.kind === 'guts') {
                frostState = {
                    active: true,
                    radius: Math.max(4.2, r.radius * 1.18),
                    alpha: Math.min(0.68, a * 0.65),
                    color: r.kind === 'guts' ? '#FDE047' : '#67E8F9',
                };
            } else {
                activeRing = {
                    radius: r.radius,
                    alpha: a * 0.85,
                    color: r.kind === 'boss_slam' ? '#EF4444' : '#FB923C',
                };
            }
        }
        if (!frostState.active && model.shield > 0 && !isTitle) {
            frostState = { active: true, radius: 4.1, alpha: 0.22 + Math.sin(time * 4) * 0.05, color: '#38BDF8' };
        }
        if (activeRing) {
            this._flameRingNode.active = true;
            this._tmpV1.setValue(activeRing.radius * 2, 1, activeRing.radius * 2);
            this._flameRingNode.transform.localScale = this._tmpV1;
            this._flameRingMat.albedoColor = Scene3DHelper.hexColor(activeRing.color, activeRing.alpha);
        } else {
            this._flameRingNode.active = false;
        }

        const interpAlpha = !isTitle && !paused ? Math.min(1, accum / MT_FIXED_DT) : 1;

        // Projectiles
        for (let i = 0; i < this._projNodes.length; i++) {
            const slot = this._projNodes[i];
            if (i < model.projectiles.length && !isTitle) {
                const p = model.projectiles[i];
                slot.node.active = true;
                this._tmpV1.setValue(p.prevX + (p.x - p.prevX) * interpAlpha, p.y, p.prevZ + (p.z - p.prevZ) * interpAlpha);
                slot.node.transform.localPosition = this._tmpV1;
                slot.mr.sharedMaterial = p.fromEnemy ? this._matBoltEnemy : p.isCrit ? this._matBoltCrit : this._matBoltPlayer;
                const sc = p.isCrit ? 1.35 : 1.0;
                this._tmpV2.setValue(0.38 * sc, 0.38 * sc, 0.38 * sc);
                slot.node.transform.localScale = this._tmpV2;
            } else {
                slot.node.active = false;
            }
        }

        // P0 FIX: ID-Bound Per-Kind Enemy Sync (Zero splice flicker, zero runtime Vector3 allocations!)
        this._syncEnemiesIdBound(dt, time, isTitle ? [] : model.enemies, interpAlpha);

        // Sparks
        for (let i = 0; i < this._sparkPool.length; i++) {
            const sp = this._sparkPool[i];
            if (sp.life <= 0) continue;
            sp.life -= dt;
            if (sp.life <= 0) {
                sp.node.active = false;
                continue;
            }
            sp.vy -= 14 * dt;
            const p = sp.node.transform.localPosition;
            this._tmpV1.setValue(p.x + sp.vx * dt, Math.max(0.08, p.y + sp.vy * dt), p.z + sp.vz * dt);
            sp.node.transform.localPosition = this._tmpV1;
            const s = (sp.life / sp.maxLife) * 0.24;
            this._tmpV2.setValue(s, s, s);
            sp.node.transform.localScale = this._tmpV2;
        }

        // Death Pop-Bursts
        for (let i = 0; i < this._deathPool.length; i++) {
            const d = this._deathPool[i];
            if (d.life <= 0) continue;
            d.life -= dt;
            if (d.life <= 0) {
                d.root.active = false;
                continue;
            }
            const t = 1 - d.life / d.maxLife;
            d.x += d.vx * dt;
            d.z += d.vz * dt;
            this._tmpV1.setValue(d.x, 0, d.z);
            d.root.transform.localPosition = this._tmpV1;
            const coreSc = d.scale * (t < 0.25 ? 0.75 + t * 2.2 : Math.max(0.04, 1.3 * (1 - (t - 0.25) / 0.75)));
            this._tmpV2.setValue(coreSc * 1.15, coreSc * (1 - t * 0.55), coreSc * 1.15);
            d.core.transform.localScale = this._tmpV2;
            const ringSc = d.scale * (0.9 + t * 2.4);
            this._tmpV1.setValue(ringSc, 1, ringSc);
            d.ring.transform.localScale = this._tmpV1;
        }

        // Shrines & Void Obelisks
        const crystals = isTitle ? [] : model.crystals;
        for (let i = 0; i < this._crystalPool.length; i++) {
            const cSlot = this._crystalPool[i];
            if (i < crystals.length && crystals[i].alive) {
                const c = crystals[i];
                cSlot.root.active = true;
                this._tmpV1.setValue(c.x, 0, c.z);
                cSlot.root.transform.localPosition = this._tmpV1;
                this._tmpV2.setValue(0, Math.sin(time * 3.4 + c.id) * 0.12, 0);
                cSlot.glbHolder.transform.localPosition = this._tmpV2;
                this._tmpV3.setValue(0, time * 48 + c.id * 37, 0);
                cSlot.glbHolder.transform.localRotationEuler = this._tmpV3;
                cSlot.ringMr.sharedMaterial = c.kind === 'obelisk' ? this._auraMats.obelisk : c.kind === 'gold' ? this._auraMats.treasure : this._auraMats.caster;
                cSlot.beaconMr.sharedMaterial = c.kind === 'obelisk' ? this._matObeliskBeacon : c.kind === 'gold' ? this._matShrineGold : this._matShrineCyan;
                const rPulse = 2.45 + Math.sin(time * 6.2 + c.id) * 0.35;
                this._tmpV1.setValue(rPulse, 1, rPulse);
                cSlot.ring.transform.localScale = this._tmpV1;
                this._tmpV2.setValue(0, 2.55 + Math.sin(time * 5 + c.id) * 0.2, 0);
                cSlot.beacon.transform.localPosition = this._tmpV2;
            } else {
                cSlot.root.active = false;
            }
        }

        // Boss HP trail + VFX update
        const boss = model.getActiveBoss();
        if (boss) {
            const br = Math.max(0, boss.hp / Math.max(1, boss.maxHp));
            this._bossTrail += (br - this._bossTrail) * Math.min(1, dt * 4.5);
        }
        const bossTelegraph =
            boss && boss.bossSlamWindup > 0
                ? { active: true, x: boss.x, z: boss.z, prog: Math.min(1, 1 - boss.bossSlamWindup / 0.85) }
                : { active: false, x: 0, z: 0, prog: 0 };

        this.vfx.update(
            dt,
            time,
            worldIdx,
            frostState,
            bossTelegraph,
            isTitle ? [] : model.projectiles,
            isTitle ? [] : model.orbs
        );
    }

    private _acquireEnemySlot(e: MtEnemy): EnemyPoolSlot | null {
        const existing = this._activeEnemySlots.get(e.id);
        if (existing) return existing;
        const group = getRigGroup(e.kind);
        const pool = this._enemyPools[group];
        for (let i = 0; i < pool.length; i++) {
            if (pool[i].inUseById === null) {
                const slot = pool[i];
                slot.inUseById = e.id;
                this._activeEnemySlots.set(e.id, slot);
                this._configureSlotVisual(slot, e);
                return slot;
            }
        }
        return null;
    }

    private _configureSlotVisual(slot: EnemyPoolSlot, e: MtEnemy): void {
        slot.activeKind = e.kind;
        slot.flashing = false;
        slot.chilled = false;
        slot.root.active = true;

        const prefab = this._prefabs[slot.group];
        if (!slot.glbInst && prefab) {
            slot.glbInst = Scene3DHelper.instantiateGlb(prefab, slot.glbHolder, 1.0, -90, 0);
            const initClip = slot.group === 'goblin' ? 'run' : 'walk';
            Scene3DHelper.playGlbAnim(slot.glbInst, initClip, 1.05, true);
        }
        if (slot.glbInst) {
            slot.glbInst.root.active = true;
            slot.fallbackRoot.active = false;
            Scene3DHelper.setGlbOverrideMat(slot.glbInst, null);
            const sc =
                e.kind === 'boss' ? 3.2 : e.kind === 'golem' || e.kind === 'siege' ? 2.22 : e.kind === 'caster' || e.kind === 'priest' ? 1.88 : e.kind === 'imp' ? 1.24 : e.kind === 'treasure' ? 1.65 : 1.52;
            const eliteMult = e.elite && e.kind !== 'boss' ? 1.18 : 1.0;
            this._tmpV1.setValue(sc * eliteMult, sc * eliteMult, sc * eliteMult);
            slot.glbInst.root.transform.localScale = this._tmpV1;
        } else {
            slot.fallbackRoot.active = true;
            const mats = this._enemyMats[e.kind] ?? this._enemyMats.goblin;
            slot.bodyMr.sharedMaterial = mats.body;
            slot.headMr.sharedMaterial = mats.head;
            slot.accentAMr.sharedMaterial = mats.accent;
            slot.accentBMr.sharedMaterial = mats.accent;
            const fbSc = e.kind === 'boss' ? 2.1 : e.kind === 'golem' || e.kind === 'siege' ? 1.45 : e.kind === 'imp' ? 0.8 : 1.0;
            this._tmpV1.setValue(fbSc, fbSc, fbSc);
            slot.fallbackRoot.transform.localScale = this._tmpV1;
        }

        const shSc = e.kind === 'boss' ? 2.9 : e.kind === 'golem' || e.kind === 'siege' ? 1.9 : 1.2;
        this._tmpV1.setValue(shSc, 1, shSc);
        slot.shadow.transform.localScale = this._tmpV1;

        // Archetype Aura & Distinct Glowing Visual Marker
        const auraKey = e.kind === 'boss' ? `boss_${e.bossArchetype ?? 'behemoth'}` : e.kind;
        const auraMat = this._auraMats[auraKey];
        if (auraMat) {
            slot.archetypeAura.active = true;
            slot.archetypeAuraMr.sharedMaterial = auraMat;
            const aSc = e.kind === 'boss' ? 4.2 : e.kind === 'golem' || e.kind === 'siege' ? 2.3 : 1.55;
            this._tmpV1.setValue(aSc, 1, aSc);
            slot.archetypeAura.transform.localScale = this._tmpV1;
        } else {
            slot.archetypeAura.active = false;
        }

        const showProp = e.kind === 'bomber' || e.kind === 'priest' || e.kind === 'treasure' || e.kind === 'siege' || e.kind === 'caster';
        slot.specialProp.active = showProp;
        if (showProp) {
            slot.specialPropMr.sharedMaterial =
                e.kind === 'bomber' ? this._matDeathEmber : e.kind === 'treasure' || e.kind === 'priest' ? this._matShrineGold : this._matShrineCyan;
            this._tmpV1.setValue(0, e.kind === 'siege' ? 1.9 : 1.65, 0.25);
            slot.specialProp.transform.localPosition = this._tmpV1;
        }
    }

    private _syncEnemiesIdBound(dt: number, time: number, enemies: readonly MtEnemy[], interpAlpha: number): void {
        this._seenAliveIds.clear();

        for (let i = 0; i < enemies.length; i++) {
            const e = enemies[i];
            if (!e.alive) continue;
            this._seenAliveIds.add(e.id);
            const slot = this._acquireEnemySlot(e);
            if (!slot) continue;

            // Attach late-loaded GLB cleanly if prefab finished loading after spawn
            if (!slot.glbInst && this._prefabs[slot.group]) {
                this._configureSlotVisual(slot, e);
            }

            const glb = slot.glbInst;
            const dist = Math.hypot(e.x, e.z);
            const attacking = e.kind !== 'treasure' && dist <= e.attackRange + 0.35;
            const bob = glb ? 0 : Math.abs(Math.sin(e.wobblePhase)) * (e.kind === 'boss' ? 0.14 : 0.18);
            const ex = e.prevX + (e.x - e.prevX) * interpAlpha;
            const ez = e.prevZ + (e.z - e.prevZ) * interpAlpha;
            this._tmpV1.setValue(ex, bob + e.attackWindup * 0.12, ez);
            slot.root.transform.localPosition = this._tmpV1;

            const faceYawDeg = (e.yawRad * 180) / Math.PI;
            const kbSpd = Math.hypot(e.vx, e.vz);
            const recoilF = Math.min(1, kbSpd / 4.2);
            const recoilPitch = -24 * recoilF - e.attackWindup * 14;
            this._tmpV2.setValue(recoilPitch, faceYawDeg, 0);
            slot.root.transform.localRotationEuler = this._tmpV2;

            const sqXZ = (1 + e.hitSquash * 0.22) * (1 - e.attackWindup * 0.08);
            const sqY = (1 - e.hitSquash * 0.17) * (1 + e.attackWindup * 0.18);
            this._tmpV3.setValue(sqXZ, sqY, sqXZ);
            slot.glbHolder.transform.localScale = this._tmpV3;

            if (kbSpd > 2.4 && dt > 0 && Math.random() < dt * 10) {
                this.spawnSparks(ex, 0.16, ez, 1, 'dust');
            }

            if (e.kind === 'boss' && slot.archetypeAura.active) {
                const auraPulse = (e.phase2 ? 1.28 : 0.96) + Math.sin(time * (e.phase2 ? 9 : 4)) * 0.12;
                this._tmpV1.setValue(4.2 * auraPulse, 1, 4.2 * auraPulse);
                slot.archetypeAura.transform.localScale = this._tmpV1;
                this._tmpV2.setValue(0, time * (e.phase2 ? 65 : 28), 0);
                slot.archetypeAura.transform.localRotationEuler = this._tmpV2;
            }

            // Shield Dome visual (Priest shield OR Frost Titan Cryo Armor!)
            const hasShield = e.shieldHp > 1 || (e.bossCryoArmor ?? 0) > 0;
            slot.shieldDome.active = hasShield;
            if (hasShield) {
                const ds = e.kind === 'boss' ? 3.8 : 1.7;
                this._tmpV1.setValue(ds, ds, ds);
                slot.shieldDome.transform.localScale = this._tmpV1;
            }

            if (glb) {
                const clip =
                    slot.group === 'boss'
                        ? e.phase2 || attacking
                            ? 'roar'
                            : 'walk'
                        : slot.group === 'golem'
                          ? attacking
                              ? 'slash'
                              : 'walk'
                          : slot.group === 'caster'
                            ? attacking
                                ? 'cast'
                                : 'walk'
                            : attacking
                              ? 'slash'
                              : 'run';
                const animSpd = e.chillTimer > 0 ? 0.55 : e.kind === 'imp' || e.kind === 'bomber' ? 1.55 : e.kind === 'boss' ? 1.05 : 1.22;
                Scene3DHelper.playGlbAnim(glb, clip, animSpd, false, 0.14);
            }

            const isFlash = e.flashTimer > 0;
            const isChill = e.chillTimer > 0;
            slot.chillRing.active = isChill;
            if (isChill) {
                const cr = e.kind === 'boss' ? 4.4 : e.kind === 'golem' ? 2.6 : 1.75;
                this._tmpV1.setValue(cr, 1, cr);
                slot.chillRing.transform.localScale = this._tmpV1;
            }
            if (isFlash !== slot.flashing || isChill !== slot.chilled) {
                slot.flashing = isFlash;
                slot.chilled = isChill;
                const base = this._enemyMats[e.kind] ?? this._enemyMats.goblin;
                slot.bodyMr.sharedMaterial = isFlash ? this._matFlashWhite : isChill ? this._matChillIce : base.body;
                slot.headMr.sharedMaterial = isFlash ? this._matFlashWhite : isChill ? this._matChillIce : base.head;
                if (glb) {
                    Scene3DHelper.setGlbOverrideMat(glb, isFlash ? this._matFlashWhite : null);
                }
            }
        }

        // Release slots whose enemies died (zero index shifting for surviving enemies!)
        for (const [id, slot] of this._activeEnemySlots.entries()) {
            if (!this._seenAliveIds.has(id)) {
                slot.inUseById = null;
                slot.root.active = false;
                slot.shieldDome.active = false;
                slot.chillRing.active = false;
                this._activeEnemySlots.delete(id);
            }
        }
    }

    public dispose(): void {
        try {
            const canvas = (Laya.Browser?.canvas?.source ?? null) as HTMLCanvasElement | null;
            if (canvas && this._onContextLost) {
                canvas.removeEventListener('webglcontextlost', this._onContextLost);
            }
        } catch {
            // ignore
        }
        if (this._groundMat) this._groundMat.destroy();
        if (this._groundTex) this._groundTex.destroy();
        for (let i = 0; i < this._biomeMats.length; i++) this._biomeMats[i].destroy();
        this.scene.destroy(true);
    }
}
