import { BaseEntity } from '../../framework/oop/BaseEntity';
import { NeonNodeKind } from '../models/NeonArcRunModel';

export class NeonNodeEntity extends BaseEntity {
    public kind: NeonNodeKind = 'red_square';
    public clusterId = 0;
    public hp = 16;
    public maxHp = 16;
    public primaryValue = 4;
    public secondaryValue = 1;
    public rareChance = 0.03;
    public flashTimer = 0;
    public recoilX = 0;
    public recoilY = 0;
    public spawnAge = 0;
    public spawnDelay = 0;

    public override onSpawn(): void {
        super.onSpawn();
        this.flashTimer = 0;
        this.radius = 15;
        this.recoilX = 0;
        this.recoilY = 0;
        this.spawnAge = 0;
        this.spawnDelay = 0;
    }
}

export class LightningArcVisual {
    public x1 = 0;
    public y1 = 0;
    public x2 = 0;
    public y2 = 0;
    public life = 0;
    public maxLife = 0.15;
    public color = '#38F8FF';
    public width = 2.4;
    public jitterSeed = 0;
    public hasBranch = false;
}

export class HollowDebrisEntity extends BaseEntity {
    public life = 0;
    public maxLife = 0.5;
    public size = 8;
    public color = '#F46A6A';
    public spin = 0;
    public isSpark = false;

    public override onSpawn(): void {
        super.onSpawn();
        this.life = 0;
        this.isSpark = false;
    }
}

export class DataPickupEntity extends BaseEntity {
    public kind: 'primary' | 'secondary' | 'rare' = 'primary';
    public value = 1;
    public age = 0;
    public magnetized = false;
    public prevX = 0;
    public prevY = 0;

    public override onSpawn(): void {
        super.onSpawn();
        this.age = 0;
        this.magnetized = false;
    }
}

export class PulseRingEntity extends BaseEntity {
    public life = 0;
    public maxLife = 0.42;
    public maxRadius = 150;
    public color = '#38F8FF';
    public filledBurst = false;

    public override onSpawn(): void {
        super.onSpawn();
        this.life = 0;
        this.filledBurst = false;
    }
}

export interface BossRelayTower {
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

export interface MatrixBossState {
    active: boolean;
    tier: number;
    name: string;
    x: number;
    y: number;
    coreRadius: number;
    tetherDist: number;
    orbitSpeed: number;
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
    relays: BossRelayTower[];
}

export interface RogueCarrierEntity {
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

export interface AmpZoneState {
    active: boolean;
    x: number;
    y: number;
    radius: number;
    life: number;
    maxLife: number;
}
