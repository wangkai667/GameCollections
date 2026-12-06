/**
 * Pure TypeScript, zero-GC Soft-Body & Secondary-Physics Character Rig for 《彩虹引力画线》's
 * Star-Cloud Wizard Sprite ("星云小云团" — Proposal A).
 *
 * Subsystems (all purely presentation-side — NEVER mutates core 60Hz puzzle physics!):
 * 1. 16-Node Coupled Soft-Body Marshmallow Rim Solver (volume-preserving impact flattening + propagating mochi wobble)
 * 2. 7-Node Verlet Cloth Billowing Rainbow Cape (integrated phase flutter wave, wind gusts, gravity wells & warp-safe!)
 * 3. 4-Node Flexible Starry Wizard Nightcap Spine + Spring-Pendulum Crescent-Star Bell Charm
 * 4. Articulated Mochi Hands & Peach-Blush Feet (idle, cursor wave, launch crouch, roll tuck, wing soar, victory cheer)
 * 5. Expressive 13-Emotion & Real-Time Eye-Gaze State Machine (star-sparkle eyes, fierce boost brows, gold star victory, dizzy spirals!)
 */

import { ORBIT_BALL_RADIUS } from './RainbowOrbitModel';

export type BuddyEmotion =
    | 'idle'
    | 'curious'
    | 'excited_preview'
    | 'crouch'
    | 'roll'
    | 'soar'
    | 'boost'
    | 'bounce'
    | 'gravity_awe'
    | 'panic'
    | 'stalled'
    | 'victory'
    | 'dizzy';

export interface BuddyRigInput {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    simulating: boolean;
    launchWindup: boolean;
    launchWindupRatio: number; // 0..1
    rolling: boolean;
    rollingSpeed: number;
    contactNx: number;
    contactNy: number;
    inWind: boolean;
    windFx: number;
    windFy: number;
    inGravityWell?: 'attract' | 'repel' | 'goal';
    gravityIntensity: number;
    boostTint: number;
    bounceTint: number;
    crystalPanic: number; // 0..1
    previewExcited: boolean;
    stalled: boolean;
    levelWon: boolean;
    levelFailed: boolean;
    fullStars: boolean;
    lookTargetX: number;
    lookTargetY: number;
    cursorNear: boolean;
    time: number;
}

export const BUDDY_RIM_COUNT = 16;
export const BUDDY_SCARF_NODES = 11;
export const BUDDY_CAPE_NODES = BUDDY_SCARF_NODES;
export const BUDDY_HAT_NODES = 4;
const SCARF_REST_LEN = 7.8;
const HAT_REST_LEN = 8.8;

export class BuddyRig {
    public readonly rimCount = BUDDY_RIM_COUNT;
    /** Precomputed unit circle sin/cos for the 16 jelly contour nodes */
    public readonly rimCos: Float32Array = new Float32Array(BUDDY_RIM_COUNT);
    public readonly rimSin: Float32Array = new Float32Array(BUDDY_RIM_COUNT);
    /** Radial spring displacement & velocity per contour node (px) */
    public readonly rimDisp: Float32Array = new Float32Array(BUDDY_RIM_COUNT);
    public readonly rimVel: Float32Array = new Float32Array(BUDDY_RIM_COUNT);
    /** Final world-relative local contour offsets ready for zero-GC drawPoly / curves */
    public readonly localContourX: Float32Array = new Float32Array(BUDDY_RIM_COUNT);
    public readonly localContourY: Float32Array = new Float32Array(BUDDY_RIM_COUNT);

    /** 7-node Verlet cloth billowing rainbow cape spine in world coordinates (alias scarfX/scarfY!) */
    public readonly scarfX: Float32Array = new Float32Array(BUDDY_SCARF_NODES);
    public readonly scarfY: Float32Array = new Float32Array(BUDDY_SCARF_NODES);
    private readonly _scarfPrevX: Float32Array = new Float32Array(BUDDY_SCARF_NODES);
    private readonly _scarfPrevY: Float32Array = new Float32Array(BUDDY_SCARF_NODES);
    public scarfInitialized = false;
    /** Dynamic aerodynamic cape billow intensity (0..1) & smooth integrated flutter phase */
    public capeBillow = 0.28;
    public capeWavePhase = 0;

    /** 4-node flexible twilight-indigo starry wizard nightcap spine in world coordinates */
    public readonly hatX: Float32Array = new Float32Array(BUDDY_HAT_NODES);
    public readonly hatY: Float32Array = new Float32Array(BUDDY_HAT_NODES);
    private readonly _hatPrevX: Float32Array = new Float32Array(BUDDY_HAT_NODES);
    private readonly _hatPrevY: Float32Array = new Float32Array(BUDDY_HAT_NODES);
    public hatInitialized = false;

    /** Spring-pendulum crescent-star bell charm & shimmer glow (reuses sproutAngle/sproutVel/dewGlow for full compatibility!) */
    public sproutAngle = 0;
    public sproutVel = 0;
    public leafSpread = 0.55;
    public dewGlow = 0.4;

