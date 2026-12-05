import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import { StageViewport } from '../framework/mvp/StageViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';

type DieElement = 'fire' | 'ice' | 'gold';

interface DieObj {
    id: number;
    elem: DieElement;
    value: number;
    slottedCard: number; // -1 = in bottom tray, 0..2 = slotted on card
    rollAnim: number;
}

interface ActionCard {
    key: 'card_sword' | 'card_book' | 'card_staff';
    name: string;
    x: number;
    y: number;
    socketY: number;
    favElem: DieElement;
    flash: number;
}

interface RelicObj {
    key: string;
    x: number;
    y: number;
    pulse: number;
}

export class DiceMultiplierGameEntry extends BaseGameEntry {
    private _viewport!: StageViewport;
    private _atlas!: TextureAtlasManager;
    private _bgSprite!: Laya.Sprite;
    private _worldLayer!: Laya.Sprite;
    private _vfxLayer!: Laya.Sprite;

    private _cards: ActionCard[] = [];
    private _relics: RelicObj[] = [];
    private _dice: DieObj[] = [];
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    private _time = 0;
    private _shake = 0;
    private _bossStage = 1;
    private _bossHp = 320;
    private _bossMaxHp = 320;
    private _bossHitFlash = 0;
    private _rerolls = 3;

    // Chain-unleash animation state (drives the iconic x128 golden lightning arc!)
    private _chainState: 'idle' | 'playing' = 'idle';
    private _chainTimer = 0;
    private _displayMult = 128;
    private _starburstScale = 1;
    private _arcProgress = 1; // 0..1 golden beam shooting into boss

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this.audio.setProfile('mining');
        this._viewport = new StageViewport(this.root, '#08241C');
        this._atlas = new TextureAtlasManager();

        this._bgSprite = new Laya.Sprite();
        this._viewport.content.addChild(this._bgSprite);

