/**
 * 《星穹魔塔 / Arcane Spire: Idle Defense》 — TapTap & Web Flagship LayaAir 3.4 3D Entry.
 *
 * Features:
 * - Real WebGL 3D low-poly stylized arena (4 Biomes: Emerald Glade / Sunlit Dunes / Frost Tundra / Obsidian Rift)
 * - Central Stone Castle Tower + Chibi Mage (4 skins) + White Range Ring + Orbiting Orbs + Sky Beams + Frost Dome
 * - Zero-GC pooled 3D enemies (Goblin / Imp / Caster / Golem / Horned Boss), projectiles & sparks
 * - Fantasy Astrolabe commercial UI (Obsidian + Antique Gold, single-CTA hierarchy, zero rainbow clutter)
 * - Complete Core + Meta Loops: 18 In-Run Upgrades (1/2/3 tabs + x1/x5/MAX), 3-Column Visual RPG Skill Tree,
 *   10-Rune Gacha & Slots, Real-Time Lab Research + Assistant Slot, Every-5-Wave Roguelite 3-Choice Boons,
 *   TapTap Voluntary IAA (Revive / 2x Souls / Daily Supply) & TapSDK Cloud/Achievements/Boss Leaderboard!
 */

import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { ProfileStore } from '../framework/mvp/ProfileStore';
import { GlbInstance, Scene3DHelper } from '../framework/mvp/Scene3DHelper';
import { createCommercialBridge, ISteamTapTapBridge } from '../framework/mvp/Stage6Commercial';
import { StageViewport } from '../framework/mvp/StageViewport';
import { chamferPath, easeOutBack, roundRectPath, UiKit } from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import { MageTowerAudio } from './MageTowerAudio';
import {
    canUpgradeSkill,
    createDefaultMtProfile,
    formatCompactNumber,
    getBranchTotalPoints,
    getLabDurationSec,
    getLabSoulCost,
    getRuneCopiesNeeded,
    getSkillSoulCost,
    getTodayDayKey,
    isWorldUnlocked,
    LAB_ASSISTANT_GEM_COST,
    MT_ACHIEVEMENTS,
    MT_BOON_MAP,
    MT_BOONS,
    MT_LABS,
    MT_PROFILE_KEY,
    MT_PROFILE_VERSION,
    MT_RUNE_MAP,
    MT_RUNES,
    MT_SKILL_MAP,
    MT_SKILLS,
    MT_SKIN_MAP,
    MT_SKINS,
    MT_UPGRADES,
    MT_WORLDS,
    MtBoonSpec,
    MtLabId,
    MtProfileData,
    MtRuneId,
    MtSkillId,
    MtSkinId,
    MtUpgradeId,
    MtUpgradeTab,
    normalizeMtProfile,
    RUNE_PULL_1_COST,
    RUNE_PULL_5_COST,
    RUNE_SLOT_COSTS,
} from './MageTowerConfig';
import {
    buildBossLeaderboard,
    buyOrEquipSkin,
    checkAndGrantAchievements,
    claimDailyQuest,
    computeOfflineSouls,
    MageTowerModel,
    MT_FIXED_DT,
    MT_MAX_ENEMIES,
    MT_MAX_FRAME_DT,
    MT_REVIVE_COUNTDOWN_SEC,
    MT_SMITE_CD_SEC,
    MT_ULT_FROST_CD,
    MT_ULT_METEOR_CD,
    MtBulkMode,
    MtEnemy,
    MtEnemyKind,
    MtRunePullItem,
    MtTargetPriority,
    pullRunesGacha,
    startLabResearch,
    tickLabQueue,
    toggleEquipRune,
    unlockLabAssistant,
    unlockNextRuneSlot,
    upgradeSkillTreeNode,
} from './MageTowerModel';
import { MT_THEME, MtUiDraw, RARITY_STYLE, UiFeedbackState, UiHitRegion } from './MageTowerUiKit';
import { MtIconKind, MtIcons } from './MageTowerIcons';
import { MageTowerVfx } from './MageTowerVfx';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

type MtPhase = 'title' | 'play' | 'boon' | 'revive' | 'summary';
type MtLobbyModal = 'none' | 'skills' | 'runes' | 'lab' | 'quests' | 'skins' | 'settings';

interface EnemyPoolSlot {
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
    glbGoblin: GlbInstance | null;
    glbCaster: GlbInstance | null;
    glbGolem: GlbInstance | null;
    glbBoss: GlbInstance | null;
    // Distinct 3D archetype silhouette attachments (R06, aligned to +Z forward)
    impProps: Laya.Sprite3D;
    casterProps: Laya.Sprite3D;
    casterOrb: Laya.Sprite3D;
    golemProps: Laya.Sprite3D;
    bossProps: Laya.Sprite3D;
    bossAura: Laya.Sprite3D;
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
    beacon: Laya.Sprite3D;
}

interface DeathBurstSlot {
    root: Laya.Sprite3D;
    core: Laya.Sprite3D;
    coreMr: Laya.MeshRenderer;
    ring: Laya.Sprite3D;
    ringMr: Laya.MeshRenderer;
    x: number;
    z: number;
    vx: number;
    vz: number;
    yawDeg: number;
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

interface SmiteBolt2D {
    wx: number;
    wz: number;
    life: number;
    maxLife: number;
    seed: number;
    color: string;
    thickness: number;
}

const UPGRADE_ICONS: Record<MtUpgradeId, MtIconKind> = {
    damage: 'sword',
    atkSpeed: 'haste',
    critChance: 'crit',
    critFactor: 'crit_dmg',
    range: 'range',
    multiBounce: 'multishot',
    maxHp: 'heart',
    regen: 'regen',
    defensePct: 'shield',
    thorns: 'thorns',
    knockback: 'knockback',
    lifesteal: 'lifesteal',
    goldKill: 'coin',
    goldWave: 'wave_gold',
    interest: 'interest',
    soulBonus: 'soul',
    freeUpgrade: 'free_up',
    waveSkip: 'chrono',
};

const RUNE_ICONS: Record<MtRuneId, MtIconKind> = {
    rune_damage: 'sword',
    rune_atkspd: 'haste',
    rune_crit: 'crit',
    rune_health: 'heart',
    rune_slow: 'frost',
    rune_souls: 'soul',
    rune_enemy_balance: 'swarm',
    rune_cooldown: 'chrono',
    rune_boss_hunter: 'crown',
    rune_chrono_skip: 'free_up',
};

const SKILL_ICONS: Record<MtSkillId, MtIconKind> = {
    flame_ring: 'flame',
    sky_meteor: 'meteor',
    arcane_orbs: 'orb',
    chain_nova: 'lightning',
    frost_dome: 'frost',
    bastion_wall: 'bastion',
    soul_siphon: 'siphon',
    aegis_guts: 'aegis',
    gold_fountain: 'fountain',
    soul_pendant: 'pendant',
    chrono_clock: 'chrono',
    grimoire_mastery: 'grimoire',
};

const LAB_ICONS: Record<MtLabId, MtIconKind> = {
    lab_compound: 'interest',
    lab_vault: 'coin',
    lab_bargain: 'soul',
    lab_efficiency: 'flask',
    lab_precision: 'crit_dmg',
    lab_ricochet: 'multishot',
};

const BOON_ICONS: Record<string, MtIconKind> = {
    boon_inferno_ring: 'flame',
    boon_meteor_cascade: 'meteor',
    boon_pyro_execute: 'sword',
    boon_glacier_dome: 'frost',
    boon_shatter_chill: 'crit_dmg',
    boon_thorn_bastion: 'thorns',
    boon_prism_split: 'multishot',
    boon_orb_overclock: 'orb',
    boon_arcane_echo: 'haste',
    boon_golden_greed: 'coin',
    boon_soul_harvest: 'soul',
    boon_vital_surge: 'heart',
};

export class MageTowerGameEntry extends BaseGameEntry {
    private _scene!: Laya.Scene3D;
    private _camera!: Laya.Camera;
    private _sunLight!: Laya.DirectionLightCom;
    private _vp!: StageViewport;
    private _hud!: Laya.Sprite;

    private readonly _model = new MageTowerModel();
    private readonly _audio = new MageTowerAudio();
    private readonly _ui = new UiFeedbackState();
    private readonly _bridge: ISteamTapTapBridge = createCommercialBridge();
    private _vfx!: MageTowerVfx;
    private _profile: MtProfileData = createDefaultMtProfile();

    private _phase: MtPhase = 'title';
    private _lobbyModal: MtLobbyModal = 'none';
    private _settingsOpenInBattle = false;
    private _showTelemetry = false;
    private _modalAnim = 0;
    private _paused = false;
    private _time = 0;
    private _accum = 0;
    private _trauma = 0;
    private _fovPunch = 0;
    private _bufMeteorTimer = 0;
    private _bufFrostTimer = 0;
    private _holdRegionId: string | null = null;
    private _holdElapsed = 0;
    private _holdTickAccum = 0;
    private _waveBannerText = '';
    private _waveBannerSub = '';
    private _waveBannerTimer = 0;
    private _waveBannerColor = '#FACC15';
    private _pullFlashTimer = 0;
    private _pointerX = -100;
    private _pointerY = -100;
    private _hoveredId: string | null = null;
    private _hoveredTooltip = '';
    private readonly _hitRegions: UiHitRegion[] = [];

    private _toastText = '';
    private _toastColor = '#FACC15';
    private _toastTimer = 0;
    private _offlinePending: { elapsedMin: number; souls: number } = { elapsedMin: 0, souls: 0 };
    private _lastPullResults: MtRunePullItem[] = [];
    private _lastLabTickSec = 0;
    private _bossTrail = 1;

    // 3D Scene Nodes & Shared Materials
    private _groundNode!: Laya.Sprite3D;
    private _groundMr!: Laya.MeshRenderer;
    private _biomePropsRoot!: Laya.Sprite3D;
    private _castleRoot!: Laya.Sprite3D;
    private _castleFallback!: Laya.Sprite3D;
    private _mageRoot!: Laya.Sprite3D;
    private _mageFallback!: Laya.Sprite3D;
    private _mageRobeMr!: Laya.MeshRenderer;
    private _mageHatMr!: Laya.MeshRenderer;
    private _mageEyeLMr!: Laya.MeshRenderer;
    private _mageEyeRMr!: Laya.MeshRenderer;
    private _mageStaffOrb!: Laya.Sprite3D;
    private _mageStaffOrbMr!: Laya.MeshRenderer;
    private _castleGlb: GlbInstance | null = null;
    private _mageGlb: GlbInstance | null = null;
    private _goblinPrefab: Laya.Prefab | null = null;
    private _casterPrefab: Laya.Prefab | null = null;
    private _golemPrefab: Laya.Prefab | null = null;
    private _bossPrefab: Laya.Prefab | null = null;
    private _treePrefab: Laya.Prefab | null = null;
    private _obeliskPrefab: Laya.Prefab | null = null;
    private readonly _crystalPool: CrystalPoolSlot[] = [];
    private _lastRawClientX = 0;
    private _lastRawClientY = 0;
    private readonly _rayScratch = new Laya.Ray(new Laya.Vector3(), new Laya.Vector3());
    private readonly _rayPtScratch = new Laya.Vector2();
    private _mageCastAnimTimer = 0;
    private _mageVisualYawRad = 0;
    private _mageUltPulse = 0;
    private _mageUltKind: 'meteor' | 'frost' = 'meteor';
    private _orientCheckMode = false;
    private _mageFootHalo!: Laya.Sprite3D;
    private _mageFootHaloMat!: Laya.UnlitMaterial;
    private _mageGrimoireRoot!: Laya.Sprite3D;
    private _matSkinSolar!: Laya.BlinnPhongMaterial;
    private _matSkinFrost!: Laya.BlinnPhongMaterial;
    private _matSkinGold!: Laya.BlinnPhongMaterial;
    private _matImpTint!: Laya.BlinnPhongMaterial;
    private _matCasterTint!: Laya.BlinnPhongMaterial;
    private _matGolemTint!: Laya.BlinnPhongMaterial;
    private _matImpFlame!: Laya.UnlitMaterial;
    private _matCasterStaff!: Laya.UnlitMaterial;
    private _matGolemCore!: Laya.UnlitMaterial;
    private _matBossAura!: Laya.UnlitMaterial;
    private _matCasterAura!: Laya.UnlitMaterial;
    private _matImpAura!: Laya.UnlitMaterial;
    private _matChillAura!: Laya.UnlitMaterial;
    private _matDeathEmber!: Laya.UnlitMaterial;
    private _matDeathGold!: Laya.UnlitMaterial;
    private _matDustPuff!: Laya.UnlitMaterial;
    private readonly _cornerWisps: Laya.Sprite3D[] = [];
    private _rangeRingNode!: Laya.Sprite3D;
    private _frostDomeNode!: Laya.Sprite3D;
    private _frostDomeMat!: Laya.UnlitMaterial;
    private _flameRingNode!: Laya.Sprite3D;
    private _flameRingMat!: Laya.UnlitMaterial;

    private readonly _orbNodes: Laya.Sprite3D[] = [];
    private readonly _beamNodes: Laya.Sprite3D[] = [];
    private readonly _projNodes: Array<{ node: Laya.Sprite3D; mr: Laya.MeshRenderer }> = [];
    private readonly _enemyPool: EnemyPoolSlot[] = [];
    private readonly _sparkPool: SparkSlot[] = [];
    private readonly _deathPool: DeathBurstSlot[] = [];
    private readonly _smiteBolts: SmiteBolt2D[] = [];
    private readonly _edgeThreatScratch: Array<{ angleRad: number; life: number; maxLife: number; intensity: number }> = [];
    private _sparkCursor = 0;
    private _deathCursor = 0;
    private _smiteBoltCursor = 0;

    // Cached Materials
    private _matFlashWhite!: Laya.UnlitMaterial;
    private _matChillIce!: Laya.BlinnPhongMaterial;
    private _matShadow!: Laya.UnlitMaterial;
    private _matBoltPlayer!: Laya.UnlitMaterial;
    private _matBoltCrit!: Laya.UnlitMaterial;
    private _matBoltEnemy!: Laya.UnlitMaterial;
    private _matSparkGold!: Laya.UnlitMaterial;
    private _matSparkPurple!: Laya.UnlitMaterial;
    private _matSparkCyan!: Laya.UnlitMaterial;
    private readonly _enemyMats: Record<MtEnemyKind, { body: Laya.BlinnPhongMaterial; head: Laya.BlinnPhongMaterial; accent: Laya.UnlitMaterial }> =
        {} as Record<MtEnemyKind, { body: Laya.BlinnPhongMaterial; head: Laya.BlinnPhongMaterial; accent: Laya.UnlitMaterial }>;

    private readonly _projScratch = { x: 0, y: 0, visible: false };
    private readonly _projScratchB = { x: 0, y: 0, visible: false };
    private readonly _tmpCamPos = new Laya.Vector3();
    private readonly _tmpCamTarget = new Laya.Vector3();
    private readonly _tmpUp = new Laya.Vector3(0, 1, 0);
    private readonly _tmpV1 = new Laya.Vector3();
    private readonly _tmpV2 = new Laya.Vector3();
    private readonly _tmpV3 = new Laya.Vector3();

    private _onKeyDown!: (e: KeyboardEvent) => void;
    private _onMouseMove!: (e: MouseEvent) => void;
    private _onMouseDown!: (e: MouseEvent) => void;
    private _onMouseUp!: (e: MouseEvent) => void;
    private _onTouchStart!: (e: TouchEvent) => void;
    private _onTouchEnd!: (e: TouchEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        VfxDraw.ensureLayaTextMetricsFix();
        this._audio.prefetch();
        this._loadProfile();
        this._build3DWorld();
        this._applyWorldBiome(this._profile.selectedWorld);
        this._applyMageSkinVisuals(this._profile.equippedSkin);

        this._vp = new StageViewport(this.root, 'transparent');
        this._hud = new Laya.Sprite();
        this._hud.size(W, H);
        this._hud.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._vp.content.addChild(this._hud);

        this._bindInputs();
        this._handleShowcaseParams();
        this._sync3D(0);
        this._loadTripoGlbModelsAsync();
    }

    private _loadProfile(): void {
        const local = ProfileStore.load<MtProfileData>(
            this.platform,
            MT_PROFILE_KEY,
            MT_PROFILE_VERSION,
            () => createDefaultMtProfile()
        );
        let merged = normalizeMtProfile(local);

        const cloudRaw = this._bridge.pullCloudSave(MT_PROFILE_KEY);
        if (cloudRaw) {
            try {
                const parsed = normalizeMtProfile(JSON.parse(cloudRaw) as Partial<MtProfileData>);
                if (parsed.totalRuns > merged.totalRuns || parsed.souls > merged.souls) {
                    merged = parsed;
                }
            } catch {
                // Ignore malformed cloud cache
            }
        }

        const nativeName = this._bridge.getPlayerDisplayName();
        if (nativeName) merged.playerTag = nativeName;

        this._offlinePending = computeOfflineSouls(merged);
        tickLabQueue(merged);
        this._profile = merged;
        this._audio.setMuted(Boolean(merged.audioMuted));
        this._audio.setVolumes(merged.audioBgmVol, merged.audioSfxVol);
        this._saveProfile();
    }

    private _saveProfile(): void {
        this._profile.lastActiveMs = Date.now();
        ProfileStore.save(this.platform, MT_PROFILE_KEY, MT_PROFILE_VERSION, this._profile);
        this._bridge.syncCloudSave(MT_PROFILE_KEY, JSON.stringify(this._profile));
        if (this._profile.totalBossKills > 0) {
            const tapRaw = (globalThis as { __TAPTAP_SDK__?: { submitLeaderboard?: (b: string, s: number) => void } }).__TAPTAP_SDK__;
            tapRaw?.submitLeaderboard?.('mt_boss_kills', this._profile.totalBossKills);
        }
    }

    private _showToast(text: string, color = '#FACC15'): void {
        this._toastText = text;
        this._toastColor = color;
        this._toastTimer = 2.0;
    }

    // =========================================================================
    // 3D World & Low-Poly Stylized Scene Construction
    // =========================================================================

    private _build3DWorld(): void {
        this._scene = new Laya.Scene3D();
        Laya.stage.addChildAt(this._scene, 0);

        this._scene.ambientMode = Laya.AmbientMode.SolidColor;
        this._scene.ambientColor = Scene3DHelper.hexColor('#6F8B78');
        this._scene.enableFog = true;
        this._scene.fogMode = Laya.FogMode.Linear;
        this._scene.fogColor = Scene3DHelper.hexColor('#2B513D');
        this._scene.fogStart = 30;
        this._scene.fogEnd = 68;

        const sunSp = new Laya.Sprite3D();
        this._sunLight = sunSp.addComponent(Laya.DirectionLightCom);
        this._sunLight.color = Scene3DHelper.hexColor('#FFF6D8');
        this._sunLight.intensity = 1.18;
        sunSp.transform.localRotationEuler = new Laya.Vector3(-56, 36, 0);
        this._scene.addChild(sunSp);

        const fillSp = new Laya.Sprite3D();
        const fill = fillSp.addComponent(Laya.DirectionLightCom);
        fill.color = Scene3DHelper.hexColor('#A5B4FC');
        fill.intensity = 0.42;
        fillSp.transform.localRotationEuler = new Laya.Vector3(-34, -142, 0);
        this._scene.addChild(fillSp);

        this._camera = new Laya.Camera(0, 0.5, 130);
        this._camera.clearFlag = Laya.CameraClearFlags.SolidColor;
        this._camera.clearColor = Scene3DHelper.hexColor('#203E2E');
        this._camera.fieldOfView = 42;
        this._scene.addChild(this._camera);

        // Shared materials (zero per-frame material allocation!)
        this._matFlashWhite = Scene3DHelper.makeUnlitMat('#FFFFFF', 1);
        this._matChillIce = Scene3DHelper.makeLitMat('#67E8F9', null, 1, 1, 0.3, 0.45);
        this._matBoltPlayer = Scene3DHelper.makeUnlitMat('#C084FC', 1);
        this._matBoltCrit = Scene3DHelper.makeUnlitMat('#FACC15', 1);
        this._matBoltEnemy = Scene3DHelper.makeUnlitMat('#38BDF8', 1);
        this._matSparkGold = Scene3DHelper.makeUnlitMat('#FDE047', 1);
        this._matSparkPurple = Scene3DHelper.makeUnlitMat('#E879F9', 1);
        this._matSparkCyan = Scene3DHelper.makeUnlitMat('#67E8F9', 1);

        const shadowTex = Scene3DHelper.createCanvasTexture(64, (ctx, s) => {
            const grd = ctx.createRadialGradient(s * 0.5, s * 0.5, 2, s * 0.5, s * 0.5, s * 0.48);
            grd.addColorStop(0, 'rgba(0,0,0,0.52)');
            grd.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grd;
            ctx.fillRect(0, 0, s, s);
        });
        this._matShadow = Scene3DHelper.makeDecalMat(shadowTex, '#000000', 0.65, false);

        // Enemy archetype materials (TapTap-compliant, vibrant Q-chibi fantasy palette, zero skulls)
        this._matSkinSolar = Scene3DHelper.makeLitMat('#EF4444');
        this._matSkinFrost = Scene3DHelper.makeLitMat('#38BDF8');
        this._matSkinGold = Scene3DHelper.makeLitMat('#F59E0B');
        this._matImpTint = Scene3DHelper.makeLitMat('#8B5CF6');
        this._matCasterTint = Scene3DHelper.makeLitMat('#2563EB');
        this._matGolemTint = Scene3DHelper.makeLitMat('#64748B');
        this._matImpFlame = Scene3DHelper.makeUnlitMat('#FB923C', 0.95);
        this._matCasterStaff = Scene3DHelper.makeUnlitMat('#38BDF8', 0.96);
        this._matGolemCore = Scene3DHelper.makeUnlitMat('#F97316', 0.96);
        this._matDeathEmber = Scene3DHelper.makeUnlitMat('#C084FC', 0.92);
        this._matDeathGold = Scene3DHelper.makeUnlitMat('#FACC15', 0.96);
        this._matDustPuff = Scene3DHelper.makeUnlitMat('#CBD5E1', 0.65);
        this._enemyMats.goblin = {
            body: Scene3DHelper.makeLitMat('#4B5563'),
            head: Scene3DHelper.makeLitMat('#65C466'),
            accent: Scene3DHelper.makeUnlitMat('#FEF08A'),
        };
        this._enemyMats.imp = {
            body: Scene3DHelper.makeLitMat('#4C1D95'),
            head: Scene3DHelper.makeLitMat('#7C3AED'),
            accent: Scene3DHelper.makeUnlitMat('#FB923C'),
        };
        this._enemyMats.caster = {
            body: Scene3DHelper.makeLitMat('#1E3A8A'),
            head: Scene3DHelper.makeLitMat('#312E81'),
            accent: Scene3DHelper.makeUnlitMat('#38BDF8'),
        };
        this._enemyMats.golem = {
            body: Scene3DHelper.makeLitMat('#64748B'),
            head: Scene3DHelper.makeLitMat('#475569'),
            accent: Scene3DHelper.makeUnlitMat('#F97316'),
        };
        this._enemyMats.boss = {
            body: Scene3DHelper.makeLitMat('#7F1D1D'),
            head: Scene3DHelper.makeLitMat('#1E293B'),
            accent: Scene3DHelper.makeUnlitMat('#FACC15'),
        };

        // Ground Plane
        const initGroundMat = Scene3DHelper.makeLitMat('#FFFFFF', null, 16, 16, 0.04, 0.06);
        this._groundNode = Scene3DHelper.addMeshNode(this._scene, Scene3DHelper.getUnitPlane(), initGroundMat, 58, 1, 58, 0, 0, 0);
        this._groundMr = this._groundNode.getComponent(Laya.MeshRenderer)!;

        // Biome props container
        this._biomePropsRoot = new Laya.Sprite3D();
        this._scene.addChild(this._biomePropsRoot);

        // Glowing White Range Ring Ground Decal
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
        const rangeMat = Scene3DHelper.makeDecalMat(ringTex, '#FFFFFF', 0.85, false);
        this._rangeRingNode = Scene3DHelper.addGroundDecal(this._scene, 17, 17, rangeMat, 0, 0.04, 0);

        // Expanding Flame / Frost Ground Ring VFX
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
        this._flameRingNode = Scene3DHelper.addGroundDecal(this._scene, 4, 4, this._flameRingMat, 0, 0.08, 0);
        this._flameRingNode.active = false;
        this._matBossAura = Scene3DHelper.makeDecalMat(fxRingTex, '#F43F5E', 0.72, true);
        this._matCasterAura = Scene3DHelper.makeDecalMat(fxRingTex, '#38BDF8', 0.65, true);
        this._matImpAura = Scene3DHelper.makeDecalMat(fxRingTex, '#C084FC', 0.58, true);
        this._matChillAura = Scene3DHelper.makeDecalMat(fxRingTex, '#67E8F9', 0.78, true);

        // Translucent 3D Frost Shield Dome around castle
        this._frostDomeMat = Scene3DHelper.makeUnlitMat('#38BDF8', 0.32);
        this._frostDomeNode = Scene3DHelper.addSphere(this._scene, 5.2, this._frostDomeMat, 0, 1.2, 0);
        this._frostDomeNode.active = false;

        // Build Central Stone Castle Tower + Chibi Mage
        this._buildCastleAndMage();

        // Orbiting Arcane Orbs Pool (6)
        const orbMat = Scene3DHelper.makeUnlitMat('#38BDF8', 1);
        const orbGlowMat = Scene3DHelper.makeUnlitMat('#E0F2FE', 0.55);
        for (let i = 0; i < 6; i++) {
            const orbRoot = new Laya.Sprite3D();
            Scene3DHelper.addSphere(orbRoot, 0.62, orbMat, 0, 0, 0);
            Scene3DHelper.addSphere(orbRoot, 0.92, orbGlowMat, 0, 0, 0);
            orbRoot.active = false;
            this._scene.addChild(orbRoot);
            this._orbNodes.push(orbRoot);
        }

        // Vertical Sky Meteor Beam Pool (10)
        const beamCoreMat = Scene3DHelper.makeUnlitMat('#FEF08A', 0.92);
        const beamOuterMat = Scene3DHelper.makeUnlitMat('#F97316', 0.45);
        for (let i = 0; i < 10; i++) {
            const b = new Laya.Sprite3D();
            Scene3DHelper.addCylinder(b, 0.72, 14, beamCoreMat, 0, 7, 0);
            Scene3DHelper.addCylinder(b, 1.55, 14, beamOuterMat, 0, 7, 0);
            Scene3DHelper.addGroundDecal(b, 3.8, 3.8, this._flameRingMat, 0, 0.12, 0);
            b.active = false;
            this._scene.addChild(b);
            this._beamNodes.push(b);
        }

        // Projectile Pool (52)
        for (let i = 0; i < 52; i++) {
            const p = Scene3DHelper.addSphere(this._scene, 0.38, this._matBoltPlayer, 0, -20, 0);
            p.active = false;
            this._projNodes.push({ node: p, mr: p.getComponent(Laya.MeshRenderer)! });
        }

        // Enemy Pool (MT_MAX_ENEMIES) with instant fallback + lazy-attached Mixamo-animated Tripo GLBs + sleek magical archetype accents
        const staffShaftMat = Scene3DHelper.makeLitMat('#1E293B');
        const orbHaloMat = Scene3DHelper.makeUnlitMat('#7DD3FC', 0.36);
        for (let i = 0; i < MT_MAX_ENEMIES; i++) {
            const root = new Laya.Sprite3D();
            root.active = false;
            const shadow = Scene3DHelper.addGroundDecal(root, 1.2, 1.2, this._matShadow, 0, 0.05, 0);
            const fallbackRoot = new Laya.Sprite3D();
            root.addChild(fallbackRoot);
            const body = Scene3DHelper.addBox(fallbackRoot, 0.65, 0.75, 0.55, this._enemyMats.goblin.body, 0, 0.42, 0);
            const head = Scene3DHelper.addSphere(fallbackRoot, 0.65, this._enemyMats.goblin.head, 0, 1.05, 0);
            const accentA = Scene3DHelper.addBox(fallbackRoot, 0.24, 0.24, 0.24, this._enemyMats.goblin.accent, -0.22, 1.35, 0.12);
            const accentB = Scene3DHelper.addBox(fallbackRoot, 0.24, 0.24, 0.24, this._enemyMats.goblin.accent, 0.22, 1.35, 0.12);
            const glbHolder = new Laya.Sprite3D();
            root.addChild(glbHolder);

            // R06: Sleek magical VFX archetype accents (preserves full Tripo PBR sculpts without crude blocky shapes!)
            const impProps = new Laya.Sprite3D();
            Scene3DHelper.addGroundDecal(impProps, 1.35, 1.35, this._matImpAura, 0, 0.07, 0);
            impProps.active = false;
            root.addChild(impProps);

            const casterProps = new Laya.Sprite3D();
            Scene3DHelper.addCylinder(casterProps, 0.055, 1.42, staffShaftMat, 0.48, 0.78, 0.28);
            const casterOrb = new Laya.Sprite3D();
            casterOrb.transform.localPosition = new Laya.Vector3(0.48, 1.54, 0.28);
            Scene3DHelper.addSphere(casterOrb, 0.17, this._matCasterStaff, 0, 0, 0);
            Scene3DHelper.addSphere(casterOrb, 0.28, orbHaloMat, 0, 0, 0);
            casterProps.addChild(casterOrb);
            Scene3DHelper.addGroundDecal(casterProps, 1.65, 1.65, this._matCasterAura, 0, 0.07, 0);
            casterProps.active = false;
            glbHolder.addChild(casterProps);

            const golemProps = new Laya.Sprite3D();
            Scene3DHelper.addGroundDecal(golemProps, 2.35, 2.35, this._flameRingMat, 0, 0.07, 0);
            Scene3DHelper.addSphere(golemProps, 0.22, this._matGolemCore, 0, 1.12, 0.46);
            golemProps.active = false;
            glbHolder.addChild(golemProps);

            const bossProps = new Laya.Sprite3D();
            const bossAura = Scene3DHelper.addGroundDecal(bossProps, 4.3, 4.3, this._matBossAura, 0, 0.08, 0);
            bossProps.active = false;
            root.addChild(bossProps);

            // Sleek translucent frost-chill ground ring (preserves Boss/Enemy PBR sculpts while clearly telegraphing Chill!)
            const chillRing = Scene3DHelper.addGroundDecal(root, 1.9, 1.9, this._matChillAura, 0, 0.09, 0);
            chillRing.active = false;

            this._scene.addChild(root);
            this._enemyPool.push({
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
                glbGoblin: null,
                glbCaster: null,
                glbGolem: null,
                glbBoss: null,
                impProps,
                casterProps,
                casterOrb,
                golemProps,
                bossProps,
                bossAura,
                chillRing,
                activeKind: null,
                flashing: false,
                chilled: false,
            });
        }

        // Hit Spark Pool (64)
        for (let i = 0; i < 64; i++) {
            const sp = Scene3DHelper.addBox(this._scene, 0.2, 0.2, 0.2, this._matSparkGold, 0, -20, 0);
            sp.active = false;
            this._sparkPool.push({
                node: sp,
                mr: sp.getComponent(Laya.MeshRenderer)!,
                vx: 0,
                vy: 0,
                vz: 0,
                life: 0,
                maxLife: 0.3,
            });
        }

        // R07: Animated Enemy Death Collapse / Pop-Burst Pool (18, zero-GC)
        for (let i = 0; i < 18; i++) {
            const dRoot = new Laya.Sprite3D();
            dRoot.active = false;
            const dCore = Scene3DHelper.addSphere(dRoot, 0.92, this._matDeathEmber, 0, 0.65, 0);
            const dRing = Scene3DHelper.addGroundDecal(dRoot, 1.8, 1.8, this._flameRingMat, 0, 0.07, 0);
            this._scene.addChild(dRoot);
            this._deathPool.push({
                root: dRoot,
                core: dCore,
                coreMr: dCore.getComponent(Laya.MeshRenderer)!,
                ring: dRing,
                ringMr: dRing.getComponent(Laya.MeshRenderer)!,
                x: 0,
                z: 0,
                vx: 0,
                vz: 0,
                yawDeg: 0,
                scale: 1,
                life: 0,
                maxLife: 0.32,
            });
        }
        // Interactive 3D Arcane Mana Shrines Pool (3, zero-GC, backed by Tripo prop_rune_obelisk.glb)
        const shrineCoreMat = Scene3DHelper.makeUnlitMat('#38BDF8', 0.96);
        const shrineGoldMat = Scene3DHelper.makeUnlitMat('#FACC15', 0.96);
        for (let i = 0; i < 3; i++) {
            const cRoot = new Laya.Sprite3D();
            cRoot.active = false;
            const cFallback = new Laya.Sprite3D();
            Scene3DHelper.addBox(cFallback, 0.72, 1.9, 0.72, shrineCoreMat, 0, 0.95, 0, 45);
            cRoot.addChild(cFallback);
            const cGlbHolder = new Laya.Sprite3D();
            cRoot.addChild(cGlbHolder);
            const cRing = Scene3DHelper.addGroundDecal(cRoot, 2.7, 2.7, this._matCasterAura, 0, 0.08, 0);
            const cBeacon = Scene3DHelper.addSphere(cRoot, 0.42, shrineGoldMat, 0, 2.55, 0);
            this._scene.addChild(cRoot);
            this._crystalPool.push({
                root: cRoot,
                fallback: cFallback,
                glbHolder: cGlbHolder,
                glbInst: null,
                ring: cRing,
                beacon: cBeacon,
            });
        }

        // Pooled 2D Sky-to-Ground Tap-Smite Lightning Bolts (10, zero-GC)
        for (let i = 0; i < 10; i++) {
            this._smiteBolts.push({ wx: 0, wz: 0, life: 0, maxLife: 0.24, seed: 0, color: '#38BDF8', thickness: 5.0 });
        }

        // R21–R34: Small Magic Multi-Layer 3D VFX Engine (Sky Dome, Astrolabe Runes, Hex Frost Dome, Solar Meteor, Trails, Loot Arcs)
        this._vfx = new MageTowerVfx(this._scene);
        this._vfx.qualityMode = this._profile.qualityPref;
    }

