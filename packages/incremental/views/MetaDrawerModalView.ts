import { BaseView } from '../../framework/oop/BaseView';
import { AudioManager } from '../../framework/resource/AudioManager';
import { TactileButton } from '../../framework/ui/TactileButton';
import { STANDARD_CHALLENGE_MODIFIERS, ZoneDef } from '../models/GameplayDepthTypes';
import { formatCompactNumber, IncrementalTheme } from '../models/IncrementalTypes';
import { MetaProgressModel } from '../models/MetaProgressModel';
import { SkillTreeModel } from '../models/SkillTreeModel';

export type MetaDrawerTab = 'relics' | 'modifiers' | 'codex' | 'achievements' | 'settings';

export interface MetaDrawerCallbacks {
    onClose: () => void;
    onSettingsChanged: () => void;
    onRelicEquipped: (relicId: string) => void;
    onExportSave: () => string;
    onImportSave: (code: string) => boolean;
    onResetSave: () => void;
}

/**
 * 3-Tab Meta Drawer Modal:
 * - Tab 1: 流派圣物 (Build Relics — 4 selectable playstyles)
 * - Tab 2: 成就与生涯 (13 Achievements + Permanent +3%/ach bonus + Lifetime stats)
 * - Tab 3: 设置与存档 (SFX / BGM / Shake / Reduced FloatText + Base64 Save Export/Import + Reset)
 */
export class MetaDrawerModalView extends BaseView {
    private readonly _theme: IncrementalTheme;
    private readonly _tree: SkillTreeModel;
    private readonly _meta: MetaProgressModel;
    private readonly _audio: AudioManager;
    private readonly _callbacks: MetaDrawerCallbacks;

    private readonly _bg = new Laya.Sprite();
    private readonly _card = new Laya.Sprite();
    private readonly _titleText = new Laya.Text();
    private readonly _statusText = new Laya.Text();
    private readonly _contentLayer = new Laya.Sprite();

    private readonly _tabRelics: TactileButton;
    private readonly _tabMods: TactileButton;
    private readonly _tabCodex: TactileButton;
    private readonly _tabAch: TactileButton;
    private readonly _tabSettings: TactileButton;
    private readonly _btnClose: TactileButton;
    private readonly _zones: readonly ZoneDef[];

    private readonly _dynamicButtons: TactileButton[] = [];
    private readonly _dynamicTexts: Laya.Text[] = [];

    private _tab: MetaDrawerTab = 'relics';
    private _w = 1280;
    private _h = 720;
    private _resetArmed = false;

    constructor(
        theme: IncrementalTheme,
        tree: SkillTreeModel,
        meta: MetaProgressModel,
        audio: AudioManager,
        callbacks: MetaDrawerCallbacks,
        zones: readonly ZoneDef[] = []
    ) {
        super('MetaDrawerModalView');
        this._theme = theme;
        this._tree = tree;
        this._meta = meta;
        this._audio = audio;
        this._callbacks = callbacks;
        this._zones = zones;

        this.root.mouseEnabled = true;
        this._bg.mouseEnabled = true;
        this.root.addChild(this._bg);
        this.root.addChild(this._card);

        this._titleText.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        this._titleText.fontSize = 20;
        this._titleText.bold = true;
        this._titleText.color = theme.textPrimary;
        this._titleText.align = 'left';
        this._titleText.mouseEnabled = false;
        this._card.addChild(this._titleText);

        this._statusText.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        this._statusText.fontSize = 12;
        this._statusText.color = theme.accentSecondary;
        this._statusText.align = 'center';
        this._statusText.mouseEnabled = false;
        this._card.addChild(this._statusText);

        this._card.addChild(this._contentLayer);

        this._tabRelics = new TactileButton('流派圣物', () => this._switchTab('relics'), audio);
        this._tabMods = new TactileButton('高难词缀', () => this._switchTab('modifiers'), audio);
        this._tabCodex = new TactileButton('图鉴百科', () => this._switchTab('codex'), audio);
        this._tabAch = new TactileButton('成就生涯', () => this._switchTab('achievements'), audio);
        this._tabSettings = new TactileButton('设置存档', () => this._switchTab('settings'), audio);
        this._btnClose = new TactileButton('✕', () => this._callbacks.onClose(), audio);

        this._card.addChild(this._tabRelics.node);
        this._card.addChild(this._tabMods.node);
        this._card.addChild(this._tabCodex.node);
        this._card.addChild(this._tabAch.node);
        this._card.addChild(this._tabSettings.node);
        this._card.addChild(this._btnClose.node);
    }

