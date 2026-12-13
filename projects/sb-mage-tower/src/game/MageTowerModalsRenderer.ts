/**
 * Dual-Orientation Commercial Modals Renderer for 《星穹魔塔 / Arcane Spire》.
 * Supports BOTH 9:16 Portrait (720×1280) and 16:9 Landscape (1280×720) seamlessly:
 * Privacy Compliance / Workshop / Skill Tree / Runes (16 + Pity + Drop Disclosure + 3 Presets) /
 * Lab (8 + IAA 2h Speedup) / Journey (Quests + S1 Free Season Pass + 16 Achievements + Leaderboard) /
 * Wardrobe (6 Mage Skins + 4 Spire Skins) / Boons (+ Reroll) / Revive / Summary / Pause / Settings.
 */

import { chamferPath, easeOutBack, roundRectPath } from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import {
    canUpgradeSkill,
    formatCompactNumber,
    getAdRemainingToday,
    getBranchTotalPoints,
    getLabDurationSec,
    getLabSoulCost,
    getRuneCopiesNeeded,
    getSkillSoulCost,
    getTodayDayKey,
    getWorkshopSoulCost,
    LAB_ASSISTANT_GEM_COST,
    MT_ACHIEVEMENTS,
    MT_LABS,
    MT_RUNE_DROP_RATES,
    MT_RUNE_MAP,
    MT_RUNES,
    MT_SEASON_TIERS,
    MT_SKILLS,
    MT_SKINS,
    MT_SPIRE_SKINS,
    MT_WORKSHOP,
    MtAutoBuyPreset,
    MtBoonSpec,
    MtLabId,
    MtProfileData,
    MtRuneId,
    MtSkillId,
    MtSkinId,
    MtSpireSkinId,
    MtUpgradeTab,
    MtWorkshopId,
    RUNE_PITY_EPIC_CAP,
    RUNE_PITY_RARE_CAP,
    RUNE_PULL_1_COST,
    RUNE_PULL_5_COST,
    RUNE_SLOT_COSTS,
} from './MageTowerConfig';
import { MtIconKind, MtIcons } from './MageTowerIcons';
import {
    buildBossLeaderboard,
    MageTowerModel,
    MT_REVIVE_COUNTDOWN_SEC,
    MtRunePullItem,
} from './MageTowerModel';
import { BOON_ICONS, MtLobbyModal, UPGRADE_ICONS } from './MageTowerHudRenderer';
import { MT_THEME, MtUiDraw, RARITY_STYLE, UiFeedbackState } from './MageTowerUiKit';
import { MageTowerViewport } from './MageTowerViewport';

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
    rune_shield_boost: 'shield',
    rune_orb_master: 'orb',
    rune_crit_execute: 'crit_dmg',
    rune_treasure_hunter: 'coin',
    rune_thorns_guard: 'thorns',
    rune_smite_overload: 'lightning',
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
    lab_auto_buy: 'gear',
    lab_workshop_disc: 'sword',
};

export interface MtModalContext {
    vp: MageTowerViewport;
    model: MageTowerModel;
    profile: MtProfileData;
    ui: UiFeedbackState;
    modalAnim: number;
    time: number;
    isIaaMode: boolean;
    showTelemetry: boolean;
    lastPullResults: readonly MtRunePullItem[];
    pullFlashTimer: number;
    runePage: number;
    journeyTab: 'pass' | 'ranks';
    wardrobeTab: 'mage' | 'spire';
    seasonPage: number;
    registerHit: (id: string, x: number, y: number, w: number, h: number, onClick: () => void, opts?: { onHold?: () => void; tooltip?: string }) => boolean;
    onCloseModal: () => void;
    onAcceptPrivacy: () => void;
    onUpgradeWorkshop: (id: MtWorkshopId) => void;
    onUpgradeSkill: (id: MtSkillId) => void;
    onToggleRune: (id: MtRuneId) => void;
    onUnlockRuneSlot: () => void;
    onSwitchRunePreset: (idx: 0 | 1 | 2) => void;
    onSetRunePage: (p: number) => void;
    onPullRune: (count: 1 | 5, iaaFree: boolean) => void;
    onStartLab: (id: MtLabId) => void;
    onUnlockLabAssistant: () => void;
    onSpeedUpLab: (slotIdx: number) => void;
    onSetJourneyTab: (t: 'pass' | 'ranks') => void;
    onSetSeasonPage: (p: number) => void;
    onClaimQuest: (id: 'q_slay' | 'q_boss' | 'q_upgrade') => void;
    onClaimSeasonTier: (tier: number) => void;
    onSetWardrobeTab: (t: 'mage' | 'spire') => void;
    onSelectMageSkin: (id: MtSkinId) => void;
    onSelectSpireSkin: (id: MtSpireSkinId) => void;
    onChooseBoon: (id: MtBoonSpec['id']) => void;
    onRerollBoons: (viaAd: boolean) => void;
    onRevive: () => void;
    onDeclineRevive: () => void;
    onDoubleSoulsAd: () => void;
    onCopyRecordCode: (code: string) => void;
    onSummaryHome: () => void;
    onSummaryRetry: () => void;
    onResumePause: () => void;
    onOpenBattleSettings: () => void;
    onRetreatRun: () => void;
    onSetBgmVol: (v: number) => void;
    onSetSfxVol: (v: number) => void;
    onToggleShake: () => void;
    onSetQuality: (q: 'auto' | 'high' | 'medium' | 'low') => void;
    onCycleAutoBuyPreset: (preset: MtAutoBuyPreset) => void;
    onToggleLocale: () => void;
    onSyncCloudNow: () => void;
    onToggleTelemetry: () => void;
    onOpenPrivacyViewer: () => void;
    onExportSaveCode: () => void;
    onResetProfile: () => void;
}

export class MageTowerModalsRenderer {
    private _drawDimBg(g: Laya.Graphics, vp: MageTowerViewport, alpha = 0.78): void {
        const vb = vp.virtualBounds;
        VfxDraw.withAlpha(g, alpha, () => g.drawRect(vb.minX, vb.minY, vb.width, vb.height, '#050811'));
    }

    private _renderModalFrame(
        g: Laya.Graphics,
        ctx: MtModalContext,
        w: number,
        h: number,
        title: string,
        closable = true,
        showCurrencies = false
    ): { x: number; y: number } {
        const W = ctx.vp.width;
        const H = ctx.vp.height;
        const x = (W - w) * 0.5;
        const y = Math.max(ctx.vp.safeTop + 8, (H - h) * 0.5 + (ctx.vp.isPortrait ? 6 : 10));
        const pop = easeOutBack(ctx.modalAnim);
        const dy = (1 - pop) * 16;
        MtUiDraw.drawOrnatePanel(g, x, y + dy, w, h, { cut: 14, border: MT_THEME.goldFrame, borderW: 1.8, rivets: true, filigree: true });

        if (showCurrencies && w >= 540) {
            // Commercial AAA Header: Left Title + Right [Soul] [Gem] [✕] + clean hairline divider (ZERO collision!)
            g.drawPoly(x + 26, y + dy + 28, [0, -4, 4, 0, 0, 4, -4, 0], MT_THEME.goldBright);
            VfxDraw.drawText(g, title, x + 38, y + dy + 17, 'bold 18.5px', MT_THEME.ivoryText, '#070B14', 1.8, 'left');
            const closeReserve = closable ? 58 : 16;
            const gemX = x + w - closeReserve - 96;
            const soulX = gemX - 104;
            MtUiDraw.drawResourcePill(g, soulX, y + dy + 13, 98, 30, 'soul', formatCompactNumber(Math.round(ctx.profile.souls)));
            MtUiDraw.drawResourcePill(g, gemX, y + dy + 13, 96, 30, 'gem', formatCompactNumber(Math.round(ctx.profile.gems)));
            VfxDraw.withAlpha(g, 0.28, () => {
                g.drawLine(x + 20, y + dy + 49, x + w - 20, y + dy + 49, MT_THEME.goldFrame, 1.0);
            });
        } else {
            MtUiDraw.drawHeaderDivider(g, W * 0.5, y + dy + 16, Math.min(260, w * 0.34), title);
        }

        if (closable) {
            const closeHov = ctx.registerHit('modal_close', x + w - 52, y + dy + 12, 38, 32, () => ctx.onCloseModal());
            MtUiDraw.drawButton(g, x + w - 52, y + dy + 12, 38, 32, '', {
                variant: 'secondary',
                hovered: closeHov,
                icon: 'close_x',
                iconColor: MT_THEME.ivoryText,
            });
        }
        return { x, y: y + dy };
    }

    public renderLobbyModal(g: Laya.Graphics, modal: MtLobbyModal, ctx: MtModalContext): void {
        this._drawDimBg(g, ctx.vp, 0.76);
        switch (modal) {
            case 'privacy': this._renderPrivacyModal(g, ctx); break;
            case 'workshop': this._renderWorkshopModal(g, ctx); break;
            case 'skills': this._renderSkillTreeModal(g, ctx); break;
            case 'runes': this._renderRunesModal(g, ctx); break;
            case 'lab': this._renderLabModal(g, ctx); break;
            case 'journey': this._renderJourneyModal(g, ctx); break;
            case 'skins': this._renderWardrobeModal(g, ctx); break;
            case 'settings': this._renderSettingsModal(g, ctx); break;
        }
    }

