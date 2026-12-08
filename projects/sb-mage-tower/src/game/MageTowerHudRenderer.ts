/**
 * Dual-Orientation (9:16 Portrait Primary + 16:9 Landscape) Commercial Lobby & Battle HUD Renderer
 * for 《星穹魔塔 / Arcane Spire》.
 *
 * Adheres strictly to `game-ui-craft` 6 Iron Laws:
 * - Architectural Obsidian-Gold Surfaces (chamfers, bevels, corner rivets)
 * - Unified Resource Chrome (colored signals live strictly on icons & state alerts)
 * - Single High-Contrast Primary CTA per screen
 * - Full-bleed edge extension across 20:9 smartphones & WeChat/Douyin safe-area capsule clearance
 */

import { chamferPath, roundRectPath, UiKit } from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import {
    canUpgradeSkill,
    formatCompactNumber,
    getAdRemainingToday,
    getTodayDayKey,
    getWorkshopSoulCost,
    isWorldUnlocked,
    MT_BOON_MAP,
    MT_LABS,
    MT_SEASON_TIERS,
    MT_SKILLS,
    MT_UPGRADES,
    MT_WORKSHOP,
    MT_WORLDS,
    MtAdSlotId,
    MtGameMode,
    MtProfileData,
    MtRunCheckpoint,
    MtUpgradeId,
    MtUpgradeTab,
    mtText,
    RUNE_PULL_1_COST,
} from './MageTowerConfig';
import { MtIconKind, MtIcons } from './MageTowerIcons';
import {
    MageTowerModel,
    MT_ULT_FROST_CD,
    MT_ULT_METEOR_CD,
    MtBulkMode,
    MtTargetPriority,
} from './MageTowerModel';
import { MageTowerScene3D } from './MageTowerScene3D';
import { MT_THEME, MtUiDraw, RARITY_STYLE, UiFeedbackState, UiHitRegion } from './MageTowerUiKit';
import { MageTowerViewport } from './MageTowerViewport';

export type MtPhase = 'title' | 'play' | 'boon' | 'revive' | 'summary';
export type MtLobbyModal = 'none' | 'workshop' | 'skills' | 'runes' | 'lab' | 'journey' | 'skins' | 'settings' | 'privacy';

export interface SmiteBolt2D {
    wx: number;
    wz: number;
    life: number;
    maxLife: number;
    seed: number;
    color: string;
    thickness: number;
}