    /** Inertial body/face lag & soft-body transform */
    public faceLagX = 0;
    public faceLagY = 0;
    private _faceLagVx = 0;
    private _faceLagVy = 0;
    public bodyTilt = 0;
    public facing = 1; // +1 right, -1 left
    public stretchScale = 1;
    public stretchAngle = 0;
    public crouchAmount = 0;

    /** Expressive gaze, blink & emotion */
    public emotion: BuddyEmotion = 'idle';
    public lookX = 0;
    public lookY = 0;
    public blinkT = 0;
    public cheekBlush = 0.52;
    public bounceSquintTimer = 0;
    public wavePhase = 0;
    public limbPatterPhase = 0;
    public rollTuck = 0; // 0 = standing/soaring, 1 = fast aerodynamic somersault tuck

    private _prevVx = 0;
    private _prevVy = 0;
    private _blinkTimer = 2.6;
    private _blinkDur = 0;
    private _anchorX = 0;
    private _anchorY = 0;

    constructor() {
        for (let i = 0; i < BUDDY_RIM_COUNT; i++) {
            const a = (i / BUDDY_RIM_COUNT) * Math.PI * 2;
            this.rimCos[i] = Math.cos(a);
            this.rimSin[i] = Math.sin(a);
        }
        this._rebuildContour(0, 0, 1, 0, 0, 0, false, 0, -1);
    }

    /** Hard reset on level load / retry so Buddy starts crisp and calm at ballStart. */
    public reset(x: number, y: number): void {
        this._anchorX = x;
        this._anchorY = y;
        this._prevVx = 0;
        this._prevVy = 0;
        this.faceLagX = 0;
        this.faceLagY = 0;
        this._faceLagVx = 0;
        this._faceLagVy = 0;
        this.sproutAngle = 0;
        this.sproutVel = 0;
        this.leafSpread = 0.55;
        this.dewGlow = 0.42;
        this.bodyTilt = 0;
        this.facing = 1;
        this.stretchScale = 1;
        this.stretchAngle = 0;
        this.crouchAmount = 0;
        this.emotion = 'idle';
        this.lookX = 0.25;
        this.lookY = 0;
        this.blinkT = 0;
        this.cheekBlush = 0.52;
        this.bounceSquintTimer = 0;
        this.wavePhase = 0;
        this.limbPatterPhase = 0;
        this.rollTuck = 0;
        this._blinkTimer = 2.2;
        this._blinkDur = 0;

        this.capeBillow = 0.28;
        this.capeWavePhase = 0;
        for (let i = 0; i < BUDDY_RIM_COUNT; i++) {
            this.rimDisp[i] = 0;
            this.rimVel[i] = 0;
        }
        this._rebuildContour(0, 0, 1, 0, 0, 0, false, 0, -1);
        this._resetScarfAt(x, y, -1, 0.2);
        this._resetHatAt(x, y, -1, -0.35);
    }

    private _resetScarfAt(x: number, y: number, tailDirX: number, tailDirY: number): void {
        const dLen = Math.hypot(tailDirX, tailDirY) || 1;
        const ux = tailDirX / dLen;
        const uy = tailDirY / dLen;
        const px = -uy;
        const py = ux;
        const nx = x + ux * 8.0;
        const ny = y + 2.5;
        for (let i = 0; i < BUDDY_SCARF_NODES; i++) {
            const frac = i / (BUDDY_SCARF_NODES - 1);
            // Graceful initial S-curve ribbon drape (zero stiff stick!)
            const sCurve = Math.sin(frac * Math.PI * 1.85) * (3.2 + frac * 4.5);
            const sx = nx + ux * i * SCARF_REST_LEN + px * sCurve;
            const sy = ny + uy * i * SCARF_REST_LEN + py * sCurve + frac * 6.5;
            this.scarfX[i] = sx;
            this.scarfY[i] = sy;
            this._scarfPrevX[i] = sx;
            this._scarfPrevY[i] = sy;
        }
        this.scarfInitialized = true;
    }

    private _resetHatAt(x: number, y: number, tailDirX: number, tailDirY: number): void {
        const dLen = Math.hypot(tailDirX, tailDirY) || 1;
        const ux = tailDirX / dLen;
        const uy = tailDirY / dLen;
        const crownX = x + this.localContourX[12];
        const crownY = y + this.localContourY[12] + 3;
        this.hatX[0] = crownX;
        this.hatY[0] = crownY;
        this._hatPrevX[0] = crownX;
        this._hatPrevY[0] = crownY;
        // S-curved cozy wizard hat peak rising upward-back then drooping gently at tip
        const offsetsX = [0, ux * 5.2, ux * 13.5, ux * 21.5];
        const offsetsY = [0, -10.5 + uy * 2.0, -14.5 + uy * 3.5, -10.0 + uy * 5.0];
        for (let i = 1; i < BUDDY_HAT_NODES; i++) {
            const hx = crownX + offsetsX[i];
            const hy = crownY + offsetsY[i];
            this.hatX[i] = hx;
            this.hatY[i] = hy;
            this._hatPrevX[i] = hx;
            this._hatPrevY[i] = hy;
        }
        this.hatInitialized = true;
    }

