import { BaseView } from '../../framework/oop/BaseView';
import { PlatformManager } from '../../framework/platform/PlatformManager';
import { AudioManager } from '../../framework/resource/AudioManager';
import { TactileButton } from '../../framework/ui/TactileButton';
import { ActiveSkillUiState } from '../models/GameplayDepthTypes';
import {
    formatCompactNumber,
    IncrementalTheme,
    ResourceBag,
} from '../models/IncrementalTypes';
import { drawVectorIcon } from './VectorIconHelper';

export interface HudSnapshot {
    resources: ResourceBag;
    unitBadgeLabel: string;
    timeRemaining: number;
    timeMax: number;
    combo: number;
    comboDecayRatio: number;
    stageLabel: string;
    bossActive: boolean;
    bossName: string;
    bossHp: number;
    bossMaxHp: number;
    bossShieldRatio: number;
    overdriveReady: boolean;
    overdriveActive: boolean;
    overdriveRatio: number;
    focusActive: boolean;
    focusCharge: number;
    skills: ActiveSkillUiState[];
    zoneLabel: string;
    bountyLabel: string;
    inResonanceZone: boolean;
    activeBuffs: string[];
    showTouchHint: boolean;
}

export interface HudCallbacks {
    onOpenStarMap: () => void;
    onOpenMetaDrawer: () => void;
    onTriggerSkill: (slotIndex: number) => void;
    onTriggerSecondary: () => void;
    onTriggerOverdrive: () => void;
    onToggleMode: () => void;
    onToggleMute: () => void;
}

export class HudView extends BaseView {
    private readonly _theme: IncrementalTheme;
    private readonly _platform: PlatformManager;
    private readonly _audio: AudioManager;
    private readonly _callbacks: HudCallbacks;

    private readonly _flashLayer = new Laya.Sprite();
    private readonly _canvas = new Laya.Sprite();
    private readonly _res1Text = new Laya.Text();
    private readonly _res2Text = new Laya.Text();
    private readonly _res3Text = new Laya.Text();
    private readonly _timerText = new Laya.Text();
    private readonly _stageText = new Laya.Text();
    private readonly _comboHolder = new Laya.Sprite();
    private readonly _comboText = new Laya.Text();
    private readonly _bossLabel = new Laya.Text();
    private readonly _bossHint = new Laya.Text();
    private readonly _buffText = new Laya.Text();
    private readonly _touchHintText = new Laya.Text();
    private readonly _milestoneText = new Laya.Text();

    private readonly _btnStar: TactileButton;
    private readonly _btnMeta: TactileButton;
    private readonly _btnMode: TactileButton;
    private readonly _btnMute: TactileButton;
    private readonly _btnSkill1: TactileButton;
    private readonly _btnSkill2: TactileButton;
    private readonly _btnSkill3: TactileButton;
    private readonly _btnSecondary: TactileButton;
    private readonly _btnOverdrive: TactileButton;
    private readonly _bountyText = new Laya.Text();

    private _w = 1280;
    private _h = 720;
    private _lastSnap: HudSnapshot | null = null;

    // Juice state
    private _dispRes1 = 0;
    private _dispRes2 = 0;
    private _dispRes3 = 0;
    private _lastCombo = 0;
    private _comboPop = 0;
    private _flashAlpha = 0;
    private _flashColor = '#FFFFFF';
    private _milestoneTimer = 0;
    private _pulseTime = 0;

