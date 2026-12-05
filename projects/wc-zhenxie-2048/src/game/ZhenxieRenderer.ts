import { VerticalViewport } from '../framework/mvp/VerticalViewport';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import {
    BaguaGem,
    DaoSkillDef,
    DaoSkillId,
    describeGem,
    DynamicGate,
    GEM_RARITY_META,
    getSkillDef,
    getTierSpec,
    MAX_SQUAD_SLOTS,
    ShootableCore,
    SquadUnit,
    StageConfig,
    TAOIST_TIERS,
    ZhenxieMetaModel,
} from './ZhenxieModel';

export const VW = VerticalViewport.WIDTH;   // 720
export const VH = VerticalViewport.HEIGHT;  // 1280
export const HORIZON_Y = 235;
export const VIEW_DIST = 1180;
export const RUN_PLAYER_Y = 935;
export const WALL_Y = 890;
export const ROAD_HALF_BOT = 285;
export const ROAD_HALF_TOP = 96;

export interface RenderGatePair {
    z: number;
    left: DynamicGate;
    right: DynamicGate;
    triggered: boolean;
}

export interface RenderJiangshi {
    active: boolean;
    id: number;
    kind: 'normal' | 'cone' | 'runner' | 'elite';
    z: number;           // Used in runway phase
    x: number;           // Used directly in boss courtyard phase (or projected in run)
    y: number;
    laneX: number;       // [-1, 1]
    hp: number;
    maxHp: number;
    flashTimer: number;
    slowTimer: number;
    knockTimer: number;
    phaseOffset: number;
    dropCoreTier: number;
}

export interface RenderHazard {
    z: number;
    laneX: number;
    radius: number;
    hit: boolean;
}

export interface RenderChest {
    z: number;
    laneX: number;
    hp: number;
    maxHp: number;
    flashTimer: number;
    opened: boolean;
}

export interface RenderBoss {
    active: boolean;
    name: string;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    flashTimer: number;
    stunTimer: number;
    weakpointHp: number;
    weakpointMaxHp: number;
    weakpointActive: boolean;
    attackCharge: number; // 0..1 telegraph before boss slams wall
}

export interface PooledBullet {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    damage: number;
    pierceLeft: number;
    ricochetLeft: number;
    aoeRadius: number;
    frost: boolean;
    fire: boolean;
    isBeam: boolean;
    color: string;
    tier: number;
    life: number;
    radius: number;
}

export interface PooledParticle {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    life: number;
    maxLife: number;
    gravity: number;
}

export interface PooledFloatText {
    active: boolean;
    x: number;
    y: number;
    vy: number;
    text: string;
    color: string;
    size: number;
    life: number;
    maxLife: number;
}

export interface PooledLightning {
    active: boolean;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color: string;
    life: number;
    maxLife: number;
    seed: number;
}

export interface PooledFirePool {
    active: boolean;
    x: number;
    y: number;
    radius: number;
    dps: number;
    life: number;
    maxLife: number;
}

export interface NonBlockingBanner {
    text: string;
    subText: string;
    color: string;
    life: number;
    maxLife: number;
}

export type GamePhase = 'lobby' | 'run' | 'skill' | 'boss' | 'result';
export type LobbyTab = 'play' | 'gems' | 'codex';
export type QualityTier = 'high' | 'medium' | 'low';

export interface ZhenxieRenderState {
    phase: GamePhase;
    lobbyTab: LobbyTab;
    quality: QualityTier;
    time: number;
    stageCfg: StageConfig;
    meta: ZhenxieMetaModel;
    z: number;
    squadX: number;          // Interpolated virtual screen X of squad center
    squadY: number;          // Interpolated virtual screen Y of squad center
    units: readonly SquadUnit[];
    hasMergeablePair: boolean;
    previewChainForTier: (tier: number) => number;
    wallHp: number;
    wallMaxHp: number;
    gutsUsed: boolean;
    invulnTimer: number;
    rapidFireTimer: number;
    skillLevels: Partial<Record<DaoSkillId, number>>;
    skillChoices: readonly DaoSkillDef[];
    gates: readonly RenderGatePair[];
    cores: readonly ShootableCore[];
    chests: readonly RenderChest[];
    hazards: readonly RenderHazard[];
    enemies: readonly RenderJiangshi[];
    boss: RenderBoss;
    bullets: readonly PooledBullet[];
    particles: readonly PooledParticle[];
    floats: readonly PooledFloatText[];
    lightnings: readonly PooledLightning[];
    firePools: readonly PooledFirePool[];
    bellAngle: number;
    bellCount: number;
    edgeThreatLeft: number;
    edgeThreatRight: number;
    edgeThreatTop: number;
    banner: NonBlockingBanner | null;
    killsThisRun: number;
    mergesThisRun: number;
    highestTierRun: number;
    victory: boolean;
    rewardIngots: number;
    droppedGem: BaguaGem | null;
    cameraZoom: number;
    bossTransition: number;  // 0 = runway, 1 = full boss temple courtyard
}

export interface ScreenProj {
    x: number;
    y: number;
    scale: number;
    halfRoad: number;
}

export function projectRunway(dz: number, laneX: number): ScreenProj {
    const clamped = Math.max(-180, Math.min(VIEW_DIST, dz));
    const t = clamped / VIEW_DIST;
    const persp = Math.pow(1 - Math.max(0, t), 1.68);
    const y = HORIZON_Y + (RUN_PLAYER_Y - HORIZON_Y) * persp;
    const halfRoad = ROAD_HALF_TOP + (ROAD_HALF_BOT - ROAD_HALF_TOP) * persp;
    const scale = 0.28 + 0.72 * persp;
    return {
        x: VW * 0.5 + laneX * (halfRoad - 28 * scale),
        y,
        scale,
        halfRoad,
    };
}

/** Compute exact screen X coordinates for each unit in the 5-slot live horizontal squad. */
export function getUnitScreenX(squadCenterX: number, index: number, count: number, spacing = 64): number {
    if (count <= 1) return squadCenterX;
    // Arrange highest tier near center for visual hierarchy: [0]=center, [1]=left, [2]=right, [3]=farL, [4]=farR
    const offsets: number[] =
        count === 2
            ? [-spacing * 0.56, spacing * 0.56]
            : count === 3
                ? [0, -spacing * 1.02, spacing * 1.02]
                : count === 4
                    ? [-spacing * 0.52, spacing * 0.52, -spacing * 1.54, spacing * 1.54]
                    : [0, -spacing * 0.96, spacing * 0.96, -spacing * 1.92, spacing * 1.92];
    const off = offsets[index] ?? 0;
    return Math.max(66, Math.min(VW - 66, squadCenterX + off));
}

export class ZhenxieRenderer {
    public render(g: Laya.Graphics, s: ZhenxieRenderState): void {
        g.clear();

        // Subtle boss-kill / heavy-merge camera zoom punch
        const zoomed = Math.abs(s.cameraZoom - 1) > 0.002;
        if (zoomed) {
            g.save();
            const zc = s.cameraZoom;
            g.translate(VW * 0.5 * (1 - zc), VH * 0.48 * (1 - zc));
            g.scale(zc, zc);
        }

        // 1. Moonlit Ancient Chinese Sky + Full Moon + Drifting Sky Lanterns
        this._drawSkyAndMoon(g, s);

        // 2. Ancient Street Runway OR Temple Boss Courtyard
        if (s.phase === 'boss' || s.bossTransition > 0.5) {
            this._drawBossCourtyard(g, s);
        } else {
            this._drawRunwayStreet(g, s);
        }

        // 3. Ground Fire Pools (八卦烈火)
        this._drawFirePools(g, s);

        // 4. Runway Props (Hazards, Chests, Cores, Gates)
        if (s.phase !== 'boss') {
            this._drawHazards(g, s);
            this._drawChests(g, s);
            this._drawGates(g, s);
        }
        this._drawCores(g, s);

        // 5. Qing-Dynasty Chibi Jiangshi Horde + Boss
        this._drawEnemies(g, s);
        if (s.boss.active) {
            this._drawJiangshiBoss(g, s);
        }

        // 6. Fortress Wall (in Boss phase) & Taoist 2048 Squad + Orbiting Golden Bells
        if (s.phase === 'boss' || s.bossTransition > 0.5) {
            this._drawFortressWall(g, s);
        }
        this._drawTaoistSquad(g, s);

        // 7. Bullets, Lightning Bolts, Particles, Floating Damage Numbers
        this._drawBullets(g, s);
        this._drawLightnings(g, s);
        this._drawParticles(g, s);
        this._drawFloats(g, s);

        if (zoomed) {
            g.restore();
        }

        // 8. Directional Threat Vignette (Rule 5.1: edge arc glow instead of cheap full red flash)
        this._drawEdgeThreat(g, s);

        // 9. HUD & Non-Blocking Banners (during active play)
        if (s.phase === 'run' || s.phase === 'boss' || s.phase === 'skill') {
            this._drawGameplayHud(g, s);
            if (s.banner && s.banner.life > 0) {
                this._drawBanner(g, s.banner);
            }
        }

        // 10. Modal Overlays (Lobby / 3-Choice Talisman Cards / Result)
        if (s.phase === 'lobby') {
            this._drawLobbyOverlay(g, s);
        } else if (s.phase === 'skill') {
            this._drawSkillSelectOverlay(g, s);
        } else if (s.phase === 'result') {
            this._drawResultOverlay(g, s);
        }
    }