    /**
     * Injects a volume-preserving directional impact impulse into the 16-node jelly rim + sprout + face lag!
     * Contact side flattens cleanly inward while perpendicular cheeks bulge outward and oscillate like mochi.
     */
    public applyImpact(nx: number, ny: number, strength: number, squintDur = 0.16): void {
        const len = Math.hypot(nx, ny) || 1;
        const ux = nx / len; // surface normal pointing FROM surface INTO Buddy
        const uy = ny / len;
        const imp = Math.max(0.15, Math.min(1.6, strength));

        for (let i = 0; i < BUDDY_RIM_COUNT; i++) {
            // cosA = +1 on side facing away from surface, -1 on contact side touching surface!
            const cosA = this.rimCos[i] * ux + this.rimSin[i] * uy;
            // Second harmonic cos(2A) = 2*cosA^2 - 1 flattens both poles & bulges equator,
            // biased stronger on the actual contact side (cosA < 0)!
            const contactBias = cosA < 0 ? 1.38 : 0.72;
            const radialPush = -(2 * cosA * cosA - 1) * imp * 6.8 * contactBias;
            this.rimVel[i] += radialPush * 16.5;
            this.rimDisp[i] = Math.max(-9, Math.min(9, this.rimDisp[i] + radialPush * 0.28));
        }

        // Face inertia compresses briefly toward the impact surface, then rebounds!
        this._faceLagVx -= ux * imp * 85;
        this._faceLagVy -= uy * imp * 85;
        // Bell charm whips cleanly with the rebound impulse
        this.sproutVel += (-ux * 10.5 + (uy < 0 ? 3.5 : -2.5) * this.facing) * imp;
        // Elastic ripple kick through the flowing rainbow cape & floppy wizard hat tip on impact!
        if (this.scarfInitialized) {
            for (let i = 2; i < BUDDY_SCARF_NODES; i++) {
                const w = (i / (BUDDY_SCARF_NODES - 1)) * imp * 3.6;
                this._scarfPrevX[i] -= ux * w * 0.6;
                this._scarfPrevY[i] -= uy * w * 1.1;
            }
        }
        if (this.hatInitialized) {
            for (let i = 1; i < BUDDY_HAT_NODES; i++) {
                const w = (i / (BUDDY_HAT_NODES - 1)) * imp * 3.2;
                this._hatPrevY[i] -= uy * w;
            }
        }
        if (squintDur > this.bounceSquintTimer) {
            this.bounceSquintTimer = squintDur;
        }
    }

    /** Cleanly warps Buddy's cape & wizard hat + triggers portal squeeze jelly pinch with zero cloth stretching glitch! */
    public onPortalWarp(newX: number, newY: number, exitVx: number, exitVy: number): void {
        const spd = Math.hypot(exitVx, exitVy) || 1;
        const ux = exitVx / spd;
        const uy = exitVy / spd;
        // Elongate along exit axis, pinch perpendicular!
        for (let i = 0; i < BUDDY_RIM_COUNT; i++) {
            const cosA = this.rimCos[i] * ux + this.rimSin[i] * uy;
            const pinch = (2 * cosA * cosA - 1) * 7.2;
            this.rimDisp[i] = Math.max(-8.5, Math.min(8.5, pinch));
            this.rimVel[i] = pinch * 12;
        }
        this._resetScarfAt(newX, newY, -ux, -uy);
        this._resetHatAt(newX, newY, -ux, -uy);
        this.sproutAngle = Math.max(-0.95, Math.min(0.95, -ux * 0.85));
        this.sproutVel = -ux * 6;
        this._prevVx = exitVx;
        this._prevVy = exitVy;
        this._anchorX = newX;
        this._anchorY = newY;
    }