    constructor(
        theme: IncrementalTheme,
        platform: PlatformManager,
        audio: AudioManager,
        callbacks: HudCallbacks
    ) {
        super('HudView');
        this._theme = theme;
        this._platform = platform;
        this._audio = audio;
        this._callbacks = callbacks;

        this.root.mouseThrough = true;
        this._flashLayer.mouseEnabled = false;
        this._canvas.mouseEnabled = false;
        this._comboHolder.mouseEnabled = false;

        this.root.addChild(this._flashLayer);
        this.root.addChild(this._canvas);
        this.root.addChild(this._comboHolder);

        this._setupText(this._res1Text, 21, true, theme.textPrimary, 'left');
        this._setupText(this._res2Text, 18, true, theme.textPrimary, 'left');
        this._setupText(this._res3Text, 17, true, theme.textMuted, 'left');
        this._setupText(this._timerText, 18, true, theme.textPrimary, 'left');
        this._setupText(this._stageText, 12, true, theme.textMuted, 'center');
        this._setupText(this._comboText, 16, true, theme.comboText, 'center');
        this._setupText(this._bossLabel, 14, true, theme.textPrimary, 'center');
        this._setupText(this._bossHint, 12, true, theme.accentColor, 'center');
        this._setupText(this._buffText, 12, true, theme.textMuted, 'center');
        this._setupText(this._touchHintText, 13, false, theme.textMuted, 'center');
        this._setupText(this._milestoneText, 28, true, theme.accentColor, 'center');
        this._touchHintText.text = '左键点击/划屏主动斩击 · 右键/Shift 闪避弹反/完美泄压 · Q/E/R 战术技';
        this._milestoneText.visible = false;
        this._milestoneText.stroke = 3;
        this._milestoneText.strokeColor = theme.isLightBg ? '#FFFFFF' : '#090D16';

        this.root.addChild(this._res1Text);
        this.root.addChild(this._res2Text);
        this.root.addChild(this._res3Text);
        this.root.addChild(this._timerText);
        this.root.addChild(this._stageText);
        this._comboHolder.addChild(this._comboText);
        this.root.addChild(this._bossLabel);
        this.root.addChild(this._bossHint);
        this.root.addChild(this._buffText);
        this.root.addChild(this._touchHintText);
        this.root.addChild(this._milestoneText);

        this._btnStar = new TactileButton('星图', () => this._callbacks.onOpenStarMap(), audio);
        this._btnMeta = new TactileButton('⚙', () => this._callbacks.onOpenMetaDrawer(), audio);
        this._btnMode = new TactileButton('IAA', () => this._callbacks.onToggleMode(), audio);
        this._btnMute = new TactileButton('♪', () => this._callbacks.onToggleMute(), audio);
        this._btnSkill1 = new TactileButton('Q', () => this._callbacks.onTriggerSkill(0), audio);
        this._btnSkill2 = new TactileButton('E', () => this._callbacks.onTriggerSkill(1), audio);
        this._btnSkill3 = new TactileButton('R', () => this._callbacks.onTriggerSkill(2), audio);
        this._btnSecondary = new TactileButton('闪反', () => this._callbacks.onTriggerSecondary(), audio);
        this._btnOverdrive = new TactileButton('⚡ 超载', () => this._callbacks.onTriggerOverdrive(), audio);

        this._setupText(this._bountyText, 12, true, theme.accentSecondary, 'left');
        this.root.addChild(this._bountyText);

        this.root.addChild(this._btnStar.node);
        this.root.addChild(this._btnMeta.node);
        this.root.addChild(this._btnMode.node);
        this.root.addChild(this._btnMute.node);
        this.root.addChild(this._btnSkill1.node);
        this.root.addChild(this._btnSkill2.node);
        this.root.addChild(this._btnSkill3.node);
        this.root.addChild(this._btnSecondary.node);
        this.root.addChild(this._btnOverdrive.node);
    }

    private _setupText(
        t: Laya.Text,
        size: number,
        bold: boolean,
        color: string,
        align: 'left' | 'center' | 'right'
    ): void {
        t.font = 'system-ui, -apple-system, PingFang SC, Microsoft YaHei, sans-serif';
        t.fontSize = size;
        t.bold = bold;
        t.color = color;
        t.align = align;
        t.valign = 'middle';
        t.mouseEnabled = false;
    }

    public triggerFlash(color: string, alpha = 0.28): void {
        this._flashColor = color;
        this._flashAlpha = Math.max(this._flashAlpha, alpha);
    }

    public showMilestone(text: string, color?: string): void {
        this._milestoneText.text = text;
        this._milestoneText.color = color ?? this._theme.accentColor;
        this._milestoneText.visible = true;
        this._milestoneTimer = 1.15;
    }

    protected override onResize(width: number, height: number): void {
        this._w = width;
        this._h = height;
        if (this._lastSnap) {
            this.render(this._lastSnap, 0.016);
        }
    }

