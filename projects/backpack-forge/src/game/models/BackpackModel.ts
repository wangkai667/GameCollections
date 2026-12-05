/**
 * Pure-TS Spatial Grid, Item Merging, Synergy & Fusion Recipe Model for Backpack Forge
 * (Zero Laya runtime dependency — fully unit-testable in Node).
 */

export type ItemKind =
    | 'flame_sword'
    | 'ice_staff'
    | 'crossbow'
    | 'gear'
    | 'potion_green'
    | 'ruby'
    | 'buckler'
    | 'dagger'
    | 'potion_blue';

export interface ItemTemplate {
    kind: ItemKind;
    name: string;
    rarity: 'common' | 'rare' | 'epic';
    cost: number;
    cells: Array<[number, number]>;
    damage: number;
    shield: number;
    heal: number;
    cooldown: number;
    isBooster: boolean;
    projColor: string;
    desc: string;
}

export interface PlacedItem {
    uid: number;
    kind: ItemKind;
    level: number; // 1..3 via drag-merge!
    col: number;
    row: number;
    rot: number; // 0..3 quarter turns
    cdTimer: number;
    stars: number;
    fusionTag: string | null;
    pulse: number;
}

export interface ShopSlot {
    kind: ItemKind;
    cost: number;
    sold: boolean;
    locked: boolean;
}

export interface SynergyLink {
    aUid: number;
    bUid: number;
    isFusion: boolean;
    fusionName?: string;
}

export interface BackpackSaveData {
    bestWave: number;
    bestMerges: number;
    totalWins: number;
}

export const GRID_COLS = 6;
export const GRID_ROWS = 4;

export const ITEM_TEMPLATES: Record<ItemKind, ItemTemplate> = {
    flame_sword: {
        kind: 'flame_sword',
        name: '烈焰大剑',
        rarity: 'epic',
        cost: 7,
        cells: [[0, 0], [0, 1], [0, 2]],
        damage: 26,
        shield: 0,
        heal: 0,
        cooldown: 1.45,
        isBooster: false,
        projColor: '#FB923C',
        desc: '纵列3格重武 · 与红宝石相邻激活「熔核灼烧」',
    },
    ice_staff: {
        kind: 'ice_staff',
        name: '寒冰L法杖',
        rarity: 'epic',
        cost: 7,
        cells: [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]],
        damage: 19,
        shield: 5,
        heal: 0,
        cooldown: 1.3,
        isBooster: false,
        projColor: '#38BDF8',
        desc: 'L型冰霜法杖 · 与魔力药水相邻激活「极寒冻结」',
    },
    crossbow: {
        kind: 'crossbow',
        name: '连发重弩',
        rarity: 'rare',
        cost: 6,
        cells: [[0, 0], [1, 0]],
        damage: 13,
        shield: 0,
        heal: 0,
        cooldown: 0.72,
        isBooster: false,
        projColor: '#FDE047',
        desc: '高速横置弩箭 · 与充能星轮相邻激活「机关双射」',
    },
    gear: {
        kind: 'gear',
        name: '充能星轮',
        rarity: 'rare',
        cost: 4,
        cells: [[0, 0]],
        damage: 0,
        shield: 0,
        heal: 0,
        cooldown: 0,
        isBooster: true,
        projColor: '#FACC15',
        desc: '相邻武器攻速与伤害 +30%（可激活重弩双射）',
    },
    potion_green: {
        kind: 'potion_green',
        name: '生命药剂',
        rarity: 'common',
        cost: 4,
        cells: [[0, 0]],
        damage: 0,
        shield: 0,
        heal: 16,
        cooldown: 2.6,
        isBooster: false,
        projColor: '#4ADE80',
        desc: '周期回复骑士生命，随星级与羁绊翻倍',
    },
    ruby: {
        kind: 'ruby',
        name: '狂暴红宝石',
        rarity: 'rare',
        cost: 5,
        cells: [[0, 0]],
        damage: 0,
        shield: 0,
        heal: 0,
        cooldown: 0,
        isBooster: true,
        projColor: '#F87171',
        desc: '相邻武器暴击与伤害 +35%（可激活烈焰灼烧）',
    },
    buckler: {
        kind: 'buckler',
        name: '精钢圆盾',
        rarity: 'common',
        cost: 4,
        cells: [[0, 0]],
        damage: 0,
        shield: 15,
        heal: 0,
        cooldown: 1.85,
        isBooster: false,
        projColor: '#67E8F9',
        desc: '周期生成高额青色魔法护盾格挡弓箭',
    },
    dagger: {
        kind: 'dagger',
        name: '迅捷冰匕',
        rarity: 'rare',
        cost: 5,
        cells: [[0, 0]],
        damage: 11,
        shield: 0,
        heal: 0,
        cooldown: 0.62,
        isBooster: false,
        projColor: '#93C5FD',
        desc: '超快1格飞刃，轻松塞满角落空隙凑羁绊',
    },
    potion_blue: {
        kind: 'potion_blue',
        name: '魔力药水',
        rarity: 'common',
        cost: 3,
        cells: [[0, 0]],
        damage: 0,
        shield: 0,
        heal: 0,
        cooldown: 0,
        isBooster: true,
        projColor: '#3B82F6',
        desc: '相邻装备冷却缩短 +25%（可激活冰杖极寒冻结）',
    },
};

