/**
 * Small Magic × Arcane Spire Multi-Layer 3D VFX Engine (Phase 3 R21–R34).
 *
 * Inspired by https://patch.gg/games/blendi/small-magic & Mage Castle Idle Defense:
 * - Zero-KB procedural Canvas 256×256 Texture2D atlas (Astrolabe Runes, Hex Frost Barrier,
 *   Solar Corona, Scorch Ember Crater, Air-Cleave Crescent Arc, Soft Glow Spark, Biome Sky Dome)
 * - Solar Meteor falling miniature sun orb + vertical corona column + lingering scorch decal
 * - Hexagonal Cracked-Ice Frost Ward Dome + 16 pooled 3D tumbling crystal shards
 * - Air-Cleave & Flame Ring razor crescent sweep arcs
 * - Counter-rotating Castle Astrolabe ground rune circles + animated spell anticipation sigil
 * - Pooled comet ribbon trails behind projectiles & orbiting orbs
 * - 3D magnetized Gold & Soul parabolic loot arcs curving into the Castle Keep
 * - 4-Biome atmospheric Sky Dome + 28 pooled ambient weather motes (fireflies/dust/snow/embers)
 * - 3-Tier QualityGuard (`high` / `medium` / `low`) & 100% zero-GC hot loops!
 */

import { Scene3DHelper } from '../framework/mvp/Scene3DHelper';

export type MtQualityTier = 'high' | 'medium' | 'low';

interface ScorchSlot {
    node: Laya.Sprite3D;
    mat: Laya.UnlitMaterial;
    life: number;
    maxLife: number;
    baseScale: number;
}

interface IceShardSlot {
    node: Laya.Sprite3D;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    life: number;
    maxLife: number;
}

interface CrescentSlot {
    node: Laya.Sprite3D;
    angle: number;
    radius: number;
    speed: number;
    life: number;
    maxLife: number;
}

interface TrailDotSlot {
    node: Laya.Sprite3D;
    mr: Laya.MeshRenderer;
    life: number;
    maxLife: number;
    baseScale: number;
}

interface StarburstSlot {
    root: Laya.Sprite3D;
    life: number;
    maxLife: number;
    scale: number;
}

interface LootArcSlot {
    node: Laya.Sprite3D;
    mr: Laya.MeshRenderer;
    sx: number;
    sz: number;
    peakY: number;
    life: number;
    maxLife: number;
}

interface WeatherMoteSlot {
    node: Laya.Sprite3D;
    mr: Laya.MeshRenderer;
    angle: number;
    radius: number;
    y: number;
    speedY: number;
    orbitSpd: number;
    phase: number;
}

interface MeteorSunSlot {
    root: Laya.Sprite3D;
    sunOrb: Laya.Sprite3D;
    beam: Laya.Sprite3D;
    impactRing: Laya.Sprite3D;
    x: number;
    z: number;
    life: number;
    maxLife: number;
    scorchSpawned: boolean;
}

export class MageTowerVfx {
    public qualityTier: MtQualityTier = 'high';
    public qualityMode: 'auto' | MtQualityTier = 'auto';

    private readonly _scene: Laya.Scene3D;
    private readonly _tmpV1 = new Laya.Vector3();
    private readonly _tmpV2 = new Laya.Vector3();

    // Procedural zero-KB textures
    private _texAstrolabe!: Laya.Texture2D | null;
    private _texHexFrost!: Laya.Texture2D | null;
    private _texScorch!: Laya.Texture2D | null;
    private _texCrescent!: Laya.Texture2D | null;
    private _texSoftRing!: Laya.Texture2D | null;

    // Persistent architectural 3D VFX
    private _skyDome!: Laya.Sprite3D;
    private _skyDomeMr!: Laya.MeshRenderer;
    private readonly _skyBiomeMats: Laya.UnlitMaterial[] = [];

    private _astrolabeOuter!: Laya.Sprite3D;
    private _astrolabeOuterMat!: Laya.UnlitMaterial;
    private _astrolabeInner!: Laya.Sprite3D;
    private _astrolabeInnerMat!: Laya.UnlitMaterial;

    private _frostHexDome!: Laya.Sprite3D;
    private _frostHexMat!: Laya.UnlitMaterial;
    private _frostInnerRing!: Laya.Sprite3D;
    private _frostInnerMat!: Laya.UnlitMaterial;

    private _bossTelegraphRing!: Laya.Sprite3D;
    private _bossTelegraphMat!: Laya.UnlitMaterial;

    private _muzzleFlash!: Laya.Sprite3D;
    private _muzzleTimer = 0;
    private _astrolabePulse = 0;

    // Shared pooled materials (zero per-frame material allocation)
    private _matTrailViolet!: Laya.UnlitMaterial;
    private _matTrailGold!: Laya.UnlitMaterial;
    private _matTrailCyan!: Laya.UnlitMaterial;
    private _matIceShard!: Laya.UnlitMaterial;
    private _matCrescentFire!: Laya.UnlitMaterial;
    private _matStarGold!: Laya.UnlitMaterial;
    private _matLootGold!: Laya.UnlitMaterial;
    private _matLootSoul!: Laya.UnlitMaterial;
    private _matLootGem!: Laya.UnlitMaterial;
    private readonly _weatherMats: Laya.UnlitMaterial[] = [];