    private _buildCastleAndMage(): void {
        this._castleRoot = new Laya.Sprite3D();
        this._scene.addChild(this._castleRoot);

        const stoneLight = Scene3DHelper.makeLitMat('#94A3B8');
        const stoneMid = Scene3DHelper.makeLitMat('#64748B');
        const stoneDark = Scene3DHelper.makeLitMat('#334155');
        const doorMat = Scene3DHelper.makeLitMat('#1E293B');
        const shieldRim = Scene3DHelper.makeLitMat('#EAB308');
        const shieldCore = Scene3DHelper.makeLitMat('#38BDF8');
        const wispMat = Scene3DHelper.makeUnlitMat('#FB923C', 1);

        // Contact shadow & stepped stone castle keep (fallback replaced seamlessly once castle_tower.glb loads)
        Scene3DHelper.addGroundDecal(this._castleRoot, 4.6, 4.6, this._matShadow, 0, 0.04, 0);
        this._castleFallback = new Laya.Sprite3D();
        this._castleRoot.addChild(this._castleFallback);
        Scene3DHelper.addBox(this._castleFallback, 2.75, 0.32, 2.75, stoneDark, 0, 0.16, 0);
        Scene3DHelper.addBox(this._castleFallback, 2.35, 1.55, 2.35, stoneMid, 0, 1.05, 0);
        Scene3DHelper.addBox(this._castleFallback, 2.55, 0.28, 2.55, stoneLight, 0, 1.88, 0);
        Scene3DHelper.addBox(this._castleFallback, 1.85, 0.12, 1.85, stoneDark, 0, 2.02, 0);

        // 8 Battlement Crenellations
        const merlons: Array<[number, number]> = [
            [-1.08, -1.08], [0, -1.08], [1.08, -1.08],
            [-1.08, 0], [1.08, 0],
            [-1.08, 1.08], [0, 1.08], [1.08, 1.08],
        ];
        for (const [mx, mz] of merlons) {
            Scene3DHelper.addBox(this._castleFallback, 0.44, 0.36, 0.44, stoneLight, mx, 2.18, mz);
        }

        // Castle Front Gate & Iconic Blue-Gold Shield Emblem
        Scene3DHelper.addBox(this._castleFallback, 0.72, 0.92, 0.18, doorMat, 0, 0.62, 1.18);
        Scene3DHelper.addCylinder(this._castleFallback, 1.05, 0.16, shieldRim, 0, 1.18, 1.24).transform.localRotationEuler =
            new Laya.Vector3(90, 0, 0);
        Scene3DHelper.addCylinder(this._castleFallback, 0.78, 0.20, shieldCore, 0, 1.18, 1.26).transform.localRotationEuler =
            new Laya.Vector3(90, 0, 0);

        // Solid rooftop podium floor inside castle keep so the Mage stands cleanly on battlements
        Scene3DHelper.addBox(this._castleRoot, 1.92, 0.24, 1.92, stoneDark, 0, 2.15, 0);

        // 4 Layered Floating Corner Brazier Wisps (sleek golden core + translucent amber halo!)
        const wispCoreMat = Scene3DHelper.makeUnlitMat('#FEF08A', 1);
        const wispHaloMat = Scene3DHelper.makeUnlitMat('#FB923C', 0.46);
        const wispCoords: Array<[number, number]> = [
            [-1.18, -1.18], [1.18, -1.18], [-1.18, 1.18], [1.18, 1.18],
        ];
        for (const [wx, wz] of wispCoords) {
            const wispRoot = new Laya.Sprite3D();
            wispRoot.transform.localPosition = new Laya.Vector3(wx, 2.86, wz);
            Scene3DHelper.addSphere(wispRoot, 0.16, wispCoreMat, 0, 0, 0);
            Scene3DHelper.addSphere(wispRoot, 0.30, wispHaloMat, 0, 0.04, 0);
            this._castleRoot.addChild(wispRoot);
            this._cornerWisps.push(wispRoot);
        }

        // Chibi Mage perched on castle battlements (fallback replaced seamlessly once Mixamo mage_hero.glb loads)
        this._mageRoot = new Laya.Sprite3D();
        this._mageRoot.transform.localPosition = new Laya.Vector3(0, 2.26, 0);
        this._castleRoot.addChild(this._mageRoot);
        this._mageFallback = new Laya.Sprite3D();
        this._mageRoot.addChild(this._mageFallback);

        const initSkin = MT_SKIN_MAP.arcane_violet;
        const robeMat = Scene3DHelper.makeLitMat(initSkin.robeHex);
        const faceMat = Scene3DHelper.makeLitMat('#0F172A');
        const eyeMat = Scene3DHelper.makeUnlitMat(initSkin.eyeHex, 1);
        const staffWood = Scene3DHelper.makeLitMat('#92400E');
        const orbMat = Scene3DHelper.makeUnlitMat(initSkin.staffHex, 1);

        const robe = Scene3DHelper.addCylinder(this._mageFallback, 0.82, 0.76, robeMat, 0, 0.38, 0);
        this._mageRobeMr = robe.getComponent(Laya.MeshRenderer)!;
        Scene3DHelper.addSphere(this._mageFallback, 0.56, faceMat, 0, 0.88, 0.04);
        const eyeL = Scene3DHelper.addSphere(this._mageFallback, 0.11, eyeMat, -0.11, 0.90, 0.28);
        const eyeR = Scene3DHelper.addSphere(this._mageFallback, 0.11, eyeMat, 0.11, 0.90, 0.28);
        this._mageEyeLMr = eyeL.getComponent(Laya.MeshRenderer)!;
        this._mageEyeRMr = eyeR.getComponent(Laya.MeshRenderer)!;

        // Pointed Wizard Hat (Brim + 2 tapered tiers)
        Scene3DHelper.addCylinder(this._mageFallback, 1.08, 0.12, robeMat, 0, 1.12, 0);
        const hatTop = Scene3DHelper.addCylinder(this._mageFallback, 0.54, 0.62, robeMat, 0, 1.44, -0.04);
        hatTop.transform.localRotationEuler = new Laya.Vector3(-12, 0, 0);
        this._mageHatMr = hatTop.getComponent(Laya.MeshRenderer)!;

        // Floating Arcane Crystal Companion Orb beside Mage (sleek luminous crystal sphere + outer aura!)
        Scene3DHelper.addCylinder(this._mageFallback, 0.10, 1.25, staffWood, 0.52, 0.78, 0.16);
        const staffOrbRoot = new Laya.Sprite3D();
        staffOrbRoot.transform.localPosition = new Laya.Vector3(0.68, 1.48, 0.28);
        const orbCore = Scene3DHelper.addSphere(staffOrbRoot, 0.19, orbMat, 0, 0, 0);
        Scene3DHelper.addSphere(staffOrbRoot, 0.34, Scene3DHelper.makeUnlitMat('#E879F9', 0.34), 0, 0, 0);
        this._mageRoot.addChild(staffOrbRoot);
        this._mageStaffOrb = staffOrbRoot;
        this._mageStaffOrbMr = orbCore.getComponent(Laya.MeshRenderer)!;

        // R08 & R09: Tower Summit Heroic Cast Foot Halo + Subtle Orbiting Arcane Sparkles
        const haloTex = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const cx = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(cx, cx, s * 0.42, 0, Math.PI * 2);
            ctx.stroke();
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cx, s * 0.30, 0, Math.PI * 2);
            ctx.stroke();
            for (let k = 0; k < 8; k++) {
                const a = (k / 8) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(a) * s * 0.30, cx + Math.sin(a) * s * 0.30);
                ctx.lineTo(cx + Math.cos(a) * s * 0.44, cx + Math.sin(a) * s * 0.44);
                ctx.stroke();
            }
        });
        this._mageFootHaloMat = Scene3DHelper.makeDecalMat(haloTex, '#FACC15', 0.38, true);
        this._mageFootHalo = Scene3DHelper.addGroundDecal(this._castleRoot, 2.2, 2.2, this._mageFootHaloMat, 0, 2.31, 0);

        this._mageGrimoireRoot = new Laya.Sprite3D();
        this._mageGrimoireRoot.transform.localPosition = new Laya.Vector3(0, 3.2, 0);
        this._castleRoot.addChild(this._mageGrimoireRoot);
        const moteGold = Scene3DHelper.makeUnlitMat('#FDE047', 0.9);
        const moteViolet = Scene3DHelper.makeUnlitMat('#C084FC', 0.9);
        Scene3DHelper.addSphere(this._mageGrimoireRoot, 0.11, moteGold, 0.96, 0.12, 0);
        Scene3DHelper.addSphere(this._mageGrimoireRoot, 0.09, moteViolet, -0.96, -0.04, 0);
        Scene3DHelper.addSphere(this._mageGrimoireRoot, 0.08, moteGold, 0, 0.08, 0.96);
    }

    private _loadTripoGlbModelsAsync(): void {
        // 1. Sculpted Stone Castle Tower Keep (2,304 tris, 238 KB, front blue-gold shield facing camera +Z)
        Scene3DHelper.loadGlbPrefab('assets/models/castle_tower.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            const inst = Scene3DHelper.instantiateGlb(prefab, this._castleRoot, 2.65, -90, 1.32);
            this._castleGlb = inst;
            this._castleFallback.active = false;
        });

        // 2. Mixamo-Rigged Chibi Arcane Mage (2,302 tris, 65 mixamorig bones, 'idle' + 'cast' clips, R02: rotYDeg=-90 aligns +X model fwd -> +Z)
        Scene3DHelper.loadGlbPrefab('assets/models/mage_hero.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            const inst = Scene3DHelper.instantiateGlb(prefab, this._mageRoot, 1.95, -90, 0);
            Scene3DHelper.playGlbAnim(inst, 'idle', 1.0, true);
            this._mageGlb = inst;
            this._mageFallback.active = false;
            this._applyMageSkinVisuals(this._profile.equippedSkin);
        });

        // 3. Mixamo-Rigged Goblin Raider (1,725 tris, 65 mixamorig bones, 'run' + 'slash' clips)
        Scene3DHelper.loadGlbPrefab('assets/models/enemy_goblin.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._goblinPrefab = prefab;
            for (const slot of this._enemyPool) {
                if (slot.root.active && slot.activeKind) {
                    this._ensureEnemyGlbAttached(slot, slot.activeKind);
                }
            }
        });

        // 4. Mixamo-Rigged Armored Horned Behemoth Boss (2,686 tris, 65 mixamorig bones, 'walk' + 'roar' clips)
        Scene3DHelper.loadGlbPrefab('assets/models/enemy_boss.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._bossPrefab = prefab;
            for (const slot of this._enemyPool) {
                if (slot.root.active && slot.activeKind) {
                    this._ensureEnemyGlbAttached(slot, slot.activeKind);
                }
            }
        });

        // 5. Tripo Mixamo-Rigged Arcane Cultist Caster (2,015 tris, 65 mixamorig bones, 'walk' + 'cast' clips)
        Scene3DHelper.loadGlbPrefab('assets/models/enemy_caster.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._casterPrefab = prefab;
            for (const slot of this._enemyPool) {
                if (slot.root.active && slot.activeKind === 'caster') {
                    this._ensureEnemyGlbAttached(slot, 'caster');
                }
            }
        });

        // 6. Tripo Mixamo-Rigged Molten Stone Golem (2,014 tris, 65 mixamorig bones, 'walk' + 'slash' clips)
        Scene3DHelper.loadGlbPrefab('assets/models/enemy_golem.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._golemPrefab = prefab;
            for (const slot of this._enemyPool) {
                if (slot.root.active && slot.activeKind === 'golem') {
                    this._ensureEnemyGlbAttached(slot, 'golem');
                }
            }
        });

        // 7. Tripo Stylized Fantasy Pine Tree (2,068 tris, bottom-center pivot, height 1.0)
        Scene3DHelper.loadGlbPrefab('assets/models/prop_fantasy_tree.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._treePrefab = prefab;
            this._applyWorldBiome(this._profile.selectedWorld);
        });

        // 8. Tripo Glowing Rune Obelisk Monument & Interactive Mana Shrine (2,067 tris, bottom-center pivot, height 1.0)
        Scene3DHelper.loadGlbPrefab('assets/models/prop_rune_obelisk.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._obeliskPrefab = prefab;
            for (const cSlot of this._crystalPool) {
                if (!cSlot.glbInst) {
                    cSlot.glbInst = Scene3DHelper.instantiateGlb(prefab, cSlot.glbHolder, 2.25, 0, 0);
                    cSlot.fallback.active = false;
                }
            }
            this._applyWorldBiome(this._profile.selectedWorld);
        });
    }

    private _ensureEnemyGlbAttached(slot: EnemyPoolSlot, kind: MtEnemyKind): GlbInstance | null {
        if (slot.glbGoblin) slot.glbGoblin.root.active = false;
        if (slot.glbCaster) slot.glbCaster.root.active = false;
        if (slot.glbGolem) slot.glbGolem.root.active = false;
        if (slot.glbBoss) slot.glbBoss.root.active = false;

        if (kind === 'boss') {
            if (!slot.glbBoss && this._bossPrefab) {
                slot.glbBoss = Scene3DHelper.instantiateGlb(this._bossPrefab, slot.glbHolder, 1.0, -90, 0);
                Scene3DHelper.playGlbAnim(slot.glbBoss, 'walk', 1.0, true);
            }
            if (slot.glbBoss) {
                slot.glbBoss.root.active = true;
                this._tmpV1.setValue(3.2, 3.2, 3.2);
                slot.glbBoss.root.transform.localScale = this._tmpV1;
                slot.fallbackRoot.active = false;
                return slot.glbBoss;
            }
        } else if (kind === 'golem') {
            if (!slot.glbGolem && this._golemPrefab) {
                slot.glbGolem = Scene3DHelper.instantiateGlb(this._golemPrefab, slot.glbHolder, 1.0, -90, 0);
                Scene3DHelper.playGlbAnim(slot.glbGolem, 'walk', 1.0, true);
            }
            if (slot.glbGolem) {
                slot.glbGolem.root.active = true;
                this._tmpV1.setValue(2.25, 2.25, 2.25);
                slot.glbGolem.root.transform.localScale = this._tmpV1;
                slot.fallbackRoot.active = false;
                return slot.glbGolem;
            }
        } else if (kind === 'caster') {
            if (!slot.glbCaster && this._casterPrefab) {
                slot.glbCaster = Scene3DHelper.instantiateGlb(this._casterPrefab, slot.glbHolder, 1.0, -90, 0);
                Scene3DHelper.playGlbAnim(slot.glbCaster, 'walk', 1.0, true);
            }
            if (slot.glbCaster) {
                slot.glbCaster.root.active = true;
                this._tmpV1.setValue(1.88, 1.88, 1.88);
                slot.glbCaster.root.transform.localScale = this._tmpV1;
                slot.fallbackRoot.active = false;
                return slot.glbCaster;
            }
        } else {
            if (!slot.glbGoblin && this._goblinPrefab) {
                slot.glbGoblin = Scene3DHelper.instantiateGlb(this._goblinPrefab, slot.glbHolder, 1.0, -90, 0);
                Scene3DHelper.playGlbAnim(slot.glbGoblin, 'run', 1.15, true);
            }
            if (slot.glbGoblin) {
                slot.glbGoblin.root.active = true;
                const sc = kind === 'imp' ? 1.28 : 1.52;
                this._tmpV1.setValue(sc, sc, sc);
                slot.glbGoblin.root.transform.localScale = this._tmpV1;
                slot.fallbackRoot.active = false;
                return slot.glbGoblin;
            }
        }
        slot.fallbackRoot.active = true;
        return null;
    }

    private _applyMageSkinVisuals(skinId: MtSkinId): void {
        const skin = MT_SKIN_MAP[skinId] ?? MT_SKIN_MAP.arcane_violet;
        const robeMat = Scene3DHelper.makeLitMat(skin.robeHex);
        const eyeMat = Scene3DHelper.makeUnlitMat(skin.eyeHex, 1);
        const orbMat = Scene3DHelper.makeUnlitMat(skin.staffHex, 1);
        this._mageRobeMr.sharedMaterial = robeMat;
        this._mageHatMr.sharedMaterial = robeMat;
        this._mageEyeLMr.sharedMaterial = eyeMat;
        this._mageEyeRMr.sharedMaterial = eyeMat;
        this._mageStaffOrbMr.sharedMaterial = orbMat;
        // Preserve full sculpted PBR textures on mage_hero.glb; express skin through glowing aura/orb palette!
        if (this._mageGlb) {
            Scene3DHelper.setGlbOverrideMat(this._mageGlb, null);
        }
        if (this._mageFootHaloMat) {
            this._mageFootHaloMat.albedoColor = Scene3DHelper.hexColor(skin.staffHex, 0.42);
        }
    }

    private _applyWorldBiome(worldIndex: number): void {
        const ws = MT_WORLDS[worldIndex] ?? MT_WORLDS[0];
        this._scene.ambientColor = Scene3DHelper.hexColor(ws.ambientHex);
        this._scene.fogColor = Scene3DHelper.hexColor(ws.fogHex);
        this._sunLight.color = Scene3DHelper.hexColor(ws.sunHex);
        this._camera.clearColor = Scene3DHelper.hexColor(ws.skyHex);
        this._vfx?.applyBiome(worldIndex);

        const checkerTex = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            const half = s * 0.5;
            ctx.fillStyle = ws.checkerA;
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = ws.checkerB;
            ctx.fillRect(0, 0, half, half);
            ctx.fillRect(half, half, half, half);
        });
        this._groundMr.sharedMaterial = Scene3DHelper.makeLitMat('#FFFFFF', checkerTex, 15, 15, 0.04, 0.05);

        // Rebuild perimeter biome scenery props
        this._biomePropsRoot.destroyChildren();
        const mainMat = Scene3DHelper.makeLitMat(ws.propMain);
        const accentMat = Scene3DHelper.makeLitMat(ws.propAccent);
        const trunkMat = Scene3DHelper.makeLitMat('#6B4423');
        const crystalGlow = Scene3DHelper.makeUnlitMat(ws.accentHex, 0.92);

        for (let i = 0; i < 28; i++) {
            const angle = (i / 28) * Math.PI * 2 + (i % 2) * 0.08;
            const r = 15.8 + (i % 3) * 2.4;
            const px = Math.cos(angle) * r;
            const pz = Math.sin(angle) * r;
            const scale = 0.85 + (i % 4) * 0.22;

            if (worldIndex === 0) {
                // Emerald Glade: sculpted Tripo Fantasy Pine Trees + Cardinal Arcane Rune Obelisks
                if (i % 7 === 0 && this._obeliskPrefab) {
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, 3.1 * scale, i * 43, 0);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else if (this._treePrefab) {
                    const tr = Scene3DHelper.instantiateGlb(this._treePrefab, this._biomePropsRoot, 3.2 * scale, i * 57, 0);
                    tr.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    Scene3DHelper.addCylinder(this._biomePropsRoot, 0.45 * scale, 1.2 * scale, trunkMat, px, 0.6 * scale, pz);
                    Scene3DHelper.addSphere(this._biomePropsRoot, 1.9 * scale, mainMat, px, 1.65 * scale, pz);
                    Scene3DHelper.addSphere(this._biomePropsRoot, 1.3 * scale, mainMat, px, 2.55 * scale, pz);
                }
                if (i % 3 === 0 && !this._treePrefab) {
                    Scene3DHelper.addSphere(this._biomePropsRoot, 1.15 * scale, accentMat, px + 1.1, 0.45, pz - 0.8);
                }
            } else if (worldIndex === 1) {
                // Sunlit Dunes: sculpted Tripo Rune Obelisk monoliths & weathered rock clusters
                if (this._obeliskPrefab) {
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, 2.9 * scale, i * 37, 0);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    Scene3DHelper.addBox(this._biomePropsRoot, 1.4 * scale, 2.6 * scale, 1.2 * scale, mainMat, px, 1.3 * scale, pz, i * 27);
                    Scene3DHelper.addBox(this._biomePropsRoot, 0.9 * scale, 1.4 * scale, 0.9 * scale, accentMat, px + 0.9, 0.7 * scale, pz + 0.6, i * 19);
                }
            } else if (worldIndex === 2) {
                // Frost Tundra: sculpted crystalline rune obelisk spires & pine trees
                if (this._obeliskPrefab && i % 2 === 0) {
                    const ob = Scene3DHelper.instantiateGlb(this._obeliskPrefab, this._biomePropsRoot, 3.3 * scale, i * 41, 0);
                    ob.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else if (this._treePrefab) {
                    const tr = Scene3DHelper.instantiateGlb(this._treePrefab, this._biomePropsRoot, 2.8 * scale, i * 63, 0);
                    tr.root.transform.localPosition = new Laya.Vector3(px, 0, pz);
                } else {
                    Scene3DHelper.addBox(this._biomePropsRoot, 0.85 * scale, 2.8 * scale, 0.85 * scale, crystalGlow, px, 1.35 * scale, pz, i * 33);
                    Scene3DHelper.addSphere(this._biomePropsRoot, 1.45 * scale, mainMat, px - 0.8, 0.55, pz + 0.7);
                }
            } else {
                // Obsidian Rift: levitating sculpted Tripo Rune Obelisks with glowing crowns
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

    private _spawnSparks(wx: number, wy: number, wz: number, count: number, color: 'gold' | 'purple' | 'cyan' | 'dust'): void {
        const mat =
            color === 'gold'
                ? this._matSparkGold
                : color === 'cyan'
                  ? this._matSparkCyan
                  : color === 'dust'
                    ? this._matDustPuff
                    : this._matSparkPurple;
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

    private _spawnDeathBurst(
        wx: number,
        wz: number,
        kind: MtEnemyKind = 'goblin',
        yawRad = 0,
        knockX = 0,
        knockZ = 0
    ): void {
        const slot = this._deathPool[this._deathCursor];
        this._deathCursor = (this._deathCursor + 1) % this._deathPool.length;
        slot.x = wx;
        slot.z = wz;
        slot.vx = knockX * 0.45;
        slot.vz = knockZ * 0.45;
        slot.yawDeg = (yawRad * 180) / Math.PI;
        slot.scale = kind === 'boss' ? 2.6 : kind === 'golem' ? 1.55 : kind === 'imp' ? 0.88 : 1.1;
        slot.maxLife = kind === 'boss' ? 0.46 : 0.30;
        slot.life = slot.maxLife;
        slot.coreMr.sharedMaterial = kind === 'boss' ? this._matDeathGold : this._matDeathEmber;
        slot.root.active = true;
        this._tmpV1.setValue(wx, 0, wz);
        slot.root.transform.localPosition = this._tmpV1;
    }

    private _spawnSmiteBolt(wx: number, wz: number, color = '#38BDF8', thickness = 5.2): void {
        if (this._smiteBolts.length === 0) return;
        const slot = this._smiteBolts[this._smiteBoltCursor];
        this._smiteBoltCursor = (this._smiteBoltCursor + 1) % this._smiteBolts.length;
        slot.wx = wx;
        slot.wz = wz;
        slot.maxLife = 0.24;
        slot.life = slot.maxLife;
        slot.seed = this._time * 43 + this._smiteBoltCursor * 17.3;
        slot.color = color;
        slot.thickness = thickness;
    }

    // =========================================================================
    // Main Loop & 3D Synchronization
    // =========================================================================

    protected override onStart(): void {
        this.loop.register({
            update: (dt: number) => {
                this._onFrame(dt);
            },
        });
    }

    private _onFrame(dt: number): void {
        const clamped = Math.min(Math.max(0, dt), MT_MAX_FRAME_DT);
        this._time += clamped;

        // Tick real-time Lab Research once per second even in lobby or combat
        this._lastLabTickSec += clamped;
        if (this._lastLabTickSec >= 1.0) {
            this._lastLabTickSec = 0;
            const done = tickLabQueue(this._profile);
            if (done.length > 0) {
                this._model.markStatsDirty();
                this._saveProfile();
                this._showToast(`炼金研究完成：${MT_LABS.find((l) => l.id === done[0])?.nameZh ?? ''}!`, '#34D399');
                this._audio.playUpgrade();
            }
        }

        if (this._toastTimer > 0) this._toastTimer = Math.max(0, this._toastTimer - clamped);
        if (this._waveBannerTimer > 0) this._waveBannerTimer = Math.max(0, this._waveBannerTimer - clamped);
        if (this._pullFlashTimer > 0) this._pullFlashTimer = Math.max(0, this._pullFlashTimer - clamped);
        if (this._trauma > 0) this._trauma = Math.max(0, this._trauma - clamped * 2.6);
        if (this._fovPunch > 0) this._fovPunch = Math.max(0, this._fovPunch - clamped * 9.5);
        if (this._modalAnim < 1) this._modalAnim = Math.min(1, this._modalAnim + clamped * 4.8);
        for (let i = 0; i < this._smiteBolts.length; i++) {
            if (this._smiteBolts[i].life > 0) {
                this._smiteBolts[i].life = Math.max(0, this._smiteBolts[i].life - clamped);
            }
        }

        // R65: Long-press rapid upgrade repeat (110ms repeat after 280ms hold!)
        if (this._holdRegionId && this._phase === 'play' && !this._paused) {
            this._holdElapsed += clamped;
            if (this._holdElapsed >= 0.28) {
                this._holdTickAccum += clamped;
                while (this._holdTickAccum >= 0.11) {
                    this._holdTickAccum -= 0.11;
                    const reg = this._hitRegions.find((r) => r.id === this._holdRegionId);
                    if (reg?.onHold) reg.onHold();
                }
            }
        }

        // Fixed-step deterministic combat tick when actively playing
        if (this._phase === 'play' && !this._paused) {
            // R62: 0.14s Input Buffering for [Q] Meteor & [E] Frost Ward
            if (this._bufMeteorTimer > 0) {
                this._bufMeteorTimer = Math.max(0, this._bufMeteorTimer - clamped);
                if (this._model.castUltMeteor()) {
                    this._bufMeteorTimer = 0;
                    this._processCombatEvents();
                }
            }
            if (this._bufFrostTimer > 0) {
                this._bufFrostTimer = Math.max(0, this._bufFrostTimer - clamped);
                if (this._model.castUltFrost()) {
                    this._bufFrostTimer = 0;
                    this._processCombatEvents();
                }
            }

            this._accum = Math.min(0.12, this._accum + clamped);
            while (this._accum >= MT_FIXED_DT) {
                this._model.step(MT_FIXED_DT, this._profile);
                this._processCombatEvents();
                this._accum -= MT_FIXED_DT;
            }
            if (this._model.pendingBoons.length > 0 && this._phase === 'play') {
                this._phase = 'boon';
                this._modalAnim = 0;
                this._audio.playUpgrade();
            } else if (this._model.awaitingRevive && this._phase === 'play') {
                this._phase = 'revive';
                this._modalAnim = 0;
                this._saveProfile();
            } else if (this._model.runOver && this._phase === 'play') {
                this._phase = 'summary';
                this._modalAnim = 0;
                this._saveProfile();
            }
        } else if (this._phase === 'revive') {
            this._model.step(clamped, this._profile);
            if (this._model.runOver) {
                this._phase = 'summary';
                this._modalAnim = 0;
                this._saveProfile();
            }
        }

        this._ui.hoveredId = this._hoveredId;
        this._ui.update(
            clamped,
            this._phase === 'title' ? 0 : this._model.gold,
            this._phase === 'title' ? this._profile.souls : this._model.soulsEarned,
            this._phase === 'title' ? this._profile.gems : this._model.gemsEarned
        );
        const curHpRatio = this._model.hp / Math.max(1, this._model.maxHp);
        const hypeActive = this._model.overdriveTimer > 0 || this._model.killStreak >= 10;
        this._audio.updateBgm(clamped, this._phase === 'play' && !this._paused, Boolean(this._model.getActiveBoss()), curHpRatio, hypeActive);
        this._sync3D(clamped);
        this._renderHud();
    }

    private _processCombatEvents(): void {
        for (let i = 0; i < this._model.events.length; i++) {
            const ev = this._model.events[i];
            switch (ev.type) {
                case 'shoot': {
                    this._audio.playShoot();
                    this._mageCastAnimTimer = 0.55;
                    const fx = Math.sin(this._mageVisualYawRad) * 0.72;
                    const fz = Math.cos(this._mageVisualYawRad) * 0.72;
                    this._vfx?.triggerMuzzleFlash(fx, 3.68, fz);
                    break;
                }
                case 'crit':
                    this._audio.playCritCrack();
                    if (ev.x !== undefined && ev.z !== undefined) {
                        const isPyro = ev.label === 'pyro_blast';
                        this._spawnSparks(ev.x, 1.1, ev.z, isPyro ? 8 : 3, 'gold');
                        this._vfx?.spawnCritStarburst(ev.x, 1.25, ev.z, isPyro ? 1.75 : 1.05);
                        if (isPyro) {
                            this._vfx?.spawnScorchDecal(ev.x, ev.z, 2.8);
                        }
                    }
                    break;
                case 'kill':
                    this._audio.playKill(ev.streak ?? 1);
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._spawnSparks(ev.x, 0.9, ev.z, 5, 'purple');
                        this._spawnDeathBurst(ev.x, ev.z, ev.enemyKind, ev.yawRad, ev.knockX, ev.knockZ);
                        this._vfx?.spawnLootArc(ev.x, ev.z, 'gold');
                        if (Math.random() < 0.35) this._vfx?.spawnLootArc(ev.x + 0.3, ev.z, 'soul');
                    }
                    break;
                case 'boss_spawn':
                    this._trauma = Math.min(1, this._trauma + 0.45);
                    this._fovPunch = Math.max(this._fovPunch, 2.2);
                    this._bossTrail = 1;
                    this._audio.playBossAlert();
                    this._waveBannerText = ev.label ?? '巨型首领降临！';
                    this._waveBannerSub = '留意红圈重锤蓄力 · 按 [E] 凛冬圣盾可破招打断';
                    this._waveBannerColor = '#F43F5E';
                    this._waveBannerTimer = 2.6;
                    break;
                case 'boss_kill':
                    this._trauma = 0.85;
                    this._fovPunch = 3.6;
                    this._audio.playMeteor();
                    this._bridge.vibrateNative(90, 0.9);
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._spawnSparks(ev.x, 1.5, ev.z, 18, 'gold');
                        this._spawnDeathBurst(ev.x, ev.z, 'boss', ev.yawRad, ev.knockX, ev.knockZ);
                        this._vfx?.spawnCritStarburst(ev.x, 1.8, ev.z, 2.3);
                        this._vfx?.spawnLootArc(ev.x, ev.z, 'gem');
                        this._vfx?.spawnLootArc(ev.x + 0.6, ev.z - 0.4, 'soul');
                    }
                    this._waveBannerText = `首领讨伐成功！+${ev.value ?? 16} 绿宝石`;
                    this._waveBannerSub = '已计入 TapTap 全服首领讨伐榜';
                    this._waveBannerColor = '#34D399';
                    this._waveBannerTimer = 2.4;
                    this._saveProfile();
                    break;
                case 'flame_ring':
                    this._audio.playFlameRing();
                    this._mageUltPulse = Math.max(this._mageUltPulse, 0.55);
                    this._mageUltKind = 'meteor';
                    this._vfx?.spawnFlameCrescents(6, this._model.stats.range * 0.8);
                    break;
                case 'meteor':
                    this._trauma = Math.min(1, this._trauma + 0.38);
                    this._fovPunch = Math.max(this._fovPunch, 2.6);
                    this._audio.playMeteor();
                    this._bridge.vibrateNative(45, 0.7);
                    this._mageCastAnimTimer = 1.1;
                    this._mageUltPulse = 1.0;
                    this._mageUltKind = 'meteor';
                    for (let bi = 0; bi < this._model.beams.length; bi++) {
                        const b = this._model.beams[bi];
                        if (b.colorHex === '#FBBF24' && b.timer >= b.maxTimer - MT_FIXED_DT * 2) {
                            this._vfx?.spawnSolarMeteor(b.x, b.z, b.radius);
                        }
                    }
                    break;
                case 'frost_dome':
                    this._trauma = Math.min(1, this._trauma + 0.28);
                    this._fovPunch = Math.max(this._fovPunch, 1.8);
                    this._audio.playFrostDome();
                    this._mageCastAnimTimer = 0.9;
                    this._mageUltPulse = 1.0;
                    this._mageUltKind = 'frost';
                    this._vfx?.spawnFrostShardBurst(16);
                    break;
                case 'shatter':
                    this._audio.playShatter();
                    this._trauma = Math.min(1, this._trauma + 0.24);
                    this._fovPunch = Math.max(this._fovPunch, 1.6);
                    this._bridge.vibrateNative(35, 0.72);
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._spawnSparks(ev.x, 1.25, ev.z, 8, 'cyan');
                        this._spawnSparks(ev.x, 1.35, ev.z, 7, 'gold');
                        this._vfx?.spawnCritStarburst(ev.x, 1.45, ev.z, 1.9);
                        this._vfx?.spawnFrostShardBurst(10, ev.x, ev.z);
                    }
                    break;
                case 'chain':
                    this._audio.playLightning();
                    if (ev.label === 'chain_blast' && ev.x !== undefined && ev.z !== undefined) {
                        this._spawnSparks(ev.x, 1.2, ev.z, 8, 'cyan');
                        this._vfx?.spawnCritStarburst(ev.x, 1.3, ev.z, 1.65);
                    }
                    break;
                case 'tower_hit':
                    this._trauma = Math.min(1, this._trauma + 0.25);
                    this._audio.playTowerHit();
                    this._bridge.vibrateNative(35, 0.6);
                    break;
                case 'guts':
                    this._trauma = 0.75;
                    this._fovPunch = 3.2;
                    this._audio.playGutsSave();
                    this._vfx?.spawnFrostShardBurst(18);
                    this._showToast(ev.label ?? '极限锁血！', '#67E8F9');
                    break;
                case 'wave_skip':
                case 'wave_clear':
                    if (ev.type === 'wave_skip') {
                        this._waveBannerText = ev.label ?? '时空跃迁！';
                        this._waveBannerSub = '直接跳过波次并获得双倍波次赏金';
                        this._waveBannerColor = '#38BDF8';
                        this._waveBannerTimer = 2.0;
                    } else if ((ev.value ?? 0) >= 2 && (ev.value ?? 0) % 5 !== 0) {
                        this._waveBannerText = `第 ${ev.value} 波防守成功`;
                        this._waveBannerSub = this._model.activeSynergyTags.length > 0 ? `共鸣生效：${this._model.activeSynergyTags[0]}` : '波次金币与复利利息已入账';
                        this._waveBannerColor = '#FACC15';
                        this._waveBannerTimer = 1.55;
                    }
                    break;
                case 'upgrade':
                    this._audio.playUpgrade();
                    break;
                case 'smite':
                    this._audio.playLightning();
                    this._trauma = Math.min(1, this._trauma + 0.14);
                    this._mageCastAnimTimer = Math.max(this._mageCastAnimTimer, 0.45);
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._spawnSmiteBolt(ev.x, ev.z, '#38BDF8', 5.2);
                        this._spawnSparks(ev.x, 1.1, ev.z, 7, 'cyan');
                        this._vfx?.spawnCritStarburst(ev.x, 1.25, ev.z, 1.45);
                    }
                    break;
                case 'crystal_spawn':
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._spawnSparks(ev.x, 1.3, ev.z, 8, 'cyan');
                    }
                    break;
                case 'crystal_shatter':
                    this._audio.playShatter();
                    this._trauma = Math.min(1, this._trauma + 0.42);
                    this._fovPunch = Math.max(this._fovPunch, 2.4);
                    this._bridge.vibrateNative(50, 0.75);
                    if (ev.x !== undefined && ev.z !== undefined) {
                        this._spawnSmiteBolt(ev.x, ev.z, '#FACC15', 5.8);
                        this._spawnSparks(ev.x, 1.4, ev.z, 16, 'gold');
                        this._vfx?.spawnCritStarburst(ev.x, 1.6, ev.z, 2.1);
                        this._vfx?.spawnFrostShardBurst(10, ev.x, ev.z);
                        this._vfx?.spawnLootArc(ev.x, ev.z, 'gold');
                        this._vfx?.spawnLootArc(ev.x + 0.4, ev.z, 'soul');
                    }
                    this._showToast(ev.label ?? '魔晶破阵！', '#38BDF8');
                    break;
                case 'overdrive':
                    this._audio.playOverdrive();
                    this._fovPunch = Math.max(this._fovPunch, 2.0);
                    this._mageUltPulse = Math.max(this._mageUltPulse, 0.9);
                    this._mageUltKind = 'meteor';
                    this._waveBannerText = '⚡ 星穹超载触发！';
                    this._waveBannerSub = '攻速 ×1.65 · 暴击率 +25% · 击杀金币 +20%';
                    this._waveBannerColor = '#FACC15';
                    this._waveBannerTimer = 2.0;
                    break;
            }
        }
        this._model.events.length = 0;
    }

    private _sync3D(dt: number): void {
        // Camera framing + directional trauma shake (respects Settings toggle) + subtle FOV impact punch (R60)
        const shakeMult = this._profile.shakeEnabled ? 1 : 0;
        const shakeAmt = this._trauma * this._trauma * 0.44 * shakeMult;
        const sx = shakeAmt > 0.002 ? (Math.random() - 0.5) * shakeAmt * 2 : 0;
        const sz = shakeAmt > 0.002 ? (Math.random() - 0.5) * shakeAmt * 2 : 0;
        this._camera.fieldOfView = 42 - this._fovPunch * shakeMult;

        if (this._orientCheckMode) {
            // R10: Low 3/4 close-up verification framing to inspect exact character facing & silhouettes
            this._tmpCamPos.setValue(0, 7.6, 11.4);
            this._tmpCamTarget.setValue(0, 1.45, 1.1);
        } else if (this._phase === 'title') {
            const orbitA = this._time * 0.22;
            const r = 13.5;
            this._tmpCamPos.setValue(Math.sin(orbitA) * r, 11.2, Math.cos(orbitA) * r);
            this._tmpCamTarget.setValue(0, 1.3, 0);
        } else {
            const rScale = Math.max(0, this._model.stats.range - 8.4) * 0.65;
            this._tmpCamPos.setValue(sx, 17.8 + rScale * 1.15, 16.4 + rScale + sz);
            // Offset target south (+z) so castle sits cleanly above bottom 30% upgrade deck
            this._tmpCamTarget.setValue(sx * 0.5, 0.4, 2.55 + sz * 0.5);
        }
        this._camera.transform.position = this._tmpCamPos;
        this._camera.transform.lookAt(this._tmpCamTarget, this._tmpUp, false);

        // R08 & R09: Reactive Castle Corner Wisps + Orbiting Arcane Grimoire + Heroic Foot Halo
        const streakBoost = this._phase === 'play' && this._model.killStreak >= 5 ? 0.32 : 0;
        const wispScale = 1 + this._mageUltPulse * 0.55 + streakBoost + Math.sin(this._time * 7) * 0.08;
        for (let i = 0; i < this._cornerWisps.length; i++) {
            const w = this._cornerWisps[i];
            const pos = w.transform.localPosition;
            this._tmpV1.setValue(pos.x, 2.84 + Math.sin(this._time * 3.8 + i * 1.5) * 0.12 + this._mageUltPulse * 0.14, pos.z);
            w.transform.localPosition = this._tmpV1;
            this._tmpV2.setValue(wispScale, wispScale * 1.15, wispScale);
            w.transform.localScale = this._tmpV2;
        }
        if (this._mageUltPulse > 0) this._mageUltPulse = Math.max(0, this._mageUltPulse - dt * 1.65);
        this._tmpV1.setValue(0, this._time * 42, 0);
        this._mageGrimoireRoot.transform.localRotationEuler = this._tmpV1;
        this._tmpV2.setValue(0, 3.25 + Math.sin(this._time * 2.4) * 0.08 + this._mageUltPulse * 0.22, 0);
        this._mageGrimoireRoot.transform.localPosition = this._tmpV2;

        const skinAccent = (MT_SKIN_MAP[this._profile.equippedSkin] ?? MT_SKIN_MAP.arcane_violet).staffHex;
        const isOverdrive = this._phase === 'play' && this._model.overdriveTimer > 0;
        const haloScale = 2.15 + this._mageUltPulse * 1.25 + (isOverdrive ? 0.55 : 0) + Math.sin(this._time * (isOverdrive ? 8 : 3.2)) * 0.1;
        this._tmpV1.setValue(haloScale, 1, haloScale);
        this._mageFootHalo.transform.localScale = this._tmpV1;
        this._tmpV2.setValue(0, -this._time * (isOverdrive ? 76 : 28), 0);
        this._mageFootHalo.transform.localRotationEuler = this._tmpV2;
        const haloColor =
            this._mageUltPulse > 0.05
                ? this._mageUltKind === 'frost'
                    ? '#38BDF8'
                    : '#FACC15'
                : isOverdrive
                  ? '#FACC15'
                  : skinAccent;
        const haloAlpha = 0.28 + this._mageUltPulse * 0.58 + (isOverdrive ? 0.36 : 0);
        this._mageFootHaloMat.albedoColor = Scene3DHelper.hexColor(haloColor, haloAlpha);

        // R03: Smooth Mage angular tracking (shortestAngleDiff) + cast recoil lunge + ult levitation
        const targetMageYaw =
            this._phase === 'title' ? Math.sin(this._time * 0.55) * 0.42 : this._model.mageYawRad;
        const yawDiff = Math.atan2(
            Math.sin(targetMageYaw - this._mageVisualYawRad),
            Math.cos(targetMageYaw - this._mageVisualYawRad)
        );
        this._mageVisualYawRad += yawDiff * (dt > 0 ? Math.min(1, 1 - Math.exp(-dt * 18)) : 1);
        const yawDeg = (this._mageVisualYawRad * 180) / Math.PI;
        const castRecoil = this._model.mageCastRecoil;
        const mageLift = this._mageUltPulse * 0.24 + castRecoil * 0.05;
        this._tmpV1.setValue(0, 2.26 + mageLift, 0);
        this._mageRoot.transform.localPosition = this._tmpV1;
        // Forward cast anticipation tilt (+X tilts forward toward +Z, -X tilts back)
        this._tmpV2.setValue(castRecoil * 7.5, yawDeg, 0);
        this._mageRoot.transform.localRotationEuler = this._tmpV2;
        this._tmpV1.setValue(0.68, 1.48 + castRecoil * 0.14, 0.28 + castRecoil * 0.26);
        this._mageStaffOrb.transform.localPosition = this._tmpV1;
        const orbSc = 1 + castRecoil * 0.45 + this._mageUltPulse * 0.35;
        this._tmpV2.setValue(orbSc, orbSc, orbSc);
        this._mageStaffOrb.transform.localScale = this._tmpV2;
        this._tmpV3.setValue(this._time * 90, this._time * 140, 0);
        this._mageStaffOrb.transform.localRotationEuler = this._tmpV3;
        if (this._mageCastAnimTimer > 0) this._mageCastAnimTimer = Math.max(0, this._mageCastAnimTimer - dt);
        if (this._mageGlb) {
            if (this._phase === 'play' && this._mageCastAnimTimer > 0) {
                Scene3DHelper.playGlbAnim(this._mageGlb, 'cast', 1.75, false, 0.1);
            } else {
                Scene3DHelper.playGlbAnim(this._mageGlb, 'idle', 1.0, false, 0.16);
            }
        }

        // Range ring dynamic scale
        const rangeDiameter = this._model.stats.range * 2;
        this._tmpV1.setValue(rangeDiameter, 1, rangeDiameter);
        this._rangeRingNode.transform.localScale = this._tmpV1;

        // Orbiting Arcane Orbs
        for (let i = 0; i < this._orbNodes.length; i++) {
            const node = this._orbNodes[i];
            if (i < this._model.orbs.length && this._phase !== 'title') {
                const o = this._model.orbs[i];
                node.active = true;
                this._tmpV1.setValue(o.x, 1.05 + Math.sin(this._time * 5 + i) * 0.15, o.z);
                node.transform.localPosition = this._tmpV1;
            } else {
                node.active = false;
            }
        }

        // Frost Dome & Flame Ring VFX (delegates hexagonal frost ward & solar meteors to MageTowerVfx!)
        let frostState = { active: false, radius: 4.0, alpha: 0.22, color: '#67E8F9' };
        let activeRing: { radius: number; alpha: number; color: string } | null = null;
        for (let i = 0; i < this._model.rings.length; i++) {
            const r = this._model.rings[i];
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
        if (!frostState.active && this._model.shield > 0 && this._phase !== 'title') {
            frostState = {
                active: true,
                radius: 4.1,
                alpha: 0.22 + Math.sin(this._time * 4) * 0.05,
                color: '#38BDF8',
            };
        }
        this._frostDomeNode.active = false;
        if (activeRing) {
            this._flameRingNode.active = true;
            this._tmpV1.setValue(activeRing.radius * 2, 1, activeRing.radius * 2);
            this._flameRingNode.transform.localScale = this._tmpV1;
            this._flameRingMat.albedoColor = Scene3DHelper.hexColor(activeRing.color, activeRing.alpha);
        } else {
            this._flameRingNode.active = false;
        }

        // Legacy static beam pool hidden (MageTowerVfx renders falling Solar Meteor Sun + Corona + Scorch Decal!)
        for (let i = 0; i < this._beamNodes.length; i++) {
            this._beamNodes[i].active = false;
        }

        // Projectiles (with smooth fixed-step render interpolation)
        const interpAlpha = this._phase === 'play' && !this._paused ? Math.min(1, this._accum / MT_FIXED_DT) : 1;
        for (let i = 0; i < this._projNodes.length; i++) {
            const slot = this._projNodes[i];
            if (i < this._model.projectiles.length && this._phase !== 'title') {
                const p = this._model.projectiles[i];
                slot.node.active = true;
                const px = p.prevX + (p.x - p.prevX) * interpAlpha;
                const pz = p.prevZ + (p.z - p.prevZ) * interpAlpha;
                this._tmpV1.setValue(px, p.y, pz);
                slot.node.transform.localPosition = this._tmpV1;
                slot.mr.sharedMaterial = p.fromEnemy ? this._matBoltEnemy : p.isCrit ? this._matBoltCrit : this._matBoltPlayer;
                const sc = p.isCrit ? 1.35 : 1.0;
                this._tmpV2.setValue(0.38 * sc, 0.38 * sc, 0.38 * sc);
                slot.node.transform.localScale = this._tmpV2;
            } else {
                slot.node.active = false;
            }
        }

        // R04–R06: Pooled 3D Enemies (aligned facing, knockback recoil tilt, hit squash-and-stretch, archetype props)
        const enemies = this._phase === 'title' ? [] : this._model.enemies;
        for (let i = 0; i < this._enemyPool.length; i++) {
            const slot = this._enemyPool[i];
            if (i < enemies.length && enemies[i].alive) {
                const e = enemies[i];
                slot.root.active = true;
                this._configureEnemySlotShape(slot, e);
                const glb = this._ensureEnemyGlbAttached(slot, e.kind);
                const dist = Math.hypot(e.x, e.z);
                const attacking = dist <= e.attackRange + 0.35;
                const bob = glb ? 0 : Math.abs(Math.sin(e.wobblePhase)) * (e.kind === 'boss' ? 0.14 : 0.18);
                const ex = e.prevX + (e.x - e.prevX) * interpAlpha;
                const ez = e.prevZ + (e.z - e.prevZ) * interpAlpha;
                this._tmpV1.setValue(ex, bob + e.attackWindup * 0.12, ez);
                slot.root.transform.localPosition = this._tmpV1;

                // R04: Strict inward travel yaw + backward knockback recoil pitch + lateral banking roll
                const faceYawDeg = (e.yawRad * 180) / Math.PI;
                const kbSpd = Math.hypot(e.vx, e.vz);
                const recoilF = Math.min(1, kbSpd / 4.2);
                const fwdX = Math.sin(e.yawRad);
                const fwdZ = Math.cos(e.yawRad);
                const latKnock = e.vx * fwdZ - e.vz * fwdX;
                const leanRoll = recoilF > 0.05 ? Math.max(-16, Math.min(16, -latKnock * 1.4 * recoilF)) : glb ? 0 : Math.sin(e.wobblePhase) * 6;
                const recoilPitch = -24 * recoilF - e.attackWindup * 14;
                this._tmpV2.setValue(recoilPitch, faceYawDeg, leanRoll);
                slot.root.transform.localRotationEuler = this._tmpV2;

                // R05: Hit squash-and-stretch impact spring + melee windup stretch
                const sqXZ = (1 + e.hitSquash * 0.22) * (1 - e.attackWindup * 0.08);
                const sqY = (1 - e.hitSquash * 0.17) * (1 + e.attackWindup * 0.18);
                this._tmpV3.setValue(sqXZ, sqY, sqXZ);
                slot.glbHolder.transform.localScale = this._tmpV3;

                // Knockback skid dust puffs
                if (kbSpd > 2.4 && dt > 0 && Math.random() < dt * 11) {
                    this._spawnSparks(ex, 0.16, ez, 1, 'dust');
                }

                // Animate distinct archetype props (R06)
                if (e.kind === 'caster') {
                    this._tmpV1.setValue(this._time * 120, this._time * 180, 0);
                    slot.casterOrb.transform.localRotationEuler = this._tmpV1;
                } else if (e.kind === 'boss') {
                    const auraPulse = (e.phase2 ? 1.28 : 0.96) + Math.sin(this._time * (e.phase2 ? 9 : 4)) * 0.12;
                    this._tmpV1.setValue(4.1 * auraPulse, 1, 4.1 * auraPulse);
                    slot.bossAura.transform.localScale = this._tmpV1;
                    this._tmpV2.setValue(0, this._time * (e.phase2 ? 65 : 28), 0);
                    slot.bossAura.transform.localRotationEuler = this._tmpV2;
                }

                // Drive Mixamo skeletal animations cleanly based on enemy combat state!
                if (glb) {
                    const clip =
                        e.kind === 'boss'
                            ? e.phase2 || attacking
                                ? 'roar'
                                : 'walk'
                            : e.kind === 'golem'
                              ? attacking
                                  ? 'slash'
                                  : 'walk'
                              : e.kind === 'caster'
                                ? attacking
                                    ? 'cast'
                                    : 'walk'
                                : attacking
                                  ? 'slash'
                                  : 'run';
                    const animSpd = e.chillTimer > 0 ? 0.55 : e.kind === 'imp' ? 1.55 : e.kind === 'boss' ? 1.05 : 1.22;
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
                    const base = this._enemyMats[e.kind];
                    slot.bodyMr.sharedMaterial = isFlash ? this._matFlashWhite : isChill ? this._matChillIce : base.body;
                    slot.headMr.sharedMaterial = isFlash ? this._matFlashWhite : isChill ? this._matChillIce : base.head;
                    if (glb) {
                        // Preserve full Tripo sculpted PBR textures! Only brief white hit-flash overrides material; Chill uses translucent ground frost ring
                        Scene3DHelper.setGlbOverrideMat(glb, isFlash ? this._matFlashWhite : null);
                    }
                }
            } else {
                slot.root.active = false;
            }
        }

        // Pooled 3D Hit Sparks & Skid Dust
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

        // R07: Pooled Animated Death Collapse & Pop-Burst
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
            this._tmpV3.setValue(0, Math.max(0.18, (0.65 - t * 0.45) * d.scale), 0);
            d.core.transform.localPosition = this._tmpV3;
            const ringSc = d.scale * (0.9 + t * 2.4);
            this._tmpV1.setValue(ringSc, 1, ringSc);
            d.ring.transform.localScale = this._tmpV1;
        }

        // Sync Interactive 3D Arcane Mana Shrines (Tripo prop_rune_obelisk.glb)
        const crystals = this._phase === 'title' ? [] : this._model.crystals;
        for (let i = 0; i < this._crystalPool.length; i++) {
            const cSlot = this._crystalPool[i];
            if (i < crystals.length && crystals[i].alive) {
                const c = crystals[i];
                cSlot.root.active = true;
                const bobY = Math.sin(this._time * 3.4 + c.id) * 0.12;
                this._tmpV1.setValue(c.x, 0, c.z);
                cSlot.root.transform.localPosition = this._tmpV1;
                this._tmpV2.setValue(0, bobY, 0);
                cSlot.glbHolder.transform.localPosition = this._tmpV2;
                this._tmpV3.setValue(0, this._time * 48 + c.id * 37, 0);
                cSlot.glbHolder.transform.localRotationEuler = this._tmpV3;
                const rPulse = 2.45 + Math.sin(this._time * 6.2 + c.id) * 0.35;
                this._tmpV1.setValue(rPulse, 1, rPulse);
                cSlot.ring.transform.localScale = this._tmpV1;
                this._tmpV2.setValue(0, 2.55 + Math.sin(this._time * 5 + c.id) * 0.2, 0);
                cSlot.beacon.transform.localPosition = this._tmpV2;
            } else {
                cSlot.root.active = false;
            }
        }

        // Smooth Boss HP trail & update Small Magic multi-layer 3D VFX engine!
        const boss = this._model.getActiveBoss();
        if (boss) {
            const br = Math.max(0, boss.hp / Math.max(1, boss.maxHp));
            this._bossTrail += (br - this._bossTrail) * Math.min(1, dt * 4.5);
        }
        const bossTelegraph =
            boss && boss.bossSlamWindup > 0
                ? { active: true, x: boss.x, z: boss.z, prog: Math.min(1, 1 - boss.bossSlamWindup / 0.85) }
                : { active: false, x: 0, z: 0, prog: 0 };
        this._vfx?.update(
            dt,
            this._time,
            this._profile.selectedWorld,
            frostState,
            bossTelegraph,
            this._phase === 'title' ? [] : this._model.projectiles,
            this._phase === 'title' ? [] : this._model.orbs
        );
    }

    private _configureEnemySlotShape(slot: EnemyPoolSlot, e: MtEnemy): void {
        if (slot.activeKind === e.kind) return;
        slot.activeKind = e.kind;
        slot.flashing = false;
        slot.chilled = false;
        const glb = this._ensureEnemyGlbAttached(slot, e.kind);
        // Toggle R06 sleek magical archetype accents cleanly (zero PBR loss!)
        slot.impProps.active = e.kind === 'imp';
        slot.casterProps.active = e.kind === 'caster';
        slot.golemProps.active = e.kind === 'golem';
        slot.bossProps.active = e.kind === 'boss';
        slot.chillRing.active = e.chillTimer > 0;
        if (glb) {
            Scene3DHelper.setGlbOverrideMat(glb, null);
        }
        const mats = this._enemyMats[e.kind];
        slot.bodyMr.sharedMaterial = mats.body;
        slot.headMr.sharedMaterial = mats.head;
        slot.accentAMr.sharedMaterial = mats.accent;
        slot.accentBMr.sharedMaterial = mats.accent;

        if (e.kind === 'goblin') {
            slot.body.transform.localScale = new Laya.Vector3(0.58, 0.65, 0.48);
            slot.body.transform.localPosition = new Laya.Vector3(0, 0.36, 0);
            slot.head.transform.localScale = new Laya.Vector3(0.62, 0.60, 0.62);
            slot.head.transform.localPosition = new Laya.Vector3(0, 0.92, 0);
            slot.accentA.transform.localScale = new Laya.Vector3(0.14, 0.14, 0.14);
            slot.accentA.transform.localPosition = new Laya.Vector3(-0.14, 0.96, 0.26);
            slot.accentB.transform.localScale = new Laya.Vector3(0.14, 0.14, 0.14);
            slot.accentB.transform.localPosition = new Laya.Vector3(0.14, 0.96, 0.26);
            slot.shadow.transform.localScale = new Laya.Vector3(1.15, 1, 1.15);
        } else if (e.kind === 'imp') {
            slot.body.transform.localScale = new Laya.Vector3(0.45, 0.56, 0.42);
            slot.body.transform.localPosition = new Laya.Vector3(0, 0.32, 0);
            slot.head.transform.localScale = new Laya.Vector3(0.50, 0.50, 0.50);
            slot.head.transform.localPosition = new Laya.Vector3(0, 0.80, 0);
            slot.accentA.transform.localScale = new Laya.Vector3(0.16, 0.28, 0.12);
            slot.accentA.transform.localPosition = new Laya.Vector3(-0.22, 1.05, 0);
            slot.accentB.transform.localScale = new Laya.Vector3(0.16, 0.28, 0.12);
            slot.accentB.transform.localPosition = new Laya.Vector3(0.22, 1.05, 0);
            slot.shadow.transform.localScale = new Laya.Vector3(0.95, 1, 0.95);
        } else if (e.kind === 'caster') {
            slot.body.transform.localScale = new Laya.Vector3(0.64, 0.92, 0.56);
            slot.body.transform.localPosition = new Laya.Vector3(0, 0.48, 0);
            slot.head.transform.localScale = new Laya.Vector3(0.88, 0.45, 0.88);
            slot.head.transform.localPosition = new Laya.Vector3(0, 1.15, 0);
            slot.accentA.transform.localScale = new Laya.Vector3(0.24, 0.24, 0.24);
            slot.accentA.transform.localPosition = new Laya.Vector3(0.42, 0.95, 0.22);
            slot.accentB.transform.localScale = new Laya.Vector3(0.32, 0.48, 0.32);
            slot.accentB.transform.localPosition = new Laya.Vector3(0, 1.48, 0);
            slot.shadow.transform.localScale = new Laya.Vector3(1.3, 1, 1.3);
        } else if (e.kind === 'golem') {
            slot.body.transform.localScale = new Laya.Vector3(1.18, 1.15, 0.95);
            slot.body.transform.localPosition = new Laya.Vector3(0, 0.62, 0);
            slot.head.transform.localScale = new Laya.Vector3(0.75, 0.65, 0.75);
            slot.head.transform.localPosition = new Laya.Vector3(0, 1.38, 0.08);
            slot.accentA.transform.localScale = new Laya.Vector3(0.38, 0.38, 0.22);
            slot.accentA.transform.localPosition = new Laya.Vector3(0, 0.72, 0.46);
            slot.accentB.transform.localScale = new Laya.Vector3(0.45, 0.35, 0.45);
            slot.accentB.transform.localPosition = new Laya.Vector3(0, 1.72, 0);
            slot.shadow.transform.localScale = new Laya.Vector3(1.9, 1, 1.9);
        } else {
            // Giant Horned Armored Boss Behemoth
            slot.body.transform.localScale = new Laya.Vector3(1.75, 1.65, 1.35);
            slot.body.transform.localPosition = new Laya.Vector3(0, 0.88, 0);
            slot.head.transform.localScale = new Laya.Vector3(1.15, 1.05, 1.15);
            slot.head.transform.localPosition = new Laya.Vector3(0, 2.02, 0.14);
            slot.accentA.transform.localScale = new Laya.Vector3(0.32, 0.78, 0.32);
            slot.accentA.transform.localPosition = new Laya.Vector3(-0.62, 2.55, 0.15);
            slot.accentB.transform.localScale = new Laya.Vector3(0.32, 0.78, 0.32);
            slot.accentB.transform.localPosition = new Laya.Vector3(0.62, 2.55, 0.15);
            slot.shadow.transform.localScale = new Laya.Vector3(2.9, 1, 2.9);
        }
    }

    // =========================================================================
    // Commercial 2D HUD & Modals Renderer (Fantasy Astrolabe Motif A)
    // =========================================================================

    private _registerHit(
        id: string,
        x: number,
        y: number,
        w: number,
        h: number,
        onClick: () => void,
        opts?: { onHold?: () => void; tooltip?: string }
    ): boolean {
        this._hitRegions.push({ id, x, y, w, h, onClick, onHold: opts?.onHold, tooltip: opts?.tooltip });
        return this._hoveredId === id;
    }

    private _renderHud(): void {
        const g = this._hud.graphics;
        g.clear();
        this._hitRegions.length = 0;

        if (this._orientCheckMode) {
            VfxDraw.drawText(g, 'R10 3D 朝向与动作校准检验 · 法师朝+Z面向前景哥布林 · 全敌朝城堡行进', W * 0.5, 16, 'bold 14px', '#FACC15', '#070B14', 2, 'center');
            return;
        }
        if (this._phase === 'title') {
            this._renderLobbyHud(g);
        } else {
            this._renderBattleOverlay3DTo2D(g);
            this._renderBattleHud(g);
            if (this._phase === 'boon') this._renderBoonModal(g);
            else if (this._phase === 'revive') this._renderReviveModal(g);
            else if (this._phase === 'summary') this._renderSummaryModal(g);
            else if (this._settingsOpenInBattle) this._renderSettingsModal(g, () => { this._settingsOpenInBattle = false; });
            else if (this._paused) this._renderPauseModal(g);
        }

        // R67: Non-blocking ceremonial Wave / Boss Celebration Banner (never steals control!)
        if (this._waveBannerTimer > 0 && this._waveBannerText && this._phase === 'play') {
            const a = Math.min(1, this._waveBannerTimer * 2.2);
            const slideY = (1 - Math.min(1, (2.6 - this._waveBannerTimer) * 5)) * -12;
            const activeBoss = this._model.getActiveBoss();
            VfxDraw.withAlpha(g, a, () => {
                const bw = 420;
                const bx = (W - bw) * 0.5;
                const by = (activeBoss ? (activeBoss.bossSlamWindup > 0 ? 150 : 122) : 64) + slideY;
                MtUiDraw.drawOrnatePanel(g, bx, by, bw, 46, { cut: 10, border: this._waveBannerColor, borderW: 1.8, alpha: 0.94 });
                VfxDraw.drawText(g, this._waveBannerText, W * 0.5, by + 6, 'bold 15px', this._waveBannerColor, '#070B14', 1.4, 'center');
                if (this._waveBannerSub) {
                    VfxDraw.drawCrispText(g, this._waveBannerSub, W * 0.5, by + 26, '11px', MT_THEME.ivoryText, 'center', 0.65);
                }
            });
        }

        // Non-blocking top-center corner toast (docked cleanly clear of Boss Bar & Slam Cast Bar!)
        if (this._toastTimer > 0 && this._toastText) {
            const a = Math.min(1, this._toastTimer * 2.5);
            const hasBoss = this._phase === 'play' && Boolean(this._model.getActiveBoss());
            VfxDraw.withAlpha(g, a, () => {
                const tw = Math.min(480, Math.max(220, this._toastText.length * 16 + 44));
                const tx = (W - tw) * 0.5;
                const ty = hasBoss ? 166 : 122;
                MtUiDraw.drawOrnatePanel(g, tx, ty, tw, 34, { cut: 8, border: this._toastColor, borderW: 1.5, alpha: 0.94 });
                VfxDraw.drawText(g, this._toastText, W * 0.5, ty + 9, 'bold 13.5px', this._toastColor, 'transparent', 0, 'center');
            });
        }

        // R54: Optional [Tab] Compact FPS / Quality / DPS Telemetry Strip (docked top-left y=96, zero Kill Streak collision!)
        if (this._showTelemetry) {
            const fps = this._vfx?.getEstimatedFps() ?? 60;
            const qLabel = this._vfx?.qualityTier === 'high' ? '高' : this._vfx?.qualityTier === 'medium' ? '中' : '低';
            const dps = this._model.runTimeSec > 1 ? Math.round((this._model.dmgFromPrimary + this._model.dmgFromSpells + this._model.dmgFromOrbsThorns) / this._model.runTimeSec) : 0;
            const info = `FPS ${fps} · 画质:${qLabel} · 敌人:${this._model.getAliveEnemyCount()} · 秒伤:${formatCompactNumber(dps)} [Tab关闭]`;
            g.drawPath(14, 96, chamferPath(332, 24, 5), { fillStyle: 'rgba(8,13,24,0.86)' }, { strokeStyle: 'rgba(212,175,106,0.45)', lineWidth: 1 });
            VfxDraw.drawCrispText(g, info, 180, 101, 'bold 11px', '#93C5FD', 'center', 0.65);
        }

        // R53: Compact Hover Tooltip
        if (this._hoveredTooltip && this._pointerX > 0) {
            MtUiDraw.drawTooltip(g, this._pointerX, this._pointerY, this._hoveredTooltip, W, H);
        }

        // R58: Tactile Touch / Click Ripple Rings
        this._ui.renderRipples(g);
    }

    private _renderLobbyHud(g: Laya.Graphics): void {
        // Subtle top atmospheric vignette strip (no harsh black cut bar)
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawRect(0, 0, W, 62, '#0A0F1D');
        });
        VfxDraw.withAlpha(g, 0.45, () => {
            g.drawLine(0, 62, W, 62, MT_THEME.goldFrame, 1.2);
        });

        // Unified Top Resource Rail (R38: rolling counters + pop bounce!)
        MtUiDraw.drawResourcePill(g, 20, 14, 152, 34, 'soul', formatCompactNumber(Math.round(this._ui.dispSouls)), this._ui.soulPop);
        MtUiDraw.drawResourcePill(g, 182, 14, 148, 34, 'gem', formatCompactNumber(Math.round(this._ui.dispGems)), this._ui.gemPop);
        MtUiDraw.drawResourcePill(g, 340, 14, 150, 34, 'boss', `${this._profile.totalBossKills} 首领`);

        // Top-right TapTap SDK badge, Settings Gear & Quick Mute toggle
        const sdkLabel = this._bridge.sdkChannel === 'taptap' ? 'TapTap 云存档' : this._bridge.sdkChannel === 'steam' ? 'Steam 买断版' : 'TapTap 预览 · 纯IAA';
        g.drawPath(W - 322, 15, chamferPath(158, 32, 7), { fillStyle: '#121B2F' }, { strokeStyle: 'rgba(212,175,106,0.38)', lineWidth: 1.1 });
        VfxDraw.drawText(g, sdkLabel, W - 243, 23, 'bold 11.5px', MT_THEME.mutedText, 'transparent', 0, 'center');

        const setHov = this._registerHit(
            'btn_settings',
            W - 154,
            14,
            78,
            34,
            () => {
                this._lobbyModal = this._lobbyModal === 'settings' ? 'none' : 'settings';
                this._modalAnim = 0;
                this._audio.playUiClick(true);
            },
            { tooltip: '音量、震屏、画质与云存档设置' }
        );
        MtUiDraw.drawButton(g, W - 154, 14, 78, 34, '设置', {
            variant: this._lobbyModal === 'settings' ? 'gold' : 'secondary',
            hovered: setHov,
            pressed: this._ui.pressedId === 'btn_settings',
            icon: 'gear',
            fontSize: 12,
        });

        const muteHov = this._registerHit('btn_mute', W - 68, 14, 48, 34, () => {
            this._profile.audioMuted = !this._profile.audioMuted;
            this._audio.setMuted(this._profile.audioMuted);
            this._saveProfile();
        });
        MtUiDraw.drawButton(g, W - 68, 14, 48, 34, this._profile.audioMuted ? '静音' : '音效', {
            variant: 'secondary',
            hovered: muteHov,
            pressed: this._ui.pressedId === 'btn_mute',
            fontSize: 11.5,
        });

        // If a Lobby Modal is open, dim background & draw modal
        if (this._lobbyModal !== 'none') {
            VfxDraw.withAlpha(g, 0.72, () => g.drawRect(0, 0, W, H, '#060A14'));
            if (this._lobbyModal === 'skills') this._renderSkillTreeModal(g);
            else if (this._lobbyModal === 'runes') this._renderRunesModal(g);
            else if (this._lobbyModal === 'lab') this._renderLabModal(g);
            else if (this._lobbyModal === 'quests') this._renderQuestsRanksModal(g);
            else if (this._lobbyModal === 'skins') this._renderSkinsModal(g);
            else if (this._lobbyModal === 'settings') this._renderSettingsModal(g, () => { this._lobbyModal = 'none'; });
            return;
        }

        // Ceremonial Title Crest over filigree translucent obsidian ribbon (pops cleanly on all 4 biomes)
        MtUiDraw.drawOrnatePanel(g, W * 0.5 - 246, 68, 492, 60, { cut: 12, border: MT_THEME.goldFrame, filigree: true, alpha: 0.78 });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, 76, 214, '星 穹 魔 塔');
        VfxDraw.drawText(g, 'ARCANE SPIRE · 3D 单塔策略放置防御', W * 0.5, 104, 'bold 12px', MT_THEME.goldBright, 'transparent', 0, 'center');

        // R77: Offline Earnings Banner with free Claim + optional voluntary TapTap IAA 2x Claim!
        if (this._offlinePending.souls > 0) {
            const ox = W - 294;
            const oy = 76;
            const hasIaa = this.platform.isIaaMode;
            MtUiDraw.drawOrnatePanel(g, ox, oy, 274, hasIaa ? 104 : 72, { cut: 9, border: MT_THEME.soulPurple, filigree: true });
            VfxDraw.drawText(g, `离线挂机收益 (${this._offlinePending.elapsedMin}分钟)`, ox + 14, oy + 10, 'bold 12px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `+${this._offlinePending.souls} 灵魂紫液`, ox + 14, oy + 30, 'bold 15px', MT_THEME.soulPurple, 'transparent', 0, 'left');
            const claimHov = this._registerHit('btn_claim_offline', ox + 170, oy + 18, 90, 34, () => {
                this._profile.souls += this._offlinePending.souls;
                this._showToast(`已领取离线收益 +${this._offlinePending.souls} 灵魂！`, '#C084FC');
                this._offlinePending = { elapsedMin: 0, souls: 0 };
                this._audio.playUpgrade();
                this._saveProfile();
            });
            MtUiDraw.drawButton(g, ox + 170, oy + 18, 90, 34, '免费领取', { variant: 'gold', hovered: claimHov, fontSize: 12 });
            if (hasIaa) {
                const dblHov = this._registerHit('btn_claim_offline_2x', ox + 14, oy + 62, 246, 32, () => {
                    void this.platform.requestRewardAd('run_double').then((ok: boolean) => {
                        if (!ok) return;
                        const amt = this._offlinePending.souls * 2;
                        this._profile.souls += amt;
                        this._showToast(`激励双倍！领取离线收益 +${amt} 灵魂！`, '#FACC15');
                        this._offlinePending = { elapsedMin: 0, souls: 0 };
                        this._audio.playUpgrade();
                        this._saveProfile();
                    });
                });
                MtUiDraw.drawButton(g, ox + 14, oy + 62, 246, 32, `▶ 看激励视频 · 双倍领取 (+${this._offlinePending.souls * 2}魂)`, {
                    variant: 'iaa',
                    hovered: dblHov,
                    fontSize: 11.5,
                    time: this._time,
                });
            }
        }

        // Active Lab Queue mini indicator on top-left
        if (this._profile.labQueue.length > 0) {
            const job = this._profile.labQueue[0];
            const spec = MT_LABS.find((l) => l.id === job.labId);
            const rem = Math.max(0, Math.ceil(job.durationSec - (Date.now() - job.startedAtMs) / 1000));
            const lx = 20;
            const ly = 76;
            MtUiDraw.drawOrnatePanel(g, lx, ly, 232, 54, { cut: 8, border: '#38BDF8', alpha: 0.9 });
            VfxDraw.drawText(g, `炼金研究中：${spec?.nameZh ?? ''}`, lx + 12, ly + 8, 'bold 11.5px', '#BAE6FD', 'transparent', 0, 'left');
            const prog = Math.min(1, Math.max(0, (Date.now() - job.startedAtMs) / 1000 / Math.max(1, job.durationSec)));
            MtUiDraw.drawMetallicBar(g, lx + 12, ly + 28, 208, 15, prog, prog, '#38BDF8', '#E0F2FE', { label: `剩余 ${rem}s` });
        }

        // World Selector Plate (Above Primary CTA)
        const ws = MT_WORLDS[this._profile.selectedWorld];
        const unlocked = isWorldUnlocked(this._profile, this._profile.selectedWorld);
        const bestW = this._profile.bestWaveByWorld[this._profile.selectedWorld] ?? 0;
        const wx = W * 0.5 - 208;
        const wy = H - 222;
        MtUiDraw.drawOrnatePanel(g, wx, wy, 416, 66, { cut: 10, border: unlocked ? ws.accentHex : '#475569', rivets: true });

        const prevHov = this._registerHit('btn_world_prev', wx + 10, wy + 13, 42, 40, () => {
            this._profile.selectedWorld = (this._profile.selectedWorld + MT_WORLDS.length - 1) % MT_WORLDS.length;
            this._applyWorldBiome(this._profile.selectedWorld);
            this._audio.playUiClick(true);
            this._saveProfile();
        });
        MtUiDraw.drawButton(g, wx + 10, wy + 13, 42, 40, '◀', { variant: 'secondary', hovered: prevHov, fontSize: 16 });

        const nextHov = this._registerHit('btn_world_next', wx + 364, wy + 13, 42, 40, () => {
            this._profile.selectedWorld = (this._profile.selectedWorld + 1) % MT_WORLDS.length;
            this._applyWorldBiome(this._profile.selectedWorld);
            this._audio.playUiClick(true);
            this._saveProfile();
        });
        MtUiDraw.drawButton(g, wx + 364, wy + 13, 42, 40, '▶', { variant: 'secondary', hovered: nextHov, fontSize: 16 });

        VfxDraw.drawText(g, `世界 ${ws.index + 1} · ${ws.nameZh}`, W * 0.5, wy + 10, 'bold 17px', unlocked ? MT_THEME.ivoryText : '#94A3B8', '#070B14', 1.6, 'center');
        const worldSub = unlocked
            ? `最高记录：第 ${bestW} 波  ·  收益 ×${ws.rewardMult.toFixed(1)}`
            : `需在世界 ${ws.index} 抵御至第 ${ws.unlockPrevWave} 波解锁`;
        VfxDraw.drawText(g, worldSub, W * 0.5, wy + 38, 'bold 12px', unlocked ? ws.accentHex : '#F87171', 'transparent', 0, 'center');

        // Single High-Contrast Primary CTA: START DEFENSE
        const playHov = this._registerHit('btn_start_run', W * 0.5 - 150, H - 144, 300, 56, () => {
            if (!unlocked) {
                this._showToast(`请先通关世界 ${ws.index} 第 ${ws.unlockPrevWave} 波！`, '#F87171');
                this._audio.playUiClick(false);
                return;
            }
            this._startBattleRun();
        });
        MtUiDraw.drawButton(g, W * 0.5 - 150, H - 144, 300, 56, unlocked ? '开始守塔' : '尚未解锁', {
            subLabel: unlocked ? '第2波起肉鸽三选一 · 实时升级' : undefined,
            variant: 'primary',
            disabled: !unlocked,
            hovered: playHov,
            fontSize: 20,
            time: this._time,
        });

        // Architectural Bottom Navigation Dock
        const dockY = H - 72;
        g.drawRect(0, dockY, W, 72, '#0B101E');
        g.drawLine(0, dockY, W, dockY, MT_THEME.goldFrame, 1.6);
        VfxDraw.withAlpha(g, 0.25, () => g.drawLine(0, dockY + 2, W, dockY + 2, '#FFF8E6', 1));

        const canUpgradeAnySkill = MT_SKILLS.some((s) => canUpgradeSkill(this._profile, s.id).ok);
        const canPullRune = this._profile.gems >= RUNE_PULL_1_COST || this._profile.dailySupplyDay !== getTodayDayKey();
        const hasIdleLabSlot = this._profile.labQueue.length < this._profile.labSlotsUnlocked && this._profile.souls >= 25;
        const hasClaimableQuest = this._profile.dailyQuests.some((q) => !q.claimed && q.progress >= q.target);

        const navItems: Array<{ id: MtLobbyModal; label: string; sub: string; icon: MtIconKind; iconCol: string; badge: boolean }> = [
            { id: 'skills', label: '技能树', sub: '三系法术', icon: 'flame', iconCol: '#FB923C', badge: canUpgradeAnySkill },
            { id: 'runes', label: '魔导符文', sub: `${this._profile.equippedRunes.length}/${this._profile.unlockedRuneSlots} 槽`, icon: 'rune', iconCol: '#C084FC', badge: canPullRune },
            { id: 'lab', label: '炼金实验室', sub: `${this._profile.labQueue.length}/${this._profile.labSlotsUnlocked} 研究`, icon: 'flask', iconCol: '#38BDF8', badge: hasIdleLabSlot },
            { id: 'quests', label: '任务与榜单', sub: '每日宝石', icon: 'crown', iconCol: '#FACC15', badge: hasClaimableQuest },
            { id: 'skins', label: '法师外观', sub: `${this._profile.unlockedSkins.length}/${MT_SKINS.length}`, icon: 'hat', iconCol: '#A78BFA', badge: false },
        ];

        const navW = 196;
        const gap = 14;
        const totalNavW = navItems.length * navW + (navItems.length - 1) * gap;
        const startX = (W - totalNavW) * 0.5;

        navItems.forEach((item, idx) => {
            const nx = startX + idx * (navW + gap);
            const ny = dockY + 11;
            const hov = this._registerHit(`nav_${item.id}`, nx, ny, navW, 50, () => {
                this._lobbyModal = item.id;
                this._modalAnim = 0;
                this._audio.playUiClick(true);
            });
            MtUiDraw.drawButton(g, nx, ny, navW, 50, item.label, {
                subLabel: item.sub,
                variant: 'secondary',
                hovered: hov,
                pressed: this._ui.pressedId === `nav_${item.id}`,
                icon: item.icon,
                iconColor: item.iconCol,
                fontSize: 14,
            });
            if (item.badge) {
                g.drawCircle(nx + navW - 12, ny + 10, 6.5, '#EF4444', '#FEF08A', 1.6);
            }
        });
    }

    private _startBattleRun(): void {
        this._audio.unlock();
        this._audio.playUpgrade();
        this._lobbyModal = 'none';
        this._paused = false;
        this._phase = 'play';
        this._applyWorldBiome(this._profile.selectedWorld);
        this._applyMageSkinVisuals(this._profile.equippedSkin);
        this._model.startRun(this._profile, this._profile.selectedWorld);
        this._sync3D(0);
    }

    // =========================================================================
    // Battle 3D->2D Projected VFX + Battle HUD
    // =========================================================================

    private _renderBattleOverlay3DTo2D(g: Laya.Graphics): void {
        // Chain lightning / bounce arcs projected into 2D screen space
        for (let i = 0; i < this._model.chains.length; i++) {
            const c = this._model.chains[i];
            Scene3DHelper.projectToVirtualInto(this._camera, this._vp, c.x1, 1.15, c.z1, this._projScratch);
            Scene3DHelper.projectToVirtualInto(this._camera, this._vp, c.x2, 1.15, c.z2, this._projScratchB);
            if (this._projScratch.visible && this._projScratchB.visible) {
                VfxDraw.drawLightning(g, this._projScratch.x, this._projScratch.y, this._projScratchB.x, this._projScratchB.y, c.colorHex, '#FFFFFF', 6, 12, i + this._time * 30, 3);
            }
        }

        // Dramatic Sky-to-Ground Tap-Smite Jagged Arcane Lightning Bolts + Impact Rings
        for (let i = 0; i < this._smiteBolts.length; i++) {
            const b = this._smiteBolts[i];
            if (b.life <= 0) continue;
            Scene3DHelper.projectToVirtualInto(this._camera, this._vp, b.wx, 0.45, b.wz, this._projScratch);
            if (!this._projScratch.visible) continue;
            const tx = this._projScratch.x;
            const ty = this._projScratch.y;
            const ratio = Math.max(0, Math.min(1, b.life / b.maxLife));
            const topOffset = Math.sin(b.seed * 1.7) * 58;
            const topX = tx + topOffset;
            const jitter = 24 * (0.45 + 0.55 * ratio);
            const dynSeed = b.seed + Math.floor(this._time * 42);
            VfxDraw.withAlpha(g, Math.min(1, ratio * 1.45), () => {
                VfxDraw.drawLightning(g, topX, -12, tx, ty, b.color, '#FFFFFF', 10, jitter, dynSeed, b.thickness * (0.65 + 0.55 * ratio));
                // Crisp secondary fork off the upper-mid shaft
                const midX = topX + (tx - topX) * 0.52;
                const midY = ty * 0.52;
                const forkX = tx + (topOffset >= 0 ? -42 : 42) * (1.2 - ratio * 0.4);
                const forkY = Math.min(H - 170, ty - 18 + Math.cos(b.seed) * 26);
                VfxDraw.drawLightning(g, midX, midY, forkX, forkY, b.color, '#E0F2FE', 5, 14, dynSeed + 9, b.thickness * 0.52);

                // Expanding impact ring & radial flare at ground strike
                const ringR = 14 + (1 - ratio) * 46;
                g.drawCircle(tx, ty, ringR, undefined, b.color, 3.2 * ratio);
                g.drawCircle(tx, ty, ringR * 0.62, undefined, '#FFFFFF', 1.8 * ratio);
                VfxDraw.drawGlowCircle(g, tx, ty, 36 * ratio, b.color, 0.68 * ratio);
            });
        }

        // Commercial Directional Edge Threat Glow + Subtle Low-HP Peripheral Heartbeat Vignette
        const hpRatio = this._model.hp / Math.max(1, this._model.maxHp);
        this._edgeThreatScratch.length = 0;
        for (let i = 0; i < this._model.edgeThreats.length; i++) {
            const th = this._model.edgeThreats[i];
            this._edgeThreatScratch.push({ angleRad: th.angleRad, life: th.timer, maxLife: th.maxTimer, intensity: th.intensity });
        }
        UiKit.drawEdgeThreatGlow(g, W, H, this._edgeThreatScratch, this._phase === 'play' ? hpRatio : 1, this._time);

        // Crisp Overhead Micro-HP Bars for Golems & Mini-Elites
        for (let i = 0; i < this._model.enemies.length; i++) {
            const e = this._model.enemies[i];
            if (!e.alive || e.kind === 'boss') continue;
            if (e.kind !== 'golem' && !e.elite) continue;
            const headY = e.kind === 'golem' ? 2.55 : 2.1;
            Scene3DHelper.projectToVirtualInto(this._camera, this._vp, e.x, headY, e.z, this._projScratch);
            if (!this._projScratch.visible) continue;
            const bw = e.elite ? 58 : 48;
            const bh = 7;
            const bx = this._projScratch.x - bw * 0.5;
            const by = this._projScratch.y - 6;
            const ratio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
            g.drawPath(bx, by, roundRectPath(bw, bh, 3), { fillStyle: '#090D18' }, { strokeStyle: e.elite ? '#FACC15' : '#94A3B8', lineWidth: 1.1 });
            if (ratio > 0.01) {
                g.drawPath(bx + 1.5, by + 1.5, roundRectPath(Math.max(3, (bw - 3) * ratio), bh - 3, 2), {
                    fillStyle: e.elite ? '#F59E0B' : '#FB7185',
                });
            }
            if (e.elite) {
                VfxDraw.drawCrispText(g, '精英', this._projScratch.x, by - 13, 'bold 10px', '#FEF08A', 'center', 0.8);
            }
        }

        // Floating Tower HP & Shield Bar projected cleanly above the sculpted Mage hat
        Scene3DHelper.projectToVirtualInto(this._camera, this._vp, 0, 4.75, 0, this._projScratch);
        if (this._projScratch.visible) {
            const bx = this._projScratch.x - 62;
            const by = this._projScratch.y - 12;
            const shieldRatio = this._model.shield / Math.max(1, this._model.maxHp);
            MtUiDraw.drawMetallicBar(g, bx, by, 124, 18, hpRatio, this._model.hpTrail, '#EC4899', '#FBCFE8', {
                shieldRatio,
                label: `${formatCompactNumber(this._model.hp)}${this._model.shield > 0 ? ` +${formatCompactNumber(this._model.shield)}` : ''}`,
            });
        }

        // Interactive 3D Arcane Mana Shrine floating prompt badges + Focus Lock Target Reticle
        for (let i = 0; i < this._model.crystals.length; i++) {
            const c = this._model.crystals[i];
            if (!c.alive) continue;
            Scene3DHelper.projectToVirtualInto(this._camera, this._vp, c.x, 2.95, c.z, this._projScratch);
            if (this._projScratch.visible) {
                const cx = this._projScratch.x;
                const cy = this._projScratch.y + Math.sin(this._time * 6 + i) * 4;
                const col = c.kind === 'gold' ? '#FACC15' : '#38BDF8';
                g.drawPath(cx - 56, cy - 13, roundRectPath(112, 24, 12), { fillStyle: 'rgba(10,16,30,0.88)' }, { strokeStyle: col, lineWidth: 1.5 });
                VfxDraw.drawCrispText(g, c.kind === 'gold' ? '✦ 点破金晶!' : '⚡ 点破超载!', cx, cy - 8, 'bold 11.5px', col, 'center', 0.8);
            }
        }

        if (this._model.focusTargetId !== null) {
            const focusEnemy = this._model.enemies.find((e) => e.alive && e.id === this._model.focusTargetId);
            if (focusEnemy) {
                const topY = focusEnemy.kind === 'boss' ? 3.4 : focusEnemy.kind === 'golem' ? 2.4 : 1.85;
                Scene3DHelper.projectToVirtualInto(this._camera, this._vp, focusEnemy.x, topY, focusEnemy.z, this._projScratch);
                if (this._projScratch.visible) {
                    const fx = this._projScratch.x;
                    const fy = this._projScratch.y;
                    const r = 14 + Math.sin(this._time * 10) * 2;
                    g.drawCircle(fx, fy, r, undefined, '#FACC15', 2);
                    g.drawLine(fx - r - 4, fy, fx - r + 4, fy, '#FACC15', 2);
                    g.drawLine(fx + r - 4, fy, fx + r + 4, fy, '#FACC15', 2);
                    g.drawLine(fx, fy - r - 4, fx, fy - r + 4, '#FACC15', 2);
                    g.drawLine(fx, fy + r - 4, fx, fy + r + 4, '#FACC15', 2);
                    VfxDraw.drawCrispText(g, '集火 +15%', fx, fy - r - 17, 'bold 10.5px', '#FEF08A', 'center', 0.85);
                }
            }
        }

        // Floating Currency & Crit Starburst Drops
        for (let i = 0; i < this._model.drops.length; i++) {
            const d = this._model.drops[i];
            Scene3DHelper.projectToVirtualInto(this._camera, this._vp, d.x, d.y, d.z, this._projScratch);
            if (!this._projScratch.visible) continue;
            const a = Math.min(1, (d.timer / d.maxTimer) * 1.6);
            VfxDraw.withAlpha(g, a, () => {
                const px = this._projScratch.x;
                const py = this._projScratch.y;
                if (d.kind === 'gold') {
                    MtUiDraw.drawCurrencyIcon(g, px - 20, py + 7, 6.5, 'gold');
                    VfxDraw.drawText(g, d.text, px - 10, py, 'bold 13px', '#FEF08A', '#0A0D14', 1.8, 'left');
                } else if (d.kind === 'soul') {
                    MtUiDraw.drawCurrencyIcon(g, px - 20, py + 7, 6.5, 'soul');
                    VfxDraw.drawText(g, d.text, px - 10, py, 'bold 13px', '#E9D5FF', '#0A0D14', 1.8, 'left');
                } else if (d.kind === 'gem') {
                    MtUiDraw.drawCurrencyIcon(g, px - 28, py + 8, 7, 'gem');
                    VfxDraw.drawText(g, d.text, px - 16, py, 'bold 14px', '#6EE7B7', '#062019', 2, 'left');
                } else if (d.kind === 'crit') {
                    VfxDraw.drawText(g, d.text, px, py, 'bold 15px', '#FACC15', '#1C1104', 2, 'center');
                } else if (d.kind === 'heal') {
                    VfxDraw.drawText(g, d.text, px, py, 'bold 13px', '#67E8F9', '#082032', 1.6, 'center');
                } else {
                    VfxDraw.drawText(g, d.text, px, py, 'bold 13px', '#F8FAFC', '#090D16', 1.6, 'center');
                }
            });
        }
    }

    private _renderBattleHud(g: Laya.Graphics): void {
        // 1. Compact Top Information Strip (≤ 10% screen budget)
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(0, 0, W, 54, '#0A0F1D'));
        VfxDraw.withAlpha(g, 0.45, () => g.drawLine(0, 54, W, 54, MT_THEME.goldFrame, 1.2));

        // Left Unified Currency Pills (R38: Rolling Animated Counters + Pop Bounce!)
        MtUiDraw.drawResourcePill(g, 14, 10, 140, 34, 'gold', formatCompactNumber(Math.round(this._ui.dispGold)), this._ui.goldPop);
        MtUiDraw.drawResourcePill(g, 162, 10, 128, 34, 'soul', `+${formatCompactNumber(Math.round(this._ui.dispSouls))}`, this._ui.soulPop);
        MtUiDraw.drawResourcePill(g, 298, 10, 118, 34, 'gem', `+${Math.round(this._ui.dispGems)}`, this._ui.gemPop);

        // R40 & R75: Active Boons + Grimoire Synergy Mini-Icon Strip under left pills
        const activeBoonIds = Object.keys(this._model.boonStacks).filter((k) => (this._model.boonStacks[k as keyof typeof this._model.boonStacks] ?? 0) > 0);
        let stripX = 14;
        for (let i = 0; i < Math.min(6, activeBoonIds.length); i++) {
            const bid = activeBoonIds[i];
            const spec = MT_BOON_MAP[bid as keyof typeof MT_BOON_MAP];
            const stacks = this._model.boonStacks[bid as keyof typeof this._model.boonStacks] ?? 1;
            if (!spec) continue;
            const rs = RARITY_STYLE[spec.rarity];
            this._registerHit(`hud_boon_${bid}`, stripX, 60, 30, 30, () => {}, { tooltip: `${spec.nameZh} ×${stacks}\n${spec.descZh}` });
            g.drawPath(stripX, 60, chamferPath(30, 30, 5), { fillStyle: '#0E1629' }, { strokeStyle: rs.border, lineWidth: 1.3 });
            MtIcons.draw(g, BOON_ICONS[bid] ?? 'flame', stripX + 15, 75, 9, rs.border, '#FFFFFF');
            if (stacks > 1) {
                VfxDraw.drawCrispText(g, `${stacks}`, stripX + 26, 77, 'bold 9.5px', '#FEF08A', 'right', 0.8);
            }
            stripX += 35;
        }
        if (this._model.activeSynergyTags.length > 0) {
            const tag = this._model.activeSynergyTags[0];
            const tw = Math.max(118, tag.length * 11 + 18);
            g.drawPath(stripX + 4, 62, chamferPath(tw, 26, 6), { fillStyle: '#1C142B' }, { strokeStyle: '#FACC15', lineWidth: 1.2 });
            VfxDraw.drawText(g, `✦ ${tag}`, stripX + 4 + tw * 0.5, 68, 'bold 10.5px', '#FEF08A', 'transparent', 0, 'center');
        }

        // R78: 3-Step Non-Blocking First-Run Onboarding Chip (auto-completes cleanly!)
        if (!this._profile.onboardingDone && this._model.wave <= 2 && this._phase === 'play' && !this._model.getActiveBoss()) {
            let stepText = '';
            if (this._model.upgradesBoughtRun === 0) stepText = '新手指引 1/3 · 点击下方金色按钮强化魔导攻击（支持长按连买）';
            else if (this._model.ultMeteorCd <= 0) stepText = '新手指引 2/3 · 按 [Q] 或点击右侧天穹陨爆释放高能大招';
            else stepText = '新手指引 3/3 · 第 2 波开启祝福三选一，第 5 波迎战首领！';
            const hw = 436;
            const hx = (W - hw) * 0.5;
            MtUiDraw.drawOrnatePanel(g, hx, 62, hw, 28, { cut: 7, border: '#FACC15', borderW: 1.2, alpha: 0.88 });
            VfxDraw.drawText(g, stepText, W * 0.5, 69, 'bold 11.5px', '#FEF08A', 'transparent', 0, 'center');
        } else if (!this._profile.onboardingDone && this._model.wave >= 3) {
            this._profile.onboardingDone = true;
            this._saveProfile();
        }

        // Center Wave Progress Bar
        const waveX = W * 0.5 - 150;
        const isBossWave = this._model.wave % 5 === 0;
        const waveProg = this._model.inBreather
            ? 1
            : Math.min(1, Math.max(0.06, 1 - (this._model.enemiesRemainingToSpawn + this._model.getAliveEnemyCount()) / Math.max(8, 10 + this._model.wave * 2.4)));
        MtUiDraw.drawMetallicBar(g, waveX, 11, 300, 32, waveProg, waveProg, isBossWave ? '#E11D48' : '#7C3AED', isBossWave ? '#FDA4AF' : '#DDD6FE', {
            border: isBossWave ? '#FDA4AF' : MT_THEME.goldFrame,
            label: `世界${this._model.worldIndex + 1} · 第 ${this._model.wave} 波${isBossWave ? ' [首领波]' : ''}${this._model.inBreather ? ' · 休整' : ''}`,
        });

        // Right Controls: Speed Toggle (1x/2x/3x) + Pause/Retreat
        const has3x = (this._profile.skillLevels.chrono_clock ?? 0) > 0;
        const spdHov = this._registerHit('btn_speed', W - 156, 10, 68, 34, () => {
            const maxSpd = has3x ? 3 : 2;
            this._model.speedMode = (this._model.speedMode >= maxSpd ? 1 : this._model.speedMode + 1) as 1 | 2 | 3;
            this._audio.playUiClick(true);
        });
        MtUiDraw.drawButton(g, W - 156, 10, 68, 34, `${this._model.speedMode}× 速`, {
            variant: this._model.speedMode > 1 ? 'gold' : 'secondary',
            hovered: spdHov,
            fontSize: 13,
        });

        const pauseHov = this._registerHit('btn_pause', W - 78, 10, 64, 34, () => {
            this._paused = !this._paused;
            this._audio.playUiClick(true);
        });
        MtUiDraw.drawButton(g, W - 78, 10, 64, 34, this._paused ? '继续' : '暂停', {
            variant: 'secondary',
            hovered: pauseHov,
            fontSize: 13,
        });

        // Kill Streak Badge (non-blocking corner badge)
        if (this._model.killStreak >= 5) {
            const sx = W - 160;
            const sy = 64;
            MtUiDraw.drawOrnatePanel(g, sx, sy, 146, 30, { cut: 7, border: '#FACC15', alpha: 0.88 });
            VfxDraw.drawText(g, `连杀 ×${this._model.killStreak}`, sx + 73, sy + 7, 'bold 13px', '#FEF08A', 'transparent', 0, 'center');
        }

        // 2. R41: Winged Diablo/Hades Metallic Boss Health Bar with Status Micro-Badges + Boss Slam Cast Bar!
        const boss = this._model.getActiveBoss();
        if (boss) {
            MtUiDraw.drawWingedBossBar(
                g,
                W * 0.5,
                62,
                438,
                `巨角铠甲巨兽 · 第 ${this._model.wave} 波首领`,
                boss.hp / Math.max(1, boss.maxHp),
                this._bossTrail,
                `${formatCompactNumber(boss.hp)} / ${formatCompactNumber(boss.maxHp)}`,
                {
                    phase2: boss.phase2,
                    chilled: boss.chillTimer > 0,
                    burning: boss.burnTimer > 0,
                    time: this._time,
                }
            );
            if (boss.bossSlamWindup > 0) {
                const castProg = 1 - Math.max(0, boss.bossSlamWindup) / 0.85;
                MtUiDraw.drawBossSlamBar(g, W * 0.5, 118, 438, castProg, boss.bossSlamSmiteHits ?? 0, this._time);
            }
        }

        // 3. Right-Side Thumb Zone Tactical Ultimates ([Q] Meteor Storm & [E] Frost Aegis) with vector icons & radial cooldowns!
        this._renderUltimatePod(
            g,
            W - 122,
            H - 338,
            'ult_meteor',
            '天穹陨爆',
            '[Q]',
            'meteor',
            this._model.ultMeteorCd,
            MT_ULT_METEOR_CD * this._model.stats.spellCdMult,
            '#F97316',
            () => {
                if (this._model.castUltMeteor()) {
                    this._ui.triggerPop('ult_meteor');
                    this._processCombatEvents();
                } else {
                    this._bufMeteorTimer = 0.14;
                    this._ui.triggerWiggle('ult_meteor');
                    this._audio.playUiClick(false);
                }
            }
        );
        this._renderUltimatePod(
            g,
            W - 122,
            H - 270,
            'ult_frost',
            '凛冬圣盾',
            '[E]',
            'frost',
            this._model.ultFrostCd,
            MT_ULT_FROST_CD * this._model.stats.spellCdMult,
            '#38BDF8',
            () => {
                if (this._model.castUltFrost()) {
                    this._ui.triggerPop('ult_frost');
                    this._processCombatEvents();
                } else {
                    this._bufFrostTimer = 0.14;
                    this._ui.triggerWiggle('ult_frost');
                    this._audio.playUiClick(false);
                }
            }
        );

        // 4. Slimmed Bottom Upgrade Deck (164px height so 3D arena breathes cleanly!)
        const deckH = 164;
        const deckY = H - deckH;
        g.drawRect(0, deckY, W, deckH, '#0C1221');
        g.drawLine(0, deckY, W, deckY, MT_THEME.goldFrame, 1.8);

        // Tab Bar floating cleanly at deckY - 36
        const tabs: Array<{ id: MtUpgradeTab; key: string; label: string; accent: string }> = [
            { id: 'attack', key: '1', label: '攻击', accent: '#F43F5E' },
            { id: 'defense', key: '2', label: '防御', accent: '#38BDF8' },
            { id: 'utility', key: '3', label: '辅助', accent: '#4ADE80' },
        ];
        tabs.forEach((t, idx) => {
            const tx = 16 + idx * 132;
            const ty = deckY - 36;
            const active = this._model.activeTab === t.id;
            const hov = this._registerHit(`tab_${t.id}`, tx, ty, 124, 36, () => {
                this._model.activeTab = t.id;
                this._audio.playUiClick(true);
            });
            g.drawPath(
                tx,
                ty,
                chamferPath(124, 36, 8, 8, 0, 0),
                { fillStyle: active ? '#1A243C' : hov ? '#141D32' : '#0E1525' },
                { strokeStyle: active ? t.accent : 'rgba(212,175,106,0.4)', lineWidth: active ? 2 : 1.2 }
            );
            if (active) g.drawRect(tx + 8, ty + 2, 108, 3, t.accent);
            // Hotkey badge
            g.drawPath(tx + 8, ty + 9, roundRectPath(18, 18, 4), { fillStyle: active ? t.accent : '#25314B' });
            VfxDraw.drawText(g, t.key, tx + 17, ty + 11, 'bold 11px', active ? '#090D16' : MT_THEME.mutedText, 'transparent', 0, 'center');
            VfxDraw.drawText(g, t.label, tx + 74, ty + 10, 'bold 14px', active ? MT_THEME.ivoryText : MT_THEME.mutedText, 'transparent', 0, 'center');
        });

        // Collapsed 1-Pill Target Priority Cycler ([F] 锁敌: 最近) + Live DPS / Overdrive Pill
        const prioNames: Record<MtTargetPriority, string> = {
            closest: '最近',
            strongest: '最强',
            boss: '首领',
            low_hp: '残血',
        };
        const prioHov = this._registerHit(
            'prio_cycle',
            426,
            deckY - 32,
            136,
            28,
            () => {
                const next = this._model.cycleTargetPriority();
                this._audio.playUiClick(true);
                this._showToast(`锁敌策略：${prioNames[next]}`, '#FACC15');
            },
            { tooltip: '点击或按 [F] 循环切换锁敌优先级：最近 / 最强 / 首领 / 残血' }
        );
        MtUiDraw.drawButton(g, 426, deckY - 32, 136, 28, `[F] 锁敌: ${prioNames[this._model.targetPriority]}`, {
            variant: 'secondary',
            hovered: prioHov,
            cut: 6,
            fontSize: 11.5,
        });

        const odActive = this._model.overdriveTimer > 0;
        const dpsLabel = odActive
            ? `⚡ 超载 ${this._model.overdriveTimer.toFixed(1)}s · ${formatCompactNumber(Math.round(this._model.liveDps))}/s`
            : `秒伤 ${formatCompactNumber(Math.round(this._model.liveDps))}/s · 点战场天雷`;
        g.drawPath(
            574,
            deckY - 32,
            chamferPath(264, 28, 6),
            { fillStyle: odActive ? '#3B2308' : '#0E1629' },
            { strokeStyle: odActive ? '#FACC15' : 'rgba(56,189,248,0.52)', lineWidth: odActive ? 1.8 : 1.2 }
        );
        VfxDraw.drawCrispText(
            g,
            dpsLabel,
            706,
            deckY - 25,
            'bold 11.5px',
            odActive ? '#FEF08A' : '#7DD3FC',
            'center',
            0.75
        );

        // Bulk-Buy Mode Toggle ([×1] [×5] [MAX]) on top-right of deck
        const bulks: Array<{ mode: MtBulkMode; label: string }> = [
            { mode: 1, label: '×1' },
            { mode: 5, label: '×5' },
            { mode: 99, label: 'MAX' },
        ];
        bulks.forEach((b, idx) => {
            const bx = W - 216 + idx * 68;
            const by = deckY - 32;
            const active = this._model.bulkMode === b.mode;
            const hov = this._registerHit(`bulk_${b.mode}`, bx, by, 62, 28, () => {
                this._model.bulkMode = b.mode;
                this._audio.playUiClick(true);
            });
            MtUiDraw.drawButton(g, bx, by, 62, 28, b.label, {
                variant: active ? 'gold' : 'secondary',
                hovered: hov,
                cut: 6,
                fontSize: 12,
            });
        });

        // 6 Large Architectural Upgrade Cards (R42/R43/R65: Vector Icon Well + Hover Next-Level Delta Preview + Long-Press Rapid Buy + Wiggle/Pop!)
        const tabUpgrades = MT_UPGRADES.filter((u) => u.tab === this._model.activeTab);
        const tabAccent = this._model.activeTab === 'attack' ? '#F43F5E' : this._model.activeTab === 'defense' ? '#38BDF8' : '#4ADE80';
        const cardW = 382;
        const cardH = 68;
        const gapX = 16;
        const gapY = 10;
        const gridStartX = (W - (cardW * 3 + gapX * 2)) * 0.5;
        const gridStartY = deckY + 9;

        tabUpgrades.forEach((u, idx) => {
            const col = idx % 3;
            const row = Math.floor(idx / 3);
            const cx = gridStartX + col * (cardW + gapX);
            const cy = gridStartY + row * (cardH + gapY);
            const lv = this._model.upgradeLevels[u.id] ?? 0;
            const isMax = lv >= u.maxLevel;
            const plan = this._model.getUpgradePurchasePlan(u.id);
            const affordable = !isMax && plan.count > 0 && this._model.gold >= plan.totalCost;
            const hitId = `upg_${u.id}`;

            const doBuy = (): void => {
                const bought = this._model.buyUpgrade(u.id, this._profile);
                if (bought > 0) {
                    this._ui.triggerPop(hitId);
                    this._audio.playUpgrade();
                } else {
                    this._ui.triggerWiggle(hitId);
                    this._audio.playUiClick(false);
                }
            };

            const hov = this._registerHit(hitId, cx, cy, cardW, cardH, doBuy, { onHold: doBuy });
            const pop = this._ui.getPop(hitId);
            const wigX = this._ui.getWiggleX(hitId);

            MtUiDraw.drawOrnatePanel(g, cx + wigX, cy, cardW, cardH, {
                cut: 8,
                border: pop > 0.1 ? '#FEF08A' : affordable ? MT_THEME.goldFrame : '#2C3A55',
                borderW: hov || pop > 0.1 ? 1.85 : affordable ? 1.5 : 1.1,
                alpha: 0.96,
            });

            // Left Recessed Enamel Vector Icon Well (R36/R42)
            g.drawPath(cx + wigX + 10, cy + 10, chamferPath(46, 48, 6), { fillStyle: '#090F1E' }, { strokeStyle: affordable ? tabAccent : '#2A3752', lineWidth: 1.2 });
            MtIcons.draw(g, UPGRADE_ICONS[u.id], cx + wigX + 33, cy + 34, 13, affordable ? tabAccent : '#64748B', '#FFF8E6');

            // Name + Level Badge + Clean T3 Description + Live Value (with Hover Next-Level Delta Preview!)
            const textX = cx + wigX + 66;
            VfxDraw.drawText(g, u.nameZh, textX, cy + 7, 'bold 14.5px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `Lv.${lv}`, textX + 82, cy + 9, 'bold 11.5px', MT_THEME.goldBright, 'transparent', 0, 'left');
            VfxDraw.drawText(g, u.descZh, textX, cy + 27, '11px', MT_THEME.subtleText, 'transparent', 0, 'left');

            const curVal = this._model.formatUpgradeValue(u.id);
            const nextVal = hov && !isMax ? this._model.formatUpgradeNextValue(u.id, Math.max(1, plan.count)) : '';
            VfxDraw.drawText(
                g,
                nextVal && nextVal !== curVal ? `${curVal} → ${nextVal}` : curVal,
                textX,
                cy + 45,
                'bold 13.5px',
                nextVal ? '#4ADE80' : '#38BDF8',
                'transparent',
                0,
                'left'
            );

            // Right Gold Buy CTA Pill inside card
            const btnX = cx + wigX + cardW - 116;
            const btnY = cy + 11;
            const btnLabel = isMax ? '已满级' : `${formatCompactNumber(plan.totalCost)} 金`;
            const btnSub = isMax ? undefined : plan.count > 1 ? `+${plan.count} 级` : '升级';
            MtUiDraw.drawButton(g, btnX, btnY, 104, 46, btnLabel, {
                subLabel: btnSub,
                variant: affordable ? 'gold' : 'secondary',
                disabled: !affordable,
                hovered: hov,
                pressed: this._ui.pressedId === hitId,
                pop,
                cut: 7,
                fontSize: 13,
            });
        });
    }

    private _renderUltimatePod(
        g: Laya.Graphics,
        x: number,
        y: number,
        id: string,
        label: string,
        hotkey: string,
        icon: MtIconKind,
        cd: number,
        maxCd: number,
        accent: string,
        onClick: () => void
    ): void {
        const ready = cd <= 0.01;
        const hov = this._registerHit(id, x, y, 108, 56, onClick);
        const wigX = this._ui.getWiggleX(id);
        const pop = this._ui.getPop(id);
        const px = x + wigX;
        const py = y + (this._ui.pressedId === id ? 2 : hov && ready ? -2 : 0);

        VfxDraw.withAlpha(g, ready ? 1 : 0.78, () => {
            MtUiDraw.drawOrnatePanel(g, px, py, 108, 56, {
                cut: 9,
                border: pop > 0.1 ? '#FEF08A' : ready ? accent : '#334155',
                borderW: ready ? (hov ? 2.4 : 1.9) : 1.2,
            });
            if (ready) {
                const pulse = 0.14 + Math.sin(this._time * 5.2) * 0.08;
                VfxDraw.withAlpha(g, pulse, () => g.drawPath(px + 2, py + 2, chamferPath(104, 52, 8), { fillStyle: accent }));
            }
            // Left circular icon medallion with radial cooldown ring!
            const icx = px + 26;
            const icy = py + 28;
            g.drawCircle(icx, icy, 16, '#090F1E', ready ? accent : '#334155', 1.6);
            MtIcons.draw(g, icon, icx, icy, 10.5, ready ? accent : '#64748B', '#FFFFFF');
            if (!ready) {
                const doneRatio = Math.max(0, Math.min(1, 1 - cd / Math.max(0.1, maxCd)));
                MtUiDraw.drawRadialArc(g, icx, icy, 16, doneRatio, accent, 2.6);
            }
            VfxDraw.drawText(g, label, px + 76, py + 11, 'bold 12px', ready ? MT_THEME.ivoryText : MT_THEME.mutedText, 'transparent', 0, 'center');
            VfxDraw.drawText(
                g,
                ready ? `${hotkey} 就绪` : `${cd.toFixed(1)}s`,
                px + 76,
                py + 32,
                'bold 11.5px',
                ready ? accent : '#94A3B8',
                'transparent',
                0,
                'center'
            );
        });
    }

    // =========================================================================
    // Lobby Meta Modals: 3-Column Skill Tree / Runes / Lab / Quests & Ranks / Skins
    // =========================================================================

    private _renderModalFrame(g: Laya.Graphics, w: number, h: number, title: string, onClose: () => void): { x: number; y: number } {
        const x = (W - w) * 0.5;
        const y = (H - h) * 0.5 + 14;
        const pop = easeOutBack(this._modalAnim);
        const dy = (1 - pop) * 18;
        MtUiDraw.drawOrnatePanel(g, x, y + dy, w, h, { cut: 14, border: MT_THEME.goldFrame, borderW: 2, rivets: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + dy + 16, Math.min(340, w * 0.38), title);

        const closeHov = this._registerHit('modal_close', x + w - 54, y + dy + 12, 40, 34, () => {
            onClose();
            this._audio.playUiClick(true);
        });
        MtUiDraw.drawButton(g, x + w - 54, y + dy + 12, 40, 34, '✕', { variant: 'secondary', hovered: closeHov, fontSize: 15 });
        return { x, y: y + dy };
    }

    private _renderSkillTreeModal(g: Laya.Graphics): void {
        const mw = 1060;
        const mh = 576;
        const { x, y } = this._renderModalFrame(g, mw, mh, '三系魔导技能树', () => {
            this._lobbyModal = 'none';
        });

        const bargainPct = Math.min(35, (this._profile.labLevels.lab_bargain ?? 0) * 5);
        VfxDraw.drawText(
            g,
            `消耗灵魂紫液永久解锁与进阶法术${bargainPct > 0 ? `  ·  灵魂议价已减免 -${bargainPct}%` : ''}`,
            W * 0.5,
            y + 46,
            'bold 12px',
            MT_THEME.mutedText,
            'transparent',
            0,
            'center'
        );

        const cols: Array<{ branch: MtUpgradeTab; title: string; accent: string }> = [
            { branch: 'attack', title: '攻击系 · 毁灭法术', accent: '#F43F5E' },
            { branch: 'defense', title: '防御系 · 圣盾壁垒', accent: '#38BDF8' },
            { branch: 'utility', title: '辅助系 · 炼金时空', accent: '#4ADE80' },
        ];

        const colW = 324;
        const colGap = 18;
        const startX = x + (mw - (colW * 3 + colGap * 2)) * 0.5;
        const colY = y + 72;
        const colH = mh - 90;

        cols.forEach((c, ci) => {
            const cx = startX + ci * (colW + colGap);
            const pts = getBranchTotalPoints(this._profile, c.branch);
            // Unified Obsidian-Gold column chrome (color accents live only on header emblem, skill icons & unlocked links!)
            MtUiDraw.drawOrnatePanel(g, cx, colY, colW, colH, {
                cut: 10,
                fillTop: MT_THEME.obsidianTop,
                fillBot: MT_THEME.obsidianBot,
                border: MT_THEME.goldMuted,
                borderW: 1.4,
            });
            g.drawPoly(cx + 22, colY + 20, [0, -4.5, 4.5, 0, 0, 4.5, -4.5, 0], c.accent);
            VfxDraw.drawText(g, `${c.title}  (${pts} 级)`, cx + colW * 0.5 + 4, colY + 12, 'bold 14px', MT_THEME.goldBright, 'transparent', 0, 'center');

            const skills = MT_SKILLS.filter((s) => s.branch === c.branch).sort((a, b) => a.row - b.row);
            skills.forEach((sk, ri) => {
                const sy = colY + 46 + ri * 108;
                const lv = this._profile.skillLevels[sk.id] ?? 0;
                const check = canUpgradeSkill(this._profile, sk.id);
                const cost = getSkillSoulCost(this._profile, sk.id);

                // Tier gate divider line before row 2 (gate 3) and row 3 (gate 7)
                if (sk.tierGate > 0) {
                    const divY = sy - 11;
                    const met = pts >= sk.tierGate;
                    VfxDraw.withAlpha(g, 0.5, () => g.drawLine(cx + 18, divY, cx + colW - 18, divY, met ? MT_THEME.goldFrame : '#334155', 1.2));
                    g.drawPath(cx + colW * 0.5 - 48, divY - 9, roundRectPath(96, 18, 9), { fillStyle: '#111829' }, { strokeStyle: met ? MT_THEME.goldFrame : '#334155', lineWidth: 1 });
                    VfxDraw.drawText(g, `阶段门槛 ${pts}/${sk.tierGate}`, cx + colW * 0.5, divY - 6, 'bold 10.5px', met ? MT_THEME.goldBright : '#94A3B8', 'transparent', 0, 'center');
                }
                // Prerequisite vertical link connector (glows in branch accent ONLY when unlocked!)
                if (ri > 0) {
                    const prevLv = sk.prereq ? (this._profile.skillLevels[sk.prereq] ?? 0) : 1;
                    const linkUnlocked = lv > 0 || (prevLv > 0 && pts >= sk.tierGate);
                    g.drawLine(cx + 42, sy - 20, cx + 42, sy + 2, linkUnlocked ? c.accent : '#334155', linkUnlocked ? 2.2 : 1.6);
                }

                const hov = this._registerHit(`skill_${sk.id}`, cx + 12, sy, colW - 24, 88, () => {
                    const res = upgradeSkillTreeNode(this._profile, sk.id);
                    if (res.ok) {
                        this._audio.playUpgrade();
                        this._showToast(`${sk.nameZh} 升至 Lv.${res.newLevel}!`, c.accent);
                        this._saveProfile();
                    } else {
                        this._audio.playUiClick(false);
                        this._showToast(res.reasonZh, '#F87171');
                    }
                });

                MtUiDraw.drawOrnatePanel(g, cx + 12, sy, colW - 24, 88, {
                    cut: 8,
                    border: hov ? MT_THEME.goldBright : lv > 0 || check.ok ? MT_THEME.goldFrame : '#2C3A55',
                    borderW: hov ? 2 : lv > 0 ? 1.5 : 1.2,
                });

                // Icon Well (R44: Vector Game Icon Medallion + Circular Mastery Arc!)
                g.drawCircle(cx + 45, sy + 40, 23, lv > 0 ? '#1C2845' : '#0E1422', lv > 0 ? sk.accentHex : '#475569', 1.9);
                if (lv > 0) {
                    MtUiDraw.drawRadialArc(g, cx + 45, sy + 40, 23, lv / Math.max(1, sk.maxLevel), MT_THEME.goldBright, 2.4);
                }
                MtIcons.draw(g, SKILL_ICONS[sk.id], cx + 45, sy + 40, 13.5, lv > 0 ? sk.accentHex : '#64748B', '#FFF8E6');

                VfxDraw.drawText(g, sk.nameZh, cx + 78, sy + 12, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `Lv.${lv}/${sk.maxLevel}`, cx + colW - 24, sy + 13, 'bold 12px', lv > 0 ? MT_THEME.goldBright : '#94A3B8', 'transparent', 0, 'right');
                VfxDraw.drawText(g, sk.descZh, cx + 78, sy + 33, '11px', MT_THEME.mutedText, 'transparent', 0, 'left');

                const statusText = lv >= sk.maxLevel ? '已满级' : check.ok ? `升级 · ${cost} 灵魂` : `${check.reasonZh} (${cost} 魂)`;
                VfxDraw.drawText(
                    g,
                    statusText,
                    cx + 78,
                    sy + 62,
                    'bold 11.5px',
                    lv >= sk.maxLevel ? '#4ADE80' : check.ok ? '#E9D5FF' : '#94A3B8',
                    'transparent',
                    0,
                    'left'
                );
            });
        });
    }

    private _renderRunesModal(g: Laya.Graphics): void {
        const mw = 1040;
        const mh = 568;
        const { x, y } = this._renderModalFrame(g, mw, mh, '魔导符文与祈愿', () => {
            this._lobbyModal = 'none';
        });

        // Left Panel: Equipped Loadout Slots (2x3)
        const lx = x + 22;
        const ly = y + 66;
        const lw = 316;
        const lh = mh - 90;
        MtUiDraw.drawOrnatePanel(g, lx, ly, lw, lh, { cut: 10, border: MT_THEME.goldFrame });
        VfxDraw.drawText(
            g,
            `已装备符文 (${this._profile.equippedRunes.length}/${this._profile.unlockedRuneSlots})`,
            lx + lw * 0.5,
            ly + 14,
            'bold 14.5px',
            MT_THEME.goldBright,
            'transparent',
            0,
            'center'
        );

        for (let i = 0; i < 6; i++) {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const sx = lx + 18 + col * 144;
            const sy = ly + 48 + row * 124;
            const unlocked = i < this._profile.unlockedRuneSlots;
            const equippedId = this._profile.equippedRunes[i];

            if (unlocked && equippedId) {
                const spec = MT_RUNE_MAP[equippedId];
                const lv = this._profile.runeLevels[equippedId] ?? 1;
                const hov = this._registerHit(`eq_rune_${equippedId}`, sx, sy, 134, 112, () => {
                    toggleEquipRune(this._profile, equippedId);
                    this._audio.playUiClick(true);
                    this._saveProfile();
                });
                const rs = RARITY_STYLE[spec.rarity];
                MtUiDraw.drawOrnatePanel(g, sx, sy, 134, 112, { cut: 8, fillTop: rs.topBg, fillBot: rs.botBg, border: rs.border, borderW: hov ? 2.2 : 1.5 });
                MtUiDraw.drawRuneEmblem(g, sx + 67, sy + 36, 22, spec.rarity, RUNE_ICONS[equippedId], this._time);
                VfxDraw.drawText(g, spec.nameZh, sx + 67, sy + 66, 'bold 12.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');
                VfxDraw.drawText(g, `Lv.${lv} · 点击卸下`, sx + 67, sy + 86, '10.5px', MT_THEME.mutedText, 'transparent', 0, 'center');
            } else if (unlocked) {
                MtUiDraw.drawOrnatePanel(g, sx, sy, 134, 112, { cut: 8, border: '#334155' });
                VfxDraw.drawText(g, '空槽位', sx + 67, sy + 42, 'bold 13px', '#64748B', 'transparent', 0, 'center');
                VfxDraw.drawText(g, '点击右侧装备', sx + 67, sy + 64, '10.5px', '#475569', 'transparent', 0, 'center');
            } else {
                const nextSlot = i === this._profile.unlockedRuneSlots;
                const cost = RUNE_SLOT_COSTS[i] ?? 400;
                const hov = nextSlot
                    ? this._registerHit(`unlock_slot_${i}`, sx, sy, 134, 112, () => {
                          const res = unlockNextRuneSlot(this._profile);
                          this._audio.playUiClick(res.ok);
                          this._showToast(res.reasonZh, res.ok ? '#34D399' : '#F87171');
                          if (res.ok) this._saveProfile();
                      })
                    : false;
                MtUiDraw.drawOrnatePanel(g, sx, sy, 134, 112, { cut: 8, border: nextSlot ? MT_THEME.gemGreen : '#1E293B', borderW: hov ? 2 : 1.2 });
                VfxDraw.drawText(g, nextSlot ? '解锁新槽位' : '未解锁', sx + 67, sy + 34, 'bold 12.5px', nextSlot ? MT_THEME.gemGreen : '#475569', 'transparent', 0, 'center');
                if (nextSlot) {
                    VfxDraw.drawText(g, `${cost} 绿宝石`, sx + 67, sy + 60, 'bold 14px', '#A7F3D0', 'transparent', 0, 'center');
                }
            }
        }

        // Right Panel: 10 Runes Collection (5x2) + Gacha Controls (Zero IAP, Gems + Opt-in Daily IAA)
        const rx = lx + lw + 18;
        const ry = ly;
        const rw = mw - lw - 62;
        MtUiDraw.drawOrnatePanel(g, rx, ry, rw, lh, { cut: 10, border: MT_THEME.goldMuted });
        VfxDraw.drawText(g, '符文图鉴（点击装备/卸下 · 同名碎片自动升星）', rx + 18, ry + 14, 'bold 13.5px', MT_THEME.ivoryText, 'transparent', 0, 'left');

        MT_RUNES.forEach((r, idx) => {
            const col = idx % 5;
            const row = Math.floor(idx / 5);
            const cx = rx + 14 + col * 128;
            const cy = ry + 48 + row * 156;
            const lv = this._profile.runeLevels[r.id] ?? 0;
            const copies = this._profile.runeCopies[r.id] ?? 0;
            const need = getRuneCopiesNeeded(lv);
            const isEq = this._profile.equippedRunes.includes(r.id);
            const rs = RARITY_STYLE[r.rarity];

            const hov = this._registerHit(`col_rune_${r.id}`, cx, cy, 120, 146, () => {
                const res = toggleEquipRune(this._profile, r.id);
                this._audio.playUiClick(res.ok);
                if (!res.ok) this._showToast(res.reasonZh, '#F87171');
                else this._saveProfile();
            });

            MtUiDraw.drawOrnatePanel(g, cx, cy, 120, 146, {
                cut: 8,
                fillTop: lv > 0 ? rs.topBg : '#111622',
                fillBot: lv > 0 ? rs.botBg : '#0A0D16',
                border: isEq ? '#4ADE80' : lv > 0 ? rs.border : '#28334A',
                borderW: isEq || hov ? 2 : 1.2,
            });

            VfxDraw.withAlpha(g, lv > 0 ? 1 : 0.38, () => {
                MtUiDraw.drawRuneEmblem(g, cx + 60, cy + 36, 20, r.rarity, RUNE_ICONS[r.id], this._time);
            });
            VfxDraw.drawText(g, r.nameZh, cx + 60, cy + 64, 'bold 12px', lv > 0 ? MT_THEME.ivoryText : '#64748B', 'transparent', 0, 'center');
            VfxDraw.drawText(g, r.shortTagZh, cx + 60, cy + 82, '10.5px', lv > 0 ? rs.border : '#475569', 'transparent', 0, 'center');

            if (lv > 0) {
                MtUiDraw.drawMetallicBar(g, cx + 10, cy + 102, 100, 15, copies / Math.max(1, need), copies / Math.max(1, need), '#4ADE80', '#BBF7D0', {
                    label: `Lv.${lv} (${copies}/${need})`,
                });
                VfxDraw.drawText(g, isEq ? '已装备' : '可装备', cx + 60, cy + 124, 'bold 10.5px', isEq ? '#4ADE80' : MT_THEME.mutedText, 'transparent', 0, 'center');
            } else {
                VfxDraw.drawText(g, '祈愿解锁', cx + 60, cy + 114, '10.5px', '#64748B', 'transparent', 0, 'center');
            }
        });

        // R46: Pull Result Spotlight Banner
        if (this._lastPullResults.length > 0) {
            const txt =
                '✦ 祈愿获得：' +
                this._lastPullResults
                    .map((it) => `${MT_RUNE_MAP[it.runeId].nameZh}${it.leveledUp ? '★升星' : it.isNew ? '·新' : ''}`)
                    .join(' / ');
            const flash = this._pullFlashTimer > 0 ? 0.25 + this._pullFlashTimer * 0.5 : 0;
            g.drawPath(rx + 18, ry + 360, chamferPath(rw - 36, 28, 6), { fillStyle: flash > 0 ? '#3A2810' : '#131C30' }, { strokeStyle: MT_THEME.goldBright, lineWidth: 1.3 });
            VfxDraw.drawText(g, txt.slice(0, 56), rx + rw * 0.5, ry + 367, 'bold 12px', MT_THEME.goldBright, 'transparent', 0, 'center');
        }

        // Bottom Gacha Buttons
        const btnY = ry + lh - 64;
        const p1Hov = this._registerHit('btn_pull_1', rx + 18, btnY, 178, 48, () => {
            const res = pullRunesGacha(this._profile, 1);
            if (res.ok) {
                this._lastPullResults = res.results;
                this._pullFlashTimer = 1.2;
                this._ui.triggerPop('btn_pull_1');
                this._audio.playUpgrade();
                this._saveProfile();
            } else {
                this._ui.triggerWiggle('btn_pull_1');
                this._audio.playUiClick(false);
                this._showToast(res.reasonZh, '#F87171');
            }
        });
        MtUiDraw.drawButton(g, rx + 18, btnY, 178, 48, `单抽祈愿 (${RUNE_PULL_1_COST} 钻)`, {
            variant: 'secondary',
            disabled: this._profile.gems < RUNE_PULL_1_COST,
            hovered: p1Hov,
            wiggleX: this._ui.getWiggleX('btn_pull_1'),
            fontSize: 13.5,
        });

        const p5Hov = this._registerHit('btn_pull_5', rx + 210, btnY, 212, 48, () => {
            const res = pullRunesGacha(this._profile, 5);
            if (res.ok) {
                this._lastPullResults = res.results;
                this._pullFlashTimer = 1.2;
                this._ui.triggerPop('btn_pull_5');
                this._audio.playUpgrade();
                this._saveProfile();
            } else {
                this._ui.triggerWiggle('btn_pull_5');
                this._audio.playUiClick(false);
                this._showToast(res.reasonZh, '#F87171');
            }
        });
        MtUiDraw.drawButton(g, rx + 210, btnY, 212, 48, `五连祈愿 (${RUNE_PULL_5_COST} 钻)`, {
            variant: 'primary',
            disabled: this._profile.gems < RUNE_PULL_5_COST,
            hovered: p5Hov,
            fontSize: 14,
            time: this._time,
        });

        // TapTap Voluntary IAA Free Daily Supply (Hidden in Steam Premium mode)
        if (this.platform.isIaaMode) {
            const usedToday = this._profile.dailySupplyDay === getTodayDayKey();
            const adHov = this._registerHit('btn_daily_supply', rx + 436, btnY, 212, 48, () => {
                if (usedToday) return;
                void this.platform.requestRewardAd('overdrive_trial').then((ok: boolean) => {
                    if (!ok) return;
                    this._profile.dailySupplyDay = getTodayDayKey();
                    const res = pullRunesGacha(this._profile, 5, Math.random, true);
                    this._lastPullResults = res.results;
                    this._audio.playUpgrade();
                    this._showToast('已领取每日激励视频 · 免费5连符文！', '#FACC15');
                    this._saveProfile();
                });
            });
            MtUiDraw.drawButton(g, rx + 436, btnY, 212, 48, usedToday ? '今日补给已领' : '▶ 看视频免费5连', {
                subLabel: usedToday ? undefined : 'TapTap每日自愿补给',
                variant: 'iaa',
                disabled: usedToday,
                hovered: adHov,
                fontSize: 13,
                time: this._time,
            });
        }
    }

    private _renderLabModal(g: Laya.Graphics): void {
        const mw = 980;
        const mh = 556;
        const { x, y } = this._renderModalFrame(g, mw, mh, '炼金实验室 · 离线挂机研究', () => {
            this._lobbyModal = 'none';
        });

        // Top 2 Research Slot Monitors
        for (let s = 0; s < 2; s++) {
            const sx = x + 28 + s * 468;
            const sy = y + 66;
            const unlocked = s < this._profile.labSlotsUnlocked;
            const job = this._profile.labQueue[s];

            if (unlocked && job) {
                const spec = MT_LABS.find((l) => l.id === job.labId)!;
                const elapsed = Math.max(0, (Date.now() - job.startedAtMs) / 1000);
                const rem = Math.max(0, Math.ceil(job.durationSec - elapsed));
                MtUiDraw.drawOrnatePanel(g, sx, sy, 452, 74, { cut: 9, border: '#38BDF8' });
                VfxDraw.drawText(g, `槽位 ${s + 1} · 正在研究：${spec.nameZh}`, sx + 16, sy + 12, 'bold 14px', '#E0F2FE', 'transparent', 0, 'left');
                MtUiDraw.drawMetallicBar(g, sx + 16, sy + 40, 420, 20, elapsed / Math.max(1, job.durationSec), elapsed / Math.max(1, job.durationSec), '#38BDF8', '#BAE6FD', {
                    label: `剩余 ${rem} 秒（关闭游戏也自动推进）`,
                });
            } else if (unlocked) {
                MtUiDraw.drawOrnatePanel(g, sx, sy, 452, 74, { cut: 9, border: MT_THEME.goldMuted });
                VfxDraw.drawText(g, `研究槽位 ${s + 1} · 空闲中`, sx + 226, sy + 20, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'center');
                VfxDraw.drawText(g, '点击下方任意炼金课题开始离线研究', sx + 226, sy + 44, '11.5px', MT_THEME.subtleText, 'transparent', 0, 'center');
            } else {
                const hov = this._registerHit('btn_unlock_assistant', sx, sy, 452, 74, () => {
                    const res = unlockLabAssistant(this._profile);
                    this._audio.playUiClick(res.ok);
                    this._showToast(res.reasonZh, res.ok ? '#34D399' : '#F87171');
                    if (res.ok) this._saveProfile();
                });
                MtUiDraw.drawOrnatePanel(g, sx, sy, 452, 74, { cut: 9, border: MT_THEME.gemGreen, borderW: hov ? 2.2 : 1.5 });
                VfxDraw.drawText(g, '炼金助手槽位 · 并行研究 2 项课题', sx + 18, sy + 16, 'bold 14px', '#A7F3D0', 'transparent', 0, 'left');
                VfxDraw.drawText(g, '永久开放第 2 队列，大幅加速长线复利', sx + 18, sy + 42, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'left');
                MtUiDraw.drawButton(g, sx + 322, sy + 18, 114, 38, `${LAB_ASSISTANT_GEM_COST} 钻解锁`, {
                    variant: 'primary',
                    disabled: this._profile.gems < LAB_ASSISTANT_GEM_COST,
                    hovered: hov,
                    fontSize: 12.5,
                });
            }
        }

        // 6 Research Project Cards (3x2)
        const cardW = 296;
        const cardH = 166;
        MT_LABS.forEach((lab, idx) => {
            const col = idx % 3;
            const row = Math.floor(idx / 3);
            const cx = x + 28 + col * (cardW + 18);
            const cy = y + 164 + row * (cardH + 18);
            const lv = this._profile.labLevels[lab.id] ?? 0;
            const isMax = lv >= lab.maxLevel;
            const running = this._profile.labQueue.some((j) => j.labId === lab.id);
            const cost = getLabSoulCost(this._profile, lab.id);
            const dur = getLabDurationSec(this._profile, lab.id);
            const canStart = !isMax && !running && this._profile.labQueue.length < this._profile.labSlotsUnlocked && this._profile.souls >= cost;

            const hov = this._registerHit(`lab_${lab.id}`, cx, cy, cardW, cardH, () => {
                const res = startLabResearch(this._profile, lab.id as MtLabId);
                this._audio.playUiClick(res.ok);
                this._showToast(res.reasonZh, res.ok ? '#38BDF8' : '#F87171');
                if (res.ok) this._saveProfile();
            });

            MtUiDraw.drawOrnatePanel(g, cx, cy, cardW, cardH, {
                cut: 9,
                border: running ? '#38BDF8' : canStart ? MT_THEME.goldFrame : '#2C3A55',
                borderW: hov ? 2 : 1.4,
            });
            // R47: Lab Vector Icon Emblem
            g.drawCircle(cx + 34, cy + 34, 18, '#090F1E', running ? '#38BDF8' : MT_THEME.goldMuted, 1.4);
            MtIcons.draw(g, LAB_ICONS[lab.id as MtLabId] ?? 'flask', cx + 34, cy + 34, 11, running ? '#38BDF8' : MT_THEME.goldBright, '#FFFFFF');
            VfxDraw.drawText(g, lab.nameZh, cx + 60, cy + 16, 'bold 16px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `Lv.${lv}/${lab.maxLevel}`, cx + cardW - 16, cy + 18, 'bold 13px', MT_THEME.goldBright, 'transparent', 0, 'right');
            VfxDraw.drawText(g, lab.nameEn, cx + 60, cy + 40, '11px', MT_THEME.subtleText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, lab.descZh, cx + 16, cy + 66, 'bold 12px', '#CBD5E1', 'transparent', 0, 'left');
            VfxDraw.drawText(g, `耗时：${dur} 秒`, cx + 16, cy + 92, '11.5px', '#7DD3FC', 'transparent', 0, 'left');

            MtUiDraw.drawButton(
                g,
                cx + 16,
                cy + 114,
                cardW - 32,
                38,
                isMax ? '已达巅峰' : running ? '研究中...' : `开始研究 (${cost} 灵魂)`,
                {
                    variant: canStart ? 'gold' : 'secondary',
                    disabled: !canStart,
                    hovered: hov,
                    fontSize: 13,
                }
            );
        });
    }

    private _renderQuestsRanksModal(g: Laya.Graphics): void {
        const mw = 1020;
        const mh = 560;
        const { x, y } = this._renderModalFrame(g, mw, mh, '每日悬赏 · 成就 · TapTap 首领榜', () => {
            this._lobbyModal = 'none';
        });

        // Left Half: Daily Quests + Achievements
        const lx = x + 24;
        const ly = y + 66;
        const lw = 524;
        MtUiDraw.drawOrnatePanel(g, lx, ly, lw, 246, { cut: 9, border: MT_THEME.goldFrame });
        VfxDraw.drawText(g, '每日悬赏（免费赚取绿宝石与灵魂）', lx + 16, ly + 12, 'bold 14px', MT_THEME.goldBright, 'transparent', 0, 'left');

        this._profile.dailyQuests.forEach((q, idx) => {
            const qy = ly + 44 + idx * 64;
            const ready = !q.claimed && q.progress >= q.target;
            MtUiDraw.drawOrnatePanel(g, lx + 14, qy, lw - 28, 56, { cut: 7, border: ready ? '#34D399' : '#2A3752' });
            VfxDraw.drawText(g, q.titleZh, lx + 26, qy + 10, 'bold 13px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `进度：${q.progress}/${q.target}  ·  奖励 ${q.rewardGems}钻 + ${q.rewardSouls}魂`, lx + 26, qy + 32, '11px', MT_THEME.mutedText, 'transparent', 0, 'left');

            const hov = this._registerHit(`quest_${q.id}`, lx + lw - 120, qy + 10, 96, 36, () => {
                const res = claimDailyQuest(this._profile, q.id);
                if (res.ok) {
                    this._audio.playUpgrade();
                    this._showToast(`悬赏已领：+${res.gems} 绿宝石，+${res.souls} 灵魂！`, '#34D399');
                    this._saveProfile();
                }
            });
            MtUiDraw.drawButton(g, lx + lw - 120, qy + 10, 96, 36, q.claimed ? '已领取' : ready ? '领取' : '进行中', {
                variant: ready ? 'primary' : 'secondary',
                disabled: !ready,
                hovered: hov,
                fontSize: 12.5,
            });
        });

        // Bottom-left: TapTap Achievements Grid (8)
        const ay = ly + 258;
        MtUiDraw.drawOrnatePanel(g, lx, ay, lw, 212, { cut: 9, border: MT_THEME.goldMuted });
        VfxDraw.drawText(g, `TapTap 成就里程碑 (${this._profile.achievements.length}/${MT_ACHIEVEMENTS.length})`, lx + 16, ay + 12, 'bold 13.5px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        MT_ACHIEVEMENTS.forEach((a, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const ax = lx + 14 + col * 252;
            const rY = ay + 42 + row * 40;
            const unlocked = this._profile.achievements.includes(a.id);
            g.drawPath(ax, rY, chamferPath(244, 34, 6), { fillStyle: unlocked ? '#152E28' : '#101624' }, { strokeStyle: unlocked ? '#34D399' : '#253149', lineWidth: 1.1 });
            VfxDraw.drawText(g, `${unlocked ? '★ ' : ''}${a.nameZh}`, ax + 10, rY + 9, 'bold 11.5px', unlocked ? '#A7F3D0' : '#94A3B8', 'transparent', 0, 'left');
            VfxDraw.drawText(g, `+${a.rewardGems}钻`, ax + 234, rY + 10, 'bold 11px', unlocked ? '#34D399' : '#64748B', 'transparent', 0, 'right');
        });

        // Right Half: TapTap Boss-Kill Ranked Leaderboard
        const rx = lx + lw + 18;
        const rw = mw - lw - 66;
        MtUiDraw.drawOrnatePanel(g, rx, ly, rw, 470, { cut: 10, border: '#F43F5E' });
        VfxDraw.drawText(g, '全服首领讨伐榜 (Boss Kills)', rx + rw * 0.5, ly + 14, 'bold 15px', '#FDA4AF', 'transparent', 0, 'center');
        VfxDraw.drawText(g, '每击败 1 名世界首领累计 +1 积分，冲刺榜首！', rx + rw * 0.5, ly + 38, '11px', MT_THEME.mutedText, 'transparent', 0, 'center');

        const board = buildBossLeaderboard(this._profile);
        board.forEach((row, idx) => {
            const ry = ly + 68 + idx * 54;
            g.drawPath(
                rx + 16,
                ry,
                chamferPath(rw - 32, 46, 7),
                { fillStyle: row.isPlayer ? '#2A2145' : '#111829' },
                { strokeStyle: row.isPlayer ? MT_THEME.goldBright : '#27344E', lineWidth: row.isPlayer ? 1.8 : 1.1 }
            );
            const rankColor = idx === 0 ? '#FACC15' : idx === 1 ? '#E2E8F0' : idx === 2 ? '#FB923C' : '#94A3B8';
            VfxDraw.drawText(g, `#${idx + 1}`, rx + 34, ry + 14, 'bold 15px', rankColor, 'transparent', 0, 'center');
            VfxDraw.drawText(g, `${row.name}${row.isPlayer ? ' (你)' : ''}`, rx + 60, ry + 8, 'bold 13.5px', row.isPlayer ? MT_THEME.goldBright : MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `${row.worldTag} · 最高第 ${row.bestWave} 波`, rx + 60, ry + 27, '10.5px', MT_THEME.subtleText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `${row.bossKills} 首领`, rx + rw - 28, ry + 14, 'bold 14px', '#FDA4AF', 'transparent', 0, 'right');
        });
    }

    private _renderSkinsModal(g: Laya.Graphics): void {
        const mw = 860;
        const mh = 430;
        const { x, y } = this._renderModalFrame(g, mw, mh, '大法师外观圣装', () => {
            this._lobbyModal = 'none';
        });

        const cardW = 190;
        const gap = 16;
        const sx0 = x + (mw - (cardW * 4 + gap * 3)) * 0.5;
        MT_SKINS.forEach((sk, idx) => {
            const cx = sx0 + idx * (cardW + gap);
            const cy = y + 74;
            const unlocked = this._profile.unlockedSkins.includes(sk.id);
            const equipped = this._profile.equippedSkin === sk.id;

            const hov = this._registerHit(`skin_${sk.id}`, cx, cy, cardW, 326, () => {
                const res = buyOrEquipSkin(this._profile, sk.id);
                this._audio.playUiClick(res.ok);
                this._showToast(res.reasonZh, res.ok ? '#34D399' : '#F87171');
                if (res.ok) {
                    this._applyMageSkinVisuals(this._profile.equippedSkin);
                    this._saveProfile();
                }
            });

            MtUiDraw.drawOrnatePanel(g, cx, cy, cardW, 326, {
                cut: 10,
                border: equipped ? '#4ADE80' : unlocked ? MT_THEME.goldFrame : '#334155',
                borderW: equipped || hov ? 2.2 : 1.4,
            });

            // Vector Mage Preview Badge
            g.drawCircle(cx + cardW * 0.5, cy + 78, 44, '#090D18', sk.trimHex, 2);
            g.drawPoly(cx + cardW * 0.5, cy + 62, [0, -30, 26, 10, -26, 10], sk.robeHex, sk.trimHex, 1.8);
            g.drawCircle(cx + cardW * 0.5 - 8, cy + 84, 4.5, sk.eyeHex);
            g.drawCircle(cx + cardW * 0.5 + 8, cy + 84, 4.5, sk.eyeHex);

            VfxDraw.drawText(g, sk.nameZh, cx + cardW * 0.5, cy + 138, 'bold 16px', MT_THEME.ivoryText, 'transparent', 0, 'center');
            VfxDraw.drawText(g, sk.bonusLabelZh, cx + cardW * 0.5, cy + 166, 'bold 12.5px', sk.trimHex, 'transparent', 0, 'center');
            // Smart balanced Chinese 2-line wrap (zero orphan single-char lines!)
            const cIdx = sk.descZh.indexOf('，');
            const splitAt = cIdx > 0 && cIdx <= 10 ? cIdx + 1 : Math.ceil(sk.descZh.length / 2);
            const sLine1 = sk.descZh.slice(0, splitAt);
            const sLine2 = sk.descZh.slice(splitAt);
            VfxDraw.drawText(g, sLine1, cx + cardW * 0.5, cy + 198, '11px', MT_THEME.mutedText, 'transparent', 0, 'center');
            if (sLine2) {
                VfxDraw.drawText(g, sLine2, cx + cardW * 0.5, cy + 216, '11px', MT_THEME.mutedText, 'transparent', 0, 'center');
            }

            MtUiDraw.drawButton(
                g,
                cx + 16,
                cy + 266,
                cardW - 32,
                42,
                equipped ? '已穿戴' : unlocked ? '切换穿戴' : `${sk.unlockSouls} 灵魂解锁`,
                {
                    variant: equipped ? 'secondary' : unlocked ? 'primary' : 'gold',
                    disabled: equipped || (!unlocked && this._profile.souls < sk.unlockSouls),
                    hovered: hov,
                    fontSize: 13,
                }
            );
        });
    }

    // =========================================================================
    // In-Run Modals: Roguelite 3-Choice Boons / Voluntary Revival / Summary / Pause
    // =========================================================================

    private _renderBoonModal(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(0, 0, W, H, '#050811'));
        MtUiDraw.drawHeaderDivider(g, W * 0.5, 92, 310, `第 ${this._model.wave} 波达成 · 选择魔导祝福`);
        VfxDraw.drawText(g, '按数字键 1 / 2 / 3 或点击卡片构筑本局流派', W * 0.5, 122, 'bold 12.5px', MT_THEME.mutedText, 'transparent', 0, 'center');

        const boons: MtBoonSpec[] = this._model.pendingBoons;
        const cw = 304;
        const ch = 368;
        const gap = 26;
        const sx0 = (W - (boons.length * cw + (boons.length - 1) * gap)) * 0.5;
        const pop = easeOutBack(this._modalAnim);
        const cy = 162 + (1 - pop) * 28;

        const archLabel: Record<string, { name: string; color: string }> = {
            flame: { name: '炽炎流派', color: '#FB923C' },
            frost: { name: '寒霜壁垒', color: '#38BDF8' },
            arcane: { name: '星穹奥术', color: '#C084FC' },
            economy: { name: '炼金续航', color: '#4ADE80' },
        };

        boons.forEach((b, idx) => {
            const cx = sx0 + idx * (cw + gap);
            const rs = RARITY_STYLE[b.rarity];
            const arch = archLabel[b.archetype];
            const stacks = this._model.boonStacks[b.id] ?? 0;

            const hov = this._registerHit(`boon_${b.id}`, cx, cy, cw, ch, () => {
                if (this._model.chooseBoon(b.id)) {
                    this._phase = 'play';
                    this._audio.playUpgrade();
                    this._showToast(`获得祝福：${b.nameZh}`, rs.border);
                }
            });

            const cardY = cy + (hov ? -6 : 0);
            // 5-Stage Ornate Boon Card Anatomy (R48: Hades hover elevation + crisp vector icon!)
            MtUiDraw.drawOrnatePanel(g, cx, cardY, cw, ch, {
                cut: 12,
                fillTop: rs.topBg,
                fillBot: rs.botBg,
                border: hov ? '#FEF08A' : rs.border,
                borderW: hov ? 2.5 : 1.8,
                rivets: true,
                filigree: true,
            });

            // Stage 1: Archetype & Rarity Ribbon
            g.drawPath(cx + 68, cardY - 12, chamferPath(168, 26, 7), { fillStyle: '#0D1424' }, { strokeStyle: arch.color, lineWidth: 1.5 });
            VfxDraw.drawText(g, `${arch.name} · ${rs.labelZh}`, cx + cw * 0.5, cardY - 6, 'bold 11.5px', arch.color, 'transparent', 0, 'center');

            // Stage 2: Deep Enamel Vector Icon Well
            g.drawCircle(cx + cw * 0.5, cardY + 84, 44, '#090D18', rs.border, 2.2);
            VfxDraw.withAlpha(g, 0.22, () => g.drawCircle(cx + cw * 0.5, cardY + 84, 34, arch.color));
            MtIcons.draw(g, BOON_ICONS[b.id] ?? 'flame', cx + cw * 0.5, cardY + 84, 24, arch.color, '#FFF8E6');

            // Stage 3: Title + Divider
            VfxDraw.drawText(g, b.nameZh, cx + cw * 0.5, cardY + 144, 'bold 18px', MT_THEME.ivoryText, '#070B14', 1.6, 'center');
            VfxDraw.drawText(g, stacks > 0 ? `已叠加 ${stacks}/${b.maxStacks}` : `快捷键 [${idx + 1}]`, cx + cw * 0.5, cardY + 172, '11.5px', MT_THEME.goldBright, 'transparent', 0, 'center');
            VfxDraw.withAlpha(g, 0.35, () => g.drawLine(cx + 36, cardY + 194, cx + cw - 36, cardY + 194, MT_THEME.goldFrame, 1.1));

            // Stage 4: Clean Description Well (smart punctuation-aware line wrap, no orphan commas!)
            g.drawPath(cx + 20, cardY + 206, roundRectPath(cw - 40, 86, 8), { fillStyle: 'rgba(6,10,18,0.68)' });
            const commaIdx = b.descZh.indexOf('，');
            let line1 = b.descZh;
            let line2 = '';
            if (commaIdx > 0 && commaIdx <= 16) {
                line1 = b.descZh.slice(0, commaIdx + 1);
                line2 = b.descZh.slice(commaIdx + 1);
            } else if (b.descZh.length > 14) {
                line1 = b.descZh.slice(0, 14);
                line2 = b.descZh.slice(14);
            }
            VfxDraw.drawText(g, line1, cx + cw * 0.5, line2 ? cardY + 224 : cardY + 238, 'bold 13.5px', '#F1F5F9', 'transparent', 0, 'center');
            if (line2) {
                VfxDraw.drawText(g, line2, cx + cw * 0.5, cardY + 250, 'bold 13.5px', '#F1F5F9', 'transparent', 0, 'center');
            }

            // Stage 5: Embedded Select CTA
            MtUiDraw.drawButton(g, cx + 24, cardY + ch - 58, cw - 48, 42, '选择该祝福', {
                variant: hov ? 'primary' : 'gold',
                hovered: hov,
                fontSize: 14,
                time: this._time,
            });
        });
    }

    private _renderReviveModal(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.80, () => g.drawRect(0, 0, W, H, '#050811'));
        const mw = 460;
        const mh = 340;
        const x = (W - mw) * 0.5;
        const y = (H - mh) * 0.5;
        MtUiDraw.drawOrnatePanel(g, x, y, mw, mh, { cut: 14, border: '#F59E0B', borderW: 2, rivets: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + 20, 170, '城 堡 濒 危');

        // R49: Heartbeat pulsing circular countdown with radial progress arc!
        const secLeft = Math.max(0, Math.ceil(this._model.reviveCountdown));
        const remRatio = Math.max(0, Math.min(1, this._model.reviveCountdown / MT_REVIVE_COUNTDOWN_SEC));
        const pulse = 1 + Math.sin(this._time * 8) * 0.05;
        const r = 42 * pulse;
        g.drawCircle(W * 0.5, y + 112, r, '#121B30', '#334155', 3.5);
        MtUiDraw.drawRadialArc(g, W * 0.5, y + 112, r, remRatio, '#FACC15', 4.5);
        VfxDraw.drawText(g, `${secLeft}`, W * 0.5, y + 96, 'bold 30px', '#FEF08A', '#090D16', 2, 'center');
        VfxDraw.drawText(g, '复活即刻恢复 100% 生命 + 50% 冰盾并击退清场', W * 0.5, y + 168, 'bold 12.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');

        const revHov = this._registerHit('btn_revive_ad', x + 44, y + 204, mw - 88, 54, () => {
            const doRevive = () => {
                if (this._model.reviveWithShield()) {
                    this._phase = 'play';
                    this._processCombatEvents();
                    this._showToast('圣盾满血复活！继续守塔！', '#38BDF8');
                }
            };
            if (this.platform.isIaaMode) {
                void this.platform.requestRewardAd('boss_continue').then((ok: boolean) => {
                    if (ok) doRevive();
                });
            } else {
                doRevive();
            }
        });
        const revLabel = this.platform.isIaaMode ? '▶ 看激励视频 · 满血复活' : '启动应急圣盾复活';
        MtUiDraw.drawButton(g, x + 44, y + 204, mw - 88, 54, revLabel, {
            subLabel: '单局限 1 次 · 自愿触发',
            variant: 'iaa',
            hovered: revHov,
            fontSize: 16,
            time: this._time,
        });

        const skipHov = this._registerHit('btn_revive_skip', x + 130, y + 276, mw - 260, 40, () => {
            this._model.declineRevive(this._profile);
            this._phase = 'summary';
            this._modalAnim = 0;
            this._saveProfile();
        });
        MtUiDraw.drawButton(g, x + 130, y + 276, mw - 260, 40, '放弃并结算', {
            variant: 'secondary',
            hovered: skipHov,
            fontSize: 13,
        });
    }

    private _renderSummaryModal(g: Laya.Graphics): void {
        const s = this._model.summary;
        if (!s) return;
        VfxDraw.withAlpha(g, 0.82, () => g.drawRect(0, 0, W, H, '#050811'));

        const mw = 600;
        const mh = 480;
        const x = (W - mw) * 0.5;
        const y = (H - mh) * 0.5;
        MtUiDraw.drawOrnatePanel(g, x, y, mw, mh, { cut: 14, border: MT_THEME.goldFrame, borderW: 2, rivets: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + 20, 220, '守 塔 战 报');

        // R50: Animated Wax-Seal Rank Stamp + R76 Compact TapTap Share Record Code!
        const sealPop = easeOutBack(Math.min(1, this._modalAnim * 1.4));
        const sealR = 34 * (1.28 - sealPop * 0.28);
        const sealCol = s.rankGrade === 'SS' ? '#FACC15' : s.rankGrade === 'S' ? '#C084FC' : s.rankGrade === 'A' ? '#38BDF8' : '#94A3B8';
        g.drawCircle(x + mw - 64, y + 72, sealR, '#18112B', sealCol, 3);
        g.drawCircle(x + mw - 64, y + 72, sealR * 0.78, undefined, sealCol, 1.2);
        VfxDraw.drawText(g, s.rankGrade, x + mw - 64, y + 58, 'bold 24px', sealCol, '#070B14', 2, 'center');

        // Compact Share Record Code badge (click to copy on Web/TapTap!)
        const codeHov = this._registerHit('btn_copy_code', x + mw - 236, y + 86, 128, 22, () => {
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(`星穹魔塔战绩码 ${s.recordCode}`).catch(() => {});
            }
            this._showToast(`已复制战绩码：${s.recordCode}`, '#FACC15');
            this._audio.playUiClick(true);
        });
        g.drawPath(x + mw - 236, y + 86, roundRectPath(128, 22, 5), { fillStyle: codeHov ? '#24314B' : '#0E1525' }, { strokeStyle: MT_THEME.goldMuted, lineWidth: 1 });
        VfxDraw.drawText(g, s.recordCode, x + mw - 172, y + 90, 'bold 10.5px', MT_THEME.goldBright, 'transparent', 0, 'center');

        // Summary Stats Row
        VfxDraw.drawText(
            g,
            `${s.worldNameZh} · 抵御至第 ${s.waveReached} 波${s.isNewRecord ? ' ★新纪录!' : ''}`,
            x + 32,
            y + 62,
            'bold 17px',
            s.isNewRecord ? '#FACC15' : MT_THEME.ivoryText,
            'transparent',
            0,
            'left'
        );
        VfxDraw.drawText(
            g,
            `击退魔物 ${s.enemiesSlain}  ·  讨伐首领 ${s.bossesSlain}  ·  耗时 ${s.durationSec}s`,
            x + 32,
            y + 92,
            '12.5px',
            MT_THEME.mutedText,
            'transparent',
            0,
            'left'
        );

        // 3-Segment DPS Breakdown Bar
        const barX = x + 32;
        const barY = y + 132;
        const barW = mw - 64;
        VfxDraw.drawText(
            g,
            `伤害占比：主法弹 ${Math.round(s.dpsPrimary * 100)}%  ·  技能法术 ${Math.round(s.dpsSpells * 100)}%  ·  法球反伤 ${Math.round(s.dpsOrbsThorns * 100)}%`,
            barX,
            barY - 18,
            'bold 11.5px',
            MT_THEME.mutedText,
            'transparent',
            0,
            'left'
        );
        g.drawPath(barX, barY, roundRectPath(barW, 14, 6), { fillStyle: '#090D18' });
        const w1 = barW * s.dpsPrimary;
        const w2 = barW * s.dpsSpells;
        if (w1 > 1) g.drawRect(barX, barY + 1, w1, 12, '#A855F7');
        if (w2 > 1) g.drawRect(barX + w1, barY + 1, w2, 12, '#FB923C');
        if (barW - w1 - w2 > 1) g.drawRect(barX + w1 + w2, barY + 1, barW - w1 - w2, 12, '#38BDF8');

        // Rewards Vault Box
        MtUiDraw.drawOrnatePanel(g, x + 32, y + 168, mw - 64, 114, { cut: 9, border: MT_THEME.goldMuted });
        VfxDraw.drawText(g, '本局带回圣殿战利品', W * 0.5, y + 180, 'bold 13px', MT_THEME.goldBright, 'transparent', 0, 'center');
        MtUiDraw.drawResourcePill(g, x + 64, y + 214, 150, 42, 'soul', `+${formatCompactNumber(s.soulsEarned)}`);
        MtUiDraw.drawResourcePill(g, x + 226, y + 214, 148, 42, 'gem', `+${s.gemsEarned}`);
        MtUiDraw.drawResourcePill(g, x + 386, y + 214, 150, 42, 'boss', `+${s.bossesSlain} 首领`);

        // Optional TapTap IAA Double Souls CTA
        if (this.platform.isIaaMode && s.soulsEarned > 0) {
            const adHov = this._registerHit('btn_double_souls', x + 96, y + 306, mw - 192, 50, () => {
                if (s.doubledByAd) return;
                void this.platform.requestRewardAd('run_double').then((ok: boolean) => {
                    if (!ok) return;
                    const extra = this._model.applyAdDoubleSouls(this._profile);
                    if (extra > 0) {
                        this._audio.playUpgrade();
                        this._showToast(`灵魂收益已翻倍！额外 +${extra} 灵魂`, '#C084FC');
                        this._saveProfile();
                    }
                });
            });
            MtUiDraw.drawButton(g, x + 96, y + 306, mw - 192, 50, s.doubledByAd ? '已领取双倍灵魂 ✓' : `▶ 看激励视频 · 灵魂 ×2 (+${s.soulsEarned})`, {
                variant: 'iaa',
                disabled: s.doubledByAd,
                hovered: adHov,
                fontSize: 14.5,
                time: this._time,
            });
        }

        // Bottom Dual Navigation: Sanctuary (Primary) & Quick Retry (Secondary)
        const homeHov = this._registerHit('btn_summary_home', x + 48, y + 388, 240, 54, () => {
            this._phase = 'title';
            this._lobbyModal = 'skills';
            this._modalAnim = 0;
            this._audio.playUiClick(true);
        });
        MtUiDraw.drawButton(g, x + 48, y + 388, 240, 54, '返回圣殿强化', {
            subLabel: '用灵魂点亮技能树',
            variant: 'primary',
            hovered: homeHov,
            fontSize: 16,
            time: this._time,
        });

        const retryHov = this._registerHit('btn_summary_retry', x + 312, y + 388, 240, 54, () => {
            this._startBattleRun();
        });
        MtUiDraw.drawButton(g, x + 312, y + 388, 240, 54, '立刻再战一局', {
            variant: 'secondary',
            hovered: retryHov,
            fontSize: 15,
        });
    }

    private _renderPauseModal(g: Laya.Graphics): void {
        VfxDraw.withAlpha(g, 0.72, () => g.drawRect(0, 0, W, H, '#050811'));
        const mw = 390;
        const mh = 310;
        const x = (W - mw) * 0.5;
        const y = (H - mh) * 0.5;
        MtUiDraw.drawOrnatePanel(g, x, y, mw, mh, { cut: 12, border: MT_THEME.goldFrame, rivets: true, filigree: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + 20, 146, '战 斗 暂 停');

        const resHov = this._registerHit('btn_pause_resume', x + 54, y + 78, mw - 108, 48, () => {
            this._paused = false;
            this._audio.playUiClick(true);
        });
        MtUiDraw.drawButton(g, x + 54, y + 78, mw - 108, 48, '继续守塔', { variant: 'primary', hovered: resHov, fontSize: 16 });

        const setHov = this._registerHit('btn_pause_settings', x + 54, y + 142, mw - 108, 44, () => {
            this._settingsOpenInBattle = true;
            this._modalAnim = 0;
            this._audio.playUiClick(true);
        });
        MtUiDraw.drawButton(g, x + 54, y + 142, mw - 108, 44, '音效与画质设置', {
            variant: 'secondary',
            hovered: setHov,
            icon: 'gear',
            fontSize: 14,
        });

        const endHov = this._registerHit('btn_pause_retreat', x + 54, y + 204, mw - 108, 46, () => {
            this._paused = false;
            this._model.finishRun(this._profile);
            this._phase = 'summary';
            this._modalAnim = 0;
            this._saveProfile();
        });
        MtUiDraw.drawButton(g, x + 54, y + 204, mw - 108, 46, '提前结算撤离（保留灵魂）', { variant: 'secondary', hovered: endHov, fontSize: 13.5 });
    }

    /** R66: Complete Commercial Settings Modal (BGM/SFX Volumes, Screen Shake, Quality Tier, TapTap Cloud Sync). */
    private _renderSettingsModal(g: Laya.Graphics, onClose: () => void): void {
        const mw = 540;
        const mh = 430;
        const { x, y } = this._renderModalFrame(g, mw, mh, '音 效 与 画 质 设 置', onClose);

        // Row 1: BGM Volume Stepper
        const rowY1 = y + 76;
        VfxDraw.drawText(g, `背景音乐音量 (${Math.round(this._profile.audioBgmVol * 100)}%)`, x + 36, rowY1 + 10, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        const bgmLevels = [0, 0.35, 0.75, 1.0];
        const bgmLabels = ['关', '低', '中', '高'];
        bgmLevels.forEach((v, i) => {
            const bx = x + 266 + i * 60;
            const active = Math.abs(this._profile.audioBgmVol - v) < 0.12;
            const hov = this._registerHit(`set_bgm_${i}`, bx, rowY1 + 2, 52, 34, () => {
                this._profile.audioBgmVol = v;
                this._profile.audioMuted = false;
                this._audio.setMuted(false);
                this._audio.setVolumes(this._profile.audioBgmVol, this._profile.audioSfxVol);
                this._audio.playUiClick(true);
                this._saveProfile();
            });
            MtUiDraw.drawButton(g, bx, rowY1 + 2, 52, 34, bgmLabels[i], { variant: active ? 'gold' : 'secondary', hovered: hov, cut: 6, fontSize: 12.5 });
        });

        // Row 2: SFX Volume Stepper
        const rowY2 = y + 134;
        VfxDraw.drawText(g, `战斗音效音量 (${Math.round(this._profile.audioSfxVol * 100)}%)`, x + 36, rowY2 + 10, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        bgmLevels.forEach((v, i) => {
            const bx = x + 266 + i * 60;
            const active = Math.abs(this._profile.audioSfxVol - v) < 0.12;
            const hov = this._registerHit(`set_sfx_${i}`, bx, rowY2 + 2, 52, 34, () => {
                this._profile.audioSfxVol = v;
                this._profile.audioMuted = false;
                this._audio.setMuted(false);
                this._audio.setVolumes(this._profile.audioBgmVol, this._profile.audioSfxVol);
                this._audio.playUpgrade();
                this._saveProfile();
            });
            MtUiDraw.drawButton(g, bx, rowY2 + 2, 52, 34, bgmLabels[i], { variant: active ? 'gold' : 'secondary', hovered: hov, cut: 6, fontSize: 12.5 });
        });

        // Row 3: Screen Shake Toggle
        const rowY3 = y + 194;
        VfxDraw.drawText(g, '命中震屏与镜头冲击', x + 36, rowY3 + 10, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        const shHov = this._registerHit('set_shake', x + 326, rowY3 + 2, 174, 36, () => {
            this._profile.shakeEnabled = !this._profile.shakeEnabled;
            this._audio.playUiClick(true);
            this._saveProfile();
        });
        MtUiDraw.drawButton(g, x + 326, rowY3 + 2, 174, 36, this._profile.shakeEnabled ? '已开启（推荐）' : '已关闭', {
            variant: this._profile.shakeEnabled ? 'primary' : 'secondary',
            hovered: shHov,
            fontSize: 13,
        });

        // Row 4: 3D VFX Quality Tier (Auto / High / Med / Low)
        const rowY4 = y + 254;
        VfxDraw.drawText(g, '特效与画质档位', x + 36, rowY4 + 10, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        const qOpts: Array<{ id: 'auto' | 'high' | 'medium' | 'low'; label: string }> = [
            { id: 'auto', label: '自动' },
            { id: 'high', label: '高' },
            { id: 'medium', label: '中' },
            { id: 'low', label: '省电' },
        ];
        qOpts.forEach((q, i) => {
            const bx = x + 266 + i * 60;
            const active = this._profile.qualityPref === q.id;
            const hov = this._registerHit(`set_q_${q.id}`, bx, rowY4 + 2, 54, 34, () => {
                this._profile.qualityPref = q.id;
                if (this._vfx) this._vfx.qualityMode = q.id;
                this._audio.playUiClick(true);
                this._saveProfile();
            });
            MtUiDraw.drawButton(g, bx, rowY4 + 2, 54, 34, q.label, { variant: active ? 'gold' : 'secondary', hovered: hov, cut: 6, fontSize: 12 });
        });

        // Row 5: TapTap Cloud Sync + FPS Telemetry Toggle
        const rowY5 = y + 328;
        const syncHov = this._registerHit('set_cloud_sync', x + 36, rowY5, 224, 46, () => {
            this._saveProfile();
            this._showToast('云存档与战绩已同步至 TapTap！', '#34D399');
            this._audio.playUpgrade();
        });
        MtUiDraw.drawButton(g, x + 36, rowY5, 224, 46, '立即同步云存档', { variant: 'primary', hovered: syncHov, fontSize: 14 });

        const telHov = this._registerHit('set_telemetry', x + 276, rowY5, 224, 46, () => {
            this._showTelemetry = !this._showTelemetry;
            this._audio.playUiClick(true);
        });
        MtUiDraw.drawButton(g, x + 276, rowY5, 224, 46, this._showTelemetry ? '性能监测：开启' : '性能监测：关闭 [Tab]', {
            variant: 'secondary',
            hovered: telHov,
            fontSize: 13,
        });
    }

    // =========================================================================
    // Input Binding & QA Showcase Hooks
    // =========================================================================

    private _handlePointerClick(vx: number, vy: number): void {
        this._audio.unlock();
        this._ui.spawnRipple(vx, vy, '#F6E0A6');
        for (let i = this._hitRegions.length - 1; i >= 0; i--) {
            const r = this._hitRegions[i];
            if (vx >= r.x && vx <= r.x + r.w && vy >= r.y && vy <= r.y + r.h) {
                this._ui.pressedId = r.id;
                this._holdRegionId = r.onHold ? r.id : null;
                this._holdElapsed = 0;
                this._holdTickAccum = 0;
                r.onClick();
                return;
            }
        }
        // Direct 3D Battlefield Tap-to-Smite, Focus-Lock & Shatter 3D Arcane Mana Shrines!
        if (this._phase === 'play' && !this._paused && !this._settingsOpenInBattle && vy > 54 && vy < H - 200) {
            this._handleBattlefieldTap(vx, vy);
        }
    }

    private _handleBattlefieldTap(vx: number, vy: number): void {
        // 1. Forgiving 2D screen-space pick on active 3D Arcane Mana Shrines
        for (let i = 0; i < this._model.crystals.length; i++) {
            const c = this._model.crystals[i];
            if (!c.alive) continue;
            Scene3DHelper.projectToVirtualInto(this._camera, this._vp, c.x, 1.35, c.z, this._projScratch);
            if (this._projScratch.visible && Math.hypot(this._projScratch.x - vx, this._projScratch.y - vy) <= 62) {
                this._model.castManualSmiteAt(c.x, c.z, this._profile);
                this._processCombatEvents();
                return;
            }
        }

        // 2. Forgiving 2D screen-space pick on enemies for instant Focus Lock + Arcane Smite
        let bestEnemy: MtEnemy | null = null;
        let bestDistPx = 48;
        for (let i = 0; i < this._model.enemies.length; i++) {
            const e = this._model.enemies[i];
            if (!e.alive) continue;
            const pickY = e.kind === 'boss' ? 1.5 : 0.95;
            Scene3DHelper.projectToVirtualInto(this._camera, this._vp, e.x, pickY, e.z, this._projScratch);
            if (!this._projScratch.visible) continue;
            const dPx = Math.hypot(this._projScratch.x - vx, this._projScratch.y - vy);
            const bonus = e.kind === 'boss' ? 28 : e.kind === 'golem' ? 14 : 0;
            if (dPx < bestDistPx + bonus) {
                bestDistPx = dPx;
                bestEnemy = e;
            }
        }
        if (bestEnemy) {
            this._model.castManualSmiteAt(bestEnemy.x, bestEnemy.z, this._profile, Math.random, bestEnemy.id);
            this._processCombatEvents();
            return;
        }

        // 3. Exact 3D Camera Raycast onto Ground Plane (y = 0) for AoE Arcane Smite anywhere on arena!
        this._rayPtScratch.setValue(this._lastRawClientX, this._lastRawClientY);
        this._camera.viewportPointToRay(this._rayPtScratch, this._rayScratch);
        const dirY = this._rayScratch.direction.y;
        if (Math.abs(dirY) > 0.001) {
            const t = -this._rayScratch.origin.y / dirY;
            if (t > 0 && t < 120) {
                let wx = this._rayScratch.origin.x + this._rayScratch.direction.x * t;
                let wz = this._rayScratch.origin.z + this._rayScratch.direction.z * t;
                const r = Math.hypot(wx, wz);
                if (r > 14.5) {
                    wx = (wx / r) * 14.5;
                    wz = (wz / r) * 14.5;
                }
                this._model.castManualSmiteAt(wx, wz, this._profile);
                this._processCombatEvents();
            }
        }
    }

    private _handlePointerRelease(): void {
        this._ui.pressedId = null;
        this._holdRegionId = null;
        this._holdElapsed = 0;
        this._holdTickAccum = 0;
    }

    private _updateHover(vx: number, vy: number): void {
        this._pointerX = vx;
        this._pointerY = vy;
        let hit: string | null = null;
        let tip = '';
        for (let i = this._hitRegions.length - 1; i >= 0; i--) {
            const r = this._hitRegions[i];
            if (vx >= r.x && vx <= r.x + r.w && vy >= r.y && vy <= r.y + r.h) {
                hit = r.id;
                tip = r.tooltip ?? '';
                break;
            }
        }
        this._hoveredId = hit;
        this._hoveredTooltip = tip;
        if (typeof document !== 'undefined' && document.body) {
            document.body.style.cursor = hit ? 'pointer' : 'default';
        }
    }

    private _bindInputs(): void {
        this._onMouseMove = (e: MouseEvent) => {
            const pt = this._vp.stageToVirtual(e.clientX, e.clientY);
            this._updateHover(pt.x, pt.y);
        };
        this._onMouseDown = (e: MouseEvent) => {
            if (e.button !== 0) return;
            this._lastRawClientX = e.clientX;
            this._lastRawClientY = e.clientY;
            const pt = this._vp.stageToVirtual(e.clientX, e.clientY);
            this._updateHover(pt.x, pt.y);
            this._handlePointerClick(pt.x, pt.y);
        };
        this._onMouseUp = () => {
            this._handlePointerRelease();
        };
        this._onTouchStart = (e: TouchEvent) => {
            if (e.touches.length === 0) return;
            const t = e.touches[0];
            this._lastRawClientX = t.clientX;
            this._lastRawClientY = t.clientY;
            const pt = this._vp.stageToVirtual(t.clientX, t.clientY);
            this._updateHover(pt.x, pt.y);
            this._handlePointerClick(pt.x, pt.y);
        };
        this._onTouchEnd = () => {
            this._handlePointerRelease();
        };
        this._onKeyDown = (e: KeyboardEvent) => {
            if (e.code === 'Tab') {
                e.preventDefault();
                this._showTelemetry = !this._showTelemetry;
                return;
            }
            if (e.code === 'Escape') {
                if (this._settingsOpenInBattle) {
                    this._settingsOpenInBattle = false;
                    this._audio.playUiClick(true);
                } else if (this._phase === 'title' && this._lobbyModal !== 'none') {
                    this._lobbyModal = 'none';
                    this._audio.playUiClick(true);
                } else if (this._phase === 'play') {
                    this._paused = !this._paused;
                }
                return;
            }
            if (this._phase === 'boon') {
                const idx = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
                if (idx >= 0 && this._model.pendingBoons[idx]) {
                    const b = this._model.pendingBoons[idx];
                    if (this._model.chooseBoon(b.id)) {
                        this._phase = 'play';
                        this._audio.playUpgrade();
                    }
                }
                return;
            }
            if (this._phase === 'play' && !this._paused) {
                if (e.code === 'Digit1') this._model.activeTab = 'attack';
                else if (e.code === 'Digit2') this._model.activeTab = 'defense';
                else if (e.code === 'Digit3') this._model.activeTab = 'utility';
                else if (e.code === 'KeyQ') {
                    if (this._model.castUltMeteor()) {
                        this._ui.triggerPop('ult_meteor');
                        this._processCombatEvents();
                    } else {
                        this._bufMeteorTimer = 0.14;
                        this._ui.triggerWiggle('ult_meteor');
                    }
                } else if (e.code === 'KeyE') {
                    if (this._model.castUltFrost()) {
                        this._ui.triggerPop('ult_frost');
                        this._processCombatEvents();
                    } else {
                        this._bufFrostTimer = 0.14;
                        this._ui.triggerWiggle('ult_frost');
                    }
                } else if (e.code === 'KeyF') {
                    const next = this._model.cycleTargetPriority();
                    const names: Record<MtTargetPriority, string> = { closest: '最近威胁', strongest: '最高生命', boss: '首领精英优先', low_hp: '残血收割' };
                    this._showToast(`锁敌策略切换：${names[next]}`, '#FACC15');
                    this._audio.playUiClick(true);
                } else if (e.code === 'Space') {
                    const has3x = (this._profile.skillLevels.chrono_clock ?? 0) > 0;
                    const maxSpd = has3x ? 3 : 2;
                    this._model.speedMode = (this._model.speedMode >= maxSpd ? 1 : this._model.speedMode + 1) as 1 | 2 | 3;
                }
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('mousemove', this._onMouseMove);
            window.addEventListener('mousedown', this._onMouseDown);
            window.addEventListener('mouseup', this._onMouseUp);
            window.addEventListener('touchstart', this._onTouchStart, { passive: true });
            window.addEventListener('touchend', this._onTouchEnd, { passive: true });
            window.addEventListener('keydown', this._onKeyDown);
        }
    }

    private _handleShowcaseParams(): void {
        if (typeof window === 'undefined') return;
        const q = window.location.search || '';
        if (!q.includes('showcase=')) return;

        // Seed showcase profile so UI panels look rich during QA verification
        this._profile.souls = 185;
        this._profile.gems = 340;
        this._profile.totalBossKills = 7;
        this._profile.bestWaveByWorld = [12, 9, 4, 0];
        this._profile.skillLevels.flame_ring = 3;
        this._profile.skillLevels.sky_meteor = 2;
        this._profile.skillLevels.arcane_orbs = 2;
        this._profile.skillLevels.frost_dome = 2;
        this._profile.skillLevels.gold_fountain = 2;
        this._profile.runeLevels.rune_damage = 2;
        this._profile.runeLevels.rune_enemy_balance = 1;
        this._profile.runeLevels.rune_boss_hunter = 1;
        this._profile.equippedRunes = ['rune_damage', 'rune_enemy_balance', 'rune_boss_hunter'];

        if (q.includes('showcase=skills')) {
            this._phase = 'title';
            this._lobbyModal = 'skills';
            this._modalAnim = 1;
        } else if (q.includes('showcase=runes')) {
            this._phase = 'title';
            this._lobbyModal = 'runes';
            this._modalAnim = 1;
        } else if (q.includes('showcase=lab')) {
            startLabResearch(this._profile, 'lab_compound');
            this._phase = 'title';
            this._lobbyModal = 'lab';
            this._modalAnim = 1;
        } else if (q.includes('showcase=quests')) {
            this._profile.dailyQuests[0].progress = 60;
            this._phase = 'title';
            this._lobbyModal = 'quests';
            this._modalAnim = 1;
        } else if (q.includes('showcase=settings')) {
            this._phase = 'title';
            this._lobbyModal = 'settings';
            this._modalAnim = 1;
        } else if (q.includes('showcase=skins')) {
            this._phase = 'title';
            this._lobbyModal = 'skins';
            this._modalAnim = 1;
        } else if (q.includes('showcase=revive')) {
            this._model.startRun(this._profile, 0);
            this._model.wave = 7;
            this._model.awaitingRevive = true;
            this._model.reviveCountdown = 5.4;
            this._phase = 'revive';
            this._modalAnim = 1;
        } else if (q.includes('showcase=orient_check')) {
            // R10: Dedicated close-up orientation & archetype silhouette inspection scene!
            this._orientCheckMode = true;
            this._model.startRun(this._profile, 0);
            this._model.enemies.length = 0;
            this._model.mageYawRad = 0; // Face directly +Z toward front Goblin & camera
            this._mageVisualYawRad = 0;
            this._mageCastAnimTimer = 2.0;
            const testUnits: Array<{ kind: MtEnemyKind; x: number; z: number; phase2?: boolean }> = [
                { kind: 'goblin', x: 0.0, z: 4.9 }, // marching -Z toward castle
                { kind: 'imp', x: 3.9, z: 2.8 }, // marching inward from right-front
                { kind: 'caster', x: -3.9, z: 2.6 }, // marching inward from left-front
                { kind: 'golem', x: 3.7, z: -0.9 }, // marching inward from right
                { kind: 'boss', x: -3.6, z: -0.7, phase2: true }, // marching inward from left
            ];
            let tid = 9001;
            for (const u of testUnits) {
                const yaw = Math.atan2(-u.x, -u.z);
                this._model.enemies.push({
                    id: tid++,
                    kind: u.kind,
                    x: u.x,
                    z: u.z,
                    prevX: u.x,
                    prevZ: u.z,
                    vx: 0,
                    vz: 0,
                    yawRad: yaw,
                    hp: 500,
                    maxHp: 500,
                    speed: 0,
                    damage: 1,
                    radius: u.kind === 'boss' ? 1.25 : 0.6,
                    attackRange: 2.0,
                    attackCd: 2.0,
                    attackTimer: 1.5,
                    attackWindup: 0,
                    goldReward: 5,
                    soulReward: 1,
                    flashTimer: 0,
                    hitSquash: 0,
                    chillTimer: 0,
                    burnTimer: 0,
                    orbHitCd: 0,
                    phase2: Boolean(u.phase2),
                    elite: false,
                    bossSlamCounter: 0,
                    bossSlamWindup: 0,
                    alive: true,
                    wobblePhase: 0,
                });
            }
            this._phase = 'play';
            this._paused = true; // Freeze exact orientation pose for crystal-clear screenshot inspection!
        } else if (q.includes('showcase=play') || q.includes('showcase=boss')) {
            this._profile.selectedWorld = q.includes('showcase=boss') ? 1 : 0;
            this._applyWorldBiome(this._profile.selectedWorld);
            this._model.startRun(this._profile, this._profile.selectedWorld);
            this._model.gold = 260;
            if (q.includes('showcase=boss')) {
                this._model.wave = 5;
                this._model.bossSpawnedThisWave = false;
                this._model.waveTimer = 2.1;
            }
            for (let i = 0; i < 200; i++) this._model.step(MT_FIXED_DT, this._profile);
            // Position visible wave showcase ring (Goblins + Boss) clearly inside camera view for QA
            const boss = this._model.getActiveBoss();
            if (boss) {
                boss.x = -5.6;
                boss.z = 3.8;
                boss.prevX = boss.x;
                boss.prevZ = boss.z;
                boss.yawRad = Math.atan2(-boss.x, -boss.z);
            }
            const ringAngles = [0.25, 0.9, 1.7, 2.35, 3.3, 4.2, 5.1, 5.8];
            let placed = 0;
            for (const e of this._model.enemies) {
                if (e.alive && e.kind !== 'boss' && placed < ringAngles.length) {
                    const a = ringAngles[placed++];
                    const r = 6.2 + (placed % 2) * 2.1;
                    e.x = Math.cos(a) * r;
                    e.z = Math.sin(a) * r;
                    e.prevX = e.x;
                    e.prevZ = e.z;
                    e.yawRad = Math.atan2(-e.x, -e.z);
                }
            }
            this._model.castUltMeteor();
            this._model.castUltFrost();
            // Trigger Small Magic VFX Showcase (Falling Solar Meteors, Flame Crescents, Hex Frost Shards!)
            for (const b of this._model.beams) {
                this._vfx?.spawnSolarMeteor(b.x, b.z, b.radius);
            }
            this._vfx?.spawnFrostShardBurst(16);
            this._vfx?.spawnFlameCrescents(6, 7.5);
            this._model.boonStacks.boon_inferno_ring = 1;
            this._model.boonStacks.boon_glacier_dome = 1;
            this._model.markStatsDirty();
            this._model.crystals.push({ id: 9901, x: 4.9, z: 3.8, life: 12, maxLife: 14, alive: true, kind: 'mana' });
            this._phase = 'play';
        } else if (q.includes('showcase=boon')) {
            this._model.startRun(this._profile, 0);
            this._model.wave = 5;
            this._model.pendingBoons = [MT_BOON_MAP.boon_meteor_cascade, MT_BOON_MAP.boon_glacier_dome, MT_BOON_MAP.boon_prism_split];
            this._phase = 'boon';
            this._modalAnim = 1;
        } else if (q.includes('showcase=summary')) {
            this._model.startRun(this._profile, 0);
            this._model.wave = 14;
            this._model.enemiesSlain = 246;
            this._model.bossesSlain = 2;
            this._model.soulsEarned = 94;
            this._model.gemsEarned = 48;
            this._model.dmgFromPrimary = 52000;
            this._model.dmgFromSpells = 34000;
            this._model.dmgFromOrbsThorns = 14000;
            this._model.runTimeSec = 248;
            this._model.finishRun(this._profile);
            this._phase = 'summary';
            this._modalAnim = 1;
        }
    }

    protected override onDispose(): void {
        if (typeof window !== 'undefined') {
            window.removeEventListener('mousemove', this._onMouseMove);
            window.removeEventListener('mousedown', this._onMouseDown);
            window.removeEventListener('mouseup', this._onMouseUp);
            window.removeEventListener('touchstart', this._onTouchStart);
            window.removeEventListener('touchend', this._onTouchEnd);
            window.removeEventListener('keydown', this._onKeyDown);
        }
        this._vp?.dispose();
        this._scene?.destroy(true);
    }
}