    public openTab(tab: MetaDrawerTab = 'relics'): void {
        this._tab = tab;
        this._resetArmed = false;
        this._statusText.text = '';
        this.show();
        this.redraw();
    }

    private _switchTab(tab: MetaDrawerTab): void {
        this._tab = tab;
        this._resetArmed = false;
        this._statusText.text = '';
        this.redraw();
    }

    protected override onResize(width: number, height: number): void {
        this._w = width;
        this._h = height;
        this._bg.size(width, height);
        if (this.visible) this.redraw();
    }

    private _clearDynamic(): void {
        for (const b of this._dynamicButtons) {
            b.node.removeSelf();
            b.node.destroy(true);
        }
        this._dynamicButtons.length = 0;
        for (const t of this._dynamicTexts) {
            t.removeSelf();
            t.destroy(true);
        }
        this._dynamicTexts.length = 0;
        this._contentLayer.graphics.clear();
    }

    private _addText(
        text: string,
        x: number,
        y: number,
        w: number,
        h: number,
        size: number,
        color: string,
        bold = false,
        align: 'left' | 'center' | 'right' = 'left'
    ): Laya.Text {
        const t = new Laya.Text();
        t.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        t.fontSize = size;
        t.bold = bold;
        t.color = color;
        t.align = align;
        t.valign = 'middle';
        t.wordWrap = true;
        t.mouseEnabled = false;
        t.pos(x, y);
        t.size(w, h);
        t.text = text;
        this._contentLayer.addChild(t);
        this._dynamicTexts.push(t);
        return t;
    }

    private _addButton(
        x: number,
        y: number,
        w: number,
        h: number,
        label: string,
        fill: string,
        stroke: string,
        textColor: string,
        onClick: () => void,
        fontSize = 13
    ): TactileButton {
        const btn = new TactileButton(label, onClick, this._audio);
        btn.layout(x, y, w, h, label, {
            fill,
            hoverFill: this._theme.accentColor,
            stroke,
            textColor,
            fontSize,
            radius: 9,
        });
        this._contentLayer.addChild(btn.node);
        this._dynamicButtons.push(btn);
        return btn;
    }