    // ==================== Environment: Moonlit Ancient Chinese Town ====================

    private _drawSkyAndMoon(g: Laya.Graphics, s: ZhenxieRenderState): void {
        g.drawRect(0, 0, VW, VH, '#0A1624');
        // Layered night-teal sky gradient
        g.drawRect(0, 0, VW, 310, s.stageCfg.skyTint);
        VfxDraw.withAlpha(g, 0.35, () => {
            g.drawRect(0, 120, VW, 190, '#1D4E68');
        });
        VfxDraw.withAlpha(g, 0.22, () => {
            g.drawRect(0, 190, VW, 110, '#2C6E85');
        });

        // Giant luminous full moon
        const mx = VW * 0.5;
        const my = 128;
        VfxDraw.drawGlowCircle(g, mx, my, 152, '#FDE68A', 0.42);
        g.drawCircle(mx, my, 86, '#FEF3C7');
        VfxDraw.withAlpha(g, 0.14, () => {
            g.drawCircle(mx - 24, my - 18, 22, '#D97706');
            g.drawCircle(mx + 30, my + 16, 16, '#D97706');
        });

        // Drifting warm Kongming sky lanterns (skipped in low quality)
        const lanternCount = s.quality === 'low' ? 3 : 7;
        for (let i = 0; i < lanternCount; i++) {
            const lx = ((i * 117 + s.time * (8 + (i % 3) * 4)) % (VW - 80)) + 40;
            const ly = 215 - ((i * 39 + s.time * (6 + (i % 2) * 3)) % 175);
            const r = 4.5 + (i % 3) * 1.8;
            VfxDraw.withAlpha(g, 0.35, () => {
                g.drawCircle(lx, ly, r * 2.4, '#FB923C');
            });
            g.drawRect(lx - r * 0.7, ly - r, r * 1.4, r * 1.9, '#FDBA74', '#EA580C', 1);
            g.drawCircle(lx, ly + r * 0.35, r * 0.45, '#FEF9C3');
        }

        // Distant silhouette tiled roofs
        g.drawPoly(0, 0, [0, 250, 0, 175, 115, 152, 165, 185, 225, 175, 225, 250], '#0E2033');
        g.drawPoly(0, 0, [VW, 250, VW, 172, VW - 110, 148, VW - 172, 184, VW - 228, 178, VW - 228, 250], '#0E2033');
    }