    // Zero-GC Pools
    private readonly _meteors: MeteorSunSlot[] = [];
    private _meteorCursor = 0;
    private readonly _scorches: ScorchSlot[] = [];
    private _scorchCursor = 0;
    private readonly _iceShards: IceShardSlot[] = [];
    private _shardCursor = 0;
    private readonly _crescents: CrescentSlot[] = [];
    private _crescentCursor = 0;
    private readonly _trails: TrailDotSlot[] = [];
    private _trailCursor = 0;
    private readonly _starbursts: StarburstSlot[] = [];
    private _starCursor = 0;
    private readonly _lootArcs: LootArcSlot[] = [];
    private _lootCursor = 0;
    private readonly _weatherMotes: WeatherMoteSlot[] = [];

    private _fpsSmooth = 60;
    private _fpsEvalTimer = 0;
    private _tierCooldown = 0;
    private _trailSpawnAccum = 0;

    constructor(scene: Laya.Scene3D) {
        this._scene = scene;
        this._buildProceduralTextures();
        this._buildSkyDomeAndWeather();
        this._buildAstrolabeAndFrostWard();
        this._buildPools();
    }

    private _buildProceduralTextures(): void {
        // 1. Intricate Astrolabe Arcane Ground Rune Circle (256x256)
        this._texAstrolabe = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            const c = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(c, c, s * 0.46, 0, Math.PI * 2);
            ctx.stroke();

            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(c, c, s * 0.39, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(c, c, s * 0.25, 0, Math.PI * 2);
            ctx.stroke();

            // 12 radial astrological tick marks & 2 inscribed hexagram triangles
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                const r0 = i % 3 === 0 ? s * 0.25 : s * 0.39;
                ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.5;
                ctx.beginPath();
                ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
                ctx.lineTo(c + Math.cos(a) * s * 0.46, c + Math.sin(a) * s * 0.46);
                ctx.stroke();
            }

            ctx.lineWidth = 2.0;
            for (let tri = 0; tri < 2; tri++) {
                ctx.beginPath();
                for (let k = 0; k < 3; k++) {
                    const a = (k / 3) * Math.PI * 2 + (tri * Math.PI) / 3;
                    const px = c + Math.cos(a) * s * 0.38;
                    const py = c + Math.sin(a) * s * 0.38;
                    if (k === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.stroke();
            }
        });

        // 2. Hexagonal Cracked-Ice Frost Ward Barrier Texture (Small Magic inspiration!)
        this._texHexFrost = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            ctx.clearRect(0, 0, s, s);
            const grd = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.08, s * 0.5, s * 0.5, s * 0.5);
            grd.addColorStop(0, 'rgba(186,230,253,0.16)');
            grd.addColorStop(0.75, 'rgba(56,189,248,0.34)');
            grd.addColorStop(1, 'rgba(224,242,254,0.85)');
            ctx.fillStyle = grd;
            ctx.fillRect(0, 0, s, s);

            // Honeycomb hex pattern
            ctx.strokeStyle = 'rgba(224,242,254,0.82)';
            ctx.lineWidth = 2.2;
            const r = 24;
            const dx = r * 1.5;
            const dy = r * Math.sqrt(3);
            for (let row = -1; row < s / dy + 2; row++) {
                for (let col = -1; col < s / dx + 2; col++) {
                    const hx = col * dx;
                    const hy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
                    ctx.beginPath();
                    for (let k = 0; k < 6; k++) {
                        const a = (k / 6) * Math.PI * 2;
                        const px = hx + Math.cos(a) * r;
                        const py = hy + Math.sin(a) * r;
                        if (k === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.stroke();
                }
            }
        });

