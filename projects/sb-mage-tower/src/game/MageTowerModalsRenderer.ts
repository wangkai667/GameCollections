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
        closable = true
    ): { x: number; y: number } {
        const W = ctx.vp.width;
        const H = ctx.vp.height;
        const x = (W - w) * 0.5;
        const y = Math.max(ctx.vp.safeTop + 8, (H - h) * 0.5 + (ctx.vp.isPortrait ? 8 : 12));
        const pop = easeOutBack(ctx.modalAnim);
        const dy = (1 - pop) * 18;
        MtUiDraw.drawOrnatePanel(g, x, y + dy, w, h, { cut: 14, border: MT_THEME.goldFrame, borderW: 2, rivets: true, filigree: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + dy + 16, Math.min(280, w * 0.38), title);

        if (closable) {
            const closeHov = ctx.registerHit('modal_close', x + w - 54, y + dy + 12, 42, 36, () => ctx.onCloseModal());
            MtUiDraw.drawButton(g, x + w - 54, y + dy + 12, 42, 36, '✕', { variant: 'secondary', hovered: closeHov, fontSize: 15 });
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
        const mh = P ? 1030 : 576;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '圣殿魔导工坊 · 永久基座');

        const discPct = Math.min(32, (ctx.profile.labLevels.lab_workshop_disc ?? 0) * 4);
        VfxDraw.drawText(
            g,
            `消耗灵魂永久抬升每局开局属性（现有 ${formatCompactNumber(ctx.profile.souls)} 魂${discPct > 0 ? ` · 锻折-${discPct}%` : ''}）`,
            ctx.vp.width * 0.5,
            y + 52,
            'bold 12.5px',
            MT_THEME.mutedText,
            'transparent',
            0,
            'center'
        );

        const cols = P ? 2 : 3;
        const gapX = 12;
        const gapY = 12;
        const padX = 20;
        const cardW = Math.floor((mw - padX * 2 - gapX * (cols - 1)) / cols);
        const cardH = P ? 142 : 112;
        const sy0 = y + 82;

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
            MtUiDraw.drawOrnatePanel(g, cx, cy, cardW, cardH, {
                cut: 9,
                border: hov ? MT_THEME.goldBright : canBuy ? MT_THEME.goldFrame : '#2C3A55',
                borderW: hov ? 2 : 1.3,
            });

            g.drawPath(cx + 10, cy + 12, chamferPath(42, 42, 6), { fillStyle: '#090F1E' }, { strokeStyle: tabCol, lineWidth: 1.3 });
            MtIcons.draw(g, UPGRADE_ICONS[ws.linkedUpgrade], cx + 31, cy + 33, 12.5, tabCol, '#FFF8E6');

            VfxDraw.drawText(g, ws.nameZh, cx + 60, cy + 12, 'bold 14.5px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `Lv.${lv}/${ws.maxLevel}`, cx + cardW - 12, cy + 14, 'bold 12px', MT_THEME.goldBright, 'transparent', 0, 'right');
            VfxDraw.drawText(g, `每级 ${ws.perLevelLabelZh}`, cx + 60, cy + 36, 'bold 12px', '#38BDF8', 'transparent', 0, 'left');
            if (P) {
                VfxDraw.drawText(g, ws.descZh, cx + 14, cy + 64, '11.5px', MT_THEME.subtleText, 'transparent', 0, 'left');
            }

            const btnY = cy + cardH - 46;
            MtUiDraw.drawButton(g, cx + 12, btnY, cardW - 24, 36, isMax ? '已满级' : `锻造 · ${formatCompactNumber(cost)} 魂`, {
                variant: canBuy ? 'gold' : 'secondary',
                disabled: !canBuy,
                hovered: hov,
                cut: 7,
                fontSize: 13,
            });
        });
    }

    /** 3-Column RPG Skill Tree Modal (Responsive Portrait & Landscape). */
    private _renderSkillTreeModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 696 : 1060;
        const mh = P ? 1040 : 576;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '三系魔导技能树');

        const bargainPct = Math.min(35, (ctx.profile.labLevels.lab_bargain ?? 0) * 5);
        VfxDraw.drawText(
            g,
            `现有 ${formatCompactNumber(ctx.profile.souls)} 灵魂${bargainPct > 0 ? ` · 灵魂议价 -${bargainPct}%` : ''}`,
            ctx.vp.width * 0.5,
            y + 50,
            'bold 12.5px',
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
        const colY = y + 74;
        const colH = mh - 90;

        cols.forEach((c, ci) => {
            const cx = startX + ci * (colW + colGap);
            const pts = getBranchTotalPoints(ctx.profile, c.branch);
            MtUiDraw.drawOrnatePanel(g, cx, colY, colW, colH, { cut: 9, border: MT_THEME.goldMuted, borderW: 1.3 });
            VfxDraw.drawText(g, `${c.title} (${pts})`, cx + colW * 0.5, colY + 12, 'bold 14px', c.accent, 'transparent', 0, 'center');

            const skills = MT_SKILLS.filter((s) => s.branch === c.branch).sort((a, b) => a.row - b.row);
            const stepY = P ? 218 : 108;
            const nodeH = P ? 182 : 88;

            skills.forEach((sk, ri) => {
                const sy = colY + 46 + ri * stepY;
                const lv = ctx.profile.skillLevels[sk.id] ?? 0;
                const check = canUpgradeSkill(ctx.profile, sk.id);
                const cost = getSkillSoulCost(ctx.profile, sk.id);

                if (sk.tierGate > 0) {
                    const divY = sy - (P ? 18 : 11);
                    const met = pts >= sk.tierGate;
                    VfxDraw.withAlpha(g, 0.55, () => g.drawLine(cx + 12, divY, cx + colW - 12, divY, met ? MT_THEME.goldFrame : '#334155', 1.2));
                    VfxDraw.drawText(g, `门槛 ${pts}/${sk.tierGate}`, cx + colW * 0.5, divY - 7, 'bold 10.5px', met ? MT_THEME.goldBright : '#94A3B8', 'transparent', 0, 'center');
                }

                const hov = ctx.registerHit(`skill_${sk.id}`, cx + 8, sy, colW - 16, nodeH, () => ctx.onUpgradeSkill(sk.id));
                MtUiDraw.drawOrnatePanel(g, cx + 8, sy, colW - 16, nodeH, {
                    cut: 8,
                    border: hov ? MT_THEME.goldBright : lv > 0 || check.ok ? MT_THEME.goldFrame : '#2C3A55',
                    borderW: hov ? 2 : lv > 0 ? 1.5 : 1.1,
                });

                if (P) {
                    // Portrait Vertical Compact Card inside 216px column
                    g.drawCircle(cx + colW * 0.5, sy + 34, 24, lv > 0 ? '#1C2845' : '#0E1422', lv > 0 ? sk.accentHex : '#475569', 1.8);
                    if (lv > 0) MtUiDraw.drawRadialArc(g, cx + colW * 0.5, sy + 34, 24, lv / Math.max(1, sk.maxLevel), MT_THEME.goldBright, 2.5);
                    MtIcons.draw(g, SKILL_ICONS[sk.id], cx + colW * 0.5, sy + 34, 14, lv > 0 ? sk.accentHex : '#64748B', '#FFF8E6');
                    VfxDraw.drawText(g, sk.nameZh, cx + colW * 0.5, sy + 64, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'center');
                    VfxDraw.drawText(g, `Lv.${lv}/${sk.maxLevel}`, cx + colW * 0.5, sy + 84, 'bold 12px', lv > 0 ? MT_THEME.goldBright : '#94A3B8', 'transparent', 0, 'center');
                    const d1 = sk.descZh.slice(0, 12);
                    const d2 = sk.descZh.slice(12, 24);
                    VfxDraw.drawText(g, d1, cx + colW * 0.5, sy + 104, '10.5px', MT_THEME.mutedText, 'transparent', 0, 'center');
                    if (d2) VfxDraw.drawText(g, d2, cx + colW * 0.5, sy + 119, '10.5px', MT_THEME.mutedText, 'transparent', 0, 'center');
                    MtUiDraw.drawButton(g, cx + 16, sy + nodeH - 42, colW - 32, 32, lv >= sk.maxLevel ? '已满级' : check.ok ? `${cost} 魂` : check.reasonZh.slice(0, 6), {
                        variant: check.ok ? 'gold' : 'secondary',
                        disabled: !check.ok,
                        hovered: hov,
                        cut: 6,
                        fontSize: 12,
                    });
                } else {
                    g.drawCircle(cx + 42, sy + 42, 22, lv > 0 ? '#1C2845' : '#0E1422', lv > 0 ? sk.accentHex : '#475569', 1.8);
                    if (lv > 0) MtUiDraw.drawRadialArc(g, cx + 42, sy + 42, 22, lv / Math.max(1, sk.maxLevel), MT_THEME.goldBright, 2.4);
                    MtIcons.draw(g, SKILL_ICONS[sk.id], cx + 42, sy + 42, 13, lv > 0 ? sk.accentHex : '#64748B', '#FFF8E6');
                    VfxDraw.drawText(g, sk.nameZh, cx + 74, sy + 12, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
                    VfxDraw.drawText(g, `Lv.${lv}/${sk.maxLevel}`, cx + colW - 18, sy + 13, 'bold 12px', lv > 0 ? MT_THEME.goldBright : '#94A3B8', 'transparent', 0, 'right');
                    VfxDraw.drawText(g, sk.descZh, cx + 74, sy + 34, '11px', MT_THEME.mutedText, 'transparent', 0, 'left');
                    const statusText = lv >= sk.maxLevel ? '已满级' : check.ok ? `升级 · ${cost} 灵魂` : `${check.reasonZh} (${cost} 魂)`;
                    VfxDraw.drawText(g, statusText, cx + 74, sy + 62, 'bold 11.5px', lv >= sk.maxLevel ? '#4ADE80' : check.ok ? '#E9D5FF' : '#94A3B8', 'transparent', 0, 'left');
                }
            });
        });
    }

    /** 16-Rune Gacha + 3 Presets + Legal Drop Rate & Pity Disclosure Modal. */
    private _renderRunesModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 696 : 1060;
        const mh = P ? 1060 : 596;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '魔导符文 · 祈愿与预设');
        const profile = ctx.profile;

        // Top Bar: 3 Loadout Presets + Pity Progress + Legal Probability Disclosure
        const presetNames = ['方案1·推图', '方案2·刷魂', '方案3·首领'];
        const pW = P ? 112 : 118;
        presetNames.forEach((lbl, idx) => {
            const px = x + 20 + idx * (pW + 8);
            const hov = ctx.registerHit(`rune_preset_${idx}`, px, y + 54, pW, 30, () => ctx.onSwitchRunePreset(idx as 0 | 1 | 2));
            MtUiDraw.drawButton(g, px, y + 54, pW, 30, lbl, {
                variant: profile.activeRunePreset === idx ? 'gold' : 'secondary',
                hovered: hov,
                cut: 6,
                fontSize: 11.5,
            });
        });

        const pityInfo = `距稀有保底 ${profile.runePityRare}/${RUNE_PITY_RARE_CAP} · 距史诗保底 ${profile.runePityEpic}/${RUNE_PITY_EPIC_CAP}`;
        VfxDraw.drawText(g, pityInfo, x + mw - 22, y + 62, 'bold 11.5px', '#FDE047', 'transparent', 0, 'right');

        // Equipped Slots Row (Portrait: top 6-slot strip; Landscape: left 2×3 column)
        if (P) {
            const slotY = y + 94;
            const sw = 104;
            const sGap = 8;
            const sx0 = x + (mw - (sw * 6 + sGap * 5)) * 0.5;
            for (let i = 0; i < 6; i++) {
                const sx = sx0 + i * (sw + sGap);
                const unlocked = i < profile.unlockedRuneSlots;
                const eqId = profile.equippedRunes[i];
                this._drawEquippedRuneSlot(g, ctx, sx, slotY, sw, 108, i, unlocked, eqId);
            }

            // 16 Runes Grid (2 pages of 8 cards: 4×2)
            const page = ctx.runePage % 2;
            const pageY = slotY + 122;
            const p0Hov = ctx.registerHit('rune_pg_0', x + 20, pageY, 130, 30, () => ctx.onSetRunePage(0));
            MtUiDraw.drawButton(g, x + 20, pageY, 130, 30, '图鉴 1~8', { variant: page === 0 ? 'gold' : 'secondary', hovered: p0Hov, cut: 6, fontSize: 12 });
            const p1Hov = ctx.registerHit('rune_pg_1', x + 158, pageY, 130, 30, () => ctx.onSetRunePage(1));
            MtUiDraw.drawButton(g, x + 158, pageY, 130, 30, '图鉴 9~16', { variant: page === 1 ? 'gold' : 'secondary', hovered: p1Hov, cut: 6, fontSize: 12 });
            VfxDraw.drawText(g, `已收集 ${Object.values(profile.runeLevels).filter((lv) => lv > 0).length}/${MT_RUNES.length}`, x + mw - 20, pageY + 8, 'bold 11.5px', MT_THEME.goldBright, 'transparent', 0, 'right');

            const slice = MT_RUNES.slice(page * 8, page * 8 + 8);
            const cw = 156;
            const ch = 176;
            const cGapX = 10;
            const cGapY = 12;
            const gx0 = x + (mw - (cw * 4 + cGapX * 3)) * 0.5;
            slice.forEach((r, idx) => {
                const cx = gx0 + (idx % 4) * (cw + cGapX);
                const cy = pageY + 42 + Math.floor(idx / 4) * (ch + cGapY);
                this._drawRuneCollectionCard(g, ctx, cx, cy, cw, ch, r.id);
            });
        } else {
            // Landscape Left 2×3 Equipped Slots
            const lx = x + 20;
            const ly = y + 96;
            for (let i = 0; i < 6; i++) {
                const sx = lx + (i % 2) * 144;
                const sy = ly + Math.floor(i / 2) * 116;
                this._drawEquippedRuneSlot(g, ctx, sx, sy, 134, 108, i, i < profile.unlockedRuneSlots, profile.equippedRunes[i]);
            }

            // Right: Paginated 8 runes (4×2)
            const rx = lx + 302;
            const page = ctx.runePage % 2;
            const p0Hov = ctx.registerHit('rune_pg_0', rx, ly, 120, 30, () => ctx.onSetRunePage(0));
            MtUiDraw.drawButton(g, rx, ly, 120, 30, '符文 1~8', { variant: page === 0 ? 'gold' : 'secondary', hovered: p0Hov, cut: 6, fontSize: 12 });
            const p1Hov = ctx.registerHit('rune_pg_1', rx + 128, ly, 120, 30, () => ctx.onSetRunePage(1));
            MtUiDraw.drawButton(g, rx + 128, ly, 120, 30, '符文 9~16', { variant: page === 1 ? 'gold' : 'secondary', hovered: p1Hov, cut: 6, fontSize: 12 });
            VfxDraw.drawText(g, MT_RUNE_DROP_RATES.disclosureZh, x + mw - 20, ly + 8, '10.5px', MT_THEME.subtleText, 'transparent', 0, 'right');

            const slice = MT_RUNES.slice(page * 8, page * 8 + 8);
            slice.forEach((r, idx) => {
                const cx = rx + (idx % 4) * 178;
                const cy = ly + 42 + Math.floor(idx / 4) * 150;
                this._drawRuneCollectionCard(g, ctx, cx, cy, 168, 140, r.id);
            });
        }

        // Pull Result Spotlight + Drop Rate Disclosure Line
        const resY = y + mh - 122;
        if (ctx.lastPullResults.length > 0) {
            const txt = '✦ 获得：' + ctx.lastPullResults.map((it) => `${MT_RUNE_MAP[it.runeId].nameZh}${it.leveledUp ? '★升星' : it.isNew ? '·新' : ''}`).join(' / ');
            g.drawPath(x + 20, resY, chamferPath(mw - 40, 30, 6), { fillStyle: ctx.pullFlashTimer > 0 ? '#3A2810' : '#131C30' }, { strokeStyle: MT_THEME.goldBright, lineWidth: 1.3 });
            VfxDraw.drawText(g, txt.slice(0, P ? 36 : 58), x + mw * 0.5, resY + 8, 'bold 12px', MT_THEME.goldBright, 'transparent', 0, 'center');
        } else {
            VfxDraw.drawText(g, `概率公示：${MT_RUNE_DROP_RATES.disclosureZh}`, x + mw * 0.5, resY + 8, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'center');
        }

        // Bottom Gacha Buttons
        const btnY = y + mh - 74;
        const bGap = 12;
        const bCount = ctx.isIaaMode ? 3 : 2;
        const bw = Math.floor((mw - 40 - bGap * (bCount - 1)) / bCount);

        const p1Hov = ctx.registerHit('btn_pull_1', x + 20, btnY, bw, 52, () => ctx.onPullRune(1, false));
        MtUiDraw.drawButton(g, x + 20, btnY, bw, 52, `单抽 (${RUNE_PULL_1_COST} 钻)`, {
            variant: 'secondary',
            disabled: profile.gems < RUNE_PULL_1_COST,
            hovered: p1Hov,
            fontSize: 13.5,
        });

        const p5Hov = ctx.registerHit('btn_pull_5', x + 20 + bw + bGap, btnY, bw, 52, () => ctx.onPullRune(5, false));
        MtUiDraw.drawButton(g, x + 20 + bw + bGap, btnY, bw, 52, `五连 (${RUNE_PULL_5_COST} 钻)`, {
            variant: 'primary',
            disabled: profile.gems < RUNE_PULL_5_COST,
            hovered: p5Hov,
            fontSize: 14,
            time: ctx.time,
        });

        if (ctx.isIaaMode) {
            const usedToday = profile.dailySupplyDay === getTodayDayKey();
            const adHov = ctx.registerHit('btn_daily_supply', x + 20 + (bw + bGap) * 2, btnY, bw, 52, () => ctx.onPullRune(5, true));
            MtUiDraw.drawButton(g, x + 20 + (bw + bGap) * 2, btnY, bw, 52, usedToday ? '今日已领' : '▶ 视频免费5连', {
                subLabel: usedToday ? undefined : '每日自愿补给',
                variant: 'iaa',
                disabled: usedToday,
                hovered: adHov,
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
            MtUiDraw.drawOrnatePanel(g, sx, sy, sw, sh, { cut: 8, fillTop: rs.topBg, fillBot: rs.botBg, border: rs.border, borderW: hov ? 2.2 : 1.5 });
            MtUiDraw.drawRuneEmblem(g, sx + sw * 0.5, sy + 34, 19, spec.rarity, RUNE_ICONS[eqId], ctx.time);
            VfxDraw.drawText(g, spec.nameZh, sx + sw * 0.5, sy + 62, 'bold 11.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');
            VfxDraw.drawText(g, `Lv.${lv} 卸下`, sx + sw * 0.5, sy + 82, '10px', MT_THEME.mutedText, 'transparent', 0, 'center');
        } else if (unlocked) {
            MtUiDraw.drawOrnatePanel(g, sx, sy, sw, sh, { cut: 8, border: '#334155' });
            VfxDraw.drawText(g, '空槽', sx + sw * 0.5, sy + 44, 'bold 12px', '#64748B', 'transparent', 0, 'center');
        } else {
            const nextSlot = idx === ctx.profile.unlockedRuneSlots;
            const cost = RUNE_SLOT_COSTS[idx] ?? 420;
            const hov = nextSlot ? ctx.registerHit(`unlock_slot_${idx}`, sx, sy, sw, sh, () => ctx.onUnlockRuneSlot()) : false;
            MtUiDraw.drawOrnatePanel(g, sx, sy, sw, sh, { cut: 8, border: nextSlot ? MT_THEME.gemGreen : '#1E293B', borderW: hov ? 2 : 1.2 });
            VfxDraw.drawText(g, nextSlot ? '解锁槽位' : '未解锁', sx + sw * 0.5, sy + 34, 'bold 11.5px', nextSlot ? MT_THEME.gemGreen : '#475569', 'transparent', 0, 'center');
            if (nextSlot) VfxDraw.drawText(g, `${cost} 钻`, sx + sw * 0.5, sy + 60, 'bold 13px', '#A7F3D0', 'transparent', 0, 'center');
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

        MtUiDraw.drawOrnatePanel(g, cx, cy, cw, ch, {
            cut: 8,
            fillTop: lv > 0 ? rs.topBg : '#111622',
            fillBot: lv > 0 ? rs.botBg : '#0A0D16',
            border: isEq ? '#4ADE80' : lv > 0 ? rs.border : '#28334A',
            borderW: isEq || hov ? 2 : 1.2,
        });
        VfxDraw.withAlpha(g, lv > 0 ? 1 : 0.38, () => {
            MtUiDraw.drawRuneEmblem(g, cx + cw * 0.5, cy + 34, 19, r.rarity, RUNE_ICONS[runeId], ctx.time);
        });
        VfxDraw.drawText(g, r.nameZh, cx + cw * 0.5, cy + 60, 'bold 12px', lv > 0 ? MT_THEME.ivoryText : '#64748B', 'transparent', 0, 'center');
        VfxDraw.drawText(g, r.shortTagZh, cx + cw * 0.5, cy + 78, '10.5px', lv > 0 ? rs.border : '#475569', 'transparent', 0, 'center');
        if (lv > 0) {
            MtUiDraw.drawMetallicBar(g, cx + 10, cy + ch - 42, cw - 20, 15, copies / Math.max(1, need), copies / Math.max(1, need), '#4ADE80', '#BBF7D0', {
                label: `Lv.${lv} (${copies}/${need})`,
            });
            VfxDraw.drawText(g, isEq ? '已装备' : '点此装备', cx + cw * 0.5, cy + ch - 21, 'bold 10.5px', isEq ? '#4ADE80' : MT_THEME.mutedText, 'transparent', 0, 'center');
        } else {
            VfxDraw.drawText(g, '祈愿解锁', cx + cw * 0.5, cy + ch - 28, '10.5px', '#64748B', 'transparent', 0, 'center');
        }
    }

    /** 8-Project Alchemy Lab Modal with Voluntary IAA 2h Speedup! */
    private _renderLabModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 696 : 1020;
        const mh = P ? 1050 : 586;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '炼金实验室 · 离线挂机研究');
        const profile = ctx.profile;
        const speedLeft = getAdRemainingToday(profile, 'lab_speedup');

        // 2 Queue Monitors
        const qW = P ? mw - 40 : 480;
        const qH = 74;
        for (let s = 0; s < 2; s++) {
            const sx = P ? x + 20 : x + 20 + s * (qW + 20);
            const sy = P ? y + 60 + s * (qH + 10) : y + 62;
            const unlocked = s < profile.labSlotsUnlocked;
            const job = profile.labQueue[s];

            if (unlocked && job) {
                const spec = MT_LABS.find((l) => l.id === job.labId)!;
                const elapsed = Math.max(0, (Date.now() - job.startedAtMs) / 1000);
                const rem = Math.max(0, Math.ceil(job.durationSec - elapsed));
                MtUiDraw.drawOrnatePanel(g, sx, sy, qW, qH, { cut: 9, border: '#38BDF8' });
                VfxDraw.drawText(g, `槽位${s + 1} · ${spec.nameZh}`, sx + 14, sy + 10, 'bold 13.5px', '#E0F2FE', 'transparent', 0, 'left');
                const barW = ctx.isIaaMode && speedLeft > 0 ? qW - 170 : qW - 28;
                MtUiDraw.drawMetallicBar(g, sx + 14, sy + 40, barW, 20, elapsed / Math.max(1, job.durationSec), elapsed / Math.max(1, job.durationSec), '#38BDF8', '#BAE6FD', {
                    label: `剩余 ${rem}s`,
                });
                if (ctx.isIaaMode && speedLeft > 0) {
                    const spHov = ctx.registerHit(`lab_speed_${s}`, sx + qW - 148, sy + 18, 136, 38, () => ctx.onSpeedUpLab(s));
                    MtUiDraw.drawButton(g, sx + qW - 148, sy + 18, 136, 38, `▶ 加速2h (${speedLeft})`, { variant: 'iaa', hovered: spHov, fontSize: 11.5, time: ctx.time });
                }
            } else if (unlocked) {
                MtUiDraw.drawOrnatePanel(g, sx, sy, qW, qH, { cut: 9, border: MT_THEME.goldMuted });
                VfxDraw.drawText(g, `研究槽位 ${s + 1} · 空闲中`, sx + qW * 0.5, sy + 20, 'bold 13.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');
                VfxDraw.drawText(g, '点击下方任意炼金课题开始离线研究', sx + qW * 0.5, sy + 44, '11px', MT_THEME.subtleText, 'transparent', 0, 'center');
            } else {
                const hov = ctx.registerHit('btn_unlock_assistant', sx, sy, qW, qH, () => ctx.onUnlockLabAssistant());
                MtUiDraw.drawOrnatePanel(g, sx, sy, qW, qH, { cut: 9, border: MT_THEME.gemGreen, borderW: hov ? 2.2 : 1.5 });
                VfxDraw.drawText(g, '炼金助手 · 解锁第 2 并行队列', sx + 16, sy + 16, 'bold 14px', '#A7F3D0', 'transparent', 0, 'left');
                VfxDraw.drawText(g, '同时推进 2 项离线研究', sx + 16, sy + 42, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'left');
                MtUiDraw.drawButton(g, sx + qW - 130, sy + 18, 116, 38, `${LAB_ASSISTANT_GEM_COST} 钻解锁`, {
                    variant: 'primary',
                    disabled: profile.gems < LAB_ASSISTANT_GEM_COST,
                    hovered: hov,
                    fontSize: 12.5,
                });
            }
        }

        // 8 Lab Project Cards (Portrait: 2×4, Landscape: 4×2)
        const cols = P ? 2 : 4;
        const gap = 12;
        const cardW = Math.floor((mw - 40 - gap * (cols - 1)) / cols);
        const cardH = P ? 182 : 196;
        const sy0 = P ? y + 234 : y + 154;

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
            MtUiDraw.drawOrnatePanel(g, cx, cy, cardW, cardH, { cut: 9, border: running ? '#38BDF8' : canStart ? MT_THEME.goldFrame : '#2C3A55', borderW: hov ? 2 : 1.3 });
            g.drawCircle(cx + 28, cy + 30, 16, '#090F1E', running ? '#38BDF8' : MT_THEME.goldMuted, 1.4);
            MtIcons.draw(g, LAB_ICONS[lab.id] ?? 'flask', cx + 28, cy + 30, 10, running ? '#38BDF8' : MT_THEME.goldBright, '#FFFFFF');
            VfxDraw.drawText(g, lab.nameZh, cx + 52, cy + 16, 'bold 14.5px', MT_THEME.ivoryText, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `Lv.${lv}/${lab.maxLevel}`, cx + cardW - 12, cy + 18, 'bold 12px', MT_THEME.goldBright, 'transparent', 0, 'right');

            const d1 = lab.descZh.slice(0, 15);
            const d2 = lab.descZh.slice(15);
            VfxDraw.drawText(g, d1, cx + 14, cy + 62, '11.5px', '#CBD5E1', 'transparent', 0, 'left');
            if (d2) VfxDraw.drawText(g, d2, cx + 14, cy + 80, '11.5px', '#CBD5E1', 'transparent', 0, 'left');
            VfxDraw.drawText(g, `耗时：${dur} 秒`, cx + 14, cy + cardH - 72, '11.5px', '#7DD3FC', 'transparent', 0, 'left');

            MtUiDraw.drawButton(g, cx + 12, cy + cardH - 48, cardW - 24, 36, isMax ? '已达巅峰' : running ? '研究中...' : `研究 (${cost} 魂)`, {
                variant: canStart ? 'gold' : 'secondary',
                disabled: !canStart,
                hovered: hov,
                fontSize: 12.5,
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
        const t1Hov = ctx.registerHit('jtab_pass', x + 24, y + 56, 200, 36, () => ctx.onSetJourneyTab('pass'));
        MtUiDraw.drawButton(g, x + 24, y + 56, 200, 36, '每日悬赏 & S1免费季票', { variant: ctx.journeyTab === 'pass' ? 'gold' : 'secondary', hovered: t1Hov, cut: 7, fontSize: 13 });
        const t2Hov = ctx.registerHit('jtab_ranks', x + 234, y + 56, 200, 36, () => ctx.onSetJourneyTab('ranks'));
        MtUiDraw.drawButton(g, x + 234, y + 56, 200, 36, `成就 (${profile.achievements.length}/16) & 榜单`, { variant: ctx.journeyTab === 'ranks' ? 'gold' : 'secondary', hovered: t2Hov, cut: 7, fontSize: 13 });

        if (ctx.journeyTab === 'pass') {
            // Daily Quests
            const qY = y + 104;
            const qW = P ? mw - 48 : 460;
            MtUiDraw.drawOrnatePanel(g, x + 24, qY, qW, 240, { cut: 9, border: MT_THEME.goldFrame });
            VfxDraw.drawText(g, '每日悬赏（完成额外赠 35 季票积分）', x + 40, qY + 12, 'bold 13.5px', MT_THEME.goldBright, 'transparent', 0, 'left');
            profile.dailyQuests.forEach((q, idx) => {
                const ry = qY + 44 + idx * 62;
                const ready = !q.claimed && q.progress >= q.target;
                MtUiDraw.drawOrnatePanel(g, x + 36, ry, qW - 24, 54, { cut: 7, border: ready ? '#34D399' : '#2A3752' });
                VfxDraw.drawText(g, q.titleZh, x + 48, ry + 8, 'bold 13px', MT_THEME.ivoryText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `进度 ${q.progress}/${q.target} · ${q.rewardGems}钻 + ${q.rewardSouls}魂`, x + 48, ry + 30, '11px', MT_THEME.mutedText, 'transparent', 0, 'left');
                const hov = ctx.registerHit(`quest_${q.id}`, x + qW - 96, ry + 9, 88, 36, () => ctx.onClaimQuest(q.id));
                MtUiDraw.drawButton(g, x + qW - 96, ry + 9, 88, 36, q.claimed ? '已领' : ready ? '领取' : '进行中', { variant: ready ? 'primary' : 'secondary', disabled: !ready, hovered: hov, fontSize: 12 });
            });

            // S1 Free 15-Tier Season Pass
            const spX = P ? x + 24 : x + 498;
            const spY = P ? qY + 254 : qY;
            const spW = P ? mw - 48 : mw - 522;
            const spH = P ? mh - (spY - y) - 20 : 444;
            MtUiDraw.drawOrnatePanel(g, spX, spY, spW, spH, { cut: 9, border: '#C084FC' });
            VfxDraw.drawText(g, `S1 星穹季票（100%免费 · 当前积分 ${profile.seasonXp}/2000）`, spX + 16, spY + 12, 'bold 13.5px', '#E9D5FF', 'transparent', 0, 'left');
            MtUiDraw.drawMetallicBar(g, spX + 16, spY + 38, spW - 32, 16, profile.seasonXp / 2000, profile.seasonXp / 2000, '#A855F7', '#F5D0FE');

            // 3 Pages of 5 tiers
            const pg = ctx.seasonPage % 3;
            for (let p = 0; p < 3; p++) {
                const bx = spX + 16 + p * 106;
                const hov = ctx.registerHit(`sp_pg_${p}`, bx, spY + 62, 98, 28, () => ctx.onSetSeasonPage(p));
                MtUiDraw.drawButton(g, bx, spY + 62, 98, 28, `Lv.${p * 5 + 1}~${p * 5 + 5}`, { variant: pg === p ? 'gold' : 'secondary', hovered: hov, cut: 6, fontSize: 11.5 });
            }

            const tiers = MT_SEASON_TIERS.slice(pg * 5, pg * 5 + 5);
            const rowH = P ? 96 : 62;
            tiers.forEach((t, idx) => {
                const ty = spY + 100 + idx * (rowH + 8);
                const reached = profile.seasonXp >= t.xpRequired;
                const claimed = profile.seasonClaimedTiers.includes(t.tier);
                const canClaim = reached && !claimed;
                MtUiDraw.drawOrnatePanel(g, spX + 16, ty, spW - 32, rowH, { cut: 7, border: canClaim ? '#34D399' : reached ? MT_THEME.goldFrame : '#27344E' });
                VfxDraw.drawText(g, `T${t.tier} · ${t.labelZh}`, spX + 30, ty + 12, 'bold 14px', canClaim ? '#A7F3D0' : MT_THEME.ivoryText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `需 ${t.xpRequired} 季票积分`, spX + 30, ty + 36, '11.5px', MT_THEME.mutedText, 'transparent', 0, 'left');
                const cHov = ctx.registerHit(`claim_s_${t.tier}`, spX + spW - 122, ty + (rowH - 36) * 0.5, 92, 36, () => ctx.onClaimSeasonTier(t.tier));
                MtUiDraw.drawButton(g, spX + spW - 122, ty + (rowH - 36) * 0.5, 92, 36, claimed ? '已领' : canClaim ? '领取' : '未达', { variant: canClaim ? 'primary' : 'secondary', disabled: !canClaim, hovered: cHov, fontSize: 12.5 });
            });
        } else {
            // Achievements (16) + Boss Leaderboard
            const aY = y + 104;
            const aW = P ? mw - 48 : 540;
            const aH = P ? 440 : 444;
            MtUiDraw.drawOrnatePanel(g, x + 24, aY, aW, aH, { cut: 9, border: MT_THEME.goldMuted });
            VfxDraw.drawText(g, `平台成就里程碑 (${profile.achievements.length}/${MT_ACHIEVEMENTS.length})`, x + 40, aY + 12, 'bold 13.5px', MT_THEME.goldBright, 'transparent', 0, 'left');
            const aw = Math.floor((aW - 36) / 2);
            MT_ACHIEVEMENTS.forEach((a, idx) => {
                const col = idx % 2;
                const row = Math.floor(idx / 2);
                const ax = x + 36 + col * (aw + 12);
                const ry = aY + 42 + row * 48;
                const unl = profile.achievements.includes(a.id);
                g.drawPath(ax, ry, chamferPath(aw, 40, 6), { fillStyle: unl ? '#152E28' : '#101624' }, { strokeStyle: unl ? '#34D399' : '#253149', lineWidth: 1.1 });
                VfxDraw.drawText(g, `${unl ? '★ ' : ''}${a.nameZh}`, ax + 10, ry + 6, 'bold 12px', unl ? '#A7F3D0' : '#94A3B8', 'transparent', 0, 'left');
                VfxDraw.drawText(g, a.descZh.slice(0, 14), ax + 10, ry + 23, '10px', MT_THEME.subtleText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `+${a.rewardGems}钻`, ax + aw - 10, ry + 12, 'bold 11.5px', unl ? '#34D399' : '#64748B', 'transparent', 0, 'right');
            });

            const rX = P ? x + 24 : x + 578;
            const rY = P ? aY + aH + 14 : aY;
            const rW = P ? mw - 48 : mw - 602;
            const rH = P ? mh - (rY - y) - 20 : 444;
            MtUiDraw.drawOrnatePanel(g, rX, rY, rW, rH, { cut: 10, border: '#F43F5E' });
            VfxDraw.drawText(g, '首领讨伐排行榜', rX + rW * 0.5, rY + 12, 'bold 15px', '#FDA4AF', 'transparent', 0, 'center');
            const board = buildBossLeaderboard(profile);
            board.forEach((row, idx) => {
                const ry = rY + 46 + idx * 54;
                g.drawPath(rX + 14, ry, chamferPath(rW - 28, 46, 7), { fillStyle: row.isPlayer ? '#2A2145' : '#111829' }, { strokeStyle: row.isPlayer ? MT_THEME.goldBright : '#27344E', lineWidth: row.isPlayer ? 1.8 : 1.1 });
                VfxDraw.drawText(g, `#${idx + 1}`, rX + 34, ry + 14, 'bold 15px', idx === 0 ? '#FACC15' : '#CBD5E1', 'transparent', 0, 'center');
                VfxDraw.drawText(g, `${row.name}${row.isPlayer ? ' (你)' : ''}`, rX + 58, ry + 8, 'bold 13.5px', row.isPlayer ? MT_THEME.goldBright : MT_THEME.ivoryText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `${row.worldTag} · 第${row.bestWave}波`, rX + 58, ry + 27, '10.5px', MT_THEME.subtleText, 'transparent', 0, 'left');
                VfxDraw.drawText(g, `${row.bossKills} 首领`, rX + rW - 24, ry + 14, 'bold 14px', '#FDA4AF', 'transparent', 0, 'right');
            });
        }
    }

    /** Wardrobe Modal: 6 3D Mage Skins + 4 3D Castle Spire Skins! */
    private _renderWardrobeModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 692 : 960;
        const mh = P ? 940 : 500;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '大法师圣装 & 城堡魔塔');
        const profile = ctx.profile;

        const w1 = ctx.registerHit('wtab_mage', x + 24, y + 58, 190, 36, () => ctx.onSetWardrobeTab('mage'));
        MtUiDraw.drawButton(g, x + 24, y + 58, 190, 36, `大法师圣装 (${profile.unlockedSkins.length}/${MT_SKINS.length})`, { variant: ctx.wardrobeTab === 'mage' ? 'gold' : 'secondary', hovered: w1, cut: 7, fontSize: 13 });
        const w2 = ctx.registerHit('wtab_spire', x + 224, y + 58, 190, 36, () => ctx.onSetWardrobeTab('spire'));
        MtUiDraw.drawButton(g, x + 224, y + 58, 190, 36, `城堡外观 (${profile.unlockedSpireSkins.length}/${MT_SPIRE_SKINS.length})`, { variant: ctx.wardrobeTab === 'spire' ? 'gold' : 'secondary', hovered: w2, cut: 7, fontSize: 13 });

        if (ctx.wardrobeTab === 'mage') {
            const cols = P ? 2 : 3;
            const gap = 14;
            const cw = Math.floor((mw - 48 - gap * (cols - 1)) / cols);
            const ch = P ? 248 : 178;
            MT_SKINS.forEach((sk, idx) => {
                const cx = x + 24 + (idx % cols) * (cw + gap);
                const cy = y + 108 + Math.floor(idx / cols) * (ch + gap);
                const unl = profile.unlockedSkins.includes(sk.id);
                const eq = profile.equippedSkin === sk.id;
                const hov = ctx.registerHit(`skin_${sk.id}`, cx, cy, cw, ch, () => ctx.onSelectMageSkin(sk.id));
                MtUiDraw.drawOrnatePanel(g, cx, cy, cw, ch, { cut: 10, border: eq ? '#4ADE80' : unl ? MT_THEME.goldFrame : '#334155', borderW: eq || hov ? 2.2 : 1.4 });
                g.drawCircle(cx + cw * 0.5, cy + 48, 30, '#090D18', sk.trimHex, 2);
                g.drawPoly(cx + cw * 0.5, cy + 38, [0, -20, 18, 8, -18, 8], sk.robeHex, sk.trimHex, 1.6);
                VfxDraw.drawText(g, sk.nameZh, cx + cw * 0.5, cy + 88, 'bold 15px', MT_THEME.ivoryText, 'transparent', 0, 'center');
                VfxDraw.drawText(g, sk.bonusLabelZh, cx + cw * 0.5, cy + 112, 'bold 12px', sk.trimHex, 'transparent', 0, 'center');
                MtUiDraw.drawButton(g, cx + 16, cy + ch - 48, cw - 32, 36, eq ? '已穿戴' : unl ? '切换' : `${sk.unlockSouls} 魂解锁`, {
                    variant: eq ? 'secondary' : unl ? 'primary' : 'gold',
                    disabled: eq || (!unl && profile.souls < sk.unlockSouls),
                    hovered: hov,
                    fontSize: 12.5,
                });
            });
        } else {
            const cols = 2;
            const gap = 16;
            const cw = Math.floor((mw - 48 - gap) / 2);
            const ch = P ? 280 : 178;
            MT_SPIRE_SKINS.forEach((sp, idx) => {
                const cx = x + 24 + (idx % cols) * (cw + gap);
                const cy = y + 108 + Math.floor(idx / cols) * (ch + gap);
                const unl = profile.unlockedSpireSkins.includes(sp.id);
                const eq = profile.equippedSpireSkin === sp.id;
                const hov = ctx.registerHit(`spire_${sp.id}`, cx, cy, cw, ch, () => ctx.onSelectSpireSkin(sp.id));
                MtUiDraw.drawOrnatePanel(g, cx, cy, cw, ch, { cut: 10, border: eq ? '#4ADE80' : unl ? MT_THEME.goldFrame : '#334155', borderW: eq || hov ? 2.2 : 1.4 });
                g.drawCircle(cx + cw * 0.5, cy + 50, 32, '#090D18', sp.glowHex, 2);
                MtIcons.draw(g, 'bastion', cx + cw * 0.5, cy + 50, 18, sp.stoneHex, sp.accentHex);
                VfxDraw.drawText(g, sp.nameZh, cx + cw * 0.5, cy + 92, 'bold 15px', MT_THEME.ivoryText, 'transparent', 0, 'center');
                VfxDraw.drawText(g, sp.bonusLabelZh, cx + cw * 0.5, cy + 116, 'bold 12.5px', sp.glowHex, 'transparent', 0, 'center');
                MtUiDraw.drawButton(g, cx + 18, cy + ch - 48, cw - 36, 36, eq ? '已装备' : unl ? '切换城堡' : `${sp.unlockGems} 钻解锁`, {
                    variant: eq ? 'secondary' : unl ? 'primary' : 'gold',
                    disabled: eq || (!unl && profile.gems < sp.unlockGems),
                    hovered: hov,
                    fontSize: 12.5,
                });
            });
        }
    }

    /** Roguelite 3-Choice Boon Modal (Stacked in Portrait / 3-Col in Landscape + Reroll CTA!). */
    public renderBoonModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const W = ctx.vp.width;
        this._drawDimBg(g, ctx.vp, 0.80);

        const topY = P ? Math.max(114, ctx.vp.safeTop + 102) : 76;
        MtUiDraw.drawHeaderDivider(g, W * 0.5, topY, P ? 260 : 310, `第 ${ctx.model.wave} 波达成 · 选择魔导祝福`);
        VfxDraw.drawText(g, '凑齐同系祝福 + 对应技能将在第5波起触发【超武觉醒】', W * 0.5, topY + 30, 'bold 12px', MT_THEME.goldBright, 'transparent', 0, 'center');

        const boons = ctx.model.pendingBoons;
        const pop = easeOutBack(ctx.modalAnim);
        const archLabel: Record<string, { name: string; color: string }> = {
            flame: { name: '炽炎流派', color: '#FB923C' },
            frost: { name: '寒霜壁垒', color: '#38BDF8' },
            arcane: { name: '星穹奥术', color: '#C084FC' },
            economy: { name: '炼金续航', color: '#4ADE80' },
        };

        if (P) {
            const cw = W - 56;
            const ch = 212;
            const gap = 18;
            const sy0 = topY + 66 + (1 - pop) * 24;
            boons.forEach((b, idx) => {
                const cx = 28;
                const cy = sy0 + idx * (ch + gap);
                const rs = RARITY_STYLE[b.rarity];
                const arch = archLabel[b.archetype];
                const stacks = ctx.model.boonStacks[b.id] ?? 0;
                const hov = ctx.registerHit(`boon_${b.id}`, cx, cy, cw, ch, () => ctx.onChooseBoon(b.id));
                MtUiDraw.drawOrnatePanel(g, cx, cy, cw, ch, { cut: 12, fillTop: rs.topBg, fillBot: rs.botBg, border: hov ? '#FEF08A' : rs.border, borderW: hov ? 2.5 : 1.8, rivets: true });
                g.drawCircle(cx + 68, cy + ch * 0.5, 42, '#090D18', rs.border, 2.2);
                MtIcons.draw(g, BOON_ICONS[b.id] ?? 'flame', cx + 68, cy + ch * 0.5, 22, arch.color, '#FFF8E6');
                VfxDraw.drawText(g, `${arch.name} · ${rs.labelZh}${stacks > 0 ? ` · 已叠${stacks}/${b.maxStacks}` : ''}`, cx + 128, cy + 24, 'bold 12px', arch.color, 'transparent', 0, 'left');
                VfxDraw.drawText(g, b.nameZh, cx + 128, cy + 48, 'bold 20px', MT_THEME.ivoryText, '#070B14', 1.6, 'left');
                VfxDraw.drawText(g, b.descZh.slice(0, 22), cx + 128, cy + 86, 'bold 13.5px', '#F1F5F9', 'transparent', 0, 'left');
                if (b.descZh.length > 22) VfxDraw.drawText(g, b.descZh.slice(22), cx + 128, cy + 108, 'bold 13.5px', '#F1F5F9', 'transparent', 0, 'left');
                MtUiDraw.drawButton(g, cx + 128, cy + ch - 58, cw - 152, 42, '选择该祝福', { variant: hov ? 'primary' : 'gold', hovered: hov, fontSize: 15, time: ctx.time });
            });
        } else {
            const cw = 304;
            const ch = 368;
            const gap = 26;
            const sx0 = (W - (boons.length * cw + (boons.length - 1) * gap)) * 0.5;
            const cy = 148 + (1 - pop) * 24;
            boons.forEach((b, idx) => {
                const cx = sx0 + idx * (cw + gap);
                const rs = RARITY_STYLE[b.rarity];
                const arch = archLabel[b.archetype];
                const stacks = ctx.model.boonStacks[b.id] ?? 0;
                const hov = ctx.registerHit(`boon_${b.id}`, cx, cy, cw, ch, () => ctx.onChooseBoon(b.id));
                const cardY = cy + (hov ? -6 : 0);
                MtUiDraw.drawOrnatePanel(g, cx, cardY, cw, ch, { cut: 12, fillTop: rs.topBg, fillBot: rs.botBg, border: hov ? '#FEF08A' : rs.border, borderW: hov ? 2.5 : 1.8, rivets: true, filigree: true });
                g.drawPath(cx + 68, cardY - 12, chamferPath(168, 26, 7), { fillStyle: '#0D1424' }, { strokeStyle: arch.color, lineWidth: 1.5 });
                VfxDraw.drawText(g, `${arch.name} · ${rs.labelZh}`, cx + cw * 0.5, cardY - 6, 'bold 11.5px', arch.color, 'transparent', 0, 'center');
                g.drawCircle(cx + cw * 0.5, cardY + 84, 44, '#090D18', rs.border, 2.2);
                MtIcons.draw(g, BOON_ICONS[b.id] ?? 'flame', cx + cw * 0.5, cardY + 84, 24, arch.color, '#FFF8E6');
                VfxDraw.drawText(g, b.nameZh, cx + cw * 0.5, cardY + 144, 'bold 18px', MT_THEME.ivoryText, '#070B14', 1.6, 'center');
                VfxDraw.drawText(g, stacks > 0 ? `已叠 ${stacks}/${b.maxStacks}` : `快捷键 [${idx + 1}]`, cx + cw * 0.5, cardY + 172, '11.5px', MT_THEME.goldBright, 'transparent', 0, 'center');
                g.drawPath(cx + 20, cardY + 204, roundRectPath(cw - 40, 86, 8), { fillStyle: 'rgba(6,10,18,0.68)' });
                const mid = Math.ceil(b.descZh.length / 2);
                VfxDraw.drawText(g, b.descZh.slice(0, mid), cx + cw * 0.5, cardY + 224, 'bold 13px', '#F1F5F9', 'transparent', 0, 'center');
                VfxDraw.drawText(g, b.descZh.slice(mid), cx + cw * 0.5, cardY + 250, 'bold 13px', '#F1F5F9', 'transparent', 0, 'center');
                MtUiDraw.drawButton(g, cx + 24, cardY + ch - 58, cw - 48, 42, '选择该祝福', { variant: hov ? 'primary' : 'gold', hovered: hov, fontSize: 14, time: ctx.time });
            });
        }

        // Boon Reroll CTA (1st free per run, then voluntary Pure IAA!)
        const freeAvail = ctx.model.boonRerollsUsed === 0;
        const adLeft = getAdRemainingToday(ctx.profile, 'boon_reroll');
        if (freeAvail || (ctx.isIaaMode && adLeft > 0)) {
            const ry = P ? topY + 762 : 548;
            const rw = 290;
            const rHov = ctx.registerHit('btn_reroll_boon', (W - rw) * 0.5, ry, rw, 48, () => ctx.onRerollBoons(!freeAvail));
            MtUiDraw.drawButton(g, (W - rw) * 0.5, ry, rw, 48, freeAvail ? '免费刷新本轮祝福 (1/1)' : `▶ 看视频刷新祝福 (余${adLeft})`, {
                variant: freeAvail ? 'secondary' : 'iaa',
                hovered: rHov,
                fontSize: 14,
                time: ctx.time,
            });
        }
    }

    public renderReviveModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const W = ctx.vp.width;
        const H = ctx.vp.height;
        this._drawDimBg(g, ctx.vp, 0.80);
        const mw = Math.min(480, W - 48);
        const mh = 344;
        const x = (W - mw) * 0.5;
        const y = (H - mh) * 0.5;
        MtUiDraw.drawOrnatePanel(g, x, y, mw, mh, { cut: 14, border: '#F59E0B', borderW: 2, rivets: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + 20, 170, '城 堡 濒 危');

        const secLeft = Math.max(0, Math.ceil(ctx.model.reviveCountdown));
        const remRatio = Math.max(0, Math.min(1, ctx.model.reviveCountdown / MT_REVIVE_COUNTDOWN_SEC));
        const r = 42 * (1 + Math.sin(ctx.time * 8) * 0.05);
        g.drawCircle(W * 0.5, y + 112, r, '#121B30', '#334155', 3.5);
        MtUiDraw.drawRadialArc(g, W * 0.5, y + 112, r, remRatio, '#FACC15', 4.5);
        VfxDraw.drawText(g, `${secLeft}`, W * 0.5, y + 96, 'bold 30px', '#FEF08A', '#090D16', 2, 'center');
        VfxDraw.drawText(g, '复活即刻恢复 100% 生命 + 55% 冰盾并击退清场', W * 0.5, y + 168, 'bold 12.5px', MT_THEME.ivoryText, 'transparent', 0, 'center');

        const revHov = ctx.registerHit('btn_revive_ad', x + 36, y + 204, mw - 72, 54, () => ctx.onRevive());
        MtUiDraw.drawButton(g, x + 36, y + 204, mw - 72, 54, ctx.isIaaMode ? '▶ 看激励视频 · 满血复活' : '启动应急圣盾复活', {
            subLabel: '单局限 1 次 · 100%自愿',
            variant: 'iaa',
            hovered: revHov,
            fontSize: 16,
            time: ctx.time,
        });

        const skipHov = ctx.registerHit('btn_revive_skip', x + 110, y + 276, mw - 220, 42, () => ctx.onDeclineRevive());
        MtUiDraw.drawButton(g, x + 110, y + 276, mw - 220, 42, '放弃并结算', { variant: 'secondary', hovered: skipHov, fontSize: 13.5 });
    }

    public renderSummaryModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const s = ctx.model.summary;
        if (!s) return;
        const W = ctx.vp.width;
        const H = ctx.vp.height;
        this._drawDimBg(g, ctx.vp, 0.82);

        const mw = Math.min(620, W - 36);
        const mh = 510;
        const x = (W - mw) * 0.5;
        const y = (H - mh) * 0.5;
        MtUiDraw.drawOrnatePanel(g, x, y, mw, mh, { cut: 14, border: s.victory ? '#4ADE80' : MT_THEME.goldFrame, borderW: 2, rivets: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + 20, 210, s.victory ? '大 获 全 胜' : '守 塔 战 报');

        // Wax Seal Grade Stamp
        const sealCol = s.rankGrade === 'SS' ? '#FACC15' : s.rankGrade === 'S' ? '#C084FC' : s.rankGrade === 'A' ? '#38BDF8' : '#94A3B8';
        g.drawCircle(x + mw - 58, y + 76, 32, '#18112B', sealCol, 3);
        VfxDraw.drawText(g, s.rankGrade, x + mw - 58, y + 63, 'bold 24px', sealCol, '#070B14', 2, 'center');

        const codeHov = ctx.registerHit('btn_copy_code', x + mw - 232, y + 92, 132, 24, () => ctx.onCopyRecordCode(s.recordCode));
        g.drawPath(x + mw - 232, y + 92, roundRectPath(132, 24, 5), { fillStyle: codeHov ? '#24314B' : '#0E1525' }, { strokeStyle: MT_THEME.goldMuted, lineWidth: 1 });
        VfxDraw.drawText(g, s.recordCode, x + mw - 166, y + 97, 'bold 10.5px', MT_THEME.goldBright, 'transparent', 0, 'center');

        VfxDraw.drawText(g, `${s.worldNameZh} · 第 ${s.waveReached} 波${s.isNewRecord ? ' ★新纪录!' : ''}`, x + 28, y + 62, 'bold 16.5px', s.isNewRecord ? '#FACC15' : MT_THEME.ivoryText, 'transparent', 0, 'left');
        VfxDraw.drawText(g, `击退 ${s.enemiesSlain} · 首领 ${s.bossesSlain} · 季票+${s.seasonXpEarned}XP · ${s.durationSec}s`, x + 28, y + 92, '12px', MT_THEME.mutedText, 'transparent', 0, 'left');

        // 3-Segment DPS Bar
        const barX = x + 28;
        const barY = y + 140;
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
        g.drawPath(barX, barY, roundRectPath(barW, 14, 6), { fillStyle: '#090D18' });
        const w1 = barW * s.dpsPrimary;
        const w2 = barW * s.dpsSpells;
        if (w1 > 1) g.drawRect(barX, barY + 1, w1, 12, '#A855F7');
        if (w2 > 1) g.drawRect(barX + w1, barY + 1, w2, 12, '#FB923C');
        if (barW - w1 - w2 > 1) g.drawRect(barX + w1 + w2, barY + 1, barW - w1 - w2, 12, '#38BDF8');

        // Loot Vault
        MtUiDraw.drawOrnatePanel(g, x + 28, y + 174, mw - 56, 114, { cut: 9, border: MT_THEME.goldMuted });
        VfxDraw.drawText(g, '本局带回圣殿战利品', W * 0.5, y + 186, 'bold 13px', MT_THEME.goldBright, 'transparent', 0, 'center');
        const pw = Math.floor((mw - 104) / 3);
        MtUiDraw.drawResourcePill(g, x + 44, y + 220, pw, 44, 'soul', `+${formatCompactNumber(s.soulsEarned)}`);
        MtUiDraw.drawResourcePill(g, x + 52 + pw, y + 220, pw, 44, 'gem', `+${s.gemsEarned}`);
        MtUiDraw.drawResourcePill(g, x + 60 + pw * 2, y + 220, pw, 44, 'boss', `+${s.bossesSlain}`);

        // Pure IAA Double Souls CTA
        if (ctx.isIaaMode && s.soulsEarned > 0) {
            const adHov = ctx.registerHit('btn_double_souls', x + 56, y + 314, mw - 112, 54, () => ctx.onDoubleSoulsAd());
            MtUiDraw.drawButton(g, x + 56, y + 314, mw - 112, 54, s.doubledByAd ? '已领取双倍灵魂 ✓' : `▶ 看激励视频 · 灵魂 ×2 (+${formatCompactNumber(s.soulsEarned)})`, {
                variant: 'iaa',
                disabled: s.doubledByAd,
                hovered: adHov,
                fontSize: 15,
                time: ctx.time,
            });
        }

        // Bottom Dual CTA
        const bw = Math.floor((mw - 84) / 2);
        const homeHov = ctx.registerHit('btn_summary_home', x + 32, y + 412, bw, 58, () => ctx.onSummaryHome());
        MtUiDraw.drawButton(g, x + 32, y + 412, bw, 58, '返回圣殿工坊', { subLabel: '永久强化属性', variant: 'primary', hovered: homeHov, fontSize: 16, time: ctx.time });
        const retryHov = ctx.registerHit('btn_summary_retry', x + 52 + bw, y + 412, bw, 58, () => ctx.onSummaryRetry());
        MtUiDraw.drawButton(g, x + 52 + bw, y + 412, bw, 58, '立刻再战一局', { variant: 'secondary', hovered: retryHov, fontSize: 15.5 });
    }

    public renderPauseModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const W = ctx.vp.width;
        const H = ctx.vp.height;
        this._drawDimBg(g, ctx.vp, 0.72);
        const mw = Math.min(410, W - 64);
        const mh = 324;
        const x = (W - mw) * 0.5;
        const y = (H - mh) * 0.5;
        MtUiDraw.drawOrnatePanel(g, x, y, mw, mh, { cut: 12, border: MT_THEME.goldFrame, rivets: true, filigree: true });
        MtUiDraw.drawHeaderDivider(g, W * 0.5, y + 20, 146, '战 斗 暂 停');

        const resHov = ctx.registerHit('btn_pause_resume', x + 44, y + 82, mw - 88, 52, () => ctx.onResumePause());
        MtUiDraw.drawButton(g, x + 44, y + 82, mw - 88, 52, '继续守塔', { variant: 'primary', hovered: resHov, fontSize: 16.5 });
        const setHov = ctx.registerHit('btn_pause_settings', x + 44, y + 150, mw - 88, 48, () => ctx.onOpenBattleSettings());
        MtUiDraw.drawButton(g, x + 44, y + 150, mw - 88, 48, '音效、画质与设置', { variant: 'secondary', hovered: setHov, icon: 'gear', fontSize: 14.5 });
        const endHov = ctx.registerHit('btn_pause_retreat', x + 44, y + 216, mw - 88, 50, () => ctx.onRetreatRun());
        MtUiDraw.drawButton(g, x + 44, y + 216, mw - 88, 50, '提前结算撤离（保留灵魂）', { variant: 'secondary', hovered: endHov, fontSize: 13.5 });
    }

    public renderSettingsModal(g: Laya.Graphics, ctx: MtModalContext): void {
        this._renderSettingsModal(g, ctx);
    }

    private _renderSettingsModal(g: Laya.Graphics, ctx: MtModalContext): void {
        const P = ctx.vp.isPortrait;
        const mw = P ? 656 : 580;
        const mh = P ? 720 : 540;
        const { x, y } = this._renderModalFrame(g, ctx, mw, mh, '设 置 与 合 规');
        const profile = ctx.profile;
        const levels = [0, 0.35, 0.75, 1.0];
        const labels = ['关', '低', '中', '高'];

        // Row 1: BGM
        const r1 = y + 72;
        VfxDraw.drawText(g, `背景音乐 (${Math.round(profile.audioBgmVol * 100)}%)`, x + 28, r1 + 10, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        levels.forEach((v, i) => {
            const bx = x + mw - 270 + i * 62;
            const hov = ctx.registerHit(`set_bgm_${i}`, bx, r1, 56, 36, () => ctx.onSetBgmVol(v));
            MtUiDraw.drawButton(g, bx, r1, 56, 36, labels[i], { variant: Math.abs(profile.audioBgmVol - v) < 0.12 ? 'gold' : 'secondary', hovered: hov, cut: 6, fontSize: 12.5 });
        });

        // Row 2: SFX
        const r2 = r1 + 56;
        VfxDraw.drawText(g, `战斗音效 (${Math.round(profile.audioSfxVol * 100)}%)`, x + 28, r2 + 10, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        levels.forEach((v, i) => {
            const bx = x + mw - 270 + i * 62;
            const hov = ctx.registerHit(`set_sfx_${i}`, bx, r2, 56, 36, () => ctx.onSetSfxVol(v));
            MtUiDraw.drawButton(g, bx, r2, 56, 36, labels[i], { variant: Math.abs(profile.audioSfxVol - v) < 0.12 ? 'gold' : 'secondary', hovered: hov, cut: 6, fontSize: 12.5 });
        });

        // Row 3: Shake & Language
        const r3 = r2 + 56;
        const shHov = ctx.registerHit('set_shake', x + 28, r3, (mw - 70) * 0.5, 40, () => ctx.onToggleShake());
        MtUiDraw.drawButton(g, x + 28, r3, (mw - 70) * 0.5, 40, profile.shakeEnabled ? '命中震屏：开启' : '命中震屏：关闭', { variant: profile.shakeEnabled ? 'primary' : 'secondary', hovered: shHov, fontSize: 13 });
        const locHov = ctx.registerHit('set_locale', x + 42 + (mw - 70) * 0.5, r3, (mw - 70) * 0.5, 40, () => ctx.onToggleLocale());
        MtUiDraw.drawButton(g, x + 42 + (mw - 70) * 0.5, r3, (mw - 70) * 0.5, 40, `界面语言：${profile.locale === 'en' ? 'English' : '简体中文'}`, { variant: 'secondary', hovered: locHov, fontSize: 13 });

        // Row 4: Quality Tier
        const r4 = r3 + 58;
        VfxDraw.drawText(g, '画质档位', x + 28, r4 + 10, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        const qOpts: Array<{ id: 'auto' | 'high' | 'medium' | 'low'; label: string }> = [
            { id: 'auto', label: '自动' },
            { id: 'high', label: '高' },
            { id: 'medium', label: '中' },
            { id: 'low', label: '省电' },
        ];
        qOpts.forEach((q, i) => {
            const bx = x + mw - 270 + i * 62;
            const hov = ctx.registerHit(`set_q_${q.id}`, bx, r4, 56, 36, () => ctx.onSetQuality(q.id));
            MtUiDraw.drawButton(g, bx, r4, 56, 36, q.label, { variant: profile.qualityPref === q.id ? 'gold' : 'secondary', hovered: hov, cut: 6, fontSize: 12 });
        });

        // Row 5: Auto-Buy Strategy Preset
        const r5 = r4 + 56;
        VfxDraw.drawText(g, '自动买策略', x + 28, r5 + 10, 'bold 14px', MT_THEME.ivoryText, 'transparent', 0, 'left');
        const presets: Array<{ id: MtAutoBuyPreset; label: string }> = [
            { id: 'balanced', label: '均衡' },
            { id: 'attack', label: '全攻' },
            { id: 'defense', label: '全防' },
            { id: 'economy', label: '发育' },
        ];
        presets.forEach((p, i) => {
            const bx = x + mw - 270 + i * 62;
            const hov = ctx.registerHit(`set_ab_${p.id}`, bx, r5, 56, 36, () => ctx.onCycleAutoBuyPreset(p.id));
            MtUiDraw.drawButton(g, bx, r5, 56, 36, p.label, { variant: profile.autoBuyPreset === p.id ? 'gold' : 'secondary', hovered: hov, cut: 6, fontSize: 12 });
        });

        // Row 6: Cloud Sync & Telemetry
        const r6 = r5 + 62;
        const halfW = (mw - 70) * 0.5;
        const syHov = ctx.registerHit('set_cloud_sync', x + 28, r6, halfW, 44, () => ctx.onSyncCloudNow());
        MtUiDraw.drawButton(g, x + 28, r6, halfW, 44, '立即同步云存档', { variant: 'primary', hovered: syHov, fontSize: 13.5 });
        const telHov = ctx.registerHit('set_telemetry', x + 42 + halfW, r6, halfW, 44, () => ctx.onToggleTelemetry());
        MtUiDraw.drawButton(g, x + 42 + halfW, r6, halfW, 44, ctx.showTelemetry ? '性能监测：开' : '性能监测：关', { variant: 'secondary', hovered: telHov, fontSize: 13 });

        // Row 7: Compliance Controls (Privacy Policy + Export Save + Reset Data)
        const r7 = r6 + 58;
        const triW = Math.floor((mw - 84) / 3);
        const pvHov = ctx.registerHit('set_privacy', x + 28, r7, triW, 42, () => ctx.onOpenPrivacyViewer());
        MtUiDraw.drawButton(g, x + 28, r7, triW, 42, '隐私与概率公示', { variant: 'secondary', hovered: pvHov, fontSize: 12 });
        const exHov = ctx.registerHit('set_export', x + 42 + triW, r7, triW, 42, () => ctx.onExportSaveCode());
        MtUiDraw.drawButton(g, x + 42 + triW, r7, triW, 42, '导出备份码', { variant: 'secondary', hovered: exHov, fontSize: 12 });
        const rsHov = ctx.registerHit('set_reset', x + 56 + triW * 2, r7, triW, 42, () => ctx.onResetProfile());
        MtUiDraw.drawButton(g, x + 56 + triW * 2, r7, triW, 42, '清空本地存档', { variant: 'danger', hovered: rsHov, fontSize: 12 });
    }
}
