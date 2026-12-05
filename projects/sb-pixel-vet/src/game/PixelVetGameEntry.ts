import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { StageViewport } from '../framework/mvp/StageViewport';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import {
    ForeignObject,
    PATIENT_SPECS,
    PixelVetAudio,
    PixelVetModel,
    VET_FIXED_DT,
    VET_MAX_FRAME_DT,
} from './PixelVetModel';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

interface PixelSpark {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    color: string;
    size: number;
    life: number;
    maxLife: number;
}

/**
 * 1:1 Recreation of 00:21 (@rocksymiguel) "疯狂像素动物医院 / Pixel Animal Surgery Theater"
 * Faithful crisp dark sci-fi pixel operating room, Gary the Giraffe lying symmetrically with oxygen tube,
 * "This is Gary. Click him to continue.", left DNA console, right cyan bio-tank & surgical clipboard,
 * top 20% orange pixel progress & live scrolling ECG monitor, plus 4 complete hands-on animal surgeries!
 */
export class PixelVetGameEntry extends BaseGameEntry {
    private _vp!: StageViewport;
    private _layer!: Laya.Sprite;
    private readonly _model = new PixelVetModel();
    private readonly _sfx = new PixelVetAudio();

    private _time = 0;
    private _accum = 0;
    private _pointerDown = false;
    private _pointerX = W * 0.5;
    private _pointerY = H * 0.5;
    private _prevPointerX = W * 0.5;
    private _prevPointerY = H * 0.5;
    private _draggedObj: ForeignObject | null = null;
    private _ecgBeepTimer = 0;
    private _shake = 0;
    private readonly _sparks: PixelSpark[] = [];
    private _sparkCursor = 0;
    private _keyDownHandler!: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._vp = new StageViewport(this.root, '#0E1522');
        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._layer.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._vp.content.addChild(this._layer);