    public redraw(): void {
        this._clearDynamic();
        const w = this._w;
        const h = this._h;
        const cardW = Math.min(620, w - 28);
        const cardH = Math.min(540, h - 36);
        const cx = (w - cardW) * 0.5;
        const cy = (h - cardH) * 0.5;

        const g = this._bg.graphics;
        g.clear();
        g.drawRect(0, 0, w, h, this._theme.isLightBg ? 'rgba(26,22,18,0.58)' : 'rgba(6,10,18,0.78)');

        this._card.pos(cx, cy);
        this._card.size(cardW, cardH);
        const cg = this._card.graphics;
        cg.clear();
        cg.drawRoundRect(0, 6, cardW, cardH, 16, 16, 16, 16, 'rgba(0,0,0,0.34)');
        cg.drawRoundRect(0, 0, cardW, cardH, 16, 16, 16, 16, this._theme.panelBg, this._theme.panelBorder, 2);

        this._titleText.pos(20, 14);
        this._titleText.size(220, 28);
        this._titleText.text = `${this._theme.title} · 战术终端`;

        this._btnClose.layout(cardW - 46, 12, 32, 32, '✕', {
            fill: this._theme.isLightBg ? '#E5DEC9' : '#1E293B',
            hoverFill: this._theme.accentColor,
            stroke: this._theme.panelBorder,
            textColor: this._theme.textPrimary,
            fontSize: 15,
            radius: 8,
        });

        // 5 Tab Buttons
        const tabY = 52;
        const tabGap = 6;
        const tabW = (cardW - 40 - tabGap * 4) / 5;
        const renderTab = (btn: TactileButton, idx: number, id: MetaDrawerTab, text: string) => {
            const active = this._tab === id;
            btn.layout(20 + idx * (tabW + tabGap), tabY, tabW, 34, text, {
                fill: active ? this._theme.accentColor : this._theme.isLightBg ? '#EAE3D2' : '#1E2532',
                hoverFill: this._theme.accentColor,
                stroke: active ? '#FFFFFF' : this._theme.panelBorder,
                textColor: active ? (this._theme.isLightBg ? '#FFFFFF' : '#0F172A') : this._theme.textPrimary,
                fontSize: 11,
                radius: 9,
            });
        };
        const modCount = this._meta.activeModifiers.size;
        renderTab(this._tabRelics, 0, 'relics', `圣物(${this._meta.relics.length})`);
        renderTab(this._tabMods, 1, 'modifiers', modCount > 0 ? `词缀(${modCount})` : '高难词缀');
        renderTab(this._tabCodex, 2, 'codex', `图鉴(${this._meta.codexUnlockedCount})`);
        renderTab(this._tabAch, 3, 'achievements', `成就(${this._meta.unlockedAchievements.size}/${this._meta.achievements.length})`);
        renderTab(this._tabSettings, 4, 'settings', '设置存档');

        this._statusText.pos(20, cardH - 28);
        this._statusText.size(cardW - 40, 20);

        if (this._tab === 'relics') {
            this._drawRelicsTab(cardW, cardH);
        } else if (this._tab === 'modifiers') {
            this._drawModifiersTab(cardW, cardH);
        } else if (this._tab === 'codex') {
            this._drawCodexTab(cardW, cardH);
        } else if (this._tab === 'achievements') {
            this._drawAchievementsTab(cardW, cardH);
        } else {
            this._drawSettingsTab(cardW, cardH);
        }
    }

    private _drawCodexTab(cardW: number, _cardH: number): void {
        const g = this._contentLayer.graphics;
        const masteryPct = Math.round((this._meta.codexMasteryMultiplier - 1) * 100);
        const cleared = this._meta.lifetime.highestBossCleared;
        this._addText(
            `图鉴精通加成：已收录 ${this._meta.codexUnlockedCount} 项  →  永久全局伤害与产出 +${masteryPct}%`,
            20,
            96,
            cardW - 40,
            20,
            12,
            this._theme.accentSecondary,
            true
        );

        // 8 Zones 2-column Codex Grid
        const cols = 2;
        const gap = 8;
        const itemW = (cardW - 40 - gap) / cols;
        const itemH = 68;
        const gridY = 122;
        this._zones.forEach((z, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const x = 20 + col * (itemW + gap);
            const y = gridY + row * (itemH + 8);
            if (y + itemH > 460) return;
            const unlocked = cleared >= z.unlockBossTier;
            g.drawRoundRect(
                x,
                y,
                itemW,
                itemH,
                9,
                9,
                9,
                9,
                unlocked ? (this._theme.isLightBg ? '#F5EEDB' : '#1A2433') : this._theme.isLightBg ? '#EDE7D8' : '#141923',
                unlocked ? z.accentTint : this._theme.panelBorder,
                unlocked ? 1.8 : 1
            );
            this._addText(
                `${unlocked ? '✦' : '🔒'} 域${z.index + 1} · ${z.name} (×${z.rewardMult})`,
                x + 10,
                y + 6,
                itemW - 20,
                20,
                13,
                unlocked ? this._theme.textPrimary : this._theme.textMuted,
                true
            );
            this._addText(
                unlocked ? `${z.subtitle} · 血量 ×${z.hpMult}` : `需击败 T${z.unlockBossTier} Boss 解锁`,
                x + 10,
                y + 28,
                itemW - 20,
                32,
                11,
                this._theme.textMuted
            );
        });

        this._addText(
            `特殊机制图鉴：雷符/气囊/EMP · 凝时石/冰晶 · 游走精英 · 镇魂古钟/炮塔/特斯拉塔 · R 终极领域`,
            20,
            458,
            cardW - 40,
            34,
            11,
            this._theme.textMuted
        );
    }