    /** Steps all soft-body, Verlet scarf, sprout, limb & emotion physics at fixed 60Hz (NaN-proof!). */
    public step(dt: number, input: BuddyRigInput): void {
        const safeDt = Math.max(0.001, Math.min(0.05, Number.isFinite(dt) ? dt : 1 / 60));
        const speed = Math.hypot(input.vx, input.vy);

        // Guard large position jumps (e.g. instant reset or stage load)
        if (!this.scarfInitialized || !this.hatInitialized || Math.hypot(input.x - this._anchorX, input.y - this._anchorY) > 150) {
            const dirX = speed > 25 ? -input.vx / speed : -this.facing;
            const dirY = speed > 25 ? -input.vy / speed : 0.16;
            this._resetScarfAt(input.x, input.y, dirX, dirY);
            this._resetHatAt(input.x, input.y, dirX, -0.35);
        }
        this._anchorX = input.x;
        this._anchorY = input.y;

        // 1. Facing & Acceleration Impulse for Secondary Motion
        if (input.simulating && !input.levelWon) {
            if (input.vx > 24) this.facing = 1;
            else if (input.vx < -24) this.facing = -1;
        } else if (!input.simulating && input.cursorNear) {
            if (input.lookTargetX < input.x - 36) this.facing = -1;
            else if (input.lookTargetX > input.x + 18) this.facing = 1;
        } else if (!input.simulating) {
            this.facing = 1;
        }

        const accX = Math.max(-2400, Math.min(2400, (input.vx - this._prevVx) / safeDt));
        const accY = Math.max(-2400, Math.min(2400, (input.vy - this._prevVy) / safeDt));
        this._prevVx = input.vx;
        this._prevVy = input.vy;

        // 2. Expressive Emotion State Machine
        if (this.bounceSquintTimer > 0) {
            this.bounceSquintTimer = Math.max(0, this.bounceSquintTimer - safeDt);
        }
        if (input.levelFailed) {
            this.emotion = 'dizzy';
        } else if (input.levelWon) {
            this.emotion = 'victory';
        } else if (input.launchWindup) {
            this.emotion = 'crouch';
        } else if (!input.simulating) {
            if (input.previewExcited) this.emotion = 'excited_preview';
            else if (input.cursorNear) this.emotion = 'curious';
            else this.emotion = 'idle';
        } else if (input.stalled) {
            this.emotion = 'stalled';
        } else if (input.crystalPanic > 0.22) {
            this.emotion = 'panic';
        } else if (this.bounceSquintTimer > 0.02 || input.bounceTint > 0.65) {
            this.emotion = 'bounce';
        } else if (input.boostTint > 0.35 || speed > 580) {
            this.emotion = 'boost';
        } else if (input.inGravityWell && input.gravityIntensity > 0.32) {
            this.emotion = 'gravity_awe';
        } else if (input.rolling) {
            this.emotion = 'roll';
        } else {
            this.emotion = 'soar';
        }

        // 3. Natural Blink Cycle (suppressed on dramatic emotions)
        const suppressBlink =
            this.emotion === 'panic' ||
            this.emotion === 'bounce' ||
            this.emotion === 'victory' ||
            this.emotion === 'dizzy' ||
            this.emotion === 'crouch';
        if (suppressBlink) {
            this.blinkT = 0;
            this._blinkDur = 0;
        } else if (this._blinkDur > 0) {
            this._blinkDur -= safeDt;
            const prog = 1 - Math.max(0, this._blinkDur) / 0.13;
            this.blinkT = Math.sin(prog * Math.PI);
        } else {
            this.blinkT = 0;
            this._blinkTimer -= safeDt;
            if (this._blinkTimer <= 0) {
                this._blinkDur = 0.13;
                this._blinkTimer = 2.4 + ((Math.sin(input.time * 7.3 + input.x * 0.03) + 1) * 1.4);
            }
        }

        // 4. Real-Time Smooth Eye Gaze Tracking
        const ldx = input.lookTargetX - input.x;
        const ldy = input.lookTargetY - input.y;
        const lDist = Math.hypot(ldx, ldy) || 1;
        const lookMag = Math.min(1, lDist / 160);
        const tLookX = (ldx / lDist) * lookMag;
        const tLookY = (ldy / lDist) * lookMag;
        const lookRate = Math.min(1, safeDt * 12);
        this.lookX += (tLookX - this.lookX) * lookRate;
        this.lookY += (tLookY - this.lookY) * lookRate;

        // 5. Cheek Blush & Dew Glow & Limb Patter / Roll Tuck
        const targetBlush =
            this.emotion === 'victory' || this.emotion === 'excited_preview'
                ? 0.85
                : this.emotion === 'boost' || this.emotion === 'bounce'
                  ? 0.72
                  : this.emotion === 'panic'
                    ? 0.25
                    : 0.52;
        this.cheekBlush += (targetBlush - this.cheekBlush) * Math.min(1, safeDt * 8);

        const targetDew =
            input.fullStars || this.emotion === 'victory'
                ? 1.0
                : this.emotion === 'excited_preview' || this.emotion === 'boost'
                  ? 0.85
                  : this.emotion === 'gravity_awe'
                    ? 0.72
                    : 0.4;
        this.dewGlow += (targetDew - this.dewGlow) * Math.min(1, safeDt * 7);

        const targetCrouch = input.launchWindup ? Math.sin(Math.min(1, input.launchWindupRatio) * Math.PI * 0.5) : 0;
        this.crouchAmount += (targetCrouch - this.crouchAmount) * Math.min(1, safeDt * 24);

        const targetTuck =
            input.simulating && !input.levelWon && input.rolling && input.rollingSpeed > 340
                ? Math.min(1, (input.rollingSpeed - 340) / 280)
                : 0;
        this.rollTuck += (targetTuck - this.rollTuck) * Math.min(1, safeDt * 10);

        if (input.simulating && input.rolling) {
            this.limbPatterPhase += (input.rollingSpeed / ORBIT_BALL_RADIUS) * safeDt * 1.15;
        } else if (this.emotion === 'panic') {
            this.limbPatterPhase += safeDt * 22;
        } else if (this.emotion === 'victory') {
            this.limbPatterPhase += safeDt * 14;
        } else {
            this.limbPatterPhase += safeDt * 4.5;
        }

        if (this.emotion === 'curious') {
            this.wavePhase += safeDt * 9.5;
        } else {
            this.wavePhase = 0;
        }

        // 6. Inertial Face Lag Spring (gives delicious mochi follow-through!)
        const fTargetX = Math.max(-3.6, Math.min(3.6, -accX * 0.0014 + input.vx * 0.0022));
        const fTargetY = Math.max(-3.2, Math.min(3.2, -accY * 0.0014 + input.vy * 0.0018));
        this._faceLagVx += ((fTargetX - this.faceLagX) * 210 - this._faceLagVx * 17) * safeDt;
        this._faceLagVy += ((fTargetY - this.faceLagY) * 210 - this._faceLagVy * 17) * safeDt;
        this.faceLagX = Math.max(-5.5, Math.min(5.5, this.faceLagX + this._faceLagVx * safeDt));
        this.faceLagY = Math.max(-5.5, Math.min(5.5, this.faceLagY + this._faceLagVy * safeDt));

        // 7. Spring-Pendulum Twin-Leaf Sprout Physics
        let sproutTarget = 0;
        if (input.inWind) {
            sproutTarget += Math.max(-0.75, Math.min(0.75, input.windFx * 0.0022));
        }
        if (input.simulating && !input.levelWon) {
            sproutTarget += Math.max(-0.7, Math.min(0.7, -input.vx * 0.00125));
            sproutTarget += Math.sin(input.time * (9 + Math.min(12, speed * 0.02))) * (0.06 + Math.min(0.14, speed * 0.0002));
        } else if (this.emotion === 'excited_preview') {
            sproutTarget = Math.sin(input.time * 8.5) * 0.16;
        } else if (this.emotion === 'curious') {
            sproutTarget = Math.max(-0.24, Math.min(0.24, this.lookX * 0.25));
        } else {
            sproutTarget = Math.sin(input.time * 3.1) * 0.08;
        }
        if (this.emotion === 'panic') {
            sproutTarget = Math.sin(input.time * 48) * 0.12;
        }
        const inertiaTorque = Math.max(-18, Math.min(18, -accX * 0.009));
        const sproutK = this.emotion === 'panic' ? 320 : 165;
        const sproutDamp = this.emotion === 'panic' ? 14 : 11.5;
        const sproutAcc = (sproutTarget - this.sproutAngle) * sproutK - this.sproutVel * sproutDamp + inertiaTorque;
        this.sproutVel += sproutAcc * safeDt;
        this.sproutAngle = Math.max(-1.05, Math.min(1.05, this.sproutAngle + this.sproutVel * safeDt));

        const targetSpread =
            this.emotion === 'victory' || this.emotion === 'excited_preview'
                ? 0.88
                : this.emotion === 'panic'
                  ? 0.18
                  : this.emotion === 'boost'
                    ? 0.34
                    : 0.56 + Math.sin(input.time * 3.6) * 0.05;
        this.leafSpread += (targetSpread - this.leafSpread) * Math.min(1, safeDt * 10);

        // 8. Smooth Aerodynamic Stretch & Body Tilt
        const targetStretch =
            input.simulating && !input.levelWon && speed > 140
                ? 1 + Math.min(0.24, ((speed - 140) / 760) * 0.24) * (1 - this.rollTuck * 0.5)
                : 1;
        this.stretchScale += (targetStretch - this.stretchScale) * Math.min(1, safeDt * 12);
        if (speed > 40) {
            this.stretchAngle = Math.atan2(input.vy, input.vx);
        }

        let targetTilt = 0;
        if (this.emotion === 'victory') {
            targetTilt = Math.sin(input.time * 13) * 0.22;
        } else if (input.simulating) {
            if (input.rolling && input.contactNy < -0.25) {
                const slope = Math.max(-0.52, Math.min(0.52, Math.atan2(input.contactNx, -input.contactNy)));
                const rollWobble = Math.sin(input.rot * 0.7) * (0.12 + this.rollTuck * 0.18);
                targetTilt = slope + rollWobble;
            } else {
                targetTilt = Math.max(-0.38, Math.min(0.38, input.vy * 0.00085)) * this.facing;
            }
        } else if (this.emotion === 'excited_preview') {
            targetTilt = Math.sin(input.time * 6.4) * 0.1;
        } else if (this.emotion === 'curious') {
            targetTilt = Math.max(-0.14, Math.min(0.14, this.lookX * 0.14));
        } else {
            targetTilt = Math.sin(input.time * 3.2) * 0.04;
        }
        this.bodyTilt += (targetTilt - this.bodyTilt) * Math.min(1, safeDt * 13);

        // 9. 16-Node Coupled Soft-Body Jelly Rim Wave Solver!
        const kRadial = 265;
        const kNeighbor = 135;
        const rimDamp = 13.5;
        // Gentle idle breathing / excited bounce harmonic drive
        const breathFreq = this.emotion === 'excited_preview' ? 6.4 : 3.4;
        const breathAmp = !input.simulating && !input.launchWindup ? (this.emotion === 'excited_preview' ? 1.45 : 0.62) : 0;
        const breathWave = Math.sin(input.time * breathFreq) * breathAmp;

        for (let i = 0; i < BUDDY_RIM_COUNT; i++) {
            const prevI = (i - 1 + BUDDY_RIM_COUNT) % BUDDY_RIM_COUNT;
            const nextI = (i + 1) % BUDDY_RIM_COUNT;
            const d = this.rimDisp[i];
            const laplacian = (this.rimDisp[prevI] + this.rimDisp[nextI]) * 0.5 - d;
            // Subtle inertial jelly pull from sudden accelerations
            const accelPull = -(this.rimCos[i] * accX + this.rimSin[i] * accY) * 0.00075;
            const f = -d * kRadial + laplacian * kNeighbor - this.rimVel[i] * rimDamp + accelPull * 42;
            this.rimVel[i] += f * safeDt;
        }
        for (let i = 0; i < BUDDY_RIM_COUNT; i++) {
            this.rimDisp[i] = Math.max(-8.5, Math.min(8.5, this.rimDisp[i] + this.rimVel[i] * safeDt));
            if (!Number.isFinite(this.rimDisp[i])) {
                this.rimDisp[i] = 0;
                this.rimVel[i] = 0;
            }
        }

        this._rebuildContour(
            breathWave,
            this.crouchAmount,
            this.stretchScale,
            this.stretchAngle,
            this.bodyTilt,
            input.crystalPanic,
            input.rolling,
            input.contactNx,
            input.contactNy
        );

        // 10. 7-Node Verlet Cloth Billowing Rainbow Cape + 4-Node Flexible Starry Wizard Nightcap!
        this._stepScarf(safeDt, input, speed);
        this._stepWizardHat(safeDt, input, speed);
    }