export const UPGRADE_ICONS: Record<MtUpgradeId, MtIconKind> = {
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

export const BOON_ICONS: Record<string, MtIconKind> = {
    boon_inferno_ring: 'flame',
    boon_meteor_cascade: 'meteor',
    boon_pyro_execute: 'sword',
    boon_searing_brand: 'flame',
    boon_solar_flare: 'crit_dmg',
    boon_magma_trail: 'flame',
    boon_ember_fury: 'sword',
    boon_phoenix_ward: 'heart',
    boon_glacier_dome: 'frost',
    boon_shatter_chill: 'crit_dmg',
    boon_thorn_bastion: 'thorns',
    boon_permafrost_aura: 'frost',
    boon_ice_reflection: 'shield',
    boon_frozen_heart: 'regen',
    boon_cryo_nova: 'frost',
    boon_prism_split: 'multishot',
    boon_orb_overclock: 'orb',
    boon_arcane_echo: 'haste',
    boon_storm_conduit: 'lightning',
    boon_sniper_lens: 'range',
    boon_smite_tempest: 'lightning',
    boon_mana_surge: 'orb',
    boon_focus_lens: 'crit',
    boon_golden_greed: 'coin',
    boon_soul_harvest: 'soul',
    boon_vital_surge: 'heart',
    boon_compound_bloom: 'interest',
    boon_bounty_hunter: 'crown',
    boon_lucky_smith: 'free_up',
    boon_sanctuary_blessing: 'aegis',
};

export interface MtHudContext {
    vp: MageTowerViewport;
    scene3d: MageTowerScene3D;
    model: MageTowerModel;
    profile: MtProfileData;
    ui: UiFeedbackState;
    phase: MtPhase;
    selectedMode: MtGameMode;
    lobbyModal: MtLobbyModal;
    paused: boolean;
    time: number;
    isIaaMode: boolean;
    channelLabel: string;
    offlinePending: { elapsedMin: number; souls: number };
    pendingCheckpoint: MtRunCheckpoint | null;
    smiteBolts: readonly SmiteBolt2D[];
    registerHit: (id: string, x: number, y: number, w: number, h: number, onClick: () => void, opts?: { onHold?: () => void; tooltip?: string }) => boolean;
    onSelectMode: (mode: MtGameMode) => void;
    onSwitchWorld: (delta: number) => void;
    onSwitchAscension: (delta: number) => void;
    onStartRun: () => void;
    onResumeCheckpoint: () => void;
    onDiscardCheckpoint: () => void;
    onOpenModal: (m: MtLobbyModal) => void;
    onToggleMute: () => void;
    onClaimOffline: (doubled: boolean) => void;
    onCastUltMeteor: () => void;
    onCastUltFrost: () => void;
    onBuyUpgrade: (id: MtUpgradeId, hitId: string) => void;
    onCycleSpeed: () => void;
    onTogglePause: () => void;
    onToggleAutoBuy: () => void;
    onCycleTargetPrio: () => void;
    onSwitchTab: (tab: MtUpgradeTab) => void;
    onSwitchBulk: (bulk: MtBulkMode) => void;
    onToast: (text: string, color?: string) => void;
}

export class MageTowerHudRenderer {
    private readonly _projA = { x: 0, y: 0, visible: false };
    private readonly _projB = { x: 0, y: 0, visible: false };
    private readonly _edgeScratch: Array<{ angleRad: number; life: number; maxLife: number; intensity: number }> = [];

    /** Render the Lobby HUD (switches seamlessly between 9:16 Portrait & 16:9 Landscape). */
    public renderLobby(g: Laya.Graphics, ctx: MtHudContext): void {
        if (ctx.vp.isPortrait) this._renderLobbyPortrait(g, ctx);
        else this._renderLobbyLandscape(g, ctx);
    }

    private _renderLobbyPortrait(g: Laya.Graphics, ctx: MtHudContext): void {
        const { vp, profile, ui, time, registerHit } = ctx;
        const W = vp.width; // 720
        const H = vp.height; // 1280
        const vb = vp.virtualBounds;
        const topY = Math.max(8, vp.safeTop);
        const loc = profile.locale;

        // Full-bleed top atmospheric strip
        const barH = topY + 56;
        VfxDraw.withAlpha(g, 0.80, () => g.drawRect(vb.minX, vb.minY, vb.width, barH - vb.minY, '#0A0F1D'));
        VfxDraw.withAlpha(g, 0.48, () => g.drawLine(vb.minX, barH, vb.maxX, barH, MT_THEME.goldFrame, 1.4));

        // Unified Top Resource Rail (clears WeChat top-right capsule cleanly!)
        const pillW = vp.capsuleRightInset > 60 ? 142 : 164;
        MtUiDraw.drawResourcePill(g, 14, topY + 6, pillW, 38, 'soul', formatCompactNumber(Math.round(ui.dispSouls)), ui.soulPop);
        MtUiDraw.drawResourcePill(g, 22 + pillW, topY + 6, pillW - 6, 38, 'gem', formatCompactNumber(Math.round(ui.dispGems)), ui.gemPop);
        if (vp.capsuleRightInset <= 60) {
            MtUiDraw.drawResourcePill(g, 24 + pillW * 2, topY + 6, 134, 38, 'boss', `${profile.totalBossKills}`);
        }

        // Top-right Settings & Mute (positioned below capsule if WeChat capsule present)
        const ctrlY = vp.capsuleRightInset > 60 ? barH + 10 : topY + 6;
        const setHov = registerHit('btn_settings', W - 154, ctrlY, 82, 38, () => ctx.onOpenModal('settings'));
        MtUiDraw.drawButton(g, W - 154, ctrlY, 82, 38, mtText(loc, '设置', 'Set'), {
            variant: 'secondary',
            hovered: setHov,
            pressed: ui.pressedId === 'btn_settings',
            icon: 'gear',
            fontSize: 13,
        });
        const muteHov = registerHit('btn_mute', W - 66, ctrlY, 52, 38, () => ctx.onToggleMute());
        MtUiDraw.drawButton(g, W - 66, ctrlY, 52, 38, profile.audioMuted ? '🔇' : '🔊', {
            variant: 'secondary',
            hovered: muteHov,
            pressed: ui.pressedId === 'btn_mute',
            fontSize: 15,
        });

        // Side Wardrobe Quick Button (top-left below bar)
        const wardHov = registerHit('btn_wardrobe', 14, barH + 10, 126, 40, () => ctx.onOpenModal('skins'));
        MtUiDraw.drawButton(g, 14, barH + 10, 126, 40, mtText(loc, '外观圣装', 'Skins'), {
            variant: 'secondary',
            hovered: wardHov,
            pressed: ui.pressedId === 'btn_wardrobe',
            icon: 'hat',
            iconColor: '#C084FC',
            fontSize: 13.5,
        });

        // Ceremonial Title Crest
        const titleY = barH + 62;
        MtUiDraw.drawOrnatePanel(g, 56, titleY, W - 112, 74, { cut: 12, border: MT_THEME.goldFrame, filigree: true, alpha: 0.82 });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, titleY + 10, 240, mtText(loc, '星 穹 魔 塔', 'ARCANE SPIRE'));
        VfxDraw.drawText(
            g,
            mtText(loc, '3D 单手放置塔防 · 纯净自愿激励版', '3D Single-Hand Idle Tower Defense'),
            W * 0.5,
            titleY + 44,
            'bold 12.5px',
            MT_THEME.goldBright,
            'transparent',
            0,
            'center'
        );

        // 3-Mode Pill Switcher (Campaign / Daily Seed / Boss Rush)
        const modeY = titleY + 88;
        const modes: Array<{ id: MtGameMode; label: string; accent: string }> = [
            { id: 'campaign', label: mtText(loc, '世界守塔', 'Worlds'), accent: '#4ADE80' },
            { id: 'daily', label: mtText(loc, '每日挑战', 'Daily'), accent: '#38BDF8' },
            { id: 'boss_rush', label: mtText(loc, '四王车轮', 'Boss Rush'), accent: '#F43F5E' },
        ];
        const mW = 204;
        const mGap = 14;
        const mX0 = (W - (mW * 3 + mGap * 2)) * 0.5;
        modes.forEach((m, i) => {
            const mx = mX0 + i * (mW + mGap);
            const act = ctx.selectedMode === m.id;
            const hov = registerHit(`mode_${m.id}`, mx, modeY, mW, 42, () => ctx.onSelectMode(m.id));
            MtUiDraw.drawButton(g, mx, modeY, mW, 42, m.label, {
                variant: act ? 'gold' : 'secondary',
                hovered: hov,
                cut: 8,
                fontSize: 14.5,
            });
        });

        // Optional Resume Interrupted Run / Offline Earnings / Active Lab Banner
        let stackY = modeY + 56;
        if (ctx.pendingCheckpoint) {
            const cp = ctx.pendingCheckpoint;
            MtUiDraw.drawOrnatePanel(g, 24, stackY, W - 48, 84, { cut: 10, border: '#38BDF8', filigree: true, alpha: 0.94 });
            VfxDraw.drawText(g, `发现中断战局 · 世界${cp.worldIndex + 1} 第 ${cp.wave} 波`, 42, stackY + 12, 'bold 15px', '#BAE6FD', 'transparent', 0, 'left');
            VfxDraw.drawText(g, `已累计 ${formatCompactNumber(cp.soulsEarned)} 灵魂 · ${cp.gemsEarned} 宝石`, 42, stackY + 38, '12px', MT_THEME.mutedText, 'transparent', 0, 'left');
            const resHov = registerHit('btn_resume_cp', W - 246, stackY + 18, 132, 46, () => ctx.onResumeCheckpoint());
            MtUiDraw.drawButton(g, W - 246, stackY + 18, 132, 46, '恢复战斗', { variant: 'primary', hovered: resHov, fontSize: 14.5, time });
            const disHov = registerHit('btn_discard_cp', W - 104, stackY + 18, 68, 46, () => ctx.onDiscardCheckpoint());
            MtUiDraw.drawButton(g, W - 104, stackY + 18, 68, 46, '放弃', { variant: 'secondary', hovered: disHov, fontSize: 13 });
            stackY += 94;
        } else if (ctx.offlinePending.souls > 0) {
            const hasIaa = ctx.isIaaMode && getAdRemainingToday(profile, 'offline_double') > 0;
            MtUiDraw.drawOrnatePanel(g, 24, stackY, W - 48, hasIaa ? 106 : 74, { cut: 10, border: MT_THEME.soulPurple, alpha: 0.92 });
            VfxDraw.drawText(g, `离线挂机收益 (${ctx.offlinePending.elapsedMin}分钟)`, 42, stackY + 11, 'bold 13.5px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `+${ctx.offlinePending.souls} 灵魂紫液`, 42, stackY + 34, 'bold 17px', MT_THEME.soulPurple, 'transparent', 0, 'left');
            const claimHov = registerHit('btn_claim_offline', W - 146, stackY + 16, 108, 42, () => ctx.onClaimOffline(false));
            MtUiDraw.drawButton(g, W - 146, stackY + 16, 108, 42, '免费领取', { variant: 'gold', hovered: claimHov, fontSize: 13.5 });
            if (hasIaa) {
                const dblHov = registerHit('btn_claim_offline_2x', 42, stackY + 62, W - 84, 34, () => ctx.onClaimOffline(true));
                MtUiDraw.drawButton(g, 42, stackY + 62, W - 84, 34, `▶ 看激励视频 · 双倍领取 (+${ctx.offlinePending.souls * 2} 魂)`, {
                    variant: 'iaa',
                    hovered: dblHov,
                    fontSize: 13,
                    time,
                });
            }
            stackY += hasIaa ? 116 : 84;
        } else if (profile.labQueue.length > 0) {
            const job = profile.labQueue[0];
            const spec = MT_LABS.find((l) => l.id === job.labId);
            const rem = Math.max(0, Math.ceil(job.durationSec - (Date.now() - job.startedAtMs) / 1000));
            MtUiDraw.drawOrnatePanel(g, 24, stackY, 310, 56, { cut: 8, border: '#38BDF8', alpha: 0.90 });
            VfxDraw.drawText(g, `炼金研究：${spec?.nameZh ?? ''}`, 38, stackY + 8, 'bold 12px', '#BAE6FD', 'transparent', 0, 'left');
            const prog = Math.min(1, Math.max(0, (Date.now() - job.startedAtMs) / 1000 / Math.max(1, job.durationSec)));
            MtUiDraw.drawMetallicBar(g, 38, stackY + 28, 282, 18, prog, prog, '#38BDF8', '#E0F2FE', { label: `剩余 ${rem}s` });
        }

        // Bottom Anchor Block: World/Mode Plate + Primary CTA + Architectural 5-Slot Dock
        const dockH = 98 + vp.safeBottom;
        const dockY = H - dockH;

        // World / Mode Selector Card
        const cardH = 104;
        const cardY = dockY - 196;
        const ws = MT_WORLDS[profile.selectedWorld];
        const unlocked = ctx.selectedMode !== 'campaign' || isWorldUnlocked(profile, profile.selectedWorld);
        const bestW = profile.bestWaveByWorld[profile.selectedWorld] ?? 0;

        MtUiDraw.drawOrnatePanel(g, 24, cardY, W - 48, cardH, {
            cut: 12,
            border: unlocked ? ws.accentHex : '#475569',
            rivets: true,
            alpha: 0.94,
        });

        if (ctx.selectedMode === 'campaign') {
            const prevHov = registerHit('btn_world_prev', 36, cardY + 26, 54, 52, () => ctx.onSwitchWorld(-1));
            MtUiDraw.drawButton(g, 36, cardY + 26, 54, 52, '◀', { variant: 'secondary', hovered: prevHov, fontSize: 18 });
            const nextHov = registerHit('btn_world_next', W - 90, cardY + 26, 54, 52, () => ctx.onSwitchWorld(1));
            MtUiDraw.drawButton(g, W - 90, cardY + 26, 54, 52, '▶', { variant: 'secondary', hovered: nextHov, fontSize: 18 });

            const ascText = profile.selectedAscension > 0 ? ` · 飞升${profile.selectedAscension}` : '';
            VfxDraw.drawText(
                g,
                `世界 ${ws.index + 1} · ${ws.nameZh}${ascText}`,
                W * 0.5,
                cardY + 12,
                'bold 20px',
                unlocked ? MT_THEME.ivoryText : '#94A3B8',
                '#070B14',
                1.8,
                'center'
            );
            const sub = unlocked
                ? `最高第 ${bestW} 波 · 收益 ×${(ws.rewardMult * (1 + profile.selectedAscension * 0.45)).toFixed(1)} · 首领:${ws.bossNameZh}`
                : `需在世界 ${ws.index} 抵御至第 ${ws.unlockPrevWave} 波解锁`;
            VfxDraw.drawText(g, sub, W * 0.5, cardY + 46, 'bold 12.5px', unlocked ? ws.accentHex : '#F87171', 'transparent', 0, 'center');
            VfxDraw.drawText(g, `词缀：${ws.hazardTitleZh} — ${ws.hazardDescZh.slice(0, 26)}`, W * 0.5, cardY + 72, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'center');

            // Ascension toggle pill if unlocked!
            if (profile.maxAscensionUnlocked > 0) {
                const ascHov = registerHit('btn_asc_cycle', W - 196, cardY - 34, 172, 28, () => ctx.onSwitchAscension(1));
                MtUiDraw.drawButton(g, W - 196, cardY - 34, 172, 28, `✦ 飞升阶数 ${profile.selectedAscension}/${profile.maxAscensionUnlocked}`, {
                    variant: profile.selectedAscension > 0 ? 'gold' : 'secondary',
                    hovered: ascHov,
                    cut: 6,
                    fontSize: 11.5,
                });
            }
        } else if (ctx.selectedMode === 'daily') {
            VfxDraw.drawText(g, `每日全球同种挑战 · ${getTodayDayKey()}`, W * 0.5, cardY + 14, 'bold 19px', '#7DD3FC', '#070B14', 1.6, 'center');
            VfxDraw.drawText(g, `今日最高纪录：第 ${profile.bestDailyDay === getTodayDayKey() ? profile.bestDailyWave : 0} 波 · 固定随机种子`, W * 0.5, cardY + 46, 'bold 13px', MT_THEME.ivoryText, 'transparent', 0, 'center');
            VfxDraw.drawText(g, '全服同图同词缀，完成第 3 波即获成就与季票双倍积分', W * 0.5, cardY + 72, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'center');
        } else {
            VfxDraw.drawText(g, '四王车轮战 · BOSS RUSH', W * 0.5, cardY + 14, 'bold 20px', '#FDA4AF', '#070B14', 1.6, 'center');
            const bestBr = profile.bestBossRushSec > 0 ? `最快通关 ${profile.bestBossRushSec} 秒` : '尚未通关 · 首通奖励 180 绿宝石';
            VfxDraw.drawText(g, bestBr, W * 0.5, cardY + 46, 'bold 13.5px', '#FACC15', 'transparent', 0, 'center');
            VfxDraw.drawText(g, '连续迎战 巨兽 → 蝎王 → 冰魔像 → 虚空织梦者（开局赠180金）', W * 0.5, cardY + 72, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'center');
        }

        // Single High-Contrast Primary CTA (Huge thumb-friendly button!)
        const ctaY = dockY - 78;
        const ctaLabel =
            !unlocked
                ? '尚未解锁'
                : ctx.selectedMode === 'daily'
                  ? '开始每日挑战'
                  : ctx.selectedMode === 'boss_rush'
                    ? '迎战四大首领'
                    : mtText(loc, '开始守塔', 'PLAY DEFENSE');
        const playHov = registerHit('btn_start_run', 56, ctaY, W - 112, 64, () => ctx.onStartRun());
        MtUiDraw.drawButton(g, 56, ctaY, W - 112, 64, ctaLabel, {
            subLabel: unlocked ? '单手点雷破阵 · 第2波三选一 · 超武觉醒' : undefined,
            variant: 'primary',
            disabled: !unlocked,
            hovered: playHov,
            pressed: ui.pressedId === 'btn_start_run',
            fontSize: 22,
            time,
        });

        // Full-Bleed Architectural 5-Slot Bottom Navigation Dock
        g.drawRect(vb.minX, dockY, vb.width, vb.maxY - dockY + 2, '#0B101E');
        g.drawLine(vb.minX, dockY, vb.maxX, dockY, MT_THEME.goldFrame, 1.8);
        VfxDraw.withAlpha(g, 0.28, () => g.drawLine(vb.minX, dockY + 2, vb.maxX, dockY + 2, '#FFF8E6', 1));

        const navItems = this._buildDockItems(profile, loc);
        const navW = 132;
        const gap = 8;
        const startX = (W - (navItems.length * navW + (navItems.length - 1) * gap)) * 0.5;
        navItems.forEach((item, idx) => {
            const nx = startX + idx * (navW + gap);
            const ny = dockY + 12;
            const hov = registerHit(`nav_${item.id}`, nx, ny, navW, 74, () => ctx.onOpenModal(item.id));
            MtUiDraw.drawOrnatePanel(g, nx, ny, navW, 74, {
                cut: 8,
                border: hov ? MT_THEME.goldBright : MT_THEME.goldMuted,
                borderW: hov ? 1.8 : 1.2,
                alpha: 0.96,
            });
            MtIcons.draw(g, item.icon, nx + navW * 0.5, ny + 24, 13, item.iconCol, '#FFF8E6');
            VfxDraw.drawText(g, item.label, nx + navW * 0.5, ny + 42, 'bold 13.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');
            VfxDraw.drawText(g, item.sub, nx + navW * 0.5, ny + 58, '10.5px', MT_THEME.subtleText, 'transparent', 0, 'center');
            if (item.badge) {
                g.drawCircle(nx + navW - 12, ny + 12, 6.5, '#EF4444', '#FEF08A', 1.6);
            }
        });
    }

    private _renderLobbyLandscape(g: Laya.Graphics, ctx: MtHudContext): void {
        const { vp, profile, ui, time, registerHit } = ctx;
        const W = vp.width; // 1280
        const H = vp.height; // 720
        const vb = vp.virtualBounds;
        const loc = profile.locale;

        // Full-bleed Top Bar
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(vb.minX, vb.minY, vb.width, 62 - vb.minY, '#0A0F1D'));
        VfxDraw.withAlpha(g, 0.45, () => g.drawLine(vb.minX, 62, vb.maxX, 62, MT_THEME.goldFrame, 1.2));

        MtUiDraw.drawResourcePill(g, 20, 14, 152, 34, 'soul', formatCompactNumber(Math.round(ui.dispSouls)), ui.soulPop);
        MtUiDraw.drawResourcePill(g, 182, 14, 148, 34, 'gem', formatCompactNumber(Math.round(ui.dispGems)), ui.gemPop);
        MtUiDraw.drawResourcePill(g, 340, 14, 150, 34, 'boss', `${profile.totalBossKills} 首领`);

        g.drawPath(W - 352, 15, chamferPath(188, 32, 7), { fillStyle: '#121B2F' }, { strokeStyle: 'rgba(212,175,106,0.38)', lineWidth: 1.1 });
        VfxDraw.drawText(g, ctx.channelLabel, W - 258, 23, 'bold 11.5px', MT_THEME.mutedText, 'transparent', 0, 'center');

        const setHov = registerHit('btn_settings', W - 154, 14, 78, 34, () => ctx.onOpenModal('settings'));
        MtUiDraw.drawButton(g, W - 154, 14, 78, 34, mtText(loc, '设置', 'Settings'), {
            variant: 'secondary',
            hovered: setHov,
            icon: 'gear',
            fontSize: 12,
        });
        const muteHov = registerHit('btn_mute', W - 68, 14, 48, 34, () => ctx.onToggleMute());
        MtUiDraw.drawButton(g, W - 68, 14, 48, 34, profile.audioMuted ? '静音' : '音效', {
            variant: 'secondary',
            hovered: muteHov,
            fontSize: 11.5,
        });

        // Title Crest
        MtUiDraw.drawOrnatePanel(g, W * 0.5 - 246, 68, 492, 60, { cut: 12, border: MT_THEME.goldFrame, filigree: true, alpha: 0.78 });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, 76, 214, mtText(loc, '星 穹 魔 塔', 'ARCANE SPIRE'));
        VfxDraw.drawText(g, 'ARCANE SPIRE · 3D 策略放置魔塔防御', W * 0.5, 104, 'bold 12px', MT_THEME.goldBright, 'transparent', 0, 'center');

        // Mode Switcher below Title
        const modes: Array<{ id: MtGameMode; label: string }> = [
            { id: 'campaign', label: '世界守塔' },
            { id: 'daily', label: '每日挑战' },
            { id: 'boss_rush', label: '四王车轮战' },
        ];
        modes.forEach((m, i) => {
            const mx = W * 0.5 - 210 + i * 144;
            const hov = registerHit(`mode_${m.id}`, mx, 136, 132, 32, () => ctx.onSelectMode(m.id));
            MtUiDraw.drawButton(g, mx, 136, 132, 32, m.label, {
                variant: ctx.selectedMode === m.id ? 'gold' : 'secondary',
                hovered: hov,
                cut: 6,
                fontSize: 12.5,
            });
        });

        // Left: Resume Checkpoint or Lab Monitor + Wardrobe
        const wardHov = registerHit('btn_wardrobe', 20, 76, 152, 42, () => ctx.onOpenModal('skins'));
        MtUiDraw.drawButton(g, 20, 76, 152, 42, '圣装与城堡外观', {
            variant: 'secondary',
            hovered: wardHov,
            icon: 'hat',
            iconColor: '#C084FC',
            fontSize: 12.5,
        });

        if (ctx.pendingCheckpoint) {
            const cp = ctx.pendingCheckpoint;
            MtUiDraw.drawOrnatePanel(g, 20, 128, 280, 96, { cut: 9, border: '#38BDF8', alpha: 0.94 });
            VfxDraw.drawText(g, `中断战局：世界${cp.worldIndex + 1} 第${cp.wave}波`, 34, 138, 'bold 13px', '#BAE6FD', 'transparent', 0, 'left');
            VfxDraw.drawText(g, `灵魂 +${cp.soulsEarned} · 宝石 +${cp.gemsEarned}`, 34, 160, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'left');
            const rHov = registerHit('btn_resume_cp', 34, 182, 160, 32, () => ctx.onResumeCheckpoint());
            MtUiDraw.drawButton(g, 34, 182, 160, 32, '恢复继续战斗', { variant: 'primary', hovered: rHov, fontSize: 12, time });
            const dHov = registerHit('btn_discard_cp', 204, 182, 82, 32, () => ctx.onDiscardCheckpoint());
            MtUiDraw.drawButton(g, 204, 182, 82, 32, '放弃', { variant: 'secondary', hovered: dHov, fontSize: 12 });
        } else if (profile.labQueue.length > 0) {
            const job = profile.labQueue[0];
            const spec = MT_LABS.find((l) => l.id === job.labId);
            const rem = Math.max(0, Math.ceil(job.durationSec - (Date.now() - job.startedAtMs) / 1000));
            MtUiDraw.drawOrnatePanel(g, 20, 128, 240, 54, { cut: 8, border: '#38BDF8', alpha: 0.9 });
            VfxDraw.drawText(g, `炼金研究：${spec?.nameZh ?? ''}`, 32, 136, 'bold 11.5px', '#BAE6FD', 'transparent', 0, 'left');
            const prog = Math.min(1, Math.max(0, (Date.now() - job.startedAtMs) / 1000 / Math.max(1, job.durationSec)));
            MtUiDraw.drawMetallicBar(g, 32, 156, 216, 15, prog, prog, '#38BDF8', '#E0F2FE', { label: `剩余 ${rem}s` });
        }

        // Right: Offline Earnings Banner
        if (ctx.offlinePending.souls > 0) {
            const ox = W - 294;
            const oy = 76;
            const hasIaa = ctx.isIaaMode && getAdRemainingToday(profile, 'offline_double') > 0;
            MtUiDraw.drawOrnatePanel(g, ox, oy, 274, hasIaa ? 104 : 72, { cut: 9, border: MT_THEME.soulPurple, filigree: true });
            VfxDraw.drawText(g, `离线挂机收益 (${ctx.offlinePending.elapsedMin}分钟)`, ox + 14, oy + 10, 'bold 12px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `+${ctx.offlinePending.souls} 灵魂紫液`, ox + 14, oy + 30, 'bold 15px', MT_THEME.soulPurple, 'transparent', 0, 'left');
            const claimHov = registerHit('btn_claim_offline', ox + 170, oy + 18, 90, 34, () => ctx.onClaimOffline(false));
            MtUiDraw.drawButton(g, ox + 170, oy + 18, 90, 34, '免费领取', { variant: 'gold', hovered: claimHov, fontSize: 12 });
            if (hasIaa) {
                const dblHov = registerHit('btn_claim_offline_2x', ox + 14, oy + 62, 246, 32, () => ctx.onClaimOffline(true));
                MtUiDraw.drawButton(g, ox + 14, oy + 62, 246, 32, `▶ 看激励视频 · 双倍 (+${ctx.offlinePending.souls * 2}魂)`, {
                    variant: 'iaa',
                    hovered: dblHov,
                    fontSize: 11.5,
                    time,
                });
            }
        }

        // World Selector Plate
        const ws = MT_WORLDS[profile.selectedWorld];
        const unlocked = ctx.selectedMode !== 'campaign' || isWorldUnlocked(profile, profile.selectedWorld);
        const bestW = profile.bestWaveByWorld[profile.selectedWorld] ?? 0;
        const wx = W * 0.5 - 234;
        const wy = H - 224;
        MtUiDraw.drawOrnatePanel(g, wx, wy, 468, 70, { cut: 10, border: unlocked ? ws.accentHex : '#475569', rivets: true });

        if (ctx.selectedMode === 'campaign') {
            const prevHov = registerHit('btn_world_prev', wx + 10, wy + 15, 42, 40, () => ctx.onSwitchWorld(-1));
            MtUiDraw.drawButton(g, wx + 10, wy + 15, 42, 40, '◀', { variant: 'secondary', hovered: prevHov, fontSize: 16 });
            const nextHov = registerHit('btn_world_next', wx + 416, wy + 15, 42, 40, () => ctx.onSwitchWorld(1));
            MtUiDraw.drawButton(g, wx + 416, wy + 15, 42, 40, '▶', { variant: 'secondary', hovered: nextHov, fontSize: 16 });
            VfxDraw.drawText(g, `世界 ${ws.index + 1} · ${ws.nameZh}${profile.selectedAscension > 0 ? ` · 飞升${profile.selectedAscension}` : ''}`, W * 0.5, wy + 9, 'bold 17px', unlocked ? MT_THEME.ivoryText : '#94A3B8', '#070B14', 1.6, 'center');
            const sub = unlocked ? `最高第 ${bestW} 波 · 收益×${ws.rewardMult.toFixed(1)} · ${ws.hazardTitleZh}` : `需世界 ${ws.index} 第 ${ws.unlockPrevWave} 波解锁`;
            VfxDraw.drawText(g, sub, W * 0.5, wy + 38, 'bold 12px', unlocked ? ws.accentHex : '#F87171', 'transparent', 0, 'center');
        } else if (ctx.selectedMode === 'daily') {
            VfxDraw.drawText(g, `每日全球同种挑战 · ${getTodayDayKey()}`, W * 0.5, wy + 10, 'bold 17px', '#7DD3FC', '#070B14', 1.5, 'center');
            VfxDraw.drawText(g, `今日最高：第 ${profile.bestDailyDay === getTodayDayKey() ? profile.bestDailyWave : 0} 波 · 固定同种词缀`, W * 0.5, wy + 38, 'bold 12px', MT_THEME.ivoryText, 'transparent', 0, 'center');
        } else {
            VfxDraw.drawText(g, '四王车轮战 · BOSS RUSH', W * 0.5, wy + 10, 'bold 17px', '#FDA4AF', '#070B14', 1.5, 'center');
            VfxDraw.drawText(g, profile.bestBossRushSec > 0 ? `最快通关 ${profile.bestBossRushSec}s` : '连战 4 大世界首领 · 首通奖 180 绿宝石', W * 0.5, wy + 38, 'bold 12px', '#FACC15', 'transparent', 0, 'center');
        }

        // Primary CTA
        const playHov = registerHit('btn_start_run', W * 0.5 - 150, H - 144, 300, 56, () => ctx.onStartRun());
        MtUiDraw.drawButton(g, W * 0.5 - 150, H - 144, 300, 56, unlocked ? (ctx.selectedMode === 'boss_rush' ? '迎战四王' : '开始守塔') : '尚未解锁', {
            subLabel: unlocked ? '第2波祝福三选一 · 超武觉醒 · 实时强化' : undefined,
            variant: 'primary',
            disabled: !unlocked,
            hovered: playHov,
            fontSize: 20,
            time,
        });

        // Full-bleed Bottom Navigation Dock (5 items)
        const dockY = H - 72;
        g.drawRect(vb.minX, dockY, vb.width, vb.maxY - dockY + 2, '#0B101E');
        g.drawLine(vb.minX, dockY, vb.maxX, dockY, MT_THEME.goldFrame, 1.6);

        const navItems = this._buildDockItems(profile, loc);
        const navW = 196;
        const gap = 14;
        const startX = (W - (navItems.length * navW + (navItems.length - 1) * gap)) * 0.5;
        navItems.forEach((item, idx) => {
            const nx = startX + idx * (navW + gap);
            const ny = dockY + 11;
            const hov = registerHit(`nav_${item.id}`, nx, ny, navW, 50, () => ctx.onOpenModal(item.id));
            MtUiDraw.drawButton(g, nx, ny, navW, 50, item.label, {
                subLabel: item.sub,
                variant: 'secondary',
                hovered: hov,
                pressed: ui.pressedId === `nav_${item.id}`,
                icon: item.icon,
                iconColor: item.iconCol,
                fontSize: 14,
            });
            if (item.badge) g.drawCircle(nx + navW - 12, ny + 10, 6.5, '#EF4444', '#FEF08A', 1.6);
        });
    }

    private _buildDockItems(
        profile: MtProfileData,
        loc: 'zh' | 'en'
    ): Array<{ id: MtLobbyModal; label: string; sub: string; icon: MtIconKind; iconCol: string; badge: boolean }> {
        const canWs = MT_WORKSHOP.some((w) => (profile.workshopLevels[w.id] ?? 0) < w.maxLevel && profile.souls >= getWorkshopSoulCost(profile, w.id));
        const canSkill = MT_SKILLS.some((s) => canUpgradeSkill(profile, s.id).ok);
        const canPull = profile.gems >= RUNE_PULL_1_COST || profile.dailySupplyDay !== getTodayDayKey();
        const canLab = profile.labQueue.length < profile.labSlotsUnlocked && profile.souls >= 35;
        const canClaimQ = profile.dailyQuests.some((q) => !q.claimed && q.progress >= q.target);
        const canClaimSeason = MT_SEASON_TIERS.some((t) => profile.seasonXp >= t.xpRequired && !profile.seasonClaimedTiers.includes(t.tier));

        return [
            { id: 'workshop', label: mtText(loc, '工坊', 'Forge'), sub: '永久属性', icon: 'sword', iconCol: '#FACC15', badge: canWs },
            { id: 'skills', label: mtText(loc, '技能', 'Skills'), sub: '三系法术', icon: 'flame', iconCol: '#FB923C', badge: canSkill },
            { id: 'runes', label: mtText(loc, '符文', 'Runes'), sub: `${profile.equippedRunes.length}/${profile.unlockedRuneSlots}槽`, icon: 'rune', iconCol: '#C084FC', badge: canPull },
            { id: 'lab', label: mtText(loc, '炼金', 'Lab'), sub: `${profile.labQueue.length}/${profile.labSlotsUnlocked}队列`, icon: 'flask', iconCol: '#38BDF8', badge: canLab },
            { id: 'journey', label: mtText(loc, '征程', 'Pass'), sub: '季票·榜', icon: 'crown', iconCol: '#34D399', badge: canClaimQ || canClaimSeason },
        ];
    }

    /** Project 3D combat overlays (lightning, HP bars, shrines, drops) into active viewport! */
    public renderBattleOverlay3DTo2D(g: Laya.Graphics, ctx: MtHudContext): void {
        const { vp, scene3d, model, time, smiteBolts } = ctx;
        const W = vp.width;
        const H = vp.height;

        // Chain lightning arcs
        for (let i = 0; i < model.chains.length; i++) {
            const c = model.chains[i];
            vp.projectWorldToVirtualInto(scene3d.camera, c.x1, 1.15, c.z1, this._projA);
            vp.projectWorldToVirtualInto(scene3d.camera, c.x2, 1.15, c.z2, this._projB);
            if (this._projA.visible && this._projB.visible) {
                VfxDraw.drawLightning(g, this._projA.x, this._projA.y, this._projB.x, this._projB.y, c.colorHex, '#FFFFFF', 6, 12, i + time * 30, 3);
            }
        }

        // Sky-to-Ground Tap-Smite Lightning Bolts
        for (let i = 0; i < smiteBolts.length; i++) {
            const b = smiteBolts[i];
            if (b.life <= 0) continue;
            vp.projectWorldToVirtualInto(scene3d.camera, b.wx, 0.45, b.wz, this._projA);
            if (!this._projA.visible) continue;
            const tx = this._projA.x;
            const ty = this._projA.y;
            const ratio = Math.max(0, Math.min(1, b.life / b.maxLife));
            const topX = tx + Math.sin(b.seed * 1.7) * 52;
            const dynSeed = b.seed + Math.floor(time * 42);
            VfxDraw.withAlpha(g, Math.min(1, ratio * 1.45), () => {
                VfxDraw.drawLightning(g, topX, -12, tx, ty, b.color, '#FFFFFF', 10, 22 * (0.45 + 0.55 * ratio), dynSeed, b.thickness * (0.65 + 0.55 * ratio));
                const ringR = 14 + (1 - ratio) * 44;
                g.drawCircle(tx, ty, ringR, undefined, b.color, 3.0 * ratio);
                VfxDraw.drawGlowCircle(g, tx, ty, 32 * ratio, b.color, 0.65 * ratio);
            });
        }

        // Directional Edge Threat Glow
        const hpRatio = model.hp / Math.max(1, model.maxHp);
        this._edgeScratch.length = 0;
        for (let i = 0; i < model.edgeThreats.length; i++) {
            const th = model.edgeThreats[i];
            this._edgeScratch.push({ angleRad: th.angleRad, life: th.timer, maxLife: th.maxTimer, intensity: th.intensity });
        }
        UiKit.drawEdgeThreatGlow(g, W, H, this._edgeScratch, ctx.phase === 'play' ? hpRatio : 1, time);

        // Overhead Micro-HP Bars for Elites / Golems / Siege / Priests / Treasure Goblins
        for (let i = 0; i < model.enemies.length; i++) {
            const e = model.enemies[i];
            if (!e.alive || e.kind === 'boss') continue;
            if (e.kind !== 'golem' && e.kind !== 'siege' && e.kind !== 'priest' && e.kind !== 'treasure' && !e.elite) continue;
            const headY = e.kind === 'golem' || e.kind === 'siege' ? 2.55 : 2.15;
            vp.projectWorldToVirtualInto(scene3d.camera, e.x, headY, e.z, this._projA);
            if (!this._projA.visible) continue;
            const bw = e.kind === 'treasure' || e.elite ? 62 : 48;
            const bh = 7;
            const bx = this._projA.x - bw * 0.5;
            const by = this._projA.y - 6;
            const ratio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
            g.drawPath(bx, by, roundRectPath(bw, bh, 3), { fillStyle: '#090D18' }, { strokeStyle: e.kind === 'treasure' ? '#FDE047' : e.elite ? '#FACC15' : '#94A3B8', lineWidth: 1.1 });
            if (ratio > 0.01) {
                g.drawPath(bx + 1.5, by + 1.5, roundRectPath(Math.max(3, (bw - 3) * ratio), bh - 3, 2), {
                    fillStyle: e.kind === 'treasure' ? '#FACC15' : e.elite ? '#F59E0B' : '#FB7185',
                });
            }
            if (e.kind === 'treasure') {
                VfxDraw.drawCrispText(g, '偷金地精!', this._projA.x, by - 14, 'bold 10.5px', '#FEF08A', 'center', 0.85);
            } else if (e.elite) {
                VfxDraw.drawCrispText(g, '精英', this._projA.x, by - 13, 'bold 10px', '#FEF08A', 'center', 0.8);
            }
        }

        // Floating Tower HP & Shield Bar above Mage hat
        vp.projectWorldToVirtualInto(scene3d.camera, 0, 4.75, 0, this._projA);
        if (this._projA.visible) {
            const bw = vp.isPortrait ? 136 : 124;
            const bx = this._projA.x - bw * 0.5;
            const by = this._projA.y - 12;
            const shieldRatio = model.shield / Math.max(1, model.maxHp);
            MtUiDraw.drawMetallicBar(g, bx, by, bw, 19, hpRatio, model.hpTrail, '#EC4899', '#FBCFE8', {
                shieldRatio,
                label: `${formatCompactNumber(model.hp)}${model.shield > 0 ? ` +${formatCompactNumber(model.shield)}` : ''}`,
            });
        }

        // Shrines & Void Obelisk floating badges
        for (let i = 0; i < model.crystals.length; i++) {
            const c = model.crystals[i];
            if (!c.alive) continue;
            vp.projectWorldToVirtualInto(scene3d.camera, c.x, 2.95, c.z, this._projA);
            if (this._projA.visible) {
                const cx = this._projA.x;
                const cy = this._projA.y + Math.sin(time * 6 + i) * 4;
                const col = c.kind === 'obelisk' ? '#E879F9' : c.kind === 'gold' ? '#FACC15' : '#38BDF8';
                const lbl = c.kind === 'obelisk' ? '✦ 点碎破无敌!' : c.kind === 'gold' ? '✦ 点破金晶!' : '⚡ 点破超载!';
                g.drawPath(cx - 58, cy - 13, roundRectPath(116, 24, 12), { fillStyle: 'rgba(10,16,30,0.88)' }, { strokeStyle: col, lineWidth: 1.5 });
                VfxDraw.drawCrispText(g, lbl, cx, cy - 8, 'bold 11.5px', col, 'center', 0.8);
            }
        }

        // Focus Lock Reticle
        if (model.focusTargetId !== null) {
            const focusEnemy = model.enemies.find((e) => e.alive && e.id === model.focusTargetId);
            if (focusEnemy) {
                const topY = focusEnemy.kind === 'boss' ? 3.4 : focusEnemy.kind === 'golem' ? 2.4 : 1.85;
                vp.projectWorldToVirtualInto(scene3d.camera, focusEnemy.x, topY, focusEnemy.z, this._projA);
                if (this._projA.visible) {
                    const fx = this._projA.x;
                    const fy = this._projA.y;
                    const r = 14 + Math.sin(time * 10) * 2;
                    g.drawCircle(fx, fy, r, undefined, '#FACC15', 2);
                    VfxDraw.drawCrispText(g, '集火', fx, fy - r - 16, 'bold 10.5px', '#FEF08A', 'center', 0.85);
                }
            }
        }

        // Floating Currency & Crit Drops
        for (let i = 0; i < model.drops.length; i++) {
            const d = model.drops[i];
            vp.projectWorldToVirtualInto(scene3d.camera, d.x, d.y, d.z, this._projA);
            if (!this._projA.visible) continue;
            const a = Math.min(1, (d.timer / d.maxTimer) * 1.6);
            VfxDraw.withAlpha(g, a, () => {
                const px = this._projA.x;
                const py = this._projA.y;
                if (d.kind === 'gold') {
                    MtUiDraw.drawCurrencyIcon(g, px - 18, py + 7, 6.5, 'gold');
                    VfxDraw.drawText(g, d.text, px - 8, py, 'bold 13px', '#FEF08A', '#0A0D14', 1.8, 'left');
                } else if (d.kind === 'soul') {
                    MtUiDraw.drawCurrencyIcon(g, px - 18, py + 7, 6.5, 'soul');
                    VfxDraw.drawText(g, d.text, px - 8, py, 'bold 13px', '#E9D5FF', '#0A0D14', 1.8, 'left');
                } else if (d.kind === 'gem') {
                    MtUiDraw.drawCurrencyIcon(g, px - 24, py + 8, 7, 'gem');
                    VfxDraw.drawText(g, d.text, px - 12, py, 'bold 14px', '#6EE7B7', '#062019', 2, 'left');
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

    /** Render Battle HUD (9:16 Single-Hand Portrait 2×3 Deck OR 16:9 Landscape 3×2 Deck). */
    public renderBattleHud(g: Laya.Graphics, ctx: MtHudContext): void {
        if (ctx.vp.isPortrait) this._renderBattlePortrait(g, ctx);
        else this._renderBattleLandscape(g, ctx);
    }

    private _renderBattlePortrait(g: Laya.Graphics, ctx: MtHudContext): void {
        const { vp, model, profile, ui, scene3d, time, registerHit } = ctx;
        const W = vp.width; // 720
        const H = vp.height; // 1280
        const vb = vp.virtualBounds;
        const topY = Math.max(8, vp.safeTop);

        // 1. Compact Top Information Strip
        const stripH = topY + 90;
        VfxDraw.withAlpha(g, 0.82, () => g.drawRect(vb.minX, vb.minY, vb.width, stripH - vb.minY, '#0A0F1D'));
        VfxDraw.withAlpha(g, 0.45, () => g.drawLine(vb.minX, stripH, vb.maxX, stripH, MT_THEME.goldFrame, 1.3));

        // Row 1: Currencies + Speed + Pause
        MtUiDraw.drawResourcePill(g, 12, topY + 4, 146, 36, 'gold', formatCompactNumber(Math.round(ui.dispGold)), ui.goldPop);
        MtUiDraw.drawResourcePill(g, 164, topY + 4, 124, 36, 'soul', `+${formatCompactNumber(Math.round(ui.dispSouls))}`, ui.soulPop);
        MtUiDraw.drawResourcePill(g, 294, topY + 4, 108, 36, 'gem', `+${Math.round(ui.dispGems)}`, ui.gemPop);

        const rightEnd = W - 12 - (vp.capsuleRightInset > 60 ? vp.capsuleRightInset : 0);
        const pauseHov = registerHit('btn_pause', rightEnd - 62, topY + 4, 62, 36, () => ctx.onTogglePause());
        MtUiDraw.drawButton(g, rightEnd - 62, topY + 4, 62, 36, ctx.paused ? '继续' : '暂停', { variant: 'secondary', hovered: pauseHov, fontSize: 12.5 });

        const spdHov = registerHit('btn_speed', rightEnd - 134, topY + 4, 66, 36, () => ctx.onCycleSpeed());
        MtUiDraw.drawButton(g, rightEnd - 134, topY + 4, 66, 36, `${model.speedMode}×`, {
            variant: model.speedMode > 1 ? 'gold' : 'secondary',
            hovered: spdHov,
            fontSize: 13.5,
        });

        // Row 2: Wave Progress Bar + Auto-Buy Toggle
        const isBossWave = model.mode === 'boss_rush' || model.wave % 5 === 0;
        const waveProg = model.inBreather
            ? 1
            : Math.min(1, Math.max(0.06, 1 - (model.enemiesRemainingToSpawn + model.getAliveEnemyCount()) / Math.max(8, 10 + model.wave * 2.5)));
        const hasAutoLab = (profile.labLevels.lab_auto_buy ?? 0) > 0;
        const waveW = hasAutoLab ? W - 134 : W - 24;
        const modePrefix = model.mode === 'daily' ? '每日' : model.mode === 'boss_rush' ? '四王' : `W${model.worldIndex + 1}`;
        MtUiDraw.drawMetallicBar(g, 12, topY + 48, waveW, 32, waveProg, waveProg, isBossWave ? '#E11D48' : '#7C3AED', isBossWave ? '#FDA4AF' : '#DDD6FE', {
            border: isBossWave ? '#FDA4AF' : MT_THEME.goldFrame,
            label: `${modePrefix} · 第 ${model.wave} 波${isBossWave ? ' [首领]' : ''}${model.inBreather ? ' · 休整' : ''}`,
        });
        if (hasAutoLab) {
            const autoHov = registerHit('btn_autobuy', W - 114, topY + 48, 102, 32, () => ctx.onToggleAutoBuy());
            MtUiDraw.drawButton(g, W - 114, topY + 48, 102, 32, profile.autoBuyEnabled ? '自动买:开' : '自动买:关', {
                variant: profile.autoBuyEnabled ? 'primary' : 'secondary',
                hovered: autoHov,
                cut: 6,
                fontSize: 11.5,
            });
        }

        // 2. Winged Boss Bar + Counterplay Bar OR Biome Hazard Strip
        let topOverlayY = stripH + 8;
        const boss = model.getActiveBoss();
        if (boss) {
            MtUiDraw.drawWingedBossBar(
                g,
                W * 0.5,
                topOverlayY,
                W - 60,
                `${model.worldSpec.bossNameZh} · 第 ${model.wave} 波`,
                boss.hp / Math.max(1, boss.maxHp),
                scene3d.bossTrail,
                `${formatCompactNumber(boss.hp)} / ${formatCompactNumber(boss.maxHp)}`,
                { phase2: boss.phase2, chilled: boss.chillTimer > 0, burning: boss.burnTimer > 0, time }
            );
            topOverlayY += 54;
            if (boss.bossSlamWindup > 0) {
                const castProg = 1 - Math.max(0, boss.bossSlamWindup) / 0.85;
                MtUiDraw.drawBossSlamBar(g, W * 0.5, topOverlayY, W - 60, castProg, boss.bossSlamSmiteHits ?? 0, time);
                topOverlayY += 30;
            } else if (boss.bossArchetype === 'void_weaver' && model.hasActiveVoidObelisk()) {
                MtUiDraw.drawOrnatePanel(g, 30, topOverlayY, W - 60, 26, { cut: 6, border: '#E879F9', alpha: 0.92 });
                VfxDraw.drawCrispText(g, '⚠ 虚空方尖碑护体(-75%伤) · 点击紫晶方尖碑破无敌!', W * 0.5, topOverlayY + 6, 'bold 11.5px', '#F5D0FE', 'center', 0.85);
                topOverlayY += 30;
            } else if (boss.bossCryoArmor && boss.bossCryoArmor > 0) {
                MtUiDraw.drawOrnatePanel(g, 30, topOverlayY, W - 60, 26, { cut: 6, border: '#38BDF8', alpha: 0.92 });
                VfxDraw.drawCrispText(g, '❄ 寒晶护甲(-50%伤) · 释放[Q]陨爆或火环瞬破护甲!', W * 0.5, topOverlayY + 6, 'bold 11.5px', '#BAE6FD', 'center', 0.85);
                topOverlayY += 30;
            }
        } else if (model.hazardActiveLabel) {
            MtUiDraw.drawOrnatePanel(g, 40, topOverlayY, W - 80, 28, { cut: 7, border: '#F59E0B', alpha: 0.88 });
            VfxDraw.drawCrispText(g, model.hazardActiveLabel, W * 0.5, topOverlayY + 7, 'bold 11.5px', '#FDE68A', 'center', 0.8);
            topOverlayY += 34;
        }

        // Compact Boons / Evolutions Badges & Kill Streak
        if (model.killStreak >= 5) {
            MtUiDraw.drawOrnatePanel(g, W - 144, topOverlayY, 132, 28, { cut: 7, border: '#FACC15', alpha: 0.88 });
            VfxDraw.drawText(g, `连杀 ×${model.killStreak}`, W - 78, topOverlayY + 6, 'bold 13px', '#FEF08A', 'transparent', 0, 'center');
        }
        const activeBoonIds = Object.keys(model.boonStacks).filter((k) => (model.boonStacks[k as keyof typeof model.boonStacks] ?? 0) > 0);
        for (let i = 0; i < Math.min(6, activeBoonIds.length); i++) {
            const bid = activeBoonIds[i];
            const spec = MT_BOON_MAP[bid as keyof typeof MT_BOON_MAP];
            if (!spec) continue;
            const bx = 12 + i * 34;
            const rs = RARITY_STYLE[spec.rarity];
            g.drawPath(bx, topOverlayY, chamferPath(28, 28, 5), { fillStyle: '#0E1629' }, { strokeStyle: rs.border, lineWidth: 1.3 });
            MtIcons.draw(g, BOON_ICONS[bid] ?? 'flame', bx + 14, topOverlayY + 14, 8.5, rs.border, '#FFFFFF');
        }

        // First-Run Onboarding Chip (non-blocking)
        if (!profile.onboardingDone && model.wave <= 2 && ctx.phase === 'play' && !boss) {
            const stepText =
                model.upgradesBoughtRun === 0
                    ? '指引 1/3 · 点下方金色按钮升级魔导伤害（支持长按）'
                    : model.ultMeteorCd <= 0
                      ? '指引 2/3 · 点右侧「天穹陨爆」轰杀敌群，点屏放天雷！'
                      : '指引 3/3 · 第2波解锁三选一祝福，第5波迎战首领！';
            MtUiDraw.drawOrnatePanel(g, 24, topOverlayY + 34, W - 48, 30, { cut: 7, border: '#FACC15', alpha: 0.90 });
            VfxDraw.drawText(g, stepText, W * 0.5, topOverlayY + 42, 'bold 12px', '#FEF08A', 'transparent', 0, 'center');
        }

        // 3. Bottom 37% Ergonomic 2-Col × 3-Row Upgrade Deck
        const deckH = 382 + vp.safeBottom;
        const deckY = H - deckH;

        // Floating Tactical Row right above Deck: Left [F] Target + Live DPS | Right [Q] & [E] Thumb Ultimates (10px clear above ×1/×5/MAX!)
        this._renderUltimatePod(g, ctx, W - 122, deckY - 186, 'ult_meteor', '天穹陨爆', '[Q]', 'meteor', model.ultMeteorCd, MT_ULT_METEOR_CD * model.stats.spellCdMult, '#F97316', ctx.onCastUltMeteor);
        this._renderUltimatePod(g, ctx, W - 122, deckY - 114, 'ult_frost', '凛冬圣盾', '[E]', 'frost', model.ultFrostCd, MT_ULT_FROST_CD * model.stats.spellCdMult, '#38BDF8', ctx.onCastUltFrost);

        const prioNames: Record<MtTargetPriority, string> = { closest: '最近', strongest: '最强', boss: '首领', low_hp: '残血' };
        const prioHov = registerHit('prio_cycle', 12, deckY - 82, 134, 34, () => ctx.onCycleTargetPrio());
        MtUiDraw.drawButton(g, 12, deckY - 82, 134, 34, `锁敌:${prioNames[model.targetPriority]}`, { variant: 'secondary', hovered: prioHov, cut: 7, fontSize: 12.5 });

        const odActive = model.overdriveTimer > 0;
        const dpsText = odActive ? `⚡超载 ${model.overdriveTimer.toFixed(1)}s` : `秒伤 ${formatCompactNumber(Math.round(model.liveDps))}/s`;
        g.drawPath(154, deckY - 82, chamferPath(176, 34, 7), { fillStyle: odActive ? '#3B2308' : '#0E1629' }, { strokeStyle: odActive ? '#FACC15' : 'rgba(56,189,248,0.52)', lineWidth: 1.4 });
        VfxDraw.drawCrispText(g, dpsText, 242, deckY - 72, 'bold 12px', odActive ? '#FEF08A' : '#7DD3FC', 'center', 0.8);

        // Full-bleed Deck Surface
        g.drawRect(vb.minX, deckY, vb.width, vb.maxY - deckY + 2, '#0C1221');
        g.drawLine(vb.minX, deckY, vb.maxX, deckY, MT_THEME.goldFrame, 1.8);

        // Tabs (Attack / Defense / Utility) + Bulk Mode (×1 / ×5 / MAX) docked cleanly at top of deck
        const tabs: Array<{ id: MtUpgradeTab; label: string; accent: string }> = [
            { id: 'attack', label: '攻击', accent: '#F43F5E' },
            { id: 'defense', label: '防御', accent: '#38BDF8' },
            { id: 'utility', label: '辅助', accent: '#4ADE80' },
        ];
        tabs.forEach((t, idx) => {
            const tx = 14 + idx * 144;
            const ty = deckY - 40;
            const active = model.activeTab === t.id;
            const hov = registerHit(`tab_${t.id}`, tx, ty, 136, 40, () => ctx.onSwitchTab(t.id));
            g.drawPath(
                tx,
                ty,
                chamferPath(136, 40, 8, 8, 0, 0),
                { fillStyle: active ? '#1A243C' : hov ? '#141D32' : '#0E1525' },
                { strokeStyle: active ? t.accent : 'rgba(212,175,106,0.42)', lineWidth: active ? 2 : 1.2 }
            );
            if (active) g.drawRect(tx + 8, ty + 2, 120, 3.5, t.accent);
            VfxDraw.drawText(g, t.label, tx + 68, ty + 11, 'bold 15px', active ? MT_THEME.ivoryText : MT_THEME.mutedText, 'transparent', 0, 'center');
        });

        const bulks: Array<{ mode: MtBulkMode; label: string }> = [
            { mode: 1, label: '×1' },
            { mode: 5, label: '×5' },
            { mode: 99, label: 'MAX' },
        ];
        bulks.forEach((b, idx) => {
            const bx = W - 210 + idx * 66;
            const by = deckY - 36;
            const hov = registerHit(`bulk_${b.mode}`, bx, by, 60, 32, () => ctx.onSwitchBulk(b.mode));
            MtUiDraw.drawButton(g, bx, by, 60, 32, b.label, { variant: model.bulkMode === b.mode ? 'gold' : 'secondary', hovered: hov, cut: 6, fontSize: 12.5 });
        });

        // 2-Col × 3-Row Ergonomic Upgrade Cards (each 340×110 -> huge mobile thumb hitboxes!)
        const tabUpgrades = MT_UPGRADES.filter((u) => u.tab === model.activeTab);
        const tabAccent = model.activeTab === 'attack' ? '#F43F5E' : model.activeTab === 'defense' ? '#38BDF8' : '#4ADE80';
        const cardW = 340;
        const cardH = 110;
        const gapX = 14;
        const gapY = 12;
        const sx0 = (W - (cardW * 2 + gapX)) * 0.5;
        const sy0 = deckY + 14;

        tabUpgrades.forEach((u, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const cx = sx0 + col * (cardW + gapX);
            const cy = sy0 + row * (cardH + gapY);
            const lv = model.upgradeLevels[u.id] ?? 0;
            const isMax = lv >= u.maxLevel;
            const plan = model.getUpgradePurchasePlan(u.id);
            const affordable = !isMax && plan.count > 0 && model.gold >= plan.totalCost;
            const hitId = `upg_${u.id}`;

            const doBuy = () => ctx.onBuyUpgrade(u.id, hitId);
            const hov = registerHit(hitId, cx, cy, cardW, cardH, doBuy, { onHold: doBuy });
            const pop = ui.getPop(hitId);
            const wigX = ui.getWiggleX(hitId);

            MtUiDraw.drawOrnatePanel(g, cx + wigX, cy, cardW, cardH, {
                cut: 9,
                border: pop > 0.1 ? '#FEF08A' : affordable ? MT_THEME.goldFrame : '#2C3A55',
                borderW: hov || pop > 0.1 ? 2 : affordable ? 1.6 : 1.1,
            });

            // Icon Well
            g.drawPath(cx + wigX + 10, cy + 12, chamferPath(46, 46, 6), { fillStyle: '#090F1E' }, { strokeStyle: affordable ? tabAccent : '#2A3752', lineWidth: 1.3 });
            MtIcons.draw(g, UPGRADE_ICONS[u.id], cx + wigX + 33, cy + 35, 13.5, affordable ? tabAccent : '#64748B', '#FFF8E6');

            // Name, Level & Live Stat
            VfxDraw.drawText(g, u.nameZh, cx + wigX + 66, cy + 10, 'bold 16px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `Lv.${lv}`, cx + wigX + cardW - 14, cy + 12, 'bold 12.5px', MT_THEME.goldBright, 'transparent', 0, 'right');
            VfxDraw.drawText(g, model.formatUpgradeValue(u.id), cx + wigX + 66, cy + 36, 'bold 15px', '#38BDF8', 'transparent', 0, 'left');

            // Full-width Bottom Buy Bar inside card (extra easy to tap!)
            const btnLabel = isMax ? '已满级' : `${formatCompactNumber(plan.totalCost)} 金${plan.count > 1 ? ` (+${plan.count})` : ''}`;
            MtUiDraw.drawButton(g, cx + wigX + 10, cy + 64, cardW - 20, 36, btnLabel, {
                variant: affordable ? 'gold' : 'secondary',
                disabled: !affordable,
                hovered: hov,
                pressed: ui.pressedId === hitId,
                pop,
                cut: 7,
                fontSize: 14,
            });
        });
    }

    private _renderBattleLandscape(g: Laya.Graphics, ctx: MtHudContext): void {
        const { vp, model, profile, ui, scene3d, time, registerHit } = ctx;
        const W = vp.width; // 1280
        const H = vp.height; // 720
        const vb = vp.virtualBounds;

        // 1. Full-bleed Top Information Strip
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(vb.minX, vb.minY, vb.width, 54 - vb.minY, '#0A0F1D'));
        VfxDraw.withAlpha(g, 0.45, () => g.drawLine(vb.minX, 54, vb.maxX, 54, MT_THEME.goldFrame, 1.2));

        MtUiDraw.drawResourcePill(g, 14, 10, 140, 34, 'gold', formatCompactNumber(Math.round(ui.dispGold)), ui.goldPop);
        MtUiDraw.drawResourcePill(g, 162, 10, 128, 34, 'soul', `+${formatCompactNumber(Math.round(ui.dispSouls))}`, ui.soulPop);
        MtUiDraw.drawResourcePill(g, 298, 10, 118, 34, 'gem', `+${Math.round(ui.dispGems)}`, ui.gemPop);

        // Active Boons + Evolutions Strip
        const activeBoonIds = Object.keys(model.boonStacks).filter((k) => (model.boonStacks[k as keyof typeof model.boonStacks] ?? 0) > 0);
        let stripX = 14;
        for (let i = 0; i < Math.min(6, activeBoonIds.length); i++) {
            const bid = activeBoonIds[i];
            const spec = MT_BOON_MAP[bid as keyof typeof MT_BOON_MAP];
            if (!spec) continue;
            const rs = RARITY_STYLE[spec.rarity];
            registerHit(`hud_boon_${bid}`, stripX, 60, 30, 30, () => {}, { tooltip: `${spec.nameZh}\n${spec.descZh}` });
            g.drawPath(stripX, 60, chamferPath(30, 30, 5), { fillStyle: '#0E1629' }, { strokeStyle: rs.border, lineWidth: 1.3 });
            MtIcons.draw(g, BOON_ICONS[bid] ?? 'flame', stripX + 15, 75, 9, rs.border, '#FFFFFF');
            stripX += 35;
        }
        if (model.activeSynergyTags.length > 0) {
            const tag = model.activeSynergyTags[0];
            const tw = Math.max(122, tag.length * 11 + 18);
            g.drawPath(stripX + 4, 62, chamferPath(tw, 26, 6), { fillStyle: '#1C142B' }, { strokeStyle: '#FACC15', lineWidth: 1.2 });
            VfxDraw.drawText(g, `✦ ${tag}`, stripX + 4 + tw * 0.5, 68, 'bold 10.5px', '#FEF08A', 'transparent', 0, 'center');
        }

        // Center Wave Bar
        const isBossWave = model.mode === 'boss_rush' || model.wave % 5 === 0;
        const waveProg = model.inBreather
            ? 1
            : Math.min(1, Math.max(0.06, 1 - (model.enemiesRemainingToSpawn + model.getAliveEnemyCount()) / Math.max(8, 10 + model.wave * 2.5)));
        MtUiDraw.drawMetallicBar(g, W * 0.5 - 150, 11, 300, 32, waveProg, waveProg, isBossWave ? '#E11D48' : '#7C3AED', isBossWave ? '#FDA4AF' : '#DDD6FE', {
            border: isBossWave ? '#FDA4AF' : MT_THEME.goldFrame,
            label: `世界${model.worldIndex + 1} · 第 ${model.wave} 波${isBossWave ? ' [首领波]' : ''}${model.inBreather ? ' · 休整' : ''}`,
        });

        // Right Controls
        const hasAutoLab = (profile.labLevels.lab_auto_buy ?? 0) > 0;
        if (hasAutoLab) {
            const autoHov = registerHit('btn_autobuy', W - 266, 10, 100, 34, () => ctx.onToggleAutoBuy());
            MtUiDraw.drawButton(g, W - 266, 10, 100, 34, profile.autoBuyEnabled ? '自动买:开' : '自动买:关', {
                variant: profile.autoBuyEnabled ? 'primary' : 'secondary',
                hovered: autoHov,
                fontSize: 12,
            });
        }
        const spdHov = registerHit('btn_speed', W - 156, 10, 68, 34, () => ctx.onCycleSpeed());
        MtUiDraw.drawButton(g, W - 156, 10, 68, 34, `${model.speedMode}× 速`, { variant: model.speedMode > 1 ? 'gold' : 'secondary', hovered: spdHov, fontSize: 13 });
        const pauseHov = registerHit('btn_pause', W - 78, 10, 64, 34, () => ctx.onTogglePause());
        MtUiDraw.drawButton(g, W - 78, 10, 64, 34, ctx.paused ? '继续' : '暂停', { variant: 'secondary', hovered: pauseHov, fontSize: 13 });

        if (model.killStreak >= 5) {
            MtUiDraw.drawOrnatePanel(g, W - 160, 64, 146, 30, { cut: 7, border: '#FACC15', alpha: 0.88 });
            VfxDraw.drawText(g, `连杀 ×${model.killStreak}`, W - 87, 71, 'bold 13px', '#FEF08A', 'transparent', 0, 'center');
        }

        const boss = model.getActiveBoss();
        if (boss) {
            MtUiDraw.drawWingedBossBar(g, W * 0.5, 62, 438, `${model.worldSpec.bossNameZh} · 第 ${model.wave} 波首领`, boss.hp / Math.max(1, boss.maxHp), scene3d.bossTrail, `${formatCompactNumber(boss.hp)} / ${formatCompactNumber(boss.maxHp)}`, {
                phase2: boss.phase2,
                chilled: boss.chillTimer > 0,
                burning: boss.burnTimer > 0,
                time,
            });
            if (boss.bossSlamWindup > 0) {
                MtUiDraw.drawBossSlamBar(g, W * 0.5, 118, 438, 1 - Math.max(0, boss.bossSlamWindup) / 0.85, boss.bossSlamSmiteHits ?? 0, time);
            }
        } else if (model.hazardActiveLabel) {
            MtUiDraw.drawOrnatePanel(g, W * 0.5 - 210, 62, 420, 28, { cut: 7, border: '#F59E0B', alpha: 0.88 });
            VfxDraw.drawCrispText(g, model.hazardActiveLabel, W * 0.5, 69, 'bold 11.5px', '#FDE68A', 'center', 0.8);
        }

        // Right-Side Ultimates
        this._renderUltimatePod(g, ctx, W - 122, H - 338, 'ult_meteor', '天穹陨爆', '[Q]', 'meteor', model.ultMeteorCd, MT_ULT_METEOR_CD * model.stats.spellCdMult, '#F97316', ctx.onCastUltMeteor);
        this._renderUltimatePod(g, ctx, W - 122, H - 270, 'ult_frost', '凛冬圣盾', '[E]', 'frost', model.ultFrostCd, MT_ULT_FROST_CD * model.stats.spellCdMult, '#38BDF8', ctx.onCastUltFrost);

        // Full-bleed Bottom Upgrade Deck (164px)
        const deckH = 164;
        const deckY = H - deckH;
        g.drawRect(vb.minX, deckY, vb.width, vb.maxY - deckY + 2, '#0C1221');
        g.drawLine(vb.minX, deckY, vb.maxX, deckY, MT_THEME.goldFrame, 1.8);

        const tabs: Array<{ id: MtUpgradeTab; key: string; label: string; accent: string }> = [
            { id: 'attack', key: '1', label: '攻击', accent: '#F43F5E' },
            { id: 'defense', key: '2', label: '防御', accent: '#38BDF8' },
            { id: 'utility', key: '3', label: '辅助', accent: '#4ADE80' },
        ];
        tabs.forEach((t, idx) => {
            const tx = 16 + idx * 132;
            const ty = deckY - 36;
            const active = model.activeTab === t.id;
            const hov = registerHit(`tab_${t.id}`, tx, ty, 124, 36, () => ctx.onSwitchTab(t.id));
            g.drawPath(tx, ty, chamferPath(124, 36, 8, 8, 0, 0), { fillStyle: active ? '#1A243C' : hov ? '#141D32' : '#0E1525' }, { strokeStyle: active ? t.accent : 'rgba(212,175,106,0.4)', lineWidth: active ? 2 : 1.2 });
            if (active) g.drawRect(tx + 8, ty + 2, 108, 3, t.accent);
            VfxDraw.drawText(g, `[${t.key}] ${t.label}`, tx + 62, ty + 10, 'bold 14px', active ? MT_THEME.ivoryText : MT_THEME.mutedText, 'transparent', 0, 'center');
        });

        const prioNames: Record<MtTargetPriority, string> = { closest: '最近', strongest: '最强', boss: '首领', low_hp: '残血' };
        const prioHov = registerHit('prio_cycle', 426, deckY - 32, 136, 28, () => ctx.onCycleTargetPrio());
        MtUiDraw.drawButton(g, 426, deckY - 32, 136, 28, `[F] 锁敌: ${prioNames[model.targetPriority]}`, { variant: 'secondary', hovered: prioHov, cut: 6, fontSize: 11.5 });

        const odActive = model.overdriveTimer > 0;
        g.drawPath(574, deckY - 32, chamferPath(264, 28, 6), { fillStyle: odActive ? '#3B2308' : '#0E1629' }, { strokeStyle: odActive ? '#FACC15' : 'rgba(56,189,248,0.52)', lineWidth: 1.4 });
        VfxDraw.drawCrispText(
            g,
            odActive ? `⚡ 超载 ${model.overdriveTimer.toFixed(1)}s · ${formatCompactNumber(Math.round(model.liveDps))}/s` : `秒伤 ${formatCompactNumber(Math.round(model.liveDps))}/s · 点战场天雷`,
            706,
            deckY - 25,
            'bold 11.5px',
            odActive ? '#FEF08A' : '#7DD3FC',
            'center',
            0.75
        );

        const bulks: Array<{ mode: MtBulkMode; label: string }> = [
            { mode: 1, label: '×1' },
            { mode: 5, label: '×5' },
            { mode: 99, label: 'MAX' },
        ];
        bulks.forEach((b, idx) => {
            const bx = W - 216 + idx * 68;
            const hov = registerHit(`bulk_${b.mode}`, bx, deckY - 32, 62, 28, () => ctx.onSwitchBulk(b.mode));
            MtUiDraw.drawButton(g, bx, deckY - 32, 62, 28, b.label, { variant: model.bulkMode === b.mode ? 'gold' : 'secondary', hovered: hov, cut: 6, fontSize: 12 });
        });

        // 3×2 Upgrade Cards
        const tabUpgrades = MT_UPGRADES.filter((u) => u.tab === model.activeTab);
        const tabAccent = model.activeTab === 'attack' ? '#F43F5E' : model.activeTab === 'defense' ? '#38BDF8' : '#4ADE80';
        const cardW = 382;
        const cardH = 68;
        const gridStartX = (W - (cardW * 3 + 32)) * 0.5;
        tabUpgrades.forEach((u, idx) => {
            const cx = gridStartX + (idx % 3) * (cardW + 16);
            const cy = deckY + 9 + Math.floor(idx / 3) * (cardH + 10);
            const lv = model.upgradeLevels[u.id] ?? 0;
            const isMax = lv >= u.maxLevel;
            const plan = model.getUpgradePurchasePlan(u.id);
            const affordable = !isMax && plan.count > 0 && model.gold >= plan.totalCost;
            const hitId = `upg_${u.id}`;
            const doBuy = () => ctx.onBuyUpgrade(u.id, hitId);
            const hov = registerHit(hitId, cx, cy, cardW, cardH, doBuy, { onHold: doBuy });
            const pop = ui.getPop(hitId);
            const wigX = ui.getWiggleX(hitId);

            MtUiDraw.drawOrnatePanel(g, cx + wigX, cy, cardW, cardH, { cut: 8, border: pop > 0.1 ? '#FEF08A' : affordable ? MT_THEME.goldFrame : '#2C3A55', borderW: hov ? 1.85 : 1.4 });
            g.drawPath(cx + wigX + 10, cy + 10, chamferPath(46, 48, 6), { fillStyle: '#090F1E' }, { strokeStyle: affordable ? tabAccent : '#2A3752', lineWidth: 1.2 });
            MtIcons.draw(g, UPGRADE_ICONS[u.id], cx + wigX + 33, cy + 34, 13, affordable ? tabAccent : '#64748B', '#FFF8E6');
            VfxDraw.drawText(g, u.nameZh, cx + wigX + 66, cy + 7, 'bold 14.5px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `Lv.${lv}`, cx + wigX + 148, cy + 9, 'bold 11.5px', MT_THEME.goldBright, 'transparent', 0, 'left');
            VfxDraw.drawText(g, u.descZh, cx + wigX + 66, cy + 27, '11px', MT_THEME.subtleText, 'transparent', 0, 'left');
            const curVal = model.formatUpgradeValue(u.id);
            const nextVal = hov && !isMax ? model.formatUpgradeNextValue(u.id, Math.max(1, plan.count)) : '';
            VfxDraw.drawText(g, nextVal && nextVal !== curVal ? `${curVal} → ${nextVal}` : curVal, cx + wigX + 66, cy + 45, 'bold 13.5px', nextVal ? '#4ADE80' : '#38BDF8', 'transparent', 0, 'left');
            MtUiDraw.drawButton(g, cx + wigX + cardW - 116, cy + 11, 104, 46, isMax ? '已满级' : `${formatCompactNumber(plan.totalCost)} 金`, {
                subLabel: isMax ? undefined : plan.count > 1 ? `+${plan.count} 级` : '升级',
                variant: affordable ? 'gold' : 'secondary',
                disabled: !affordable,
                hovered: hov,
                pressed: ui.pressedId === hitId,
                pop,
                cut: 7,
                fontSize: 13,
            });
        });
    }

    private _renderUltimatePod(
        g: Laya.Graphics,
        ctx: MtHudContext,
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
        const hov = ctx.registerHit(id, x, y, 108, 56, onClick);
        const px = x + ctx.ui.getWiggleX(id);
        const py = y + (ctx.ui.pressedId === id ? 2 : hov && ready ? -2 : 0);
        const pop = ctx.ui.getPop(id);

        VfxDraw.withAlpha(g, ready ? 1 : 0.78, () => {
            MtUiDraw.drawOrnatePanel(g, px, py, 108, 56, {
                cut: 9,
                border: pop > 0.1 ? '#FEF08A' : ready ? accent : '#334155',
                borderW: ready ? (hov ? 2.4 : 1.9) : 1.2,
            });
            if (ready) {
                const pulse = 0.14 + Math.sin(ctx.time * 5.2) * 0.08;
                VfxDraw.withAlpha(g, pulse, () => g.drawPath(px + 2, py + 2, chamferPath(104, 52, 8), { fillStyle: accent }));
            }
            const icx = px + 26;
            const icy = py + 28;
            g.drawCircle(icx, icy, 16, '#090F1E', ready ? accent : '#334155', 1.6);
            MtIcons.draw(g, icon, icx, icy, 10.5, ready ? accent : '#64748B', '#FFFFFF');
            if (!ready) {
                MtUiDraw.drawRadialArc(g, icx, icy, 16, Math.max(0, Math.min(1, 1 - cd / Math.max(0.1, maxCd))), accent, 2.6);
            }
            VfxDraw.drawText(g, label, px + 76, py + 11, 'bold 12px', ready ? MT_THEME.ivoryText : MT_THEME.mutedText, 'transparent', 0, 'center');
            VfxDraw.drawText(g, ready ? `${hotkey} 就绪` : `${cd.toFixed(1)}s`, px + 76, py + 32, 'bold 11.5px', ready ? accent : '#94A3B8', 'transparent', 0, 'center');
        });
    }
}