    private _drawModifiersTab(cardW: number, _cardH: number): void {
        const g = this._contentLayer.graphics;
        const eff = this._meta.getActiveModifierEffect();
        this._addText(
            `自由叠加密境高难词缀：当前难度 血量 ×${eff.hpMult.toFixed(2)}  |  收益倍率 ×${eff.rewardMult.toFixed(2)}`,
            20,
            96,
            cardW - 40,
            20,
            12,
            eff.count > 0 ? this._theme.accentSecondary : this._theme.textMuted,
            eff.count > 0
        );

        const rowH = 88;
        const startY = 122;
        STANDARD_CHALLENGE_MODIFIERS.forEach((mod, i) => {
            const y = startY + i * (rowH + 10);
            const enabled = this._meta.activeModifiers.has(mod.id);
            g.drawRoundRect(
                20,
                y,
                cardW - 40,
                rowH,
                11,
                11,
                11,
                11,
                this._theme.isLightBg ? '#F3EDE0' : '#181E29',
                enabled ? mod.color : this._theme.panelBorder,
                enabled ? 2.4 : 1.2
            );
            this._addText(
                `${mod.icon} ${mod.name}  (+${Math.round(mod.rewardMultBonus * 100)}% 收益)`,
                34,
                y + 10,
                cardW - 180,
                22,
                15,
                enabled ? mod.color : this._theme.textPrimary,
                true
            );
            this._addText(mod.desc, 34, y + 36, cardW - 175, 42, 12, this._theme.textMuted);

            this._addButton(
                cardW - 128,
                y + 26,
                96,
                36,
                enabled ? '✓ 已激活' : '开启词缀',
                enabled ? mod.color : this._theme.isLightBg ? '#DFD8C6' : '#253042',
                enabled ? '#FFFFFF' : this._theme.panelBorder,
                enabled ? '#0F172A' : this._theme.textPrimary,
                () => {
                    this._meta.toggleModifier(mod.id);
                    this._callbacks.onSettingsChanged();
                    this._statusText.text = this._meta.activeModifiers.has(mod.id)
                        ? `已激活词缀：${mod.name}（下局生效）`
                        : `已关闭词缀：${mod.name}`;
                    this.redraw();
                },
                12
            );
        });
    }