        for (let i = 0; i < 80; i++) {
            this._sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, color: '#22D3EE', size: 6, life: 0, maxLife: 0.4 });
        }

        this._model.loadPatient(0);

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onUp);

        this._keyDownHandler = (e: KeyboardEvent) => {
            if (e.code === 'Space') {
                e.preventDefault();
                this._sfx.unlock();
                if (this._model.step === 'intro') {
                    this._model.beginSurgery();
                    this._sfx.playBeep(740, 0.1);
                } else if (this._model.step === 'complete') {
                    this._model.loadPatient((this._model.patientIndex + 1) % PATIENT_SPECS.length);
                } else if (this._model.step === 'failed') {
                    this._model.loadPatient(this._model.patientIndex);
                } else if (this._model.calmPatient()) {
                    this._sfx.playBeep(560, 0.14, 0.14, 'sine');
                    this._spawnSparks(640, 380, '#4ADE80', 14);
                }
            }
        };
        if (typeof window !== 'undefined') window.addEventListener('keydown', this._keyDownHandler);

        this.loop.register({ update: (dt: number) => this._onFrame(dt) });
    }

    protected override onStart(): void {
        this._render();
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onUp);
        if (typeof window !== 'undefined') window.removeEventListener('keydown', this._keyDownHandler);
        this._vp?.dispose();
    }

    private _onDown(): void {
        this._sfx.unlock();
        const pt = this._vp.getPointerVirtual();
        this._pointerX = pt.x;
        this._pointerY = pt.y;
        this._prevPointerX = pt.x;
        this._prevPointerY = pt.y;
        this._pointerDown = true;

        // Bottom-right SKIP & BACK pixel buttons (exact 00:21 match!)
        if (pt.x >= W - 155 && pt.x <= W - 20) {
            if (pt.y >= H - 122 && pt.y <= H - 76) {
                this._model.loadPatient((this._model.patientIndex + 1) % PATIENT_SPECS.length);
                this._sfx.playBeep(620);
                return;
            }
            if (pt.y >= H - 68 && pt.y <= H - 22) {
                this._model.loadPatient((this._model.patientIndex + PATIENT_SPECS.length - 1) % PATIENT_SPECS.length);
                this._sfx.playBeep(440);
                return;
            }
        }

        // Right bio-console CALM / DEFIB button (x: 925..1165, y: 545..605)
        if (pt.x >= 925 && pt.x <= 1165 && pt.y >= 545 && pt.y <= 605) {
            if (this._model.calmPatient()) {
                this._sfx.playBeep(560, 0.14, 0.14, 'sine');
                this._spawnSparks(640, 380, '#4ADE80', 14);
            }
            return;
        }

        // Complete / Failed modal click -> Next or Retry
        if (this._model.step === 'complete') {
            this._model.loadPatient((this._model.patientIndex + 1) % PATIENT_SPECS.length);
            this._sfx.playBeep(760);
            return;
        }
        if (this._model.step === 'failed') {
            this._model.loadPatient(this._model.patientIndex);
            this._sfx.playBeep(520);
            return;
        }

        // Exact 00:21 Intro: "This is Gary. Click him to continue."
        if (this._model.step === 'intro') {
            if (pt.x >= 470 && pt.x <= 810 && pt.y >= 130 && pt.y <= 650) {
                this._model.beginSurgery();
                this._sfx.playBeep(780, 0.1);
                this._spawnSparks(pt.x, pt.y, '#22D3EE', 16);
            }
            return;
        }

        // Extract Phase: grab a foreign object inside patient
        if (this._model.step === 'extract') {
            for (const o of this._model.objects) {
                if (!o.extracted && Math.hypot(pt.x - o.x, pt.y - o.y) < 36) {
                    o.dragging = true;
                    this._draggedObj = o;
                    this._sfx.playBeep(660, 0.06);
                    return;
                }
            }
        }

        // Suture Phase: click stitch nodes
        if (this._model.step === 'suture') {
            if (this._model.applySuture(pt.x, pt.y)) {
                this._sfx.playBeep(920, 0.07);
                this._spawnSparks(pt.x, pt.y, '#4ADE80', 10);
                if (this._model.isComplete()) this._sfx.playCuredFanfare();
            }
        }
    }

    private _onMove(): void {
        const pt = this._vp.getPointerVirtual();
        this._prevPointerX = this._pointerX;
        this._prevPointerY = this._pointerY;
        this._pointerX = pt.x;
        this._pointerY = pt.y;

        if (this._model.step === 'extract' && this._draggedObj && this._pointerDown) {
            const speed = Math.hypot(this._pointerX - this._prevPointerX, this._pointerY - this._prevPointerY);
            this._draggedObj.x = pt.x;
            this._draggedObj.y = pt.y;
            // Pulling wildly fast scrapes surgical walls and spikes ECG!
            if (speed > 44) {
                this._model.addStress(6);
                this._shake = 6;
                this._sfx.playBeep(240, 0.08, 0.14, 'sawtooth');
            }
            // Drop into glowing right extraction tray (x >= 870)
            if (pt.x >= 865 && pt.y >= 260 && pt.y <= 530) {
                this._model.completeExtractObject(this._draggedObj);
                this._spawnSparks(pt.x, pt.y, '#FACC15', 18);
                this._sfx.playBeep(980, 0.12);
                this._draggedObj = null;
            }
        } else if (this._model.step === 'suture' && this._pointerDown) {
            if (this._model.applySuture(pt.x, pt.y)) {
                this._sfx.playBeep(940, 0.06);
                this._spawnSparks(pt.x, pt.y, '#4ADE80', 10);
                if (this._model.isComplete()) this._sfx.playCuredFanfare();
            }
        }
    }

    private _onUp(): void {
        this._pointerDown = false;
        if (this._draggedObj && !this._draggedObj.extracted) {
            // Snap back gently if released before tray
            this._draggedObj.x = this._draggedObj.homeX;
            this._draggedObj.y = this._draggedObj.homeY;
            this._draggedObj.dragging = false;
        }
        this._draggedObj = null;
    }

    private _onFrame(rawDt: number): void {
        const dt = Math.min(VET_MAX_FRAME_DT, Math.max(0, rawDt));
        this._accum += dt;
        let steps = 0;
        while (this._accum >= VET_FIXED_DT && steps < 4) {
            this._stepFixed(VET_FIXED_DT);
            this._accum -= VET_FIXED_DT;
            steps++;
        }
        if (steps === 4 && this._accum > VET_FIXED_DT) this._accum = 0;
        this._render();
    }

    private _stepFixed(dt: number): void {
        this._time += dt;
        if (this._shake > 0.1) {
            this._shake = Math.max(0, this._shake - dt * 36);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        this._model.stepTime(dt, this._time);

        // Live ECG monitor gentle hospital beep synchronized to BPM!
        this._ecgBeepTimer -= dt;
        if (this._ecgBeepTimer <= 0) {
            this._ecgBeepTimer = Math.max(0.35, 60 / Math.max(60, this._model.bpm));
            if (this._model.step !== 'intro' && this._model.step !== 'complete') {
                this._sfx.playBeep(this._model.bpm > 130 ? 1120 : 840, 0.04, 0.035, 'sine');
            }
        }

        // Continuous Scan or Laser tool while hovering/holding
        if (this._model.step === 'scan') {
            if (this._model.applyScan(this._pointerX, this._pointerY, dt)) {
                this._sfx.playBeep(1040, 0.1);
                this._spawnSparks(this._pointerX, this._pointerY, '#22D3EE', 14);
            }
        } else if (this._model.step === 'laser' && this._pointerDown) {
            const res = this._model.applyLaser(this._pointerX, this._pointerY, dt);
            if (res.hit && Math.random() < 0.35) {
                this._spawnSparks(this._pointerX, this._pointerY, '#38BDF8', 3);
            }
            if (res.zapped) {
                this._sfx.playBeep(1180, 0.09);
                this._shake = 4.5;
                this._spawnSparks(this._pointerX, this._pointerY, '#C084FC', 14);
            }
        }

        for (const p of this._sparks) {
            if (!p.active) continue;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            if (p.life <= 0) p.active = false;
        }
    }

    private _spawnSparks(x: number, y: number, color: string, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 170;
            p.active = true;
            p.x = x;
            p.y = y;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd;
            p.color = color;
            p.size = 6; // Crisp pixel square sparks!
            p.maxLife = 0.28 + Math.random() * 0.2;
            p.life = p.maxLife;
        }
    }

    // ==================== 1:1 Pixel-Art Sci-Fi Operating Theater Renderer ====================

    private _render(): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Tiled Pixel Operating Room Floor & Walls (exact 00:21 slate-blue grid!)
        this._drawOperatingRoom(g);

        // 2. Left DNA / Bio-Monitor Console + Right Cyan Bio-Tank & Tool Clipboard (exact 00:21 props!)
        this._drawLeftDnaConsole(g);
        this._drawRightBioMachines(g);

        // 3. Central Heavy Steel Operating Table & 4 Overhead Surgical Spotlight Arms!
        this._drawSurgicalTable(g);

        // 4. Pixel Animal Patient (Gary the Giraffe / Chompy / Barnaby / Mochi!)
        this._drawPixelPatient(g);

        // 5. Interactive Surgical Targets (Scan Rings, Foreign Objects, Germs, Stitch Points)
        this._drawSurgicalGameplay(g);

        // 6. Overhead Spotlight Cones & Active Tool Reticle
        this._drawSpotlightsAndCursor(g);

        // 7. Pixel Square Sparks
        for (const p of this._sparks) {
            if (!p.active) continue;
            VfxDraw.withAlpha(g, p.life / p.maxLife, () => {
                g.drawRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size, p.color, '#090D16', 1);
            });
        }

        // 8. Exact 00:21 Top Console HUD + Speech Bubble + Bottom-Right SKIP / BACK
        this._drawHud(g);
    }

    private _drawOperatingRoom(g: Laya.Graphics): void {
        g.drawRect(0, 0, W, H, '#182231');
        // Crisp pixel tile grid floor
        const tile = 48;
        for (let y = 96; y < H; y += tile) {
            for (let x = 0; x < W; x += tile) {
                const alt = ((x / tile + y / tile) | 0) % 2 === 0;
                g.drawRect(x, y, tile, tile, alt ? '#1E2A3C' : '#233146', '#131C29', 2);
            }
        }
        // Top metallic wall panel
        g.drawRect(0, 0, W, 98, '#0F172A', '#334155', 3);
    }

    private _drawLeftDnaConsole(g: Laya.Graphics): void {
        // Exact 00:21 Left Sci-Fi DNA Monitor Table
        const x = 64;
        const y = 225;
        g.drawRect(x, y, 240, 290, '#2B3B52', '#0B111C', 4);
        g.drawRect(x + 14, y + 14, 212, 168, '#0B1624', '#475569', 3);

        // Animated pixel DNA double helix on left half of screen!
        for (let i = 0; i < 10; i++) {
            const sy = y + 32 + i * 14;
            const wave = Math.sin(this._time * 3 + i * 0.65) * 26;
            g.drawLine(x + 68 - wave, sy, x + 68 + wave, sy, '#0E7490', 3);
            g.drawRect(x + 64 - wave, sy - 4, 8, 8, '#22D3EE');
            g.drawRect(x + 64 + wave, sy - 4, 8, 8, '#38BDF8');
        }
        // Right screen bio-bars & status indicators
        for (let i = 0; i < 5; i++) {
            const bw = 34 + Math.sin(this._time * 2.4 + i) * 22;
            g.drawRect(x + 132, y + 34 + i * 24, bw, 12, i === 0 ? '#4ADE80' : '#38BDF8');
        }
        // Bottom button console keys
        for (let k = 0; k < 4; k++) {
            g.drawRect(x + 22 + k * 50, y + 206, 38, 28, k === 0 ? '#22C55E' : k === 1 ? '#FACC15' : '#475569', '#090D16', 2.5);
        }
        VfxDraw.drawText(g, 'BIO-DNA MONITOR', x + 120, y + 252, 'bold 14px PingFang SC', '#94A3B8', 'transparent', 0);
    }

    private _drawRightBioMachines(g: Laya.Graphics): void {
        // Exact 00:21 Upper-Right Glowing Cyan Bio-Cryo Tank!
        const tx = 948;
        const ty = 152;
        g.drawRect(tx, ty, 206, 174, '#2B3B52', '#0B111C', 4);
        // Bubbling cyan cylinder
        g.drawRect(tx + 56, ty + 20, 94, 128, '#0891B2', '#0B111C', 3.5);
        VfxDraw.withAlpha(g, 0.55, () => {
            g.drawRect(tx + 68, ty + 32, 26, 102, '#67E8F9');
        });
        for (let b = 0; b < 4; b++) {
            const by = ty + 136 - ((this._time * 32 + b * 31) % 105);
            g.drawRect(tx + 82 + (b % 2) * 32, by, 10, 10, '#ECFEFF');
        }

        // Exact 00:21 Mid-Right Surgical Tray / Clipboard Drop Zone!
        const trayX = 878;
        const trayY = 346;
        const highlightTray = this._model.step === 'extract' && this._draggedObj !== null;
        g.drawRect(trayX, trayY, 276, 178, highlightTray ? '#134E4A' : '#2B3B52', highlightTray ? '#4ADE80' : '#0B111C', 4);
        // White clipboard sheet with green checkmarks
        g.drawRect(trayX + 20, trayY + 20, 118, 138, '#E2E8F0', '#0B111C', 3);
        g.drawRect(trayX + 54, trayY + 12, 50, 16, '#64748B', '#0B111C', 2);
        const stepDone = [
            this._model.scanNodes.every((n) => n.found),
            this._model.objects.every((o) => o.extracted),
            this._model.germs.every((gm) => gm.zapped),
            this._model.stitches.every((s) => s.closed),
        ];
        const stepLabels = ['1.扫描', '2.钳出', '3.激光', '4.缝合'];
        for (let i = 0; i < 4; i++) {
            const ry = trayY + 42 + i * 28;
            g.drawRect(trayX + 30, ry, 16, 16, stepDone[i] ? '#22C55E' : '#CBD5E1', '#0F172A', 2);
            VfxDraw.drawText(g, stepLabels[i], trayX + 90, ry - 1, 'bold 14px PingFang SC', stepDone[i] ? '#15803D' : '#1E293B', 'transparent', 0);
        }

        // Steel Specimen Drop Pan right next to clipboard
        g.drawRect(trayX + 152, trayY + 28, 106, 122, '#0F172A', highlightTray ? '#FACC15' : '#64748B', 3);
        VfxDraw.drawText(
            g,
            highlightTray ? '松手放入!' : '异物托盘',
            trayX + 205,
            trayY + 76,
            'bold 16px PingFang SC',
            highlightTray ? '#FEF08A' : '#94A3B8',
            'transparent',
            0
        );

        // Calm / Defib Stabilizer Button right underneath tray!
        const danger = this._model.bpm > 125;
        g.drawRect(925, 545, 240, 58, danger ? '#DC2626' : '#0F766E', danger ? '#FEF08A' : '#5EEAD4', 3.5);
        VfxDraw.drawText(
            g,
            danger ? '⚡ 急注稳心剂 [Space]' : '♥ 注射稳心剂 [Space]',
            1045,
            564,
            'bold 18px PingFang SC',
            '#FFFFFF',
            '#090D16',
            2
        );
    }

    private _drawSurgicalTable(g: Laya.Graphics): void {
        // Heavy dark-steel rectangular pixel operating table centered at X=640
        g.drawRect(468, 130, 344, 548, '#334155', '#090D16', 5);
        g.drawRect(492, 152, 296, 504, '#1E293B', '#475569', 3);
        // Side rail handles
        g.drawRect(456, 220, 12, 130, '#64748B', '#090D16', 2.5);
        g.drawRect(812, 220, 12, 130, '#64748B', '#090D16', 2.5);
        g.drawRect(456, 440, 12, 130, '#64748B', '#090D16', 2.5);
        g.drawRect(812, 440, 12, 130, '#64748B', '#090D16', 2.5);

        // Teal oxygen ventilator machine & curved breathing tube (exact 00:21 Gary detail!)
        g.drawRect(780, 210, 44, 70, '#0E7490', '#090D16', 3);
        g.drawLines(0, 0, [780, 242, 725, 248, 668, 256], '#22D3EE', 7);
        g.drawLines(0, 0, [780, 242, 725, 248, 668, 256], '#A5F3FC', 2.5);
    }

    private _drawPixelPatient(g: Laya.Graphics): void {
        const sp = this._model.spec;
        const breathe = Math.sin(this._time * 2.6) * 3;
        const cx = 640;

        // Crisp chunky pixel-art silhouette for each of the 4 animal patients!
        if (sp.species === 'giraffe') {
            // 1:1 GARY THE GIRAFFE from 00:21!
            // Long spotted neck + torso
            g.drawRect(cx - 26, 252, 52, 118, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx - 64 - breathe, 362, 128 + breathe * 2, 196, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx - 40, 396, 80, 132, sp.bellyColor);
            // Symmetrical arms & legs with dark brown hooves!
            g.drawRect(cx - 98, 378, 38, 72, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx + 60, 378, 38, 72, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx - 98, 434, 38, 22, '#451A03', '#090D16', 3);
            g.drawRect(cx + 60, 434, 38, 22, '#451A03', '#090D16', 3);

            g.drawRect(cx - 52, 554, 38, 78, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx + 14, 554, 38, 78, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx - 52, 610, 38, 24, '#451A03', '#090D16', 3);
            g.drawRect(cx + 14, 610, 38, 24, '#451A03', '#090D16', 3);

            // Signature brown giraffe pixel spots!
            const spots = [[-14, 280, 14], [8, 315, 12], [-48, 388, 16], [34, 412, 16], [-42, 488, 14], [36, 504, 15]];
            for (const [dx, sy, sz] of spots) g.drawRect(cx + dx, sy, sz, sz, sp.spotColor);

            // Cute giraffe head + ossicone horns + floppy ears!
            g.drawRect(cx - 32, 162, 14, 34, sp.spotColor, '#090D16', 3);
            g.drawRect(cx + 18, 162, 14, 34, sp.spotColor, '#090D16', 3);
            g.drawRect(cx - 72, 200, 28, 18, sp.bodyColor, '#090D16', 3);
            g.drawRect(cx + 44, 200, 28, 18, sp.bodyColor, '#090D16', 3);
            g.drawRect(cx - 46, 188, 92, 74, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx - 34, 232, 68, 30, '#FEF08A', '#090D16', 3);
        } else {
            // Crocodile / Penguin / Shiba chunky symmetric pixel patients
            g.drawRect(cx - 72 - breathe, 300, 144 + breathe * 2, 265, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx - 46, 336, 92, 195, sp.bellyColor);
            // Paws / Flippers
            g.drawRect(cx - 104, 342, 36, 86, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx + 68, 342, 36, 86, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx - 56, 560, 42, 68, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx + 14, 560, 42, 68, sp.bodyColor, '#090D16', 4);
            // Head
            g.drawRect(cx - 56, 188, 112, 112, sp.bodyColor, '#090D16', 4);
            g.drawRect(cx - 42, 240, 84, 52, sp.bellyColor, '#090D16', 3);
            if (sp.species === 'shiba') {
                g.drawPoly(0, 0, [cx - 56, 192, cx - 26, 192, cx - 44, 152], sp.bodyColor, '#090D16', 4);
                g.drawPoly(0, 0, [cx + 26, 192, cx + 56, 192, cx + 44, 152], sp.bodyColor, '#090D16', 4);
            }
        }

        // Cute eyes: closed peacefully during surgery, happy "^ ^" smiling eyes when cured!
        if (this._model.step === 'complete') {
            VfxDraw.drawText(g, '^   ^', cx, 206, 'bold 26px PingFang SC', '#090D16', 'transparent', 0);
            // Victory pixel cross bandage on belly!
            g.drawRect(cx - 44, 422, 88, 30, '#FEF3C7', '#090D16', 3);
            g.drawRect(cx - 6, 428, 12, 18, '#EF4444');
            g.drawRect(cx - 10, 432, 20, 10, '#EF4444');
        } else {
            g.drawLine(cx - 28, 218, cx - 12, 218, '#090D16', 4);
            g.drawLine(cx + 12, 218, cx + 28, 218, '#090D16', 4);
        }
        // Oxygen mask over snout
        g.drawRect(cx - 16, 244, 32, 20, '#67E8F9', '#090D16', 2.5);
    }

    private _drawSurgicalGameplay(g: Laya.Graphics): void {
        const step = this._model.step;
        if (step === 'scan') {
            for (const n of this._model.scanNodes) {
                const col = n.found ? '#4ADE80' : '#22D3EE';
                VfxDraw.withAlpha(g, n.found ? 0.55 : 0.25 + n.progress * 0.5, () => {
                    g.drawCircle(n.x, n.y, 32, col);
                });
                g.drawCircle(n.x, n.y, 32, undefined, col, 3);
                VfxDraw.drawText(g, n.found ? '✓' : `${Math.round(n.progress * 100)}%`, n.x, n.y - 10, 'bold 16px PingFang SC', '#FFFFFF', '#090D16', 2);
            }
        } else if (step === 'extract') {
            for (const o of this._model.objects) {
                if (o.extracted) continue;
                g.drawRect(o.x - 24, o.y - 18, 48, 36, this._model.spec.objectColor, '#090D16', 3.5);
                VfxDraw.drawText(g, this._model.spec.objectLabel, o.x, o.y - 10, 'bold 14px PingFang SC', '#090D16', 'transparent', 0);
                if (!o.dragging) {
                    VfxDraw.drawArrow(g, o.x + 30, o.y, o.x + 72, o.y, '#FACC15', 7, 16, '#090D16');
                }
            }
        } else if (step === 'laser') {
            for (const gm of this._model.germs) {
                if (gm.zapped) continue;
                g.drawCircle(gm.x, gm.y, 20, '#A855F7', '#090D16', 3);
                g.drawCircle(gm.x - 6, gm.y - 4, 4, '#FEF08A');
                g.drawCircle(gm.x + 6, gm.y - 4, 4, '#FEF08A');
                VfxDraw.drawHpBar(g, gm.x, gm.y - 30, 42, 7, gm.hp / gm.maxHp, '#22D3EE');
            }
        } else if (step === 'suture') {
            for (const st of this._model.stitches) {
                if (st.closed) {
                    g.drawLine(st.x - 16, st.y - 10, st.x + 16, st.y + 10, '#4ADE80', 4);
                    g.drawLine(st.x + 16, st.y - 10, st.x - 16, st.y + 10, '#4ADE80', 4);
                } else {
                    const pulse = 1 + Math.sin(this._time * 8) * 0.14;
                    g.drawCircle(st.x, st.y, 18 * pulse, '#FACC15', '#090D16', 3);
                    VfxDraw.drawText(g, '缝', st.x, st.y - 9, 'bold 14px PingFang SC', '#090D16', 'transparent', 0);
                }
            }
        }
    }

    private _drawSpotlightsAndCursor(g: Laya.Graphics): void {
        // 4 Overhead Surgical Spotlight Heads & Bright Operating Light Cones (exact 00:21!)
        const lamps = [
            { x: 430, y: 175 },
            { x: 850, y: 175 },
            { x: 430, y: 495 },
            { x: 850, y: 495 },
        ];
        for (const l of lamps) {
            VfxDraw.withAlpha(g, 0.1, () => {
                g.drawCircle(640, l.y + 20, 145, '#E0F2FE');
            });
            g.drawCircle(l.x, l.y, 26, '#475569', '#090D16', 3.5);
            g.drawCircle(l.x, l.y, 14, '#E0F2FE');
        }

        // Active pixel tool cursor on operating table
        if (this._model.step === 'scan') {
            VfxDraw.withAlpha(g, 0.22, () => g.drawCircle(this._pointerX, this._pointerY, 54, '#22D3EE'));
            g.drawCircle(this._pointerX, this._pointerY, 54, undefined, '#67E8F9', 3);
        } else if (this._model.step === 'laser' && this._pointerDown) {
            VfxDraw.drawLightning(g, 850, 175, this._pointerX, this._pointerY, '#22D3EE', '#FFFFFF', 5, 6, Math.floor(this._time * 30), 3.5);
        }

        // Brief stress red edge border
        if (this._model.stressFlash > 0) {
            VfxDraw.withAlpha(g, this._model.stressFlash * 0.55, () => {
                g.drawRect(0, 98, 22, H - 98, '#EF4444');
                g.drawRect(W - 22, 98, 22, H - 98, '#EF4444');
            });
        }
    }

    private _drawHud(g: Laya.Graphics): void {
        const prog = this._model.getProgressPercent();
        // Top-Center Exact 00:21 Pixel Console: Stability Bar + Orange "20%" Progress + Scrolling Green ECG!
        g.drawRect(310, 12, 660, 74, '#0B111C', '#475569', 3.5);

        // Left block: Stability HP
        VfxDraw.drawText(g, 'STABILITY', 392, 20, 'bold 13px PingFang SC', '#4ADE80', 'transparent', 0);
        VfxDraw.drawHpBar(g, 392, 54, 136, 18, this._model.stability / 100, this._model.stability < 35 ? '#EF4444' : '#22C55E', '#1E293B', '#090D16');

        // Center block: Orange Progress % (starts at exact "20%" like 00:21!)
        VfxDraw.drawText(g, `${prog}%`, 575, 16, 'bold 26px PingFang SC', '#FB923C', '#090D16', 2.5);
        VfxDraw.drawHpBar(g, 575, 58, 175, 16, prog / 100, '#F97316', '#1E293B', '#090D16');

        // Right block: Live Scrolling Green ECG Heartbeat Monitor!
        g.drawRect(692, 20, 260, 56, '#051412', '#15803D', 2.5);
        const ecgPts: number[] = [];
        const freq = Math.max(1, this._model.bpm / 55);
        for (let i = 0; i <= 36; i++) {
            const x = 700 + i * 6.8;
            const phase = (i * 0.25 + this._time * 3.8 * freq) % 3.2;
            let dy = 0;
            if (phase > 1.2 && phase < 1.38) dy = -18;
            else if (phase >= 1.38 && phase < 1.54) dy = 14;
            else if (phase >= 1.54 && phase < 1.72) dy = -7;
            ecgPts.push(x, 49 + dy);
        }
        g.drawLines(0, 0, ecgPts, this._model.bpm > 130 ? '#EF4444' : '#4ADE80', 2.5);
        VfxDraw.drawText(g, `${Math.round(this._model.bpm)} BPM`, 912, 24, 'bold 13px PingFang SC', this._model.bpm > 130 ? '#FCA5A5' : '#86EFAC', 'transparent', 0);

        // Top-Right Patient Pill ("PATIENT 1 / 4")
        g.drawRect(W - 196, 20, 176, 48, '#1E293B', '#64748B', 3);
        VfxDraw.drawText(g, `PATIENT ${this._model.patientIndex + 1} / ${PATIENT_SPECS.length}`, W - 108, 34, 'bold 17px PingFang SC', '#F8FAFC', 'transparent', 0);

        // Top-Left Title Plaque
        g.drawRect(20, 20, 250, 48, '#1E293B', '#22D3EE', 3);
        VfxDraw.drawText(g, `疯狂像素医院 · ${this._model.spec.nameCn}`, 145, 34, 'bold 16px PingFang SC', '#67E8F9', 'transparent', 0);

        // Exact 00:21 Speech Dialogue Box beside Gary's head!
        g.drawRect(710, 118, 370, 74, '#0B111C', '#F8FAFC', 3);
        VfxDraw.drawText(g, this._model.dialogue, 895, 130, 'bold 17px PingFang SC', '#FFFFFF', 'transparent', 0);
        VfxDraw.drawText(g, this._model.subDialogue, 895, 158, 'bold 13px PingFang SC', '#94A3B8', 'transparent', 0);

        // Exact 00:21 Bottom-Right Pixel SKIP / BACK Buttons!
        g.drawRect(W - 152, H - 122, 132, 44, '#334155', '#090D16', 3.5);
        VfxDraw.drawText(g, 'SKIP ⏭', W - 86, H - 110, 'bold 17px PingFang SC', '#F8FAFC', 'transparent', 0);
        g.drawRect(W - 152, H - 68, 132, 44, '#1E293B', '#090D16', 3.5);
        VfxDraw.drawText(g, '◀ BACK', W - 86, H - 56, 'bold 17px PingFang SC', '#CBD5E1', 'transparent', 0);

        // Victory / Failure Centered Prompt
        if (this._model.step === 'complete' || this._model.step === 'failed') {
            const ok = this._model.step === 'complete';
            g.drawRect(W * 0.5 - 220, H - 146, 440, 118, '#0B111C', ok ? '#4ADE80' : '#EF4444', 4);
            VfxDraw.drawText(g, ok ? `手术成功！评定 ${this._model.grades[this._model.patientIndex]} 级` : '患者心率危急！', W * 0.5, H - 128, 'bold 26px PingFang SC', ok ? '#86EFAC' : '#FCA5A5', 'transparent', 0);
            VfxDraw.drawText(g, ok ? '点击任意处 / Space 接诊下一位动物患者 ▶' : '点击任意处 / Space 立即重试本台手术', W * 0.5, H - 80, 'bold 17px PingFang SC', '#FEF08A', 'transparent', 0);
        }
    }
}
