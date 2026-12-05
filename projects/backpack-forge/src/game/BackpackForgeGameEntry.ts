import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import { StageViewport } from '../framework/mvp/StageViewport';
import { FloatNumber, VfxDraw, VfxParticle } from '../framework/mvp/VfxDraw';
import {
    BackpackModel,
    GRID_COLS,
    GRID_ROWS,
    ITEM_TEMPLATES,
    ItemKind,
    PlacedItem,
} from './models/BackpackModel';

interface BattleEnemy {
    kind: 'slime' | 'skeleton';
    isBoss: boolean;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    burn: number;
    frostTimer: number;
    hitFlash: number;
    atkTimer: number;
}

interface Projectile {
    x: number;
    y: number;
    vx: number;
    vy: number;
    fromPlayer: boolean;
    kind: 'fire' | 'ice' | 'arrow' | 'dagger';
    damage: number;
    applyBurn: boolean;
    applyFrost: boolean;
    life: number;
}

const SAVE_KEY = 'backpack_forge_save_v1';
const GRID_X = 212;
const GRID_Y = 398;
const CELL_W = 70.5;
const CELL_H = 66.5;

export class BackpackForgeGameEntry extends BaseGameEntry {
    private _viewport!: StageViewport;
    private _atlas!: TextureAtlasManager;
    private _bgSprite!: Laya.Sprite;
    private _worldLayer!: Laya.Sprite;
    private _vfxLayer!: Laya.Sprite;

    private readonly _model = new BackpackModel();
    private _enemies: BattleEnemy[] = [];
    private _projs: Projectile[] = [];
    private _particles: VfxParticle[] = [];
    private _floats: FloatNumber[] = [];

    private _phase: 'prep' | 'battle' | 'defeat' = 'battle';
    private _speedMult: 1 | 2 = 1;
    private _time = 0;
    private _shake = 0;
    private _burnTickTimer = 0;
    private _heroShieldFlash = 0;
    private _heroHitFlash = 0;
    private _hoverInfo: { title: string; subtitle: string; lines: string[]; x: number; y: number } | null = null;

    private _dragging: {
        source: 'bag' | 'shop';
        item: PlacedItem;
        shopIdx: number;
        origCol: number;
        origRow: number;
        origRot: number;
    } | null = null;

    constructor(stageRoot: Laya.Sprite, adapter: IPlatformAdapter) {
        super(stageRoot, adapter);
    }

    protected override onInit(): void {
        this.audio.setProfile('guofeng');
        this._viewport = new StageViewport(this.root, '#2C1C12');
        this._atlas = new TextureAtlasManager();

        this._bgSprite = new Laya.Sprite();
        this._viewport.content.addChild(this._bgSprite);

        this._worldLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._worldLayer);

        this._vfxLayer = new Laya.Sprite();
        this._viewport.content.addChild(this._vfxLayer);

        this._model.loadSave(this.platform.getStorage(SAVE_KEY));
        this._model.resetRun();
        this._spawnWave(1);
        this._bindInput();