    private _drawRelicsTab(cardW: number, _cardH: number): void {
        const g = this._contentLayer.graphics;
        const totalUp = this._tree.getTotalUpgradeLevels();
        this._addText(
            `共 ${this._meta.relics.length} 大流派圣物，随时切换立即改变下局战斗构筑`,
            20,
            94,
            cardW - 40,
            18,
            12,
            this._theme.textMuted
        );

        const cols = 2;
        const gap = 8;
        const itemW = (cardW - 40 - gap) / cols;
        const rowH = 88;
        const startY = 116;
        this._meta.relics.forEach((relic, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = 20 + col * (itemW + gap);
            const y = startY + row * (rowH + 8);
            const unlocked = this._meta.isRelicUnlocked(relic.id, totalUp);
            const equipped = this._meta.equippedRelicId === relic.id;

            g.drawRoundRect(
                x,
                y,
                itemW,
                rowH,
                10,
                10,
                10,
                10,
                this._theme.isLightBg ? '#F3EDE0' : '#181E29',
                equipped ? this._theme.accentSecondary : this._theme.panelBorder,
                equipped ? 2.2 : 1.2
            );

            this._addText(
                `${relic.icon} ${relic.name}`,
                x + 10,
                y + 6,
                itemW - 84,
                20,
                13,
                equipped ? this._theme.accentSecondary : this._theme.textPrimary,
                true
            );
            this._addText(relic.desc, x + 10, y + 28, itemW - 20, 54, 11, this._theme.textMuted);

            const btnX = x + itemW - 72;
            if (equipped) {
                this._addText('✓ 装配', btnX, y + 4, 66, 22, 11, this._theme.accentSecondary, true, 'right');
            } else if (unlocked) {
                this._addButton(
                    btnX,
                    y + 5,
                    64,
                    22,
                    '装配',
                    this._theme.nodeAffordableFill,
                    this._theme.nodeAffordableStroke,
                    '#FFFFFF',
                    () => {
                        this._meta.equipRelic(relic.id, totalUp);
                        this._callbacks.onRelicEquipped(relic.id);
                        this._statusText.text = `已切换流派圣物：${relic.name}`;
                        this.redraw();
                    },
                    11
                );
            } else {
                this._addText(`🔒 ${relic.tag}`, btnX - 18, y + 4, 84, 20, 10, this._theme.textMuted, false, 'right');
            }
        });
    }

    private _drawAchievementsTab(cardW: number, _cardH: number): void {
        const g = this._contentLayer.graphics;
        const bonusPct = Math.round((this._meta.achievementBonusMultiplier - 1) * 100);
        const s = this._meta.lifetime;

        // Lifetime stats banner
        g.drawRoundRect(20, 98, cardW - 40, 52, 10, 10, 10, 10, this._theme.isLightBg ? '#F3EDE0' : '#181E29', this._theme.panelBorder, 1.2);
        this._addText(
            `永久成就加成: +${bonusPct}% 全伤害与收益   |   总局数 ${s.totalRuns}   ·   累计击碎 ${formatCompactNumber(s.totalTargetsBroken)}`,
            30,
            103,
            cardW - 60,
            20,
            12,
            this._theme.accentSecondary,
            true
        );
        this._addText(
            `最高连击 COMBO x${s.bestCombo}   ·   单局最高 ${formatCompactNumber(s.bestRunPrimary)}   ·   最高破核 T${s.highestBossCleared}/5   ·   飞升 ${s.totalPrestiges} 次`,
            30,
            125,
            cardW - 60,
            20,
            12,
            this._theme.textMuted
        );

        // 2-column compact achievement grid
        const cols = 2;
        const gap = 8;
        const itemW = (cardW - 40 - gap) / cols;
        const itemH = 46;
        const gridY = 160;

        this._meta.achievements.forEach((ach, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const x = 20 + col * (itemW + gap);
            const y = gridY + row * (itemH + 6);
            if (y + itemH > 505) return;

            const done = this._meta.unlockedAchievements.has(ach.id);
            g.drawRoundRect(
                x,
                y,
                itemW,
                itemH,
                8,
                8,
                8,
                8,
                done ? (this._theme.isLightBg ? '#F7ECCF' : '#1F2C3D') : this._theme.isLightBg ? '#EDE7D8' : '#151B25',
                done ? this._theme.accentSecondary : this._theme.panelBorder,
                done ? 1.6 : 1
            );
            this._addText(
                `${done ? ach.icon : '○'} ${ach.title}`,
                x + 10,
                y + 4,
                itemW - 20,
                19,
                13,
                done ? this._theme.textPrimary : this._theme.textMuted,
                true
            );
            this._addText(ach.desc, x + 10, y + 23, itemW - 20, 18, 11, this._theme.textMuted);
        });
    }