    /** First-launch Privacy & User Agreement Consent Modal (China MIIT / TapTap / WeChat Mandatory Compliance). */
    private _renderPrivacyModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 656 : 620;
        const mh = P ? 640 : 480;
        const alreadyAccepted = ctx.profile.privacyAccepted;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '用户协议与隐私保护指引', alreadyAccepted);

        // CADPA Age Rating Badge (8+)
        g.drawPath(x + 24, y + 60, roundRectPath(86, 26, 6), { fillStyle: '#14532D' }, { strokeStyle: '#4ADE80', lineWidth: 1.4 });
        VfxDraw.drawText(g, '适龄提示 8+', x + 67, y + 66, 'bold 12px', '#BBF7D0', 'transparent', 0, 'center');
        VfxDraw.drawText(g, '纯净单机塔防 · 零内购零强制弹窗广告', x + 122, y + 66, 'bold 12.5px', MT_THEME.goldBright, 'transparent', 0, 'left');

        const boxH = mh - 196;
        g.drawPath(x + 24, y + 98, roundRectPath(mw - 48, boxH, 10), { fillStyle: '#090F1E' }, { strokeStyle: '#283652', lineWidth: 1.2 });
        const lines = [
            '欢迎体验《星穹魔塔》！在您开始游戏前，请阅读以下核心说明：',
            '1. 【数据存储】您的游戏进度、魔导工坊、符文与成就数据默认保存',
            '   于本机安全存储中；若您在 TapTap/微信端登录，可同步云存档。',
            '2. 【纯净激励广告】本游戏不含任何付费内购项目。仅当您主动点击',
            '   「复活/双倍/免费补给/研究加速」时才调用合规激励视频 SDK。',
            '3. 【概率透明】符文祈愿：普通 56% / 稀有 30% / 史诗 14%，',
            '   每 10 抽必出稀有及以上，每 30 抽必出史诗。',
            '4. 【健康防沉迷】本游戏严格遵守国家防沉迷与未成年人保护规定，',
            '   同意本指引后方初始化平台合规与统计服务。',
            '5. 【权利保障】您可随时在「设置」中查阅本协议、导出或清空数据。',
        ];
        const lineGap = P ? 36 : 26;
        lines.forEach((ln, idx) => {
            VfxDraw.drawText(g, ln, x + 40, y + 116 + idx * lineGap, P ? '13.5px' : '12px', idx === 0 ? MT_THEME.goldBright : '#CBD5E1', 'transparent', 0, 'left');
        });

        const btnY = y + mh - 76;
        const okHov = ctx.registerHit('btn_privacy_accept', x + 52, btnY, mw - 104, 54, () => ctx.onAcceptPrivacy());
        MtUiDraw.drawButton(g, x + 52, btnY, mw - 104, 54, alreadyAccepted ? '我已了解并关闭' : '同意《用户协议与隐私政策》并进入游戏', {
            variant: 'primary',
            hovered: okHov,
            fontSize: P ? 16 : 15,
            time: ctx.time,
        });
    }

    /** Permanent Workshop (12 Base Stats bought with Souls -> deep 30-day progression sink!). */
    private _renderWorkshopModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 692 : 1060;
        const cardH = P ? 132 : 110;
        const gapY = 10;
        const rows = P ? 6 : 4;
        const mh = 82 + rows * (cardH + gapY) + 16;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '圣殿魔导工坊', true, true);

        const discPct = Math.min(32, (ctx.profile.labLevels.lab_workshop_disc ?? 0) * 4);
        VfxDraw.drawText(
            g,
            `消耗灵魂永久抬升每局开局属性${discPct > 0 ? ` · 炼金锻折 -${discPct}%` : ''}`,
            ctx.vp.width * 0.5,
            y + 52,
            'bold 12px',
            MT_THEME.mutedText,
            'transparent',
            0,
            'center'
        );

        const cols = P ? 2 : 3;
        const gapX = 12;
        const padX = 20;
        const cardW = Math.floor((mw - padX * 2 - gapX * (cols - 1)) / cols);
        const sy0 = y + 78;

        MT_WORKSHOP.forEach((ws, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const cx = x + padX + col * (cardW + gapX);
            const cy = sy0 + row * (cardH + gapY);
            const lv = ctx.profile.workshopLevels[ws.id] ?? 0;
            const isMax = lv >= ws.maxLevel;
            const cost = getWorkshopSoulCost(ctx.profile, ws.id);
            const canBuy = !isMax && ctx.profile.souls >= cost;
            const tabCol = ws.tab === 'attack' ? '#F43F5E' : ws.tab === 'defense' ? '#38BDF8' : '#4ADE80';

            const hov = ctx.registerHit(`ws_${ws.id}`, cx, cy, cardW, cardH, () => ctx.onUpgradeWorkshop(ws.id));
            MtUiDraw.drawGlassCard(g, cx, cy, cardW, cardH, {
                cut: 9,
                fill: hov && canBuy ? MT_THEME.glassCardHover : MT_THEME.glassCard,
                border: hov ? MT_THEME.goldBright : canBuy ? 'rgba(214,182,114,0.58)' : '#253147',
                borderW: hov ? 1.6 : 1.1,
                accentLeft: canBuy || isMax ? tabCol : undefined,
            });

            g.drawPath(cx + 12, cy + 12, chamferPath(40, 40, 6), { fillStyle: '#080D1A' }, { strokeStyle: tabCol, lineWidth: 1.2 });
            MtIcons.draw(g, UPGRADE_ICONS[ws.linkedUpgrade], cx + 32, cy + 32, 12, tabCol, '#FFF8E6');

            VfxDraw.drawText(g, ws.nameZh, cx + 60, cy + 11, 'bold 14.5px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `Lv.${lv}/${ws.maxLevel}`, cx + cardW - 12, cy + 13, 'bold 11.5px', MT_THEME.goldBright, 'transparent', 0, 'right');
            VfxDraw.drawText(g, `每级 ${ws.perLevelLabelZh}`, cx + 60, cy + 34, 'bold 12px', '#67E8F9', 'transparent', 0, 'left');
            if (P) {
                VfxDraw.drawText(g, ws.descZh, cx + 14, cy + 59, '11px', MT_THEME.subtleText, 'transparent', 0, 'left');
            }

            const btnY = cy + cardH - 42;
            MtUiDraw.drawButton(g, cx + 12, btnY, cardW - 24, 32, isMax ? '已满级' : `锻造 · ${formatCompactNumber(cost)}`, {
                variant: canBuy ? 'cost' : 'secondary',
                disabled: !canBuy,
                hovered: hov,
                icon: isMax ? undefined : 'soul',
                iconColor: canBuy ? '#C084FC' : '#64748B',
                cut: 6,
                fontSize: 12.5,
            });
        });
    }

    /** 3-Column RPG Skill Tree Modal with Glowing Tier Connector Lines & Safe Text Wrapping. */
    private _renderSkillTreeModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 696 : 1060;
        const mh = P ? 980 : 576;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '三系魔导技能树', true, true);

        const bargainPct = Math.min(35, (ctx.profile.labLevels.lab_bargain ?? 0) * 5);
        VfxDraw.drawText(
            g,
            `点亮前置节点解锁高阶法术${bargainPct > 0 ? ` · 炼金议价 -${bargainPct}%` : ''}`,
            ctx.vp.width * 0.5,
            y + 50,
            'bold 12px',
            MT_THEME.mutedText,
            'transparent',
            0,
            'center'
        );

        const cols: Array<{ branch: MtUpgradeTab; title: string; accent: string }> = [
            { branch: 'attack', title: P ? '攻击系' : '攻击系 · 毁灭法术', accent: '#F43F5E' },
            { branch: 'defense', title: P ? '防御系' : '防御系 · 圣盾壁垒', accent: '#38BDF8' },
            { branch: 'utility', title: P ? '辅助系' : '辅助系 · 炼金时空', accent: '#4ADE80' },
        ];

        const colGap = P ? 10 : 18;
        const colW = Math.floor((mw - 28 - colGap * 2) / 3);
        const startX = x + 14;
        const colY = y + 72;
        const colH = mh - 88;

        cols.forEach((c, ci) => {
            const cx = startX + ci * (colW + colGap);
            const pts = getBranchTotalPoints(ctx.profile, c.branch);
            MtUiDraw.drawGlassCard(g, cx, colY, colW, colH, { cut: 9, fill: '#0A101E', border: 'rgba(214,182,114,0.26)', shadow: false });
            VfxDraw.drawText(g, `${c.title} (${pts})`, cx + colW * 0.5, colY + 11, 'bold 13.5px', c.accent, 'transparent', 0, 'center');

            const skills = MT_SKILLS.filter((s) => s.branch === c.branch).sort((a, b) => a.row - b.row);
            const stepY = P ? 206 : 108;
            const nodeH = P ? 174 : 88;

            // Pass 1: Vertical glowing progression connector spine between parent -> child nodes!
            const spineX = P ? cx + colW * 0.5 : cx + 42;
            for (let ri = 1; ri < skills.length; ri++) {
                const prevSk = skills[ri - 1];
                const sk = skills[ri];
                const prevLv = ctx.profile.skillLevels[prevSk.id] ?? 0;
                const metGate = pts >= sk.tierGate;
                const lit = prevLv > 0 && metGate;
                const yTop = colY + 42 + (ri - 1) * stepY + nodeH;
                const yBot = colY + 42 + ri * stepY;
                if (lit) {
                    VfxDraw.withAlpha(g, 0.35, () => g.drawLine(spineX, yTop, spineX, yBot, c.accent, 5));
                }
                g.drawLine(spineX, yTop, spineX, yBot, lit ? MT_THEME.goldBright : '#2A3752', lit ? 2.2 : 1.5);
                g.drawPoly(spineX, (yTop + yBot) * 0.5, [0, -3.5, 3.5, 0, 0, 3.5, -3.5, 0], lit ? MT_THEME.goldBright : '#334155');
            }

            // Pass 2: Skill Node Cards
            skills.forEach((sk, ri) => {
                const sy = colY + 42 + ri * stepY;
                const lv = ctx.profile.skillLevels[sk.id] ?? 0;
                const check = canUpgradeSkill(ctx.profile, sk.id);
                const cost = getSkillSoulCost(ctx.profile, sk.id);

                if (sk.tierGate > 0) {
                    const divY = sy - (P ? 16 : 10);
                    const met = pts >= sk.tierGate;
                    const tagW = 78;
                    MtUiDraw.drawTagPill(g, cx + colW * 0.5 - tagW * 0.5, divY - 8, tagW, 16, `门槛 ${pts}/${sk.tierGate}`, '#0B1222', met ? MT_THEME.goldFrame : '#334155', met ? MT_THEME.goldBright : '#94A3B8', 9.5);
                }

                const hov = ctx.registerHit(`skill_${sk.id}`, cx + 8, sy, colW - 16, nodeH, () => ctx.onUpgradeSkill(sk.id));
                MtUiDraw.drawGlassCard(g, cx + 8, sy, colW - 16, nodeH, {
                    cut: 8,
                    fill: hov && check.ok ? MT_THEME.glassCardHover : lv > 0 ? '#131E34' : '#0E1525',
                    border: hov ? MT_THEME.goldBright : lv > 0 ? c.accent : check.ok ? MT_THEME.goldFrame : '#253147',
                    borderW: hov ? 1.7 : lv > 0 ? 1.4 : 1.0,
                    shadow: false,
                });

                if (P) {
                    g.drawCircle(cx + colW * 0.5, sy + 30, 22, lv > 0 ? '#182440' : '#0B101D', lv > 0 ? sk.accentHex : '#475569', 1.7);
                    if (lv > 0) MtUiDraw.drawRadialArc(g, cx + colW * 0.5, sy + 30, 22, lv / Math.max(1, sk.maxLevel), MT_THEME.goldBright, 2.4);
                    MtIcons.draw(g, SKILL_ICONS[sk.id], cx + colW * 0.5, sy + 30, 13, lv > 0 ? sk.accentHex : '#64748B', '#FFF8E6');
                    VfxDraw.drawText(g, sk.nameZh, cx + colW * 0.5, sy + 57, 'bold 13.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');
                    VfxDraw.drawText(g, `Lv.${lv}/${sk.maxLevel}`, cx + colW * 0.5, sy + 75, 'bold 11.5px', lv > 0 ? MT_THEME.goldBright : '#94A3B8', 'transparent', 0, 'center');
                    const wrapped = MtUiDraw.wrapTextLines(sk.descZh, colW - 30, '10.5px', 2);
                    wrapped.forEach((ln, li) => {
                        VfxDraw.drawText(g, ln, cx + colW * 0.5, sy + 94 + li * 15, '10.5px', MT_THEME.mutedText, 'transparent', 0, 'center');
                    });
                    const shortLock = lv >= sk.maxLevel ? '已满级' : check.ok ? `${cost}` : sk.tierGate > pts ? `需本系${sk.tierGate}级` : ctx.profile.souls < cost ? `需${cost}魂` : '需前置';
                    MtUiDraw.drawButton(g, cx + 16, sy + nodeH - 38, colW - 32, 30, shortLock, {
                        variant: check.ok ? 'cost' : 'secondary',
                        disabled: !check.ok,
                        hovered: hov,
                        icon: check.ok ? 'soul' : undefined,
                        iconColor: '#C084FC',
                        cut: 6,
                        fontSize: 11.5,
                    });
                } else {
                    g.drawCircle(cx + 42, sy + 42, 22, lv > 0 ? '#182440' : '#0B101D', lv > 0 ? sk.accentHex : '#475569', 1.7);
                    if (lv > 0) MtUiDraw.drawRadialArc(g, cx + 42, sy + 42, 22, lv / Math.max(1, sk.maxLevel), MT_THEME.goldBright, 2.4);
                    MtIcons.draw(g, SKILL_ICONS[sk.id], cx + 42, sy + 42, 13, lv > 0 ? sk.accentHex : '#64748B', '#FFF8E6');
                    VfxDraw.drawText(g, sk.nameZh, cx + 74, sy + 11, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
                    VfxDraw.drawText(g, `Lv.${lv}/${sk.maxLevel}`, cx + colW - 18, sy + 12, 'bold 11.5px', lv > 0 ? MT_THEME.goldBright : '#94A3B8', 'transparent', 0, 'right');
                    const wrapped = MtUiDraw.wrapTextLines(sk.descZh, colW - 92, '10.5px', 2);
                    VfxDraw.drawText(g, wrapped[0] ?? sk.descZh, cx + 74, sy + 33, '10.5px', MT_THEME.mutedText, 'transparent', 0, 'left');
                    const statusText = lv >= sk.maxLevel ? '已满级' : check.ok ? `升级 · ${cost} 灵魂` : `${check.reasonZh} (${cost} 魂)`;
                    VfxDraw.drawText(g, statusText, cx + 74, sy + 60, 'bold 11.5px', lv >= sk.maxLevel ? '#4ADE80' : check.ok ? '#E9D5FF' : '#94A3B8', 'transparent', 0, 'left');
                }
            });
        });
    }

    /** 16-Rune Gacha + 3 Presets + Legal Drop Rate & Pity Disclosure Modal (tailored Portrait height — zero void!). */
    private _renderRunesModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 696 : 1060;
        const mh = P ? 726 : 596;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '魔导符文 · 祈愿与预设', true, true);
        const profile = ctx.profile;

        // Top Bar: 3 Loadout Presets + Pity Progress
        const presetNames = ['方案1·推图', '方案2·刷魂', '方案3·首领'];
        const pW = P ? 108 : 118;
        presetNames.forEach((lbl, idx) => {
            const px = x + 20 + idx * (pW + 6);
            const hov = ctx.registerHit(`rune_preset_${idx}`, px, y + 54, pW, 28, () => ctx.onSwitchRunePreset(idx as 0 | 1 | 2));
            MtUiDraw.drawButton(g, px, y + 54, pW, 28, lbl, {
                variant: profile.activeRunePreset === idx ? 'cost' : 'secondary',
                hovered: hov,
                cut: 6,
                fontSize: 11,
            });
        });

        const pityInfo = `稀有保底 ${profile.runePityRare}/${RUNE_PITY_RARE_CAP} · 史诗保底 ${profile.runePityEpic}/${RUNE_PITY_EPIC_CAP}`;
        VfxDraw.drawText(g, pityInfo, x + mw - 20, y + 61, 'bold 11px', '#FDE047', 'transparent', 0, 'right');

        // Equipped Slots Row (Portrait: top 6-slot strip; Landscape: left 2×3 column)
        if (P) {
            const slotY = y + 90;
            const sw = 104;
            const sGap = 8;
            const sx0 = x + (mw - (sw * 6 + sGap * 5)) * 0.5;
            for (let i = 0; i < 6; i++) {
                const sx = sx0 + i * (sw + sGap);
                const unlocked = i < profile.unlockedRuneSlots;
                const eqId = profile.equippedRunes[i];
                this._drawEquippedRuneSlot(g, ctx, sx, slotY, sw, 102, i, unlocked, eqId);
            }

            // 16 Runes Grid (2 pages of 8 cards: 4×2)
            const page = ctx.runePage % 2;
            const pageY = slotY + 112;
            const p0Hov = ctx.registerHit('rune_pg_0', x + 20, pageY, 126, 28, () => ctx.onSetRunePage(0));
            MtUiDraw.drawButton(g, x + 20, pageY, 126, 28, '图鉴 1~8', { variant: page === 0 ? 'cost' : 'secondary', hovered: p0Hov, cut: 6, fontSize: 11.5 });
            const p1Hov = ctx.registerHit('rune_pg_1', x + 154, pageY, 126, 28, () => ctx.onSetRunePage(1));
            MtUiDraw.drawButton(g, x + 154, pageY, 126, 28, '图鉴 9~16', { variant: page === 1 ? 'cost' : 'secondary', hovered: p1Hov, cut: 6, fontSize: 11.5 });
            VfxDraw.drawText(g, `已收集 ${Object.values(profile.runeLevels).filter((lv) => lv > 0).length}/${MT_RUNES.length}`, x + mw - 20, pageY + 7, 'bold 11.5px', MT_THEME.goldBright, 'transparent', 0, 'right');

            const slice = MT_RUNES.slice(page * 8, page * 8 + 8);
            const cw = 156;
            const ch = 166;
            const cGapX = 10;
            const cGapY = 10;
            const gx0 = x + (mw - (cw * 4 + cGapX * 3)) * 0.5;
            slice.forEach((r, idx) => {
                const cx = gx0 + (idx % 4) * (cw + cGapX);
                const cy = pageY + 38 + Math.floor(idx / 4) * (ch + cGapY);
                this._drawRuneCollectionCard(g, ctx, cx, cy, cw, ch, r.id);
            });
        } else {
            // Landscape Left 2×3 Equipped Slots
            const lx = x + 20;
            const ly = y + 94;
            for (let i = 0; i < 6; i++) {
                const sx = lx + (i % 2) * 144;
                const sy = ly + Math.floor(i / 2) * 114;
                this._drawEquippedRuneSlot(g, ctx, sx, sy, 134, 104, i, i < profile.unlockedRuneSlots, profile.equippedRunes[i]);
            }

            // Right: Paginated 8 runes (4×2)
            const rx = lx + 302;
            const page = ctx.runePage % 2;
            const p0Hov = ctx.registerHit('rune_pg_0', rx, ly, 120, 28, () => ctx.onSetRunePage(0));
            MtUiDraw.drawButton(g, rx, ly, 120, 28, '符文 1~8', { variant: page === 0 ? 'cost' : 'secondary', hovered: p0Hov, cut: 6, fontSize: 11.5 });
            const p1Hov = ctx.registerHit('rune_pg_1', rx + 128, ly, 120, 28, () => ctx.onSetRunePage(1));
            MtUiDraw.drawButton(g, rx + 128, ly, 120, 28, '符文 9~16', { variant: page === 1 ? 'cost' : 'secondary', hovered: p1Hov, cut: 6, fontSize: 11.5 });
            VfxDraw.drawText(g, MT_RUNE_DROP_RATES.disclosureZh, x + mw - 20, ly + 8, '10.5px', MT_THEME.subtleText, 'transparent', 0, 'right');

            const slice = MT_RUNES.slice(page * 8, page * 8 + 8);
            slice.forEach((r, idx) => {
                const cx = rx + (idx % 4) * 178;
                const cy = ly + 40 + Math.floor(idx / 4) * 150;
                this._drawRuneCollectionCard(g, ctx, cx, cy, 168, 140, r.id);
            });
        }

        // Pull Result Spotlight + Drop Rate Disclosure Line
        const resY = y + mh - 114;
        if (ctx.lastPullResults.length > 0) {
            const txt = '获得：' + ctx.lastPullResults.map((it) => `${MT_RUNE_MAP[it.runeId].nameZh}${it.leveledUp ? '[升星]' : it.isNew ? '[新]' : ''}`).join(' / ');
            MtUiDraw.drawGlassCard(g, x + 20, resY, mw - 40, 28, { cut: 6, fill: ctx.pullFlashTimer > 0 ? '#3A2810' : '#111A2E', border: MT_THEME.goldBright, shadow: false });
            const line = MtUiDraw.wrapTextLines(txt, mw - 64, 'bold 11.5px', 1)[0] ?? txt;
            VfxDraw.drawText(g, line, x + mw * 0.5, resY + 7, 'bold 11.5px', MT_THEME.goldBright, 'transparent', 0, 'center');
        } else {
            VfxDraw.drawText(g, `概率公示：${MT_RUNE_DROP_RATES.disclosureZh}`, x + mw * 0.5, resY + 7, '11px', MT_THEME.mutedText, 'transparent', 0, 'center');
        }

        // Bottom Gacha Buttons
        const btnY = y + mh - 70;
        const bGap = 12;
        const bCount = ctx.isIaaMode ? 3 : 2;
        const bw = Math.floor((mw - 40 - bGap * (bCount - 1)) / bCount);

        const p1Hov = ctx.registerHit('btn_pull_1', x + 20, btnY, bw, 50, () => ctx.onPullRune(1, false));
        MtUiDraw.drawButton(g, x + 20, btnY, bw, 50, `单抽 (${RUNE_PULL_1_COST})`, {
            variant: 'secondary',
            disabled: profile.gems < RUNE_PULL_1_COST,
            hovered: p1Hov,
            icon: 'gem',
            iconColor: '#34D399',
            fontSize: 13.5,
        });

        const p5Hov = ctx.registerHit('btn_pull_5', x + 20 + bw + bGap, btnY, bw, 50, () => ctx.onPullRune(5, false));
        MtUiDraw.drawButton(g, x + 20 + bw + bGap, btnY, bw, 50, `五连 (${RUNE_PULL_5_COST})`, {
            variant: 'primary',
            disabled: profile.gems < RUNE_PULL_5_COST,
            hovered: p5Hov,
            icon: 'gem',
            iconColor: '#ECFDF5',
            fontSize: 14,
            time: ctx.time,
        });

        if (ctx.isIaaMode) {
            const usedToday = profile.dailySupplyDay === getTodayDayKey();
            const adHov = ctx.registerHit('btn_daily_supply', x + 20 + (bw + bGap) * 2, btnY, bw, 50, () => ctx.onPullRune(5, true));
            MtUiDraw.drawButton(g, x + 20 + (bw + bGap) * 2, btnY, bw, 50, usedToday ? '今日已领' : '免费五连', {
                subLabel: usedToday ? undefined : '每日补给',
                variant: 'iaa',
                disabled: usedToday,
                hovered: adHov,
                icon: usedToday ? undefined : 'play_video',
                iconColor: '#FFFBEB',
                fontSize: 13,
                time: ctx.time,
            });
        }
    }

    private _drawEquippedRuneSlot(
        g: Laya.Graphics,
        ctx: MtModalContext,
        sx: number,
        sy: number,
        sw: number,
        sh: number,
        idx: number,
        unlocked: boolean,
        eqId: MtRuneId | undefined
    ): void {
        if (unlocked && eqId) {
            const spec = MT_RUNE_MAP[eqId];
            const lv = ctx.profile.runeLevels[eqId] ?? 1;
            const hov = ctx.registerHit(`eq_rune_${eqId}`, sx, sy, sw, sh, () => ctx.onToggleRune(eqId));
            const rs = RARITY_STYLE[spec.rarity];
            MtUiDraw.drawGlassCard(g, sx, sy, sw, sh, { cut: 8, fill: rs.botBg, glowTint: rs.border, border: rs.border, borderW: hov ? 2.0 : 1.4, shadow: false });
            MtUiDraw.drawRuneEmblem(g, sx + sw * 0.5, sy + 32, 18, spec.rarity, RUNE_ICONS[eqId], ctx.time);
            VfxDraw.drawText(g, spec.nameZh, sx + sw * 0.5, sy + 58, 'bold 11.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');
            VfxDraw.drawText(g, `Lv.${lv} 卸下`, sx + sw * 0.5, sy + 77, '10px', MT_THEME.mutedText, 'transparent', 0, 'center');
        } else if (unlocked) {
            MtUiDraw.drawGlassCard(g, sx, sy, sw, sh, { cut: 8, fill: '#0A0F1D', border: '#2A3752', shadow: false });
            VfxDraw.drawText(g, '空槽', sx + sw * 0.5, sy + sh * 0.5 - 6, 'bold 12px', '#64748B', 'transparent', 0, 'center');
        } else {
            const nextSlot = idx === ctx.profile.unlockedRuneSlots;
            const cost = RUNE_SLOT_COSTS[idx] ?? 420;
            const hov = nextSlot ? ctx.registerHit(`unlock_slot_${idx}`, sx, sy, sw, sh, () => ctx.onUnlockRuneSlot()) : false;
            MtUiDraw.drawGlassCard(g, sx, sy, sw, sh, { cut: 8, fill: '#0A0F1D', border: nextSlot ? MT_THEME.gemGreen : '#1E293B', borderW: hov ? 1.8 : 1.1, shadow: false });
            VfxDraw.drawText(g, nextSlot ? '解锁槽位' : '未解锁', sx + sw * 0.5, sy + 32, 'bold 11.5px', nextSlot ? MT_THEME.gemGreen : '#475569', 'transparent', 0, 'center');
            if (nextSlot) VfxDraw.drawText(g, `${cost} 钻`, sx + sw * 0.5, sy + 56, 'bold 13px', '#A7F3D0', 'transparent', 0, 'center');
        }
    }

    private _drawRuneCollectionCard(g: Laya.Graphics, ctx: MtModalContext, cx: number, cy: number, cw: number, ch: number, runeId: MtRuneId): void {
        const r = MT_RUNE_MAP[runeId];
        const lv = ctx.profile.runeLevels[runeId] ?? 0;
        const copies = ctx.profile.runeCopies[runeId] ?? 0;
        const need = getRuneCopiesNeeded(lv);
        const isEq = ctx.profile.equippedRunes.includes(runeId);
        const rs = RARITY_STYLE[r.rarity];
        const hov = ctx.registerHit(`col_rune_${runeId}`, cx, cy, cw, ch, () => ctx.onToggleRune(runeId), { tooltip: `${r.nameZh}\n${r.descZh}` });

        MtUiDraw.drawGlassCard(g, cx, cy, cw, ch, {
            cut: 8,
            fill: lv > 0 ? rs.botBg : '#0B0F1A',
            glowTint: lv > 0 ? rs.border : undefined,
            border: isEq ? '#4ADE80' : lv > 0 ? rs.border : '#243047',
            borderW: isEq || hov ? 1.8 : 1.1,
            shadow: false,
        });
        VfxDraw.withAlpha(g, lv > 0 ? 1 : 0.36, () => {
            MtUiDraw.drawRuneEmblem(g, cx + cw * 0.5, cy + 32, 18, r.rarity, RUNE_ICONS[runeId], ctx.time);
        });
        VfxDraw.drawText(g, r.nameZh, cx + cw * 0.5, cy + 56, 'bold 12px', lv > 0 ? MT_THEME.ivoryText : '#64748B', 'transparent', 0, 'center');
        VfxDraw.drawText(g, r.shortTagZh, cx + cw * 0.5, cy + 74, '10.5px', lv > 0 ? rs.border : '#475569', 'transparent', 0, 'center');
        if (lv > 0) {
            MtUiDraw.drawMetallicBar(g, cx + 10, cy + ch - 40, cw - 20, 14, copies / Math.max(1, need), copies / Math.max(1, need), '#4ADE80', '#BBF7D0', {
                label: `Lv.${lv} (${copies}/${need})`,
            });
            VfxDraw.drawText(g, isEq ? '已装备' : '点此装备', cx + cw * 0.5, cy + ch - 20, 'bold 10.5px', isEq ? '#4ADE80' : MT_THEME.mutedText, 'transparent', 0, 'center');
        } else {
            VfxDraw.drawText(g, '祈愿解锁', cx + cw * 0.5, cy + ch - 26, '10.5px', '#64748B', 'transparent', 0, 'center');
        }
    }

    /** 8-Project Alchemy Lab Modal with Voluntary IAA 2h Speedup! */
    private _renderLabModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 696 : 1020;
        const mh = P ? 980 : 586;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '炼金实验室 · 离线研究', true, true);
        const profile = ctx.profile;
        const speedLeft = getAdRemainingToday(profile, 'lab_speedup');

        // 2 Queue Monitors
        const qW = P ? mw - 40 : 480;
        const qH = 72;
        for (let s = 0; s < 2; s++) {
            const sx = P ? x + 20 : x + 20 + s * (qW + 20);
            const sy = P ? y + 58 + s * (qH + 8) : y + 60;
            const unlocked = s < profile.labSlotsUnlocked;
            const job = profile.labQueue[s];

            if (unlocked && job) {
                const spec = MT_LABS.find((l) => l.id === job.labId)!;
                const elapsed = Math.max(0, (Date.now() - job.startedAtMs) / 1000);
                const rem = Math.max(0, Math.ceil(job.durationSec - elapsed));
                MtUiDraw.drawGlassCard(g, sx, sy, qW, qH, { cut: 9, border: '#38BDF8', shadow: false });
                VfxDraw.drawText(g, `槽位${s + 1} · ${spec.nameZh}`, sx + 14, sy + 10, 'bold 13.5px', '#E0F2FE', 'transparent', 0, 'left');
                const barW = ctx.isIaaMode && speedLeft > 0 ? qW - 170 : qW - 28;
                MtUiDraw.drawMetallicBar(g, sx + 14, sy + 38, barW, 20, elapsed / Math.max(1, job.durationSec), elapsed / Math.max(1, job.durationSec), '#38BDF8', '#BAE6FD', {
                    label: `剩余 ${rem}s`,
                });
                if (ctx.isIaaMode && speedLeft > 0) {
                    const spHov = ctx.registerHit(`lab_speed_${s}`, sx + qW - 146, sy + 17, 134, 38, () => ctx.onSpeedUpLab(s));
                    MtUiDraw.drawButton(g, sx + qW - 146, sy + 17, 134, 38, `加速2h (${speedLeft})`, {
                        variant: 'iaa',
                        hovered: spHov,
                        icon: 'play_video',
                        iconColor: '#FFFBEB',
                        fontSize: 11.5,
                        time: ctx.time,
                    });
                }
            } else if (unlocked) {
                MtUiDraw.drawGlassCard(g, sx, sy, qW, qH, { cut: 9, border: MT_THEME.goldMuted, shadow: false });
                VfxDraw.drawText(g, `研究槽位 ${s + 1} · 空闲中`, sx + qW * 0.5, sy + 18, 'bold 13.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');
                VfxDraw.drawText(g, '点击下方任意炼金课题开始离线研究', sx + qW * 0.5, sy + 42, '11px', MT_THEME.subtleText, 'transparent', 0, 'center');
            } else {
                const hov = ctx.registerHit('btn_unlock_assistant', sx, sy, qW, qH, () => ctx.onUnlockLabAssistant());
                MtUiDraw.drawGlassCard(g, sx, sy, qW, qH, { cut: 9, border: MT_THEME.gemGreen, borderW: hov ? 1.9 : 1.3, shadow: false });
                VfxDraw.drawText(g, '炼金助手 · 解锁第 2 并行队列', sx + 16, sy + 15, 'bold 14px', '#A7F3D0', 'transparent', 0, 'left');
                VfxDraw.drawText(g, '同时推进 2 项离线研究', sx + 16, sy + 40, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'left');
                MtUiDraw.drawButton(g, sx + qW - 130, sy + 17, 116, 38, `${LAB_ASSISTANT_GEM_COST} 钻`, {
                    variant: 'primary',
                    disabled: profile.gems < LAB_ASSISTANT_GEM_COST,
                    hovered: hov,
                    icon: 'gem',
                    iconColor: '#ECFDF5',
                    fontSize: 12.5,
                });
            }
        }

        // 8 Lab Project Cards (Portrait: 2×4, Landscape: 4×2)
        const cols = P ? 2 : 4;
        const gap = 12;
        const cardW = Math.floor((mw - 40 - gap * (cols - 1)) / cols);
        const cardH = P ? 174 : 196;
        const sy0 = P ? y + 224 : y + 152;

        MT_LABS.forEach((lab, idx) => {
            const cx = x + 20 + (idx % cols) * (cardW + gap);
            const cy = sy0 + Math.floor(idx / cols) * (cardH + gap);
            const lv = profile.labLevels[lab.id] ?? 0;
            const isMax = lv >= lab.maxLevel;
            const running = profile.labQueue.some((j) => j.labId === lab.id);
            const cost = getLabSoulCost(profile, lab.id);
            const dur = getLabDurationSec(profile, lab.id);
            const canStart = !isMax && !running && profile.labQueue.length < profile.labSlotsUnlocked && profile.souls >= cost;

            const hov = ctx.registerHit(`lab_${lab.id}`, cx, cy, cardW, cardH, () => ctx.onStartLab(lab.id));
            MtUiDraw.drawGlassCard(g, cx, cy, cardW, cardH, {
                cut: 9,
                fill: hov && canStart ? MT_THEME.glassCardHover : MT_THEME.glassCard,
                border: running ? '#38BDF8' : canStart ? 'rgba(214,182,114,0.58)' : '#253147',
                borderW: hov ? 1.6 : 1.1,
                accentLeft: running ? '#38BDF8' : canStart ? MT_THEME.goldFrame : undefined,
            });
            g.drawCircle(cx + 28, cy + 28, 16, '#080D1A', running ? '#38BDF8' : MT_THEME.goldMuted, 1.3);
            MtIcons.draw(g, LAB_ICONS[lab.id] ?? 'flask', cx + 28, cy + 28, 9.5, running ? '#38BDF8' : MT_THEME.goldBright, '#FFFFFF');
            VfxDraw.drawText(g, lab.nameZh, cx + 52, cy + 15, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `Lv.${lv}/${lab.maxLevel}`, cx + cardW - 12, cy + 17, 'bold 11.5px', MT_THEME.goldBright, 'transparent', 0, 'right');

            const descLines = MtUiDraw.wrapTextLines(lab.descZh, cardW - 28, '11px', 2);
            descLines.forEach((ln, li) => {
                VfxDraw.drawText(g, ln, cx + 14, cy + 56 + li * 17, '11px', '#CBD5E1', 'transparent', 0, 'left');
            });
            VfxDraw.drawText(g, `耗时：${dur} 秒`, cx + 14, cy + cardH - 64, '11px', '#7DD3FC', 'transparent', 0, 'left');

            MtUiDraw.drawButton(g, cx + 12, cy + cardH - 42, cardW - 24, 32, isMax ? '已达巅峰' : running ? '研究中...' : `研究 (${cost})`, {
                variant: canStart ? 'cost' : 'secondary',
                disabled: !canStart,
                hovered: hov,
                icon: canStart ? 'soul' : undefined,
                iconColor: '#C084FC',
                fontSize: 12,
            });
        });
    }

    /** Journey Modal: Sub-Tab 1 = Daily Quests + S1 Free 15-Tier Season Pass | Sub-Tab 2 = 16 Achievements + Leaderboard. */
    private _renderJourneyModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 696 : 1020;
        const mh = P ? 1030 : 576;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '星穹征程 · 季票 · 榜');
        const profile = ctx.profile;

        // Top Sub-Tabs
        const t1Hov = ctx.registerHit('jtab_pass', x + 24, y + 56, 200, 34, () => ctx.onSetJourneyTab('pass'));
        MtUiDraw.drawButton(g, x + 24, y + 56, 200, 34, '每日悬赏 & S1免费季票', { variant: ctx.journeyTab === 'pass' ? 'cost' : 'secondary', hovered: t1Hov, cut: 7, fontSize: 12.5 });
        const t2Hov = ctx.registerHit('jtab_ranks', x + 234, y + 56, 200, 34, () => ctx.onSetJourneyTab('ranks'));
        MtUiDraw.drawButton(g, x + 234, y + 56, 200, 34, `成就 (${profile.achievements.length}/16) & 榜单`, { variant: ctx.journeyTab === 'ranks' ? 'cost' : 'secondary', hovered: t2Hov, cut: 7, fontSize: 12.5 });

        if (ctx.journeyTab === 'pass') {
            // Daily Quests
            const qY = y + 102;
            const qW = P ? mw - 48 : 460;
            MtUiDraw.drawGlassCard(g, x + 24, qY, qW, 236, { cut: 9, fill: '#0A101E', border: 'rgba(214,182,114,0.42)', shadow: false });
            VfxDraw.drawText(g, '每日悬赏（完成额外赠 35 季票积分）', x + 40, qY + 12, 'bold 13px', MT_THEME.goldBright, 'transparent', 0, 'left');
            profile.dailyQuests.forEach((q, idx) => {
                const ry = qY + 42 + idx * 61;
                const ready = !q.claimed && q.progress >= q.target;
                MtUiDraw.drawGlassCard(g, x + 36, ry, qW - 24, 53, { cut: 7, border: ready ? '#34D399' : '#253147', accentLeft: ready ? '#34D399' : undefined, shadow: false });
                VfxDraw.drawText(g, q.titleZh, x + 48, ry + 8, 'bold 13px', MT_THEME.ivoryText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `进度 ${q.progress}/${q.target} · ${q.rewardGems}钻 + ${q.rewardSouls}魂`, x + 48, ry + 29, '11px', MT_THEME.mutedText, 'transparent', 0, 'left');
                const hov = ctx.registerHit(`quest_${q.id}`, x + qW - 94, ry + 9, 84, 34, () => ctx.onClaimQuest(q.id));
                MtUiDraw.drawButton(g, x + qW - 94, ry + 9, 84, 34, q.claimed ? '已领' : ready ? '领取' : '进行中', { variant: ready ? 'primary' : 'secondary', disabled: !ready, hovered: hov, fontSize: 12 });
            });

            // S1 Free 15-Tier Season Pass
            const spX = P ? x + 24 : x + 498;
            const spY = P ? qY + 250 : qY;
            const spW = P ? mw - 48 : mw - 522;
            const spH = P ? mh - (spY - y) - 20 : 444;
            MtUiDraw.drawGlassCard(g, spX, spY, spW, spH, { cut: 9, fill: '#0A101E', border: 'rgba(192,132,252,0.52)', shadow: false });
            VfxDraw.drawText(g, `S1 星穹季票（100%免费 · 当前积分 ${profile.seasonXp}/2000）`, spX + 16, spY + 12, 'bold 13px', '#E9D5FF', 'transparent', 0, 'left');
            MtUiDraw.drawMetallicBar(g, spX + 16, spY + 36, spW - 32, 16, profile.seasonXp / 2000, profile.seasonXp / 2000, '#A855F7', '#F5D0FE');

            // 3 Pages of 5 tiers
            const pg = ctx.seasonPage % 3;
            for (let p = 0; p < 3; p++) {
                const bx = spX + 16 + p * 106;
                const hov = ctx.registerHit(`sp_pg_${p}`, bx, spY + 60, 98, 28, () => ctx.onSetSeasonPage(p));
                MtUiDraw.drawButton(g, bx, spY + 60, 98, 28, `Lv.${p * 5 + 1}~${p * 5 + 5}`, { variant: pg === p ? 'cost' : 'secondary', hovered: hov, cut: 6, fontSize: 11.5 });
            }

            const tiers = MT_SEASON_TIERS.slice(pg * 5, pg * 5 + 5);
            const rowH = P ? 96 : 62;
            tiers.forEach((t, idx) => {
                const ty = spY + 98 + idx * (rowH + 8);
                const reached = profile.seasonXp >= t.xpRequired;
                const claimed = profile.seasonClaimedTiers.includes(t.tier);
                const canClaim = reached && !claimed;
                MtUiDraw.drawGlassCard(g, spX + 16, ty, spW - 32, rowH, { cut: 7, border: canClaim ? '#34D399' : reached ? MT_THEME.goldFrame : '#253147', accentLeft: canClaim ? '#34D399' : undefined, shadow: false });
                VfxDraw.drawText(g, `T${t.tier} · ${t.labelZh}`, spX + 30, ty + 12, 'bold 14px', canClaim ? '#A7F3D0' : MT_THEME.ivoryText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `需 ${t.xpRequired} 季票积分`, spX + 30, ty + 36, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'left');
                const cHov = ctx.registerHit(`claim_s_${t.tier}`, spX + spW - 120, ty + (rowH - 34) * 0.5, 90, 34, () => ctx.onClaimSeasonTier(t.tier));
                MtUiDraw.drawButton(g, spX + spW - 120, ty + (rowH - 34) * 0.5, 90, 34, claimed ? '已领' : canClaim ? '领取' : '未达', { variant: canClaim ? 'primary' : 'secondary', disabled: !canClaim, hovered: cHov, fontSize: 12 });
            });
        } else {
            // Achievements (16) + Boss Leaderboard
            const aY = y + 102;
            const aW = P ? mw - 48 : 540;
            const aH = P ? 440 : 444;
            MtUiDraw.drawGlassCard(g, x + 24, aY, aW, aH, { cut: 9, fill: '#0A101E', border: 'rgba(214,182,114,0.34)', shadow: false });
            VfxDraw.drawText(g, `平台成就里程碑 (${profile.achievements.length}/${MT_ACHIEVEMENTS.length})`, x + 40, aY + 12, 'bold 13px', MT_THEME.goldBright, 'transparent', 0, 'left');
            const aw = Math.floor((aW - 36) / 2);
            MT_ACHIEVEMENTS.forEach((a, idx) => {
                const col = idx % 2;
                const row = Math.floor(idx / 2);
                const ax = x + 36 + col * (aw + 12);
                const ry = aY + 42 + row * 48;
                const unl = profile.achievements.includes(a.id);
                g.drawPath(ax, ry, chamferPath(aw, 40, 6), { fillStyle: unl ? '#132B24' : '#0E1525' }, { strokeStyle: unl ? '#34D399' : '#243047', lineWidth: 1.0 });
                if (unl) g.drawPoly(ax + 12, ry + 13, [0, -4, 4, 0, 0, 4, -4, 0], '#34D399');
                VfxDraw.drawText(g, a.nameZh, ax + (unl ? 22 : 10), ry + 6, 'bold 11.5px', unl ? '#A7F3D0' : '#94A3B8', 'transparent', 0, 'left');
                const descLine = MtUiDraw.wrapTextLines(a.descZh, aw - 62, '10px', 1)[0] ?? a.descZh;
                VfxDraw.drawText(g, descLine, ax + 10, ry + 23, '10px', MT_THEME.subtleText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `+${a.rewardGems}钻`, ax + aw - 10, ry + 12, 'bold 11px', unl ? '#34D399' : '#64748B', 'transparent', 0, 'right');
            });

            const rX = P ? x + 24 : x + 578;
            const rY = P ? aY + aH + 14 : aY;
            const rW = P ? mw - 48 : mw - 602;
            const rH = P ? mh - (rY - y) - 20 : 444;
            MtUiDraw.drawGlassCard(g, rX, rY, rW, rH, { cut: 10, fill: '#0A101E', border: 'rgba(244,63,94,0.48)', shadow: false });
            VfxDraw.drawText(g, '首领讨伐排行榜', rX + rW * 0.5, rY + 12, 'bold 14.5px', '#FDA4AF', 'transparent', 0, 'center');
            const board = buildBossLeaderboard(profile);
            board.forEach((row, idx) => {
                const ry = rY + 46 + idx * 54;
                g.drawPath(rX + 14, ry, chamferPath(rW - 28, 46, 7), { fillStyle: row.isPlayer ? '#251D3D' : '#10182B' }, { strokeStyle: row.isPlayer ? MT_THEME.goldBright : '#253147', lineWidth: row.isPlayer ? 1.6 : 1.0 });
                VfxDraw.drawText(g, `#${idx + 1}`, rX + 34, ry + 14, 'bold 15px', idx === 0 ? '#FACC15' : '#CBD5E1', 'transparent', 0, 'center');
                VfxDraw.drawText(g, `${row.name}${row.isPlayer ? ' (你)' : ''}`, rX + 58, ry + 8, 'bold 13.5px', row.isPlayer ? MT_THEME.goldBright : MT_THEME.ivoryText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `${row.worldTag} · 第${row.bestWave}波`, rX + 58, ry + 27, '10.5px', MT_THEME.subtleText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `${row.bossKills} 首领`, rX + rW - 24, ry + 14, 'bold 14px', '#FDA4AF', 'transparent', 0, 'right');
            });
        }
    }

    /** Layered Stylized Vector Wizard Bust Preview for Wardrobe Mage Skins (replaces triangle-on-circle!). */
    private _drawMageSkinPreview(g: Laya.Graphics, cx: number, cy: number, robeHex: string, trimHex: string, orbHex: string): void {
        // Luminous circular arcane backdrop
        VfxDraw.drawGlowCircle(g, cx, cy, 42, orbHex, 0.24);
        g.drawCircle(cx, cy, 34, '#080D1A', trimHex, 1.8);
        VfxDraw.withAlpha(g, 0.16, () => g.drawCircle(cx, cy, 30, robeHex));

        // Flowing wizard robe cloak shoulders & gilded collar
        g.drawPoly(cx, cy, [-20, 26, -15, 6, 0, 2, 15, 6, 20, 26], robeHex, trimHex, 1.3);
        g.drawLines(cx, cy, [-10, 6, 0, 15, 10, 6], trimHex, 2.0);

        // Shadowed wizard face + luminous arcane eyes
        g.drawCircle(cx, cy - 2, 9.5, '#131A2C', trimHex, 1.0);
        g.drawCircle(cx - 3.5, cy - 2, 2.0, orbHex);
        g.drawCircle(cx + 3.5, cy - 2, 2.0, orbHex);

        // Curved pointed wizard hat + gilded star band
        g.drawPoly(cx, cy, [-24, -6, -10, -11, 10, -11, 24, -6, 0, -2], robeHex, trimHex, 1.2);
        g.drawPoly(cx, cy, [6, -32, -3, -20, 13, -8, -13, -8], robeHex, trimHex, 1.3);
        g.drawLine(cx - 12, cy - 10, cx + 12, cy - 10, trimHex, 2.4);
        g.drawPoly(cx, cy - 14, [0, -3.5, 3, 0, 0, 3.5, -3, 0], '#FEF08A');

        // Hovering staff crystal orb
        VfxDraw.drawGlowCircle(g, cx + 24, cy - 14, 11, orbHex, 0.45);
        g.drawCircle(cx + 24, cy - 14, 5.5, orbHex, '#FFFFFF', 1.1);
    }

    /** Layered Stylized Vector Castle Spire Preview for Wardrobe Spire Skins. */
    private _drawSpireSkinPreview(g: Laya.Graphics, cx: number, cy: number, stoneHex: string, accentHex: string, glowHex: string): void {
        VfxDraw.drawGlowCircle(g, cx, cy, 42, glowHex, 0.24);
        g.drawCircle(cx, cy, 34, '#080D1A', glowHex, 1.8);
        // Citadel foundation & keep tower
        g.drawRect(cx - 20, cy + 14, 40, 10, stoneHex, accentHex, 1.1);
        g.drawRect(cx - 14, cy - 6, 28, 22, stoneHex, accentHex, 1.2);
        // Crenellations
        g.drawRect(cx - 17, cy - 13, 8, 8, stoneHex, accentHex, 1.0);
        g.drawRect(cx - 4, cy - 13, 8, 8, stoneHex, accentHex, 1.0);
        g.drawRect(cx + 9, cy - 13, 8, 8, stoneHex, accentHex, 1.0);
        // Gothic spire roof + glowing arcane summit crystal
        g.drawPoly(cx, cy, [0, -30, 11, -13, -11, -13], accentHex, glowHex, 1.1);
        g.drawRect(cx - 4, cy + 2, 8, 12, '#080D1A', glowHex, 1.0);
        VfxDraw.drawGlowCircle(g, cx, cy - 26, 9, glowHex, 0.55);
        g.drawPoly(cx, cy - 26, [0, -5, 4, 0, 0, 5, -4, 0], '#FFFFFF', glowHex, 1.0);
    }

    /** Wardrobe Modal: 6 3D Mage Skins + 4 3D Castle Spire Skins (Auto-fit Portrait height — zero void!). */
    private _renderWardrobeModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 692 : 960;
        const mh = P ? (ctx.wardrobeTab === 'mage' ? 842 : 668) : 500;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '大法师圣装 & 魔塔外观', true, true);
        const profile = ctx.profile;

        const w1 = ctx.registerHit('wtab_mage', x + 24, y + 56, 194, 34, () => ctx.onSetWardrobeTab('mage'));
        MtUiDraw.drawButton(g, x + 24, y + 56, 194, 34, `大法师圣装 (${profile.unlockedSkins.length}/${MT_SKINS.length})`, { variant: ctx.wardrobeTab === 'mage' ? 'cost' : 'secondary', hovered: w1, cut: 7, fontSize: 12.5 });
        const w2 = ctx.registerHit('wtab_spire', x + 228, y + 56, 194, 34, () => ctx.onSetWardrobeTab('spire'));
        MtUiDraw.drawButton(g, x + 228, y + 56, 194, 34, `城堡外观 (${profile.unlockedSpireSkins.length}/${MT_SPIRE_SKINS.length})`, { variant: ctx.wardrobeTab === 'spire' ? 'cost' : 'secondary', hovered: w2, cut: 7, fontSize: 12.5 });

        if (ctx.wardrobeTab === 'mage') {
            const cols = P ? 2 : 3;
            const gap = 14;
            const cw = Math.floor((mw - 48 - gap * (cols - 1)) / cols);
            const ch = P ? 228 : 178;
            MT_SKINS.forEach((sk, idx) => {
                const cx = x + 24 + (idx % cols) * (cw + gap);
                const cy = y + 104 + Math.floor(idx / cols) * (ch + gap);
                const unl = profile.unlockedSkins.includes(sk.id);
                const eq = profile.equippedSkin === sk.id;
                const hov = ctx.registerHit(`skin_${sk.id}`, cx, cy, cw, ch, () => ctx.onSelectMageSkin(sk.id));
                MtUiDraw.drawGlassCard(g, cx, cy, cw, ch, {
                    cut: 10,
                    fill: eq ? '#112622' : hov ? MT_THEME.glassCardHover : MT_THEME.glassCard,
                    glowTint: sk.staffHex,
                    border: eq ? '#4ADE80' : unl ? MT_THEME.goldFrame : '#2C3A55',
                    borderW: eq || hov ? 1.9 : 1.2,
                });
                this._drawMageSkinPreview(g, cx + cw * 0.5, cy + 50, sk.robeHex, sk.trimHex, sk.staffHex);
                VfxDraw.drawText(g, sk.nameZh, cx + cw * 0.5, cy + 94, 'bold 15px', MT_THEME.ivoryText, 'transparent', 0, 'center');
                VfxDraw.drawText(g, sk.bonusLabelZh, cx + cw * 0.5, cy + 118, 'bold 12px', sk.trimHex, 'transparent', 0, 'center');
                MtUiDraw.drawButton(g, cx + 16, cy + ch - 46, cw - 32, 34, eq ? '已穿戴' : unl ? '切换圣装' : `${sk.unlockSouls} 解锁`, {
                    variant: eq ? 'secondary' : unl ? 'primary' : 'cost',
                    disabled: eq || (!unl && profile.souls < sk.unlockSouls),
                    hovered: hov,
                    icon: !eq && !unl ? 'soul' : undefined,
                    iconColor: '#C084FC',
                    fontSize: 12.5,
                });
            });
        } else {
            const cols = 2;
            const gap = 16;
            const cw = Math.floor((mw - 48 - gap) / 2);
            const ch = P ? 256 : 178;
            MT_SPIRE_SKINS.forEach((sp, idx) => {
                const cx = x + 24 + (idx % cols) * (cw + gap);
                const cy = y + 104 + Math.floor(idx / cols) * (ch + gap);
                const unl = profile.unlockedSpireSkins.includes(sp.id);
                const eq = profile.equippedSpireSkin === sp.id;
                const hov = ctx.registerHit(`spire_${sp.id}`, cx, cy, cw, ch, () => ctx.onSelectSpireSkin(sp.id));
                MtUiDraw.drawGlassCard(g, cx, cy, cw, ch, {
                    cut: 10,
                    fill: eq ? '#112622' : hov ? MT_THEME.glassCardHover : MT_THEME.glassCard,
                    glowTint: sp.glowHex,
                    border: eq ? '#4ADE80' : unl ? MT_THEME.goldFrame : '#2C3A55',
                    borderW: eq || hov ? 1.9 : 1.2,
                });
                this._drawSpireSkinPreview(g, cx + cw * 0.5, cy + 52, sp.stoneHex, sp.accentHex, sp.glowHex);
                VfxDraw.drawText(g, sp.nameZh, cx + cw * 0.5, cy + 98, 'bold 15px', MT_THEME.ivoryText, 'transparent', 0, 'center');
                VfxDraw.drawText(g, sp.bonusLabelZh, cx + cw * 0.5, cy + 122, 'bold 12.5px', sp.glowHex, 'transparent', 0, 'center');
                MtUiDraw.drawButton(g, cx + 18, cy + ch - 46, cw - 36, 34, eq ? '已装备' : unl ? '切换城堡' : `${sp.unlockGems} 解锁`, {
                    variant: eq ? 'secondary' : unl ? 'primary' : 'cost',
                    disabled: eq || (!unl && profile.gems < sp.unlockGems),
                    hovered: hov,
                    icon: !eq && !unl ? 'gem' : undefined,
                    iconColor: '#34D399',
                    fontSize: 12.5,
                });
            });
        }
    }

    /** Roguelite 3-Choice Boon Modal — Obsidian-Glass Tarot Cards with Luminous Halos & Safe Wrapping! */
    public renderBoonModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const W = ctx.vp.width;
        this._drawDimBg(g, ctx.vp, 0.82);

        const topY = P ? Math.max(108, ctx.vp.safeTop + 96) : 68;
        MtUiDraw.drawHeaderDivider(g, W * 0.5, topY, P ? 260 : 310, `第 ${ctx.model.wave} 波达成 · 选择魔导祝福`);
        VfxDraw.drawCrispText(g, '凑齐同系祝福与核心法术，第 5 波起触发【超武觉醒】', W * 0.5, topY + 30, 'bold 12px', MT_THEME.goldBright, 'center', 0.8);

        const boons = ctx.model.pendingBoons;
        const archLabel: Record<string, { name: string; color: string; pillBg: string }> = {
            flame: { name: '炽炎流派', color: '#FB923C', pillBg: '#3B1609' },
            frost: { name: '寒霜壁垒', color: '#38BDF8', pillBg: '#08273B' },
            arcane: { name: '星穹奥术', color: '#C084FC', pillBg: '#271140' },
            economy: { name: '炼金续航', color: '#4ADE80', pillBg: '#0A2E1E' },
        };

        if (P) {
            const cw = W - 52;
            const ch = 204;
            const gap = 16;
            const sy0 = topY + 62;
            boons.forEach((b, idx) => {
                const cardPop = easeOutBack(Math.max(0, Math.min(1, (ctx.modalAnim - idx * 0.08) / 0.72)));
                const cx = 26;
                const cy = sy0 + idx * (ch + gap) + (1 - cardPop) * 28;
                const rs = RARITY_STYLE[b.rarity];
                const arch = archLabel[b.archetype];
                const stacks = ctx.model.boonStacks[b.id] ?? 0;
                const hov = ctx.registerHit(`boon_${b.id}`, cx, cy, cw, ch, () => ctx.onChooseBoon(b.id));

                MtUiDraw.drawGlassCard(g, cx, cy, cw, ch, {
                    cut: 12,
                    fill: hov ? '#141F36' : '#0D1527',
                    glowTint: arch.color,
                    border: hov ? '#FEF08A' : rs.border,
                    borderW: hov ? 2.2 : 1.5,
                    accentLeft: arch.color,
                    alpha: 0.96,
                });

                // Luminous archetype medallion on left
                const icx = cx + 66;
                const icy = cy + ch * 0.5;
                VfxDraw.drawGlowCircle(g, icx, icy, 46, arch.color, hov ? 0.34 : 0.22);
                g.drawCircle(icx, icy, 38, '#080D1A', rs.border, 2.0);
                MtIcons.draw(g, BOON_ICONS[b.id] ?? 'flame', icx, icy, 21, arch.color, '#FFF8E6');

                // Archetype + Rarity Tag Pill
                const pillLabel = `${arch.name} · ${rs.labelZh}${stacks > 0 ? ` · ${stacks}/${b.maxStacks}` : ''}`;
                const pillW = Math.max(118, MtUiDraw.measureTextWidth(pillLabel, 'bold 10.5px') + 20);
                MtUiDraw.drawTagPill(g, cx + 124, cy + 16, pillW, 22, pillLabel, arch.pillBg, arch.color, arch.color, 10.5);

                // Title & Pixel-Safe Wrapped Description (strips desktop [Q]/[E] tags on Portrait mobile!)
                VfxDraw.drawText(g, b.nameZh, cx + 124, cy + 44, 'bold 19.5px', MT_THEME.ivoryText, '#060A14', 1.6, 'left');
                const cleanDesc = b.descZh.replace(/\[[QE]\]/g, '');
                const descLines = MtUiDraw.wrapTextLines(cleanDesc, cw - 148, 'bold 13px', 2);
                descLines.forEach((ln, li) => {
                    VfxDraw.drawText(g, ln, cx + 124, cy + 80 + li * 21, 'bold 13px', '#E2E8F0', 'transparent', 0, 'left');
                });

                // Refined non-screaming selection pill (obsidian+gold turning emerald primary on hover!)
                MtUiDraw.drawButton(g, cx + 124, cy + ch - 52, cw - 146, 38, '选择该祝福', {
                    variant: hov ? 'primary' : 'cost',
                    hovered: hov,
                    fontSize: 14,
                    time: ctx.time,
                    sheenOffset: idx * 0.7,
                });
            });
        } else {
            const cw = 304;
            const ch = 368;
            const gap = 26;
            const sx0 = (W - (boons.length * cw + (boons.length - 1) * gap)) * 0.5;
            boons.forEach((b, idx) => {
                const cardPop = easeOutBack(Math.max(0, Math.min(1, (ctx.modalAnim - idx * 0.08) / 0.72)));
                const cx = sx0 + idx * (cw + gap);
                const cy = 142 + (1 - cardPop) * 28;
                const rs = RARITY_STYLE[b.rarity];
                const arch = archLabel[b.archetype];
                const stacks = ctx.model.boonStacks[b.id] ?? 0;
                const hov = ctx.registerHit(`boon_${b.id}`, cx, cy, cw, ch, () => ctx.onChooseBoon(b.id));
                const cardY = cy + (hov ? -6 : 0);

                MtUiDraw.drawGlassCard(g, cx, cardY, cw, ch, {
                    cut: 12,
                    fill: hov ? '#141F36' : '#0D1527',
                    glowTint: arch.color,
                    border: hov ? '#FEF08A' : rs.border,
                    borderW: hov ? 2.2 : 1.5,
                    alpha: 0.96,
                });
                const pillLabel = `${arch.name} · ${rs.labelZh}`;
                const pillW = Math.max(132, MtUiDraw.measureTextWidth(pillLabel, 'bold 11px') + 22);
                MtUiDraw.drawTagPill(g, cx + (cw - pillW) * 0.5, cardY - 11, pillW, 24, pillLabel, arch.pillBg, arch.color, arch.color, 11);

                VfxDraw.drawGlowCircle(g, cx + cw * 0.5, cardY + 82, 50, arch.color, hov ? 0.36 : 0.24);
                g.drawCircle(cx + cw * 0.5, cardY + 82, 42, '#080D1A', rs.border, 2.0);
                MtIcons.draw(g, BOON_ICONS[b.id] ?? 'flame', cx + cw * 0.5, cardY + 82, 23, arch.color, '#FFF8E6');
                VfxDraw.drawText(g, b.nameZh, cx + cw * 0.5, cardY + 140, 'bold 18px', MT_THEME.ivoryText, '#060A14', 1.6, 'center');
                VfxDraw.drawText(g, stacks > 0 ? `已叠 ${stacks}/${b.maxStacks}` : `快捷键 [${idx + 1}]`, cx + cw * 0.5, cardY + 168, '11.5px', MT_THEME.goldBright, 'transparent', 0, 'center');
                g.drawPath(cx + 18, cardY + 196, roundRectPath(cw - 36, 92, 8), { fillStyle: 'rgba(6,10,18,0.72)' }, { strokeStyle: 'rgba(214,182,114,0.18)', lineWidth: 1 });
                const descLines = MtUiDraw.wrapTextLines(b.descZh, cw - 56, 'bold 13px', 3);
                const startDescY = cardY + 242 - (descLines.length * 22) * 0.5;
                descLines.forEach((ln, li) => {
                    VfxDraw.drawText(g, ln, cx + cw * 0.5, startDescY + li * 22, 'bold 13px', '#F1F5F9', 'transparent', 0, 'center');
                });
                MtUiDraw.drawButton(g, cx + 22, cardY + ch - 56, cw - 44, 40, '选择该祝福', {
                    variant: hov ? 'primary' : 'cost',
                    hovered: hov,
                    fontSize: 14,
                    time: ctx.time,
                    sheenOffset: idx * 0.7,
                });
            });
        }

        // Boon Reroll CTA (1st free per run, then voluntary IAA!)
        const freeAvail = ctx.model.boonRerollsUsed === 0;
        const adLeft = getAdRemainingToday(ctx.profile, 'boon_reroll');
        if (freeAvail || (ctx.isIaaMode && adLeft > 0)) {
            const ry = P ? topY + 728 : 542;
            const rw = 290;
            const rHov = ctx.registerHit('btn_reroll_boon', (W - rw) * 0.5, ry, rw, 46, () => ctx.onRerollBoons(!freeAvail));
            MtUiDraw.drawButton(g, (W - rw) * 0.5, ry, rw, 46, freeAvail ? '免费刷新本轮祝福 (1/1)' : `刷新本轮祝福 (余${adLeft})`, {
                variant: freeAvail ? 'secondary' : 'iaa',
                hovered: rHov,
                icon: freeAvail ? undefined : 'play_video',
                iconColor: '#FFFBEB',
                fontSize: 13.5,
                time: ctx.time,
            });
        }
    }

    public renderReviveModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const W = ctx.vp.width;
        const H = ctx.vp.height;
        this._drawDimBg(g, ctx.vp, 0.80);
        const mw = Math.min(480, W - 48);
        const mh = 340;
        const x = (W - mw) * 0.5;
        const y = (H - mh) * 0.5;
        MtUiDraw.drawOrnatePanel(g, x, y, mw, mh, { cut: 14, border: '#F59E0B', borderW: 1.8, rivets: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + 20, 170, '城 堡 濒 危');

        const secLeft = Math.max(0, Math.ceil(ctx.model.reviveCountdown));
        const remRatio = Math.max(0, Math.min(1, ctx.model.reviveCountdown / MT_REVIVE_COUNTDOWN_SEC));
        const r = 42 * (1 + Math.sin(ctx.time * 8) * 0.05);
        g.drawCircle(W * 0.5, y + 110, r, '#0E162A', '#334155', 3.5);
        MtUiDraw.drawRadialArc(g, W * 0.5, y + 110, r, remRatio, '#FACC15', 4.5);
        VfxDraw.drawText(g, `${secLeft}`, W * 0.5, y + 94, 'bold 30px', '#FEF08A', '#090D16', 2, 'center');
        VfxDraw.drawText(g, '复活即刻恢复 100% 生命 + 55% 冰盾并击退清场', W * 0.5, y + 166, 'bold 12.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');

        const revHov = ctx.registerHit('btn_revive_ad', x + 36, y + 200, mw - 72, 54, () => ctx.onRevive());
        MtUiDraw.drawButton(g, x + 36, y + 200, mw - 72, 54, ctx.isIaaMode ? '满血复活 · 圣盾护体' : '启动应急圣盾复活', {
            subLabel: '单局限 1 次',
            variant: 'iaa',
            hovered: revHov,
            icon: ctx.isIaaMode ? 'play_video' : 'aegis',
            iconColor: '#FFFBEB',
            fontSize: 15.5,
            time: ctx.time,
        });

        const skipHov = ctx.registerHit('btn_revive_skip', x + 110, y + 272, mw - 220, 42, () => ctx.onDeclineRevive());
        MtUiDraw.drawButton(g, x + 110, y + 272, mw - 220, 42, '放弃并结算', { variant: 'secondary', hovered: skipHov, fontSize: 13.5 });
    }

    public renderSummaryModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const s = ctx.model.summary;
        if (!s) return;
        const W = ctx.vp.width;
        const H = ctx.vp.height;
        this._drawDimBg(g, ctx.vp, 0.82);

        const showIaa = ctx.isIaaMode && s.soulsEarned > 0;
        const mw = Math.min(620, W - 36);
        const mh = showIaa ? 488 : 416;
        const x = (W - mw) * 0.5;
        const y = (H - mh) * 0.5;
        MtUiDraw.drawOrnatePanel(g, x, y, mw, mh, { cut: 14, border: s.victory ? '#4ADE80' : MT_THEME.goldFrame, borderW: 1.8, rivets: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + 20, 200, s.victory ? '大 获 全 胜' : '守 塔 战 报');

        // Wax Seal Grade Stamp
        const sealCol = s.rankGrade === 'SS' ? '#FACC15' : s.rankGrade === 'S' ? '#C084FC' : s.rankGrade === 'A' ? '#38BDF8' : '#94A3B8';
        VfxDraw.drawGlowCircle(g, x + mw - 58, y + 76, 36, sealCol, 0.22);
        g.drawCircle(x + mw - 58, y + 76, 30, '#140F24', sealCol, 2.5);
        VfxDraw.drawText(g, s.rankGrade, x + mw - 58, y + 63, 'bold 24px', sealCol, '#070B14', 2, 'center');

        const codeHov = ctx.registerHit('btn_copy_code', x + mw - 232, y + 90, 132, 24, () => ctx.onCopyRecordCode(s.recordCode));
        g.drawPath(x + mw - 232, y + 90, roundRectPath(132, 24, 5), { fillStyle: codeHov ? '#24314B' : '#0E1525' }, { strokeStyle: MT_THEME.goldMuted, lineWidth: 1 });
        VfxDraw.drawText(g, s.recordCode, x + mw - 166, y + 95, 'bold 10.5px', MT_THEME.goldBright, 'transparent', 0, 'center');

        VfxDraw.drawText(g, `${s.worldNameZh} · 第 ${s.waveReached} 波${s.isNewRecord ? ' · 新纪录' : ''}`, x + 28, y + 60, 'bold 16.5px', s.isNewRecord ? '#FACC15' : MT_THEME.ivoryText, 'transparent', 0, 'left');
        VfxDraw.drawText(g, `击退 ${s.enemiesSlain} · 首领 ${s.bossesSlain} · 季票+${s.seasonXpEarned}XP · ${s.durationSec}s`, x + 28, y + 90, '12px', MT_THEME.mutedText, 'transparent', 0, 'left');

        // 3-Segment Rounded Inset DPS Bar (zero sharp rectangle overflow!)
        const barX = x + 28;
        const barY = y + 138;
        const barW = mw - 56;
        VfxDraw.drawText(
            g,
            `伤害分布：主法弹 ${Math.round(s.dpsPrimary * 100)}% · 技能 ${Math.round(s.dpsSpells * 100)}% · 法球反伤 ${Math.round(s.dpsOrbsThorns * 100)}%`,
            barX,
            barY - 18,
            'bold 11.5px',
            MT_THEME.mutedText,
            'transparent',
            0,
            'left'
        );
        g.drawPath(barX, barY, roundRectPath(barW, 14, 7), { fillStyle: '#080D18' }, { strokeStyle: '#283652', lineWidth: 1 });
        const innerW = barW - 4;
        const w1 = innerW * s.dpsPrimary;
        const w2 = innerW * s.dpsSpells;
        const w3 = Math.max(0, innerW - w1 - w2);
        if (w1 > 4) g.drawPath(barX + 2, barY + 2, roundRectPath(w1 - 1, 10, 4), { fillStyle: '#A855F7' });
        if (w2 > 4) g.drawPath(barX + 2 + w1 + 1, barY + 2, roundRectPath(w2 - 2, 10, 3), { fillStyle: '#FB923C' });
        if (w3 > 4) g.drawPath(barX + 2 + w1 + w2 + 1, barY + 2, roundRectPath(w3 - 1, 10, 4), { fillStyle: '#38BDF8' });

        // Loot Vault
        MtUiDraw.drawGlassCard(g, x + 28, y + 170, mw - 56, 108, { cut: 9, fill: '#0A101E', border: 'rgba(214,182,114,0.38)', shadow: false });
        VfxDraw.drawText(g, '本局带回圣殿战利品', W * 0.5, y + 182, 'bold 13px', MT_THEME.goldBright, 'transparent', 0, 'center');
        const pw = Math.floor((mw - 104) / 3);
        MtUiDraw.drawResourcePill(g, x + 44, y + 214, pw, 42, 'soul', `+${formatCompactNumber(s.soulsEarned)}`);
        MtUiDraw.drawResourcePill(g, x + 52 + pw, y + 214, pw, 42, 'gem', `+${s.gemsEarned}`);
        MtUiDraw.drawResourcePill(g, x + 60 + pw * 2, y + 214, pw, 42, 'boss', `+${s.bossesSlain}`);

        // Voluntary Double Souls CTA
        let ctaY = y + 324;
        if (showIaa) {
            const adHov = ctx.registerHit('btn_double_souls', x + 56, y + 302, mw - 112, 52, () => ctx.onDoubleSoulsAd());
            MtUiDraw.drawButton(g, x + 56, y + 302, mw - 112, 52, s.doubledByAd ? '已领取双倍灵魂' : `双倍灵魂 (+${formatCompactNumber(s.soulsEarned)})`, {
                variant: 'iaa',
                disabled: s.doubledByAd,
                hovered: adHov,
                icon: s.doubledByAd ? undefined : 'play_video',
                iconColor: '#FFFBEB',
                fontSize: 15,
                time: ctx.time,
            });
            ctaY = y + 394;
        }

        // Bottom Dual CTA
        const bw = Math.floor((mw - 84) / 2);
        const homeHov = ctx.registerHit('btn_summary_home', x + 32, ctaY, bw, 56, () => ctx.onSummaryHome());
        MtUiDraw.drawButton(g, x + 32, ctaY, bw, 56, '返回圣殿工坊', { subLabel: '永久强化属性', variant: 'primary', hovered: homeHov, fontSize: 15.5, time: ctx.time });
        const retryHov = ctx.registerHit('btn_summary_retry', x + 52 + bw, ctaY, bw, 56, () => ctx.onSummaryRetry());
        MtUiDraw.drawButton(g, x + 52 + bw, ctaY, bw, 56, '立刻再战一局', { variant: 'secondary', hovered: retryHov, fontSize: 15 });
    }

    public renderPauseModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const W = ctx.vp.width;
        const H = ctx.vp.height;
        this._drawDimBg(g, ctx.vp, 0.72);
        const mw = Math.min(410, W - 64);
        const mh = 318;
        const x = (W - mw) * 0.5;
        const y = (H - mh) * 0.5;
        MtUiDraw.drawOrnatePanel(g, x, y, mw, mh, { cut: 12, border: MT_THEME.goldFrame, rivets: true, filigree: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + 20, 146, '战 斗 暂 停');

        const resHov = ctx.registerHit('btn_pause_resume', x + 44, y + 80, mw - 88, 52, () => ctx.onResumePause());
        MtUiDraw.drawButton(g, x + 44, y + 80, mw - 88, 52, '继续守塔', { variant: 'primary', hovered: resHov, fontSize: 16 });
        const setHov = ctx.registerHit('btn_pause_settings', x + 44, y + 146, mw - 88, 46, () => ctx.onOpenBattleSettings());
        MtUiDraw.drawButton(g, x + 44, y + 146, mw - 88, 46, '音效、画质与设置', { variant: 'secondary', hovered: setHov, icon: 'gear', fontSize: 14 });
        const endHov = ctx.registerHit('btn_pause_retreat', x + 44, y + 208, mw - 88, 48, () => ctx.onRetreatRun());
        MtUiDraw.drawButton(g, x + 44, y + 208, mw - 88, 48, '提前结算撤离（保留灵魂）', { variant: 'secondary', hovered: endHov, fontSize: 13 });
    }

    public renderSettingsModal(g: Laya.Graphics, ctx: MtModalContext): void {
        this._renderSettingsModal(g, ctx);
    }

    private _renderSettingsModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 656 : 580;
        const mh = 462; // Auto-fitted tightly to bottom action buttons — zero bottom void!
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '设 置 与 合 规');
        const profile = ctx.profile;
        const levels = [0, 0.35, 0.75, 1.0];
        const labels = ['关', '低', '中', '高'];

        // Row 1: BGM
        const r1 = y + 68;
        VfxDraw.drawText(g, `背景音乐 (${Math.round(profile.audioBgmVol * 100)}%)`, x + 28, r1 + 9, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        levels.forEach((v, i) => {
            const bx = x + mw - 270 + i * 62;
            const hov = ctx.registerHit(`set_bgm_${i}`, bx, r1, 56, 34, () => ctx.onSetBgmVol(v));
            MtUiDraw.drawButton(g, bx, r1, 56, 34, labels[i], { variant: Math.abs(profile.audioBgmVol - v) < 0.12 ? 'cost' : 'secondary', hovered: hov, cut: 6, fontSize: 12.5 });
        });

        // Row 2: SFX
        const r2 = r1 + 52;
        VfxDraw.drawText(g, `战斗音效 (${Math.round(profile.audioSfxVol * 100)}%)`, x + 28, r2 + 9, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        levels.forEach((v, i) => {
            const bx = x + mw - 270 + i * 62;
            const hov = ctx.registerHit(`set_sfx_${i}`, bx, r2, 56, 34, () => ctx.onSetSfxVol(v));
            MtUiDraw.drawButton(g, bx, r2, 56, 34, labels[i], { variant: Math.abs(profile.audioSfxVol - v) < 0.12 ? 'cost' : 'secondary', hovered: hov, cut: 6, fontSize: 12.5 });
        });

        // Row 3: Shake & Language
        const r3 = r2 + 52;
        const shHov = ctx.registerHit('set_shake', x + 28, r3, (mw - 70) * 0.5, 38, () => ctx.onToggleShake());
        MtUiDraw.drawButton(g, x + 28, r3, (mw - 70) * 0.5, 38, profile.shakeEnabled ? '命中震屏：开启' : '命中震屏：关闭', { variant: profile.shakeEnabled ? 'primary' : 'secondary', hovered: shHov, fontSize: 13 });
        const locHov = ctx.registerHit('set_locale', x + 42 + (mw - 70) * 0.5, r3, (mw - 70) * 0.5, 38, () => ctx.onToggleLocale());
        MtUiDraw.drawButton(g, x + 42 + (mw - 70) * 0.5, r3, (mw - 70) * 0.5, 38, `界面语言：${profile.locale === 'en' ? 'English' : '简体中文'}`, { variant: 'secondary', hovered: locHov, fontSize: 13 });

        // Row 4: Quality Tier
        const r4 = r3 + 54;
        VfxDraw.drawText(g, '画质档位', x + 28, r4 + 9, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        const qOpts: Array<{ id: 'auto' | 'high' | 'medium' | 'low'; label: string }> = [
            { id: 'auto', label: '自动' },
            { id: 'high', label: '高' },
            { id: 'medium', label: '中' },
            { id: 'low', label: '省电' },
        ];
        qOpts.forEach((q, i) => {
            const bx = x + mw - 270 + i * 62;
            const hov = ctx.registerHit(`set_q_${q.id}`, bx, r4, 56, 34, () => ctx.onSetQuality(q.id));
            MtUiDraw.drawButton(g, bx, r4, 56, 34, q.label, { variant: profile.qualityPref === q.id ? 'cost' : 'secondary', hovered: hov, cut: 6, fontSize: 12 });
        });

        // Row 5: Auto-Buy Strategy Preset
        const r5 = r4 + 52;
        VfxDraw.drawText(g, '自动买策略', x + 28, r5 + 9, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        const presets: Array<{ id: MtAutoBuyPreset; label: string }> = [
            { id: 'balanced', label: '均衡' },
            { id: 'attack', label: '全攻' },
            { id: 'defense', label: '全防' },
            { id: 'economy', label: '发育' },
        ];
        presets.forEach((p, i) => {
            const bx = x + mw - 270 + i * 62;
            const hov = ctx.registerHit(`set_ab_${p.id}`, bx, r5, 56, 34, () => ctx.onCycleAutoBuyPreset(p.id));
            MtUiDraw.drawButton(g, bx, r5, 56, 34, p.label, { variant: profile.autoBuyPreset === p.id ? 'cost' : 'secondary', hovered: hov, cut: 6, fontSize: 12 });
        });

        // Row 6: Cloud Sync & Telemetry
        const r6 = r5 + 56;
        const halfW = (mw - 70) * 0.5;
        const syHov = ctx.registerHit('set_cloud_sync', x + 28, r6, halfW, 42, () => ctx.onSyncCloudNow());
        MtUiDraw.drawButton(g, x + 28, r6, halfW, 42, '立即同步云存档', { variant: 'primary', hovered: syHov, fontSize: 13.5 });
        const telHov = ctx.registerHit('set_telemetry', x + 42 + halfW, r6, halfW, 42, () => ctx.onToggleTelemetry());
        MtUiDraw.drawButton(g, x + 42 + halfW, r6, halfW, 42, ctx.showTelemetry ? '性能监测：开' : '性能监测：关', { variant: 'secondary', hovered: telHov, fontSize: 13 });

        // Row 7: Compliance Controls (Privacy Policy + Export Save + Reset Data)
        const r7 = r6 + 56;
        const triW = Math.floor((mw - 84) / 3);
        const pvHov = ctx.registerHit('set_privacy', x + 28, r7, triW, 40, () => ctx.onOpenPrivacyViewer());
        MtUiDraw.drawButton(g, x + 28, r7, triW, 40, '隐私与概率公示', { variant: 'secondary', hovered: pvHov, fontSize: 12 });
        const exHov = ctx.registerHit('set_export', x + 42 + triW, r7, triW, 40, () => ctx.onExportSaveCode());
        MtUiDraw.drawButton(g, x + 42 + triW, r7, triW, 40, '导出备份码', { variant: 'secondary', hovered: exHov, fontSize: 12 });
        const rsHov = ctx.registerHit('set_reset', x + 56 + triW * 2, r7, triW, 40, () => ctx.onResetProfile());
        MtUiDraw.drawButton(g, x + 56 + triW * 2, r7, triW, 40, '清空本地存档', { variant: 'danger', hovered: rsHov, fontSize: 12 });
    }
}