    private _drawRunwayStreet(g: Laya.Graphics, s: ZhenxieRenderState): void {
        const topL = VW * 0.5 - ROAD_HALF_TOP;
        const topR = VW * 0.5 + ROAD_HALF_TOP;
        const botL = VW * 0.5 - ROAD_HALF_BOT;
        const botR = VW * 0.5 + ROAD_HALF_BOT;

        // Flanking traditional Chinese eaves & dark courtyards
        g.drawPoly(0, 0, [0, HORIZON_Y, topL, HORIZON_Y, botL, VH, 0, VH], '#132436');
        g.drawPoly(0, 0, [topR, HORIZON_Y, VW, HORIZON_Y, VW, VH, botR, VH], '#132436');

        // Main bluestone avenue
        g.drawPoly(0, 0, [topL, HORIZON_Y, topR, HORIZON_Y, botR, VH, botL, VH], '#283C52');

        // Center moonlit lane sheen
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawPoly(
                0,
                0,
                [VW * 0.5 - 32, HORIZON_Y, VW * 0.5 + 32, HORIZON_Y, VW * 0.5 + 110, VH, VW * 0.5 - 110, VH],
                '#7DD3FC'
            );
        });

        // Scrolling cobblestone horizontal stripes + curb lanterns
        const step = 135;
        const baseOffset = s.z % step;
        const rows = Math.ceil(VIEW_DIST / step) + 1;
        for (let i = rows; i >= 0; i--) {
            const dz = i * step - baseOffset;
            if (dz < -120 || dz > VIEW_DIST) continue;
            const p = projectRunway(dz, 0);
            const leftX = VW * 0.5 - p.halfRoad;
            const rightX = VW * 0.5 + p.halfRoad;

            VfxDraw.withAlpha(g, 0.24 * p.scale, () => {
                g.drawLine(leftX, p.y, rightX, p.y, '#0F172A', Math.max(1, 2.5 * p.scale));
            });

            // Swaying red Chinese lanterns every 2 rows along both eaves
            const worldBand = Math.floor((s.z + dz) / step);
            if (worldBand % 2 === 0 && p.scale > 0.34) {
                const sway = Math.sin(s.time * 2.8 + worldBand) * 4 * p.scale;
                this._drawRedLantern(g, leftX - 24 * p.scale + sway, p.y - 34 * p.scale, p.scale, s.quality !== 'low');
                this._drawRedLantern(g, rightX + 24 * p.scale - sway, p.y - 34 * p.scale, p.scale, s.quality !== 'low');
            }
        }

        // Stone curb ledges & golden eaves trim lines
        g.drawLine(topL, HORIZON_Y, botL, VH, '#64748B', 7);
        g.drawLine(topR, HORIZON_Y, botR, VH, '#64748B', 7);
        g.drawLine(topL - 10, HORIZON_Y, botL - 22, VH, '#991B1B', 6);
        g.drawLine(topR + 10, HORIZON_Y, botR + 22, VH, '#991B1B', 6);

        // Subtle lane guide dividers
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawLine(VW * 0.5 - 32, HORIZON_Y, VW * 0.5 - 95, VH, '#BAE6FD', 2);
            g.drawLine(VW * 0.5 + 32, HORIZON_Y, VW * 0.5 + 95, VH, '#BAE6FD', 2);
        });
    }

    private _drawBossCourtyard(g: Laya.Graphics, s: ZhenxieRenderState): void {
        // Wide moonlit ancient temple courtyard (matching 07_国风志怪_古刹尸王与三选一.jpg)
        g.drawRect(0, HORIZON_Y, VW, VH - HORIZON_Y, '#22354A');
        // Side red temple pillars & tiled gallery roofs
        g.drawPoly(0, 0, [0, 150, 92, 230, 62, WALL_Y, 0, WALL_Y], '#18293A');
        g.drawPoly(0, 0, [VW, 150, VW - 92, 230, VW - 62, WALL_Y, VW, WALL_Y], '#18293A');
        g.drawLine(92, 230, 62, WALL_Y, '#B91C1C', 10);
        g.drawLine(VW - 92, 230, VW - 62, WALL_Y, '#B91C1C', 10);

        // Courtyard stone tile grid
        for (let row = 0; row < 8; row++) {
            const y = 260 + row * 78;
            VfxDraw.withAlpha(g, 0.22, () => {
                g.drawLine(64, y, VW - 64, y, '#0F172A', 2);
            });
        }
        for (let col = 1; col <= 4; col++) {
            const x = 64 + ((VW - 128) * col) / 5;
            VfxDraw.withAlpha(g, 0.15, () => {
                g.drawLine(x, 240, x, WALL_Y, '#0F172A', 2);
            });
        }

        // Temple courtyard glowing lanterns
        for (let i = 0; i < 3; i++) {
            const ly = 320 + i * 195;
            const lx = 76 - i * 8;
            const sway = Math.sin(s.time * 2.5 + i) * 3;
            this._drawRedLantern(g, lx + sway, ly, 0.9, s.quality !== 'low');
            this._drawRedLantern(g, VW - lx - sway, ly, 0.9, s.quality !== 'low');
        }
    }

    private _drawRedLantern(g: Laya.Graphics, x: number, y: number, scale: number, withGlow: boolean): void {
        const r = 16 * scale;
        if (withGlow) {
            VfxDraw.withAlpha(g, 0.26, () => {
                g.drawCircle(x, y, r * 2.2, '#F97316');
            });
        }
        g.drawCircle(x, y, r, '#DC2626', '#7F1D1D', Math.max(1, 2 * scale));
        VfxDraw.withAlpha(g, 0.65, () => {
            g.drawCircle(x, y, r * 0.52, '#FDBA74');
        });
        g.drawRect(x - r * 0.45, y - r * 1.1, r * 0.9, r * 0.28, '#FACC15');
        g.drawRect(x - r * 0.38, y + r * 0.86, r * 0.76, r * 0.24, '#FACC15');
        g.drawLine(x, y + r * 1.1, x, y + r * 1.75, '#F59E0B', Math.max(1, 2 * scale));
    }

    // ==================== Fortress Defense Wall (Boss Phase) ====================

    private _drawFortressWall(g: Laya.Graphics, s: ZhenxieRenderState): void {
        const y = WALL_Y;
        const hpRatio = Math.max(0, Math.min(1, s.wallHp / Math.max(1, s.wallMaxHp)));
        const lowHp = hpRatio <= 0.25;

        // Ornate Chinese stone & vermilion fortress parapet
        g.drawRect(0, y, VW, VH - y, '#172334');
        g.drawRect(0, y - 16, VW, 26, '#334155', '#0F172A', 3);
        g.drawRect(0, y + 10, VW, 118, '#7F1D1D', '#450A0A', 3);
        g.drawRect(0, y + 10, VW, 12, '#B45309');

        // Glowing Bagua medallions & bronze bells along the defense wall
        const sealXs = [95, 225, 495, 625];
        for (const sx of sealXs) {
            VfxDraw.drawGlowCircle(g, sx, y + 66, 28, '#FACC15', 0.32);
            g.drawCircle(sx, y + 66, 20, '#991B1B', '#FDE047', 2.5);
            g.drawCircle(sx, y + 66, 8, '#FDE047');
        }

        // Wall HP Bar ("镇妖墙 100%") right above the parapet
        const barColor = lowHp ? '#EF4444' : hpRatio < 0.55 ? '#F59E0B' : '#22C55E';
        VfxDraw.drawHpBar(g, VW * 0.5, y - 28, 320, 22, hpRatio, barColor, '#0F172A', '#FACC15');
        VfxDraw.drawText(
            g,
            `镇妖墙 ${Math.ceil(hpRatio * 100)}%${s.gutsUsed ? '' : ' · 金钟护体'}`,
            VW * 0.5,
            y - 40,
            'bold 17px PingFang SC',
            '#FFFFFF',
            '#090D16',
            2.5
        );
    }

    // ==================== Runway Interactive Objects ====================

    private _drawHazards(g: Laya.Graphics, s: ZhenxieRenderState): void {
        for (const h of s.hazards) {
            if (h.hit) continue;
            const dz = h.z - s.z;
            if (dz < -90 || dz > VIEW_DIST) continue;
            const p = projectRunway(dz, h.laneX);
            const r = h.radius * p.scale;

            // Spinning cursed saw-wheel / red ghost formation
            VfxDraw.withAlpha(g, 0.35, () => {
                g.drawCircle(p.x, p.y, r * 1.25, '#EF4444');
            });
            g.drawCircle(p.x, p.y, r, '#450A0A', '#F87171', Math.max(2, 3 * p.scale));
            const rot = s.time * 6.5;
            for (let k = 0; k < 6; k++) {
                const a = rot + (k * Math.PI) / 3;
                const x1 = p.x + Math.cos(a) * r * 0.35;
                const y1 = p.y + Math.sin(a) * r * 0.35;
                const x2 = p.x + Math.cos(a) * r * 1.18;
                const y2 = p.y + Math.sin(a) * r * 1.18;
                g.drawLine(x1, y1, x2, y2, '#FCA5A5', Math.max(2, 4 * p.scale));
            }
            if (p.scale > 0.48) {
                VfxDraw.drawText(g, '煞阵', p.x, p.y - 9 * p.scale, `bold ${Math.round(16 * p.scale)}px PingFang SC`, '#FEE2E2', '#450A0A', 2);
            }
        }
    }

    private _drawChests(g: Laya.Graphics, s: ZhenxieRenderState): void {
        for (const c of s.chests) {
            if (c.opened) continue;
            const dz = c.z - s.z;
            if (dz < -90 || dz > VIEW_DIST) continue;
            const p = projectRunway(dz, c.laneX);
            const w = 74 * p.scale;
            const h = 56 * p.scale;
            const bob = Math.sin(s.time * 5) * 4 * p.scale;

            VfxDraw.drawGlowCircle(g, p.x, p.y + bob, 56 * p.scale, '#FACC15', 0.42);
            const bodyCol = c.flashTimer > 0 ? '#FFFFFF' : '#B91C1C';
            g.drawRect(p.x - w * 0.5, p.y - h * 0.5 + bob, w, h, bodyCol, '#FDE047', Math.max(2, 3.5 * p.scale));
            g.drawRect(p.x - w * 0.52, p.y - h * 0.58 + bob, w * 1.04, h * 0.34, '#D97706', '#FEF08A', Math.max(1.5, 2.5 * p.scale));
            g.drawCircle(p.x, p.y - h * 0.08 + bob, 9 * p.scale, '#FEF08A', '#78350F', 2);

            if (p.scale > 0.35) {
                VfxDraw.drawHpBar(g, p.x, p.y - h * 0.82 + bob, w * 1.1, Math.max(6, 9 * p.scale), c.hp / Math.max(1, c.maxHp), '#FACC15');
                VfxDraw.drawText(
                    g,
                    '道法宝箱',
                    p.x,
                    p.y - h * 1.25 + bob,
                    `bold ${Math.max(12, Math.round(18 * p.scale))}px PingFang SC`,
                    '#FEF08A',
                    '#451A03',
                    2.5
                );
            }
        }
    }

    private _drawGates(g: Laya.Graphics, s: ZhenxieRenderState): void {
        for (const pair of s.gates) {
            if (pair.triggered) continue;
            const dz = pair.z - s.z;
            if (dz < -90 || dz > VIEW_DIST) continue;
            const pL = projectRunway(dz, -0.52);
            const pR = projectRunway(dz, 0.52);
            this._drawSingleGate(g, pair.left, pL, s.time);
            this._drawSingleGate(g, pair.right, pR, s.time);
        }
    }

    private _drawSingleGate(g: Laya.Graphics, gate: DynamicGate, p: ScreenProj, time: number): void {
        const gw = p.halfRoad * 0.92;
        const gh = 114 * p.scale;
        const x = p.x - gw * 0.5;
        const y = p.y - gh;

        const flipProgress = gate.isRed ? 1 - gate.flipHp / Math.max(1, gate.flipMaxHp) : 1;
        const frameCol = gate.isRed ? '#DC2626' : '#06B6D4';
        const pillarCol = gate.isRed ? '#991B1B' : '#0E7490';
        const panelCol = gate.flashTimer > 0 ? '#FFFFFF' : gate.isRed ? '#EF4444' : '#22D3EE';

        // Translucent energy curtain
        VfxDraw.withAlpha(g, gate.flashTimer > 0 ? 0.72 : 0.42, () => {
            g.drawRect(x + 4, y + 8, gw - 8, gh - 8, panelCol);
        });

        // Visual flip progress! Red gate turning electric cyan from the right/bottom as bullets hit it!
        if (gate.isRed && flipProgress > 0.04) {
            const cw = (gw - 8) * flipProgress;
            VfxDraw.withAlpha(g, 0.58, () => {
                g.drawRect(x + 4, y + 8, cw, gh - 8, '#38BDF8');
            });
            if (p.scale > 0.4) {
                VfxDraw.drawLightning(
                    g,
                    x + 4 + cw,
                    y + 10,
                    x + 4 + cw,
                    y + gh - 6,
                    '#38BDF8',
                    '#FFFFFF',
                    5,
                    8 * p.scale,
                    Math.floor(time * 24),
                    Math.max(1.5, 2.5 * p.scale)
                );
            }
        }

        // Traditional Chinese Archway Pillars + Top Beam
        const pw = Math.max(5, 11 * p.scale);
        g.drawRect(x, y, pw, gh, pillarCol, '#FDE047', Math.max(1, 1.5 * p.scale));
        g.drawRect(x + gw - pw, y, pw, gh, pillarCol, '#FDE047', Math.max(1, 1.5 * p.scale));
        g.drawRect(x - 6 * p.scale, y - 6 * p.scale, gw + 12 * p.scale, Math.max(7, 14 * p.scale), frameCol, '#FDE047', Math.max(1.5, 2 * p.scale));

        if (p.scale > 0.34) {
            VfxDraw.drawText(
                g,
                gate.label,
                p.x,
                y + gh * 0.25,
                `bold ${Math.max(16, Math.round(36 * p.scale))}px PingFang SC`,
                '#FFFFFF',
                gate.isRed ? '#450A0A' : '#083344',
                3.5
            );
            VfxDraw.drawText(
                g,
                gate.isRed ? `射破翻吉 ${Math.ceil(flipProgress * 100)}%` : gate.subLabel,
                p.x,
                y + gh * 0.67,
                `bold ${Math.max(11, Math.round(16 * p.scale))}px PingFang SC`,
                gate.isRed ? '#FEF08A' : '#ECFEFF',
                '#090D16',
                2
            );
        }
    }

    private _drawCores(g: Laya.Graphics, s: ZhenxieRenderState): void {
        for (const c of s.cores) {
            if (c.collected) continue;
            let cx: number;
            let cy: number;
            let sc: number;

            if (s.phase === 'boss') {
                cx = VW * 0.5 + c.laneX * 260;
                cy = c.z; // In boss phase, c.z holds courtyard Y directly!
                sc = 1.0;
            } else {
                const dz = c.z - s.z;
                if (dz < -80 || dz > VIEW_DIST) continue;
                const p = projectRunway(dz, c.laneX);
                cx = p.x;
                cy = p.y;
                sc = p.scale;
            }

            const spec = getTierSpec(c.tier);
            const size = 54 * sc;
            const hop = Math.abs(Math.sin(s.time * 4.5 + c.id)) * 7 * sc + (c.bounceT > 0 ? Math.sin(c.bounceT * Math.PI) * 34 * sc : 0);
            const chainPredict = s.previewChainForTier(c.tier);

            // Radiant golden magnetic highlight whenever picking this core triggers a 2048 MERGE!
            if (chainPredict > 0) {
                const pulse = 1 + Math.sin(s.time * 10) * 0.14;
                VfxDraw.drawGlowCircle(g, cx, cy - hop, size * 0.95 * pulse, '#FDE047', 0.58);
                // Magnetic energy tether toward squad when close!
                if (Math.abs(cy - s.squadY) < 260) {
                    VfxDraw.drawLightning(
                        g,
                        cx,
                        cy - hop,
                        s.squadX,
                        s.squadY,
                        '#FACC15',
                        '#FEF9C3',
                        5,
                        10,
                        Math.floor(s.time * 20) + c.id,
                        2.6
                    );
                }
            } else {
                VfxDraw.drawGlowCircle(g, cx, cy - hop, size * 0.65, spec.glowColor, 0.28);
            }

            // Bagua glowing 2048 Spirit Core Cube
            const fillCol = c.flashTimer > 0 ? '#FFFFFF' : spec.robeColor;
            g.drawRect(
                cx - size * 0.5,
                cy - size * 0.5 - hop,
                size,
                size,
                fillCol,
                chainPredict > 0 ? '#FEF08A' : spec.trimColor,
                Math.max(2, (chainPredict > 0 ? 4 : 2.8) * sc)
            );

            // Charge progress bar along bottom edge (shows shoot-to-double progress!)
            const chargeRatio = Math.max(0, Math.min(1, c.charge / Math.max(1, c.chargeNeeded)));
            if (chargeRatio > 0.02) {
                g.drawRect(cx - size * 0.44, cy + size * 0.34 - hop, size * 0.88 * chargeRatio, Math.max(4, 6 * sc), '#FEF08A');
            }

            VfxDraw.drawText(
                g,
                `${c.tier}`,
                cx,
                cy - size * 0.28 - hop,
                `bold ${Math.max(14, Math.round((c.tier >= 100 ? 22 : 27) * sc))}px PingFang SC`,
                '#FFFFFF',
                '#0A0D14',
                3
            );

            if (chainPredict > 0 && sc > 0.42) {
                VfxDraw.drawText(
                    g,
                    chainPredict >= 2 ? `连爆×${chainPredict}!` : '可合体!',
                    cx,
                    cy - size * 0.96 - hop,
                    `bold ${Math.max(12, Math.round(17 * sc))}px PingFang SC`,
                    '#FEF08A',
                    '#451A03',
                    2.5
                );
            }
        }
    }

    // ==================== Qing-Dynasty Chibi Jiangshi Horde & Boss ====================

    private _drawEnemies(g: Laya.Graphics, s: ZhenxieRenderState): void {
        for (const e of s.enemies) {
            if (!e.active) continue;
            let x: number;
            let y: number;
            let sc: number;
            if (s.phase === 'boss') {
                x = e.x;
                y = e.y;
                sc = 0.82 + Math.max(0, Math.min(1, (y - 280) / 600)) * 0.32;
            } else {
                const dz = e.z - s.z;
                if (dz < -80 || dz > VIEW_DIST) continue;
                const p = projectRunway(dz, e.laneX);
                x = p.x;
                y = p.y;
                sc = p.scale;
            }
            this._drawSingleJiangshi(g, e, x, y, sc, s.time);
        }
    }

    private _drawSingleJiangshi(
        g: Laya.Graphics,
        e: RenderJiangshi,
        x: number,
        y: number,
        sc: number,
        time: number
    ): void {
        const isElite = e.kind === 'elite';
        const isRunner = e.kind === 'runner';
        const isCone = e.kind === 'cone';
        const mult = isElite ? 1.48 : isCone ? 1.12 : 1.0;
        const s = sc * mult;
        const hop = Math.abs(Math.sin(time * (isRunner ? 11 : 7) + e.phaseOffset)) * 12 * s;
        const knockY = e.knockTimer > 0 ? -12 * s : 0;
        const cy = y - hop + knockY;

        // Ground shadow
        VfxDraw.withAlpha(g, 0.32, () => {
            g.drawCircle(x, y + 6 * s, 20 * s, '#020617');
        });

        // Frost slow crystal ring
        if (e.slowTimer > 0) {
            VfxDraw.withAlpha(g, 0.45, () => {
                g.drawCircle(x, cy - 12 * s, 28 * s, '#38BDF8');
            });
        }

        const hitWhite = e.flashTimer > 0;
        const robeCol = hitWhite ? '#FFFFFF' : isElite ? '#6B21A8' : isRunner ? '#B91C1C' : '#1E3A5F';
        const skinCol = hitWhite ? '#FFFFFF' : e.slowTimer > 0 ? '#7DD3FC' : '#94A3B8';

        // Traditional Qing official robe body
        g.drawRect(x - 16 * s, cy - 26 * s, 32 * s, 28 * s, robeCol, '#0F172A', Math.max(1.5, 2.4 * s));
        g.drawRect(x - 8 * s, cy - 22 * s, 16 * s, 13 * s, hitWhite ? '#FFFFFF' : '#F59E0B', '#0F172A', 1);

        // Stiff outstretched Jiangshi arms
        g.drawRect(x - 26 * s, cy - 22 * s, 12 * s, 7 * s, robeCol, '#0F172A', 1.5);
        g.drawRect(x + 14 * s, cy - 22 * s, 12 * s, 7 * s, robeCol, '#0F172A', 1.5);

        // Chibi head
        g.drawCircle(x, cy - 40 * s, 17 * s, skinCol, '#0F172A', Math.max(1.5, 2.4 * s));
        // Glowing eyes
        g.drawCircle(x - 6 * s, cy - 39 * s, 2.6 * s, isElite ? '#F43F5E' : '#FDE047');
        g.drawCircle(x + 6 * s, cy - 39 * s, 2.6 * s, isElite ? '#F43F5E' : '#FDE047');

        // Qing official hat (with red tassel) OR copper helmet for cone/elite
        g.drawRect(x - 20 * s, cy - 55 * s, 40 * s, 7 * s, '#1E1B4B', '#0F172A', 1.5);
        g.drawCircle(x, cy - 58 * s, 12 * s, isElite ? '#9333EA' : '#312E81', '#FACC15', 1.5);
        g.drawCircle(x, cy - 68 * s, 4.5 * s, '#EF4444');

        // Iconic fluttering yellow forehead paper talisman!
        const flutter = Math.sin(time * 9 + e.phaseOffset) * 2.5 * s;
        g.drawRect(x - 4 * s + flutter, cy - 52 * s, 8 * s, 15 * s, '#FDE047', '#B45309', 1.2);
        g.drawLine(x + flutter, cy - 49 * s, x + flutter, cy - 40 * s, '#DC2626', Math.max(1, 1.5 * s));

        // HP bar (when damaged or elite/cone)
        if (e.hp < e.maxHp || isElite || isCone) {
            VfxDraw.drawHpBar(g, x, cy - 77 * s, 42 * s, Math.max(5, 7 * s), e.hp / Math.max(1, e.maxHp), isElite ? '#C084FC' : '#EF4444');
        }

        // Targeted Core Drop Tag on Elite Jiangshi!
        if (e.dropCoreTier > 0 && s > 0.45) {
            VfxDraw.drawText(
                g,
                `掉 ${e.dropCoreTier}`,
                x,
                cy - 98 * s,
                `bold ${Math.max(12, Math.round(16 * s))}px PingFang SC`,
                '#FEF08A',
                '#451A03',
                2.5
            );
        }
    }

    private _drawJiangshiBoss(g: Laya.Graphics, s: ZhenxieRenderState): void {
        const b = s.boss;
        const bx = b.x;
        const by = b.y + Math.sin(s.time * 3.4) * 6;
        const hitW = b.flashTimer > 0;

        // Billowing dark-purple ghost flame aura
        VfxDraw.drawGlowCircle(g, bx, by - 10, 125, '#9333EA', 0.42);
        for (let k = 0; k < 5; k++) {
            const ang = (k - 2) * 0.42 + Math.sin(s.time * 4 + k) * 0.08;
            const fx = bx + Math.sin(ang) * 86;
            const fy = by - 35 - Math.abs(Math.cos(ang)) * 38;
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawCircle(fx, fy, 26 + Math.sin(s.time * 7 + k) * 5, '#7E22CE');
            });
        }

        // Boss Attack Slam Telegraph Ring
        if (b.attackCharge > 0.2) {
            VfxDraw.withAlpha(g, 0.35 + b.attackCharge * 0.4, () => {
                g.drawCircle(bx, by + 65, 50 + b.attackCharge * 55, '#EF4444');
            });
        }

        // Giant Purple-Gold Qing Imperial Armor Torso
        const armor = hitW ? '#FFFFFF' : '#4C1D95';
        const gold = '#FACC15';
        g.drawRect(bx - 74, by - 46, 148, 108, armor, gold, 4);
        // Ornate shoulder pauldrons
        g.drawCircle(bx - 78, by - 28, 30, hitW ? '#FFFFFF' : '#6B21A8', gold, 3.5);
        g.drawCircle(bx + 78, by - 28, 30, hitW ? '#FFFFFF' : '#6B21A8', gold, 3.5);
        // Clawed hands
        g.drawCircle(bx - 96, by + 26, 20, '#94A3B8', '#0F172A', 3);
        g.drawCircle(bx + 96, by + 26, 20, '#94A3B8', '#0F172A', 3);

        // Head & Royal Qing Crown Hat
        g.drawCircle(bx, by - 82, 46, hitW ? '#FFFFFF' : '#A8B5C8', '#0F172A', 3.5);
        g.drawCircle(bx - 16, by - 82, 7, '#F43F5E');
        g.drawCircle(bx + 16, by - 82, 7, '#F43F5E');
        g.drawRect(bx - 56, by - 122, 112, 16, '#1E1B4B', gold, 3);
        g.drawPoly(0, 0, [bx - 42, by - 122, bx + 42, by - 122, bx + 26, by - 154, bx - 26, by - 154], '#581C87', gold, 3);
        g.drawCircle(bx, by - 158, 10, '#EF4444', gold, 2);
        // Forehead Imperial Talisman
        g.drawRect(bx - 10, by - 116, 20, 36, '#FDE047', '#B45309', 2);
        g.drawLine(bx, by - 110, bx, by - 86, '#DC2626', 3);

        // Chest Weak-Point Bagua Seal (cracks & drops a huge matching 2048 Core!)
        if (b.weakpointActive) {
            const wpPulse = 1 + Math.sin(s.time * 12) * 0.14;
            VfxDraw.drawGlowCircle(g, bx, by + 6, 40 * wpPulse, '#FACC15', 0.65);
            g.drawCircle(bx, by + 6, 26, '#D97706', '#FEF08A', 3.5);
            VfxDraw.drawText(
                g,
                `${Math.min(512, Math.max(16, s.units[0]?.tier ?? 32))}`,
                bx,
                by - 6,
                'bold 20px PingFang SC',
                '#FFFFFF',
                '#451A03',
                3
            );
            VfxDraw.drawHpBar(g, bx, by + 44, 86, 8, b.weakpointHp / Math.max(1, b.weakpointMaxHp), '#FDE047');
        }

        if (b.stunTimer > 0) {
            VfxDraw.drawText(g, '破印眩晕!', bx, by - 178, 'bold 22px PingFang SC', '#FEF08A', '#451A03', 3);
        }

        // Boss Top HP Bar
        VfxDraw.drawHpBar(g, VW * 0.5, 114, 460, 24, b.hp / Math.max(1, b.maxHp), '#EF4444', '#1E1B4B', '#FACC15');
        VfxDraw.drawText(
            g,
            `${b.name}  ${Math.ceil(b.hp)}`,
            VW * 0.5,
            82,
            'bold 22px PingFang SC',
            '#FEF08A',
            '#450A0A',
            3
        );
    }

    // ==================== Chibi Maoshan Taoist 2048 Squad ====================

    private _drawTaoistSquad(g: Laya.Graphics, s: ZhenxieRenderState): void {
        // Orbiting Demon-Subduing Golden Bells (镇魔金钟)
        if (s.bellCount > 0) {
            for (let i = 0; i < s.bellCount; i++) {
                const ang = s.bellAngle + (i * Math.PI * 2) / s.bellCount;
                const bx = s.squadX + Math.cos(ang) * 98;
                const by = s.squadY - 12 + Math.sin(ang) * 48;
                VfxDraw.drawGlowCircle(g, bx, by, 22, '#FACC15', 0.45);
                g.drawPoly(0, 0, [bx - 12, by + 10, bx + 12, by + 10, bx + 8, by - 12, bx - 8, by - 12], '#F59E0B', '#FEF08A', 2);
                g.drawCircle(bx, by + 10, 5, '#FEF08A');
            }
        }

        const count = s.units.length;
        const spacing = s.phase === 'boss' ? 84 : 66;
        // Draw outer units first, highest-tier center unit last for heroic overlap
        for (let i = count - 1; i >= 0; i--) {
            const u = s.units[i];
            const ux = getUnitScreenX(s.squadX, i, count, spacing);
            const uy = s.squadY + (i === 0 ? 0 : 12);
            this._drawSingleTaoist(g, u, ux, uy, s.time, s.invulnTimer > 0, s.rapidFireTimer > 0);
        }
    }

    private _drawSingleTaoist(
        g: Laya.Graphics,
        u: SquadUnit,
        x: number,
        y: number,
        time: number,
        invuln: boolean,
        rapid: boolean
    ): void {
        if (invuln && Math.floor(time * 18) % 2 === 0) return;
        const spec = getTierSpec(u.tier);
        const isHigh = u.tier >= 64;
        const isDivine = u.tier >= 256;
        const sx = 2 - u.squash;
        const sy = u.squash;
        const bob = Math.sin(time * 9 + u.id) * 3;
        const cy = y + bob;

        // Ground shadow & Radiant Aura
        VfxDraw.withAlpha(g, 0.35, () => {
            g.drawCircle(x, y + 26, 26 * sx, '#020617');
        });
        if (isHigh || rapid) {
            VfxDraw.drawGlowCircle(g, x, cy - 8, (isDivine ? 58 : 44) * sx, rapid ? '#38BDF8' : spec.glowColor, 0.46);
        }

        // Golden Bagua Dharma Wheel behind >= 256 Divine Taoists!
        if (isDivine) {
            const rot = time * 2.2;
            g.drawCircle(x, cy - 26, 40, undefined, '#FDE047', 3.5);
            for (let k = 0; k < 8; k++) {
                const a = rot + (k * Math.PI) / 4;
                g.drawLine(x + Math.cos(a) * 32, cy - 26 + Math.sin(a) * 32, x + Math.cos(a) * 44, cy - 26 + Math.sin(a) * 44, '#FEF08A', 2.5);
            }
        }

        // Flowing Daoist Robe Body (back-view chasing forward like concept art 06!)
        g.drawPoly(
            0,
            0,
            [
                x - 23 * sx, cy + 20 * sy,
                x + 23 * sx, cy + 20 * sy,
                x + 17 * sx, cy - 18 * sy,
                x - 17 * sx, cy - 18 * sy,
            ],
            spec.robeColor,
            '#14110F',
            2.8
        );
        // Gold/trim robe sash
        g.drawRect(x - 17 * sx, cy - 2 * sy, 34 * sx, 6 * sy, spec.trimColor, '#14110F', 1.4);

        // Raised Peach-Wood Sword / Glowing Talisman Fan on right hand
        g.drawLine(x + 18 * sx, cy - 10, x + 28 * sx, cy - 42, '#F59E0B', 4.5);
        g.drawLine(x + 20 * sx, cy - 14, x + 28 * sx, cy - 42, '#FEF08A', 2);

        // Chibi Head + Dark Hair + Golden Taoist Topknot Crown
        g.drawCircle(x, cy - 30 * sy, 18 * sx, '#1E1B18', '#0A0D14', 2.4);
        g.drawCircle(x, cy - 49 * sy, 7.5 * sx, '#FACC15', '#78350F', 2);
        // Fluttering red headband ribbons
        const rib = Math.sin(time * 12 + u.id) * 5;
        g.drawLine(x + 6, cy - 42, x + 20 + rib, cy - 26, '#EF4444', 3.5);

        // Glowing Bagua Back Medallion with crisp 2048 Tier Number!
        const badgeR = u.tier >= 100 ? 19 : 17;
        g.drawCircle(x, cy + 2, badgeR, '#14110F', '#FDE047', 2.8);
        VfxDraw.drawText(
            g,
            `${u.tier}`,
            x,
            cy - (u.tier >= 100 ? 9 : 11),
            `bold ${u.tier >= 1000 ? 13 : u.tier >= 100 ? 15 : 19}px PingFang SC`,
            '#FEF08A',
            '#0A0D14',
            2
        );

        // Split lock countdown ring (shows twins can be snapped back together!)
        if (u.splitLock > 0) {
            VfxDraw.drawText(g, '分裂', x, cy + 24, 'bold 12px PingFang SC', '#67E8F9', '#083344', 2);
        }
    }

    // ==================== Combat VFX Pools ====================

    private _drawFirePools(g: Laya.Graphics, s: ZhenxieRenderState): void {
        for (const fp of s.firePools) {
            if (!fp.active) continue;
            const alpha = Math.min(1, fp.life / 0.45) * 0.55;
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawCircle(fp.x, fp.y, fp.radius, '#EA580C');
            });
            VfxDraw.withAlpha(g, alpha * 0.9, () => {
                g.drawCircle(fp.x, fp.y, fp.radius * 0.64, '#FACC15');
            });
            g.drawCircle(fp.x, fp.y, fp.radius * 0.92, undefined, '#FEF08A', 2);
        }
    }

    private _drawBullets(g: Laya.Graphics, s: ZhenxieRenderState): void {
        for (const b of s.bullets) {
            if (!b.active) continue;
            if (b.isBeam) {
                VfxDraw.withAlpha(g, 0.4, () => {
                    g.drawLine(b.x, b.y + 26, b.x, b.y - 26, b.color, b.radius * 2.2);
                });
                g.drawLine(b.x, b.y + 24, b.x, b.y - 24, '#FFFFFF', Math.max(3, b.radius * 0.95));
            } else if (b.frost) {
                g.drawPoly(0, 0, [b.x, b.y - 14, b.x + 8, b.y, b.x, b.y + 12, b.x - 8, b.y], '#38BDF8', '#E0F2FE', 1.8);
            } else if (b.fire) {
                VfxDraw.drawGlowCircle(g, b.x, b.y, b.radius * 1.9, '#F97316', 0.5);
                g.drawCircle(b.x, b.y, b.radius, '#FEF08A', '#EA580C', 2);
            } else {
                // Iconic Red/Gold Paper Talisman or Bronze Coin Shot!
                g.drawRect(b.x - 4.5, b.y - 10, 9, 20, b.color, '#7C2D12', 1.5);
                g.drawLine(b.x, b.y - 6, b.x, b.y + 6, '#FEF08A', 1.6);
            }
        }
    }

    private _drawLightnings(g: Laya.Graphics, s: ZhenxieRenderState): void {
        for (const l of s.lightnings) {
            if (!l.active) continue;
            const a = Math.max(0, l.life / Math.max(0.01, l.maxLife));
            VfxDraw.withAlpha(g, a, () => {
                VfxDraw.drawLightning(g, l.x1, l.y1, l.x2, l.y2, l.color, '#FFFFFF', 7, 18, l.seed, 4.2);
            });
        }
    }

    private _drawParticles(g: Laya.Graphics, s: ZhenxieRenderState): void {
        for (const pt of s.particles) {
            if (!pt.active) continue;
            const a = Math.max(0, pt.life / Math.max(0.01, pt.maxLife));
            VfxDraw.withAlpha(g, a, () => {
                g.drawCircle(pt.x, pt.y, pt.size * (0.4 + 0.6 * a), pt.color);
            });
        }
    }

    private _drawFloats(g: Laya.Graphics, s: ZhenxieRenderState): void {
        for (const fl of s.floats) {
            if (!fl.active) continue;
            const a = Math.min(1, (fl.life / Math.max(0.01, fl.maxLife)) * 1.6);
            VfxDraw.withAlpha(g, a, () => {
                VfxDraw.drawText(g, fl.text, fl.x, fl.y, `bold ${fl.size}px PingFang SC`, fl.color, '#090D16', 3);
            });
        }
    }

    // ==================== Rule 5.1 Edge Directional Threat Vignette ====================

    private _drawEdgeThreat(g: Laya.Graphics, s: ZhenxieRenderState): void {
        const hpRatio = s.wallHp / Math.max(1, s.wallMaxHp);
        const lowPulse = hpRatio <= 0.25 ? 0.16 + Math.sin(s.time * 7) * 0.08 : 0;

        if (s.edgeThreatLeft > 0.01 || lowPulse > 0) {
            VfxDraw.withAlpha(g, Math.min(0.45, s.edgeThreatLeft * 0.45 + lowPulse), () => {
                g.drawRect(0, 0, 26, VH, '#EF4444');
            });
        }
        if (s.edgeThreatRight > 0.01 || lowPulse > 0) {
            VfxDraw.withAlpha(g, Math.min(0.45, s.edgeThreatRight * 0.45 + lowPulse), () => {
                g.drawRect(VW - 26, 0, 26, VH, '#EF4444');
            });
        }
        if (s.edgeThreatTop > 0.01) {
            VfxDraw.withAlpha(g, Math.min(0.42, s.edgeThreatTop * 0.42), () => {
                g.drawRect(0, 0, VW, 28, '#F97316');
            });
        }
    }

    // ==================== Gameplay HUD & Tactile 2048 Controls ====================

    private _drawGameplayHud(g: Laya.Graphics, s: ZhenxieRenderState): void {
        // Top-Left Stage Plaque ("第N关")
        g.drawRect(18, 22, 168, 46, '#7F1D1D', '#FACC15', 2.5);
        VfxDraw.drawText(g, `第${s.stageCfg.stage}关 · ${s.stageCfg.name.slice(0, 4)}`, 102, 34, 'bold 18px PingFang SC', '#FEF08A', '#450A0A', 2.5);

        // Top-Center Runway Progress Bar (or Boss Alert)
        if (s.phase === 'run' || s.phase === 'skill') {
            const prog = Math.max(0, Math.min(1, s.z / Math.max(1, s.stageCfg.trackLength)));
            VfxDraw.drawHpBar(g, VW * 0.5, 45, 224, 18, prog, '#FACC15', '#1E293B', '#FDE047');
            g.drawCircle(VW * 0.5 + 116, 45, 16, '#581C87', '#FACC15', 2);
            VfxDraw.drawText(g, '王', VW * 0.5 + 116, 36, 'bold 15px PingFang SC', '#FEF08A', '#090D16', 2);
        }

        // Top-Right Gold Ingots + Sound Toggle
        g.drawRect(VW - 190, 22, 122, 46, '#1E293B', '#FACC15', 2);
        VfxDraw.drawText(g, `元宝 ${s.meta.data.ingots}`, VW - 129, 34, 'bold 18px PingFang SC', '#FDE047', '#090D16', 2);

        g.drawRect(VW - 60, 22, 44, 46, '#1E293B', '#64748B', 2);
        VfxDraw.drawText(g, s.meta.data.muted ? '静' : '音', VW - 38, 34, 'bold 18px PingFang SC', s.meta.data.muted ? '#94A3B8' : '#38BDF8', '#090D16', 2);

        // Owned Roguelike Skill Mini-Strip under Top-Left
        const ownedIds = (Object.keys(s.skillLevels) as DaoSkillId[]).filter((k) => (s.skillLevels[k] ?? 0) > 0);
        for (let i = 0; i < Math.min(5, ownedIds.length); i++) {
            const sk = getSkillDef(ownedIds[i]);
            const lv = s.skillLevels[sk.id] ?? 1;
            const bx = 22 + i * 96;
            g.drawRect(bx, 76, 90, 26, sk.bgColor, sk.borderColor, 1.8);
            VfxDraw.drawText(g, `${sk.name.slice(0, 2)}Lv${lv}`, bx + 45, 81, 'bold 13px PingFang SC', '#FFFFFF', '#090D16', 1.8);
        }

        // Bottom Live 5-Slot 2048 Queue Bar + Split / Merge Tactile Buttons
        const barY = VH - 148;
        VfxDraw.withAlpha(g, 0.86, () => {
            g.drawRect(18, barY, VW - 36, 132, '#0B1626', '#475569', 2);
        });

        // 5 Squad Slots Indicator (left-to-right clear 2048 queue readability!)
        VfxDraw.drawText(
            g,
            `2048 阵型槽 (${s.units.length}/${MAX_SQUAD_SLOTS}) · 最高 ${s.units[0]?.tier ?? 2} 阶`,
            VW * 0.5,
            barY + 8,
            'bold 16px PingFang SC',
            '#BAE6FD',
            '#090D16',
            2
        );

        const slotW = 76;
        const slotGap = 10;
        const startSlotX = 34;
        for (let i = 0; i < MAX_SQUAD_SLOTS; i++) {
            const sx = startSlotX + i * (slotW + slotGap);
            const sy = barY + 34;
            const u = s.units[i];
            if (u) {
                const sp = getTierSpec(u.tier);
                g.drawRect(sx, sy, slotW, 44, sp.robeColor, '#FEF08A', 2.2);
                VfxDraw.drawText(g, `${u.tier}`, sx + slotW * 0.5, sy + 9, 'bold 22px PingFang SC', '#FFFFFF', '#090D16', 2.5);
            } else {
                g.drawRect(sx, sy, slotW, 44, '#152235', '#334155', 1.8);
                VfxDraw.drawText(g, '空', sx + slotW * 0.5, sy + 12, 'bold 16px PingFang SC', '#475569', 'transparent', 0);
            }
        }

        // Tactile Split & Merge Buttons on the right side of bottom panel
        const canSplit = s.units.length < MAX_SQUAD_SLOTS && (s.units[0]?.tier ?? 2) >= 4;
        const canMerge = s.hasMergeablePair;

        // Split Button (x: 472..582, y: barY+34..barY+116)
        g.drawRect(472, barY + 34, 108, 82, canSplit ? '#0284C7' : '#1E293B', canSplit ? '#7DD3FC' : '#334155', 2.5);
        VfxDraw.drawText(g, '分裂', 526, barY + 46, 'bold 22px PingFang SC', canSplit ? '#FFFFFF' : '#64748B', '#082F49', 2.5);
        VfxDraw.drawText(g, '铺弹幕/Space', 526, barY + 80, 'bold 13px PingFang SC', canSplit ? '#E0F2FE' : '#475569', 'transparent', 0);

        // Merge Button (x: 590..692, y: barY+34..barY+116)
        g.drawRect(590, barY + 34, 102, 82, canMerge ? '#D97706' : '#1E293B', canMerge ? '#FEF08A' : '#334155', 2.5);
        VfxDraw.drawText(g, '合体', 641, barY + 46, 'bold 22px PingFang SC', canMerge ? '#FFFFFF' : '#64748B', '#451A03', 2.5);
        VfxDraw.drawText(g, '破重甲/E', 641, barY + 80, 'bold 13px PingFang SC', canMerge ? '#FEF3C7' : '#475569', 'transparent', 0);

        // Crisp 1-line live hint under the 5 slots
        VfxDraw.drawText(
            g,
            '左右滑动走位 · 射控分核卡准同数连合 · 射红门翻吉',
            248,
            barY + 92,
            'bold 14px PingFang SC',
            '#94A3B8',
            'transparent',
            0
        );
    }

    private _drawBanner(g: Laya.Graphics, b: NonBlockingBanner): void {
        const a = Math.min(1, b.life / 0.35);
        VfxDraw.withAlpha(g, a, () => {
            g.drawRect(VW * 0.5 - 210, 132, 420, 62, '#14110F', b.color, 3);
            VfxDraw.drawText(g, b.text, VW * 0.5, 140, 'bold 24px PingFang SC', b.color, '#090D16', 3);
            if (b.subText) {
                VfxDraw.drawText(g, b.subText, VW * 0.5, 169, 'bold 15px PingFang SC', '#F8FAFC', '#090D16', 2);
            }
        });
    }

    // ==================== 3-Choice Daoist Roguelike Skill Overlay ====================

    private _drawSkillSelectOverlay(g: Laya.Graphics, s: ZhenxieRenderState): void {
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawRect(0, 0, VW, VH, '#060C14');
        });

        // Ornate Banner "道法三选一"
        g.drawRect(VW * 0.5 - 180, 320, 360, 64, '#7F1D1D', '#FACC15', 3.5);
        VfxDraw.drawText(g, '道法三选一', VW * 0.5, 336, 'bold 34px PingFang SC', '#FEF08A', '#450A0A', 3.5);
        VfxDraw.drawText(g, '点击卡片或按 1 / 2 / 3 立即习得', VW * 0.5, 400, 'bold 17px PingFang SC', '#CBD5E1', '#090D16', 2);

        const cardW = 204;
        const cardH = 310;
        const gap = 18;
        const startX = (VW - (cardW * 3 + gap * 2)) * 0.5;
        const cy = 446;

        for (let i = 0; i < s.skillChoices.length; i++) {
            const sk = s.skillChoices[i];
            const x = startX + i * (cardW + gap);
            const curLv = s.skillLevels[sk.id] ?? 0;

            g.drawRect(x, cy, cardW, cardH, sk.bgColor, sk.borderColor, 3.5);
            g.drawRect(x + 8, cy + 8, cardW - 16, cardH - 16, undefined, sk.borderColor, 1.2);

            // Role pill
            const roleText = sk.role === 'synergy' ? '合体联动' : sk.role === 'transform' ? '弹幕质变' : '护体守城';
            g.drawRect(x + 52, cy + 20, 100, 26, '#0F172A', sk.borderColor, 1.5);
            VfxDraw.drawText(g, roleText, x + cardW * 0.5, cy + 25, 'bold 14px PingFang SC', sk.borderColor, 'transparent', 0);

            // Emblemed Skill Orb
            VfxDraw.drawGlowCircle(g, x + cardW * 0.5, cy + 114, 52, sk.iconColor, 0.5);
            g.drawCircle(x + cardW * 0.5, cy + 114, 38, '#14110F', sk.borderColor, 3);
            VfxDraw.drawText(g, sk.name.slice(0, 2), x + cardW * 0.5, cy + 98, 'bold 28px PingFang SC', sk.iconColor, '#090D16', 2.5);

            // Skill Name & Level
            VfxDraw.drawText(g, sk.name, x + cardW * 0.5, cy + 174, 'bold 26px PingFang SC', '#FEF08A', '#090D16', 3);
            VfxDraw.drawText(
                g,
                curLv > 0 ? `Lv.${curLv} → Lv.${curLv + 1}` : '新习得 Lv.1',
                x + cardW * 0.5,
                cy + 210,
                'bold 15px PingFang SC',
                '#38BDF8',
                '#090D16',
                2
            );
            VfxDraw.drawText(g, sk.shortDesc, x + cardW * 0.5, cy + 244, 'bold 15px PingFang SC', '#F1F5F9', '#090D16', 2);
            VfxDraw.drawText(g, `按 [${i + 1}]`, x + cardW * 0.5, cy + 276, 'bold 14px PingFang SC', sk.borderColor, 'transparent', 0);
        }
    }

    // ==================== Lobby & Single-Player Meta Screen ====================

    private _drawLobbyOverlay(g: Laya.Graphics, s: ZhenxieRenderState): void {
        VfxDraw.withAlpha(g, 0.66, () => {
            g.drawRect(0, 0, VW, VH, '#07111F');
        });

        // Header Title
        g.drawRect(VW * 0.5 - 240, 48, 480, 96, '#5C1118', '#FACC15', 3.5);
        VfxDraw.drawText(g, '镇邪 2048 · 道长开炮', VW * 0.5, 62, 'bold 38px PingFang SC', '#FEF08A', '#2B0709', 4);
        VfxDraw.drawText(g, '国风志怪跑道 2048 × 向僵尸开炮 · 纯单机版', VW * 0.5, 112, 'bold 16px PingFang SC', '#FDE68A', '#2B0709', 2);

        // Top-right Ingots & Highest Tier
        g.drawRect(36, 164, 310, 44, '#132236', '#FACC15', 2);
        VfxDraw.drawText(g, `元宝: ${s.meta.data.ingots}  ·  最高境界: ${s.meta.data.highestTierEver}`, 191, 175, 'bold 18px PingFang SC', '#FEF08A', '#090D16', 2);

        g.drawRect(374, 164, 310, 44, '#132236', '#38BDF8', 2);
        VfxDraw.drawText(
            g,
            `第${s.stageCfg.stage}关 · ${s.stageCfg.name}`,
            529,
            175,
            'bold 18px PingFang SC',
            '#BAE6FD',
            '#090D16',
            2
        );

        // 3 Lobby Tabs: 出征 / 道符宝石 / 2048图鉴
        const tabs: { id: LobbyTab; label: string }[] = [
            { id: 'play', label: '道馆出征' },
            { id: 'gems', label: `道符宝石 (${s.meta.data.gems.length})` },
            { id: 'codex', label: '2048 进化图鉴' },
        ];
        for (let i = 0; i < tabs.length; i++) {
            const tx = 36 + i * 220;
            const active = s.lobbyTab === tabs[i].id;
            g.drawRect(tx, 224, 208, 48, active ? '#B45309' : '#132236', active ? '#FEF08A' : '#475569', 2.5);
            VfxDraw.drawText(g, tabs[i].label, tx + 104, 237, 'bold 20px PingFang SC', active ? '#FFFFFF' : '#94A3B8', '#090D16', 2);
        }

        if (s.lobbyTab === 'play') {
            this._drawLobbyPlayTab(g, s);
        } else if (s.lobbyTab === 'gems') {
            this._drawLobbyGemsTab(g, s);
        } else {
            this._drawLobbyCodexTab(g, s);
        }

        // Juicy Golden Primary Start Button (always visible at bottom!)
        g.drawRect(110, VH - 146, VW - 220, 96, '#D97706', '#FEF08A', 4);
        VfxDraw.withAlpha(g, 0.25, () => {
            g.drawRect(116, VH - 140, VW - 232, 34, '#FFFFFF');
        });
        VfxDraw.drawText(g, `开始镇邪 · 第${s.stageCfg.stage}关`, VW * 0.5, VH - 122, 'bold 34px PingFang SC', '#FFFFFF', '#451A03', 4);
        VfxDraw.drawText(g, '按 Space 或点击出征 · 左右滑动走位', VW * 0.5, VH - 78, 'bold 15px PingFang SC', '#FEF9C3', '#451A03', 2);
    }

    private _drawLobbyPlayTab(g: Laya.Graphics, s: ZhenxieRenderState): void {
        // Center Showcase Pedestal of Current Starting Taoist Tier
        const startTier = s.meta.getStartTier();
        const spec = getTierSpec(startTier);
        g.drawRect(36, 290, VW - 72, 300, '#0F1E32', '#FACC15', 2.5);
        VfxDraw.drawGlowCircle(g, VW * 0.5, 426, 108, spec.glowColor, 0.35);
        this._drawSingleTaoist(
            g,
            { id: 0, tier: startTier, fireCooldown: 0, squash: 1, splitLock: 0, fromManualSplit: false, xOffset: 0 },
            VW * 0.5,
            446,
            s.time,
            false,
            false
        );
        VfxDraw.drawText(
            g,
            `初始道长：${startTier} 阶 · ${spec.title} (${spec.weaponName})`,
            VW * 0.5,
            310,
            'bold 22px PingFang SC',
            '#FEF08A',
            '#090D16',
            2.5
        );
        VfxDraw.drawText(
            g,
            `关底首领：${s.stageCfg.bossName}  ·  关卡特性：${s.stageCfg.traitLabel}`,
            VW * 0.5,
            510,
            'bold 18px PingFang SC',
            '#FCA5A5',
            '#090D16',
            2
        );
        // Stage Prev/Next Switcher
        g.drawRect(66, 542, 110, 36, '#1E293B', '#64748B', 2);
        VfxDraw.drawText(g, '◀ 上一关', 121, 551, 'bold 16px PingFang SC', s.meta.data.stage > 1 ? '#F8FAFC' : '#475569', 'transparent', 0);
        g.drawRect(VW - 176, 542, 110, 36, '#1E293B', '#64748B', 2);
        VfxDraw.drawText(
            g,
            '下一关 ▶',
            VW - 121,
            551,
            'bold 16px PingFang SC',
            s.meta.data.stage < s.meta.data.highestStage ? '#F8FAFC' : '#475569',
            'transparent',
            0
        );
        VfxDraw.drawText(
            g,
            `已解锁至第 ${s.meta.data.highestStage} 关`,
            VW * 0.5,
            551,
            'bold 16px PingFang SC',
            '#94A3B8',
            'transparent',
            0
        );

        // 3 Permanent Meta Upgrades (Single-Player Retention!)
        const upgrades: { key: 'start' | 'fire' | 'wall'; title: string; stat: string; lv: number; cap: number }[] = [
            { key: 'start', title: '开局道阶', stat: `初始 ${startTier} 阶`, lv: s.meta.data.startPowerLv, cap: 3 },
            { key: 'fire', title: '发符射速', stat: `×${s.meta.getFireRateMultiplier().toFixed(2)}`, lv: s.meta.data.fireRateLv, cap: 8 },
            { key: 'wall', title: '镇妖城墙', stat: `${s.meta.getWallHpMax()} 血`, lv: s.meta.data.wallLv, cap: 8 },
        ];
        for (let i = 0; i < upgrades.length; i++) {
            const up = upgrades[i];
            const ux = 36 + i * 220;
            const uy = 614;
            const cost = s.meta.getUpgradeCost(up.key);
            const canBuy = up.lv < up.cap && s.meta.data.ingots >= cost;
            g.drawRect(ux, uy, 208, 174, '#132236', canBuy ? '#FACC15' : '#334155', 2.5);
            VfxDraw.drawText(g, up.title, ux + 104, uy + 18, 'bold 22px PingFang SC', '#F8FAFC', '#090D16', 2);
            VfxDraw.drawText(g, up.stat, ux + 104, uy + 56, 'bold 20px PingFang SC', '#38BDF8', '#090D16', 2);
            VfxDraw.drawText(g, `Lv.${up.lv}/${up.cap}`, ux + 104, uy + 88, 'bold 15px PingFang SC', '#94A3B8', 'transparent', 0);

            g.drawRect(ux + 20, uy + 118, 168, 42, canBuy ? '#15803D' : '#1E293B', canBuy ? '#86EFAC' : '#475569', 2);
            VfxDraw.drawText(
                g,
                up.lv >= up.cap ? '已满级' : `强化 ${cost}`,
                ux + 104,
                uy + 129,
                'bold 18px PingFang SC',
                canBuy ? '#FFFFFF' : '#64748B',
                '#090D16',
                2
            );
        }

        // Concise 2048 Core Mechanics Guide Card
        g.drawRect(36, 812, VW - 72, 286, '#0E1A2B', '#334155', 2);
        VfxDraw.drawText(g, '核心玩法速览（真 2048 × 向僵尸开炮）', VW * 0.5, 830, 'bold 20px PingFang SC', '#FDE047', '#090D16', 2);
        const tips = [
            '1. 底部 5 格活队列：吃同数触发 4→8→16→32→64 多米诺连爆！',
            '2. 射击控分核：子弹打能量核翻倍升级，卡准手里缺的数再吃！',
            '3. 红门可射蓝：集火打碎红色煞门直接翻成「同阶连合吉门」！',
            '4. 点击分裂/合体：分裂铺满弹幕清尸潮，合体单点破重甲 Boss！',
            '5. 城墙 Boss 决战：打碎千年尸王胸口弱点爆出大核，现场合体绝杀！',
        ];
        for (let i = 0; i < tips.length; i++) {
            VfxDraw.drawText(g, tips[i], 56, 872 + i * 42, 'bold 16px PingFang SC', '#E2E8F0', '#090D16', 1.8, 'left');
        }
    }

    private _drawLobbyGemsTab(g: Laya.Graphics, s: ZhenxieRenderState): void {
        g.drawRect(36, 290, VW - 72, 808, '#0F1E32', '#A855F7', 2.5);
        const equipped = s.meta.data.gems.filter((x) => x.equipped);
        VfxDraw.drawText(
            g,
            `核心道符宝石（已镶嵌 ${equipped.length}/5 · 同品 5 合 1 升阶）`,
            VW * 0.5,
            310,
            'bold 20px PingFang SC',
            '#FEF08A',
            '#090D16',
            2
        );

        // 5-to-1 Synthesize Button (x: 200..520, y: 352..406)
        g.drawRect(200, 352, 320, 54, '#0891B2', '#67E8F9', 2.5);
        VfxDraw.drawText(g, '一键 5 合 1 合成高阶红符', VW * 0.5, 367, 'bold 21px PingFang SC', '#FFFFFF', '#083344', 2.5);

        // Gem Grid (up to 10 displayed clearly, tap to equip/unequip)
        const list = s.meta.data.gems.slice(0, 10);
        for (let i = 0; i < list.length; i++) {
            const gem = list[i];
            const col = i % 2;
            const row = Math.floor(i / 2);
            const gx = 56 + col * 312;
            const gy = 428 + row * 124;
            const meta = GEM_RARITY_META[gem.rarity];

            g.drawRect(gx, gy, 296, 110, gem.equipped ? '#1D2C44' : '#111D2E', meta.color, gem.equipped ? 3.2 : 1.8);
            g.drawCircle(gx + 44, gy + 55, 26, meta.color, '#FFFFFF', 2);
            VfxDraw.drawText(g, meta.name.slice(0, 2), gx + 44, gy + 45, 'bold 17px PingFang SC', '#090D16', 'transparent', 0);

            VfxDraw.drawText(g, `${meta.name}道符`, gx + 84, gy + 20, 'bold 19px PingFang SC', meta.color, '#090D16', 2, 'left');
            VfxDraw.drawText(g, describeGem(gem), gx + 84, gy + 50, 'bold 15px PingFang SC', '#E2E8F0', 'transparent', 0, 'left');
            VfxDraw.drawText(
                g,
                gem.equipped ? '✓ 已镶嵌（点击卸下）' : '点击镶嵌生效',
                gx + 84,
                gy + 78,
                'bold 14px PingFang SC',
                gem.equipped ? '#4ADE80' : '#94A3B8',
                'transparent',
                0,
                'left'
            );
        }
    }

    private _drawLobbyCodexTab(g: Laya.Graphics, s: ZhenxieRenderState): void {
        g.drawRect(36, 290, VW - 72, 808, '#0F1E32', '#FACC15', 2.5);
        VfxDraw.drawText(
            g,
            `2048 镇邪道行图鉴（历史最高 ${s.meta.data.highestTierEver} 阶）`,
            VW * 0.5,
            310,
            'bold 22px PingFang SC',
            '#FEF08A',
            '#090D16',
            2.5
        );

        for (let i = 0; i < TAOIST_TIERS.length; i++) {
            const t = TAOIST_TIERS[i];
            const unlocked = t.tier <= s.meta.data.highestTierEver;
            const col = i % 2;
            const row = Math.floor(i / 2);
            const cx = 56 + col * 312;
            const cy = 360 + row * 120;

            g.drawRect(cx, cy, 296, 108, unlocked ? '#1A2A40' : '#0E1726', unlocked ? t.glowColor : '#334155', 2.2);
            g.drawCircle(cx + 46, cy + 54, 28, unlocked ? t.robeColor : '#1E293B', unlocked ? '#FEF08A' : '#475569', 2.5);
            VfxDraw.drawText(
                g,
                `${t.tier}`,
                cx + 46,
                cy + 43,
                `bold ${t.tier >= 1000 ? 15 : 19}px PingFang SC`,
                unlocked ? '#FFFFFF' : '#64748B',
                '#090D16',
                2
            );
            VfxDraw.drawText(
                g,
                unlocked ? `${t.title}` : '??? 未解锁',
                cx + 88,
                cy + 20,
                'bold 19px PingFang SC',
                unlocked ? '#FEF08A' : '#64748B',
                '#090D16',
                2,
                'left'
            );
            VfxDraw.drawText(
                g,
                unlocked ? `法宝：${t.weaponName}` : '局内合成该阶即可点亮',
                cx + 88,
                cy + 50,
                'bold 15px PingFang SC',
                unlocked ? '#BAE6FD' : '#475569',
                'transparent',
                0,
                'left'
            );
            VfxDraw.drawText(
                g,
                unlocked ? `弹道×${t.bulletCount} · 伤害 ${t.damage}` : '首次点亮赠元宝',
                cx + 88,
                cy + 76,
                'bold 14px PingFang SC',
                unlocked ? '#86EFAC' : '#475569',
                'transparent',
                0,
                'left'
            );
        }
    }

    // ==================== Result Overlay ====================

    private _drawResultOverlay(g: Laya.Graphics, s: ZhenxieRenderState): void {
        VfxDraw.withAlpha(g, 0.78, () => {
            g.drawRect(0, 0, VW, VH, '#050A12');
        });

        const win = s.victory;
        g.drawRect(76, 260, VW - 152, 660, '#0F1E32', win ? '#FACC15' : '#EF4444', 4);
        VfxDraw.drawText(
            g,
            win ? '斩妖除魔 · 大获全胜！' : '城墙失守 · 养精蓄锐',
            VW * 0.5,
            296,
            'bold 34px PingFang SC',
            win ? '#FEF08A' : '#FCA5A5',
            '#090D16',
            4
        );

        const stats = [
            `关卡：第 ${s.stageCfg.stage} 关 · ${s.stageCfg.name}`,
            `本局最高合成境界：${s.highestTierRun} 阶`,
            `触发 2048 合体次数：${s.mergesThisRun} 次`,
            `超度僵尸数量：${s.killsThisRun} 只`,
            `获得元宝奖励：+${s.rewardIngots}`,
        ];
        for (let i = 0; i < stats.length; i++) {
            VfxDraw.drawText(g, stats[i], VW * 0.5, 386 + i * 48, 'bold 21px PingFang SC', '#F1F5F9', '#090D16', 2);
        }

        if (s.droppedGem) {
            const gm = GEM_RARITY_META[s.droppedGem.rarity];
            g.drawRect(130, 642, VW - 260, 86, '#1B2A42', gm.color, 3);
            VfxDraw.drawText(g, `首领掉落：${gm.name}道符`, VW * 0.5, 656, 'bold 21px PingFang SC', gm.color, '#090D16', 2.5);
            VfxDraw.drawText(g, describeGem(s.droppedGem), VW * 0.5, 692, 'bold 17px PingFang SC', '#FEF9C3', '#090D16', 2);
        }

        // Buttons: Continue / Next Stage & Back to Lobby
        g.drawRect(126, 766, VW - 252, 68, '#D97706', '#FEF08A', 3);
        VfxDraw.drawText(
            g,
            win ? `挑战第 ${s.meta.data.stage} 关` : '立即再战本关',
            VW * 0.5,
            786,
            'bold 26px PingFang SC',
            '#FFFFFF',
            '#451A03',
            3
        );

        g.drawRect(180, 850, VW - 360, 52, '#1E293B', '#64748B', 2);
        VfxDraw.drawText(g, '返回道馆强化 / 合成宝石', VW * 0.5, 866, 'bold 18px PingFang SC', '#CBD5E1', '#090D16', 2);
    }
}
