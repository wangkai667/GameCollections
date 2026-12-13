/**
 * Modular 3D World, Per-Kind Independent Enemy Pool (ID-Bound Zero-Flicker), True 3D Mage/Spire Skins
 * & Dual-Orientation Camera Controller for 《星穹魔塔 / Arcane Spire》.
 */

import { GlbInstance, Scene3DHelper } from '../framework/mvp/Scene3DHelper';
import {
    MT_BOON_MAP,
    MT_SKIN_MAP,
    MT_SPIRE_SKIN_MAP,
    MT_WORLDS,
    MtBoonId,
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
    eliteCrown: Laya.Sprite3D;
    castOrb: Laya.Sprite3D;
    castOrbMr: Laya.MeshRenderer;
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
    private _fillLight!: Laya.DirectionLightCom;
    private _spireLight!: Laya.PointLightCom;
    private _combatLight!: Laya.PointLightCom;
    private _combatLightNode!: Laya.Sprite3D;
    private _combatLightTimer = 0;
    private _combatLightMax = 0.35;
    private _combatLightPeak = 3.8;
    private _groundNode!: Laya.Sprite3D;
    private _groundMr!: Laya.MeshRenderer;
    private _groundTex: Laya.Texture2D | null = null;
    private _groundMat: Laya.BlinnPhongMaterial | null = null;
    private _plazaNode!: Laya.Sprite3D;
    private _plazaMr!: Laya.MeshRenderer;
    private _plazaTex: Laya.Texture2D | null = null;
    private _plazaMat: Laya.BlinnPhongMaterial | null = null;
    private _biomePropsRoot!: Laya.Sprite3D;
    private _biomeMats: Laya.Material[] = [];
    private _persistentBiomeMats: Laya.Material[] = [];

    private _castleRoot!: Laya.Sprite3D;
    private _castleFallback!: Laya.Sprite3D;
    private _castleBaseRing!: Laya.Sprite3D;
    private _castleBaseRingMat!: Laya.UnlitMaterial;
    private readonly _castleTierPylons: Array<{
        root: Laya.Sprite3D;
        fallback: Laya.Sprite3D;
        glbHolder: Laya.Sprite3D;
        glbInst: GlbInstance | null;
        crystal: Laya.Sprite3D;
        riseProg: number;
    }> = [];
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
    private _matDeathRing!: Laya.UnlitMaterial;
    private _matChillAura!: Laya.UnlitMaterial;
    private _matShieldDome!: Laya.UnlitMaterial;
    private _matObeliskBeacon!: Laya.UnlitMaterial;
    private _matShrineGold!: Laya.UnlitMaterial;
    private _matShrineCyan!: Laya.UnlitMaterial;
    private _matGlowHaloViolet!: Laya.UnlitMaterial;
    private _matGlowHaloGold!: Laya.UnlitMaterial;
    private _matGlowHaloCyan!: Laya.UnlitMaterial;
    private _matEliteCrown!: Laya.UnlitMaterial;
    private _matBossEnrage!: Laya.UnlitMaterial;
    private _matResFlame!: Laya.UnlitMaterial;
    private _matResFrost!: Laya.UnlitMaterial;
    private _matResArcane!: Laya.UnlitMaterial;
    private _matResGold!: Laya.UnlitMaterial;
    private _lastResonanceKey = '';
    private readonly _auraMats: Record<string, Laya.UnlitMaterial> = {};
    private readonly _skinFallbackMats = new Map<MtSkinId, { robe: Laya.BlinnPhongMaterial; eye: Laya.UnlitMaterial; orb: Laya.UnlitMaterial }>();
    private readonly _skinGlbMats = new Map<MtSkinId, Laya.Material[][]>();
    private readonly _spireGlbMats = new Map<MtSpireSkinId, Laya.Material[][]>();
    private readonly _spireGlowMats = new Map<MtSpireSkinId, Laya.UnlitMaterial>();
    private readonly _enemyMats: Record<MtEnemyKind, { body: Laya.BlinnPhongMaterial; head: Laya.BlinnPhongMaterial; accent: Laya.UnlitMaterial }> =
        {} as Record<MtEnemyKind, { body: Laya.BlinnPhongMaterial; head: Laya.BlinnPhongMaterial; accent: Laya.UnlitMaterial }>;
    private _burnSparkAccum = 0;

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
        this.scene.ambientColor = Scene3DHelper.hexColor('#506A5E');
        this.scene.enableFog = true;
        this.scene.fogMode = Laya.FogMode.Linear;
        this.scene.fogColor = Scene3DHelper.hexColor('#233F35');
        this.scene.fogStart = 21;
        this.scene.fogEnd = 52;

        // Key Sun Light with Real-Time Soft Shadows!
        const sunSp = new Laya.Sprite3D();
        this._sunLight = sunSp.addComponent(Laya.DirectionLightCom);
        this._sunLight.color = Scene3DHelper.hexColor('#FFF0C8');
        this._sunLight.intensity = 1.32;
        this._sunLight.shadowMode = Laya.ShadowMode.SoftLow;
        this._sunLight.shadowResolution = 1024;
        this._sunLight.shadowDistance = 44;
        this._sunLight.shadowStrength = 0.52;
        this._sunLight.shadowDepthBias = 1.4;
        this._sunLight.shadowNormalBias = 0.55;
        sunSp.transform.localRotationEuler = new Laya.Vector3(-52, 38, 0);
        this.scene.addChild(sunSp);

        // Dramatic Biome Rim / Counter-Fill Light for crisp 3D figurine silhouettes
        const fillSp = new Laya.Sprite3D();
        this._fillLight = fillSp.addComponent(Laya.DirectionLightCom);
        this._fillLight.color = Scene3DHelper.hexColor('#93C5FD');
        this._fillLight.intensity = 0.52;
        fillSp.transform.localRotationEuler = new Laya.Vector3(-24, -142, 0);
        this.scene.addChild(fillSp);

        // Heroic Spire Summit Point Light (casts live warm arcane light onto castle battlements & plaza!)
        const spireLightNode = new Laya.Sprite3D();
        spireLightNode.transform.localPosition = new Laya.Vector3(0, 4.4, 0);
        this._spireLight = spireLightNode.addComponent(Laya.PointLightCom);
        this._spireLight.color = Scene3DHelper.hexColor('#E9D5FF');
        this._spireLight.intensity = 1.65;
        this._spireLight.range = 13.5;
        this.scene.addChild(spireLightNode);

        // Dynamic Combat Impact Flash Point Light (snaps to Meteor / Frost / Smite impacts!)
        this._combatLightNode = new Laya.Sprite3D();
        this._combatLightNode.transform.localPosition = new Laya.Vector3(0, 2.2, 0);
        this._combatLight = this._combatLightNode.addComponent(Laya.PointLightCom);
        this._combatLight.color = Scene3DHelper.hexColor('#FB923C');
        this._combatLight.intensity = 0;
        this._combatLight.range = 14;
        this.scene.addChild(this._combatLightNode);

        this.camera = new Laya.Camera(0, 0.5, 140);
        this.camera.clearFlag = Laya.CameraClearFlags.SolidColor;
        this.camera.clearColor = Scene3DHelper.hexColor('#1A302A');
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
            this.triggerCombatLightFlash(0, 3.8, 0, kind === 'frost' ? '#38BDF8' : '#FB923C', 3.4, 0.48);
        }
    }

    /** Pulse the dynamic 3D combat PointLight at any spell/meteor/smite impact coordinate! */
    public triggerCombatLightFlash(wx: number, wy: number, wz: number, hex: string, peakIntensity = 3.8, durSec = 0.34): void {
        if (!this._combatLight) return;
        this._tmpV1.setValue(wx, wy, wz);
        this._combatLightNode.transform.localPosition = this._tmpV1;
        this._combatLight.color = Scene3DHelper.hexColor(hex);
        this._combatLightPeak = peakIntensity;
        this._combatLightMax = Math.max(0.08, durSec);
        this._combatLightTimer = this._combatLightMax;
        this._combatLight.intensity = peakIntensity;
    }

    private _makeAdditiveUnlit(hex: string, alpha = 0.65): Laya.UnlitMaterial {
        const mat = new Laya.UnlitMaterial();
        mat.albedoColor = Scene3DHelper.hexColor(hex, alpha);
        mat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_ADDTIVE;
        mat.depthWrite = false;
        mat.cull = Laya.RenderState.CULL_NONE;
        return mat;
    }

    /** Apply shadow casting + calibrated PBR metallic/roughness (prevents dark muddy glTFPBR without cubemap IBL). */
    private _tuneGlbInstance(inst: GlbInstance, castShadow = true, receiveShadow = true): void {
        for (let i = 0; i < inst.renderers.length; i++) {
            const slot = inst.renderers[i];
            slot.r.castShadow = castShadow;
            slot.r.receiveShadow = receiveShadow;
            for (let m = 0; m < slot.orig.length; m++) {
                const mat = slot.orig[m];
                if (!mat) continue;
                try {
                    if (typeof mat.setFloat === 'function') {
                        mat.setFloat('u_MetallicFactor', 0.22);
                        mat.setFloat('u_RoughnessFactor', 0.78);
                    }
                } catch {
                    // non-glTFPBR fallback
                }
            }
        }
    }

    /** Set color factor + optional emissive glow safely on Laya 3.4 glTFPBR materials. */
    private _applyGlbMaterialTint(
        mat: Laya.Material,
        hex: string,
        emissionHex?: string,
        emissionStrength = 0
    ): void {
        const c = Scene3DHelper.hexColor(hex, 1);
        try {
            if (typeof mat.setVector4 === 'function') {
                mat.setVector4('u_BaseColorFactor', new Laya.Vector4(c.r, c.g, c.b, 1));
            }
            if (typeof mat.setFloat === 'function') {
                mat.setFloat('u_MetallicFactor', 0.22);
                mat.setFloat('u_RoughnessFactor', 0.76);
            }
            if (emissionHex && emissionStrength > 0 && typeof mat.setVector3 === 'function' && typeof mat.setFloat === 'function') {
                const e = Scene3DHelper.hexColor(emissionHex, 1);
                mat.setVector3('u_EmissionFactor', new Laya.Vector3(e.r, e.g, e.b));
                mat.setFloat('u_EmissionStrength', emissionStrength);
            }
        } catch {
            // fallback
        }
        const legacy = mat as Laya.Material & { albedoColor?: Laya.Color };
        if (legacy.albedoColor) legacy.albedoColor = c;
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
        this._matFlashWhite = Scene3DHelper.makeUnlitMat('#FFFBEB', 1);
        this._matChillIce = Scene3DHelper.makeLitMat('#67E8F9', null, 1, 1, 0.3, 0.45);
        this._matBoltPlayer = Scene3DHelper.makeUnlitMat('#F5D0FE', 1);
        this._matBoltCrit = Scene3DHelper.makeUnlitMat('#FEF9C3', 1);
        this._matBoltEnemy = Scene3DHelper.makeUnlitMat('#BAE6FD', 1);
        this._matGlowHaloViolet = this._makeAdditiveUnlit('#A855F7', 0.62);
        this._matGlowHaloGold = this._makeAdditiveUnlit('#F59E0B', 0.72);
        this._matGlowHaloCyan = this._makeAdditiveUnlit('#38BDF8', 0.62);
        this._matSparkGold = this._makeAdditiveUnlit('#FDE047', 0.95);
        this._matSparkPurple = this._makeAdditiveUnlit('#E879F9', 0.92);
        this._matSparkCyan = this._makeAdditiveUnlit('#67E8F9', 0.92);
        this._matDustPuff = Scene3DHelper.makeUnlitMat('#CBD5E1', 0.42);
        this._matDeathEmber = this._makeAdditiveUnlit('#C084FC', 0.88);
        this._matDeathGold = this._makeAdditiveUnlit('#FACC15', 0.95);
        this._matShieldDome = this._makeAdditiveUnlit('#38BDF8', 0.34);
        this._matObeliskBeacon = this._makeAdditiveUnlit('#E879F9', 0.92);
        this._matShrineGold = this._makeAdditiveUnlit('#FACC15', 0.92);
        this._matShrineCyan = this._makeAdditiveUnlit('#38BDF8', 0.92);
        this._matEliteCrown = Scene3DHelper.makeUnlitMat('#FDE047', 0.98);
        this._matBossEnrage = this._makeAdditiveUnlit('#F43F5E', 0.52);
        this._matResFlame = this._makeAdditiveUnlit('#FB923C', 0.94);
        this._matResFrost = this._makeAdditiveUnlit('#38BDF8', 0.94);
        this._matResArcane = this._makeAdditiveUnlit('#C084FC', 0.94);
        this._matResGold = this._makeAdditiveUnlit('#FACC15', 0.96);

        const shadowTex = Scene3DHelper.createCanvasTexture(64, (ctx, s) => {
            const grd = ctx.createRadialGradient(s * 0.5, s * 0.5, 2, s * 0.5, s * 0.5, s * 0.48);
            grd.addColorStop(0, 'rgba(6,10,18,0.78)');
            grd.addColorStop(0.58, 'rgba(6,10,18,0.42)');
            grd.addColorStop(1, 'rgba(6,10,18,0)');
            ctx.fillStyle = grd;
            ctx.fillRect(0, 0, s, s);
        });
        this._matShadow = Scene3DHelper.makeDecalMat(shadowTex, '#000000', 0.88, false);

        // Crisp razor-sharp engraved rune aura ring (eliminates thick white blurry additive blow-out!)
        const fxRingTex = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            const cx = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            const soft = ctx.createRadialGradient(cx, cx, s * 0.39, cx, cx, s * 0.49);
            soft.addColorStop(0, 'rgba(255,255,255,0)');
            soft.addColorStop(0.60, 'rgba(255,255,255,0.22)');
            soft.addColorStop(0.82, 'rgba(255,255,255,0.90)');
            soft.addColorStop(0.93, 'rgba(255,255,255,0.24)');
            soft.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = soft;
            ctx.beginPath();
            ctx.arc(cx, cx, s * 0.49, 0, Math.PI * 2);
            ctx.fill();
            // Crisp hairline inner compass edge
            ctx.strokeStyle = 'rgba(255,255,255,0.78)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.arc(cx, cx, s * 0.46, 0, Math.PI * 2);
            ctx.stroke();
        });

        // Dedicated crisp 6-point crystalline frost debuff ring (sits cleanly concentric inside Boss aura!)
        const chillRingTex = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            const cx = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            ctx.strokeStyle = 'rgba(224,242,254,0.88)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(cx, cx, s * 0.42, 0, Math.PI * 2);
            ctx.stroke();
            for (let k = 0; k < 6; k++) {
                const a = (k / 6) * Math.PI * 2;
                const ca = Math.cos(a);
                const sa = Math.sin(a);
                ctx.strokeStyle = 'rgba(186,230,253,0.92)';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(cx + ca * s * 0.33, cx + sa * s * 0.33);
                ctx.lineTo(cx + ca * s * 0.48, cx + sa * s * 0.48);
                ctx.stroke();
            }
        });

        this._flameRingMat = Scene3DHelper.makeDecalMat(fxRingTex, '#FB923C', 0.01, true);
        this._matDeathRing = Scene3DHelper.makeDecalMat(fxRingTex, '#E879F9', 0.68, true);
        this._matChillAura = Scene3DHelper.makeDecalMat(chillRingTex, '#38BDF8', 0.64, true);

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
            this._auraMats[k] = Scene3DHelper.makeDecalMat(fxRingTex, hex, 0.50, true);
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
            this._spireGlowMats.set(id, this._makeAdditiveUnlit(sp.glowHex, 0.58));
        }
    }

    private _buildArenaAndPools(): void {
        const initGroundMat = Scene3DHelper.makeLitMat('#3A5E3E', null, 1, 1, 0.03, 0.04);
        this._groundMat = initGroundMat;
        // Expanded 96×96 seamless arena plane so edges dissolve cleanly into atmospheric biome fog!
        this._groundNode = Scene3DHelper.addMeshNode(this.scene, Scene3DHelper.getUnitPlane(), initGroundMat, 96, 1, 96, 0, 0, 0);
        this._groundMr = this._groundNode.getComponent(Laya.MeshRenderer)!;
        this._groundMr.receiveShadow = true;

        // Dedicated 7.6× sharper 1024×1024 carved central Sanctuary Courtyard disc (12.6m×12.6m, RENDERMODE_CUTOUT -> receives live shadows & lights!)
        const initPlazaMat = Scene3DHelper.makeLitMat('#64748B', null, 1, 1, 0.08, 0.14);
        this._plazaMat = initPlazaMat;
        this._plazaNode = Scene3DHelper.addMeshNode(this.scene, Scene3DHelper.getUnitPlane(), initPlazaMat, 12.6, 1, 12.6, 0, 0.022, 0);
        this._plazaMr = this._plazaNode.getComponent(Laya.MeshRenderer)!;
        this._plazaMr.receiveShadow = true;
        this._plazaMr.castShadow = false;

        this._biomePropsRoot = new Laya.Sprite3D();
        this.scene.addChild(this._biomePropsRoot);

        // High-Res 512×512 Engraved Arcane Compass Range Ring (delicate filigree hairline + degree ticks!)
        const ringTex = Scene3DHelper.createCanvasTexture(512, (ctx, s) => {
            ctx.clearRect(0, 0, s, s);
            const cx = s * 0.5;
            const r = s * 0.468;
            // Subtle atmospheric outer glow
            ctx.beginPath();
            ctx.arc(cx, cx, r, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(246,224,166,0.16)';
            ctx.lineWidth = 11;
            ctx.stroke();
            // Crisp primary engraved golden-ivory ring
            ctx.beginPath();
            ctx.arc(cx, cx, r, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(254,243,199,0.78)';
            ctx.lineWidth = 2.4;
            ctx.stroke();
            // Delicate inner dashed companion ring
            ctx.save();
            ctx.setLineDash([12, 10]);
            ctx.beginPath();
            ctx.arc(cx, cx, r - 9, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(186,230,253,0.42)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.restore();
            // 32 compass ticks + 8 cardinal diamond markers
            for (let i = 0; i < 32; i++) {
                const a = (i / 32) * Math.PI * 2;
                const major = i % 4 === 0;
                const r0 = r - (major ? 14 : 7);
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
                ctx.lineTo(cx + Math.cos(a) * (r + (major ? 4 : 2)), cx + Math.sin(a) * (r + (major ? 4 : 2)));
                ctx.strokeStyle = major ? 'rgba(254,240,138,0.88)' : 'rgba(226,232,240,0.45)';
                ctx.lineWidth = major ? 2.4 : 1.4;
                ctx.stroke();
            }
        });
        const rangeMat = Scene3DHelper.makeDecalMat(ringTex, '#FFFFFF', 0.72, true);
        this._rangeRingNode = Scene3DHelper.addGroundDecal(this.scene, 17, 17, rangeMat, 0, 0.045, 0);

        this._flameRingNode = Scene3DHelper.addGroundDecal(this.scene, 4, 4, this._flameRingMat, 0, 0.08, 0);
        this._flameRingNode.active = false;

        this._buildCastleAndMage();

        // Luminous Multi-Layer Orbiting Arcane Orbs Pool (6: hot white core + additive cyan aura + spinning crystal ring!)
        const orbCoreMat = Scene3DHelper.makeUnlitMat('#F0F9FF', 1);
        const orbHaloMat = this._makeAdditiveUnlit('#38BDF8', 0.62);
        const orbRingMat = this._makeAdditiveUnlit('#A855F7', 0.55);
        for (let i = 0; i < 6; i++) {
            const orbRoot = new Laya.Sprite3D();
            Scene3DHelper.addSphere(orbRoot, 0.34, orbCoreMat, 0, 0, 0);
            Scene3DHelper.addSphere(orbRoot, 0.68, orbHaloMat, 0, 0, 0);
            const ring = Scene3DHelper.addBox(orbRoot, 0.56, 0.06, 0.56, orbRingMat, 0, 0, 0, 45);
            ring.transform.localRotationEuler = new Laya.Vector3(24, 45, 0);
            orbRoot.active = false;
            this.scene.addChild(orbRoot);
            this._orbNodes.push(orbRoot);
        }

        // Velocity-Aligned Glowing Energy Bolts Pool (60: inner hot needle + additive plasma aura!)
        for (let i = 0; i < 60; i++) {
            const pRoot = new Laya.Sprite3D();
            const core = Scene3DHelper.addSphere(pRoot, 0.24, this._matBoltPlayer, 0, 0, 0);
            core.transform.localScale = new Laya.Vector3(0.22, 0.22, 0.88);
            const aura = Scene3DHelper.addSphere(pRoot, 0.42, this._matGlowHaloViolet, 0, 0, -0.14);
            aura.transform.localScale = new Laya.Vector3(0.42, 0.42, 1.35);
            pRoot.active = false;
            this.scene.addChild(pRoot);
            this._projNodes.push({ node: pRoot, mr: aura.getComponent(Laya.MeshRenderer)! });
        }

        // P0 FIX: Per-Kind Independent Enemy Pools (48 Goblin + 14 Caster + 10 Golem + 2 Boss = 74 total max!)
        const poolCounts: Record<EnemyRigGroup, number> = { goblin: 48, caster: 14, golem: 10, boss: 2 };
        for (const group of ['goblin', 'caster', 'golem', 'boss'] as EnemyRigGroup[]) {
            for (let i = 0; i < poolCounts[group]; i++) {
                this._enemyPools[group].push(this._createEnemyPoolSlot(group));
            }
        }

        // Hit Spark Pool (64: crisp glowing additive diamond motes)
        for (let i = 0; i < 64; i++) {
            const sp = Scene3DHelper.addBox(this.scene, 0.16, 0.16, 0.34, this._matSparkGold, 0, -20, 0, 45);
            sp.active = false;
            this._sparkPool.push({ node: sp, mr: sp.getComponent(Laya.MeshRenderer)!, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.3 });
        }

        // Death Pop-Burst Pool (18: dedicated additive death ring — fixes shared _flameRingMat bug!)
        for (let i = 0; i < 18; i++) {
            const dRoot = new Laya.Sprite3D();
            dRoot.active = false;
            const dCore = Scene3DHelper.addSphere(dRoot, 0.78, this._matDeathEmber, 0, 0.65, 0);
            const dRing = Scene3DHelper.addGroundDecal(dRoot, 1.9, 1.9, this._matDeathRing, 0, 0.075, 0);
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

        // Interactive 3D Shrines / Void Obelisks Pool (4: grounded contact shadow + full unburied obelisk + crystal beacon!)
        for (let i = 0; i < 4; i++) {
            const cRoot = new Laya.Sprite3D();
            cRoot.active = false;
            Scene3DHelper.addGroundDecal(cRoot, 2.4, 2.4, this._matShadow, 0, 0.04, 0);
            const cFallback = new Laya.Sprite3D();
            Scene3DHelper.addBox(cFallback, 0.66, 1.85, 0.66, this._matShrineCyan, 0, 0.95, 0, 45);
            cRoot.addChild(cFallback);
            const cGlbHolder = new Laya.Sprite3D();
            cRoot.addChild(cGlbHolder);
            const cRing = Scene3DHelper.addGroundDecal(cRoot, 2.8, 2.8, this._auraMats.caster, 0, 0.08, 0);
            const cBeacon = Scene3DHelper.addBox(cRoot, 0.34, 0.56, 0.34, this._matShrineGold, 0, 2.85, 0, 45);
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

        // Floating 3D Gilded Elite / Treasure Crown Marker (instant silhouette prestige in dense waves!)
        const eliteCrown = new Laya.Sprite3D();
        const crownDiamond = Scene3DHelper.addBox(eliteCrown, 0.28, 0.42, 0.28, this._matEliteCrown, 0, 0, 0, 45);
        crownDiamond.transform.localRotationEuler = new Laya.Vector3(35, 45, 0);
        Scene3DHelper.addBox(eliteCrown, 0.56, 0.06, 0.06, this._matShrineGold, 0, -0.02, 0, 0);
        Scene3DHelper.addBox(eliteCrown, 0.06, 0.06, 0.56, this._matShrineGold, 0, -0.02, 0, 0);
        eliteCrown.active = false;
        root.addChild(eliteCrown);

        // Dual-purpose Caster/Priest Cast-Charge Orb & Boss Phase-2 Crimson Enrage Aura Pillar
        const castOrb = Scene3DHelper.addSphere(root, 0.48, this._matShrineCyan, 0, 1.85, 0);
        castOrb.active = false;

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
            eliteCrown,
            castOrb,
            castOrbMr: castOrb.getComponent(Laya.MeshRenderer)!,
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
        const plinthMat = Scene3DHelper.makeLitMat('#475569', null, 1, 1, 0.06, 0.08);
        const doorMat = Scene3DHelper.makeLitMat('#1E293B');
        const shieldRim = Scene3DHelper.makeLitMat('#EAB308');
        const shieldCore = Scene3DHelper.makeLitMat('#38BDF8');

        // Deep grounded ambient occlusion shadow + subtle stepped stone sanctuary dais beneath castle keep!
        Scene3DHelper.addGroundDecal(this._castleRoot, 5.4, 5.4, this._matShadow, 0, 0.04, 0);
        const dais = Scene3DHelper.addCylinder(this._castleRoot, 3.35, 0.22, plinthMat, 0, 0.09, 0);
        const daisMr = dais.getComponent(Laya.MeshRenderer);
        if (daisMr) {
            daisMr.receiveShadow = true;
            daisMr.castShadow = true;
        }

        // Spire Skin Glowing Base Ring
        const baseRingTex = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            const c = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            ctx.strokeStyle = 'rgba(255,255,255,0.22)';
            ctx.lineWidth = 14;
            ctx.beginPath();
            ctx.arc(c, c, s * 0.43, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(c, c, s * 0.43, 0, Math.PI * 2);
            ctx.stroke();
        });
        this._castleBaseRingMat = Scene3DHelper.makeDecalMat(baseRingTex, '#FB923C', 0.48, true);
        this._castleBaseRing = Scene3DHelper.addGroundDecal(this._castleRoot, 4.4, 4.4, this._castleBaseRingMat, 0, 0.07, 0);

        this._castleFallback = new Laya.Sprite3D();
        this._castleRoot.addChild(this._castleFallback);
        Scene3DHelper.addBox(this._castleFallback, 2.75, 0.32, 2.75, stoneDark, 0, 0.16, 0);
        Scene3DHelper.addBox(this._castleFallback, 2.35, 1.55, 2.35, stoneMid, 0, 1.05, 0);
        Scene3DHelper.addBox(this._castleFallback, 2.55, 0.28, 2.55, stoneLight, 0, 1.88, 0);
        Scene3DHelper.addBox(this._castleFallback, 1.85, 0.12, 1.85, stoneDark, 0, 2.02, 0);
        Scene3DHelper.addBox(this._castleFallback, 1.92, 0.24, 1.92, stoneDark, 0, 2.15, 0);
        Scene3DHelper.addBox(this._castleFallback, 0.72, 0.92, 0.18, doorMat, 0, 0.62, 1.18);
        Scene3DHelper.addCylinder(this._castleFallback, 1.05, 0.16, shieldRim, 0, 1.18, 1.24).transform.localRotationEuler =
            new Laya.Vector3(90, 0, 0);
        Scene3DHelper.addCylinder(this._castleFallback, 0.78, 0.20, shieldCore, 0, 1.18, 1.26).transform.localRotationEuler =
            new Laya.Vector3(90, 0, 0);

        // 4 Sculpted Rune Obelisk Tier Pylons (uses prop_rune_obelisk.glb + spinning floating arcane crystal crown!)
        const crystalCoreMat = Scene3DHelper.makeUnlitMat('#FEF9C3', 1);
        const crystalHaloMat = this._makeAdditiveUnlit('#F59E0B', 0.56);
        const pylonCoords: Array<[number, number]> = [
            [-2.25, -2.25], [2.25, -2.25], [-2.25, 2.25], [2.25, 2.25],
        ];
        for (const [px, pz] of pylonCoords) {
            const pRoot = new Laya.Sprite3D();
            pRoot.transform.localPosition = new Laya.Vector3(px, 0, pz);
            Scene3DHelper.addGroundDecal(pRoot, 1.45, 1.45, this._matShadow, 0, 0.045, 0);

            const pFallback = new Laya.Sprite3D();
            Scene3DHelper.addCylinder(pFallback, 0.52, 0.22, plinthMat, 0, 0.11, 0);
            Scene3DHelper.addCylinder(pFallback, 0.28, 1.05, stoneMid, 0, 0.68, 0);
            pRoot.addChild(pFallback);

            const pGlbHolder = new Laya.Sprite3D();
            pRoot.addChild(pGlbHolder);

            // Floating spinning beveled crystal shard + soft additive glow halo!
            const crystal = new Laya.Sprite3D();
            crystal.transform.localPosition = new Laya.Vector3(0, 1.65, 0);
            const shard = Scene3DHelper.addBox(crystal, 0.19, 0.38, 0.19, crystalCoreMat, 0, 0, 0, 45);
            shard.transform.localRotationEuler = new Laya.Vector3(18, 45, 18);
            Scene3DHelper.addSphere(crystal, 0.44, crystalHaloMat, 0, 0, 0);
            pRoot.addChild(crystal);

            pRoot.active = false;
            this._castleRoot.addChild(pRoot);
            this._castleTierPylons.push({
                root: pRoot,
                fallback: pFallback,
                glbHolder: pGlbHolder,
                glbInst: null,
                crystal,
                riseProg: 0,
            });
        }

        // 4 Layered Additive Corner Brazier Wisps
        const wispCoreMat = Scene3DHelper.makeUnlitMat('#FEF9C3', 1);
        const wispHaloMat = this._makeAdditiveUnlit('#FB923C', 0.56);
        const wispCoords: Array<[number, number]> = [
            [-1.12, -1.12], [1.12, -1.12], [-1.12, 1.12], [1.12, 1.12],
        ];
        for (const [wx, wz] of wispCoords) {
            const wispRoot = new Laya.Sprite3D();
            wispRoot.transform.localPosition = new Laya.Vector3(wx, 2.84, wz);
            Scene3DHelper.addSphere(wispRoot, 0.13, wispCoreMat, 0, 0, 0);
            const halo = Scene3DHelper.addSphere(wispRoot, 0.34, wispHaloMat, 0, 0.03, 0);
            this._wispHaloMrs.push(halo.getComponent(Laya.MeshRenderer)!);
            this._castleRoot.addChild(wispRoot);
            this._cornerWisps.push(wispRoot);
        }

        // Sculpted stone battlement roof terrace + carved altar platform + soft boot contact shadow so Mage stands solidly planted!
        const roofDeck = Scene3DHelper.addBox(
            this._castleRoot,
            2.38,
            0.18,
            2.38,
            Scene3DHelper.makeLitMat('#8B8478', null, 1, 1, 0.04, 0.06),
            0,
            2.50,
            0
        );
        const roofDeckMr = roofDeck.getComponent(Laya.MeshRenderer);
        if (roofDeckMr) roofDeckMr.receiveShadow = true;

        const summitAltar = Scene3DHelper.addCylinder(
            this._castleRoot,
            1.76,
            0.10,
            Scene3DHelper.makeLitMat('#645F58', null, 1, 1, 0.08, 0.12),
            0,
            2.61,
            0
        );
        const summitAltarMr = summitAltar.getComponent(Laya.MeshRenderer);
        if (summitAltarMr) summitAltarMr.receiveShadow = true;
        Scene3DHelper.addGroundDecal(this._castleRoot, 1.35, 1.35, this._matShadow, 0, 2.675, 0);

        // Chibi Mage perched cleanly ON TOP of sculpted stone altar (y = 2.67, solidly grounded!)
        this._mageRoot = new Laya.Sprite3D();
        this._mageRoot.transform.localPosition = new Laya.Vector3(0, 2.67, 0);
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

        // Luminous additive staff cast-focus orb (subtly tucked in front during active casting, hidden when idle with GLB!)
        const staffOrbRoot = new Laya.Sprite3D();
        staffOrbRoot.transform.localPosition = new Laya.Vector3(0.54, 1.32, 0.42);
        const orbCore = Scene3DHelper.addSphere(staffOrbRoot, 0.14, initMats.orb, 0, 0, 0);
        Scene3DHelper.addSphere(staffOrbRoot, 0.34, this._makeAdditiveUnlit('#E879F9', 0.42), 0, 0, 0);
        this._mageRoot.addChild(staffOrbRoot);
        this._mageStaffOrb = staffOrbRoot;
        this._mageStaffOrbMr = orbCore.getComponent(Laya.MeshRenderer)!;

        // Tower Summit Heroic Foot Halo + Orbiting Crown Motes (sits flush at y = 2.65!)
        const haloTex = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            const cx = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            ctx.strokeStyle = 'rgba(255,255,255,0.22)';
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.arc(cx, cx, s * 0.42, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(cx, cx, s * 0.42, 0, Math.PI * 2);
            ctx.stroke();
        });
        this._mageFootHaloMat = Scene3DHelper.makeDecalMat(haloTex, '#FACC15', 0.46, true);
        this._mageFootHalo = Scene3DHelper.addGroundDecal(this._castleRoot, 1.85, 1.85, this._mageFootHaloMat, 0, 2.685, 0);

        this._mageGrimoireRoot = new Laya.Sprite3D();
        this._mageGrimoireRoot.transform.localPosition = new Laya.Vector3(0, 3.65, 0);
        this._castleRoot.addChild(this._mageGrimoireRoot);
        const moteCoords: Array<[number, number, number]> = [
            [0.98, 0.12, 0],
            [-0.98, -0.04, 0],
            [0, 0.08, 0.98],
        ];
        for (const [mx, my, mz] of moteCoords) {
            const m = Scene3DHelper.addSphere(this._mageGrimoireRoot, 0.11, initMats.orb, mx, my, mz);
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
            this._castleGlb = Scene3DHelper.instantiateGlb(prefab, this._castleRoot, 2.65, -90, 1.38);
            this._tuneGlbInstance(this._castleGlb, true, true);
            this._castleFallback.active = false;
            this._buildSpireSkinGlbCache(this._castleGlb);
            this.applySpireSkinVisuals(this._currentSpireSkinId);
        });

        Scene3DHelper.loadGlbPrefab(`${base}/mage_hero.glb`).then((prefab) => {
            if (!prefab || !this.scene || this.scene.destroyed || this._mageGlb) return;
            const inst = Scene3DHelper.instantiateGlb(prefab, this._mageRoot, 1.92, -90, 0);
            this._tuneGlbInstance(inst, true, true);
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
                            this._tuneGlbInstance(inst, true, true);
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
            // Attach full unburied Rune Obelisks (`min.y=-0.50` -> `yOffset = +0.50 * scale`) to Shrines!
            for (const cSlot of this._crystalPool) {
                if (!cSlot.glbInst) {
                    cSlot.glbInst = Scene3DHelper.instantiateGlb(prefab, cSlot.glbHolder, 2.25, 0, 1.12);
                    this._tuneGlbInstance(cSlot.glbInst, true, true);
                    cSlot.fallback.active = false;
                }
            }
            // Also upgrade the 4 Castle Tier Evolution Pylons to sculpted mini Rune Obelisks!
            for (let i = 0; i < this._castleTierPylons.length; i++) {
                const py = this._castleTierPylons[i];
                if (!py.glbInst) {
                    py.glbInst = Scene3DHelper.instantiateGlb(prefab, py.glbHolder, 1.32, i * 90 + 45, 0.66);
                    this._tuneGlbInstance(py.glbInst, true, true);
                    py.fallback.active = false;
                }
            }
            if (this._currentWorldIdx >= 0) {
                this._syncPersistentGlbBiomeTints(this._currentWorldIdx);
                this.applyWorldBiome(this._currentWorldIdx, true);
            }
        });
    }

    /** Clone & biome-tint GLB materials using green-channel-neutralizing PBR multipliers (W0 moss, W1 sandstone, W2 glacial ice, W3 obsidian). */
    private _applyBiomeTintToGlb(
        inst: GlbInstance | null,
        worldIndex: number,
        matBucket: Laya.Material[],
        isTree = false
    ): void {
        if (!inst) return;
        if (worldIndex === 0) {
            for (let i = 0; i < inst.renderers.length; i++) {
                inst.renderers[i].r.sharedMaterials = inst.renderers[i].orig;
            }
            return;
        }
        // Calibrated RGB multipliers suppress baked green moss in non-forest worlds while keeping crisp rocky relief!
        const [cr, cg, cb]: [number, number, number] = isTree
            ? [0.78, 0.86, 1.32]
            : worldIndex === 1
              ? [1.18, 0.76, 0.44]
              : worldIndex === 2
                ? [0.70, 0.74, 1.36]
                : [0.68, 0.34, 1.12];
        const emHex = isTree
            ? '#7DD3FC'
            : worldIndex === 1
              ? '#D97706'
              : worldIndex === 2
                ? '#38BDF8'
                : '#C084FC';
        const emStr = isTree ? 0.14 : worldIndex === 1 ? 0.12 : worldIndex === 2 ? 0.24 : 0.26;
        const emCol = Scene3DHelper.hexColor(emHex, 1);

        for (let i = 0; i < inst.renderers.length; i++) {
            const slot = inst.renderers[i];
            const clonedList: Laya.Material[] = [];
            for (let m = 0; m < slot.orig.length; m++) {
                const cloned = slot.orig[m].clone() as Laya.Material;
                try {
                    if (typeof cloned.setVector4 === 'function') {
                        cloned.setVector4('u_BaseColorFactor', new Laya.Vector4(cr, cg, cb, 1));
                    }
                    if (typeof cloned.setFloat === 'function') {
                        cloned.setFloat('u_MetallicFactor', 0.20);
                        cloned.setFloat('u_RoughnessFactor', 0.78);
                    }
                    if (typeof cloned.setVector3 === 'function' && typeof cloned.setFloat === 'function') {
                        cloned.setVector3('u_EmissionFactor', new Laya.Vector3(emCol.r, emCol.g, emCol.b));
                        cloned.setFloat('u_EmissionStrength', emStr);
                    }
                } catch {
                    // fallback
                }
                matBucket.push(cloned);
                clonedList.push(cloned);
            }
            slot.r.sharedMaterials = clonedList;
        }
    }

    /** Re-tint persistent pooled Shrines & Castle Tier Pylons whenever biome changes or obelisk GLB finishes loading. */
    private _syncPersistentGlbBiomeTints(worldIndex: number): void {
        for (let i = 0; i < this._persistentBiomeMats.length; i++) this._persistentBiomeMats[i].destroy();
        this._persistentBiomeMats.length = 0;
        for (let i = 0; i < this._crystalPool.length; i++) {
            this._applyBiomeTintToGlb(this._crystalPool[i].glbInst, worldIndex, this._persistentBiomeMats);
        }
        for (let i = 0; i < this._castleTierPylons.length; i++) {
            this._applyBiomeTintToGlb(this._castleTierPylons[i].glbInst, worldIndex, this._persistentBiomeMats);
        }
    }

    /** Clone & tint original glTFPBR materials per Mage Skin ID using real `u_BaseColorFactor` uniform! */
    private _buildMageSkinGlbCache(inst: GlbInstance): void {
        this._skinGlbMats.clear();
        for (const id of Object.keys(MT_SKIN_MAP) as MtSkinId[]) {
            const sk = MT_SKIN_MAP[id];
            if (id === 'arcane_violet') continue;
            const perRenderer: Laya.Material[][] = [];
            for (const slot of inst.renderers) {
                const clonedList: Laya.Material[] = [];
                for (const m of slot.orig) {
                    const cloned = m.clone() as Laya.Material;
                    this._applyGlbMaterialTint(cloned, sk.tintHex, sk.staffHex, 0.08);
                    clonedList.push(cloned);
                }
                perRenderer.push(clonedList);
            }
            this._skinGlbMats.set(id, perRenderer);
        }
    }

    /** Clone & tint castle_tower.glb glTFPBR materials per Spire Skin ID! */
    private _buildSpireSkinGlbCache(inst: GlbInstance): void {
        this._spireGlbMats.clear();
        for (const id of Object.keys(MT_SPIRE_SKIN_MAP) as MtSpireSkinId[]) {
            const sp = MT_SPIRE_SKIN_MAP[id];
            if (id === 'stone_keep') continue;
            const perRenderer: Laya.Material[][] = [];
            for (const slot of inst.renderers) {
                const clonedList: Laya.Material[] = [];
                for (const m of slot.orig) {
                    const cloned = m.clone() as Laya.Material;
                    this._applyGlbMaterialTint(cloned, sp.stoneHex, sp.glowHex, 0.06);
                    clonedList.push(cloned);
                }
                perRenderer.push(clonedList);
            }
            this._spireGlbMats.set(id, perRenderer);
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
        if (this._spireLight) {
            this._spireLight.color = Scene3DHelper.hexColor(skin.staffHex);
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
        if (this._castleGlb) {
            const custom = this._spireGlbMats.get(skinId);
            if (custom) {
                for (let i = 0; i < this._castleGlb.renderers.length; i++) {
                    this._castleGlb.renderers[i].r.sharedMaterials = custom[i];
                }
            } else {
                for (let i = 0; i < this._castleGlb.renderers.length; i++) {
                    this._castleGlb.renderers[i].r.sharedMaterials = this._castleGlb.renderers[i].orig;
                }
            }
        }
    }

    /**
     * Generates a bespoke 1024×1024 painterly non-repeating arena ground texture per biome (0 KB external assets!):
     * Replaces the raw checkerboard with sunlit dappled terrain, carved sanctuary flagstones,
     * 8 ancient approach stepping-stone paths, outer sanctuary ring & smooth fog-matched edge vignette.
     */
    private _buildBiomeTerrainTexture(worldIndex: number): Laya.Texture2D | null {
        const ws = MT_WORLDS[worldIndex] ?? MT_WORLDS[0];
        let seed = (worldIndex + 1) * 9187 + 1337;
        const rng = (): number => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        };

        const tex = Scene3DHelper.createCanvasTexture(1024, (ctx, s) => {
            const c = s * 0.5;
            // 1. Base Radial Biome Clearing Gradient (warm lit sanctuary center -> deep moody forest/canyon/abyss edge)
            const baseGrd = ctx.createRadialGradient(c, c, s * 0.04, c, c, s * 0.52);
            if (worldIndex === 0) {
                baseGrd.addColorStop(0, '#4B7448');
                baseGrd.addColorStop(0.26, '#385C3B');
                baseGrd.addColorStop(0.56, '#294732');
                baseGrd.addColorStop(1, '#1B3227');
            } else if (worldIndex === 1) {
                baseGrd.addColorStop(0, '#BC915D');
                baseGrd.addColorStop(0.28, '#A07648');
                baseGrd.addColorStop(0.60, '#7E5A35');
                baseGrd.addColorStop(1, '#54381F');
            } else if (worldIndex === 2) {
                baseGrd.addColorStop(0, '#5E8AB0');
                baseGrd.addColorStop(0.28, '#3F6990');
                baseGrd.addColorStop(0.58, '#284A6B');
                baseGrd.addColorStop(1, '#142840');
            } else {
                baseGrd.addColorStop(0, '#271A3E');
                baseGrd.addColorStop(0.28, '#1B112D');
                baseGrd.addColorStop(0.58, '#120B20');
                baseGrd.addColorStop(1, '#090512');
            }
            ctx.fillStyle = baseGrd;
            ctx.fillRect(0, 0, s, s);

            // 2. Organic Multi-Scale Painterly Terrain Patches (360 soft feathered organic blotches — zero grid!)
            const patches =
                worldIndex === 0
                    ? ['rgba(94,138,76,0.22)', 'rgba(32,62,40,0.28)', 'rgba(68,108,62,0.20)', 'rgba(20,42,30,0.24)']
                    : worldIndex === 1
                      ? ['rgba(218,176,112,0.22)', 'rgba(116,74,38,0.24)', 'rgba(176,126,74,0.18)', 'rgba(84,52,26,0.22)']
                      : worldIndex === 2
                        ? ['rgba(212,236,252,0.24)', 'rgba(22,50,82,0.32)', 'rgba(128,186,222,0.20)', 'rgba(14,34,58,0.28)']
                        : ['rgba(68,36,116,0.24)', 'rgba(10,6,20,0.38)', 'rgba(42,24,72,0.28)', 'rgba(128,52,168,0.12)'];

            for (let i = 0; i < 360; i++) {
                const px = rng() * s;
                const py = rng() * s;
                const rx = 18 + rng() * 64;
                const ry = rx * (0.45 + rng() * 0.55);
                const rot = rng() * Math.PI;
                ctx.save();
                ctx.translate(px, py);
                ctx.rotate(rot);
                ctx.fillStyle = patches[i % patches.length];
                ctx.beginPath();
                ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            // 3. Biome-Specific Surface Micro-Craft (Grass Blades / Wind Sand Ripples / Luminous Ice Veins / Volcanic Rift Faults!)
            if (worldIndex === 0) {
                // Stylized painterly grass tufts & scattered sunlit wildflowers
                for (let i = 0; i < 520; i++) {
                    const ang = rng() * Math.PI * 2;
                    const rad = 52 + rng() * 340;
                    const gx = c + Math.cos(ang) * rad;
                    const gy = c + Math.sin(ang) * rad;
                    const h = 4 + rng() * 6;
                    ctx.strokeStyle = i % 3 === 0 ? 'rgba(118,164,88,0.38)' : 'rgba(26,52,32,0.36)';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(gx, gy);
                    ctx.lineTo(gx - 2.2, gy - h);
                    ctx.moveTo(gx + 1.5, gy);
                    ctx.lineTo(gx + 3.8, gy - h * 0.85);
                    ctx.stroke();
                    if (i % 19 === 0 && rad > 70 && rad < 250) {
                        ctx.fillStyle = i % 38 === 0 ? 'rgba(254,240,138,0.55)' : 'rgba(241,245,249,0.45)';
                        ctx.beginPath();
                        ctx.arc(gx, gy - h * 0.5, 1.8, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            } else if (worldIndex === 1) {
                // Sculpted desert dune wind-ripple waves
                ctx.lineWidth = 2.2;
                for (let i = 0; i < 180; i++) {
                    const rx = rng() * s;
                    const ry = rng() * s;
                    const len = 36 + rng() * 72;
                    ctx.strokeStyle = i % 2 === 0 ? 'rgba(240,204,142,0.22)' : 'rgba(92,56,26,0.22)';
                    ctx.beginPath();
                    ctx.moveTo(rx, ry);
                    ctx.quadraticCurveTo(rx + len * 0.5, ry - 6 - rng() * 8, rx + len, ry + 2);
                    ctx.stroke();
                }
            } else if (worldIndex === 2) {
                // World 3 Frost Tundra: Deep luminous crystalline glacial ice fracture veins & shimmering snowdrifts!
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                for (let i = 0; i < 42; i++) {
                    const ang = rng() * Math.PI * 2;
                    const rad = 62 + rng() * 230;
                    let x0 = c + Math.cos(ang) * rad;
                    let y0 = c + Math.sin(ang) * rad;
                    const dir = ang + (rng() - 0.5) * 1.4;
                    const pts: Array<[number, number]> = [[x0, y0]];
                    let curA = dir;
                    for (let k = 0; k < 4; k++) {
                        curA += (rng() - 0.5) * 0.72;
                        const seg = 16 + rng() * 26;
                        x0 += Math.cos(curA) * seg;
                        y0 += Math.sin(curA) * seg;
                        pts.push([x0, y0]);
                    }
                    // Subsurface frozen turquoise glow
                    ctx.strokeStyle = 'rgba(103,232,249,0.24)';
                    ctx.lineWidth = 4.2;
                    ctx.beginPath();
                    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
                    ctx.stroke();
                    // Razor crisp sunlit frost crystal crack
                    ctx.strokeStyle = 'rgba(240,249,255,0.56)';
                    ctx.lineWidth = 1.25;
                    ctx.stroke();
                }
                // Delicate sparkling ice flecks on snow surface
                for (let i = 0; i < 240; i++) {
                    const ang = rng() * Math.PI * 2;
                    const rad = 56 + rng() * 310;
                    ctx.fillStyle = `rgba(224,242,254,${(0.18 + rng() * 0.34).toFixed(2)})`;
                    ctx.beginPath();
                    ctx.arc(c + Math.cos(ang) * rad, c + Math.sin(ang) * rad, 1.2 + rng() * 1.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else {
                // World 4 Obsidian Rift: Organic irregular jagged volcanic tectonic fissures (zero uniform spoke wheel!)
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                // Dark craggy basalt hexagonal slab joints
                for (let i = 0; i < 60; i++) {
                    const bx = rng() * s;
                    const by = rng() * s;
                    const br = 22 + rng() * 36;
                    ctx.strokeStyle = 'rgba(8,4,16,0.48)';
                    ctx.lineWidth = 2.0;
                    ctx.beginPath();
                    for (let k = 0; k < 6; k++) {
                        const a = (k / 6) * Math.PI * 2 + (i % 3) * 0.35;
                        const px = bx + Math.cos(a) * br;
                        const py = by + Math.sin(a) * br;
                        if (k === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.stroke();
                }
                // 14 irregular branching glowing magenta-crimson void rift fissures
                for (let i = 0; i < 14; i++) {
                    const a = (i / 14) * Math.PI * 2 + (rng() - 0.5) * 0.36;
                    let r = 64 + rng() * 36;
                    let x0 = c + Math.cos(a) * r;
                    let y0 = c + Math.sin(a) * r;
                    let curA = a + (rng() - 0.5) * 0.55;
                    const pts: Array<[number, number]> = [[x0, y0]];
                    for (let step = 0; step < 5; step++) {
                        curA += (rng() - 0.5) * 0.72;
                        const len = 24 + rng() * 34;
                        x0 += Math.cos(curA) * len;
                        y0 += Math.sin(curA) * len;
                        pts.push([x0, y0]);
                    }
                    const isCrimson = i % 3 === 0;
                    ctx.strokeStyle = isCrimson ? 'rgba(244,63,94,0.22)' : 'rgba(192,132,252,0.22)';
                    ctx.lineWidth = 6.5;
                    ctx.beginPath();
                    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
                    ctx.stroke();
                    ctx.strokeStyle = isCrimson ? 'rgba(253,164,175,0.62)' : 'rgba(245,208,254,0.64)';
                    ctx.lineWidth = 1.6;
                    ctx.stroke();
                    // Secondary short fork crack
                    if (pts.length >= 4) {
                        const [fx, fy] = pts[2];
                        const fa = curA + (rng() > 0.5 ? 0.75 : -0.75);
                        ctx.strokeStyle = isCrimson ? 'rgba(244,63,94,0.34)' : 'rgba(216,180,254,0.36)';
                        ctx.lineWidth = 2.0;
                        ctx.beginPath();
                        ctx.moveTo(fx, fy);
                        ctx.lineTo(fx + Math.cos(fa) * 32, fy + Math.sin(fa) * 32);
                        ctx.stroke();
                    }
                }
            }

            // 4. Outer Ancient Carved Stone Sanctuary Ring (r = 154..170px -> world r ~ 14.4..16m)
            const stoneBase =
                worldIndex === 0 ? '#5D6C65' : worldIndex === 1 ? '#B89568' : worldIndex === 2 ? '#6D8AA4' : '#3C3158';
            const stoneHi =
                worldIndex === 0 ? '#839489' : worldIndex === 1 ? '#DCC093' : worldIndex === 2 ? '#A6C4DC' : '#6D5899';
            const stoneDark =
                worldIndex === 0 ? '#23302B' : worldIndex === 1 ? '#573B21' : worldIndex === 2 ? '#23384D' : '#130D21';

            for (let i = 0; i < 48; i++) {
                const a0 = (i / 48) * Math.PI * 2;
                const a1 = a0 + (Math.PI * 2) / 48 - 0.018;
                const rIn = 152 + (i % 2) * 2;
                const rOut = 166 + ((i * 7) % 3) * 2;
                ctx.beginPath();
                ctx.arc(c, c, rOut, a0, a1);
                ctx.arc(c, c, rIn, a1, a0, true);
                ctx.closePath();
                ctx.fillStyle = i % 3 === 0 ? stoneHi : stoneBase;
                ctx.globalAlpha = 0.58 + (i % 4) * 0.06;
                ctx.fill();
                ctx.strokeStyle = stoneDark;
                ctx.lineWidth = 1.6;
                ctx.stroke();
            }
            ctx.globalAlpha = 1;

            // 5. Eight Weathered Stepping-Stone Approach Paths radiating from Courtyard to Outer Ring
            for (let p = 0; p < 8; p++) {
                const a = (p / 8) * Math.PI * 2;
                for (let st = 0; st < 7; st++) {
                    const rad = 60 + st * 14.2 + (rng() - 0.5) * 2.5;
                    const sx = c + Math.cos(a) * rad + (rng() - 0.5) * 3.5;
                    const sy = c + Math.sin(a) * rad + (rng() - 0.5) * 3.5;
                    ctx.save();
                    ctx.translate(sx, sy);
                    ctx.rotate(a + (rng() - 0.5) * 0.28);
                    ctx.fillStyle = stoneDark;
                    ctx.globalAlpha = 0.42;
                    ctx.fillRect(-5.5, -6.5, 11, 14);
                    ctx.fillStyle = st % 2 === 0 ? stoneBase : stoneHi;
                    ctx.globalAlpha = 0.62 - st * 0.04;
                    ctx.fillRect(-5, -6, 10, 12);
                    ctx.restore();
                }
            }
            ctx.globalAlpha = 1;

            // 6. Soft grounded contact halo under the high-res 7.6x Sanctuary Courtyard disc (r = 55..66px)
            const curbHalo = ctx.createRadialGradient(c, c, 44, c, c, 67);
            curbHalo.addColorStop(0, 'rgba(6,10,16,0.52)');
            curbHalo.addColorStop(0.68, 'rgba(6,10,16,0.28)');
            curbHalo.addColorStop(1, 'rgba(6,10,16,0)');
            ctx.fillStyle = curbHalo;
            ctx.beginPath();
            ctx.arc(c, c, 67, 0, Math.PI * 2);
            ctx.fill();

            // 7. Smooth Outer Atmospheric Horizon Vignette (blends edges seamlessly into biome fog!)
            const edgeGrd = ctx.createRadialGradient(c, c, s * 0.24, c, c, s * 0.52);
            edgeGrd.addColorStop(0, 'rgba(0,0,0,0)');
            edgeGrd.addColorStop(0.68, 'rgba(0,0,0,0.18)');
            edgeGrd.addColorStop(1, ws.fogHex);
            ctx.fillStyle = edgeGrd;
            ctx.fillRect(0, 0, s, s);
        });

        if (tex) {
            tex.wrapModeU = Laya.WrapMode.Clamp;
            tex.wrapModeV = Laya.WrapMode.Clamp;
        }
        return tex;
    }

    /**
     * Generates a dedicated 1024×1024 museum-grade carved stone Sanctuary Plaza texture (12.6m×12.6m = 81 px/m -> 7.6× sharper!).
     * Rendered via BlinnPhongMaterial RENDERMODE_CUTOUT so it receives real-time Sun shadows & Spire PointLights with zero z-sort artifacts!
     */
    private _buildSanctuaryPlazaTexture(worldIndex: number): Laya.Texture2D | null {
        let seed = (worldIndex + 7) * 6151 + 4219;
        const rng = (): number => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        };

        const palettes = [
            {
                base: ['#57685F', '#65786D', '#4B5B53', '#708277'],
                mortar: '#1A2721',
                weather: 'rgba(66,128,72,0.44)',
                inlay: 'rgba(218,178,98,0.78)',
                inlayGlow: 'rgba(246,216,138,0.26)',
            },
            {
                base: ['#B78F5F', '#C7A06E', '#9F7A4D', '#D3AE7C'],
                mortar: '#4B3118',
                weather: 'rgba(218,176,112,0.38)',
                inlay: 'rgba(246,196,98,0.82)',
                inlayGlow: 'rgba(253,224,138,0.28)',
            },
            {
                base: ['#5F81A2', '#7599BB', '#4B6B8A', '#8BAFD0'],
                mortar: '#1A314A',
                weather: 'rgba(186,230,253,0.48)',
                inlay: 'rgba(125,211,252,0.84)',
                inlayGlow: 'rgba(186,230,253,0.30)',
            },
            {
                base: ['#362952', '#47366B', '#281E3E', '#584382'],
                mortar: '#120A22',
                weather: 'rgba(217,70,239,0.44)',
                inlay: 'rgba(232,121,249,0.86)',
                inlayGlow: 'rgba(240,171,252,0.30)',
            },
        ];
        const pal = palettes[worldIndex] ?? palettes[0];

        const tex = Scene3DHelper.createCanvasTexture(1024, (ctx, s) => {
            ctx.clearRect(0, 0, s, s);
            const c = s * 0.5;

            // 1. Sculpted Stone Cutout Silhouette: Circular Curb (r=444) + 8 Cardinal Approach Threshold Keystones
            ctx.fillStyle = pal.mortar;
            ctx.beginPath();
            ctx.arc(c, c, 444, 0, Math.PI * 2);
            ctx.fill();

            for (let p = 0; p < 8; p++) {
                const a = (p / 8) * Math.PI * 2;
                ctx.save();
                ctx.translate(c, c);
                ctx.rotate(a);
                ctx.fillStyle = pal.mortar;
                ctx.beginPath();
                ctx.moveTo(428, -42);
                ctx.lineTo(476, -34);
                ctx.lineTo(476, 34);
                ctx.lineTo(428, 42);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = pal.base[1];
                ctx.beginPath();
                ctx.moveTo(432, -35);
                ctx.lineTo(469, -28);
                ctx.lineTo(469, 28);
                ctx.lineTo(432, 35);
                ctx.closePath();
                ctx.fill();

                // Crisp top-edge stone bevel + cardinal bronze diamond emblem
                ctx.strokeStyle = 'rgba(255,255,255,0.22)';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(433, -34);
                ctx.lineTo(468, -27);
                ctx.stroke();

                ctx.fillStyle = pal.inlay;
                ctx.beginPath();
                ctx.moveTo(459, 0);
                ctx.lineTo(449, -11);
                ctx.lineTo(439, 0);
                ctx.lineTo(449, 11);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }

            // 2. Four Concentric Hand-Beveled Ashlar Masonry Rings
            const ringSpecs = [
                { rIn: 398, rOut: 439, segs: 32, off: 0.04 },
                { rIn: 304, rOut: 392, segs: 24, off: 0.12 },
                { rIn: 222, rOut: 298, segs: 20, off: 0.02 },
                { rIn: 132, rOut: 216, segs: 16, off: 0.16 },
            ];
            for (const ring of ringSpecs) {
                const step = (Math.PI * 2) / ring.segs;
                for (let i = 0; i < ring.segs; i++) {
                    const gap = 0.011 + (ring.segs <= 20 ? 0.004 : 0);
                    const a0 = i * step + ring.off;
                    const a1 = a0 + step - gap;
                    const rJitter = (rng() - 0.5) * 4;
                    const rO = ring.rOut + rJitter;
                    const rI = ring.rIn;

                    ctx.beginPath();
                    ctx.arc(c, c, rO, a0, a1);
                    ctx.arc(c, c, rI, a1, a0, true);
                    ctx.closePath();
                    ctx.fillStyle = pal.base[Math.floor(rng() * pal.base.length)];
                    ctx.fill();

                    // Carved stone bevel highlight (outer arc) & deep underside bevel (inner arc)
                    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
                    ctx.lineWidth = 2.6;
                    ctx.beginPath();
                    ctx.arc(c, c, rO - 2.2, a0 + 0.008, a1 - 0.008);
                    ctx.stroke();

                    ctx.strokeStyle = 'rgba(0,0,0,0.32)';
                    ctx.lineWidth = 3.0;
                    ctx.beginPath();
                    ctx.arc(c, c, rI + 2.2, a0 + 0.008, a1 - 0.008);
                    ctx.stroke();

                    // Hairline weathered chisel crack on ~36% of masonry blocks
                    if (rng() < 0.36) {
                        const ca = a0 + (a1 - a0) * (0.28 + rng() * 0.44);
                        const cr0 = rI + (rO - rI) * (0.15 + rng() * 0.25);
                        const cr1 = rI + (rO - rI) * (0.62 + rng() * 0.26);
                        const cm = (cr0 + cr1) * 0.5;
                        ctx.strokeStyle = pal.mortar;
                        ctx.globalAlpha = 0.48;
                        ctx.lineWidth = 1.6;
                        ctx.beginPath();
                        ctx.moveTo(c + Math.cos(ca) * cr0, c + Math.sin(ca) * cr0);
                        ctx.lineTo(c + Math.cos(ca + 0.03) * cm, c + Math.sin(ca + 0.03) * cm);
                        ctx.lineTo(c + Math.cos(ca - 0.02) * cr1, c + Math.sin(ca - 0.02) * cr1);
                        ctx.stroke();
                        ctx.globalAlpha = 1;
                    }
                }
            }

            // Inner Core Keep Flagstone Disc (r = 0..128)
            ctx.fillStyle = pal.base[2];
            ctx.beginPath();
            ctx.arc(c, c, 128, 0, Math.PI * 2);
            ctx.fill();

            // 3. Clip to Stone Plaza Circle for Tactile Grain, Biome Weathering, Inlays & Contact AO
            ctx.save();
            ctx.beginPath();
            ctx.arc(c, c, 441, 0, Math.PI * 2);
            ctx.clip();

            // 1,600 fine tactile mineral speckles for real close-up stonework grain
            for (let i = 0; i < 1600; i++) {
                const a = rng() * Math.PI * 2;
                const rad = Math.sqrt(rng()) * 438;
                const gx = c + Math.cos(a) * rad;
                const gy = c + Math.sin(a) * rad;
                const sz = 1.5 + rng() * 3.4;
                ctx.fillStyle = rng() > 0.46 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.13)';
                ctx.fillRect(gx, gy, sz, sz);
            }

            // Biome weathering along joints & outer rim (moss tufts / windblown sand / frost rime / void energy seepage)
            for (let i = 0; i < 64; i++) {
                const a = rng() * Math.PI * 2;
                const rad = worldIndex === 3 ? 215 + rng() * 218 : 345 + rng() * 94;
                const wx = c + Math.cos(a) * rad;
                const wy = c + Math.sin(a) * rad;
                const wr = 7 + rng() * 18;
                const wg = ctx.createRadialGradient(wx, wy, 1, wx, wy, wr);
                wg.addColorStop(0, pal.weather);
                wg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = wg;
                ctx.beginPath();
                ctx.arc(wx, wy, wr, 0, Math.PI * 2);
                ctx.fill();
            }

            // World 3 Obsidian Rift: glowing amethyst-crimson energy veins seeping cleanly through concentric mortar channels
            if (worldIndex === 3) {
                ctx.strokeStyle = 'rgba(217,70,239,0.34)';
                ctx.lineWidth = 4.5;
                for (const rr of [219, 301, 395]) {
                    ctx.beginPath();
                    ctx.arc(c, c, rr, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }

            // 4. Recessed Engraved Metallic Arcane Filigree Rings + 8 Radial Compass Channels
            for (const rr of [219, 301, 395]) {
                ctx.strokeStyle = pal.inlayGlow;
                ctx.lineWidth = 7.5;
                ctx.beginPath();
                ctx.arc(c, c, rr, 0, Math.PI * 2);
                ctx.stroke();

                ctx.strokeStyle = pal.inlay;
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.arc(c, c, rr, 0, Math.PI * 2);
                ctx.stroke();
            }
            for (let p = 0; p < 8; p++) {
                const a = (p / 8) * Math.PI * 2;
                ctx.strokeStyle = pal.inlay;
                ctx.globalAlpha = 0.56;
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(c + Math.cos(a) * 219, c + Math.sin(a) * 219);
                ctx.lineTo(c + Math.cos(a) * 395, c + Math.sin(a) * 395);
                ctx.stroke();
                // Carved circular rune rivet at mid-band intersection
                ctx.fillStyle = pal.inlay;
                ctx.globalAlpha = 0.85;
                ctx.beginPath();
                ctx.arc(c + Math.cos(a) * 301, c + Math.sin(a) * 301, 6.2, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;

            // 5. Deep Architectural Contact Ambient Occlusion directly under Castle Dais (r = 0..225px)
            const aoGrd = ctx.createRadialGradient(c, c, 60, c, c, 232);
            aoGrd.addColorStop(0, 'rgba(5,8,16,0.72)');
            aoGrd.addColorStop(0.58, 'rgba(5,8,16,0.34)');
            aoGrd.addColorStop(1, 'rgba(5,8,16,0)');
            ctx.fillStyle = aoGrd;
            ctx.beginPath();
            ctx.arc(c, c, 232, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        });

        if (tex) {
            tex.wrapModeU = Laya.WrapMode.Clamp;
            tex.wrapModeV = Laya.WrapMode.Clamp;
        }
        return tex;
    }

    public applyWorldBiome(worldIndex: number, forceRebuild = false): void {
        if (!forceRebuild && this._currentWorldIdx === worldIndex) return;
        this._currentWorldIdx = worldIndex;
        const ws = MT_WORLDS[worldIndex] ?? MT_WORLDS[0];

        this.scene.ambientColor = Scene3DHelper.hexColor(ws.ambientHex);
        this.scene.fogColor = Scene3DHelper.hexColor(ws.fogHex);
        this._sunLight.color = Scene3DHelper.hexColor(ws.sunHex);
        this.camera.clearColor = Scene3DHelper.hexColor(ws.skyHex);
        // Adapt rim counter-light per biome for cinematic stylized depth!
        const rimColors = ['#93C5FD', '#FDE68A', '#67E8F9', '#E879F9'];
        this._fillLight.color = Scene3DHelper.hexColor(rimColors[worldIndex] ?? '#93C5FD');
        this.vfx.applyBiome(worldIndex);

        // P0 FIX: Properly destroy old ground Texture2D & biome materials to eliminate WebGL leaks!
        const oldTex = this._groundTex;
        const oldMat = this._groundMat;
        const terrainTex = this._buildBiomeTerrainTexture(worldIndex);
        const newGroundMat = Scene3DHelper.makeLitMat('#FFFFFF', terrainTex, 1, 1, 0.03, 0.04);
        this._groundMr.sharedMaterial = newGroundMat;
        this._groundMr.receiveShadow = true;
        this._groundTex = terrainTex;
        this._groundMat = newGroundMat;
        if (oldMat) oldMat.destroy();
        if (oldTex) oldTex.destroy();

        // High-res 1024×1024 carved central Sanctuary Courtyard (7.6× sharper than 96m terrain, receives real sun shadows!)
        const oldPlazaTex = this._plazaTex;
        const oldPlazaMat = this._plazaMat;
        const plazaTex = this._buildSanctuaryPlazaTexture(worldIndex);
        const newPlazaMat = Scene3DHelper.makeLitMat('#FFFFFF', plazaTex, 1, 1, 0.08, 0.16);
        newPlazaMat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUTOUT;
        newPlazaMat.alphaTestValue = 0.45;
        this._plazaMr.sharedMaterial = newPlazaMat;
        this._plazaMr.receiveShadow = true;
        this._plazaTex = plazaTex;
        this._plazaMat = newPlazaMat;
        if (oldPlazaMat) oldPlazaMat.destroy();
        if (oldPlazaTex) oldPlazaTex.destroy();

        this._syncPersistentGlbBiomeTints(worldIndex);

        this._biomePropsRoot.destroyChildren();
        for (let i = 0; i < this._biomeMats.length; i++) this._biomeMats[i].destroy();
        this._biomeMats.length = 0;

        const mainMat = Scene3DHelper.makeLitMat(ws.propMain, null, 1, 1, 0.05, 0.08);
        const rockMat = Scene3DHelper.makeLitMat(ws.propAccent, null, 1, 1, 0.06, 0.12);
        const darkSlateMat = Scene3DHelper.makeLitMat(worldIndex === 3 ? '#1B122C' : worldIndex === 2 ? '#294461' : '#3E4B45', null, 1, 1, 0.06, 0.10);
        const trunkMat = Scene3DHelper.makeLitMat('#5C3A21');
        const crystalGlow = this._makeAdditiveUnlit(ws.accentHex, 0.78);
        const iceFacetMat = Scene3DHelper.makeLitMat('#7DD3FC', null, 1, 1, 0.35, 0.55);
        this._biomeMats.push(mainMat, rockMat, darkSlateMat, trunkMat, crystalGlow, iceFacetMat);

        // Ring 1 (24 hero perimeter props: tailored 4-World architecture + sculpted faceted outcrops — ZERO smooth sphere boulders!)
        for (let i = 0; i < 24; i++) {
            const angle = (i / 24) * Math.PI * 2 + (i % 2) * 0.07;
            const r = 15.6 + (i % 3) * 1.9;
            const px = Math.cos(angle) * r;
            const pz = Math.sin(angle) * r;
            const scale = 0.88 + (i % 4) * 0.22;

            Scene3DHelper.addGroundDecal(this._biomePropsRoot, 3.2 * scale, 3.2 * scale, this._matShadow, px, 0.035, pz);

            if (worldIndex === 0) {
                if (i % 6 === 0 && this._obeliskPrefab) {
                    const s = 3.0 * scale;
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, s, i * 43, s * 0.50);
                    this._tuneGlbInstance(ob, true, true);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else if (this._treePrefab) {
                    const s = 3.3 * scale;
                    const tr = Scene3DHelper.instantiateGlb(this._treePrefab, this._biomePropsRoot, s, i * 57, s * 0.48);
                    this._tuneGlbInstance(tr, true, true);
                    tr.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    Scene3DHelper.addCylinder(this._biomePropsRoot, 0.45 * scale, 1.3 * scale, trunkMat, px, 0.65 * scale, pz);
                    Scene3DHelper.addSphere(this._biomePropsRoot, 1.9 * scale, mainMat, px, 1.75 * scale, pz);
                }
            } else if (worldIndex === 1) {
                if (this._obeliskPrefab && i % 2 === 0) {
                    const s = 2.9 * scale;
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, s, i * 37, s * 0.50);
                    this._tuneGlbInstance(ob, true, true);
                    this._applyBiomeTintToGlb(ob, worldIndex, this._biomeMats);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    const b1 = Scene3DHelper.addBox(this._biomePropsRoot, 1.5 * scale, 1.4 * scale, 1.2 * scale, rockMat, px, 0.6 * scale, pz, i * 29);
                    b1.transform.localRotationEuler = new Laya.Vector3(6, i * 29, -5);
                    Scene3DHelper.addBox(this._biomePropsRoot, 0.9 * scale, 0.85 * scale, 0.85 * scale, mainMat, px + 0.7 * scale, 0.38 * scale, pz + 0.4 * scale, i * 51);
                }
            } else if (worldIndex === 2) {
                // World 3 Frost Tundra: Sculpted Towering Glacial Crystal Spires + Frosted Glacial Runestones!
                if (i % 3 === 0 && this._obeliskPrefab) {
                    const s = 3.1 * scale;
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, s, i * 41, s * 0.50);
                    this._tuneGlbInstance(ob, true, true);
                    this._applyBiomeTintToGlb(ob, worldIndex, this._biomeMats);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    // 3-piece tilted faceted glacial crystal spire cluster!
                    const spA = Scene3DHelper.addBox(this._biomePropsRoot, 0.62 * scale, 3.2 * scale, 0.62 * scale, iceFacetMat, px, 1.45 * scale, pz, i * 37);
                    spA.transform.localRotationEuler = new Laya.Vector3(8, i * 37, -10);
                    const spB = Scene3DHelper.addBox(this._biomePropsRoot, 0.44 * scale, 2.2 * scale, 0.44 * scale, crystalGlow, px + 0.45 * scale, 1.0 * scale, pz - 0.32 * scale, i * 53);
                    spB.transform.localRotationEuler = new Laya.Vector3(-12, i * 53, 14);
                    const spC = Scene3DHelper.addBox(this._biomePropsRoot, 0.48 * scale, 1.65 * scale, 0.48 * scale, darkSlateMat, px - 0.42 * scale, 0.75 * scale, pz + 0.35 * scale, i * 19);
                    spC.transform.localRotationEuler = new Laya.Vector3(10, i * 19, 12);
                    const mrA = spA.getComponent(Laya.MeshRenderer);
                    if (mrA) { mrA.castShadow = true; mrA.receiveShadow = true; }
                }
            } else {
                // World 4 Obsidian Rift: Levitating Dark Void Monoliths + Floating Glowing Magenta Shards!
                if (this._obeliskPrefab && i % 2 === 0) {
                    const s = 3.2 * scale;
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, s, i * 29, s * 0.50 + 0.38);
                    this._tuneGlbInstance(ob, true, true);
                    this._applyBiomeTintToGlb(ob, worldIndex, this._biomeMats);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    const crag = Scene3DHelper.addBox(this._biomePropsRoot, 0.85 * scale, 2.8 * scale, 0.85 * scale, darkSlateMat, px, 1.3 * scale, pz, i * 25);
                    crag.transform.localRotationEuler = new Laya.Vector3(11, i * 25, -8);
                    const mrC = crag.getComponent(Laya.MeshRenderer);
                    if (mrC) { mrC.castShadow = true; mrC.receiveShadow = true; }
                }
                const gem = Scene3DHelper.addBox(this._biomePropsRoot, 0.38 * scale, 0.68 * scale, 0.38 * scale, crystalGlow, px, 3.65 * scale, pz, 45);
                gem.transform.localRotationEuler = new Laya.Vector3(18, 45 + i * 17, 18);
            }

            // Sculpted angular faceted rock / ice / obsidian crystal outcrops nestled right alongside the perimeter line!
            if (i % 2 === 1) {
                const ba = angle + 0.13;
                const br = r - 0.55;
                const ox = Math.cos(ba) * br;
                const oz = Math.sin(ba) * br;
                const baseCol = worldIndex === 2 ? iceFacetMat : worldIndex === 3 ? darkSlateMat : rockMat;
                const subCol = worldIndex === 2 ? crystalGlow : worldIndex === 3 ? crystalGlow : mainMat;
                const r1 = Scene3DHelper.addBox(this._biomePropsRoot, 1.05 * scale, 0.42 * scale, 0.85 * scale, baseCol, ox, 0.18 * scale, oz, i * 41);
                r1.transform.localRotationEuler = new Laya.Vector3(8, i * 41, -10);
                const r2 = Scene3DHelper.addBox(
                    this._biomePropsRoot,
                    worldIndex >= 2 ? 0.34 * scale : 0.64 * scale,
                    worldIndex >= 2 ? 1.18 * scale : 0.34 * scale,
                    worldIndex >= 2 ? 0.34 * scale : 0.58 * scale,
                    subCol,
                    ox + 0.28 * scale,
                    worldIndex >= 2 ? 0.54 * scale : 0.32 * scale,
                    oz - 0.18 * scale,
                    i * 67
                );
                r2.transform.localRotationEuler = new Laya.Vector3(-14, i * 67, 16);
                const mr1 = r1.getComponent(Laya.MeshRenderer);
                if (mr1) { mr1.castShadow = true; mr1.receiveShadow = true; }
            }
        }

        // Ring 2 (14 tall distant backdrop silhouettes dissolving gently into biome fog for deep layered forest/canyon!)
        for (let i = 0; i < 14; i++) {
            const angle = ((i + 0.5) / 14) * Math.PI * 2;
            const r = 22.8 + (i % 3) * 2.4;
            const px = Math.cos(angle) * r;
            const pz = Math.sin(angle) * r;
            const s = (worldIndex === 0 || worldIndex === 2 ? 4.2 : 3.8) + (i % 3) * 0.6;
            if ((worldIndex === 0 || worldIndex === 2) && this._treePrefab) {
                const tr = Scene3DHelper.instantiateGlb(this._treePrefab, this._biomePropsRoot, s, i * 71, s * 0.48);
                this._tuneGlbInstance(tr, false, false);
                if (worldIndex === 2) this._applyBiomeTintToGlb(tr, worldIndex, this._biomeMats, true);
                tr.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
            } else if (this._obeliskPrefab) {
                const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, s, i * 53, s * 0.50);
                this._tuneGlbInstance(ob, false, false);
                this._applyBiomeTintToGlb(ob, worldIndex, this._biomeMats);
                ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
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
        slot.vx = knockX * 0.48;
        slot.vz = knockZ * 0.48;
        slot.scale = kind === 'boss' ? 2.6 : kind === 'golem' || kind === 'siege' ? 1.55 : kind === 'imp' ? 0.88 : 1.1;
        slot.maxLife = kind === 'boss' ? 0.50 : 0.32;
        slot.life = slot.maxLife;
        slot.coreMr.sharedMaterial = kind === 'boss' || kind === 'treasure' ? this._matDeathGold : this._matDeathEmber;
        slot.root.active = true;
        this._tmpV1.setValue(wx, 0, wz);
        slot.root.transform.localPosition = this._tmpV1;

        // Directional kinetic debris & ember shatter shower on every kill (scaled up dramatically on Boss/Elite!)
        const shardCount = kind === 'boss' ? 14 : kind === 'golem' || kind === 'siege' ? 7 : 4;
        const col = kind === 'boss' || kind === 'treasure' ? 'gold' : kind === 'caster' || kind === 'priest' ? 'cyan' : 'purple';
        this.spawnSparks(wx, 0.85, wz, shardCount, col);
        this.spawnSparks(wx, 0.25, wz, kind === 'boss' ? 6 : 2, 'dust');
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
        if (this._combatLightTimer > 0) {
            this._combatLightTimer = Math.max(0, this._combatLightTimer - dt);
            const lr = this._combatLightTimer / Math.max(0.01, this._combatLightMax);
            this._combatLight.intensity = lr * lr * this._combatLightPeak;
        }
        // Auto-downgrade sun shadow map on low QualityTier to guarantee smooth 60fps
        const wantShadow = this.vfx.qualityTier === 'low' ? Laya.ShadowMode.None : Laya.ShadowMode.SoftLow;
        if (this._sunLight.shadowMode !== wantShadow) {
            this._sunLight.shadowMode = wantShadow;
        }

        const shakeMult = shakeEnabled ? 1 : 0;
        const shakeAmt = this.trauma * this.trauma * 0.44 * shakeMult;
        const sx = shakeAmt > 0.002 ? Math.sin(time * 58) * shakeAmt : 0;
        const sz = shakeAmt > 0.002 ? Math.cos(time * 49) * shakeAmt : 0;

        // Dual-Orientation Camera Framing:
        // Tighter, more heroic Portrait 9:16 framing (Castle + Enemies ~20% larger & crisper above compact deck!)
        const baseFov = isPortrait ? (isTitle ? 46 : 54) : 41;
        this.camera.fieldOfView = baseFov - this.fovPunch * shakeMult;

        if (this.orientCheckMode) {
            this._tmpCamPos.setValue(0, 7.6, 11.4);
            this._tmpCamTarget.setValue(0, 1.45, 1.1);
        } else if (isTitle) {
            const orbitA = time * 0.20;
            const r = isPortrait ? 14.2 : 12.6;
            const camY = isPortrait ? 11.2 : 9.8;
            this._tmpCamPos.setValue(Math.sin(orbitA) * r, camY, Math.cos(orbitA) * r);
            this._tmpCamTarget.setValue(0, 1.85, isPortrait ? 0.6 : 0);
        } else if (isPortrait) {
            const rScale = Math.max(0, model.stats.range - 8.4) * 0.80;
            this._tmpCamPos.setValue(sx, 23.0 + rScale * 1.25, 19.6 + rScale * 1.05 + sz);
            this._tmpCamTarget.setValue(sx * 0.5, 0.4, 3.85 + sz * 0.5);
        } else {
            const rScale = Math.max(0, model.stats.range - 8.4) * 0.65;
            this._tmpCamPos.setValue(sx, 17.2 + rScale * 1.10, 15.8 + rScale + sz);
            this._tmpCamTarget.setValue(sx * 0.5, 0.5, 2.35 + sz * 0.5);
        }
        this.camera.transform.position = this._tmpCamPos;
        this.camera.transform.lookAt(this._tmpCamTarget, this._tmpUp, false);

        // Sculpted Rune Obelisk Tier Pylons (smoothly rise out of the stone plaza at 8 / 20 / 40 upgrades!)
        const activePylons = isTitle ? 4 : model.upgradesBoughtRun >= 40 ? 4 : model.upgradesBoughtRun >= 20 ? 2 : model.upgradesBoughtRun >= 8 ? 1 : 0;
        for (let i = 0; i < this._castleTierPylons.length; i++) {
            const py = this._castleTierPylons[i];
            const shouldShow = i < activePylons;
            if (shouldShow) {
                py.root.active = true;
                py.riseProg = isTitle ? 1 : Math.min(1, py.riseProg + dt * 2.8);
                const ease = 1 - (1 - py.riseProg) * (1 - py.riseProg);
                const pos = py.root.transform.localPosition;
                this._tmpV1.setValue(pos.x, -1.6 * (1 - ease), pos.z);
                py.root.transform.localPosition = this._tmpV1;
                this._tmpV2.setValue(0, 1.62 + Math.sin(time * 3.2 + i * 1.5) * 0.12, 0);
                py.crystal.transform.localPosition = this._tmpV2;
                this._tmpV3.setValue(0, time * 72 + i * 90, 0);
                py.crystal.transform.localRotationEuler = this._tmpV3;
            } else {
                py.riseProg = 0;
                py.root.active = false;
            }
        }

        // Reactive Castle Corner Wisps, Spire Summit Light & Grimoire
        const streakBoost = !isTitle && model.killStreak >= 5 ? 0.32 : 0;
        const wispScale = 1 + this._mageUltPulse * 0.55 + streakBoost + Math.sin(time * 7) * 0.08;
        for (let i = 0; i < this._cornerWisps.length; i++) {
            const w = this._cornerWisps[i];
            const pos = w.transform.localPosition;
            this._tmpV1.setValue(pos.x, 2.86 + Math.sin(time * 3.8 + i * 1.5) * 0.10 + this._mageUltPulse * 0.14, pos.z);
            w.transform.localPosition = this._tmpV1;
            this._tmpV2.setValue(wispScale, wispScale * 1.15, wispScale);
            w.transform.localScale = this._tmpV2;
        }
        if (this._mageUltPulse > 0) this._mageUltPulse = Math.max(0, this._mageUltPulse - dt * 1.65);

        // Dominant Elemental / Evolution Resonance Aura (visually channels Flame / Frost / Arcane / Overdrive atop the Spire!)
        let resKey = 'skin';
        if (!isTitle) {
            if (model.overdriveTimer > 0) {
                resKey = 'gold';
            } else {
                let cFlame = 0;
                let cFrost = 0;
                let cArcane = 0;
                let cEcon = 0;
                const bKeys = Object.keys(model.boonStacks) as MtBoonId[];
                for (let bi = 0; bi < bKeys.length; bi++) {
                    const cnt = model.boonStacks[bKeys[bi]] ?? 0;
                    if (cnt <= 0) continue;
                    const arch = MT_BOON_MAP[bKeys[bi]]?.archetype;
                    if (arch === 'flame') cFlame += cnt;
                    else if (arch === 'frost') cFrost += cnt;
                    else if (arch === 'arcane') cArcane += cnt;
                    else if (arch === 'economy') cEcon += cnt;
                }
                const maxArch = Math.max(cFlame, cFrost, cArcane, cEcon);
                if (maxArch >= 2 || model.evolutions.length > 0) {
                    if (cFlame >= cFrost && cFlame >= cArcane && cFlame >= cEcon) resKey = 'flame';
                    else if (cFrost >= cArcane && cFrost >= cEcon) resKey = 'frost';
                    else if (cArcane >= cEcon) resKey = 'arcane';
                    else resKey = 'gold';
                }
            }
        }
        const skinAccent = (MT_SKIN_MAP[skinId] ?? MT_SKIN_MAP.arcane_violet).staffHex;
        if (resKey !== this._lastResonanceKey) {
            this._lastResonanceKey = resKey;
            const cachedSkin = this._skinFallbackMats.get(skinId) ?? this._skinFallbackMats.get('arcane_violet')!;
            const orbMat =
                resKey === 'flame'
                    ? this._matResFlame
                    : resKey === 'frost'
                      ? this._matResFrost
                      : resKey === 'arcane'
                        ? this._matResArcane
                        : resKey === 'gold'
                          ? this._matResGold
                          : cachedSkin.orb;
            for (let i = 0; i < this._grimoireOrbMrs.length; i++) {
                this._grimoireOrbMrs[i].sharedMaterial = orbMat;
            }
            const spireHex =
                resKey === 'flame'
                    ? '#FB923C'
                    : resKey === 'frost'
                      ? '#38BDF8'
                      : resKey === 'arcane'
                        ? '#C084FC'
                        : resKey === 'gold'
                          ? '#FACC15'
                          : skinAccent;
            if (this._spireLight) this._spireLight.color = Scene3DHelper.hexColor(spireHex);
        }
        const resBoost = resKey !== 'skin' ? 1 : 0;
        this._spireLight.intensity = 1.65 + resBoost * 0.45 + this._mageUltPulse * 1.8 + (!isTitle && model.overdriveTimer > 0 ? 0.85 : 0) + Math.sin(time * 4.2) * 0.15;
        this._tmpV1.setValue(0, time * (resBoost ? 68 : 42), 0);
        this._mageGrimoireRoot.transform.localRotationEuler = this._tmpV1;
        this._tmpV2.setValue(0, 3.65 + Math.sin(time * 2.4) * 0.08 + this._mageUltPulse * 0.22, 0);
        this._mageGrimoireRoot.transform.localPosition = this._tmpV2;
        const grimSc = resBoost ? 1.18 + Math.sin(time * 5.2) * 0.08 : 1.0;
        this._tmpV3.setValue(grimSc, grimSc, grimSc);
        this._mageGrimoireRoot.transform.localScale = this._tmpV3;

        const isOverdrive = !isTitle && model.overdriveTimer > 0;
        const haloScale = 2.05 + this._mageUltPulse * 1.15 + (isOverdrive ? 0.50 : 0) + Math.sin(time * (isOverdrive ? 8 : 3.2)) * 0.08;
        this._tmpV1.setValue(haloScale, 1, haloScale);
        this._mageFootHalo.transform.localScale = this._tmpV1;
        this._tmpV2.setValue(0, time * 35, 0);
        this._mageFootHalo.transform.localRotationEuler = this._tmpV2;
        this._mageFootHaloMat.albedoColor = Scene3DHelper.hexColor(
            this._mageUltPulse > 0.2 ? (this._mageUltKind === 'frost' ? '#38BDF8' : '#FB923C') : isOverdrive ? '#FACC15' : skinAccent,
            0.38 + this._mageUltPulse * 0.5 + (isOverdrive ? 0.35 : 0)
        );

        // Smooth Mage yaw tracking & energetic cast pose (boots solidly planted on stone altar at y = 2.67!)
        const targetYaw = isTitle ? Math.sin(time * 0.55) * 0.42 : model.mageYawRad;
        const yawDiff = Math.atan2(Math.sin(targetYaw - this._mageVisualYawRad), Math.cos(targetYaw - this._mageVisualYawRad));
        this._mageVisualYawRad += yawDiff * Math.min(1, dt * 14);
        const yawDeg = (this._mageVisualYawRad * 180) / Math.PI;
        const castRecoil = model.mageCastRecoil;
        this._tmpV1.setValue(0, 2.67 + this._mageUltPulse * 0.24 + castRecoil * 0.08, 0);
        this._mageRoot.transform.localPosition = this._tmpV1;
        this._tmpV2.setValue(castRecoil * 10.5, yawDeg, 0);
        this._mageRoot.transform.localRotationEuler = this._tmpV2;
        // Hide stray detached pink sphere when idle with GLB; flash it crisply on active casts!
        const showStaffSpark = !this._mageGlb || (!isTitle && (castRecoil > 0.08 || this._mageUltPulse > 0.08));
        this._mageStaffOrb.active = showStaffSpark;
        if (showStaffSpark) {
            this._tmpV1.setValue(0.54, 1.32 + castRecoil * 0.14, 0.42 + castRecoil * 0.26);
            this._mageStaffOrb.transform.localPosition = this._tmpV1;
            const orbSc = 0.85 + castRecoil * 0.65 + this._mageUltPulse * 0.45;
            this._tmpV2.setValue(orbSc, orbSc, orbSc);
            this._mageStaffOrb.transform.localScale = this._tmpV2;
        }
        if (this._mageCastAnimTimer > 0) this._mageCastAnimTimer = Math.max(0, this._mageCastAnimTimer - dt);
        if (this._mageGlb) {
            const freezeAnim = !isTitle && model.hitstopTimer > 0;
            if (!isTitle && this._mageCastAnimTimer > 0) {
                Scene3DHelper.playGlbAnim(this._mageGlb, 'cast', freezeAnim ? 0 : 1.75, false, 0.1);
            } else {
                Scene3DHelper.playGlbAnim(this._mageGlb, 'idle', freezeAnim ? 0 : 1.0, false, 0.16);
            }
        }

        // Range ring dynamic scale + subtle astrolabe drift
        const rangeDiameter = model.stats.range * 2;
        this._tmpV1.setValue(rangeDiameter, 1, rangeDiameter);
        this._rangeRingNode.transform.localScale = this._tmpV1;
        this._tmpV2.setValue(0, time * 3.5, 0);
        this._rangeRingNode.transform.localRotationEuler = this._tmpV2;

        // Orbiting Luminous Arcane Orbs (with continuous gyro spin!)
        for (let i = 0; i < this._orbNodes.length; i++) {
            const node = this._orbNodes[i];
            if (i < model.orbs.length && !isTitle) {
                const o = model.orbs[i];
                node.active = true;
                this._tmpV1.setValue(o.x, 1.08 + Math.sin(time * 5 + i) * 0.14, o.z);
                node.transform.localPosition = this._tmpV1;
                this._tmpV2.setValue(time * 85, time * 140 + i * 60, 0);
                node.transform.localRotationEuler = this._tmpV2;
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

        // Projectiles: velocity-aligned glowing plasma spears (white-hot needle + additive aura!)
        for (let i = 0; i < this._projNodes.length; i++) {
            const slot = this._projNodes[i];
            if (i < model.projectiles.length && !isTitle) {
                const p = model.projectiles[i];
                slot.node.active = true;
                const px = p.prevX + (p.x - p.prevX) * interpAlpha;
                const pz = p.prevZ + (p.z - p.prevZ) * interpAlpha;
                this._tmpV1.setValue(px, p.y, pz);
                slot.node.transform.localPosition = this._tmpV1;
                const dx = p.x - p.prevX;
                const dz = p.z - p.prevZ;
                if (dx * dx + dz * dz > 1e-6) {
                    const yawDeg = (Math.atan2(dx, dz) * 180) / Math.PI;
                    this._tmpV3.setValue(0, yawDeg, 0);
                    slot.node.transform.localRotationEuler = this._tmpV3;
                }
                slot.mr.sharedMaterial = p.fromEnemy ? this._matGlowHaloCyan : p.isCrit ? this._matGlowHaloGold : this._matGlowHaloViolet;
                const sc = p.isCrit ? 1.38 : 1.05;
                this._tmpV2.setValue(sc, sc, sc);
                slot.node.transform.localScale = this._tmpV2;
            } else {
                slot.node.active = false;
            }
        }

        // P0 FIX: ID-Bound Per-Kind Enemy Sync (Zero splice flicker, flat ground decals, true hitstop freeze!)
        this._syncEnemiesIdBound(dt, time, isTitle ? [] : model.enemies, interpAlpha, !isTitle && model.hitstopTimer > 0);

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
            this._tuneGlbInstance(slot.glbInst, true, true);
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

        const shSc = e.kind === 'boss' ? 3.4 : e.kind === 'golem' || e.kind === 'siege' ? 2.25 : 1.55;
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

    private _syncEnemiesIdBound(
        dt: number,
        time: number,
        enemies: readonly MtEnemy[],
        interpAlpha: number,
        hitstopFrozen = false
    ): void {
        this._seenAliveIds.clear();
        this._burnSparkAccum += dt;
        const emitBurnNow = this._burnSparkAccum >= 0.14;
        if (emitBurnNow) this._burnSparkAccum = 0;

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
            const bob = glb ? Math.abs(Math.sin(e.wobblePhase)) * 0.05 : Math.abs(Math.sin(e.wobblePhase)) * (e.kind === 'boss' ? 0.14 : 0.18);
            const ex = e.prevX + (e.x - e.prevX) * interpAlpha;
            const ez = e.prevZ + (e.z - e.prevZ) * interpAlpha;

            // Keep slot.root STRICTLY flat on ground (y = 0, yaw-only) so shadow/aura/chill rings NEVER tilt or float!
            const faceYawDeg = (e.yawRad * 180) / Math.PI;
            this._tmpV1.setValue(ex, 0, ez);
            slot.root.transform.localPosition = this._tmpV1;
            this._tmpV2.setValue(0, faceYawDeg, 0);
            slot.root.transform.localRotationEuler = this._tmpV2;

            // Apply hop, attack windup & knockback pitch recoil cleanly to the character mesh holder ONLY!
            const kbSpd = Math.hypot(e.vx, e.vz);
            const recoilF = Math.min(1, kbSpd / 4.2);
            const recoilPitch = -24 * recoilF - e.attackWindup * 14;
            const hopY = bob + e.attackWindup * 0.14;
            this._tmpV1.setValue(0, hopY, 0);
            slot.glbHolder.transform.localPosition = this._tmpV1;
            slot.fallbackRoot.transform.localPosition = this._tmpV1;
            this._tmpV2.setValue(recoilPitch, 0, 0);
            slot.glbHolder.transform.localRotationEuler = this._tmpV2;
            slot.fallbackRoot.transform.localRotationEuler = this._tmpV2;

            // Snappier elastic hit-squash & energetic knockback recoil for visceral combat impact!
            const sqXZ = (1 + e.hitSquash * 0.34) * (1 - e.attackWindup * 0.08);
            const sqY = (1 - e.hitSquash * 0.25) * (1 + e.attackWindup * 0.20);
            this._tmpV3.setValue(sqXZ, sqY, sqXZ);
            slot.glbHolder.transform.localScale = this._tmpV3;
            slot.fallbackRoot.transform.localScale = this._tmpV3;

            if (kbSpd > 2.4 && dt > 0 && Math.random() < dt * 10) {
                this.spawnSparks(ex, 0.16, ez, 1, 'dust');
            }
            if (emitBurnNow && e.burnTimer > 0) {
                this.spawnSparks(ex, 0.85, ez, 1, 'gold');
            }

            // Hovering Gilded 3D Crown for Elite Enemies & Treasure Goblins
            const showCrown = (e.elite && e.kind !== 'boss') || e.kind === 'treasure';
            slot.eliteCrown.active = showCrown;
            if (showCrown) {
                const crownY = (e.kind === 'golem' || e.kind === 'siege' ? 2.85 : e.kind === 'caster' || e.kind === 'priest' ? 2.45 : 2.15) + Math.sin(time * 4.4 + e.id) * 0.12;
                this._tmpV1.setValue(0, crownY, 0);
                slot.eliteCrown.transform.localPosition = this._tmpV1;
                this._tmpV2.setValue(0, time * 95 + e.id * 41, 0);
                slot.eliteCrown.transform.localRotationEuler = this._tmpV2;
            }

            // Caster / Priest Cast-Charge Orb & Boss Phase-2 Overhead Crimson Enrage Crown-Beacon (never obscures Boss silhouette!)
            if (e.kind === 'boss' && e.phase2) {
                slot.castOrb.active = true;
                slot.castOrbMr.sharedMaterial = this._matBossEnrage;
                const pPulse = 0.72 + Math.sin(time * 10.5) * 0.18;
                this._tmpV1.setValue(0, 3.65 + Math.sin(time * 5.2) * 0.12, 0);
                slot.castOrb.transform.localPosition = this._tmpV1;
                this._tmpV2.setValue(pPulse, pPulse * 0.55, pPulse);
                slot.castOrb.transform.localScale = this._tmpV2;
                slot.archetypeAuraMr.sharedMaterial = this._auraMats.boss_behemoth;
                if (emitBurnNow) {
                    this.spawnSparks(ex + (Math.random() - 0.5) * 1.6, 0.9 + Math.random() * 1.4, ez + (Math.random() - 0.5) * 1.6, 2, 'gold');
                }
            } else if ((e.kind === 'caster' || e.kind === 'priest') && e.attackWindup > 0.04) {
                slot.castOrb.active = true;
                slot.castOrbMr.sharedMaterial = e.kind === 'priest' ? this._matShrineGold : this._matShrineCyan;
                const ch = 0.55 + Math.min(1, e.attackWindup) * 1.25;
                this._tmpV1.setValue(0, 2.05, 0.36);
                slot.castOrb.transform.localPosition = this._tmpV1;
                this._tmpV2.setValue(ch, ch, ch);
                slot.castOrb.transform.localScale = this._tmpV2;
            } else {
                slot.castOrb.active = false;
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
                const animSpd = hitstopFrozen
                    ? 0
                    : e.chillTimer > 0
                      ? 0.55
                      : e.kind === 'imp' || e.kind === 'bomber'
                        ? 1.55
                        : e.kind === 'boss'
                          ? 1.05
                          : 1.22;
                Scene3DHelper.playGlbAnim(glb, clip, animSpd, false, 0.14);
            }

            const isFlash = e.flashTimer > 0;
            const isChill = e.chillTimer > 0;
            slot.chillRing.active = isChill;
            if (isChill) {
                // Keep crystalline frost ring cleanly concentric INSIDE Boss aura (3.1m vs 4.2m) so colors NEVER sum to white fog!
                const cr = e.kind === 'boss' ? 3.05 : e.kind === 'golem' ? 2.1 : 1.48;
                this._tmpV1.setValue(cr, 1, cr);
                slot.chillRing.transform.localScale = this._tmpV1;
                this._tmpV2.setValue(0, -time * 36, 0);
                slot.chillRing.transform.localRotationEuler = this._tmpV2;
            }
            if (isFlash && !slot.flashing) {
                // Rising-edge projectile/orb hit moment -> spawn crisp 3D elemental impact shockwave burst!
                const hitKind = e.burnTimer > 0 ? 'fire' : e.chillTimer > 0 ? 'frost' : 'arcane';
                const hitY = e.kind === 'boss' ? 1.85 : e.kind === 'golem' || e.kind === 'siege' ? 1.35 : 0.98;
                this.vfx.spawnHitImpact(ex, hitY, ez, hitKind, e.kind === 'boss' ? 1.45 : 0.92);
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
                slot.eliteCrown.active = false;
                slot.castOrb.active = false;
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
        if (this._plazaMat) this._plazaMat.destroy();
        if (this._plazaTex) this._plazaTex.destroy();
        for (let i = 0; i < this._biomeMats.length; i++) this._biomeMats[i].destroy();
        for (let i = 0; i < this._persistentBiomeMats.length; i++) this._persistentBiomeMats[i].destroy();
        this.scene.destroy(true);
    }
}