const FUSION_RECIPES: Array<{ weapon: ItemKind; catalyst: ItemKind; tag: string }> = [
    { weapon: 'flame_sword', catalyst: 'ruby', tag: '🔥熔核灼烧' },
    { weapon: 'ice_staff', catalyst: 'potion_blue', tag: '❄️极寒冻结' },
    { weapon: 'crossbow', catalyst: 'gear', tag: '⚡机关双射' },
];

export class BackpackModel {
    public items: PlacedItem[] = [];
    public shop: ShopSlot[] = [];
    public links: SynergyLink[] = [];
    public gold = 14;
    public wave = 1;
    public heroHp = 130;
    public heroMaxHp = 130;
    public heroShield = 20;
    public mergesCount = 0;
    public save: BackpackSaveData = { bestWave: 1, bestMerges: 0, totalWins: 0 };

    private _nextUid = 1;

    public resetRun(): void {
        this._nextUid = 1;
        this.gold = 14;
        this.wave = 1;
        this.heroMaxHp = 130;
        this.heroHp = 130;
        this.heroShield = 20;
        this.mergesCount = 0;

        // Starter layout matches 02_背包空间拼图.jpg 1:1!
        this.items = [
            this._createItem('flame_sword', 0, 0, 0),
            this._createItem('ice_staff', 1, 0, 0),
            this._createItem('crossbow', 2, 1, 0),
            this._createItem('gear', 2, 2, 0),
            this._createItem('gear', 1, 3, 0),
            this._createItem('potion_green', 2, 3, 0),
            this._createItem('ruby', 5, 2, 0),
        ];

        this.shop = [
            { kind: 'buckler', cost: 4, sold: false, locked: false },
            { kind: 'dagger', cost: 5, sold: false, locked: false },
            { kind: 'potion_blue', cost: 3, sold: false, locked: false },
        ];
        this.recalcSynergies();
    }

    public loadSave(raw: string | null): void {
        if (!raw) return;
        try {
            const p = JSON.parse(raw) as Partial<BackpackSaveData>;
            this.save = {
                bestWave: Math.max(1, Number(p.bestWave) || 1),
                bestMerges: Math.max(0, Number(p.bestMerges) || 0),
                totalWins: Math.max(0, Number(p.totalWins) || 0),
            };
        } catch {
            // ignore
        }
    }

    public serializeSave(): string {
        return JSON.stringify(this.save);
    }

    private _createItem(kind: ItemKind, col: number, row: number, rot: number, level = 1): PlacedItem {
        return {
            uid: this._nextUid++,
            kind,
            level,
            col,
            row,
            rot,
            cdTimer: 0.25,
            stars: 0,
            fusionTag: null,
            pulse: 0,
        };
    }

    public getCells(kind: ItemKind, col: number, row: number, rot: number): Array<[number, number]> {
        const raw = ITEM_TEMPLATES[kind].cells;
        const rotated = raw.map(([cx, cy]): [number, number] => {
            let x = cx;
            let y = cy;
            for (let r = 0; r < (rot & 3); r++) {
                const nx = -y;
                const ny = x;
                x = nx;
                y = ny;
            }
            return [x, y];
        });
        let minX = Infinity;
        let minY = Infinity;
        for (const [x, y] of rotated) {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
        }
        return rotated.map(([x, y]) => [col + (x - minX), row + (y - minY)]);
    }

    public itemAtCell(col: number, row: number, ignoreUid = -1): PlacedItem | undefined {
        for (const it of this.items) {
            if (it.uid === ignoreUid) continue;
            if (this.getCells(it.kind, it.col, it.row, it.rot).some(([c, r]) => c === col && r === row)) {
                return it;
            }
        }
        return undefined;
    }

    /** Check if dragging `item` onto `(col, row)` can MERGE into an identical-kind & same-level item! */
    public findMergeTarget(kind: ItemKind, level: number, col: number, row: number, ignoreUid = -1): PlacedItem | null {
        if (level >= 3) return null;
        const hit = this.itemAtCell(col, row, ignoreUid);
        if (hit && hit.kind === kind && hit.level === level) {
            return hit;
        }
        return null;
    }