    private _drawSettingsTab(cardW: number, _cardH: number): void {
        const st = this._meta.settings;
        const rows: { label: string; desc: string; value: boolean; toggle: () => void }[] = [
            {
                label: '游戏音效 SFX',
                desc: '击打递增音阶、碎裂、升级与破核拟音',
                value: st.sfxEnabled,
                toggle: () => { st.sfxEnabled = !st.sfxEnabled; },
            },
            {
                label: '自适应氛围 BGM',
                desc: '零资源包程序化动态背景配乐（随连击/Boss 增强）',
                value: st.bgmEnabled,
                toggle: () => { st.bgmEnabled = !st.bgmEnabled; },
            },
            {
                label: '打击微震屏 Screen Shake',
                desc: '暴击、金印/红核爆破与 Boss 破盾震屏反馈',
                value: st.shakeEnabled,
                toggle: () => { st.shakeEnabled = !st.shakeEnabled; },
            },
            {
                label: '低端机飘字精简模式',
                desc: '仅显示暴击与核心跳字，降低低端小游戏机型绘制负载',
                value: st.reducedFloatText,
                toggle: () => { st.reducedFloatText = !st.reducedFloatText; },
            },
        ];

        const g = this._contentLayer.graphics;
        rows.forEach((row, i) => {
            const y = 104 + i * 66;
            g.drawRoundRect(20, y, cardW - 40, 56, 10, 10, 10, 10, this._theme.isLightBg ? '#F3EDE0' : '#181E29', this._theme.panelBorder, 1.2);
            this._addText(row.label, 34, y + 8, cardW - 160, 20, 14, this._theme.textPrimary, true);
            this._addText(row.desc, 34, y + 29, cardW - 160, 18, 11, this._theme.textMuted);
            this._addButton(
                cardW - 114,
                y + 12,
                80,
                32,
                row.value ? '已开启' : '已关闭',
                row.value ? this._theme.nodeAffordableFill : this._theme.isLightBg ? '#D6CEBA' : '#334155',
                row.value ? this._theme.nodeAffordableStroke : this._theme.panelBorder,
                '#FFFFFF',
                () => {
                    row.toggle();
                    this._callbacks.onSettingsChanged();
                    this.redraw();
                },
                12
            );
        });

        // Save Export / Import / Reset buttons
        const actY = 392;
        const gap = 10;
        const bw = (cardW - 40 - gap * 2) / 3;
        this._addButton(20, actY, bw, 42, '导出存档码', this._theme.isLightBg ? '#E5DEC9' : '#253042', this._theme.panelBorder, this._theme.textPrimary, () => {
            const code = this._callbacks.onExportSave();
            if (typeof navigator !== 'undefined' && navigator.clipboard) {
                navigator.clipboard.writeText(code).catch(() => {});
            }
            if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
                window.prompt('已生成存档码（可直接复制备份）：', code);
            }
            this._statusText.text = '✓ 存档码已导出/复制';
        });

        this._addButton(20 + bw + gap, actY, bw, 42, '导入存档码', this._theme.isLightBg ? '#E5DEC9' : '#253042', this._theme.panelBorder, this._theme.textPrimary, () => {
            if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
                const input = window.prompt('请粘贴之前导出的存档码：', '');
                if (input) {
                    const ok = this._callbacks.onImportSave(input);
                    this._statusText.text = ok ? '✓ 存档导入成功！' : '✕ 存档码格式无效';
                    this.redraw();
                }
            }
        });

        this._addButton(
            20 + (bw + gap) * 2,
            actY,
            bw,
            42,
            this._resetArmed ? '确认清空存档!' : '重置全部存档',
            this._resetArmed ? '#DC2626' : this._theme.isLightBg ? '#E5DEC9' : '#2D1E26',
            '#EF4444',
            this._resetArmed ? '#FFFFFF' : '#EF4444',
            () => {
                if (!this._resetArmed) {
                    this._resetArmed = true;
                    this._statusText.text = '⚠ 再次点击「确认清空存档」将彻底重置本游戏进度';
                    this.redraw();
                } else {
                    this._resetArmed = false;
                    this._callbacks.onResetSave();
                    this._statusText.text = '已重置存档并重新开始';
                    this.redraw();
                }
            }
        );
    }
}
