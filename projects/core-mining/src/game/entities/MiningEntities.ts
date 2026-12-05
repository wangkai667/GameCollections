import { BaseEntity } from '../../framework/oop/BaseEntity';
import { OreKind } from '../models/CoreMiningRunModel';

export class HexOreEntity extends BaseEntity {
    public kind: OreKind = 'amber';
    public hp = 20;
    public maxHp = 20;
    public hexRadius = 24;
    public primaryValue = 4;
    public secondaryValue = 0;
    public rareChance = 0.01;
    public flashTimer = 0;
    public recoilX = 0;
    public recoilY = 0;
    public spawnAge = 0;
    public spawnDelay = 0;

    public override onSpawn(): void {
        super.onSpawn();
        this.flashTimer = 0;
        this.recoilX = 0;
        this.recoilY = 0;
        this.spawnAge = 0;
        this.spawnDelay = 0;
    }
}

export type DroneRole = 'laser' | 'bomber';

export class MiningDroneEntity extends BaseEntity {
    public role: DroneRole = 'laser';
    public orbitAngle = 0;
    public orbitRadius = 60;
    public fireCooldown = 0;
    public beamTargetX = 0;
    public beamTargetY = 0;
    public beamTimer = 0;
    public beamColor = '#25D8E8';

    public override onSpawn(): void {
        super.onSpawn();
        this.fireCooldown = 0;
        this.beamTimer = 0;
    }
}

export class PlasmaBombEntity extends BaseEntity {
    public startX = 0;
    public startY = 0;
    public targetX = 0;
    public targetY = 0;
    public fuse = 0;
    public maxFuse = 0.28;
    public blastRadius = 72;
    public damage = 20;

    public override onSpawn(): void {
        super.onSpawn();
        this.fuse = 0;
        this.maxFuse = 0.28;
    }
}

export class MineralCubeEntity extends BaseEntity {
    public kind: 'primary' | 'secondary' | 'rare' = 'primary';
    public value = 1;
    public age = 0;
    public magnetized = false;
    public size = 5;
    public prevX = 0;
    public prevY = 0;

    public override onSpawn(): void {
        super.onSpawn();
        this.age = 0;
        this.magnetized = false;
    }
}

export class ShockwaveEntity extends BaseEntity {
    public life = 0;
    public maxLife = 0.36;
    public maxRadius = 90;
    public color = '#F5A623';
    public filledBurst = false;

    public override onSpawn(): void {
        super.onSpawn();
        this.life = 0;
        this.maxLife = 0.36;
        this.filledBurst = false;
    }
}

export class OreShardEntity extends BaseEntity {
    public life = 0;
    public maxLife = 0.45;
    public size = 5;
    public color = '#F5A623';
    public spin = 0;
    public isSpark = false;

    public override onSpawn(): void {
        super.onSpawn();
        this.life = 0;
        this.isSpark = false;
    }
}

export interface BossArmorPlate {
    index: number;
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

export interface PrismBossState {
    active: boolean;
    tier: number;
    name: string;
    x: number;
    y: number;
    coreRadius: number;
    armorOrbit: number;
    orbitSpeed: number;
    regenPerSecWhileArmored: number;
    hp: number;
    maxHp: number;
    rotAngle: number;
    flashTimer: number;
    recoilX: number;
    recoilY: number;
    rewardPrimary: number;
    rewardSecondary: number;
    rewardRare: number;
    plates: BossArmorPlate[];
}

export interface CrystalBeetleEntity {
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

export interface GeothermalZoneState {
    active: boolean;
    x: number;
    y: number;
    radius: number;
    life: number;
    maxLife: number;
}