    public render(snap: HudSnapshot, dt = 0.016): void {
        this._lastSnap = snap;
        this._pulseTime += dt;

        // Smooth rolling resource counters
        const lerp = Math.min(1, dt * 16);
        if (Math.abs(snap.resources.primary - this._dispRes1) > 10000 || this._dispRes1 === 0) {
            this._dispRes1 = snap.resources.primary;
        } else {
            this._dispRes1 += (snap.resources.primary - this._dispRes1) * lerp;
        }
        this._dispRes2 += (snap.resources.secondary - this._dispRes2) * lerp;
        this._dispRes3 += (snap.resources.rare - this._dispRes3) * lerp;

        if (snap.combo > this._lastCombo) {
            this._comboPop = 1;
        }
        this._lastCombo = snap.combo;
        this._comboPop = Math.max(0, this._comboPop - dt * 5.2);

        // Screen flash & urgent vignette
        const fg = this._flashLayer.graphics;
        fg.clear();
        const w = this._w;
        const h = this._h;
        if (this._flashAlpha > 0.005) {
            this._flashLayer.alpha = this._flashAlpha;
            fg.drawRect(0, 0, w, h, this._flashColor);
            this._flashAlpha = Math.max(0, this._flashAlpha - dt * 1.45);
        } else {
            this._flashLayer.alpha = 1;
        }

        const g = this._canvas.graphics;
        g.clear();
        const portrait = h > w * 1.05;
        const topY = portrait ? 24 : 16;

        // Urgent final-6s border glow warning
        const urgent = snap.timeRemaining > 0 && snap.timeRemaining <= 6;
        if (urgent) {
            const pulse = 0.25 + 0.35 * Math.sin(this._pulseTime * 11);
            const borderCol = this._theme.isLightBg
                ? `rgba(224,60,40,${pulse.toFixed(2)})`
                : `rgba(244,63,94,${pulse.toFixed(2)})`;
            g.drawRect(3, 3, w - 6, h - 6, null, borderCol, 6);
        }

        // Top-left resource pill cluster
        const leftX = portrait ? 16 : 22;
        const panelW = portrait ? 168 : 378;
        const panelH = portrait ? 88 : 36;
        g.drawRoundRect(
            leftX - 8,
            topY - 4,
            panelW,
            panelH,
            10,
            10,
            10,
            10,
            this._theme.isLightBg ? 'rgba(251,248,240,0.82)' : 'rgba(15,20,30,0.68)',
            this._theme.panelBorder,
            1
        );

        drawVectorIcon(g, this._theme.resources.primary.shape, leftX + 12, topY + 14, 19, this._theme.resources.primary.color);
        this._res1Text.pos(leftX + 27, topY + 1);
        this._res1Text.size(120, 26);
        this._res1Text.text = formatCompactNumber(Math.round(this._dispRes1));

        const row2X = portrait ? leftX : leftX + 118;
        const row2Y = portrait ? topY + 28 : topY;
        drawVectorIcon(g, this._theme.resources.secondary.shape, row2X + 12, row2Y + 14, 17, this._theme.resources.secondary.color);
        this._res2Text.pos(row2X + 27, row2Y + 2);
        this._res2Text.size(105, 25);
        this._res2Text.text = formatCompactNumber(Math.round(this._dispRes2));

        const row3X = portrait ? leftX : row2X + 104;
        const row3Y = portrait ? topY + 54 : topY;
        drawVectorIcon(g, this._theme.resources.rare.shape, row3X + 12, row3Y + 14, 16, this._theme.resources.rare.color);
        this._res3Text.pos(row3X + 27, row3Y + 2);
        this._res3Text.size(150, 24);
        this._res3Text.text = `${formatCompactNumber(Math.round(this._dispRes3))}  ${snap.unitBadgeLabel}`;

        // Top-center Timer bar
        const barW = Math.max(130, Math.min(portrait ? w * 0.44 : 330, w - 480));
        const barH = 11;
        const barX = (w - barW) * 0.5;
        const barY = topY + 9;
        const ratio = Math.max(0, Math.min(1, snap.timeRemaining / Math.max(1, snap.timeMax)));

        g.drawRoundRect(barX, barY, barW, barH, 6, 6, 6, 6, this._theme.timerBarBg, this._theme.panelBorder, 1.2);
        if (ratio > 0.005) {
            g.drawRoundRect(
                barX + 1,
                barY + 1,
                Math.max(5, (barW - 2) * ratio),
                barH - 2,
                5,
                5,
                5,
                5,
                urgent ? this._theme.timerUrgentFill : this._theme.timerBarFill
            );
        }

        const secs = Math.ceil(snap.timeRemaining);
        this._timerText.pos(barX + barW + 10, barY - 7);
        this._timerText.size(74, 24);
        this._timerText.color = urgent ? this._theme.timerUrgentFill : this._theme.textPrimary;
        this._timerText.text = `⏱ ${secs}s`;

        this._stageText.pos(barX - 80, barY + 15);
        this._stageText.size(barW + 160, 18);
        this._stageText.text = `${snap.zoneLabel}  ·  ${snap.stageLabel}${snap.inResonanceZone ? '  ·  ✦ 阵域增幅中!' : ''}`;

        // Top-left active Bounty pill right below resources
        if (snap.bountyLabel) {
            this._bountyText.visible = true;
            this._bountyText.pos(leftX, topY + (portrait ? 90 : 38));
            this._bountyText.size(340, 20);
            this._bountyText.text = snap.bountyLabel;
        } else {
            this._bountyText.visible = false;
        }

        // Boss HP bar + strategy hint
        if (snap.bossActive) {
            const bw = Math.min(430, w - 64);
            const bx = (w - bw) * 0.5;
            const by = barY + 40;
            const hpRatio = Math.max(0, Math.min(1, snap.bossHp / Math.max(1, snap.bossMaxHp)));
            g.drawRoundRect(bx, by, bw, 15, 7, 7, 7, 7, this._theme.timerBarBg, this._theme.bossBarFill, 1.6);
            if (hpRatio > 0) {
                g.drawRoundRect(bx + 2, by + 2, (bw - 4) * hpRatio, 11, 5, 5, 5, 5, this._theme.bossBarFill);
            }
            if (snap.bossShieldRatio > 0) {
                g.drawRoundRect(bx + 2, by + 13, (bw - 4) * snap.bossShieldRatio, 3, 2, 2, 2, 2, this._theme.accentSecondary);
            }
            this._bossLabel.visible = true;
            this._bossLabel.pos(bx, by + 18);
            this._bossLabel.size(bw, 20);
            this._bossLabel.text = `${snap.bossName}  ${formatCompactNumber(snap.bossHp)} / ${formatCompactNumber(snap.bossMaxHp)}`;

            this._bossHint.visible = true;
            this._bossHint.pos(bx, by + 37);
            this._bossHint.size(bw, 18);
            this._bossHint.color = snap.bossShieldRatio > 0 ? this._theme.accentColor : this._theme.accentSecondary;
            this._bossHint.text =
                snap.bossShieldRatio > 0
                    ? '⚠ 护盾激活中 · 优先按住集火摧毁外围节点！'
                    : '✦ 护盾已彻底粉碎 · 全力集火破核！';
        } else {
            this._bossLabel.visible = false;
            this._bossHint.visible = false;
        }

        // Elastic Combo pill badge with decay bar
        if (snap.combo >= 3) {
            const cw = 148;
            const ch = 34;
            const cx = w - cw - 18;
            const cy = topY + 54;
            const popScale = 1 + this._comboPop * 0.22;
            const tierBg =
                snap.combo >= 50
                    ? '#F59E0B'
                    : snap.combo >= 25
                    ? '#EC4899'
                    : this._theme.comboBg;

            this._comboHolder.visible = true;
            this._comboHolder.size(cw, ch);
            this._comboHolder.pivot(cw * 0.5, ch * 0.5);
            this._comboHolder.pos(cx + cw * 0.5, cy + ch * 0.5);
            this._comboHolder.scale(popScale, popScale);

            const cg = this._comboHolder.graphics;
            cg.clear();
            cg.drawRoundRect(0, 0, cw, ch, 17, 17, 17, 17, tierBg, '#FFFFFF', snap.combo >= 25 ? 1.8 : 1);
            // Decay bar inside bottom edge
            const decayW = Math.max(0, (cw - 24) * Math.max(0, Math.min(1, snap.comboDecayRatio)));
            cg.drawRoundRect(12, ch - 5, decayW, 2.5, 1, 1, 1, 1, 'rgba(255,255,255,0.85)');

            this._comboText.pos(0, 1);
            this._comboText.size(cw, ch - 6);
            this._comboText.text = `COMBO x${snap.combo}`;
        } else {
            this._comboHolder.visible = false;
        }

        // Center Milestone Callout Banner
        if (this._milestoneTimer > 0) {
            this._milestoneTimer = Math.max(0, this._milestoneTimer - dt);
            const t = 1 - this._milestoneTimer / 1.15;
            const sc = t < 0.16 ? 0.7 + (t / 0.16) * 0.45 : 1.15 - (t - 0.16) * 0.15;
            this._milestoneText.visible = true;
            this._milestoneText.size(460, 42);
            this._milestoneText.pivot(230, 21);
            this._milestoneText.pos(w * 0.5, topY + (snap.bossActive ? 112 : 76) - t * 14);
            this._milestoneText.scale(sc, sc);
            this._milestoneText.alpha = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
            if (this._milestoneTimer <= 0) this._milestoneText.visible = false;
        }

        // Top-right Tactile Controls
        const rightMargin = 16;
        const btnH = 32;
        const muteW = 34;
        const metaW = 34;
        const modeW = 70;
        const starW = 58;
        const muteX = w - rightMargin - muteW;
        const metaX = muteX - 6 - metaW;
        const modeX = metaX - 6 - modeW;
        const starX = modeX - 6 - starW;

        this._btnStar.layout(starX, topY, starW, btnH, '星图', {
            fill: this._theme.panelBg,
            hoverFill: this._theme.isLightBg ? '#EFE7D4' : '#334155',
            stroke: this._theme.panelBorder,
            textColor: this._theme.textPrimary,
            fontSize: 13,
            radius: 8,
        });
        this._btnMeta.layout(metaX, topY, metaW, btnH, '⚙', {
            fill: this._theme.panelBg,
            hoverFill: this._theme.isLightBg ? '#EFE7D4' : '#334155',
            stroke: this._theme.panelBorder,
            textColor: this._theme.textPrimary,
            fontSize: 15,
            radius: 8,
        });
        this._btnMode.layout(
            modeX,
            topY,
            modeW,
            btnH,
            this._platform.isSteamMode ? 'STEAM' : 'IAA',
            {
                fill: this._platform.isSteamMode ? this._theme.accentSecondary : this._theme.panelBg,
                hoverFill: this._platform.isSteamMode ? '#7BF0FA' : this._theme.isLightBg ? '#EFE7D4' : '#334155',
                stroke: this._theme.panelBorder,
                textColor: this._platform.isSteamMode ? '#0F172A' : this._theme.textPrimary,
                fontSize: 13,
                radius: 8,
            }
        );
        this._btnMute.layout(muteX, topY, muteW, btnH, this._audio.muted ? '✕' : '♪', {
            fill: this._theme.panelBg,
            hoverFill: this._theme.isLightBg ? '#EFE7D4' : '#334155',
            stroke: this._theme.panelBorder,
            textColor: this._theme.textPrimary,
            fontSize: 14,
            radius: 8,
        });

        // Bottom Tactical Skill Bar (Q / E / Space) + Focus Charge Bar
        const bottomBaseY = h - (portrait ? 54 : 30);
        if (snap.focusActive || snap.focusCharge > 0.05) {
            const fw = 180;
            const fx = (w - fw) * 0.5;
            const fy = bottomBaseY - 72;
            g.drawRoundRect(fx, fy, fw, 7, 4, 4, 4, 4, this._theme.timerBarBg, this._theme.panelBorder, 1);
            const fillW = Math.max(4, (fw - 2) * Math.min(1, snap.focusCharge));
            g.drawRoundRect(
                fx + 1,
                fy + 1,
                fillW,
                5,
                3,
                3,
                3,
                3,
                snap.focusCharge >= 0.99 ? '#FACC15' : this._theme.accentColor
            );
        }

        const skillBtns = [this._btnSkill1, this._btnSkill2, this._btnSkill3];
        const activeSkillCount = Math.min(3, snap.skills.length);
        const showOd = snap.overdriveReady || snap.overdriveActive;
        const secW = portrait ? 78 : 122;
        const skillW = portrait ? 76 : 118;
        const odW = portrait ? 88 : 132;
        const gap = portrait ? 5 : 8;
        const totalDeckW =
            secW + gap +
            skillW * activeSkillCount +
            gap * Math.max(0, activeSkillCount - 1) +
            (showOd ? odW + gap : 0);
        let curX = (w - totalDeckW) * 0.5;
        const deckY = bottomBaseY - 54;

        // Primary tactical dodge/parry/vent button (also triggered by Right-Click / Shift)
        const secLabel =
            this._theme.gameId === 'ink-sword'
                ? portrait ? '⚔ 弹反' : '⚔ 闪身弹反(右键)'
                : this._theme.gameId === 'core-mining'
                ? portrait ? '🔥 泄压' : '🔥 完美泄压(右键)'
                : portrait ? '⚡ 闪现' : '⚡ 相位闪现(右键)';
        this._btnSecondary.layout(curX, deckY, secW, 40, secLabel, {
            fill: '#D97706',
            hoverFill: '#F59E0B',
            stroke: '#FEF08A',
            textColor: '#FFFFFF',
            fontSize: portrait ? 10 : 11,
            radius: 12,
        });
        curX += secW + gap;

        for (let i = 0; i < 3; i++) {
            const sk = snap.skills[i];
            const btn = skillBtns[i];
            if (sk) {
                btn.visible = true;
                btn.setEnabled(sk.ready);
                const isUlt = i === 2;
                const lbl = sk.ready
                    ? portrait
                        ? `${sk.icon}${sk.name}`
                        : `${sk.icon} ${sk.name} (${sk.keyHint})`
                    : `${sk.icon} ${sk.cooldown.toFixed(1)}s`;
                btn.layout(curX, deckY, skillW, 40, lbl, {
                    fill: sk.ready ? (isUlt ? this._theme.accentColor : this._theme.panelBg) : this._theme.timerBarBg,
                    hoverFill: this._theme.accentSecondary,
                    stroke: sk.ready ? (isUlt ? '#FDE047' : this._theme.accentSecondary) : this._theme.panelBorder,
                    textColor: sk.ready ? (isUlt ? '#FFFFFF' : this._theme.textPrimary) : this._theme.textMuted,
                    fontSize: portrait ? 10 : 12,
                    radius: 12,
                });
                curX += skillW + gap;
            } else {
                btn.visible = false;
            }
        }

        if (showOd) {
            this._btnOverdrive.visible = true;
            const label = snap.overdriveActive
                ? `⚡ 超载 ${Math.ceil(snap.overdriveRatio * 100)}%`
                : '⚡ 超载 (Space)';
            this._btnOverdrive.layout(curX, deckY, odW, 40, label, {
                fill: snap.overdriveActive ? this._theme.accentColor : this._theme.accentSecondary,
                hoverFill: this._theme.accentColor,
                stroke: '#FFFFFF',
                textColor: snap.overdriveActive ? '#FFFFFF' : '#0F172A',
                fontSize: portrait ? 12 : 13,
                radius: 12,
            });
        } else {
            this._btnOverdrive.visible = false;
        }

        if (snap.activeBuffs.length > 0 && !snap.showTouchHint) {
            this._buffText.visible = true;
            this._buffText.pos(w * 0.5 - 260, bottomBaseY + 2);
            this._buffText.size(520, 20);
            this._buffText.text = snap.activeBuffs.join('   ·   ');
        } else {
            this._buffText.visible = false;
        }

        this._touchHintText.visible = snap.showTouchHint;
        if (snap.showTouchHint) {
            const hy = h - (portrait ? 54 : 32);
            g.drawCircle(w * 0.5, hy - 22, 16 + Math.sin(this._pulseTime * 4) * 2, null, this._theme.textMuted, 1.5);
            g.drawCircle(w * 0.5, hy - 22, 4.5, this._theme.accentColor);
            this._touchHintText.pos(w * 0.5 - 210, hy);
            this._touchHintText.size(420, 22);
        }
    }
}