        // 3. Lingering Ground Scorch & Molten Ember Cracks (Solar Meteor impact decal)
        this._texScorch = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            const c = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            const grd = ctx.createRadialGradient(c, c, s * 0.05, c, c, s * 0.48);
            grd.addColorStop(0, 'rgba(255,215,100,0.92)');
            grd.addColorStop(0.32, 'rgba(249,115,22,0.72)');
            grd.addColorStop(0.68, 'rgba(67,20,7,0.48)');
            grd.addColorStop(1, 'rgba(15,10,10,0)');
            ctx.fillStyle = grd;
            ctx.beginPath();
            ctx.arc(c, c, s * 0.48, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(254,240,138,0.88)';
            ctx.lineWidth = 3;
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2 + 0.2;
                ctx.beginPath();
                ctx.moveTo(c + Math.cos(a) * 14, c + Math.sin(a) * 14);
                ctx.lineTo(c + Math.cos(a + 0.14) * 58, c + Math.sin(a + 0.14) * 58);
                ctx.lineTo(c + Math.cos(a - 0.06) * 96, c + Math.sin(a - 0.06) * 96);
                ctx.stroke();
            }
        });

        // 4. Air-Cleave / Flame Razor Crescent Slash Arc (Small Magic signature VFX!)
        this._texCrescent = Scene3DHelper.createCanvasTexture(256, (ctx, s) => {
            const c = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            ctx.save();
            ctx.translate(c, c);
            // Draw tapered crescent arc from -70° to +70° facing +Y/+Z
            const grd = ctx.createRadialGradient(0, -14, s * 0.20, 0, 0, s * 0.48);
            grd.addColorStop(0, 'rgba(255,255,255,0)');
            grd.addColorStop(0.62, 'rgba(251,146,60,0.82)');
            grd.addColorStop(0.86, 'rgba(254,240,138,0.98)');
            grd.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = grd;
            ctx.beginPath();
            ctx.arc(0, 0, s * 0.46, -Math.PI * 0.42, Math.PI * 0.42, false);
            ctx.arc(0, -24, s * 0.37, Math.PI * 0.36, -Math.PI * 0.36, true);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        });

        // 5. Crisp Soft Radial Shockwave Ring
        this._texSoftRing = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            ctx.clearRect(0, 0, s, s);
            const grd = ctx.createRadialGradient(c, c, s * 0.28, c, c, s * 0.49);
            grd.addColorStop(0, 'rgba(255,255,255,0)');
            grd.addColorStop(0.72, 'rgba(255,255,255,0.92)');
            grd.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = grd;
            ctx.beginPath();
            ctx.arc(c, c, s * 0.49, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    private _buildSkyDomeAndWeather(): void {
        // R32: Stylized Inside-Out Atmospheric Sky Dome per Biome
        const biomeSkyStops: Array<[string, string, string]> = [
            ['#173829', '#2E694D', '#8BD4A8'], // World 1 Emerald Glade
            ['#472512', '#9A5B25', '#FDE68A'], // World 2 Sunlit Dunes
            ['#0F2040', '#1E4E79', '#BAE6FD'], // World 3 Frost Tundra
            ['#140A24', '#3B1459', '#F43F5E'], // World 4 Obsidian Rift
        ];
        for (const [top, mid, horizon] of biomeSkyStops) {
            const skyTex = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
                const g = ctx.createLinearGradient(0, 0, 0, s);
                g.addColorStop(0, top);
                g.addColorStop(0.52, mid);
                g.addColorStop(0.84, horizon);
                g.addColorStop(1, mid);
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, s, s);
            });
            this._skyBiomeMats.push(Scene3DHelper.makeSkyDomeMat(skyTex, '#FFFFFF'));
        }
        this._skyDome = Scene3DHelper.addSphere(this._scene, 112, this._skyBiomeMats[0], 0, 0, 0);
        this._skyDomeMr = this._skyDome.getComponent(Laya.MeshRenderer)!;

        // R31: 4-Biome Floating Weather Motes (28 pooled luminous atmospheric particles)
        const weatherHexes = ['#FDE047', '#FDBA74', '#E0F2FE', '#E879F9'];
        for (const hex of weatherHexes) {
            this._weatherMats.push(Scene3DHelper.makeUnlitMat(hex, 0.72));
        }
        for (let i = 0; i < 28; i++) {
            const a = (i / 28) * Math.PI * 2 + (i % 3) * 0.3;
            const r = 4.2 + (i % 7) * 2.1;
            const y = 0.8 + (i % 5) * 1.15;
            const sp = Scene3DHelper.addSphere(this._scene, 0.14 + (i % 3) * 0.04, this._weatherMats[0], Math.cos(a) * r, y, Math.sin(a) * r);
            this._weatherMotes.push({
                node: sp,
                mr: sp.getComponent(Laya.MeshRenderer)!,
                angle: a,
                radius: r,
                y,
                speedY: 0.35 + (i % 4) * 0.15,
                orbitSpd: (i % 2 === 0 ? 1 : -1) * (0.12 + (i % 3) * 0.06),
                phase: i * 0.9,
            });
        }
    }

    private _buildAstrolabeAndFrostWard(): void {
        // R25: Counter-Rotating Castle Astrolabe Ground Rune Circles
        this._astrolabeOuterMat = Scene3DHelper.makeDecalMat(this._texAstrolabe, '#E2C285', 0.42, true);
        this._astrolabeOuter = Scene3DHelper.addGroundDecal(this._scene, 6.8, 6.8, this._astrolabeOuterMat, 0, 0.055, 0);

        this._astrolabeInnerMat = Scene3DHelper.makeDecalMat(this._texAstrolabe, '#C084FC', 0.36, true);
        this._astrolabeInner = Scene3DHelper.addGroundDecal(this._scene, 4.7, 4.7, this._astrolabeInnerMat, 0, 0.06, 0);

        // R23: Hexagonal Cracked-Ice Frost Ward Dome (replaces flat sphere with crisp crystalline pattern!)
        this._frostHexMat = Scene3DHelper.makeDecalMat(this._texHexFrost, '#67E8F9', 0.48, true);
        this._frostHexDome = Scene3DHelper.addSphere(this._scene, 5.2, this._frostHexMat, 0, 1.35, 0);
        this._frostHexDome.active = false;

        this._frostInnerMat = Scene3DHelper.makeDecalMat(this._texSoftRing, '#BAE6FD', 0.65, true);
        this._frostInnerRing = Scene3DHelper.addGroundDecal(this._scene, 5.0, 5.0, this._frostInnerMat, 0, 0.085, 0);
        this._frostInnerRing.active = false;

        // R28: Boss Slam Ground Warning Telegraph Ring
        this._bossTelegraphMat = Scene3DHelper.makeDecalMat(this._texSoftRing, '#F43F5E', 0.72, true);
        this._bossTelegraphRing = Scene3DHelper.addGroundDecal(this._scene, 5.5, 5.5, this._bossTelegraphMat, 0, 0.095, 0);
        this._bossTelegraphRing.active = false;

        // R26: Staff Muzzle Cast Burst
        this._muzzleFlash = Scene3DHelper.addSphere(this._scene, 0.55, Scene3DHelper.makeUnlitMat('#F5D0FE', 0.82), 0, 3.6, 0);
        this._muzzleFlash.active = false;
    }

    private _buildPools(): void {
        this._matTrailViolet = Scene3DHelper.makeUnlitMat('#C084FC', 0.68);
        this._matTrailGold = Scene3DHelper.makeUnlitMat('#FDE047', 0.78);
        this._matTrailCyan = Scene3DHelper.makeUnlitMat('#38BDF8', 0.72);
        this._matIceShard = Scene3DHelper.makeUnlitMat('#BAE6FD', 0.88);
        this._matCrescentFire = Scene3DHelper.makeDecalMat(this._texCrescent, '#FB923C', 0.88, true);
        this._matStarGold = Scene3DHelper.makeUnlitMat('#FEF08A', 0.94);
        this._matLootGold = Scene3DHelper.makeUnlitMat('#FACC15', 0.96);
        this._matLootSoul = Scene3DHelper.makeUnlitMat('#C084FC', 0.96);
        this._matLootGem = Scene3DHelper.makeUnlitMat('#34D399', 0.98);

        // R22: Solar Meteor Falling Sun Orb + Corona Column Pool (10)
        const sunCoreMat = Scene3DHelper.makeUnlitMat('#FEF9C3', 0.98);
        const sunCoronaMat = Scene3DHelper.makeUnlitMat('#F97316', 0.52);
        const beamOuterMat = Scene3DHelper.makeUnlitMat('#FB923C', 0.36);
        const impactMat = Scene3DHelper.makeDecalMat(this._texSoftRing, '#FDE047', 0.88, true);
        for (let i = 0; i < 10; i++) {
            const root = new Laya.Sprite3D();
            root.active = false;
            const sunOrb = new Laya.Sprite3D();
            Scene3DHelper.addSphere(sunOrb, 1.25, sunCoreMat, 0, 0, 0);
            Scene3DHelper.addSphere(sunOrb, 1.95, sunCoronaMat, 0, 0, 0);
            root.addChild(sunOrb);
            const beam = Scene3DHelper.addCylinder(root, 1.35, 16, beamOuterMat, 0, 8, 0);
            const impactRing = Scene3DHelper.addGroundDecal(root, 4.6, 4.6, impactMat, 0, 0.11, 0);
            this._scene.addChild(root);
            this._meteors.push({
                root,
                sunOrb,
                beam,
                impactRing,
                x: 0,
                z: 0,
                life: 0,
                maxLife: 0.52,
                scorchSpawned: false,
            });
        }

        // R22: Lingering Ground Scorch Ember Decals (10)
        for (let i = 0; i < 10; i++) {
            const mat = Scene3DHelper.makeDecalMat(this._texScorch, '#FFFFFF', 0.01, false);
            const node = Scene3DHelper.addGroundDecal(this._scene, 3.6, 3.6, mat, 0, 0.048, 0);
            node.active = false;
            this._scorches.push({ node, mat, life: 0, maxLife: 3.0, baseScale: 3.6 });
        }

        // R23: Pooled 3D Tumbling Ice Shards (18)
        for (let i = 0; i < 18; i++) {
            const node = Scene3DHelper.addBox(this._scene, 0.16, 0.58, 0.16, this._matIceShard, 0, -20, 0);
            node.active = false;
            this._iceShards.push({ node, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0, maxLife: 0.55 });
        }

        // R24: Air-Cleave / Flame Crescent Slash Arcs (12)
        for (let i = 0; i < 12; i++) {
            const node = Scene3DHelper.addGroundDecal(this._scene, 3.2, 3.2, this._matCrescentFire, 0, 1.05, 0);
            node.active = false;
            this._crescents.push({ node, angle: 0, radius: 1.8, speed: 12, life: 0, maxLife: 0.42 });
        }

        // R26/R27: Pooled Comet Ribbon Trail Dots (72)
        for (let i = 0; i < 72; i++) {
            const node = Scene3DHelper.addSphere(this._scene, 0.28, this._matTrailViolet, 0, -20, 0);
            node.active = false;
            this._trails.push({
                node,
                mr: node.getComponent(Laya.MeshRenderer)!,
                life: 0,
                maxLife: 0.18,
                baseScale: 0.28,
            });
        }

        // R29: Crit Cross-Starburst Pool (14)
        for (let i = 0; i < 14; i++) {
            const root = new Laya.Sprite3D();
            root.active = false;
            Scene3DHelper.addBox(root, 1.15, 0.12, 0.12, this._matStarGold, 0, 0, 0);
            Scene3DHelper.addBox(root, 0.12, 1.15, 0.12, this._matStarGold, 0, 0, 0);
            Scene3DHelper.addBox(root, 0.12, 0.12, 1.15, this._matStarGold, 0, 0, 0);
            this._scene.addChild(root);
            this._starbursts.push({ root, life: 0, maxLife: 0.22, scale: 1 });
        }

        // R30: Magnetized 3D Gold / Soul / Gem Loot Arcs (24)
        for (let i = 0; i < 24; i++) {
            const node = Scene3DHelper.addSphere(this._scene, 0.22, this._matLootGold, 0, -20, 0);
            node.active = false;
            this._lootArcs.push({
                node,
                mr: node.getComponent(Laya.MeshRenderer)!,
                sx: 0,
                sz: 0,
                peakY: 3.2,
                life: 0,
                maxLife: 0.56,
            });
        }
    }

    /** Switch atmospheric Sky Dome & ambient floating weather motes cleanly per Biome (R31–R32). */
    public applyBiome(worldIndex: number): void {
        const idx = Math.max(0, Math.min(this._skyBiomeMats.length - 1, worldIndex));
        this._skyDomeMr.sharedMaterial = this._skyBiomeMats[idx];
        const wm = this._weatherMats[idx] ?? this._weatherMats[0];
        for (let i = 0; i < this._weatherMotes.length; i++) {
            this._weatherMotes[i].mr.sharedMaterial = wm;
        }
    }

    public triggerMuzzleFlash(wx: number, wy: number, wz: number): void {
        this._muzzleTimer = 0.085;
        this._astrolabePulse = Math.min(1, this._astrolabePulse + 0.28);
        this._muzzleFlash.active = true;
        this._tmpV1.setValue(wx, wy, wz);
        this._muzzleFlash.transform.localPosition = this._tmpV1;
    }

    public spawnSolarMeteor(tx: number, tz: number, radius = 2.6): void {
        const slot = this._meteors[this._meteorCursor];
        this._meteorCursor = (this._meteorCursor + 1) % this._meteors.length;
        slot.x = tx;
        slot.z = tz;
        slot.maxLife = 0.54;
        slot.life = slot.maxLife;
        slot.scorchSpawned = false;
        slot.root.active = true;
        this._tmpV1.setValue(tx, 0, tz);
        slot.root.transform.localPosition = this._tmpV1;
        this._tmpV2.setValue(radius * 1.65, 1, radius * 1.65);
        slot.impactRing.transform.localScale = this._tmpV2;
        this._astrolabePulse = 1.0;
    }

    public spawnScorchDecal(tx: number, tz: number, scale = 3.8): void {
        if (this.qualityTier === 'low') return;
        const slot = this._scorches[this._scorchCursor];
        this._scorchCursor = (this._scorchCursor + 1) % this._scorches.length;
        slot.maxLife = 3.2;
        slot.life = slot.maxLife;
        slot.baseScale = scale;
        slot.node.active = true;
        this._tmpV1.setValue(tx, 0.048, tz);
        slot.node.transform.localPosition = this._tmpV1;
        this._tmpV2.setValue(scale, 1, scale);
        slot.node.transform.localScale = this._tmpV2;
        slot.mat.albedoColor = Scene3DHelper.hexColor('#FFFFFF', 0.85);
    }

    public spawnFrostShardBurst(count = 14, originX = 0, originZ = 0): void {
        const n = this.qualityTier === 'low' ? Math.ceil(count * 0.4) : this.qualityTier === 'medium' ? Math.ceil(count * 0.7) : count;
        this._astrolabePulse = 1.0;
        const ringRad = originX === 0 && originZ === 0 ? 1.4 : 0.45;
        for (let i = 0; i < n; i++) {
            const slot = this._iceShards[this._shardCursor];
            this._shardCursor = (this._shardCursor + 1) % this._iceShards.length;
            const a = (i / Math.max(1, n)) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
            const spd = 6.5 + Math.random() * 5.2;
            slot.vx = Math.cos(a) * spd;
            slot.vy = 2.6 + Math.random() * 3.4;
            slot.vz = Math.sin(a) * spd;
            slot.rx = (Math.random() - 0.5) * 420;
            slot.ry = (Math.random() - 0.5) * 420;
            slot.maxLife = 0.45 + Math.random() * 0.25;
            slot.life = slot.maxLife;
            slot.node.active = true;
            this._tmpV1.setValue(originX + Math.cos(a) * ringRad, 1.3, originZ + Math.sin(a) * ringRad);
            slot.node.transform.localPosition = this._tmpV1;
        }
    }

    public spawnFlameCrescents(count = 6, maxRadius = 6.5): void {
        const n = this.qualityTier === 'low' ? 3 : count;
        this._astrolabePulse = Math.max(this._astrolabePulse, 0.72);
        for (let i = 0; i < n; i++) {
            const slot = this._crescents[this._crescentCursor];
            this._crescentCursor = (this._crescentCursor + 1) % this._crescents.length;
            slot.angle = (i / n) * Math.PI * 2 + Math.random() * 0.25;
            slot.radius = 1.6;
            slot.speed = (maxRadius - 1.2) / 0.40;
            slot.maxLife = 0.42;
            slot.life = slot.maxLife;
            slot.node.active = true;
        }
    }

    public spawnCritStarburst(wx: number, wy: number, wz: number, scale = 1.0): void {
        const slot = this._starbursts[this._starCursor];
        this._starCursor = (this._starCursor + 1) % this._starbursts.length;
        slot.scale = scale;
        slot.maxLife = 0.22;
        slot.life = slot.maxLife;
        slot.root.active = true;
        this._tmpV1.setValue(wx, wy, wz);
        slot.root.transform.localPosition = this._tmpV1;
        this._tmpV2.setValue(Math.random() * 180, Math.random() * 180, Math.random() * 180);
        slot.root.transform.localRotationEuler = this._tmpV2;
    }

    public spawnLootArc(wx: number, wz: number, kind: 'gold' | 'soul' | 'gem'): void {
        if (this.qualityTier === 'low' && kind === 'gold' && Math.random() < 0.5) return;
        const slot = this._lootArcs[this._lootCursor];
        this._lootCursor = (this._lootCursor + 1) % this._lootArcs.length;
        slot.sx = wx;
        slot.sz = wz;
        slot.peakY = 2.9 + Math.random() * 1.4;
        slot.maxLife = kind === 'gem' ? 0.72 : 0.54 + Math.random() * 0.12;
        slot.life = slot.maxLife;
        slot.mr.sharedMaterial = kind === 'gem' ? this._matLootGem : kind === 'soul' ? this._matLootSoul : this._matLootGold;
        slot.node.active = true;
        this._tmpV1.setValue(wx, 0.8, wz);
        slot.node.transform.localPosition = this._tmpV1;
    }

    public spawnTrailDot(wx: number, wy: number, wz: number, kind: 'violet' | 'gold' | 'cyan', scale = 0.26): void {
        const slot = this._trails[this._trailCursor];
        this._trailCursor = (this._trailCursor + 1) % this._trails.length;
        slot.baseScale = scale;
        slot.maxLife = 0.18;
        slot.life = slot.maxLife;
        slot.mr.sharedMaterial =
            kind === 'gold' ? this._matTrailGold : kind === 'cyan' ? this._matTrailCyan : this._matTrailViolet;
        slot.node.active = true;
        this._tmpV1.setValue(wx, wy, wz);
        slot.node.transform.localPosition = this._tmpV1;
        this._tmpV2.setValue(scale, scale, scale);
        slot.node.transform.localScale = this._tmpV2;
    }

    /** Per-frame zero-GC VFX & 3-tier FPS QualityGuard update. */
    public update(
        dt: number,
        time: number,
        worldIndex: number,
        frostState: { active: boolean; radius: number; alpha: number; color: string },
        bossTelegraph: { active: boolean; x: number; z: number; prog: number },
        projectiles: ReadonlyArray<{ x: number; y: number; z: number; isCrit: boolean; fromEnemy: boolean }>,
        orbs: ReadonlyArray<{ x: number; z: number }>
    ): void {
        // R34: Auto QualityGuard FPS monitor with 10s anti-oscillation hysteresis
        if (dt > 0.001 && dt < 0.2) {
            const instFps = 1 / dt;
            this._fpsSmooth += (instFps - this._fpsSmooth) * 0.06;
            if (this.qualityMode === 'auto') {
                if (this._tierCooldown > 0) this._tierCooldown -= dt;
                this._fpsEvalTimer += dt;
                if (this._fpsEvalTimer >= 2.0 && this._tierCooldown <= 0) {
                    this._fpsEvalTimer = 0;
                    const prev = this.qualityTier;
                    if (prev === 'high' && this._fpsSmooth < 48) {
                        this.qualityTier = this._fpsSmooth < 36 ? 'low' : 'medium';
                    } else if (prev === 'medium') {
                        if (this._fpsSmooth < 36) this.qualityTier = 'low';
                        else if (this._fpsSmooth > 55) this.qualityTier = 'high';
                    } else if (prev === 'low' && this._fpsSmooth > 48) {
                        this.qualityTier = 'medium';
                    }
                    if (this.qualityTier !== prev) {
                        this._tierCooldown = 10.0;
                    }
                }
            } else {
                this.qualityTier = this.qualityMode;
            }
        }

        // R25: Counter-rotating Castle Astrolabe Runes
        if (this._astrolabePulse > 0) this._astrolabePulse = Math.max(0, this._astrolabePulse - dt * 1.8);
        const outerSc = 6.8 + this._astrolabePulse * 0.55;
        this._tmpV1.setValue(outerSc, 1, outerSc);
        this._astrolabeOuter.transform.localScale = this._tmpV1;
        this._tmpV2.setValue(0, time * 14, 0);
        this._astrolabeOuter.transform.localRotationEuler = this._tmpV2;
        this._astrolabeOuterMat.albedoColor = Scene3DHelper.hexColor('#E2C285', 0.34 + this._astrolabePulse * 0.44);

        const innerSc = 4.6 + this._astrolabePulse * 0.35;
        this._tmpV1.setValue(innerSc, 1, innerSc);
        this._astrolabeInner.transform.localScale = this._tmpV1;
        this._tmpV2.setValue(0, -time * 24, 0);
        this._astrolabeInner.transform.localRotationEuler = this._tmpV2;
        this._astrolabeInnerMat.albedoColor = Scene3DHelper.hexColor('#C084FC', 0.28 + this._astrolabePulse * 0.52);

        // R23: Hexagonal Cracked-Ice Frost Ward Dome
        if (frostState.active) {
            this._frostHexDome.active = true;
            this._frostInnerRing.active = true;
            const d = frostState.radius;
            this._tmpV1.setValue(d, d * 0.72, d);
            this._frostHexDome.transform.localScale = this._tmpV1;
            this._tmpV2.setValue(0, time * 22, 0);
            this._frostHexDome.transform.localRotationEuler = this._tmpV2;
            this._frostHexMat.albedoColor = Scene3DHelper.hexColor(frostState.color, frostState.alpha);

            this._tmpV1.setValue(d * 1.04, 1, d * 1.04);
            this._frostInnerRing.transform.localScale = this._tmpV1;
            this._frostInnerMat.albedoColor = Scene3DHelper.hexColor('#E0F2FE', Math.min(0.85, frostState.alpha * 1.6));
        } else {
            this._frostHexDome.active = false;
            this._frostInnerRing.active = false;
        }

        // R28: Boss Slam Telegraph Ring
        if (bossTelegraph.active) {
            this._bossTelegraphRing.active = true;
            const r = 2.6 + bossTelegraph.prog * 4.4;
            this._tmpV1.setValue(bossTelegraph.x, 0.095, bossTelegraph.z);
            this._bossTelegraphRing.transform.localPosition = this._tmpV1;
            this._tmpV2.setValue(r, 1, r);
            this._bossTelegraphRing.transform.localScale = this._tmpV2;
            this._bossTelegraphMat.albedoColor = Scene3DHelper.hexColor('#F43F5E', 0.42 + bossTelegraph.prog * 0.52);
        } else {
            this._bossTelegraphRing.active = false;
        }

        // R26: Muzzle flash decay
        if (this._muzzleTimer > 0) {
            this._muzzleTimer -= dt;
            if (this._muzzleTimer <= 0) {
                this._muzzleFlash.active = false;
            } else {
                const s = (this._muzzleTimer / 0.085) * 0.65;
                this._tmpV1.setValue(s, s, s);
                this._muzzleFlash.transform.localScale = this._tmpV1;
            }
        }

        // R22: Solar Meteor Falling Miniature Sun & Impact Scorch
        for (let i = 0; i < this._meteors.length; i++) {
            const m = this._meteors[i];
            if (m.life <= 0) continue;
            m.life -= dt;
            if (m.life <= 0) {
                m.root.active = false;
                continue;
            }
            const t = 1 - m.life / m.maxLife; // 0 -> 1
            if (t < 0.36) {
                // Descending blazing Miniature Sun (Small Magic!)
                const dropProg = t / 0.36;
                const y = 14.5 * (1 - dropProg * dropProg) + 0.65;
                this._tmpV1.setValue(0, y, 0);
                m.sunOrb.transform.localPosition = this._tmpV1;
                const orbSc = 0.72 + dropProg * 0.58;
                this._tmpV2.setValue(orbSc, orbSc, orbSc);
                m.sunOrb.transform.localScale = this._tmpV2;
                m.sunOrb.active = true;
                m.beam.active = false;
                const ringSc = 1.4 + dropProg * 2.4;
                this._tmpV1.setValue(ringSc, 1, ringSc);
                m.impactRing.transform.localScale = this._tmpV1;
            } else {
                // Impact corona burst + scorch ember decal
                if (!m.scorchSpawned) {
                    m.scorchSpawned = true;
                    this.spawnScorchDecal(m.x, m.z, 4.1);
                }
                const burstT = (t - 0.36) / 0.64;
                m.sunOrb.active = burstT < 0.45;
                const sunBurstSc = 1.3 + burstT * 2.2;
                this._tmpV1.setValue(0, 0.7, 0);
                m.sunOrb.transform.localPosition = this._tmpV1;
                this._tmpV2.setValue(sunBurstSc, sunBurstSc * (1 - burstT * 0.5), sunBurstSc);
                m.sunOrb.transform.localScale = this._tmpV2;

                m.beam.active = true;
                const beamW = Math.max(0.05, (1 - burstT) * 1.45);
                this._tmpV1.setValue(beamW, 1, beamW);
                m.beam.transform.localScale = this._tmpV1;
                const ringSc = 3.8 + burstT * 3.4;
                this._tmpV2.setValue(ringSc, 1, ringSc);
                m.impactRing.transform.localScale = this._tmpV2;
            }
        }

        // R22: Ground Scorch Ember fadeout
        for (let i = 0; i < this._scorches.length; i++) {
            const sc = this._scorches[i];
            if (sc.life <= 0) continue;
            sc.life -= dt;
            if (sc.life <= 0) {
                sc.node.active = false;
                continue;
            }
            const a = Math.min(0.85, (sc.life / sc.maxLife) * 1.15);
            sc.mat.albedoColor = Scene3DHelper.hexColor('#FFFFFF', a);
        }

        // R23: 3D Flying Ice Shards
        for (let i = 0; i < this._iceShards.length; i++) {
            const sh = this._iceShards[i];
            if (sh.life <= 0) continue;
            sh.life -= dt;
            if (sh.life <= 0) {
                sh.node.active = false;
                continue;
            }
            sh.vy -= 13.5 * dt;
            const p = sh.node.transform.localPosition;
            this._tmpV1.setValue(p.x + sh.vx * dt, Math.max(0.12, p.y + sh.vy * dt), p.z + sh.vz * dt);
            sh.node.transform.localPosition = this._tmpV1;
            const r = sh.node.transform.localRotationEuler;
            this._tmpV2.setValue(r.x + sh.rx * dt, r.y + sh.ry * dt, r.z);
            sh.node.transform.localRotationEuler = this._tmpV2;
            const s = Math.max(0.05, sh.life / sh.maxLife);
            this._tmpV1.setValue(0.16 * s, 0.58 * s, 0.16 * s);
            sh.node.transform.localScale = this._tmpV1;
        }

        // R24: Air-Cleave / Flame Crescent Slash Arcs
        for (let i = 0; i < this._crescents.length; i++) {
            const cr = this._crescents[i];
            if (cr.life <= 0) continue;
            cr.life -= dt;
            if (cr.life <= 0) {
                cr.node.active = false;
                continue;
            }
            cr.radius += cr.speed * dt;
            const t = 1 - cr.life / cr.maxLife;
            const cx = Math.cos(cr.angle) * cr.radius;
            const cz = Math.sin(cr.angle) * cr.radius;
            this._tmpV1.setValue(cx, 0.95 + Math.sin(t * Math.PI) * 0.25, cz);
            cr.node.transform.localPosition = this._tmpV1;
            const yawDeg = (-cr.angle * 180) / Math.PI;
            this._tmpV2.setValue(0, yawDeg, 0);
            cr.node.transform.localRotationEuler = this._tmpV2;
            const sc = (2.1 + t * 2.2) * Math.max(0.15, 1 - t * 0.55);
            this._tmpV1.setValue(sc, 1, sc);
            cr.node.transform.localScale = this._tmpV1;
        }

        // R26/R27: Emit Comet Ribbon Trails behind Projectiles & Orbiting Orbs
        const trailInterval = this.qualityTier === 'high' ? 0.022 : this.qualityTier === 'medium' ? 0.04 : 0.075;
        this._trailSpawnAccum += dt;
        if (this._trailSpawnAccum >= trailInterval) {
            this._trailSpawnAccum = 0;
            const maxProjTrails = this.qualityTier === 'low' ? 6 : 16;
            for (let i = 0; i < Math.min(projectiles.length, maxProjTrails); i++) {
                const p = projectiles[i];
                this.spawnTrailDot(
                    p.x,
                    p.y,
                    p.z,
                    p.fromEnemy ? 'cyan' : p.isCrit ? 'gold' : 'violet',
                    p.isCrit ? 0.34 : 0.24
                );
            }
            for (let i = 0; i < orbs.length; i++) {
                const o = orbs[i];
                this.spawnTrailDot(o.x, 1.05, o.z, 'cyan', 0.32);
            }
        }
        for (let i = 0; i < this._trails.length; i++) {
            const tr = this._trails[i];
            if (tr.life <= 0) continue;
            tr.life -= dt;
            if (tr.life <= 0) {
                tr.node.active = false;
                continue;
            }
            const s = (tr.life / tr.maxLife) * tr.baseScale;
            this._tmpV1.setValue(s, s, s);
            tr.node.transform.localScale = this._tmpV1;
        }

        // R29: Crit Starbursts
        for (let i = 0; i < this._starbursts.length; i++) {
            const st = this._starbursts[i];
            if (st.life <= 0) continue;
            st.life -= dt;
            if (st.life <= 0) {
                st.root.active = false;
                continue;
            }
            const t = 1 - st.life / st.maxLife;
            const sc = st.scale * (t < 0.3 ? 0.5 + t * 3.0 : Math.max(0.05, 1.4 * (1 - (t - 0.3) / 0.7)));
            this._tmpV1.setValue(sc, sc, sc);
            st.root.transform.localScale = this._tmpV1;
        }

        // R30: Magnetized 3D Gold / Soul / Gem Parabolic Loot Arcs into Castle Keep!
        for (let i = 0; i < this._lootArcs.length; i++) {
            const l = this._lootArcs[i];
            if (l.life <= 0) continue;
            l.life -= dt;
            if (l.life <= 0) {
                l.node.active = false;
                continue;
            }
            const t = 1 - l.life / l.maxLife;
            const ease = t * t * (3 - 2 * t);
            const lx = l.sx * (1 - ease);
            const lz = l.sz * (1 - ease);
            const ly = 0.75 * (1 - ease) + 2.4 * ease + Math.sin(t * Math.PI) * l.peakY;
            this._tmpV1.setValue(lx, ly, lz);
            l.node.transform.localPosition = this._tmpV1;
            const sc = 0.24 * (1 - t * 0.45);
            this._tmpV2.setValue(sc, sc, sc);
            l.node.transform.localScale = this._tmpV2;
        }

        // R31: 4-Biome Floating Weather Motes
        const activeMotes = this.qualityTier === 'low' ? 10 : this.qualityTier === 'medium' ? 18 : this._weatherMotes.length;
        const snowMode = worldIndex === 2;
        for (let i = 0; i < this._weatherMotes.length; i++) {
            const wm = this._weatherMotes[i];
            if (i >= activeMotes) {
                wm.node.active = false;
                continue;
            }
            wm.node.active = true;
            wm.angle += wm.orbitSpd * dt;
            wm.y += (snowMode ? -wm.speedY * 1.2 : wm.speedY * 0.65) * dt;
            if (wm.y > 6.8) wm.y = 0.6;
            if (wm.y < 0.5) wm.y = 6.5;
            const bobR = wm.radius + Math.sin(time * 1.4 + wm.phase) * 0.45;
            this._tmpV1.setValue(Math.cos(wm.angle) * bobR, wm.y, Math.sin(wm.angle) * bobR);
            wm.node.transform.localPosition = this._tmpV1;
        }
    }

    public getEstimatedFps(): number {
        return Math.round(this._fpsSmooth);
    }
}
