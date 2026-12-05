export type SkillQuadrant = 'core' | 'up' | 'down' | 'left' | 'right' | 'prestige';

export type CurrencyKey = 'primary' | 'secondary' | 'rare' | 'prestigeCores';

export interface ResourceBag {
    primary: number;
    secondary: number;
    rare: number;
    prestigeCores: number;
}

export interface StatModifiers {
    damage: number;
    damageMult: number;
    auraRadius: number;
    attackRate: number;
    autoCount: number;
    autoSpeed: number;
    critChance: number;
    critMultiplier: number;
    magnetRadius: number;
    dropMultiplier: number;
    runDurationBonus: number;
    comboExtendSec: number;
    chainCount: number;
    aoeRadius: number;
    rareChance: number;
    specialPower: number;
}

export interface SkillNodeDef {
    id: string;
    name: string;
    shortDesc: string;
    quadrant: SkillQuadrant;
    /** Grid coordinate relative to center (0,0), in units of ~114px */
    gx: number;
    gy: number;
    parents: string[];
    maxLevel: number;
    baseCost: number;
    costGrowth: number;
    currency: CurrencyKey;
    icon: string;
    perLevel: Partial<StatModifiers>;
    specialFlag?: string;
    /** Permanent prestige nodes survive ascension resets */
    permanent?: boolean;
}

export type SkillNodeVisualState = 'maxed' | 'unlocked' | 'affordable' | 'locked_cost' | 'fog';

export interface ComputedStats extends StatModifiers {
    prestigeMultiplier: number;
    flags: Set<string>;
}

export interface RunSummaryData {
    runNumber: number;
    earnedPrimary: number;
    earnedSecondary: number;
    earnedRare: number;
    targetsBroken: number;
    peakCombo: number;
    bossAttempted: boolean;
    bossDefeated: boolean;
    bossHpRatio: number;
    canBossContinue: boolean;
    doubled: boolean;
    stageLabel: string;
}

export interface ResourceVisualDef {
    name: string;
    color: string;
    shape: 'coin' | 'drop' | 'hex' | 'cube' | 'square' | 'triangle' | 'star' | 'core';
}

export interface IncrementalTheme {
    gameId: string;
    title: string;
    subtitle: string;
    isLightBg: boolean;
    bgColor: string;
    panelBg: string;
    panelBorder: string;
    textPrimary: string;
    textMuted: string;
    accentColor: string;
    accentSecondary: string;
    timerBarBg: string;
    timerBarFill: string;
    timerUrgentFill: string;
    bossBarFill: string;
    comboBg: string;
    comboText: string;
    starBg: string;
    starCompassColor: string;
    nodeUnlockedFill: string;
    nodeUnlockedLine: string;
    nodeAffordableFill: string;
    nodeAffordableStroke: string;
    nodeLockedFill: string;
    nodeLockedStroke: string;
    nodeFogStroke: string;
    startButtonBg: string;
    startButtonText: string;
    startButtonLabel: string;
    bossButtonLabel: string;
    starMapTitle: string;
    prestigeTitle: string;
    prestigeCoreName: string;
    prestigeButtonLabel: string;
    quadrantLabels: {
        up: string;
        down: string;
        left: string;
        right: string;
    };
    resources: {
        primary: ResourceVisualDef;
        secondary: ResourceVisualDef;
        rare: ResourceVisualDef;
    };
}

export function formatCompactNumber(value: number): string {
    const v = Math.floor(value);
    if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)}B`;
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
    if (v >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
    return v.toLocaleString('en-US');
}
