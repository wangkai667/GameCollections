import { BaseEntity } from '../../framework/oop/BaseEntity';
import { InkBlockKind } from '../models/InkSwordRunModel';

export class InkBlockEntity extends BaseEntity {
    public kind: InkBlockKind = 'ink';
    public hp = 20;
    public maxHp = 20;
    public size = 34;
    public primaryValue = 3;
    public secondaryValue = 1;
    public rareChance = 0.02;
    public flashTimer = 0;
    public burnTimer = 0;
    public burnDps = 0;
    // Physical impact recoil & staggered spawn pop-in
    public recoilX = 0;
    public recoilY = 0;
    public spawnAge = 0;
    public spawnDelay = 0;

    public override onSpawn(): void {
        super.onSpawn();
        this.flashTimer = 0;
        this.burnTimer = 0;
        this.burnDps = 0;
        this.recoilX = 0;
        this.recoilY = 0;
        this.spawnAge = 0;
        this.spawnDelay = 0;
    }
}

export interface TrailPoint {
    x: number;
    y: number;
}

export class FlyingSwordEntity extends BaseEntity {
    public ringIndex = 0;
    public orbitAngle = 0;
    public orbitRadius = 64;
    public lungeCooldown = 0;
    public lungeTargetX = 0;
    public lungeTargetY = 0;
    public lungeTimer = 0;
    public isVermilion = false;
    public readonly trail: TrailPoint[] = [];

    public override onSpawn(): void {
        super.onSpawn();
        this.lungeCooldown = 0;
        this.lungeTimer = 0;
        this.trail.length = 0;
    }

    public pushTrail(x: number, y: number, maxLen = 12): void {
        this.trail.push({ x, y });
        if (this.trail.length > maxLen) {
            this.trail.shift();
        }
    }
}

export class InkShardEntity extends BaseEntity {
    public life = 0;
    public maxLife = 0.5;
    public size = 6;
    public color = '#22252A';
    public spin = 0;
    public isSpark = false;

    public override onSpawn(): void {
        super.onSpawn();
        this.life = 0;
        this.maxLife = 0.45;
        this.isSpark = false;
    }
}

export class SlashFxEntity extends BaseEntity {
    public life = 0;
    public maxLife = 0.14;
    public length = 34;
    public color = '#E03C28';
    public thickness = 3.2;

    public override onSpawn(): void {
        super.onSpawn();
        this.life = 0;
        this.maxLife = 0.14;
    }
}

export class SpiritOrbEntity extends BaseEntity {
    public kind: 'primary' | 'secondary' | 'rare' = 'primary';
    public value = 1;
    public age = 0;
    public magnetized = false;
    public readonly tail: TrailPoint[] = [];

    public override onSpawn(): void {
        super.onSpawn();
        this.age = 0;
        this.magnetized = false;
        this.tail.length = 0;
    }

    public pushTail(x: number, y: number): void {
        this.tail.push({ x, y });
        if (this.tail.length > 5) this.tail.shift();
    }
}

export class InkRippleEntity extends BaseEntity {
    public life = 0;
    public maxLife = 0.36;
    public maxRadius = 80;
    public color = '#E03C28';
    public filledBurst = false;

    public override onSpawn(): void {
        super.onSpawn();
        this.life = 0;
        this.maxLife = 0.36;
        this.filledBurst = false;
    }
}

export interface BossTalismanNode {
    angle: number;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    alive: boolean;
    flashTimer: number;
    recoilX: number;
    recoilY: number;
}

export interface BaguaBossState {
    active: boolean;
    tier: number;
    name: string;
    x: number;
    y: number;
    coreRadius: number;
    shieldRadius: number;
    orbitSpeed: number;
    shieldMitigation: number;
    regenPerSecWhileShielded: number;
    hp: number;
    maxHp: number;
    rotAngle: number;
    flashTimer: number;
    recoilX: number;
    recoilY: number;
    rewardPrimary: number;
    rewardSecondary: number;
    rewardRare: number;
    talismans: BossTalismanNode[];
}

/** Wandering high-value elite Ink Sentinel drifting across the Xuan paper */
export interface InkSentinelEntity {
    x: number;
    y: number;
    vx: number;
    vy: number;
    hp: number;
    maxHp: number;
    radius: number;
    rot: number;
    flashTimer: number;
    rewardPrimary: number;
    rewardSecondary: number;
}

/** Golden calligraphy resonance circle — standing inside doubles sword speed & crit */
export interface ResonanceZoneState {
    active: boolean;
    x: number;
    y: number;
    radius: number;
    life: number;
    maxLife: number;
}
