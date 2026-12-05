/**
 * Pure-TS Day-Night Economy, Building Upgrade & Wave Director Model for Kingdom Defense
 * (Zero Laya runtime dependency — fully unit-testable in Node).
 */

export type SiteKind = 'castle' | 'windmill' | 'tower' | 'cottage';
export type EnemyArchetype = 'raider' | 'brute' | 'saboteur' | 'dreadlord';

export interface BuildSiteState {
    id: string;
    name: string;
    kind: SiteKind;
    x: number;
    y: number;
    level: number; // 0 = empty pad, 1..3 = upgraded
    baseCost: number;
    hp: number;
    maxHp: number;
    fireTimer: number;
}

export interface NightWavePreview {
    night: number;
    raiders: number;
    brutes: number;
    saboteurs: number;
    bosses: number;
    label: string;
}

export interface KingdomSaveData {
    bestNight: number;
    totalKills: number;
    totalGoldEarned: number;
}

export class KingdomModel {
    public sites: BuildSiteState[] = [];
    public gold = 14;
    public night = 1;
    public phase: 'day' | 'night' = 'night';
    public kills = 0;
    public rallyBuffTimer = 0;
    public rallyCd = 0;
    public chargeCd = 0;
    public slashCd = 0;
    public save: KingdomSaveData = { bestNight: 1, totalKills: 0, totalGoldEarned: 0 };

    public resetRun(): void {
        this.gold = 14;
        this.night = 1;
        this.phase = 'night';
        this.kills = 0;
        this.rallyBuffTimer = 0;
        this.rallyCd = 0;
        this.chargeCd = 0;
        this.slashCd = 0;

        // 8 Strategic Sites matching 03_昼夜王国塔防.jpg 1:1!
        this.sites = [
            { id: 'castle', name: '白金王堡', kind: 'castle', x: 646, y: 175, level: 1, baseCost: 10, hp: 140, maxHp: 140, fireTimer: 0.5 },
            { id: 'wm1', name: '西崖风车', kind: 'windmill', x: 266, y: 248, level: 1, baseCost: 5, hp: 70, maxHp: 70, fireTimer: 0 },
            { id: 'wm2', name: '金麦风车', kind: 'windmill', x: 356, y: 196, level: 1, baseCost: 5, hp: 70, maxHp: 70, fireTimer: 0 },
            { id: 'tw1', name: '城门箭塔', kind: 'tower', x: 486, y: 432, level: 1, baseCost: 6, hp: 90, maxHp: 90, fireTimer: 0.2 },
            { id: 'tw2', name: '东崖高塔', kind: 'tower', x: 896, y: 196, level: 1, baseCost: 6, hp: 90, maxHp: 90, fireTimer: 0.4 },
            { id: 'ct1', name: '民兵农舍', kind: 'cottage', x: 642, y: 472, level: 0, baseCost: 5, hp: 65, maxHp: 65, fireTimer: 0 },
            { id: 'tw3', name: '林缘哨塔', kind: 'tower', x: 816, y: 404, level: 0, baseCost: 7, hp: 90, maxHp: 90, fireTimer: 0 },
            { id: 'ct2', name: '崖畔工坊', kind: 'cottage', x: 408, y: 344, level: 0, baseCost: 6, hp: 65, maxHp: 65, fireTimer: 0 },
        ];
    }

    public loadSave(raw: string | null): void {
        if (!raw) return;
        try {
            const p = JSON.parse(raw) as Partial<KingdomSaveData>;
            this.save = {
                bestNight: Math.max(1, Number(p.bestNight) || 1),
                totalKills: Math.max(0, Number(p.totalKills) || 0),
                totalGoldEarned: Math.max(0, Number(p.totalGoldEarned) || 0),
            };
        } catch {
            // ignore
        }
    }

    public serializeSave(): string {
        return JSON.stringify(this.save);
    }

    public getCastle(): BuildSiteState {
        return this.sites[0];
    }

    public getUpgradeCost(site: BuildSiteState): number {
        if (site.level >= 3) return 0;
        return site.baseCost + site.level * (site.kind === 'castle' ? 6 : 4);
    }

    public tryUpgradeSite(siteId: string): { ok: boolean; cost: number; newLevel: number } {
        const site = this.sites.find((s) => s.id === siteId);
        if (!site || site.level >= 3) return { ok: false, cost: 0, newLevel: site?.level ?? 0 };
        const cost = this.getUpgradeCost(site);
        if (this.gold < cost) return { ok: false, cost, newLevel: site.level };
        this.gold -= cost;
        site.level += 1;
        site.maxHp = Math.round(site.maxHp * 1.35);
        site.hp = site.maxHp;
        return { ok: true, cost, newLevel: site.level };
    }

    public getWavePreview(nightNum: number): NightWavePreview {
        const raiders = 10 + nightNum * 4;
        const brutes = Math.max(1, Math.floor(nightNum * 1.4));
        const saboteurs = nightNum >= 2 ? Math.floor(nightNum * 1.2) : 0;
        const bosses = nightNum % 3 === 0 ? 1 : 0;
        const parts = [`掠夺者×${raiders}`, `重甲兵×${brutes}`];
        if (saboteurs > 0) parts.push(`纵火贼×${saboteurs}`);
        if (bosses > 0) parts.push(`👑暗影领主×${bosses}`);
        return { night: nightNum, raiders, brutes, saboteurs, bosses, label: parts.join(' · ') };
    }

    public buildSpawnQueue(nightNum: number): EnemyArchetype[] {
        const prev = this.getWavePreview(nightNum);
        const q: EnemyArchetype[] = [];
        for (let i = 0; i < prev.raiders; i++) q.push('raider');
        for (let i = 0; i < prev.brutes; i++) q.push('brute');
        for (let i = 0; i < prev.saboteurs; i++) q.push('saboteur');
        // Shuffle non-boss enemies
        for (let i = q.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = q[i];
            q[i] = q[j];
            q[j] = tmp;
        }
        // Boss enters dramatically at the climax of the night!
        for (let i = 0; i < prev.bosses; i++) q.push('dreadlord');
        return q;
    }

    public collectDawnIncome(): { castleTax: number; windmillTax: number; cottageTax: number; total: number } {
        const castle = this.getCastle();
        const castleTax = 4 + castle.level * 3;
        let windmillTax = 0;
        let cottageTax = 0;
        for (const s of this.sites) {
            if (s.level <= 0 || s.hp <= 0) continue;
            if (s.kind === 'windmill') windmillTax += s.level === 1 ? 4 : s.level === 2 ? 8 : 13;
            if (s.kind === 'cottage') cottageTax += s.level === 1 ? 3 : s.level === 2 ? 6 : 10;
        }
        const total = castleTax + windmillTax + cottageTax;
        this.gold += total;
        this.save.totalGoldEarned += total;
        // Dawn automatically repairs all standing structures!
        for (const s of this.sites) {
            if (s.level > 0) s.hp = s.maxHp;
        }
        if (this.night > this.save.bestNight) {
            this.save.bestNight = this.night;
        }
        return { castleTax, windmillTax, cottageTax, total };
    }

    public getHeroDamage(): number {
        const castleLv = this.getCastle().level;
        return 26 + castleLv * 8 + this.night * 3;
    }

    public getMilitiaCount(): number {
        return this.sites.reduce((sum, s) => sum + (s.kind === 'cottage' && s.level > 0 ? s.level : 0), 0);
    }
}