        this._atlas
            .preload({
                backdrop: 'assets/textures/backdrop.jpg',
                knight: 'assets/textures/knight.png',
                slime: 'assets/textures/slime.png',
                skeleton: 'assets/textures/skeleton.png',
                flame_sword: 'assets/textures/flame_sword.png',
                ice_staff: 'assets/textures/ice_staff.png',
                crossbow: 'assets/textures/crossbow.png',
                gear: 'assets/textures/gear.png',
                potion_green: 'assets/textures/potion_green.png',
                ruby: 'assets/textures/ruby.png',
                buckler: 'assets/textures/buckler.png',
                dagger: 'assets/textures/dagger.png',
                potion_blue: 'assets/textures/potion_blue.png',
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
        this._heroShieldFlash = 0.6;
    }

    private _persistSave(): void {
        this.platform.setStorage(SAVE_KEY, this._model.serializeSave());
    }

    private _spawnWave(wave: number): void {
        const sc = 1 + (wave - 1) * 0.45;
        const isBossWave = wave % 3 === 0;
        if (isBossWave) {
            this._enemies = [
                { kind: 'slime', isBoss: true, x: 875, y: 235, hp: Math.round(230 * sc), maxHp: Math.round(230 * sc), burn: 0, frostTimer: 0, hitFlash: 0, atkTimer: 1.5 },
                { kind: 'skeleton', isBoss: false, x: 1055, y: 185, hp: Math.round(98 * sc), maxHp: Math.round(98 * sc), burn: 0, frostTimer: 0, hitFlash: 0, atkTimer: 1.2 },
                { kind: 'skeleton', isBoss: false, x: 1145, y: 230, hp: Math.round(98 * sc), maxHp: Math.round(98 * sc), burn: 0, frostTimer: 0, hitFlash: 0, atkTimer: 1.7 },
            ];
        } else {
            this._enemies = [
                { kind: 'slime', isBoss: false, x: 825, y: 245, hp: Math.round(58 * sc), maxHp: Math.round(58 * sc), burn: 0, frostTimer: 0, hitFlash: 0, atkTimer: 1.5 },
                { kind: 'slime', isBoss: false, x: 912, y: 222, hp: Math.round(64 * sc), maxHp: Math.round(64 * sc), burn: 0, frostTimer: 0, hitFlash: 0, atkTimer: 2.0 },
                { kind: 'slime', isBoss: false, x: 970, y: 274, hp: Math.round(70 * sc), maxHp: Math.round(70 * sc), burn: 0, frostTimer: 0, hitFlash: 0, atkTimer: 2.3 },
                { kind: 'skeleton', isBoss: false, x: 1030, y: 180, hp: Math.round(80 * sc), maxHp: Math.round(80 * sc), burn: 0, frostTimer: 0, hitFlash: 0, atkTimer: 1.3 },
                { kind: 'skeleton', isBoss: false, x: 1138, y: 224, hp: Math.round(90 * sc), maxHp: Math.round(90 * sc), burn: 0, frostTimer: 0, hitFlash: 0, atkTimer: 1.7 },
            ];
        }
    }

    private _itemCenter(it: PlacedItem): { x: number; y: number } {
        const cells = this._model.getCells(it.kind, it.col, it.row, it.rot);
        let sx = 0, sy = 0;
        for (const [c, r] of cells) {
            sx += GRID_X + (c + 0.5) * CELL_W;
            sy += GRID_Y + (r + 0.5) * CELL_H;
        }
        return { x: sx / cells.length, y: sy / cells.length };
    }

    private _bindInput(): void {
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMouseMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onMouseDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onMouseUp);
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('contextmenu', this._onContextMenu);
        }
    }

    private readonly _onKeyDown = (e: KeyboardEvent): void => {
        if (this._phase === 'defeat') {
            if (e.key.toLowerCase() === 'r' || e.key === ' ') this._restartRun();
            return;
        }
        if ((e.key === 'r' || e.key === 'R') && this._dragging) {
            this._dragging.item.rot = (this._dragging.item.rot + 1) & 3;
            this.audio.playUiClick();
        } else if (e.key === ' ') {
            this._phase = this._phase === 'battle' ? 'prep' : 'battle';
            this.audio.playUiClick();
        }
    };

    private readonly _onContextMenu = (e: MouseEvent): void => {
        if (this._dragging) {
            e.preventDefault();
            this._dragging.item.rot = (this._dragging.item.rot + 1) & 3;
            this.audio.playUiClick();
        }
    };

    private _onMouseMove(): void {
        const p = this._viewport.getPointerVirtual();
        if (this._dragging || this._phase === 'defeat') {
            this._hoverInfo = null;
            return;
        }
        // Check hovering backpack item
        const col = Math.floor((p.x - GRID_X) / CELL_W);
        const row = Math.floor((p.y - GRID_Y) / CELL_H);
        if (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) {
            const it = this._model.itemAtCell(col, row);
            if (it) {
                const tpl = ITEM_TEMPLATES[it.kind];
                const eff = this._model.getItemEffectivePower(it);
                const lines: string[] = [];
                if (eff.damage > 0) lines.push(`⚔️ 伤害 ${eff.damage}  ·  冷却 ${(tpl.cooldown / eff.haste).toFixed(2)}s`);
                if (eff.shield > 0) lines.push(`🛡 护盾 +${eff.shield}  ·  冷却 ${(tpl.cooldown / eff.haste).toFixed(2)}s`);
                if (eff.heal > 0) lines.push(`💚 治疗 +${eff.heal}  ·  冷却 ${(tpl.cooldown / eff.haste).toFixed(2)}s`);
                if (tpl.isBooster) lines.push(`★ 羁绊增幅器：强化周围所有相连装备`);
                if (it.fusionTag) lines.push(`✨ 已激活秘技：${it.fusionTag}`);
                lines.push(tpl.desc);
                this._hoverInfo = {
                    title: `${tpl.name}  Lv.${it.level} ${'★'.repeat(Math.min(4, it.stars))}`,
                    subtitle: it.level < 3 ? '拖到同名同级装备可【合卡升星】!' : '已达传说满星 Lv.3!',
                    lines,
                    x: Math.min(820, Math.max(180, p.x + 18)),
                    y: Math.max(80, p.y - 145),
                };
                return;
            }
        }
        // Check hovering Shop item
        const shopCenters = [966, 1072, 1178];
        for (let i = 0; i < 3; i++) {
            const slot = this._model.shop[i];
            if (!slot || slot.sold) continue;
            if (VfxDraw.hitRect(p.x, p.y, shopCenters[i] - 46, 466, 92, 148)) {
                const tpl = ITEM_TEMPLATES[slot.kind];
                this._hoverInfo = {
                    title: `${tpl.name}  (${slot.cost}G)`,
                    subtitle: '拖入背包格子购买 · 或直接拖到同名装备合卡升星!',
                    lines: [tpl.desc],
                    x: 840,
                    y: 255,
                };
                return;
            }
        }
        this._hoverInfo = null;
    }

    private _onMouseDown(): void {
        this.audio.unlock();
        const p = this._viewport.getPointerVirtual();

        if (this._phase === 'defeat') {
            if (this.platform.isIaaMode && VfxDraw.hitRect(p.x, p.y, 380, 440, 240, 56)) {
                this.platform.requestRewardAd('boss_continue').then((ok) => {
                    if (ok) {
                        this._model.heroHp = this._model.heroMaxHp;
                        this._model.heroShield = 40;
                        this._phase = 'prep';
                        this.audio.playWaveClear();
                    }
                });
                return;
            }
            if (VfxDraw.hitRect(p.x, p.y, this.platform.isIaaMode ? 660 : 520, 440, 240, 56)) {
                this._restartRun();
            }
            return;
        }

        // Control buttons above Shop
        if (VfxDraw.hitRect(p.x, p.y, 880, 358, 138, 42)) {
            this._phase = this._phase === 'battle' ? 'prep' : 'battle';
            this.audio.playUiClick();
            return;
        }
        if (VfxDraw.hitRect(p.x, p.y, 1026, 358, 72, 42)) {
            this._speedMult = this._speedMult === 1 ? 2 : 1;
            this.audio.playUiClick();
            return;
        }
        if (VfxDraw.hitRect(p.x, p.y, 1106, 358, 148, 42)) {
            if (this._model.rerollShop(false)) {
                this.audio.playUiClick();
            } else {
                this.audio.playUiError();
                this._floats.push({ x: 1180, y: 345, vy: -40, text: '金币不足 2G', color: '#FCA5A5', size: 18, life: 0.8, maxLife: 0.8 });
            }
            return;
        }

        // Shop slot Lock toggles (small padlock button at top-right of each shop card)
        const shopCenters = [966, 1072, 1178];
        for (let i = 0; i < 3; i++) {
            if (VfxDraw.hitRect(p.x, p.y, shopCenters[i] + 18, 464, 28, 28)) {
                this._model.toggleLockShop(i);
                this.audio.playUiClick();
                return;
            }
        }

        // Pick up a backpack item
        const col = Math.floor((p.x - GRID_X) / CELL_W);
        const row = Math.floor((p.y - GRID_Y) / CELL_H);
        if (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) {
            const hit = this._model.itemAtCell(col, row);
            if (hit) {
                this._dragging = {
                    source: 'bag',
                    item: hit,
                    shopIdx: -1,
                    origCol: hit.col,
                    origRow: hit.row,
                    origRot: hit.rot,
                };
                this.audio.playUiClick();
                return;
            }
        }

        // Pick up a Shop item
        for (let i = 0; i < 3; i++) {
            const slot = this._model.shop[i];
            if (!slot || slot.sold) continue;
            if (VfxDraw.hitRect(p.x, p.y, shopCenters[i] - 46, 466, 92, 148)) {
                if (this._model.gold < slot.cost) {
                    this.audio.playUiError();
                    this._floats.push({ x: shopCenters[i], y: 455, vy: -40, text: '金币不足!', color: '#F87171', size: 20, life: 0.8, maxLife: 0.8 });
                    return;
                }
                const tempItem: PlacedItem = {
                    uid: -999,
                    kind: slot.kind,
                    level: 1,
                    col: 0,
                    row: 0,
                    rot: 0,
                    cdTimer: 0.3,
                    stars: 0,
                    fusionTag: null,
                    pulse: 0,
                };
                this._dragging = {
                    source: 'shop',
                    item: tempItem,
                    shopIdx: i,
                    origCol: -1,
                    origRow: -1,
                    origRot: 0,
                };
                this.audio.playUiClick();
                return;
            }
        }
    }

    private _onMouseUp(): void {
        if (!this._dragging) return;
        const p = this._viewport.getPointerVirtual();
        const d = this._dragging;
        this._dragging = null;

        // Check dropping a backpack item onto SELL ZONE (right of backpack, x: 705..860, y: 540..665)
        if (d.source === 'bag' && VfxDraw.hitRect(p.x, p.y, 705, 530, 165, 145)) {
            const refund = this._model.sellItem(d.item.uid);
            this.audio.playPickup(4);
            this._floats.push({ x: 785, y: 560, vy: -50, text: `出售 +${refund}G`, color: '#FDE047', size: 24, life: 1.0, maxLife: 1.0 });
            return;
        }

        const col = Math.floor((p.x - GRID_X) / CELL_W);
        const row = Math.floor((p.y - GRID_Y) / CELL_H);

        // 1. Try MERGING onto an identical-kind, same-level item!
        if (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) {
            const mergeTarget = this._model.findMergeTarget(
                d.item.kind,
                d.item.level,
                col,
                row,
                d.source === 'bag' ? d.item.uid : -1
            );
            if (mergeTarget) {
                if (d.source === 'shop') {
                    const slot = this._model.shop[d.shopIdx];
                    this._model.gold -= slot.cost;
                    slot.sold = true;
                    this._model.mergeInto(mergeTarget, -1);
                } else {
                    this._model.mergeInto(mergeTarget, d.item.uid);
                }
                const cPos = this._itemCenter(mergeTarget);
                this._shake = 8;
                this.audio.playMythicDraft();
                VfxDraw.spawnBurst(this._particles, cPos.x, cPos.y, 26, '#FDE047', 240, 7, 90);
                this._floats.push({
                    x: cPos.x,
                    y: cPos.y - 35,
                    vy: -55,
                    text: `✨ 合卡升星 Lv.${mergeTarget.level}!`,
                    color: '#FEF08A',
                    size: 26,
                    life: 1.2,
                    maxLife: 1.2,
                });
                this._persistSave();
                return;
            }
        }

        // 2. Normal placement into grid
        if (this._model.canPlace(d.item.kind, col, row, d.item.rot, d.source === 'bag' ? d.item.uid : -1)) {
            if (d.source === 'shop') {
                const slot = this._model.shop[d.shopIdx];
                const created = this._model.addPurchasedItem(d.item.kind, col, row, d.item.rot, slot.cost);
                if (created) {
                    slot.sold = true;
                    this.audio.playUpgrade(2);
                    VfxDraw.spawnBurst(this._particles, GRID_X + (col + 0.5) * CELL_W, GRID_Y + (row + 0.5) * CELL_H, 16, '#FDE047', 170, 5, 80);
                }
            } else {
                d.item.col = col;
                d.item.row = row;
                this._model.recalcSynergies();
                this.audio.playPickup(2);
            }
        } else {
            if (d.source === 'bag') {
                d.item.col = d.origCol;
                d.item.row = d.origRow;
                d.item.rot = d.origRot;
            }
            this.audio.playUiError();
        }
    }

    private _restartRun(): void {
        this._model.resetRun();
        this._projs = [];
        this._spawnWave(1);
        this._phase = 'prep';
        this.audio.playWaveClear();
    }

    private _update(dt: number): void {
        this._time += dt;
        if (this._heroShieldFlash > 0) this._heroShieldFlash -= dt * 2.5;
        if (this._heroHitFlash > 0) this._heroHitFlash -= dt * 3;
        if (this._shake > 0.2) {
            this._shake *= Math.pow(0.001, dt);
            this._viewport.setShake((Math.random() - 0.5) * this._shake * 2, (Math.random() - 0.5) * this._shake * 2);
        } else {
            this._viewport.setShake(0, 0);
        }

        for (const it of this._model.items) if (it.pulse > 0) it.pulse -= dt * 3.5;
        for (const e of this._enemies) {
            if (e.hitFlash > 0) e.hitFlash -= dt * 4;
            if (e.frostTimer > 0) e.frostTimer -= dt;
        }

        const simDt = dt * this._speedMult;
        if (this._phase === 'battle') {
            this._stepBattle(simDt);
        }
        this._render(dt);
    }

    private _stepBattle(dt: number): void {
        const alive = this._enemies.filter((e) => e.hp > 0);
        if (alive.length === 0) return;

        // Burn DoT tick every 0.75s
        this._burnTickTimer += dt;
        if (this._burnTickTimer >= 0.75) {
            this._burnTickTimer = 0;
            for (const e of alive) {
                if (e.burn > 0) {
                    e.hp = Math.max(0, e.hp - e.burn);
                    e.hitFlash = 0.6;
                    this._floats.push({ x: e.x, y: e.y - 36, vy: -45, text: `🔥-${e.burn}`, color: '#FB923C', size: 19, life: 0.7, maxLife: 0.7 });
                    e.burn = Math.max(0, e.burn - 2);
                }
            }
            this._checkWaveClear();
        }

        // Trigger Backpack Items on cooldown!
        for (const it of this._model.items) {
            const tpl = ITEM_TEMPLATES[it.kind];
            if (tpl.cooldown <= 0) continue;
            const eff = this._model.getItemEffectivePower(it);
            it.cdTimer -= dt * eff.haste;
            if (it.cdTimer <= 0) {
                it.cdTimer = tpl.cooldown;
                it.pulse = 1;
                this._triggerItemAction(it, eff, alive);
            }
        }

        // Enemy attacks (slowed by Frost!)
        for (const e of alive) {
            const slowMult = e.frostTimer > 0 ? 0.62 : 1;
            e.atkTimer -= dt * slowMult;
            if (e.atkTimer <= 0) {
                e.atkTimer = e.kind === 'skeleton' ? 2.0 : e.isBoss ? 1.8 : 2.5;
                const dmg = Math.round((e.isBoss ? 13 : e.kind === 'skeleton' ? 7 : 5) * (1 + (this._model.wave - 1) * 0.18));
                if (e.kind === 'skeleton') {
                    this._projs.push({
                        x: e.x - 40,
                        y: e.y - 10,
                        vx: -530,
                        vy: -42,
                        fromPlayer: false,
                        kind: 'arrow',
                        damage: dmg,
                        applyBurn: false,
                        applyFrost: false,
                        life: 1.5,
                    });
                } else {
                    this._damageHero(dmg);
                }
            }
        }

        // Update Projectiles
        for (let i = this._projs.length - 1; i >= 0; i--) {
            const pr = this._projs[i];
            pr.life -= dt;
            pr.x += pr.vx * dt;
            pr.y += pr.vy * dt;
            if (pr.kind === 'arrow') pr.vy += 120 * dt;

            if (pr.fromPlayer) {
                const hit = this._enemies.find((e) => e.hp > 0 && Math.hypot(e.x - pr.x, e.y - pr.y) < (e.isBoss ? 78 : 56));
                if (hit) {
                    hit.hp = Math.max(0, hit.hp - pr.damage);
                    hit.hitFlash = 1;
                    if (pr.applyBurn) hit.burn += 6;
                    if (pr.applyFrost) hit.frostTimer = 2.6;
                    this.audio.playHit(3, pr.kind === 'fire');
                    VfxDraw.spawnBurst(this._particles, pr.x, pr.y, 10, pr.kind === 'fire' ? '#FB923C' : pr.kind === 'ice' ? '#38BDF8' : '#FDE047', 170, 5, 110);
                    this._floats.push({
                        x: hit.x + (Math.random() - 0.5) * 24,
                        y: hit.y - 48,
                        vy: -52,
                        text: `-${pr.damage}${pr.applyBurn ? '🔥' : pr.applyFrost ? '❄️' : ''}`,
                        color: pr.kind === 'ice' ? '#67E8F9' : '#FB923C',
                        size: 24,
                        life: 0.85,
                        maxLife: 0.85,
                    });
                    this._projs.splice(i, 1);
                    this._checkWaveClear();
                    continue;
                }
            } else if (pr.x <= 365) {
                this._damageHero(pr.damage);
                this._projs.splice(i, 1);
                continue;
            }
            if (pr.life <= 0 || pr.x > 1300 || pr.x < 100) this._projs.splice(i, 1);
        }
    }

    private _triggerItemAction(
        it: PlacedItem,
        eff: { damage: number; shield: number; heal: number },
        alive: BattleEnemy[]
    ): void {
        if (eff.damage > 0) {
            const shots = it.fusionTag === '⚡机关双射' ? 2 : 1;
            const pKind: Projectile['kind'] =
                it.kind === 'flame_sword' ? 'fire' : it.kind === 'ice_staff' ? 'ice' : it.kind === 'dagger' ? 'dagger' : 'arrow';
            for (let s = 0; s < shots; s++) {
                const target = alive[Math.floor(Math.random() * alive.length)];
                if (!target) continue;
                const dx = target.x - 365;
                const dy = target.y - (196 - s * 16);
                const dist = Math.hypot(dx, dy) || 1;
                const spd = pKind === 'fire' ? 630 : 740;
                this._projs.push({
                    x: 365,
                    y: 196 - s * 16,
                    vx: (dx / dist) * spd,
                    vy: (dy / dist) * spd - (pKind === 'arrow' ? 42 : 0),
                    fromPlayer: true,
                    kind: pKind,
                    damage: eff.damage,
                    applyBurn: it.fusionTag === '🔥熔核灼烧',
                    applyFrost: it.fusionTag === '❄️极寒冻结',
                    life: 1.4,
                });
            }
            this.audio.playBurst();
        }
        if (eff.shield > 0) {
            this._model.heroShield = Math.min(120, this._model.heroShield + eff.shield);
            this._heroShieldFlash = 1;
            this._floats.push({ x: 350, y: 150, vy: -42, text: `+${eff.shield} 盾`, color: '#38BDF8', size: 20, life: 0.8, maxLife: 0.8 });
        }
        if (eff.heal > 0) {
            this._model.heroHp = Math.min(this._model.heroMaxHp, this._model.heroHp + eff.heal);
            this._floats.push({ x: 295, y: 135, vy: -42, text: `+${eff.heal} HP`, color: '#4ADE80', size: 22, life: 0.85, maxLife: 0.85 });
        }
    }

    private _damageHero(dmg: number): void {
        let rem = dmg;
        if (this._model.heroShield > 0) {
            const abs = Math.min(this._model.heroShield, rem);
            this._model.heroShield -= abs;
            rem -= abs;
            this._heroShieldFlash = 1;
            this.audio.playParryDeflect();
            VfxDraw.spawnBurst(this._particles, 365, 200, 10, '#67E8F9', 160, 5, 80);
        }
        if (rem > 0) {
            this._model.heroHp = Math.max(0, this._model.heroHp - rem);
            this._heroHitFlash = 1;
            this._shake = 6;
            this.audio.playDamageTaken();
            if (this._model.heroHp <= 0) {
                this._phase = 'defeat';
                this._persistSave();
            }
        }
    }

    private _checkWaveClear(): void {
        if (!this._enemies.every((e) => e.hp <= 0)) return;
        const finishedWave = this._model.wave;
        const { rewardGold, interest } = this._model.onWaveCleared();
        this._persistSave();
        this._projs = [];
        this._phase = 'prep'; // Enter calm Prep Phase so player can shop, rotate & merge!
        this._spawnWave(this._model.wave);
        this.audio.playWaveClear();
        this._floats.push({
            x: 640,
            y: 120,
            vy: -30,
            text: `🏆 第 ${finishedWave} 波胜利! +${rewardGold}G (含利息+${interest}G) · 请整备背包!`,
            color: '#FDE047',
            size: 26,
            life: 2.4,
            maxLife: 2.4,
        });
    }

    private _render(dt: number): void {
        const g = this._worldLayer.graphics;
        const vfx = this._vfxLayer.graphics;
        g.clear();
        vfx.clear();

        // 1. Upper Sunlit Grass Arena: Knight + Cyan Shield + Enemies + Bosses
        const kBob = Math.sin(this._time * 3.8) * 3;
        VfxDraw.drawSpriteFit(g, this._atlas, 'knight', 300, 212 + kBob, 215, 205, 0, 1, false, this._heroHitFlash > 0 ? '#FF9999' : null);
        if (this._model.heroShield > 0 || this._heroShieldFlash > 0) {
            VfxDraw.drawGlowCircle(vfx, 358, 205 + kBob, 56 + this._heroShieldFlash * 16, '#38BDF8', 0.26 + this._heroShieldFlash * 0.4);
        }
        VfxDraw.drawHpBar(g, 315, 78, 126, 14, this._model.heroHp / this._model.heroMaxHp, '#38D44C');
        VfxDraw.drawText(
            vfx,
            `${this._model.heroHp}/${this._model.heroMaxHp}${this._model.heroShield > 0 ? `  🛡${this._model.heroShield}` : ''}`,
            315,
            52,
            '800 15px system-ui',
            '#DCFCE7',
            '#0A0D14',
            3.5,
            'center'
        );

        for (const e of this._enemies) {
            if (e.hp <= 0) continue;
            const bounce = Math.abs(Math.sin(this._time * 4.2 + e.x * 0.02)) * (e.kind === 'slime' ? 8 : 2);
            const scale = e.isBoss ? 1.75 : 1;
            const tint = e.frostTimer > 0 ? '#93C5FD' : e.hitFlash > 0.2 ? '#FFF3B0' : null;
            VfxDraw.drawSpriteFit(
                g,
                this._atlas,
                e.kind,
                e.x,
                e.y - bounce,
                (e.kind === 'slime' ? 102 : 165) * scale,
                (e.kind === 'slime' ? 88 : 170) * scale,
                0,
                1,
                false,
                tint
            );
            VfxDraw.drawHpBar(g, e.x, e.y - (e.kind === 'slime' ? 54 : 96) * scale, e.isBoss ? 140 : 84, 12, e.hp / e.maxHp, e.isBoss ? '#EF4444' : '#38D44C');
            if (e.isBoss) {
                VfxDraw.drawText(vfx, `👑 史莱姆王 Lv.${this._model.wave}`, e.x, e.y - 118, '900 18px system-ui', '#FDE047', '#0A0D14', 4, 'center');
            }
            if (e.burn > 0 || e.frostTimer > 0) {
                VfxDraw.drawText(
                    vfx,
                    `${e.burn > 0 ? `🔥${e.burn} ` : ''}${e.frostTimer > 0 ? '❄️缓速' : ''}`,
                    e.x,
                    e.y - 72 * scale,
                    '800 14px system-ui',
                    '#FEF08A',
                    '#0A0D14',
                    3,
                    'center'
                );
            }
        }

        // 2. Projectiles
        for (const pr of this._projs) {
            const ang = Math.atan2(pr.vy, pr.vx);
            if (pr.kind === 'fire') {
                VfxDraw.drawGlowCircle(vfx, pr.x, pr.y, 26, '#FB923C', 0.85);
                vfx.drawLine(pr.x - Math.cos(ang) * 46, pr.y - Math.sin(ang) * 46, pr.x, pr.y, '#F97316', 10);
                vfx.drawLine(pr.x - Math.cos(ang) * 32, pr.y - Math.sin(ang) * 32, pr.x, pr.y, '#FEF08A', 4);
            } else if (pr.kind === 'ice') {
                vfx.drawLine(pr.x - Math.cos(ang) * 28, pr.y - Math.sin(ang) * 28, pr.x + Math.cos(ang) * 14, pr.y + Math.sin(ang) * 14, '#38BDF8', 7);
                vfx.drawLine(pr.x - Math.cos(ang) * 20, pr.y - Math.sin(ang) * 20, pr.x + Math.cos(ang) * 10, pr.y + Math.sin(ang) * 10, '#FFFFFF', 3);
            } else {
                vfx.drawLine(pr.x - Math.cos(ang) * 24, pr.y - Math.sin(ang) * 24, pr.x + Math.cos(ang) * 14, pr.y + Math.sin(ang) * 14, '#0F172A', 5);
                vfx.drawLine(pr.x - Math.cos(ang) * 22, pr.y - Math.sin(ang) * 22, pr.x + Math.cos(ang) * 12, pr.y + Math.sin(ang) * 12, '#D97706', 2.5);
            }
        }

        // 3. Backpack Golden Synergy Lines & Fusion Stars (1:1 Concept Art Visual!)
        for (const lk of this._model.links) {
            const a = this._model.items.find((i) => i.uid === lk.aUid);
            const b = this._model.items.find((i) => i.uid === lk.bUid);
            if (!a || !b) continue;
            const pa = this._itemCenter(a);
            const pb = this._itemCenter(b);
            const col = lk.isFusion ? '#FB923C' : '#FDE047';
            VfxDraw.withAlpha(vfx, 0.42, () => {
                vfx.drawLine(pa.x, pa.y, pb.x, pb.y, col, lk.isFusion ? 14 : 11);
            });
            VfxDraw.withAlpha(vfx, 0.96, () => {
                vfx.drawLine(pa.x, pa.y, pb.x, pb.y, '#FEF9C3', 4);
            });
            const mx = (pa.x + pb.x) * 0.5;
            const my = (pa.y + pb.y) * 0.5;
            VfxDraw.drawText(vfx, lk.isFusion ? '✦' : '★', mx, my - 11, '900 20px system-ui', lk.isFusion ? '#FB923C' : '#FDE047', '#78350F', 3.5, 'center');
        }

        // 4. Placed Backpack Items + Level Badges
        for (const it of this._model.items) {
            if (this._dragging && this._dragging.source === 'bag' && this._dragging.item.uid === it.uid) continue;
            this._drawPlacedItem(g, vfx, it);
        }

        // 5. Sell Zone (visible clearly when dragging a backpack item, subtle otherwise)
        if (this._dragging && this._dragging.source === 'bag') {
            const refund = Math.max(2, Math.round(ITEM_TEMPLATES[this._dragging.item.kind].cost * this._dragging.item.level * 0.6));
            vfx.drawRect(705, 535, 165, 130, '#451A03', '#FACC15', 3);
            VfxDraw.drawText(vfx, '💰 拖至此出售', 787, 575, '900 18px system-ui', '#FDE047', '#0A0D14', 3.5, 'center');
            VfxDraw.drawText(vfx, `返还 +${refund}G`, 787, 610, '900 20px system-ui', '#4ADE80', '#0A0D14', 3.5, 'center');
        } else {
            VfxDraw.withAlpha(vfx, 0.65, () => {
                vfx.drawRect(712, 570, 150, 88, '#2A1810', '#78350F', 2);
            });
            VfxDraw.drawText(vfx, '🔨 合卡提示', 787, 582, '800 14px system-ui', '#FDE047', '#0A0D14', 3, 'center');
            VfxDraw.drawText(vfx, '同名装备重叠', 787, 606, '700 13px system-ui', '#FEF3C7', '#0A0D14', 2.5, 'center');
            VfxDraw.drawText(vfx, '即可升星 Lv.3', 787, 626, '700 13px system-ui', '#4ADE80', '#0A0D14', 2.5, 'center');
        }

        // 6. Shop Panel Cards + Lock Icons
        const shopCenters = [966, 1072, 1178];
        for (let i = 0; i < 3; i++) {
            const slot = this._model.shop[i];
            const cx = shopCenters[i];
            if (!slot || slot.sold) {
                VfxDraw.drawText(vfx, '已售罄', cx, 526, '800 16px system-ui', '#94A3B8', '#1E1B18', 3, 'center');
                continue;
            }
            VfxDraw.drawSpriteFit(g, this._atlas, slot.kind, cx, 522, 74, 82);
            vfx.drawCircle(cx - 14, 588, 12, '#FACC15', '#78350F', 2.5);
            VfxDraw.drawText(vfx, `${slot.cost}`, cx + 10, 577, '900 20px system-ui', '#FEF08A', '#0A0D14', 3.5, 'center');
            // Lock toggle icon
            VfxDraw.drawText(vfx, slot.locked ? '🔒' : '🔓', cx + 32, 468, '800 16px system-ui', slot.locked ? '#FDE047' : '#94A3B8', '#0A0D14', 2.5, 'center');
        }

        // 7. Drag Preview + Merge Highlight!
        if (this._dragging) {
            const p = this._viewport.getPointerVirtual();
            const col = Math.floor((p.x - GRID_X) / CELL_W);
            const row = Math.floor((p.y - GRID_Y) / CELL_H);
            const mergeTarget =
                col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS
                    ? this._model.findMergeTarget(
                          this._dragging.item.kind,
                          this._dragging.item.level,
                          col,
                          row,
                          this._dragging.source === 'bag' ? this._dragging.item.uid : -1
                      )
                    : null;

            if (mergeTarget) {
                const mc = this._itemCenter(mergeTarget);
                VfxDraw.drawGlowCircle(vfx, mc.x, mc.y, 58, '#FDE047', 0.7);
                VfxDraw.drawText(vfx, `⬆ 松手合卡 Lv.${mergeTarget.level + 1}!`, mc.x, mc.y - 52, '900 18px system-ui', '#FEF08A', '#0A0D14', 4, 'center');
            } else {
                const valid = this._model.canPlace(
                    this._dragging.item.kind,
                    col,
                    row,
                    this._dragging.item.rot,
                    this._dragging.source === 'bag' ? this._dragging.item.uid : -1
                );
                const previewCells = this._model.getCells(this._dragging.item.kind, col, row, this._dragging.item.rot);
                VfxDraw.withAlpha(vfx, 0.38, () => {
                    for (const [c, r] of previewCells) {
                        if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) continue;
                        vfx.drawRect(GRID_X + c * CELL_W + 4, GRID_Y + r * CELL_H + 4, CELL_W - 8, CELL_H - 8, valid ? '#4ADE80' : '#EF4444');
                    }
                });
            }
            VfxDraw.drawSpriteFit(vfx, this._atlas, this._dragging.item.kind, p.x, p.y, 130, 130, this._dragging.item.rot * Math.PI * 0.5, 0.92);
            VfxDraw.drawText(vfx, '按 R / 右键旋转', p.x, p.y - 68, '800 15px system-ui', '#FEF08A', '#0A0D14', 3, 'center');
        }

        // 8. Top Controls & Gold Counter
        VfxDraw.drawButton(
            vfx,
            880,
            358,
            138,
            42,
            this._phase === 'battle' ? '⏸ 暂停整备' : '⚔️ 开战 (Space)',
            this._phase === 'battle' ? '#B45309' : '#15803D',
            '#FDE68A',
            '#FFFFFF',
            15
        );
        VfxDraw.drawButton(vfx, 1026, 358, 72, 42, `${this._speedMult}x`, this._speedMult === 2 ? '#0284C7' : '#475569', '#BAE6FD', '#FFFFFF', 16);
        VfxDraw.drawButton(vfx, 1106, 358, 148, 42, '🎲 刷新 2G', '#5B3A29', '#FDE68A', '#FEF08A', 15);
        VfxDraw.drawText(
            vfx,
            `🪙 ${this._model.gold}G   ·   WAVE ${this._model.wave}  (最高 ${this._model.save.bestWave})`,
            1072,
            652,
            '900 20px system-ui',
            '#FDE047',
            '#1C110A',
            4,
            'center'
        );
        VfxDraw.drawText(
            vfx,
            this._phase === 'prep' ? '🛒 备战阶段：拖拽拼图 / 合卡升星 / 凑★羁绊后点开战!' : '⚔️ 自动战斗中 · 可实时调换装备或点暂停整备',
            425,
            366,
            '800 15px system-ui',
            '#FEF3C7',
            '#1C110A',
            3.5,
            'center'
        );

        // 9. Rich Hover Tooltip Card
        if (this._hoverInfo) {
            const h = this._hoverInfo;
            const boxH = 74 + h.lines.length * 24;
            vfx.drawRect(h.x, h.y, 350, boxH, '#1B120C', '#FACC15', 2.5);
            VfxDraw.drawText(vfx, h.title, h.x + 14, h.y + 10, '900 18px system-ui', '#FDE047', '#0A0D14', 3, 'left');
            VfxDraw.drawText(vfx, h.subtitle, h.x + 14, h.y + 36, '700 13px system-ui', '#86EFAC', '#0A0D14', 2.5, 'left');
            for (let i = 0; i < h.lines.length; i++) {
                VfxDraw.drawText(vfx, h.lines[i], h.x + 14, h.y + 62 + i * 24, '700 14px system-ui', '#FEF3C7', '#0A0D14', 2.5, 'left');
            }
        }

        VfxDraw.updateAndDrawParticles(vfx, this._particles, dt);
        VfxDraw.updateAndDrawFloats(vfx, this._floats, dt);

        if (this._phase === 'defeat') {
            this._renderDefeatModal(vfx);
        }
    }

    private _drawPlacedItem(g: Laya.Graphics, vfx: Laya.Graphics, it: PlacedItem): void {
        const cells = this._model.getCells(it.kind, it.col, it.row, it.rot);
        let minC = Infinity, maxC = -Infinity, minR = Infinity, maxR = -Infinity;
        for (const [c, r] of cells) {
            if (c < minC) minC = c;
            if (c > maxC) maxC = c;
            if (r < minR) minR = r;
            if (r > maxR) maxR = r;
        }
        const x0 = GRID_X + minC * CELL_W;
        const y0 = GRID_Y + minR * CELL_H;
        const w = (maxC - minC + 1) * CELL_W;
        const h = (maxR - minR + 1) * CELL_H;
        const cx = x0 + w * 0.5;
        const cy = y0 + h * 0.5;
        const scale = 1 + Math.max(0, it.pulse) * 0.14;

        if (it.level >= 2 || it.pulse > 0.05) {
            VfxDraw.drawGlowCircle(
                vfx,
                cx,
                cy,
                Math.max(w, h) * 0.42,
                it.level === 3 ? '#FB923C' : '#FDE047',
                it.level >= 2 ? 0.35 + it.pulse * 0.35 : it.pulse * 0.55
            );
        }

        VfxDraw.drawSpriteFit(g, this._atlas, it.kind, cx, cy, (w - 6) * scale, (h - 6) * scale, it.rot * Math.PI * 0.5);

        // Level badge (Lv.2 / Lv.3 gold/mythic badge!)
        if (it.level > 1) {
            VfxDraw.drawText(vfx, `Lv.${it.level}`, x0 + w - 12, y0 + 4, '900 13px system-ui', it.level === 3 ? '#FB923C' : '#FDE047', '#0A0D14', 3, 'right');
        }
        // Cooldown sweep bar
        const tpl = ITEM_TEMPLATES[it.kind];
        if (this._phase === 'battle' && tpl.cooldown > 0) {
            const progress = 1 - Math.max(0, Math.min(1, it.cdTimer / tpl.cooldown));
            VfxDraw.withAlpha(vfx, 0.8, () => {
                vfx.drawRect(x0 + 8, y0 + h - 8, (w - 16) * progress, 4, tpl.projColor);
            });
        }
    }

    private _renderDefeatModal(vfx: Laya.Graphics): void {
        VfxDraw.withAlpha(vfx, 0.82, () => {
            vfx.drawRect(0, 0, 1280, 720, '#120A06');
        });
        vfx.drawRect(340, 190, 600, 340, '#271911', '#FACC15', 4);
        VfxDraw.drawText(vfx, '🛡 骑士防线失守', 640, 225, '900 34px system-ui', '#FCA5A5', '#0A0D14', 5, 'center');
        VfxDraw.drawText(
            vfx,
            `抵达波次：WAVE ${this._model.wave}  ·  合卡次数：${this._model.mergesCount}  ·  最高波次：${this._model.save.bestWave}`,
            640,
            298,
            '800 18px system-ui',
            '#FEF3C7',
            '#0A0D14',
            3.5,
            'center'
        );
        if (this.platform.isIaaMode) {
            VfxDraw.drawButton(vfx, 380, 440, 240, 56, '📺 激励满血再战', '#15803D', '#4ADE80', '#FFFFFF', 18);
            VfxDraw.drawButton(vfx, 660, 440, 240, 56, '🔄 重新开局 (R)', '#B45309', '#FDE047', '#FFFFFF', 18);
        } else {
            VfxDraw.drawButton(vfx, 520, 440, 240, 56, '🔄 立即重新开局 (R)', '#B45309', '#FDE047', '#FFFFFF', 18);
        }
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMouseMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onMouseDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onMouseUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('contextmenu', this._onContextMenu);
        }
        this._viewport.dispose();
        this._atlas.clear();
    }
}