    public canPlace(kind: ItemKind, col: number, row: number, rot: number, ignoreUid = -1): boolean {
        const cells = this.getCells(kind, col, row, rot);
        const occupied = new Set<string>();
        for (const it of this.items) {
            if (it.uid === ignoreUid) continue;
            for (const [c, r] of this.getCells(it.kind, it.col, it.row, it.rot)) {
                occupied.add(`${c},${r}`);
            }
        }
        for (const [c, r] of cells) {
            if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) return false;
            if (occupied.has(`${c},${r}`)) return false;
        }
        return true;
    }

    public mergeInto(target: PlacedItem, removeUid = -1): boolean {
        if (target.level >= 3) return false;
        target.level += 1;
        target.pulse = 1.4;
        if (removeUid >= 0) {
            const idx = this.items.findIndex((i) => i.uid === removeUid);
            if (idx >= 0) this.items.splice(idx, 1);
        }
        this.mergesCount += 1;
        if (this.mergesCount > this.save.bestMerges) {
            this.save.bestMerges = this.mergesCount;
        }
        this.recalcSynergies();
        return true;
    }

    public addPurchasedItem(kind: ItemKind, col: number, row: number, rot: number, cost: number): PlacedItem | null {
        if (this.gold < cost) return null;
        if (!this.canPlace(kind, col, row, rot)) return null;
        this.gold -= cost;
        const created = this._createItem(kind, col, row, rot, 1);
        this.items.push(created);
        this.recalcSynergies();
        return created;
    }

    public sellItem(uid: number): number {
        const idx = this.items.findIndex((i) => i.uid === uid);
        if (idx < 0) return 0;
        const it = this.items[idx];
        const refund = Math.max(2, Math.round(ITEM_TEMPLATES[it.kind].cost * it.level * 0.6));
        this.items.splice(idx, 1);
        this.gold += refund;
        this.recalcSynergies();
        return refund;
    }

    public rerollShop(free = false): boolean {
        if (!free) {
            if (this.gold < 2) return false;
            this.gold -= 2;
        }
        const pool: ItemKind[] = [
            'buckler',
            'dagger',
            'potion_blue',
            'gear',
            'ruby',
            'potion_green',
            'crossbow',
            'flame_sword',
            'ice_staff',
        ];
        this.shop = this.shop.map((slot) => {
            if (slot.locked && !slot.sold) return slot;
            const kind = pool[Math.floor(Math.random() * pool.length)];
            return { kind, cost: ITEM_TEMPLATES[kind].cost, sold: false, locked: false };
        });
        return true;
    }

    public toggleLockShop(index: number): void {
        if (this.shop[index] && !this.shop[index].sold) {
            this.shop[index].locked = !this.shop[index].locked;
        }
    }

    public recalcSynergies(): void {
        this.links = [];
        for (const it of this.items) {
            it.stars = 0;
            it.fusionTag = null;
        }
        const map = new Map<string, PlacedItem>();
        for (const it of this.items) {
            for (const [c, r] of this.getCells(it.kind, it.col, it.row, it.rot)) {
                map.set(`${c},${r}`, it);
            }
        }
        const seen = new Set<string>();
        const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const it of this.items) {
            for (const [c, r] of this.getCells(it.kind, it.col, it.row, it.rot)) {
                for (const [dc, dr] of dirs) {
                    const nb = map.get(`${c + dc},${r + dr}`);
                    if (!nb || nb.uid === it.uid) continue;
                    const key = it.uid < nb.uid ? `${it.uid}-${nb.uid}` : `${nb.uid}-${it.uid}`;
                    if (seen.has(key)) continue;

                    // Check special Fusion Recipe!
                    let fusionName: string | undefined;
                    for (const rec of FUSION_RECIPES) {
                        if (it.kind === rec.weapon && nb.kind === rec.catalyst) {
                            it.fusionTag = rec.tag;
                            fusionName = rec.tag;
                        } else if (nb.kind === rec.weapon && it.kind === rec.catalyst) {
                            nb.fusionTag = rec.tag;
                            fusionName = rec.tag;
                        }
                    }

                    if (
                        fusionName ||
                        ITEM_TEMPLATES[it.kind].isBooster ||
                        ITEM_TEMPLATES[nb.kind].isBooster ||
                        it.kind !== nb.kind
                    ) {
                        seen.add(key);
                        it.stars += 1;
                        nb.stars += 1;
                        this.links.push({
                            aUid: it.uid,
                            bUid: nb.uid,
                            isFusion: Boolean(fusionName),
                            fusionName,
                        });
                    }
                }
            }
        }
    }

    public getItemEffectivePower(it: PlacedItem): { damage: number; shield: number; heal: number; haste: number } {
        const tpl = ITEM_TEMPLATES[it.kind];
        const levelMult = it.level === 1 ? 1 : it.level === 2 ? 1.85 : 3.1;
        const starMult = 1 + it.stars * 0.28;
        const fusionBonus = it.fusionTag ? 1.25 : 1;
        return {
            damage: Math.round(tpl.damage * levelMult * starMult * fusionBonus),
            shield: Math.round(tpl.shield * levelMult * starMult),
            heal: Math.round(tpl.heal * levelMult * starMult),
            haste: 1 + it.stars * 0.22 + (it.level - 1) * 0.18,
        };
    }

    public onWaveCleared(): { rewardGold: number; interest: number } {
        const interest = Math.min(5, Math.floor(this.gold / 5));
        const rewardGold = 8 + this.wave * 2 + interest;
        this.gold += rewardGold;
        this.wave += 1;
        this.heroMaxHp += 10;
        this.heroHp = Math.min(this.heroMaxHp, this.heroHp + 35);
        this.rerollShop(true);
        this.save.totalWins += 1;
        if (this.wave > this.save.bestWave) {
            this.save.bestWave = this.wave;
        }
        return { rewardGold, interest };
    }
}