        this._worldLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._worldLayer);

        this._vfxLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._vfxLayer);

        // Exact 5 Top Relic Amulets matching 05_骰子倍率肉鸽.jpg!
        const relicKeys = ['relic_crown', 'relic_hourglass', 'relic_moon', 'relic_flame', 'relic_eye'];
        this._relics = relicKeys.map((key, i) => ({
            key,
            x: 492 + i * 74,
            y: 52,
            pulse: 0,
        }));

        // Exact 3 Center Ornate Action Cards matching 05_骰子倍率肉鸽.jpg!
        this._cards = [
            { key: 'card_sword', name: '烈焰重剑', x: 432, y: 424, socketY: 484, favElem: 'fire', flash: 0 },
            { key: 'card_book', name: '奥术魔典', x: 640, y: 424, socketY: 484, favElem: 'ice', flash: 0 },
            { key: 'card_staff', name: '雷霆权杖', x: 848, y: 424, socketY: 484, favElem: 'gold', flash: 0 },
        ];

        // Start with 3 slotted dice + 3 spare tray dice so opening frame matches concept art 1:1!
        this._dice = [
            { id: 1, elem: 'fire', value: 5, slottedCard: 0, rollAnim: 0 },
            { id: 2, elem: 'ice', value: 4, slottedCard: 1, rollAnim: 0 },
            { id: 3, elem: 'gold', value: 6, slottedCard: 2, rollAnim: 0 },
            { id: 4, elem: 'fire', value: 6, slottedCard: -1, rollAnim: 0 },
            { id: 5, elem: 'ice', value: 5, slottedCard: -1, rollAnim: 0 },
            { id: 6, elem: 'gold', value: 6, slottedCard: -1, rollAnim: 0 },
        ];

        this._bindInput();

        this._atlas
            .preload({
                backdrop: 'assets/textures/backdrop.jpg',
                card_boss: 'assets/textures/card_boss.png',
                card_sword: 'assets/textures/card_sword.png',
                card_book: 'assets/textures/card_book.png',
                card_staff: 'assets/textures/card_staff.png',
                die_fire: 'assets/textures/die_fire.png',
                die_ice: 'assets/textures/die_ice.png',
                die_gold: 'assets/textures/die_gold.png',
                relic_crown: 'assets/textures/relic_crown.png',
                relic_hourglass: 'assets/textures/relic_hourglass.png',
                relic_moon: 'assets/textures/relic_moon.png',
                relic_flame: 'assets/textures/relic_flame.png',
                relic_eye: 'assets/textures/relic_eye.png',
            })
            .then(() => {
                const bg = this._atlas.get('backdrop');
                if (bg) {
                    this._bgSprite.graphics.clear();
                    this._bgSprite.graphics.drawTexture(bg, 0, 0, 1280, 720);
                }
            });

        this.loop.register({ update: (dt: number) => this._update(dt) });
    }

    protected override onStart(): void {
        this._displayMult = this._previewMultiplier();
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onMouseDown);
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
        }
    }

    private readonly _onKeyDown = (e: KeyboardEvent): void => {
        if (e.key === ' ' || e.key === 'Enter') this._unleashChain();
        else if (e.key.toLowerCase() === 'r') this._rerollTray();
    };

    private _trayDice(): DieObj[] {
        return this._dice.filter((d) => d.slottedCard === -1);
    }

    private _dieOnCard(cardIdx: number): DieObj | undefined {
        return this._dice.find((d) => d.slottedCard === cardIdx);
    }

    private _previewMultiplier(): number {
        let mult = 2;
        for (let i = 0; i < 3; i++) {
            const d = this._dieOnCard(i);
            if (!d) continue;
            const elemMatch = d.elem === this._cards[i].favElem;
            mult *= elemMatch ? 4 : 2;
        }
        return mult;
    }

    private _onMouseDown(): void {
        this.audio.unlock();
        if (this._chainState === 'playing') return;
        const p = this._viewport.getPointerVirtual();

        // Click UNLEASH button (or the golden x128 starburst!)
        if (VfxDraw.hitRect(p.x, p.y, 1005, 622, 205, 56) || Math.hypot(p.x - 1108, p.y - 548) < 88) {
            this._unleashChain();
            return;
        }

        // Click REROLL button
        if (VfxDraw.hitRect(p.x, p.y, 70, 622, 195, 56)) {
            this._rerollTray();
            return;
        }

        // Click a Card -> unslot its die back to tray
        for (let i = 0; i < 3; i++) {
            const c = this._cards[i];
            if (VfxDraw.hitRect(p.x, p.y, c.x - 84, c.y - 118, 168, 236)) {
                const d = this._dieOnCard(i);
                if (d) {
                    d.slottedCard = -1;
                    this._displayMult = this._previewMultiplier();
                    this.audio.playUiClick();
                }
                return;
            }
        }

        // Click a Die in the bottom tray -> snap it into the first matching/open card socket!
        const tray = this._trayDice();
        for (let idx = 0; idx < tray.length; idx++) {
            const dx = 640 + (idx - (tray.length - 1) * 0.5) * 98;
            const dy = 636;
            if (Math.hypot(p.x - dx, p.y - dy) < 42) {
                const die = tray[idx];
                // Prefer matching card if empty, else first empty card, else swap card matching elem
                let targetCard = this._cards.findIndex((c, ci) => c.favElem === die.elem && !this._dieOnCard(ci));
                if (targetCard < 0) targetCard = this._cards.findIndex((_, ci) => !this._dieOnCard(ci));
                if (targetCard < 0) targetCard = this._cards.findIndex((c) => c.favElem === die.elem);
                const prev = this._dieOnCard(targetCard);
                if (prev) prev.slottedCard = -1;
                die.slottedCard = targetCard;
                this._cards[targetCard].flash = 1;
                this._displayMult = this._previewMultiplier();
                this.audio.playUpgrade(targetCard + 1);
                VfxDraw.spawnBurst(this._particles, this._cards[targetCard].x, this._cards[targetCard].socketY, 12, '#FDE047', 160, 5, 80);
                return;
            }
        }
    }

    private _rerollTray(): void {
        const elems: DieElement[] = ['fire', 'ice', 'gold'];
        for (const d of this._dice) {
            if (d.slottedCard === -1) {
                d.value = 2 + Math.floor(Math.random() * 5);
                d.elem = elems[Math.floor(Math.random() * elems.length)];
                d.rollAnim = 0.4;
            }
        }
        this._rerolls = Math.max(0, this._rerolls - 1);
        this.audio.playBurst();
    }

    private _unleashChain(): void {
        const slotted = this._dice.filter((d) => d.slottedCard >= 0);
        if (slotted.length === 0) {
            this.audio.playUiError();
            return;
        }
        this._chainState = 'playing';
        this._chainTimer = 0;
        this._arcProgress = 0;
        this.audio.playOverdrive();
    }

    private _update(dt: number): void {
        this._time += dt;
        if (this._bossHitFlash > 0) this._bossHitFlash -= dt * 3;
        if (this._shake > 0.2) {
            this._shake *= Math.pow(0.001, dt);
            this._viewport.setShake((Math.random() - 0.5) * this._shake * 2, (Math.random() - 0.5) * this._shake * 2);
        } else {
            this._viewport.setShake(0, 0);
        }
        for (const c of this._cards) if (c.flash > 0) c.flash -= dt * 3;
        for (const r of this._relics) if (r.pulse > 0) r.pulse -= dt * 2.5;
        for (const d of this._dice) if (d.rollAnim > 0) d.rollAnim -= dt;

        // Sequential card-to-card multiplier chain -> golden comet into Boss!
        if (this._chainState === 'playing') {
            const prev = this._chainTimer;
            this._chainTimer += dt;

            // Step 1, 2, 3: Each card pops & multiplies!
            const stepTimes = [0.15, 0.42, 0.68];
            for (let i = 0; i < 3; i++) {
                if (prev < stepTimes[i] && this._chainTimer >= stepTimes[i]) {
                    this._cards[i].flash = 1;
                    this._relics[i].pulse = 1;
                    this._relics[Math.min(4, i + 2)].pulse = 1;
                    this._starburstScale = 1.45;
                    this._shake = 5 + i * 3;
                    this.audio.playComboMilestone((i + 1) * 20);
                    VfxDraw.spawnBurst(this._particles, this._cards[i].x, this._cards[i].socketY, 16, '#FDE047', 210, 6, 80);
                }
            }

            // Step 4: Golden arc rockets from x128 starburst into Lich King Boss!
            if (this._chainTimer >= 0.8) {
                this._arcProgress = Math.min(1, (this._chainTimer - 0.8) * 2.8);
            }
            if (prev < 1.15 && this._chainTimer >= 1.15) {
                const mult = this._previewMultiplier();
                const sumPips = this._dice.filter((d) => d.slottedCard >= 0).reduce((s, d) => s + d.value, 0);
                const totalDmg = Math.max(24, Math.round(sumPips * mult * 0.25));
                this._displayMult = mult;
                this._bossHp = Math.max(0, this._bossHp - totalDmg);
                this._bossHitFlash = 1;
                this._shake = 16;
                this.audio.playBossBreak();
                VfxDraw.spawnBurst(this._particles, 640, 178, 38, '#FDE047', 340, 8, 120);
                this._floats.push({ x: 640, y: 120, vy: -65, text: `-${totalDmg}!`, color: '#FEF08A', size: 42, life: 1.3, maxLife: 1.3 });

                if (this._bossHp <= 0) {
                    this._bossStage++;
                    this._bossMaxHp = Math.round(320 * (1 + (this._bossStage - 1) * 0.75));
                    this._bossHp = this._bossMaxHp;
                    this.audio.playWaveClear();
                    this._floats.push({ x: 640, y: 240, vy: -30, text: `BOSS 击破! 进入第 ${this._bossStage} 阶`, color: '#38BDF8', size: 30, life: 1.8, maxLife: 1.8 });
                }
            }

            if (this._chainTimer >= 1.55) {
                this._chainState = 'idle';
                // Reroll all dice fresh for next hand
                const elems: DieElement[] = ['fire', 'ice', 'gold'];
                for (const d of this._dice) {
                    d.value = 2 + Math.floor(Math.random() * 5);
                    d.elem = elems[Math.floor(Math.random() * elems.length)];
                    d.rollAnim = 0.35;
                }
                this._rerolls = 3;
                this._displayMult = this._previewMultiplier();
            }
        }

        this._starburstScale += (1 - this._starburstScale) * Math.min(1, dt * 8);
        this._render(dt);
    }

    private _render(dt: number): void {
        const g = this._worldLayer.graphics;
        const vfx = this._vfxLayer.graphics;
        g.clear();
        vfx.clear();

        // 1. Top 5 Gold Relic Amulets + hanging chains
        for (const r of this._relics) {
            g.drawLine(r.x - 10, 0, r.x - 10, r.y - 24, '#D4AF37', 2.5);
            g.drawLine(r.x + 10, 0, r.x + 10, r.y - 24, '#D4AF37', 2.5);
            const sc = 1 + r.pulse * 0.22;
            if (r.pulse > 0.05) VfxDraw.drawGlowCircle(vfx, r.x, r.y, 44, '#FDE047', r.pulse * 0.65);
            VfxDraw.drawSpriteFit(g, this._atlas, r.key, r.x, r.y, 70 * sc, 70 * sc);
        }

        // 2. Lich King Boss Card + Crimson HP Bar (exact center-top position!)
        const bossShakeX = this._bossHitFlash > 0 ? Math.sin(this._time * 60) * 8 * this._bossHitFlash : 0;
        VfxDraw.drawSpriteFit(g, this._atlas, 'card_boss', 640 + bossShakeX, 178, 152, 172, 0, 1, false, this._bossHitFlash > 0.3 ? '#FFF7AA' : null);
        VfxDraw.drawHpBar(g, 640, 276, 152, 14, this._bossHp / this._bossMaxHp, '#EF4444', '#1A1118', '#D4AF37');
        VfxDraw.drawText(vfx, `STAGE ${this._bossStage} · HP ${this._bossHp}/${this._bossMaxHp}`, 640, 290, '800 14px system-ui', '#FEF3C7', '#061510', 3, 'center');

        // 3. 3 Ornate Action Cards + Slotted 3D Dice
        for (let i = 0; i < 3; i++) {
            const c = this._cards[i];
            const lift = c.flash * 10;
            if (c.flash > 0.05) VfxDraw.drawGlowCircle(vfx, c.x, c.y, 118, '#FDE047', c.flash * 0.5);
            VfxDraw.drawSpriteFit(g, this._atlas, c.key, c.x, c.y - lift, 176, 232);
            const die = this._dieOnCard(i);
            if (die) {
                const dKey = die.elem === 'fire' ? 'die_fire' : die.elem === 'ice' ? 'die_ice' : 'die_gold';
                const spin = die.rollAnim > 0 ? die.rollAnim * 14 : 0;
                VfxDraw.drawSpriteFit(g, this._atlas, dKey, c.x, c.socketY - lift, 74, 74, spin);
                VfxDraw.drawText(vfx, `${die.value}`, c.x + 28, c.socketY + 14 - lift, '900 18px system-ui', '#FFFFFF', '#0A0D14', 3.5, 'center');
            }
        }

        // 4. Crackling Golden Lightning Chain across all 3 Cards (EXACT signature VFX of 05_骰子倍率肉鸽.jpg!)
        const slottedCount = this._dice.filter((d) => d.slottedCard >= 0).length;
        if (slottedCount >= 2) {
            const seed = Math.floor(this._time * 16);
            VfxDraw.drawLightning(vfx, 432, 484, 640, 484, '#F59E0B', '#FEF9C3', 9, 16, seed, 4.5);
            if (slottedCount >= 3) {
                VfxDraw.drawLightning(vfx, 640, 484, 848, 484, '#F59E0B', '#FEF9C3', 9, 16, seed + 5, 4.5);
            }
        }

        // 5. Sweeping Golden Energy Comet Arc from x128 Starburst -> Boss Card!
        {
            const p0x = 1108, p0y = 540;
            const cpx = 1040, cpy = 195;
            const p1x = 716, p1y = 186;
            const steps = 24;
            const maxStep = Math.max(2, Math.floor(steps * this._arcProgress));
            const pts: number[] = [];
            for (let i = 0; i <= maxStep; i++) {
                const t = i / steps;
                const inv = 1 - t;
                const x = inv * inv * p0x + 2 * inv * t * cpx + t * t * p1x;
                const y = inv * inv * p0y + 2 * inv * t * cpy + t * t * p1y;
                pts.push(x, y);
            }
            VfxDraw.withAlpha(vfx, 0.35, () => {
                vfx.drawLines(0, 0, pts, '#F59E0B', 20);
            });
            VfxDraw.withAlpha(vfx, 0.92, () => {
                vfx.drawLines(0, 0, pts, '#FEF08A', 7);
            });
        }

        // 6. Iconic Jagged Golden `x128` Starburst Badge on Right (EXACT concept art focal point!)
        {
            const sx = 1108, sy = 550;
            const spikes = 14;
            const outerR = 86 * this._starburstScale * (1 + Math.sin(this._time * 5) * 0.04);
            const innerR = 46 * this._starburstScale;
            const poly: number[] = [];
            for (let i = 0; i < spikes * 2; i++) {
                const a = (Math.PI * i) / spikes + this._time * 0.25;
                const r = i % 2 === 0 ? outerR : innerR;
                poly.push(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
            }
            VfxDraw.drawGlowCircle(vfx, sx, sy, outerR * 1.15, '#F59E0B', 0.4);
            vfx.drawPoly(0, 0, poly, '#1C160C', '#FDE047', 4.5);
            VfxDraw.drawText(
                vfx,
                `x${this._displayMult}`,
                sx,
                sy - 20,
                '900 38px system-ui',
                '#FEF08A',
                '#451A03',
                5,
                'center'
            );
        }

        // 7. Bottom Wooden Emerald-Felt Dice Tray with Spare 3D Dice
        const tray = this._trayDice();
        for (let idx = 0; idx < tray.length; idx++) {
            const d = tray[idx];
            const dx = 640 + (idx - (tray.length - 1) * 0.5) * 98;
            const dy = 640 + Math.sin(this._time * 3 + idx) * 2;
            const dKey = d.elem === 'fire' ? 'die_fire' : d.elem === 'ice' ? 'die_ice' : 'die_gold';
            const spin = d.rollAnim > 0 ? d.rollAnim * 16 : 0;
            VfxDraw.drawSpriteFit(g, this._atlas, dKey, dx, dy, 84, 84, spin);
            VfxDraw.drawText(vfx, `${d.value}`, dx + 28, dy + 16, '900 18px system-ui', '#FFFFFF', '#0A0D14', 3.5, 'center');
        }

        // 8. Ornate Casino Action Buttons
        VfxDraw.drawButton(vfx, 70, 622, 195, 56, `🎲 重掷骰子 (${this._rerolls})`, '#14532D', '#D4AF37', '#FEF08A', 18);
        VfxDraw.drawButton(vfx, 1005, 622, 205, 56, '⚡ 引爆核爆! (Space)', '#991B1B', '#FDE047', '#FEF08A', 18);
        VfxDraw.drawText(vfx, '点击下方骰子嵌入同色卡牌 · 触发元素共鸣倍率翻倍!', 640, 562, '800 15px system-ui', '#D1FAE5', '#061A13', 3, 'center');

        VfxDraw.updateAndDrawParticles(vfx, this._particles, dt);
        VfxDraw.updateAndDrawFloats(vfx, this._floats, dt);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onMouseDown);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
        }
        this._viewport.dispose();
        this._atlas.clear();
    }
}