    private _rebuildContour(
        breathWave: number,
        crouch: number,
        stretch: number,
        stretchAng: number,
        tilt: number,
        panic: number,
        rolling: boolean,
        cnx: number,
        cny: number
    ): void {
        const baseR = ORBIT_BALL_RADIUS;
        const cosS = Math.cos(stretchAng);
        const sinS = Math.sin(stretchAng);
        const invStretch = 1 / Math.sqrt(Math.max(0.5, stretch));
        const crouchSx = 1 + crouch * 0.26 - panic * 0.05;
        const crouchSy = 1 - crouch * 0.25 + panic * 0.05;
        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);

        for (let i = 0; i < BUDDY_RIM_COUNT; i++) {
            const ca = this.rimCos[i];
            const sa = this.rimSin[i];
            // Adorable slightly plump mochi/droplet base contour (wider warm cheeks at bottom, soft round crown!)
            const mochiBase = baseR * (1 + 0.065 * sa - 0.03 * (ca * ca - sa * sa) * (sa < 0 ? 1 : -0.4));
            // Add breathing harmonic (horizontal bulge <-> vertical lift)
            const breathDelta = breathWave * (ca * ca - sa * sa);
            let r = mochiBase + this.rimDisp[i] + breathDelta;

            // Continuous gentle surface contact flattening when rolling!
            if (rolling) {
                const dotN = ca * cnx + sa * cny;
                if (dotN < -0.45) {
                    const flatT = (-dotN - 0.45) / 0.55;
                    r -= flatT * 2.5;
                }
            }

            r = Math.max(baseR * 0.58, Math.min(baseR * 1.48, r));
            let lx = ca * r * crouchSx;
            let ly = sa * r * crouchSy + crouch * 4.8;

            // Apply gentle body tilt
            const rx = lx * cosT - ly * sinT;
            const ry = lx * sinT + ly * cosT;
            lx = rx;
            ly = ry;

            // Apply velocity-aligned aerodynamic stretch
            if (Math.abs(stretch - 1) > 0.005) {
                const along = lx * cosS + ly * sinS;
                const perp = -lx * sinS + ly * cosS;
                const sa2 = along * stretch;
                const sp2 = perp * invStretch;
                lx = sa2 * cosS - sp2 * sinS;
                ly = sa2 * sinS + sp2 * cosS;
            }

            this.localContourX[i] = lx;
            this.localContourY[i] = ly;
        }
    }

    private _stepScarf(dt: number, input: BuddyRigInput, speed: number): void {
        // Anchor Node 0 snugly tucked behind Buddy's trailing shoulder edge for seamless emergence!
        const speedDirX = speed > 40 ? -input.vx / speed : -this.facing;
        const speedDirY = speed > 40 ? -input.vy / speed : 0.14;
        const anchorX = input.x + speedDirX * 8.0;
        const anchorY = input.y + 2.5 + speedDirY * 3.0 + this.crouchAmount * 3.0;
        this.scarfX[0] = anchorX;
        this.scarfY[0] = anchorY;
        this._scarfPrevX[0] = anchorX;
        this._scarfPrevY[0] = anchorY;

        // Smooth integrated traveling S-wave phase (zero jitter!) + aerodynamic streamline factor!
        const windSpeedBoost = input.inWind ? Math.hypot(input.windFx, input.windFy) * 0.52 : 0;
        const effAirSpeed = speed + windSpeedBoost;
        const waveFreq = 5.4 + Math.min(18.0, effAirSpeed * 0.034);
        this.capeWavePhase = (this.capeWavePhase + dt * waveFreq) % (Math.PI * 200);
        const targetBillow = input.simulating
            ? Math.min(1.0, 0.35 + effAirSpeed / 400 + (input.boostTint > 0.1 ? 0.25 : 0))
            : this.emotion === 'excited_preview'
              ? 0.54
              : 0.28;
        this.capeBillow += (targetBillow - this.capeBillow) * Math.min(1, dt * 8.5);

        const dtSq = dt * dt;
        const drag = input.simulating ? 0.87 : 0.85;
        // Gentle aerodynamic streamline aligning cape along inverse velocity trail while preserving graceful turn arcs!
        const inFlight = input.simulating && !input.levelWon;
        const streamPull = inFlight ? 165 + Math.min(480, effAirSpeed * 0.72) : 130 + Math.sin(input.time * 2.1) * 32;
        const baseWindX = (input.inWind ? input.windFx * 1.9 : 0) + speedDirX * streamPull;
        const gravDroop = inFlight ? Math.max(8, 58 - effAirSpeed * 0.1) : 78;
        const baseWindY =
            (input.inWind ? input.windFy * 1.9 : 0) +
            speedDirY * streamPull +
            (input.inGravityWell ? -30 : gravDroop);

        // Perpendicular flutter normal for crisp traveling anime S-wave silk ripples (~1.35 full waves along the 11 nodes!)
        const perpX = -speedDirY;
        const perpY = speedDirX;

        for (let i = 1; i < BUDDY_SCARF_NODES; i++) {
            const x = this.scarfX[i];
            const y = this.scarfY[i];
            const vx = (x - this._scarfPrevX[i]) * drag;
            const vy = (y - this._scarfPrevY[i]) * drag;
            this._scarfPrevX[i] = x;
            this._scarfPrevY[i] = y;

            const frac = i / (BUDDY_SCARF_NODES - 1);
            // Sleek progressive S-wave: calm at collar (0), graceful flowing sine ripple through body & trailing star tip!
            const waveAmp = (165 + Math.min(640, effAirSpeed * 0.95)) * Math.pow(frac, 0.92);
            const primaryS = Math.sin(this.capeWavePhase - i * 0.78) * waveAmp;
            const harmonicS = Math.sin(this.capeWavePhase * 1.65 - i * 1.42) * waveAmp * 0.22;
            const totalFlutter = primaryS + harmonicS;

            this.scarfX[i] = x + vx + (baseWindX + perpX * totalFlutter) * dtSq;
            this.scarfY[i] = y + vy + (baseWindY + perpY * totalFlutter) * dtSq;
        }

        // 5 Distance constraint passes + gentle anti-kink relaxation for silky streamlined S-curves!
        for (let iter = 0; iter < 5; iter++) {
            this.scarfX[0] = anchorX;
            this.scarfY[0] = anchorY;
            for (let i = 0; i < BUDDY_SCARF_NODES - 1; i++) {
                const x0 = this.scarfX[i];
                const y0 = this.scarfY[i];
                const x1 = this.scarfX[i + 1];
                const y1 = this.scarfY[i + 1];
                const dx = x1 - x0;
                const dy = y1 - y0;
                const d = Math.hypot(dx, dy) || 0.001;
                const diff = (d - SCARF_REST_LEN) / d;
                if (i === 0) {
                    this.scarfX[i + 1] -= dx * diff;
                    this.scarfY[i + 1] -= dy * diff;
                } else {
                    this.scarfX[i] += dx * diff * 0.34;
                    this.scarfY[i] += dy * diff * 0.34;
                    this.scarfX[i + 1] -= dx * diff * 0.66;
                    this.scarfY[i + 1] -= dy * diff * 0.66;
                }
            }
        }
        // Subtle 1-pass Laplacian curvature smoothing on interior nodes to eliminate any micro-kinks on sharp bounces
        for (let i = 1; i < BUDDY_SCARF_NODES - 1; i++) {
            const mx = (this.scarfX[i - 1] + this.scarfX[i + 1]) * 0.5;
            const my = (this.scarfY[i - 1] + this.scarfY[i + 1]) * 0.5;
            this.scarfX[i] += (mx - this.scarfX[i]) * 0.14;
            this.scarfY[i] += (my - this.scarfY[i]) * 0.14;
        }

        // Final NaN / runaway safety clamp
        for (let i = 1; i < BUDDY_SCARF_NODES; i++) {
            if (!Number.isFinite(this.scarfX[i]) || !Number.isFinite(this.scarfY[i])) {
                this._resetScarfAt(input.x, input.y, speedDirX, speedDirY);
                break;
            }
        }
    }

    /** Simulates Buddy's 4-node floppy twilight-indigo starry wizard nightcap trailing dynamically behind the crown! */
    private _stepWizardHat(dt: number, input: BuddyRigInput, speed: number): void {
        const crownX = input.x + this.localContourX[12];
        const crownY = input.y + this.localContourY[12] + 3.5;
        this.hatX[0] = crownX;
        this.hatY[0] = crownY;
        this._hatPrevX[0] = crownX;
        this._hatPrevY[0] = crownY;

        const dtSq = dt * dt;
        const drag = 0.84;
        const trailX = speed > 45 ? -input.vx / speed : -this.facing;
        const trailY = speed > 45 ? -input.vy / speed : 0.05;
        const effSpeed = speed + (input.inWind ? Math.hypot(input.windFx, input.windFy) * 0.5 : 0);

        for (let i = 1; i < BUDDY_HAT_NODES; i++) {
            const x = this.hatX[i];
            const y = this.hatY[i];
            const vx = (x - this._hatPrevX[i]) * drag;
            const vy = (y - this._hatPrevY[i]) * drag;
            this._hatPrevX[i] = x;
            this._hatPrevY[i] = y;

            // Node 1 stands proudly upright forming the plump wizard hat dome; Nodes 2-3 flop into the iconic S-curl!
            const stiffPull = i === 1 ? 185 : i === 2 ? 95 : 52;
            const restLocalX =
                i === 1
                    ? trailX * (4.5 + Math.min(5.5, effSpeed * 0.01))
                    : i === 2
                      ? trailX * (13.5 + Math.min(7.5, effSpeed * 0.012))
                      : trailX * (21.5 + Math.min(9.0, effSpeed * 0.014));
            const restLocalY =
                i === 1
                    ? -10.5 + trailY * 2.5
                    : i === 2
                      ? -13.5 + trailY * 4.5 + Math.sin(this.capeWavePhase * 0.9 - 0.8) * (1.2 + this.capeBillow * 2.4)
                      : -8.5 + trailY * 6.0 + Math.sin(this.capeWavePhase * 0.9 - 1.8) * (1.8 + this.capeBillow * 3.8);

            const targetX = crownX + restLocalX;
            const targetY = crownY + restLocalY;
            let fx = (targetX - x) * stiffPull;
            let fy = (targetY - y) * stiffPull;
            if (input.inWind) {
                fx += input.windFx * (0.45 + i * 0.35);
                fy += input.windFy * (0.45 + i * 0.35);
            }
            if (this.emotion === 'dizzy') {
                fy += i * 45; // cozy droopy bonked hat on fail!
            }
            this.hatX[i] = x + vx + fx * dtSq;
            this.hatY[i] = y + vy + fy * dtSq;
        }

        // 3 Distance constraint passes keep hat proportions crisp & unstretchable
        for (let iter = 0; iter < 3; iter++) {
            this.hatX[0] = crownX;
            this.hatY[0] = crownY;
            for (let i = 0; i < BUDDY_HAT_NODES - 1; i++) {
                const segRest = i === 0 ? HAT_REST_LEN * 1.15 : i === 1 ? HAT_REST_LEN * 1.05 : HAT_REST_LEN * 0.92;
                const x0 = this.hatX[i];
                const y0 = this.hatY[i];
                const x1 = this.hatX[i + 1];
                const y1 = this.hatY[i + 1];
                const dx = x1 - x0;
                const dy = y1 - y0;
                const d = Math.hypot(dx, dy) || 0.001;
                const diff = (d - segRest) / d;
                if (i === 0) {
                    this.hatX[i + 1] -= dx * diff;
                    this.hatY[i + 1] -= dy * diff;
                } else {
                    this.hatX[i] += dx * diff * 0.35;
                    this.hatY[i] += dy * diff * 0.35;
                    this.hatX[i + 1] -= dx * diff * 0.65;
                    this.hatY[i + 1] -= dy * diff * 0.65;
                }
            }
            // Keep Node 1's wizard peak cleanly elevated above the crown even during steep upward trampoline vaults!
            if (this.hatY[1] > crownY - 6.8) {
                this.hatY[1] = crownY - 6.8;
            }
        }

        for (let i = 1; i < BUDDY_HAT_NODES; i++) {
            if (!Number.isFinite(this.hatX[i]) || !Number.isFinite(this.hatY[i])) {
                this._resetHatAt(input.x, input.y, trailX, -0.35);
                break;
            }
        }
    }
}
