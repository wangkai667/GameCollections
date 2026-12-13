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
    formatCompactNumber,
    getAdRemainingToday,
    getTodayDayKey,
    isWorldUnlocked,
    MT_BOON_MAP,
    MT_LABS,
    MT_SEASON_TIERS,
    MT_UPGRADES,
    MT_WORLDS,
    MtGameMode,
    MtProfileData,
    MtRunCheckpoint,
    MtUpgradeId,
    MtUpgradeTab,
    mtText,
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

        // Full-bleed sleek obsidian-glass top bar
        const barH = topY + 52;
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(vb.minX, vb.minY, vb.width, barH - vb.minY, '#080D1A'));
        VfxDraw.withAlpha(g, 0.42, () => g.drawLine(vb.minX, barH, vb.maxX, barH, MT_THEME.goldFrame, 1.2));

        // Unified Top Resource Rail (clears WeChat top-right capsule cleanly!)
        const pillW = vp.capsuleRightInset > 60 ? 140 : 158;
        MtUiDraw.drawResourcePill(g, 14, topY + 6, pillW, 36, 'soul', formatCompactNumber(Math.round(ui.dispSouls)), ui.soulPop);
        MtUiDraw.drawResourcePill(g, 22 + pillW, topY + 6, pillW - 6, 36, 'gem', formatCompactNumber(Math.round(ui.dispGems)), ui.gemPop);
        if (vp.capsuleRightInset <= 60) {
            MtUiDraw.drawResourcePill(g, 24 + pillW * 2, topY + 6, 126, 36, 'boss', `${profile.totalBossKills}`);
        }

        // Top-right Settings & Vector Mute (positioned below capsule if WeChat capsule present)
        const ctrlY = vp.capsuleRightInset > 60 ? barH + 10 : topY + 6;
        const setHov = registerHit('btn_settings', W - 148, ctrlY, 80, 36, () => ctx.onOpenModal('settings'));
        MtUiDraw.drawButton(g, W - 148, ctrlY, 80, 36, mtText(loc, '设置', 'Set'), {
            variant: 'secondary',
            hovered: setHov,
            pressed: ui.pressedId === 'btn_settings',
            icon: 'gear',
            fontSize: 12.5,
        });
        const muteHov = registerHit('btn_mute', W - 62, ctrlY, 48, 36, () => ctx.onToggleMute());
        MtUiDraw.drawButton(g, W - 62, ctrlY, 48, 36, '', {
            variant: 'secondary',
            hovered: muteHov,
            pressed: ui.pressedId === 'btn_mute',
            icon: profile.audioMuted ? 'sound_off' : 'sound_on',
            iconColor: profile.audioMuted ? '#94A3B8' : MT_THEME.goldBright,
        });

        // Side Wardrobe Quick Button (top-left below bar)
        const wardHov = registerHit('btn_wardrobe', 14, barH + 10, 124, 36, () => ctx.onOpenModal('skins'));
        MtUiDraw.drawButton(g, 14, barH + 10, 124, 36, mtText(loc, '外观圣装', 'Skins'), {
            variant: 'secondary',
            hovered: wardHov,
            pressed: ui.pressedId === 'btn_wardrobe',
            icon: 'hat',
            iconColor: '#C084FC',
            fontSize: 13,
        });

        // Floating Sculpted Golden Fantasy Title Emblem (open sky behind — zero enclosing pill/box!)
        const titleY = barH + 56;
        VfxDraw.drawText(g, mtText(loc, '星 穹 魔 塔', 'ARCANE SPIRE'), W * 0.5, titleY + 2, 'bold 34px', '#FAF0D2', '#070B14', 3.6, 'center');
        // Ornate filigree underline + tracked subtitle (zero monetization jargon!)
        const divY = titleY + 46;
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawLine(W * 0.5 - 160, divY, W * 0.5 - 86, divY, MT_THEME.goldFrame, 1.3);
            g.drawLine(W * 0.5 + 86, divY, W * 0.5 + 160, divY, MT_THEME.goldFrame, 1.3);
        });
        g.drawPoly(W * 0.5 - 80, divY, [0, -3.5, 3.5, 0, 0, 3.5, -3.5, 0], MT_THEME.goldBright);
        g.drawPoly(W * 0.5 + 80, divY, [0, -3.5, 3.5, 0, 0, 3.5, -3.5, 0], MT_THEME.goldBright);
        VfxDraw.drawText(
            g,
            mtText(loc, 'A R C A N E   S P I R E', '3 D   T O W E R   D E F E N S E'),
            W * 0.5,
            titleY + 40,
            'bold 11.5px',
            MT_THEME.goldBright,
            '#070B14',
            1.6,
            'center'
        );

        // Unified Sleek 3-Mode Segmented Pill Bar (Campaign / Daily Seed / Boss Rush)
        const modeY = titleY + 76;
        const modes: Array<{ id: MtGameMode; label: string; accent: string }> = [
            { id: 'campaign', label: mtText(loc, '世界守塔', 'Worlds'), accent: '#4ADE80' },
            { id: 'daily', label: mtText(loc, '每日挑战', 'Daily'), accent: '#38BDF8' },
            { id: 'boss_rush', label: mtText(loc, '四王车轮', 'Boss Rush'), accent: '#F43F5E' },
        ];
        const segW = 608;
        const segX = (W - segW) * 0.5;
        MtUiDraw.drawGlassCard(g, segX, modeY, segW, 44, { cut: 10, fill: '#0A101E', border: 'rgba(214,182,114,0.34)', alpha: 0.90 });
        const mW = 196;
        const mGap = 6;
        modes.forEach((m, i) => {
            const mx = segX + 4 + i * (mW + mGap);
            const act = ctx.selectedMode === m.id;
            const hov = registerHit(`mode_${m.id}`, mx, modeY + 4, mW, 36, () => ctx.onSelectMode(m.id));
            if (act) {
                MtUiDraw.drawButton(g, mx, modeY + 4, mW, 36, m.label, {
                    variant: 'cost',
                    hovered: hov,
                    cut: 7,
                    fontSize: 14,
                });
            } else {
                if (hov) {
                    VfxDraw.withAlpha(g, 0.25, () => g.drawPath(mx, modeY + 4, chamferPath(mW, 36, 7), { fillStyle: '#243352' }));
                }
                VfxDraw.drawText(g, m.label, mx + mW * 0.5, modeY + 14, 'bold 13.5px', hov ? MT_THEME.ivoryText : MT_THEME.mutedText, 'transparent', 0, 'center');
            }
        });

        // Optional Resume Interrupted Run / Offline Earnings / Active Lab Banner
        let stackY = modeY + 54;
        if (ctx.pendingCheckpoint) {
            const cp = ctx.pendingCheckpoint;
            MtUiDraw.drawOrnatePanel(g, 24, stackY, W - 48, 80, { cut: 10, border: '#38BDF8', filigree: true, alpha: 0.94 });
            VfxDraw.drawText(g, `发现中断战局 · 世界${cp.worldIndex + 1} 第 ${cp.wave} 波`, 42, stackY + 12, 'bold 14.5px', '#BAE6FD', 'transparent', 0, 'left');
            VfxDraw.drawText(g, `已累计 ${formatCompactNumber(cp.soulsEarned)} 灵魂 · ${cp.gemsEarned} 宝石`, 42, stackY + 38, '12px', MT_THEME.mutedText, 'transparent', 0, 'left');
            const resHov = registerHit('btn_resume_cp', W - 246, stackY + 18, 132, 44, () => ctx.onResumeCheckpoint());
            MtUiDraw.drawButton(g, W - 246, stackY + 18, 132, 44, '恢复战斗', { variant: 'primary', hovered: resHov, fontSize: 14, time });
            const disHov = registerHit('btn_discard_cp', W - 104, stackY + 18, 68, 44, () => ctx.onDiscardCheckpoint());
            MtUiDraw.drawButton(g, W - 104, stackY + 18, 68, 44, '放弃', { variant: 'secondary', hovered: disHov, fontSize: 13 });
            stackY += 90;
        } else if (ctx.offlinePending.souls > 0) {
            const hasIaa = ctx.isIaaMode && getAdRemainingToday(profile, 'offline_double') > 0;
            MtUiDraw.drawOrnatePanel(g, 24, stackY, W - 48, hasIaa ? 104 : 72, { cut: 10, border: MT_THEME.soulPurple, alpha: 0.92 });
            VfxDraw.drawText(g, `离线挂机收益 (${ctx.offlinePending.elapsedMin}分钟)`, 42, stackY + 11, 'bold 13px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `+${ctx.offlinePending.souls} 灵魂紫液`, 42, stackY + 34, 'bold 16.5px', MT_THEME.soulPurple, 'transparent', 0, 'left');
            const claimHov = registerHit('btn_claim_offline', W - 146, stackY + 16, 108, 40, () => ctx.onClaimOffline(false));
            MtUiDraw.drawButton(g, W - 146, stackY + 16, 108, 40, '免费领取', { variant: 'cost', hovered: claimHov, fontSize: 13 });
            if (hasIaa) {
                const dblHov = registerHit('btn_claim_offline_2x', 42, stackY + 60, W - 84, 34, () => ctx.onClaimOffline(true));
                MtUiDraw.drawButton(g, 42, stackY + 60, W - 84, 34, `双倍领取 (+${ctx.offlinePending.souls * 2} 魂)`, {
                    variant: 'iaa',
                    hovered: dblHov,
                    icon: 'play_video',
                    iconColor: '#FFFBEB',
                    fontSize: 13,
                    time,
                });
            }
            stackY += hasIaa ? 114 : 82;
        } else if (profile.labQueue.length > 0) {
            const job = profile.labQueue[0];
            const spec = MT_LABS.find((l) => l.id === job.labId);
            const rem = Math.max(0, Math.ceil(job.durationSec - (Date.now() - job.startedAtMs) / 1000));
            MtUiDraw.drawGlassCard(g, 24, stackY, 310, 54, { cut: 8, border: '#38BDF8', alpha: 0.90 });
            VfxDraw.drawText(g, `炼金研究：${spec?.nameZh ?? ''}`, 38, stackY + 8, 'bold 12px', '#BAE6FD', 'transparent', 0, 'left');
            const prog = Math.min(1, Math.max(0, (Date.now() - job.startedAtMs) / 1000 / Math.max(1, job.durationSec)));
            MtUiDraw.drawMetallicBar(g, 38, stackY + 28, 282, 16, prog, prog, '#38BDF8', '#E0F2FE', { label: `剩余 ${rem}s` });
        }

        // Bottom Anchor Block: World/Mode Plate + Primary CTA + Unified Obsidian-Glass 5-Slot Dock
        const dockH = 92 + vp.safeBottom;
        const dockY = H - dockH;

        // World / Mode Selector Card
        const cardH = 98;
        const cardY = dockY - 186;
        const ws = MT_WORLDS[profile.selectedWorld];
        const unlocked = ctx.selectedMode !== 'campaign' || isWorldUnlocked(profile, profile.selectedWorld);
        const bestW = profile.bestWaveByWorld[profile.selectedWorld] ?? 0;

        MtUiDraw.drawOrnatePanel(g, 24, cardY, W - 48, cardH, {
            cut: 12,
            border: unlocked ? ws.accentHex : '#475569',
            rivets: true,
            alpha: 0.92,
        });

        if (ctx.selectedMode === 'campaign') {
            const prevHov = registerHit('btn_world_prev', 36, cardY + 24, 48, 50, () => ctx.onSwitchWorld(-1));
            MtUiDraw.drawButton(g, 36, cardY + 24, 48, 50, '', { variant: 'secondary', hovered: prevHov, icon: 'chevron_l', iconColor: MT_THEME.goldBright });
            const nextHov = registerHit('btn_world_next', W - 84, cardY + 24, 48, 50, () => ctx.onSwitchWorld(1));
            MtUiDraw.drawButton(g, W - 84, cardY + 24, 48, 50, '', { variant: 'secondary', hovered: nextHov, icon: 'chevron_r', iconColor: MT_THEME.goldBright });

            const ascText = profile.selectedAscension > 0 ? ` · 飞升${profile.selectedAscension}` : '';
            VfxDraw.drawText(
                g,
                `世界 ${ws.index + 1} · ${ws.nameZh}${ascText}`,
                W * 0.5,
                cardY + 10,
                'bold 19.5px',
                unlocked ? MT_THEME.ivoryText : '#94A3B8',
                '#070B14',
                1.8,
                'center'
            );
            const sub = unlocked
                ? `最高第 ${bestW} 波 · 收益 ×${(ws.rewardMult * (1 + profile.selectedAscension * 0.45)).toFixed(1)} · 首领:${ws.bossNameZh}`
                : `需在世界 ${ws.index} 抵御至第 ${ws.unlockPrevWave} 波解锁`;
            VfxDraw.drawText(g, sub, W * 0.5, cardY + 42, 'bold 12.5px', unlocked ? ws.accentHex : '#F87171', 'transparent', 0, 'center');
            const hazLines = MtUiDraw.wrapTextLines(`词缀：${ws.hazardTitleZh} — ${ws.hazardDescZh}`, W - 188, '11px', 1);
            VfxDraw.drawText(g, hazLines[0] ?? '', W * 0.5, cardY + 67, '11px', MT_THEME.mutedText, 'transparent', 0, 'center');

            // Ascension toggle pill if unlocked!
            if (profile.maxAscensionUnlocked > 0) {
                const ascHov = registerHit('btn_asc_cycle', W - 196, cardY - 34, 172, 28, () => ctx.onSwitchAscension(1));
                MtUiDraw.drawButton(g, W - 196, cardY - 34, 172, 28, `飞升阶数 ${profile.selectedAscension}/${profile.maxAscensionUnlocked}`, {
                    variant: profile.selectedAscension > 0 ? 'cost' : 'secondary',
                    hovered: ascHov,
                    icon: 'crown',
                    cut: 6,
                    fontSize: 11.5,
                });
            }
        } else if (ctx.selectedMode === 'daily') {
            VfxDraw.drawText(g, `每日全球同种挑战 · ${getTodayDayKey()}`, W * 0.5, cardY + 12, 'bold 18.5px', '#7DD3FC', '#070B14', 1.6, 'center');
            VfxDraw.drawText(g, `今日最高纪录：第 ${profile.bestDailyDay === getTodayDayKey() ? profile.bestDailyWave : 0} 波 · 固定随机种子`, W * 0.5, cardY + 42, 'bold 12.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');
            VfxDraw.drawText(g, '全服同图同词缀，完成第 3 波即获成就与季票双倍积分', W * 0.5, cardY + 68, '11px', MT_THEME.mutedText, 'transparent', 0, 'center');
        } else {
            VfxDraw.drawText(g, '四王车轮战 · BOSS RUSH', W * 0.5, cardY + 12, 'bold 19px', '#FDA4AF', '#070B14', 1.6, 'center');
            const bestBr = profile.bestBossRushSec > 0 ? `最快通关 ${profile.bestBossRushSec} 秒` : '尚未通关 · 首通奖励 180 绿宝石';
            VfxDraw.drawText(g, bestBr, W * 0.5, cardY + 42, 'bold 13px', '#FACC15', 'transparent', 0, 'center');
            VfxDraw.drawText(g, '连续迎战 巨兽 → 蝎王 → 冰魔像 → 虚空织梦者（开局赠180金）', W * 0.5, cardY + 68, '11px', MT_THEME.mutedText, 'transparent', 0, 'center');
        }

        // Single High-Contrast Primary CTA (Emerald Satin Hero Button!)
        const ctaY = dockY - 76;
        const ctaLabel =
            !unlocked
                ? '尚未解锁'
                : ctx.selectedMode === 'daily'
                  ? '开始每日挑战'
                  : ctx.selectedMode === 'boss_rush'
                    ? '迎战四大首领'
                    : mtText(loc, '开始守塔', 'PLAY DEFENSE');
        const playHov = registerHit('btn_start_run', 56, ctaY, W - 112, 62, () => ctx.onStartRun());
        MtUiDraw.drawButton(g, 56, ctaY, W - 112, 62, ctaLabel, {
            subLabel: unlocked ? '单手点雷破阵 · 第2波三选一 · 超武觉醒' : undefined,
            variant: 'primary',
            disabled: !unlocked,
            hovered: playHov,
            pressed: ui.pressedId === 'btn_start_run',
            fontSize: 21,
            time,
        });

        // Unified Sleek Full-Bleed Obsidian-Glass 5-Slot Bottom Navigation Bar (no 5 heavy nested boxes!)
        VfxDraw.withAlpha(g, 0.95, () => g.drawRect(vb.minX, dockY, vb.width, vb.maxY - dockY + 2, '#080D1A'));
        g.drawLine(vb.minX, dockY, vb.maxX, dockY, MT_THEME.goldFrame, 1.5);
        VfxDraw.withAlpha(g, 0.22, () => g.drawLine(vb.minX, dockY + 1.5, vb.maxX, dockY + 1.5, '#FFF8E6', 1));

        const navItems = this._buildDockItems(profile, loc);
        const navW = Math.floor((W - 24) / navItems.length);
        const startX = (W - navW * navItems.length) * 0.5;
        navItems.forEach((item, idx) => {
            const nx = startX + idx * navW;
            const ny = dockY + 6;
            const nh = 78;
            const hov = registerHit(`nav_${item.id}`, nx, ny, navW, nh, () => ctx.onOpenModal(item.id));
            if (hov || ui.pressedId === `nav_${item.id}`) {
                VfxDraw.withAlpha(g, 0.45, () => {
                    g.drawPath(nx + 4, ny + 2, chamferPath(navW - 8, nh - 4, 8), { fillStyle: '#1C2A48' }, { strokeStyle: 'rgba(214,182,114,0.45)', lineWidth: 1 });
                });
            }
            if (idx > 0) {
                VfxDraw.withAlpha(g, 0.16, () => g.drawLine(nx, ny + 14, nx, ny + nh - 14, MT_THEME.goldFrame, 1));
            }
            // Subtle icon glow disc
            VfxDraw.withAlpha(g, 0.14, () => g.drawCircle(nx + navW * 0.5, ny + 25, 19, item.iconCol));
            MtIcons.draw(g, item.icon, nx + navW * 0.5, ny + 25, 14, item.iconCol, '#FFF8E6');
            VfxDraw.drawCrispText(g, item.label, nx + navW * 0.5, ny + 44, 'bold 13px', hov ? '#FEF08A' : MT_THEME.ivoryText, 'center', 0.7);
            VfxDraw.drawText(g, item.sub, nx + navW * 0.5, ny + 61, '10px', MT_THEME.subtleText, 'transparent', 0, 'center');
            if (item.badge) {
                g.drawCircle(nx + navW * 0.5 + 18, ny + 12, 5.5, '#F43F5E', '#FEF08A', 1.5);
            }
        });
    }

    private _renderLobbyLandscape(g: Laya.Graphics, ctx: MtHudContext): void {
        const { vp, profile, ui, time, registerHit } = ctx;
        const W = vp.width; // 1280
        const H = vp.height; // 720
        const vb = vp.virtualBounds;
        const loc = profile.locale;

        // Full-bleed Sleek Top Bar
        VfxDraw.withAlpha(g, 0.78, () => g.drawRect(vb.minX, vb.minY, vb.width, 56 - vb.minY, '#080D1A'));
        VfxDraw.withAlpha(g, 0.42, () => g.drawLine(vb.minX, 56, vb.maxX, 56, MT_THEME.goldFrame, 1.2));

        MtUiDraw.drawResourcePill(g, 20, 11, 152, 34, 'soul', formatCompactNumber(Math.round(ui.dispSouls)), ui.soulPop);
        MtUiDraw.drawResourcePill(g, 182, 11, 148, 34, 'gem', formatCompactNumber(Math.round(ui.dispGems)), ui.gemPop);
        MtUiDraw.drawResourcePill(g, 340, 11, 150, 34, 'boss', `${profile.totalBossKills} 首领`);

        if (ctx.channelLabel) {
            MtUiDraw.drawGlassCard(g, W - 322, 12, 156, 32, { cut: 7, border: 'rgba(214,182,114,0.30)', shadow: false });
            VfxDraw.drawText(g, ctx.channelLabel, W - 244, 20, 'bold 11.5px', MT_THEME.mutedText, 'transparent', 0, 'center');
        }

        const setHov = registerHit('btn_settings', W - 154, 11, 82, 34, () => ctx.onOpenModal('settings'));
        MtUiDraw.drawButton(g, W - 154, 11, 82, 34, mtText(loc, '设置', 'Settings'), {
            variant: 'secondary',
            hovered: setHov,
            icon: 'gear',
            fontSize: 12,
        });
        const muteHov = registerHit('btn_mute', W - 64, 11, 44, 34, () => ctx.onToggleMute());
        MtUiDraw.drawButton(g, W - 64, 11, 44, 34, '', {
            variant: 'secondary',
            hovered: muteHov,
            icon: profile.audioMuted ? 'sound_off' : 'sound_on',
            iconColor: profile.audioMuted ? '#94A3B8' : MT_THEME.goldBright,
        });

        // Floating Golden Fantasy Title Emblem (zero enclosing box!)
        VfxDraw.withAlpha(g, 0.34, () => g.drawPath(W * 0.5 - 210, 62, roundRectPath(420, 60, 30), { fillStyle: '#060A14' }));
        VfxDraw.drawText(g, mtText(loc, '星 穹 魔 塔', 'ARCANE SPIRE'), W * 0.5, 66, 'bold 28px', '#FAF0D2', '#090D18', 3.0, 'center');
        VfxDraw.drawCrispText(g, 'A R C A N E   S P I R E  ·  3 D  魔 塔 防 御', W * 0.5, 100, 'bold 11px', MT_THEME.goldBright, 'center', 0.85);

        // Unified Sleek Mode Switcher below Title
        const modes: Array<{ id: MtGameMode; label: string }> = [
            { id: 'campaign', label: '世界守塔' },
            { id: 'daily', label: '每日挑战' },
            { id: 'boss_rush', label: '四王车轮战' },
        ];
        MtUiDraw.drawGlassCard(g, W * 0.5 - 210, 126, 420, 36, { cut: 8, fill: '#0A101E', border: 'rgba(214,182,114,0.34)', alpha: 0.90 });
        modes.forEach((m, i) => {
            const mx = W * 0.5 - 206 + i * 138;
            const act = ctx.selectedMode === m.id;
            const hov = registerHit(`mode_${m.id}`, mx, 130, 134, 28, () => ctx.onSelectMode(m.id));
            if (act) {
                MtUiDraw.drawButton(g, mx, 130, 134, 28, m.label, { variant: 'cost', hovered: hov, cut: 6, fontSize: 12.5 });
            } else {
                VfxDraw.drawText(g, m.label, mx + 67, 137, 'bold 12px', hov ? MT_THEME.ivoryText : MT_THEME.mutedText, 'transparent', 0, 'center');
            }
        });

        // Left: Resume Checkpoint or Lab Monitor + Wardrobe
        const wardHov = registerHit('btn_wardrobe', 20, 70, 152, 40, () => ctx.onOpenModal('skins'));
        MtUiDraw.drawButton(g, 20, 70, 152, 40, '圣装与城堡外观', {
            variant: 'secondary',
            hovered: wardHov,
            icon: 'hat',
            iconColor: '#C084FC',
            fontSize: 12.5,
        });

        if (ctx.pendingCheckpoint) {
            const cp = ctx.pendingCheckpoint;
            MtUiDraw.drawOrnatePanel(g, 20, 122, 280, 96, { cut: 9, border: '#38BDF8', alpha: 0.94 });
            VfxDraw.drawText(g, `中断战局：世界${cp.worldIndex + 1} 第${cp.wave}波`, 34, 132, 'bold 13px', '#BAE6FD', 'transparent', 0, 'left');
            VfxDraw.drawText(g, `灵魂 +${cp.soulsEarned} · 宝石 +${cp.gemsEarned}`, 34, 154, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'left');
            const rHov = registerHit('btn_resume_cp', 34, 176, 160, 32, () => ctx.onResumeCheckpoint());
            MtUiDraw.drawButton(g, 34, 176, 160, 32, '恢复继续战斗', { variant: 'primary', hovered: rHov, fontSize: 12, time });
            const dHov = registerHit('btn_discard_cp', 204, 176, 82, 32, () => ctx.onDiscardCheckpoint());
            MtUiDraw.drawButton(g, 204, 176, 82, 32, '放弃', { variant: 'secondary', hovered: dHov, fontSize: 12 });
        } else if (profile.labQueue.length > 0) {
            const job = profile.labQueue[0];
            const spec = MT_LABS.find((l) => l.id === job.labId);
            const rem = Math.max(0, Math.ceil(job.durationSec - (Date.now() - job.startedAtMs) / 1000));
            MtUiDraw.drawGlassCard(g, 20, 122, 240, 54, { cut: 8, border: '#38BDF8', alpha: 0.90 });
            VfxDraw.drawText(g, `炼金研究：${spec?.nameZh ?? ''}`, 32, 130, 'bold 11.5px', '#BAE6FD', 'transparent', 0, 'left');
            const prog = Math.min(1, Math.max(0, (Date.now() - job.startedAtMs) / 1000 / Math.max(1, job.durationSec)));
            MtUiDraw.drawMetallicBar(g, 32, 150, 216, 15, prog, prog, '#38BDF8', '#E0F2FE', { label: `剩余 ${rem}s` });
        }

        // Right: Offline Earnings Banner
        if (ctx.offlinePending.souls > 0) {
            const ox = W - 294;
            const oy = 70;
            const hasIaa = ctx.isIaaMode && getAdRemainingToday(profile, 'offline_double') > 0;
            MtUiDraw.drawOrnatePanel(g, ox, oy, 274, hasIaa ? 104 : 72, { cut: 9, border: MT_THEME.soulPurple, filigree: true });
            VfxDraw.drawText(g, `离线挂机收益 (${ctx.offlinePending.elapsedMin}分钟)`, ox + 14, oy + 10, 'bold 12px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `+${ctx.offlinePending.souls} 灵魂紫液`, ox + 14, oy + 30, 'bold 15px', MT_THEME.soulPurple, 'transparent', 0, 'left');
            const claimHov = registerHit('btn_claim_offline', ox + 170, oy + 18, 90, 34, () => ctx.onClaimOffline(false));
            MtUiDraw.drawButton(g, ox + 170, oy + 18, 90, 34, '免费领取', { variant: 'cost', hovered: claimHov, fontSize: 12 });
            if (hasIaa) {
                const dblHov = registerHit('btn_claim_offline_2x', ox + 14, oy + 62, 246, 32, () => ctx.onClaimOffline(true));
                MtUiDraw.drawButton(g, ox + 14, oy + 62, 246, 32, `双倍领取 (+${ctx.offlinePending.souls * 2}魂)`, {
                    variant: 'iaa',
                    hovered: dblHov,
                    icon: 'play_video',
                    iconColor: '#FFFBEB',
                    fontSize: 11.5,
                    time,
                });
            }
        }

        // World Selector Plate (+ Ascension Toggle Parity!)
        const ws = MT_WORLDS[profile.selectedWorld];
        const unlocked = ctx.selectedMode !== 'campaign' || isWorldUnlocked(profile, profile.selectedWorld);
        const bestW = profile.bestWaveByWorld[profile.selectedWorld] ?? 0;
        const wx = W * 0.5 - 234;
        const wy = H - 222;
        MtUiDraw.drawOrnatePanel(g, wx, wy, 468, 68, { cut: 10, border: unlocked ? ws.accentHex : '#475569', rivets: true, alpha: 0.92 });

        if (ctx.selectedMode === 'campaign') {
            const prevHov = registerHit('btn_world_prev', wx + 10, wy + 14, 42, 40, () => ctx.onSwitchWorld(-1));
            MtUiDraw.drawButton(g, wx + 10, wy + 14, 42, 40, '', { variant: 'secondary', hovered: prevHov, icon: 'chevron_l', iconColor: MT_THEME.goldBright });
            const nextHov = registerHit('btn_world_next', wx + 416, wy + 14, 42, 40, () => ctx.onSwitchWorld(1));
            MtUiDraw.drawButton(g, wx + 416, wy + 14, 42, 40, '', { variant: 'secondary', hovered: nextHov, icon: 'chevron_r', iconColor: MT_THEME.goldBright });
            VfxDraw.drawText(g, `世界 ${ws.index + 1} · ${ws.nameZh}${profile.selectedAscension > 0 ? ` · 飞升${profile.selectedAscension}` : ''}`, W * 0.5, wy + 9, 'bold 17px', unlocked ? MT_THEME.ivoryText : '#94A3B8', '#070B14', 1.6, 'center');
            const sub = unlocked ? `最高第 ${bestW} 波 · 收益×${(ws.rewardMult * (1 + profile.selectedAscension * 0.45)).toFixed(1)} · ${ws.hazardTitleZh}` : `需世界 ${ws.index} 第 ${ws.unlockPrevWave} 波解锁`;
            VfxDraw.drawText(g, sub, W * 0.5, wy + 38, 'bold 12px', unlocked ? ws.accentHex : '#F87171', 'transparent', 0, 'center');

            if (profile.maxAscensionUnlocked > 0) {
                const ascHov = registerHit('btn_asc_cycle', wx + 468 - 166, wy - 32, 166, 26, () => ctx.onSwitchAscension(1));
                MtUiDraw.drawButton(g, wx + 468 - 166, wy - 32, 166, 26, `飞升 ${profile.selectedAscension}/${profile.maxAscensionUnlocked}`, {
                    variant: profile.selectedAscension > 0 ? 'cost' : 'secondary',
                    hovered: ascHov,
                    icon: 'crown',
                    cut: 6,
                    fontSize: 11,
                });
            }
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
        VfxDraw.withAlpha(g, 0.94, () => g.drawRect(vb.minX, dockY, vb.width, vb.maxY - dockY + 2, '#080D1A'));
        g.drawLine(vb.minX, dockY, vb.maxX, dockY, MT_THEME.goldFrame, 1.5);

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
            if (item.badge) g.drawCircle(nx + navW - 12, ny + 10, 5.5, '#F43F5E', '#FEF08A', 1.5);
        });
    }

    private _buildDockItems(
        profile: MtProfileData,
        loc: 'zh' | 'en'
    ): Array<{ id: MtLobbyModal; label: string; sub: string; icon: MtIconKind; iconCol: string; badge: boolean }> {
        // Only surface meaningful notification dots for genuine free daily supply or ready claimable rewards (zero 5-tab red-dot spam!)
        const freeDailyPullReady = profile.dailySupplyDay !== getTodayDayKey();
        const canClaimQ = profile.dailyQuests.some((q) => !q.claimed && q.progress >= q.target);
        const canClaimSeason = MT_SEASON_TIERS.some((t) => profile.seasonXp >= t.xpRequired && !profile.seasonClaimedTiers.includes(t.tier));

        return [
            { id: 'workshop', label: mtText(loc, '工坊', 'Forge'), sub: '永久属性', icon: 'sword', iconCol: '#FACC15', badge: false },
            { id: 'skills', label: mtText(loc, '技能', 'Skills'), sub: '三系法术', icon: 'flame', iconCol: '#FB923C', badge: false },
            { id: 'runes', label: mtText(loc, '符文', 'Runes'), sub: `${profile.equippedRunes.length}/${profile.unlockedRuneSlots}槽`, icon: 'rune', iconCol: '#C084FC', badge: freeDailyPullReady },
            { id: 'lab', label: mtText(loc, '炼金', 'Lab'), sub: `${profile.labQueue.length}/${profile.labSlotsUnlocked}队列`, icon: 'flask', iconCol: '#38BDF8', badge: false },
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

        // Subtle Screen-Edge Elemental Atmosphere (Frost Ward crystalline rim & Overdrive golden corner pulse!)
        if (ctx.phase === 'play') {
            const vb = vp.virtualBounds;
            const frostRing = model.rings.find((r) => r.kind === 'frost');
            if (frostRing) {
                const fa = Math.min(1, frostRing.timer / Math.max(0.01, frostRing.maxTimer));
                const rimW = 14;
                VfxDraw.withAlpha(g, 0.22 * fa, () => {
                    g.drawRect(vb.minX, vb.minY, vb.width, rimW, '#67E8F9');
                    g.drawRect(vb.minX, vb.maxY - rimW, vb.width, rimW, '#67E8F9');
                    g.drawRect(vb.minX, vb.minY, rimW, vb.height, '#67E8F9');
                    g.drawRect(vb.maxX - rimW, vb.minY, rimW, vb.height, '#67E8F9');
                });
                VfxDraw.withAlpha(g, 0.55 * fa, () => {
                    g.drawRect(vb.minX + 2, vb.minY + 2, vb.width - 4, 2, '#E0F2FE');
                    g.drawRect(vb.minX + 2, vb.maxY - 4, vb.width - 4, 2, '#E0F2FE');
                });
            }
            if (model.overdriveTimer > 0) {
                const oa = (0.14 + Math.sin(time * 9.5) * 0.06) * Math.min(1, model.overdriveTimer / 1.2);
                const cLen = 58;
                VfxDraw.withAlpha(g, oa, () => {
                    g.drawRect(vb.minX, vb.minY, vb.width, 8, '#FACC15');
                    g.drawRect(vb.minX, vb.maxY - 8, vb.width, 8, '#FACC15');
                    g.drawRect(vb.minX, vb.minY, 8, vb.height, '#FACC15');
                    g.drawRect(vb.maxX - 8, vb.minY, 8, vb.height, '#FACC15');
                });
                VfxDraw.withAlpha(g, Math.min(0.85, oa * 3.4), () => {
                    // Luminous corner energy brackets
                    g.drawLine(vb.minX + 6, vb.minY + 6, vb.minX + 6 + cLen, vb.minY + 6, '#FEF08A', 2.5);
                    g.drawLine(vb.minX + 6, vb.minY + 6, vb.minX + 6, vb.minY + 6 + cLen, '#FEF08A', 2.5);
                    g.drawLine(vb.maxX - 6, vb.minY + 6, vb.maxX - 6 - cLen, vb.minY + 6, '#FEF08A', 2.5);
                    g.drawLine(vb.maxX - 6, vb.minY + 6, vb.maxX - 6, vb.minY + 6 + cLen, '#FEF08A', 2.5);
                });
            }
        }

        // Overhead Micro-HP Bars for Elites / Heavy Enemies AND any injured normal mob!
        for (let i = 0; i < model.enemies.length; i++) {
            const e = model.enemies[i];
            if (!e.alive || e.kind === 'boss') continue;
            const isSpecial = e.kind === 'golem' || e.kind === 'siege' || e.kind === 'priest' || e.kind === 'treasure' || e.elite;
            const isDamaged = e.hp < e.maxHp * 0.995;
            if (!isSpecial && !isDamaged) continue;
            const headY = e.kind === 'golem' || e.kind === 'siege' ? 2.55 : isSpecial ? 2.15 : 1.72;
            vp.projectWorldToVirtualInto(scene3d.camera, e.x, headY, e.z, this._projA);
            if (!this._projA.visible) continue;
            const bw = e.kind === 'treasure' || e.elite ? 58 : isSpecial ? 46 : 30;
            const bh = isSpecial ? 6.5 : 4.5;
            const bx = this._projA.x - bw * 0.5;
            const by = this._projA.y - 6;
            const ratio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
            g.drawPath(bx, by, roundRectPath(bw, bh, 2.5), { fillStyle: 'rgba(9,13,24,0.88)' }, { strokeStyle: e.kind === 'treasure' ? '#FDE047' : e.elite ? '#FACC15' : 'rgba(148,163,184,0.55)', lineWidth: isSpecial ? 1.1 : 0.7 });
            if (ratio > 0.01) {
                g.drawPath(bx + 1, by + 1, roundRectPath(Math.max(2, (bw - 2) * ratio), bh - 2, 1.5), {
                    fillStyle: e.kind === 'treasure' ? '#FACC15' : e.elite ? '#F59E0B' : '#F43F5E',
                });
            }
            if (e.kind === 'treasure') {
                VfxDraw.drawCrispText(g, '偷金地精!', this._projA.x, by - 14, 'bold 10.5px', '#FEF08A', 'center', 0.85);
            } else if (e.elite) {
                VfxDraw.drawCrispText(g, '精英', this._projA.x, by - 13, 'bold 10px', '#FEF08A', 'center', 0.8);
            }
        }

        // Shrines & Void Obelisk floating badges (crisp vector icon + clean obsidian pill — Tower HP is cleanly anchored in Top HUD!)
        for (let i = 0; i < model.crystals.length; i++) {
            const c = model.crystals[i];
            if (!c.alive) continue;
            vp.projectWorldToVirtualInto(scene3d.camera, c.x, 3.05, c.z, this._projA);
            if (this._projA.visible) {
                const cx = this._projA.x;
                const cy = this._projA.y + Math.sin(time * 6 + i) * 3.5;
                const col = c.kind === 'obelisk' ? '#E879F9' : c.kind === 'gold' ? '#FACC15' : '#38BDF8';
                const lbl = c.kind === 'obelisk' ? '点碎破无敌' : c.kind === 'gold' ? '点破金晶' : '点破超载';
                const ic: MtIconKind = c.kind === 'obelisk' ? 'warning' : c.kind === 'gold' ? 'coin' : 'lightning';
                g.drawPath(cx - 56, cy - 12, roundRectPath(112, 24, 12), { fillStyle: 'rgba(10,16,30,0.90)' }, { strokeStyle: col, lineWidth: 1.4 });
                MtIcons.draw(g, ic, cx - 40, cy, 6.5, col, '#FFFFFF');
                VfxDraw.drawCrispText(g, lbl, cx + 8, cy - 7, 'bold 11px', col, 'center', 0.8);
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

        // Floating Currency, Pop-Scaling Crit Numbers & Tactical Callouts (lift tower heal/shield cleanly above Mage hat!)
        for (let i = 0; i < model.drops.length; i++) {
            const d = model.drops[i];
            const u = 1 - Math.max(0, Math.min(1, d.timer / Math.max(0.01, d.maxTimer)));
            const popBounce = u < 0.18 ? 1 + Math.sin((u / 0.18) * Math.PI) * 0.34 : 1.0;
            const liftY = d.kind === 'heal' && Math.hypot(d.x, d.z) < 0.9 ? Math.max(d.y, 5.15) : d.y;
            vp.projectWorldToVirtualInto(scene3d.camera, d.x, liftY, d.z, this._projA);
            if (!this._projA.visible) continue;
            const a = Math.min(1, (d.timer / Math.max(0.01, d.maxTimer)) * 1.65);
            VfxDraw.withAlpha(g, a, () => {
                const px = this._projA.x;
                const py = this._projA.y - u * 10;
                if (d.kind === 'gold') {
                    MtUiDraw.drawCurrencyIcon(g, px - 18, py + 7, 6.5, 'gold');
                    VfxDraw.drawText(g, d.text, px - 8, py, 'bold 13px', '#FEF08A', '#0A0D14', 1.8, 'left');
                } else if (d.kind === 'soul') {
                    MtUiDraw.drawCurrencyIcon(g, px - 18, py + 7, 6.5, 'soul');
                    VfxDraw.drawText(g, d.text, px - 8, py, 'bold 13px', '#E9D5FF', '#0A0D14', 1.8, 'left');
                } else if (d.kind === 'gem') {
                    MtUiDraw.drawCurrencyIcon(g, px - 24, py + 8, 7.5, 'gem');
                    VfxDraw.drawText(g, d.text, px - 12, py, 'bold 14.5px', '#6EE7B7', '#062019', 2.0, 'left');
                } else if (d.kind === 'crit') {
                    const sz = Math.round(16 * popBounce);
                    g.drawPoly(px - MtUiDraw.measureTextWidth(d.text, `bold ${sz}px`) * 0.5 - 10, py + sz * 0.48, [0, -5, 4, 0, 0, 5, -4, 0], '#FEF08A');
                    VfxDraw.drawText(g, d.text, px, py, `bold ${sz}px`, '#FEF08A', '#2B1104', 2.4, 'center');
                } else if (d.kind === 'heal') {
                    VfxDraw.drawText(g, d.text, px, py, 'bold 13px', '#67E8F9', '#082032', 1.7, 'center');
                } else {
                    const sz = Math.round(13.5 * popBounce);
                    VfxDraw.drawText(g, d.text, px, py, `bold ${sz}px`, '#BAE6FD', '#090D16', 1.8, 'center');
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

        // 1. Compact Top Information Strip (Currencies + Controls + Wave & Anchored Emerald Tower HP!)
        const stripH = topY + 86;
        VfxDraw.withAlpha(g, 0.84, () => g.drawRect(vb.minX, vb.minY, vb.width, stripH - vb.minY, '#080D1A'));
        VfxDraw.withAlpha(g, 0.42, () => g.drawLine(vb.minX, stripH, vb.maxX, stripH, MT_THEME.goldFrame, 1.2));

        // Row 1: Dynamically sized Currencies + Speed + Pause (ZERO WeChat capsule collision!)
        const rightEnd = W - 12 - (vp.capsuleRightInset > 60 ? vp.capsuleRightInset : 0);
        const pauseW = 54;
        const spdW = 60;
        const pauseX = rightEnd - pauseW;
        const spdX = pauseX - spdW - 6;

        const availLeft = Math.max(210, spdX - 18);
        const goldW = Math.floor(availLeft * 0.37);
        const soulW = Math.floor(availLeft * 0.33);
        const gemW = Math.max(66, availLeft - goldW - soulW - 12);

        MtUiDraw.drawResourcePill(g, 12, topY + 4, goldW, 34, 'gold', formatCompactNumber(Math.round(ui.dispGold)), ui.goldPop);
        MtUiDraw.drawResourcePill(g, 18 + goldW, topY + 4, soulW, 34, 'soul', `+${formatCompactNumber(Math.round(ui.dispSouls))}`, ui.soulPop);
        MtUiDraw.drawResourcePill(g, 24 + goldW + soulW, topY + 4, gemW, 34, 'gem', `+${Math.round(ui.dispGems)}`, ui.gemPop);

        const spdHov = registerHit('btn_speed', spdX, topY + 4, spdW, 34, () => ctx.onCycleSpeed());
        MtUiDraw.drawButton(g, spdX, topY + 4, spdW, 34, `${model.speedMode}×`, {
            variant: model.speedMode > 1 ? 'cost' : 'secondary',
            hovered: spdHov,
            fontSize: 13,
        });
        const pauseHov = registerHit('btn_pause', pauseX, topY + 4, pauseW, 34, () => ctx.onTogglePause());
        MtUiDraw.drawButton(g, pauseX, topY + 4, pauseW, 34, ctx.paused ? '继续' : '', {
            variant: 'secondary',
            hovered: pauseHov,
            icon: ctx.paused ? undefined : 'pause',
            iconColor: MT_THEME.ivoryText,
            fontSize: 12,
        });

        // Row 2: Wave Progress Bar (Left) + Anchored Emerald Tower HP/Shield Bar (Right) + Optional Auto-Buy
        const isBossWave = model.mode === 'boss_rush' || model.wave % 5 === 0;
        const waveProg = model.inBreather
            ? 1
            : Math.min(1, Math.max(0.06, 1 - (model.enemiesRemainingToSpawn + model.getAliveEnemyCount()) / Math.max(8, 10 + model.wave * 2.5)));
        const hasAutoLab = (profile.labLevels.lab_auto_buy ?? 0) > 0;
        const autoW = hasAutoLab ? 84 : 0;
        const row2Total = W - 24 - (hasAutoLab ? autoW + 8 : 0);
        const waveW = Math.floor(row2Total * 0.50);
        const hpBarW = row2Total - waveW - 8;
        const modePrefix = model.mode === 'daily' ? '每日' : model.mode === 'boss_rush' ? '四王' : `W${model.worldIndex + 1}`;
        MtUiDraw.drawMetallicBar(g, 12, topY + 46, waveW, 30, waveProg, waveProg, isBossWave ? '#E11D48' : '#7C3AED', isBossWave ? '#FDA4AF' : '#DDD6FE', {
            border: isBossWave ? '#FDA4AF' : 'rgba(214,182,114,0.65)',
            label: `${modePrefix} · 第 ${model.wave} 波${isBossWave ? ' [首领]' : ''}${model.inBreather ? ' · 休整' : ''}`,
        });

        const hpRatio = model.hp / Math.max(1, model.maxHp);
        const shieldRatio = model.shield / Math.max(1, model.maxHp);
        const hpFill = hpRatio > 0.35 ? '#10B981' : '#EF4444';
        const hpGlow = hpRatio > 0.35 ? '#A7F3D0' : '#FCA5A5';
        MtUiDraw.drawMetallicBar(g, 20 + waveW, topY + 46, hpBarW, 30, hpRatio, model.hpTrail, hpFill, hpGlow, {
            border: model.shield > 0 ? '#38BDF8' : 'rgba(110,231,183,0.65)',
            shieldRatio,
            label: `塔血 ${formatCompactNumber(model.hp)}${model.shield > 0 ? ` +${formatCompactNumber(model.shield)}` : ''}`,
        });

        if (hasAutoLab) {
            const autoHov = registerHit('btn_autobuy', W - 12 - autoW, topY + 46, autoW, 30, () => ctx.onToggleAutoBuy());
            MtUiDraw.drawButton(g, W - 12 - autoW, topY + 46, autoW, 30, profile.autoBuyEnabled ? '自动:开' : '自动:关', {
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
                W - 56,
                `${model.worldSpec.bossNameZh} · 第 ${model.wave} 波`,
                boss.hp / Math.max(1, boss.maxHp),
                scene3d.bossTrail,
                `${formatCompactNumber(boss.hp)} / ${formatCompactNumber(boss.maxHp)}`,
                { phase2: boss.phase2, chilled: boss.chillTimer > 0, burning: boss.burnTimer > 0, time }
            );
            topOverlayY += 54;
            if (boss.bossSlamWindup > 0) {
                const castProg = 1 - Math.max(0, boss.bossSlamWindup) / 0.85;
                MtUiDraw.drawBossSlamBar(g, W * 0.5, topOverlayY, W - 56, castProg, boss.bossSlamSmiteHits ?? 0, time, true);
                topOverlayY += 30;
            } else if (boss.bossArchetype === 'void_weaver' && model.hasActiveVoidObelisk()) {
                MtUiDraw.drawGlassCard(g, 28, topOverlayY, W - 56, 26, { cut: 6, border: '#E879F9', alpha: 0.92 });
                MtIcons.draw(g, 'warning', 44, topOverlayY + 13, 6.5, '#F5D0FE', '#FFFFFF');
                VfxDraw.drawCrispText(g, '虚空方尖碑护体(-75%伤) · 点击紫晶方尖碑破无敌!', W * 0.5 + 8, topOverlayY + 6, 'bold 11.5px', '#F5D0FE', 'center', 0.85);
                topOverlayY += 30;
            } else if (boss.bossCryoArmor && boss.bossCryoArmor > 0) {
                MtUiDraw.drawGlassCard(g, 28, topOverlayY, W - 56, 26, { cut: 6, border: '#38BDF8', alpha: 0.92 });
                MtIcons.draw(g, 'frost', 44, topOverlayY + 13, 6.5, '#BAE6FD', '#FFFFFF');
                VfxDraw.drawCrispText(g, '寒晶护甲(-50%伤) · 释放陨爆或火环瞬破护甲!', W * 0.5 + 8, topOverlayY + 6, 'bold 11.5px', '#BAE6FD', 'center', 0.85);
                topOverlayY += 30;
            }
        } else if (model.hazardActiveLabel) {
            MtUiDraw.drawGlassCard(g, 36, topOverlayY, W - 72, 26, { cut: 7, border: '#F59E0B', alpha: 0.88 });
            VfxDraw.drawCrispText(g, model.hazardActiveLabel, W * 0.5, topOverlayY + 6, 'bold 11.5px', '#FDE68A', 'center', 0.8);
            topOverlayY += 32;
        }

        // Compact Boons / Active Synergy Evolution Tag & Kill Streak
        if (model.killStreak >= 5) {
            MtUiDraw.drawGlassCard(g, W - 126, topOverlayY, 114, 26, { cut: 7, border: '#FACC15', alpha: 0.88 });
            VfxDraw.drawText(g, `连杀 ×${model.killStreak}`, W - 69, topOverlayY + 5, 'bold 12.5px', '#FEF08A', 'transparent', 0, 'center');
        }
        const activeBoonIds = Object.keys(model.boonStacks).filter((k) => (model.boonStacks[k as keyof typeof model.boonStacks] ?? 0) > 0);
        const maxPortraitBoons = model.activeSynergyTags.length > 0 ? 5 : 6;
        let boonEndX = 12;
        for (let i = 0; i < Math.min(maxPortraitBoons, activeBoonIds.length); i++) {
            const bid = activeBoonIds[i];
            const spec = MT_BOON_MAP[bid as keyof typeof MT_BOON_MAP];
            if (!spec) continue;
            const bx = 12 + i * 32;
            const rs = RARITY_STYLE[spec.rarity];
            g.drawPath(bx, topOverlayY, chamferPath(26, 26, 5), { fillStyle: '#0C1324' }, { strokeStyle: rs.border, lineWidth: 1.2 });
            MtIcons.draw(g, BOON_ICONS[bid] ?? 'flame', bx + 13, topOverlayY + 13, 8, rs.border, '#FFFFFF');
            boonEndX = bx + 32;
        }
        if (model.activeSynergyTags.length > 0) {
            const tag = model.activeSynergyTags[0];
            const maxPillW = (model.killStreak >= 5 ? W - 138 : W - 18) - boonEndX;
            if (maxPillW >= 96) {
                const tw = Math.min(maxPillW, Math.max(106, MtUiDraw.measureTextWidth(tag, 'bold 10.5px') + 22));
                MtUiDraw.drawTagPill(g, boonEndX + 2, topOverlayY + 1, tw, 24, tag, '#1C142B', '#FACC15', '#FEF08A', 10.5);
            }
        }

        // First-Run Onboarding Chip (never overlaps Synergy Pill, Boon Icons, or Kill Streak!)
        if (!profile.onboardingDone && model.wave <= 2 && ctx.phase === 'play' && !boss) {
            const hasRowAbove = model.killStreak >= 5 || activeBoonIds.length > 0 || model.activeSynergyTags.length > 0;
            const obY = topOverlayY + (hasRowAbove ? 32 : 2);
            const stepText =
                model.upgradesBoughtRun === 0
                    ? '指引 1/3 · 点下方卡片升级魔导伤害（支持长按连升）'
                    : model.ultMeteorCd <= 0
                      ? '指引 2/3 · 点右侧「陨爆」轰杀敌群，点屏放天雷！'
                      : '指引 3/3 · 第2波解锁三选一祝福，第5波迎战首领！';
            MtUiDraw.drawGlassCard(g, 24, obY, W - 48, 28, { cut: 7, border: '#FACC15', alpha: 0.90 });
            VfxDraw.drawText(g, stepText, W * 0.5, obY + 7, 'bold 11.5px', '#FEF08A', 'transparent', 0, 'center');
        }

        // 3. Reclaimed Compact Bottom Ergonomic 2-Col × 3-Row Upgrade Deck (318px — +64px more 3D Arena!)
        const deckH = 318 + vp.safeBottom;
        const deckY = H - deckH;

        // Sleek Circular Arcane Ultimate Medallions docked cleanly on right edge (no [Q]/[E] on Portrait!)
        this._renderUltimateOrb(g, ctx, W - 44, deckY - 196, 'ult_meteor', '陨爆', '', 'meteor', model.ultMeteorCd, MT_ULT_METEOR_CD * model.stats.spellCdMult, '#F97316', ctx.onCastUltMeteor);
        this._renderUltimateOrb(g, ctx, W - 44, deckY - 116, 'ult_frost', '冰盾', '', 'frost', model.ultFrostCd, MT_ULT_FROST_CD * model.stats.spellCdMult, '#38BDF8', ctx.onCastUltFrost);

        // Unified Slim Tactical Bar right above Deck Tabs (Target + DPS + ×1/×5/MAX on ONE clean line!)
        const toolY = deckY - 74;
        const prioNames: Record<MtTargetPriority, string> = { closest: '最近', strongest: '最强', boss: '首领', low_hp: '残血' };
        const prioHov = registerHit('prio_cycle', 12, toolY, 118, 30, () => ctx.onCycleTargetPrio());
        MtUiDraw.drawButton(g, 12, toolY, 118, 30, `锁敌:${prioNames[model.targetPriority]}`, { variant: 'secondary', hovered: prioHov, cut: 6, fontSize: 12 });

        const odActive = model.overdriveTimer > 0;
        MtUiDraw.drawGlassCard(g, 138, toolY, 162, 30, {
            cut: 6,
            fill: odActive ? '#342009' : '#0B1222',
            border: odActive ? '#FACC15' : 'rgba(56,189,248,0.44)',
            shadow: false,
        });
        if (odActive) MtIcons.draw(g, 'lightning', 154, toolY + 15, 6.5, '#FACC15', '#FFFFFF');
        const dpsText = odActive ? `超载 ${model.overdriveTimer.toFixed(1)}s` : `秒伤 ${formatCompactNumber(Math.round(model.liveDps))}/s`;
        VfxDraw.drawCrispText(g, dpsText, odActive ? 226 : 219, toolY + 8, 'bold 11.5px', odActive ? '#FEF08A' : '#7DD3FC', 'center', 0.78);

        // Full-bleed Deck Surface
        VfxDraw.withAlpha(g, 0.95, () => g.drawRect(vb.minX, deckY, vb.width, vb.maxY - deckY + 2, '#090F1D'));
        g.drawLine(vb.minX, deckY, vb.maxX, deckY, MT_THEME.goldFrame, 1.5);

        // Tabs (Attack / Defense / Utility) + Bulk Mode (×1 / ×5 / MAX) docked flush at top of deck
        const tabs: Array<{ id: MtUpgradeTab; label: string; accent: string }> = [
            { id: 'attack', label: '攻击', accent: '#F43F5E' },
            { id: 'defense', label: '防御', accent: '#38BDF8' },
            { id: 'utility', label: '辅助', accent: '#4ADE80' },
        ];
        tabs.forEach((t, idx) => {
            const tx = 12 + idx * 140;
            const ty = deckY - 36;
            const active = model.activeTab === t.id;
            const hov = registerHit(`tab_${t.id}`, tx, ty, 134, 36, () => ctx.onSwitchTab(t.id));
            g.drawPath(
                tx,
                ty,
                chamferPath(134, 36, 7, 7, 0, 0),
                { fillStyle: active ? '#152036' : hov ? '#111A2C' : '#0B1120' },
                { strokeStyle: active ? t.accent : 'rgba(214,182,114,0.34)', lineWidth: active ? 1.8 : 1.0 }
            );
            if (active) g.drawRect(tx + 8, ty + 1.5, 118, 3, t.accent);
            VfxDraw.drawText(g, t.label, tx + 67, ty + 10, 'bold 14px', active ? MT_THEME.ivoryText : MT_THEME.mutedText, 'transparent', 0, 'center');
            // Subtle off-tab affordable indicator dot so players never miss Defense / Utility upgrades!
            if (!active && this._hasAffordableInTab(model, t.id)) {
                const pipPulse = 0.35 + Math.sin(time * 5.2 + idx) * 0.22;
                VfxDraw.withAlpha(g, pipPulse, () => g.drawCircle(tx + 120, ty + 10, 7.5, '#4ADE80'));
                g.drawCircle(tx + 120, ty + 10, 4.2, '#4ADE80', '#FEF08A', 1.2);
            }
        });

        const bulks: Array<{ mode: MtBulkMode; label: string }> = [
            { mode: 1, label: '×1' },
            { mode: 5, label: '×5' },
            { mode: 99, label: 'MAX' },
        ];
        bulks.forEach((b, idx) => {
            const bx = W - 196 + idx * 62;
            const by = deckY - 33;
            const hov = registerHit(`bulk_${b.mode}`, bx, by, 56, 29, () => ctx.onSwitchBulk(b.mode));
            MtUiDraw.drawButton(g, bx, by, 56, 29, b.label, {
                variant: model.bulkMode === b.mode ? 'cost' : 'secondary',
                hovered: hov,
                cut: 6,
                fontSize: 12,
            });
        });

        // 2-Col × 3-Row Sleek Obsidian-Glass Upgrade Cards (342×92 — crisp 'cost' pill, zero screaming yellow blocks!)
        const tabUpgrades = MT_UPGRADES.filter((u) => u.tab === model.activeTab);
        const tabAccent = model.activeTab === 'attack' ? '#F43F5E' : model.activeTab === 'defense' ? '#38BDF8' : '#4ADE80';
        const cardW = 342;
        const cardH = 92;
        const gapX = 12;
        const gapY = 8;
        const sx0 = (W - (cardW * 2 + gapX)) * 0.5;
        const sy0 = deckY + 10;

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

            VfxDraw.withAlpha(g, affordable || isMax ? 1 : 0.66, () => {
                MtUiDraw.drawGlassCard(g, cx + wigX, cy, cardW, cardH, {
                    cut: 8,
                    fill: hov && affordable ? MT_THEME.glassCardHover : MT_THEME.glassCard,
                    border: pop > 0.1 ? '#FEF08A' : affordable ? 'rgba(214,182,114,0.58)' : '#253147',
                    borderW: hov || pop > 0.1 ? 1.6 : 1.1,
                    accentLeft: affordable ? tabAccent : undefined,
                });

                // Compact Icon Well
                g.drawPath(cx + wigX + 10, cy + 9, chamferPath(38, 38, 6), { fillStyle: '#080D1A' }, { strokeStyle: affordable ? tabAccent : '#2A3752', lineWidth: 1.1 });
                MtIcons.draw(g, UPGRADE_ICONS[u.id], cx + wigX + 29, cy + 28, 11.5, affordable ? tabAccent : '#64748B', '#FFF8E6');

                // Name, Level & Live Stat (+ compact crisp next-level power delta when affordable!)
                VfxDraw.drawText(g, u.nameZh, cx + wigX + 56, cy + 8, 'bold 14.5px', MT_THEME.ivoryText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `Lv.${lv}`, cx + wigX + cardW - 12, cy + 10, 'bold 11.5px', MT_THEME.goldBright, 'transparent', 0, 'right');
                const curVal = model.formatUpgradeValue(u.id);
                const nextVal = !isMax && affordable ? model.formatUpgradeNextValue(u.id, Math.max(1, plan.count)) : '';
                VfxDraw.drawText(g, curVal, cx + wigX + 56, cy + 29, 'bold 13.5px', '#67E8F9', 'transparent', 0, 'left');
                if (nextVal && nextVal !== curVal) {
                    const curW = MtUiDraw.measureTextWidth(curVal, 'bold 13.5px');
                    const deltaStr = ` → ${nextVal}`;
                    const deltaW = MtUiDraw.measureTextWidth(deltaStr, 'bold 12.5px');
                    if (56 + curW + deltaW <= cardW - 10) {
                        VfxDraw.drawText(g, deltaStr, cx + wigX + 56 + curW, cy + 30, 'bold 12.5px', '#4ADE80', 'transparent', 0, 'left');
                    }
                }

                // Refined Cost Bar (obsidian + gold rim + coin icon — high contrast, never visually noisy!)
                const btnLabel = isMax ? '已满级' : `${formatCompactNumber(plan.totalCost)}${plan.count > 1 ? ` (+${plan.count})` : ''}`;
                MtUiDraw.drawButton(g, cx + wigX + 10, cy + 54, cardW - 20, 30, btnLabel, {
                    variant: affordable ? 'cost' : 'secondary',
                    disabled: !affordable,
                    hovered: hov,
                    pressed: ui.pressedId === hitId,
                    pop,
                    icon: isMax ? undefined : 'coin',
                    iconColor: affordable ? '#FACC15' : '#64748B',
                    cut: 6,
                    fontSize: 13,
                });
            });
        });
    }

    private _renderBattleLandscape(g: Laya.Graphics, ctx: MtHudContext): void {
        const { vp, model, profile, ui, scene3d, time, registerHit } = ctx;
        const W = vp.width; // 1280
        const H = vp.height; // 720
        const vb = vp.virtualBounds;

        // 1. Full-bleed Top Information Strip
        VfxDraw.withAlpha(g, 0.80, () => g.drawRect(vb.minX, vb.minY, vb.width, 54 - vb.minY, '#080D1A'));
        VfxDraw.withAlpha(g, 0.42, () => g.drawLine(vb.minX, 54, vb.maxX, 54, MT_THEME.goldFrame, 1.2));

        MtUiDraw.drawResourcePill(g, 14, 10, 134, 34, 'gold', formatCompactNumber(Math.round(ui.dispGold)), ui.goldPop);
        MtUiDraw.drawResourcePill(g, 154, 10, 122, 34, 'soul', `+${formatCompactNumber(Math.round(ui.dispSouls))}`, ui.soulPop);
        MtUiDraw.drawResourcePill(g, 282, 10, 108, 34, 'gem', `+${Math.round(ui.dispGems)}`, ui.gemPop);

        // Active Boons + Evolutions Strip
        const activeBoonIds = Object.keys(model.boonStacks).filter((k) => (model.boonStacks[k as keyof typeof model.boonStacks] ?? 0) > 0);
        let stripX = 14;
        for (let i = 0; i < Math.min(6, activeBoonIds.length); i++) {
            const bid = activeBoonIds[i];
            const spec = MT_BOON_MAP[bid as keyof typeof MT_BOON_MAP];
            if (!spec) continue;
            const rs = RARITY_STYLE[spec.rarity];
            registerHit(`hud_boon_${bid}`, stripX, 60, 28, 28, () => {}, { tooltip: `${spec.nameZh}\n${spec.descZh}` });
            g.drawPath(stripX, 60, chamferPath(28, 28, 5), { fillStyle: '#0C1324' }, { strokeStyle: rs.border, lineWidth: 1.2 });
            MtIcons.draw(g, BOON_ICONS[bid] ?? 'flame', stripX + 14, 74, 8.5, rs.border, '#FFFFFF');
            stripX += 33;
        }
        if (model.activeSynergyTags.length > 0) {
            const tag = model.activeSynergyTags[0];
            const tw = Math.max(122, MtUiDraw.measureTextWidth(tag, 'bold 10.5px') + 26);
            MtUiDraw.drawTagPill(g, stripX + 4, 62, tw, 24, tag, '#1C142B', '#FACC15', '#FEF08A', 10.5);
        }

        // Center Symmetric Dual-Bar Rail: Wave Bar + Anchored Emerald Tower HP/Shield Bar
        const isBossWave = model.mode === 'boss_rush' || model.wave % 5 === 0;
        const waveProg = model.inBreather
            ? 1
            : Math.min(1, Math.max(0.06, 1 - (model.enemiesRemainingToSpawn + model.getAliveEnemyCount()) / Math.max(8, 10 + model.wave * 2.5)));
        MtUiDraw.drawMetallicBar(g, 412, 11, 246, 32, waveProg, waveProg, isBossWave ? '#E11D48' : '#7C3AED', isBossWave ? '#FDA4AF' : '#DDD6FE', {
            border: isBossWave ? '#FDA4AF' : 'rgba(214,182,114,0.68)',
            label: `世界${model.worldIndex + 1} · 第 ${model.wave} 波${isBossWave ? ' [首领]' : ''}${model.inBreather ? ' · 休整' : ''}`,
        });

        const hpRatio = model.hp / Math.max(1, model.maxHp);
        const shieldRatio = model.shield / Math.max(1, model.maxHp);
        MtUiDraw.drawMetallicBar(g, 668, 11, 224, 32, hpRatio, model.hpTrail, hpRatio > 0.35 ? '#10B981' : '#EF4444', hpRatio > 0.35 ? '#A7F3D0' : '#FCA5A5', {
            border: model.shield > 0 ? '#38BDF8' : 'rgba(110,231,183,0.65)',
            shieldRatio,
            label: `魔塔 ${formatCompactNumber(model.hp)}${model.shield > 0 ? ` +${formatCompactNumber(model.shield)}` : ''}`,
        });

        // Right Controls
        const hasAutoLab = (profile.labLevels.lab_auto_buy ?? 0) > 0;
        if (hasAutoLab) {
            const autoHov = registerHit('btn_autobuy', W - 260, 10, 96, 34, () => ctx.onToggleAutoBuy());
            MtUiDraw.drawButton(g, W - 260, 10, 96, 34, profile.autoBuyEnabled ? '自动:开' : '自动:关', {
                variant: profile.autoBuyEnabled ? 'primary' : 'secondary',
                hovered: autoHov,
                fontSize: 12,
            });
        }
        const spdHov = registerHit('btn_speed', W - 154, 10, 70, 34, () => ctx.onCycleSpeed());
        MtUiDraw.drawButton(g, W - 154, 10, 70, 34, `${model.speedMode}× 速`, { variant: model.speedMode > 1 ? 'cost' : 'secondary', hovered: spdHov, fontSize: 12.5 });
        const pauseHov = registerHit('btn_pause', W - 76, 10, 62, 34, () => ctx.onTogglePause());
        MtUiDraw.drawButton(g, W - 76, 10, 62, 34, ctx.paused ? '继续' : '暂停', { variant: 'secondary', hovered: pauseHov, fontSize: 12.5 });

        if (model.killStreak >= 5) {
            MtUiDraw.drawGlassCard(g, W - 154, 62, 140, 28, { cut: 7, border: '#FACC15', alpha: 0.88 });
            VfxDraw.drawText(g, `连杀 ×${model.killStreak}`, W - 84, 68, 'bold 12.5px', '#FEF08A', 'transparent', 0, 'center');
        }

        const boss = model.getActiveBoss();
        if (boss) {
            MtUiDraw.drawWingedBossBar(g, W * 0.5, 62, 444, `${model.worldSpec.bossNameZh} · 第 ${model.wave} 波首领`, boss.hp / Math.max(1, boss.maxHp), scene3d.bossTrail, `${formatCompactNumber(boss.hp)} / ${formatCompactNumber(boss.maxHp)}`, {
                phase2: boss.phase2,
                chilled: boss.chillTimer > 0,
                burning: boss.burnTimer > 0,
                time,
            });
            if (boss.bossSlamWindup > 0) {
                MtUiDraw.drawBossSlamBar(g, W * 0.5, 118, 444, 1 - Math.max(0, boss.bossSlamWindup) / 0.85, boss.bossSlamSmiteHits ?? 0, time, false);
            } else if (boss.bossArchetype === 'void_weaver' && model.hasActiveVoidObelisk()) {
                MtUiDraw.drawGlassCard(g, W * 0.5 - 222, 118, 444, 26, { cut: 6, border: '#E879F9', alpha: 0.92 });
                MtIcons.draw(g, 'warning', W * 0.5 - 204, 131, 6.5, '#F5D0FE', '#FFFFFF');
                VfxDraw.drawCrispText(g, '虚空方尖碑护体(-75%伤) · 点击紫晶方尖碑破无敌!', W * 0.5 + 8, 124, 'bold 11.5px', '#F5D0FE', 'center', 0.85);
            } else if (boss.bossCryoArmor && boss.bossCryoArmor > 0) {
                MtUiDraw.drawGlassCard(g, W * 0.5 - 222, 118, 444, 26, { cut: 6, border: '#38BDF8', alpha: 0.92 });
                MtIcons.draw(g, 'frost', W * 0.5 - 204, 131, 6.5, '#BAE6FD', '#FFFFFF');
                VfxDraw.drawCrispText(g, '寒晶护甲(-50%伤) · 释放[Q]陨爆或火环瞬破护甲!', W * 0.5 + 8, 124, 'bold 11.5px', '#BAE6FD', 'center', 0.85);
            }
        } else if (model.hazardActiveLabel) {
            MtUiDraw.drawGlassCard(g, W * 0.5 - 210, 62, 420, 26, { cut: 7, border: '#F59E0B', alpha: 0.88 });
            VfxDraw.drawCrispText(g, model.hazardActiveLabel, W * 0.5, 68, 'bold 11.5px', '#FDE68A', 'center', 0.8);
        }

        // Right-Side Sleek Arcane Spell Medallions (showing [Q]/[E] on desktop landscape)
        this._renderUltimateOrb(g, ctx, W - 46, H - 322, 'ult_meteor', '陨爆', 'Q', 'meteor', model.ultMeteorCd, MT_ULT_METEOR_CD * model.stats.spellCdMult, '#F97316', ctx.onCastUltMeteor);
        this._renderUltimateOrb(g, ctx, W - 46, H - 238, 'ult_frost', '冰盾', 'E', 'frost', model.ultFrostCd, MT_ULT_FROST_CD * model.stats.spellCdMult, '#38BDF8', ctx.onCastUltFrost);

        // Full-bleed Bottom Upgrade Deck (162px)
        const deckH = 162;
        const deckY = H - deckH;
        VfxDraw.withAlpha(g, 0.95, () => g.drawRect(vb.minX, deckY, vb.width, vb.maxY - deckY + 2, '#090F1D'));
        g.drawLine(vb.minX, deckY, vb.maxX, deckY, MT_THEME.goldFrame, 1.5);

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
            g.drawPath(tx, ty, chamferPath(124, 36, 7, 7, 0, 0), { fillStyle: active ? '#152036' : hov ? '#111A2C' : '#0B1120' }, { strokeStyle: active ? t.accent : 'rgba(214,182,114,0.34)', lineWidth: active ? 1.8 : 1.0 });
            if (active) g.drawRect(tx + 8, ty + 1.5, 108, 3, t.accent);
            VfxDraw.drawText(g, `[${t.key}] ${t.label}`, tx + 62, ty + 10, 'bold 13.5px', active ? MT_THEME.ivoryText : MT_THEME.mutedText, 'transparent', 0, 'center');
            if (!active && this._hasAffordableInTab(model, t.id)) {
                const pipPulse = 0.35 + Math.sin(time * 5.2 + idx) * 0.22;
                VfxDraw.withAlpha(g, pipPulse, () => g.drawCircle(tx + 111, ty + 10, 7.2, '#4ADE80'));
                g.drawCircle(tx + 111, ty + 10, 4.0, '#4ADE80', '#FEF08A', 1.2);
            }
        });

        const prioNames: Record<MtTargetPriority, string> = { closest: '最近', strongest: '最强', boss: '首领', low_hp: '残血' };
        const prioHov = registerHit('prio_cycle', 426, deckY - 32, 136, 28, () => ctx.onCycleTargetPrio());
        MtUiDraw.drawButton(g, 426, deckY - 32, 136, 28, `[F] 锁敌: ${prioNames[model.targetPriority]}`, { variant: 'secondary', hovered: prioHov, cut: 6, fontSize: 11.5 });

        const odActive = model.overdriveTimer > 0;
        MtUiDraw.drawGlassCard(g, 574, deckY - 32, 264, 28, { cut: 6, fill: odActive ? '#342009' : '#0B1222', border: odActive ? '#FACC15' : 'rgba(56,189,248,0.44)', shadow: false });
        if (odActive) MtIcons.draw(g, 'lightning', 592, deckY - 18, 6.5, '#FACC15', '#FFFFFF');
        VfxDraw.drawCrispText(
            g,
            odActive ? `超载 ${model.overdriveTimer.toFixed(1)}s · ${formatCompactNumber(Math.round(model.liveDps))}/s` : `秒伤 ${formatCompactNumber(Math.round(model.liveDps))}/s · 点击战场天雷`,
            710,
            deckY - 24,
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
            const bx = W - 214 + idx * 66;
            const hov = registerHit(`bulk_${b.mode}`, bx, deckY - 32, 60, 28, () => ctx.onSwitchBulk(b.mode));
            MtUiDraw.drawButton(g, bx, deckY - 32, 60, 28, b.label, { variant: model.bulkMode === b.mode ? 'cost' : 'secondary', hovered: hov, cut: 6, fontSize: 12 });
        });

        // 3×2 Sleek Obsidian-Glass Upgrade Cards
        const tabUpgrades = MT_UPGRADES.filter((u) => u.tab === model.activeTab);
        const tabAccent = model.activeTab === 'attack' ? '#F43F5E' : model.activeTab === 'defense' ? '#38BDF8' : '#4ADE80';
        const cardW = 382;
        const cardH = 66;
        const gridStartX = (W - (cardW * 3 + 32)) * 0.5;
        tabUpgrades.forEach((u, idx) => {
            const cx = gridStartX + (idx % 3) * (cardW + 16);
            const cy = deckY + 10 + Math.floor(idx / 3) * (cardH + 10);
            const lv = model.upgradeLevels[u.id] ?? 0;
            const isMax = lv >= u.maxLevel;
            const plan = model.getUpgradePurchasePlan(u.id);
            const affordable = !isMax && plan.count > 0 && model.gold >= plan.totalCost;
            const hitId = `upg_${u.id}`;
            const doBuy = () => ctx.onBuyUpgrade(u.id, hitId);
            const hov = registerHit(hitId, cx, cy, cardW, cardH, doBuy, { onHold: doBuy });
            const pop = ui.getPop(hitId);
            const wigX = ui.getWiggleX(hitId);

            VfxDraw.withAlpha(g, affordable || isMax ? 1 : 0.66, () => {
                MtUiDraw.drawGlassCard(g, cx + wigX, cy, cardW, cardH, {
                    cut: 8,
                    fill: hov && affordable ? MT_THEME.glassCardHover : MT_THEME.glassCard,
                    border: pop > 0.1 ? '#FEF08A' : affordable ? 'rgba(214,182,114,0.58)' : '#253147',
                    borderW: hov || pop > 0.1 ? 1.6 : 1.1,
                    accentLeft: affordable ? tabAccent : undefined,
                });
                g.drawPath(cx + wigX + 10, cy + 10, chamferPath(44, 46, 6), { fillStyle: '#080D1A' }, { strokeStyle: affordable ? tabAccent : '#2A3752', lineWidth: 1.1 });
                MtIcons.draw(g, UPGRADE_ICONS[u.id], cx + wigX + 32, cy + 33, 12.5, affordable ? tabAccent : '#64748B', '#FFF8E6');
                VfxDraw.drawText(g, u.nameZh, cx + wigX + 64, cy + 7, 'bold 14.5px', MT_THEME.ivoryText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `Lv.${lv}`, cx + wigX + 148, cy + 9, 'bold 11.5px', MT_THEME.goldBright, 'transparent', 0, 'left');
                VfxDraw.drawText(g, u.descZh, cx + wigX + 64, cy + 26, '11px', MT_THEME.subtleText, 'transparent', 0, 'left');
                const curVal = model.formatUpgradeValue(u.id);
                const nextVal = !isMax && (hov || affordable) ? model.formatUpgradeNextValue(u.id, Math.max(1, plan.count)) : '';
                if (nextVal && nextVal !== curVal) {
                    const curW = MtUiDraw.measureTextWidth(curVal, 'bold 13px');
                    const deltaStr = ` → ${nextVal}`;
                    const deltaW = MtUiDraw.measureTextWidth(deltaStr, 'bold 12.5px');
                    VfxDraw.drawText(g, curVal, cx + wigX + 64, cy + 44, 'bold 13px', '#67E8F9', 'transparent', 0, 'left');
                    if (64 + curW + deltaW <= cardW - 120) {
                        VfxDraw.drawText(g, deltaStr, cx + wigX + 64 + curW, cy + 44.5, 'bold 12.5px', '#4ADE80', 'transparent', 0, 'left');
                    }
                } else {
                    VfxDraw.drawText(g, curVal, cx + wigX + 64, cy + 44, 'bold 13.5px', '#67E8F9', 'transparent', 0, 'left');
                }
                MtUiDraw.drawButton(g, cx + wigX + cardW - 114, cy + 11, 102, 44, isMax ? '已满级' : `${formatCompactNumber(plan.totalCost)}`, {
                    subLabel: isMax ? undefined : plan.count > 1 ? `+${plan.count} 级` : '升级',
                    variant: affordable ? 'cost' : 'secondary',
                    disabled: !affordable,
                    hovered: hov,
                    pressed: ui.pressedId === hitId,
                    pop,
                    icon: isMax ? undefined : 'coin',
                    iconColor: affordable ? '#FACC15' : '#64748B',
                    cut: 7,
                    fontSize: 13,
                });
            });
        });
    }

    /** Check whether any upgrade in an inactive battle deck tab is currently affordable. */
    private _hasAffordableInTab(model: MageTowerModel, tab: MtUpgradeTab): boolean {
        for (let i = 0; i < MT_UPGRADES.length; i++) {
            const u = MT_UPGRADES[i];
            if (u.tab !== tab) continue;
            const lv = model.upgradeLevels[u.id] ?? 0;
            if (lv >= u.maxLevel) continue;
            const plan = model.getUpgradePurchasePlan(u.id);
            if (plan.count > 0 && model.gold >= plan.totalCost) return true;
        }
        return false;
    }

    /** Sleek circular glowing arcane spell medallion (replaces boxy 108x56 pods & hides desktop hotkeys on mobile!). */
    private _renderUltimateOrb(
        g: Laya.Graphics,
        ctx: MtHudContext,
        cx: number,
        cy: number,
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
        const r = 30;
        const hov = ctx.registerHit(id, cx - r - 4, cy - r - 4, (r + 4) * 2, (r + 4) * 2 + 16, onClick);
        const px = cx + ctx.ui.getWiggleX(id);
        const py = cy + (ctx.ui.pressedId === id ? 2 : hov && ready ? -2 : 0);
        const pop = ctx.ui.getPop(id);

        VfxDraw.withAlpha(g, ready ? 1 : 0.76, () => {
            // Subtle outer ambient halo when ready
            if (ready) {
                const pulse = 0.22 + Math.sin(ctx.time * 5.2) * 0.12;
                VfxDraw.withAlpha(g, pulse, () => g.drawCircle(px, py, r + 6, accent));
            }
            // Grounded shadow + dark obsidian medallion disc
            VfxDraw.withAlpha(g, 0.55, () => g.drawCircle(px, py + 3, r, '#03060D'));
            g.drawCircle(px, py, r, '#0B1222', pop > 0.1 ? '#FEF08A' : ready ? accent : '#334155', ready ? (hov ? 2.6 : 2.1) : 1.5);
            VfxDraw.withAlpha(g, ready ? 0.18 : 0.06, () => g.drawCircle(px, py, r - 4, accent));

            // Center crisp vector icon (dimmed during cooldown so countdown timer reads effortlessly!)
            VfxDraw.withAlpha(g, ready ? 1 : 0.24, () => {
                MtIcons.draw(g, icon, px, py - 2, 13, ready ? accent : '#94A3B8', '#FFFFFF');
            });

            // Cooldown radial arc & high-contrast remaining seconds
            if (!ready) {
                VfxDraw.withAlpha(g, 0.56, () => g.drawCircle(px, py, r - 2, '#050811'));
                MtUiDraw.drawRadialArc(g, px, py, r - 1, Math.max(0, Math.min(1, 1 - cd / Math.max(0.1, maxCd))), accent, 3.2);
                VfxDraw.drawText(g, `${cd.toFixed(1)}s`, px, py - 7, 'bold 12.5px', '#FFFFFF', '#050811', 2.0, 'center');
            } else if (hotkey) {
                // Desktop key cap badge (omitted on Portrait mobile!)
                g.drawCircle(px + r * 0.72, py - r * 0.72, 9.5, '#0F172A', MT_THEME.goldFrame, 1.1);
                VfxDraw.drawText(g, hotkey, px + r * 0.72, py - r * 0.72 - 5.5, 'bold 10px', MT_THEME.goldBright, 'transparent', 0, 'center');
            }

            // Compact spell name pill cleanly anchored below circle
            const pillW = 54;
            g.drawPath(px - pillW * 0.5, py + r - 6, roundRectPath(pillW, 18, 9), { fillStyle: '#0A101E' }, { strokeStyle: ready ? accent : '#334155', lineWidth: 1.1 });
            VfxDraw.drawCrispText(g, label, px, py + r - 3, 'bold 10.5px', ready ? MT_THEME.ivoryText : MT_THEME.mutedText, 'center', 0.75);
        });
    }
}
