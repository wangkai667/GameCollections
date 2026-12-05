/**
 * Pure TypeScript surgery state machine & ECG physiology model for 1:1 Video Prototype Recreation #3:
 * 《疯狂像素动物医院》 (00:21 @rocksymiguel) — "This is Gary. Click him to continue."
 */

export const VET_FIXED_DT = 1 / 60;
export const VET_MAX_FRAME_DT = 0.05;

export type VetStep = 'intro' | 'scan' | 'extract' | 'laser' | 'suture' | 'complete' | 'failed';
export type VetToolId = 'scan' | 'tweezers' | 'laser' | 'suture' | 'calm';

export type PatientSpecies = 'giraffe' | 'crocodile' | 'penguin' | 'shiba';

export interface PatientSpec {
    id: number;
    species: PatientSpecies;
    nameEn: string;
    nameCn: string;
    introQuote: string;
    diagnosis: string;
    bodyColor: string;
    spotColor: string;
    bellyColor: string;
    objectLabel: string;
    objectColor: string;
}

export const PATIENT_SPECS: readonly PatientSpec[] = [
    {
        id: 1,
        species: 'giraffe',
        nameEn: 'Gary',
        nameCn: '长颈鹿盖瑞',
        introQuote: 'This is Gary. Click him to continue.',
        diagnosis: '脖子卡进大骨头 + 顽固细菌',
        bodyColor: '#FACC15',
        spotColor: '#B45309',
        bellyColor: '#FEF08A',
        objectLabel: '骨头',
        objectColor: '#F8FAFC',
    },
    {
        id: 2,
        species: 'crocodile',
        nameEn: 'Chompy',
        nameCn: '鳄鱼阿咬',
        introQuote: 'This is Chompy. He ate an alarm clock!',
        diagnosis: '误吞嘀嗒闹钟 + 生锈齿轮',
        bodyColor: '#22C55E',
        spotColor: '#15803D',
        bellyColor: '#BBF7D0',
        objectLabel: '齿轮',
        objectColor: '#F59E0B',
    },
    {
        id: 3,
        species: 'penguin',
        nameEn: 'Barnaby',
        nameCn: '企鹅巴纳比',
        introQuote: 'This is Barnaby. Too much shaved ice!',
        diagnosis: '胃部结冰晶 + 寒霜微菌',
        bodyColor: '#334155',
        spotColor: '#0F172A',
        bellyColor: '#F8FAFC',
        objectLabel: '冰块',
        objectColor: '#67E8F9',
    },
    {
        id: 4,
        species: 'shiba',
        nameEn: 'Mochi',
        nameCn: '柴犬麻薯',
        introQuote: 'This is Mochi. Glowing space pebbles!',
        diagnosis: '误吞发光陨石 + 紫电孢子',
        bodyColor: '#FB923C',
        spotColor: '#C2410C',
        bellyColor: '#FFEDD5',
        objectLabel: '陨石',
        objectColor: '#C084FC',
    },
];

export interface ScanNode {
    x: number;
    y: number;
    progress: number; // 0..1
    found: boolean;
}

export interface ForeignObject {
    id: number;
    x: number;
    y: number;
    homeX: number;
    homeY: number;
    extracted: boolean;
    dragging: boolean;
}

export interface GermTarget {
    id: number;
    x: number;
    y: number;
    baseX: number;
    baseY: number;
    hp: number;
    maxHp: number;
    phase: number;
    zapped: boolean;
}

export interface StitchNode {
    x: number;
    y: number;
    closed: boolean;
}

export class PixelVetModel {
    public patientIndex = 0;
    public step: VetStep = 'intro';
    public activeTool: VetToolId = 'scan';
    public stability = 100;      // 0..100 patient health stability
    public bpm = 74;             // live ECG heart rate (normal 72, danger >135)
    public stressFlash = 0;
    public dialogue = 'This is Gary. Click him to continue.';
    public subDialogue = '点击手术台上的长颈鹿盖瑞开始检查';
    public mistakes = 0;
    public grades: string[] = PATIENT_SPECS.map(() => '-');

    public scanNodes: ScanNode[] = [];
    public objects: ForeignObject[] = [];
    public germs: GermTarget[] = [];
    public stitches: StitchNode[] = [];

    public get spec(): PatientSpec {
        return PATIENT_SPECS[Math.max(0, Math.min(PATIENT_SPECS.length - 1, this.patientIndex))];
    }

    public loadPatient(idx: number): void {
        this.patientIndex = Math.max(0, Math.min(PATIENT_SPECS.length - 1, idx));
        const sp = this.spec;
        this.step = 'intro';
        this.activeTool = 'scan';
        this.stability = 100;
        this.bpm = 74;
        this.stressFlash = 0;
        this.mistakes = 0;
        this.dialogue = sp.introQuote;
        this.subDialogue = `患者：${sp.nameCn}（${sp.diagnosis}）· 点击患者开始手术`;

        this.scanNodes = [
            { x: 640, y: 325, progress: 0, found: false },
            { x: 622, y: 430, progress: 0, found: false },
            { x: 660, y: 505, progress: 0, found: false },
        ];
        this.objects = [
            { id: 1, x: 640, y: 345, homeX: 640, homeY: 345, extracted: false, dragging: false },
            { id: 2, x: 625, y: 448, homeX: 625, homeY: 448, extracted: false, dragging: false },
            { id: 3, x: 658, y: 515, homeX: 658, homeY: 515, extracted: false, dragging: false },
        ];
        const germCount = 4 + Math.min(2, this.patientIndex);
        this.germs = [];
        for (let i = 0; i < germCount; i++) {
            const gx = 602 + (i % 2) * 76 + (i === 2 ? -20 : 0);
            const gy = 330 + Math.floor(i / 2) * 86;
            this.germs.push({
                id: i + 1,
                x: gx,
                y: gy,
                baseX: gx,
                baseY: gy,
                hp: 100,
                maxHp: 100,
                phase: i * 1.4,
                zapped: false,
            });
        }
        this.stitches = [
            { x: 640, y: 355, closed: false },
            { x: 640, y: 415, closed: false },
            { x: 640, y: 475, closed: false },
            { x: 640, y: 535, closed: false },
        ];
    }

    public getProgressPercent(): number {
        if (this.step === 'intro') return 20; // Exact 20% initial screen readout matching 00:21!
        if (this.step === 'complete') return 100;
        const scanDone = this.scanNodes.filter((n) => n.found).length / Math.max(1, this.scanNodes.length);
        const extDone = this.objects.filter((o) => o.extracted).length / Math.max(1, this.objects.length);
        const germDone = this.germs.filter((g) => g.zapped).length / Math.max(1, this.germs.length);
        const stitchDone = this.stitches.filter((s) => s.closed).length / Math.max(1, this.stitches.length);
        return Math.min(99, Math.round(20 + scanDone * 20 + extDone * 25 + germDone * 20 + stitchDone * 15));
    }

    public beginSurgery(): void {
        if (this.step !== 'intro') return;
        this.step = 'scan';
        this.activeTool = 'scan';
        this.dialogue = 'Step 1: X-Ray Scan!';
        this.subDialogue = '在患者身体上移动/按住青色扫描光圈，定位 3 处异常病灶';
    }

    public applyScan(px: number, py: number, dt: number): boolean {
        if (this.step !== 'scan') return false;
        let discoveredAny = false;
        for (const n of this.scanNodes) {
            if (n.found) continue;
            if (Math.hypot(px - n.x, py - n.y) < 58) {
                n.progress = Math.min(1, n.progress + dt * 1.85);
                if (n.progress >= 1) {
                    n.found = true;
                    discoveredAny = true;
                }
            }
        }
        if (this.scanNodes.every((n) => n.found)) {
            this.step = 'extract';
            this.activeTool = 'tweezers';
            this.dialogue = `Step 2: Extract the ${this.spec.objectLabel}!`;
            this.subDialogue = `按住体内${this.spec.objectLabel}平滑拖到右侧回收盘！别扯太快惊吓心跳`;
        }
        return discoveredAny;
    }

    public completeExtractObject(obj: ForeignObject): void {
        obj.extracted = true;
        obj.dragging = false;
        if (this.objects.every((o) => o.extracted)) {
            this.step = 'laser';
            this.activeTool = 'laser';
            this.dialogue = 'Step 3: Zap the Germs!';
            this.subDialogue = '按住/点击扭动的像素微菌，用精准青光激光全部清除！';
        }
    }

    public applyLaser(px: number, py: number, dt: number): { hit: boolean; zapped: boolean } {
        if (this.step !== 'laser') return { hit: false, zapped: false };
        let hit = false;
        let zapped = false;
        for (const g of this.germs) {
            if (g.zapped) continue;
            if (Math.hypot(px - g.x, py - g.y) < 38) {
                hit = true;
                g.hp -= dt * 210;
                if (g.hp <= 0) {
                    g.zapped = true;
                    zapped = true;
                }
            }
        }
        if (this.germs.every((g) => g.zapped)) {
            this.step = 'suture';
            this.activeTool = 'suture';
            this.dialogue = 'Final Step: Suture & Bandage!';
            this.subDialogue = '依次点击/划过 4 个虚线缝合点完成包扎，手术就大功告成！';
        }
        return { hit, zapped };
    }

    public applySuture(px: number, py: number): boolean {
        if (this.step !== 'suture') return false;
        let stitched = false;
        for (const st of this.stitches) {
            if (!st.closed && Math.hypot(px - st.x, py - st.y) < 36) {
                st.closed = true;
                stitched = true;
            }
        }
        if (this.stitches.every((s) => s.closed)) {
            this.step = 'complete';
            const grade = this.mistakes === 0 && this.stability >= 80 ? 'S' : this.stability >= 55 ? 'A' : 'B';
            this.grades[this.patientIndex] = grade;
            this.dialogue = `${this.spec.nameEn} is cured! Grade ${grade}!`;
            this.subDialogue = `${this.spec.nameCn} 手术圆满成功！获得 ${grade} 级妙手回春评定`;
        }
        return stitched;
    }

    public isComplete(): boolean {
        return this.step === 'complete';
    }

    public addStress(amount: number): void {
        this.mistakes++;
        this.bpm = Math.min(185, this.bpm + amount * 1.45);
        this.stability = Math.max(0, this.stability - amount * 0.55);
        this.stressFlash = 0.45;
        if (this.stability <= 0) {
            this.step = 'failed';
            this.dialogue = 'Heart rate critical! Retry!';
            this.subDialogue = '患者紧张过度啦，点重试稳住节奏再来一次！';
        }
    }

    public calmPatient(): boolean {
        if (this.step === 'intro' || this.step === 'complete' || this.step === 'failed') return false;
        this.bpm = Math.max(72, this.bpm - 48);
        this.stability = Math.min(100, this.stability + 14);
        return true;
    }

    public stepTime(dt: number, time: number): void {
        if (this.stressFlash > 0) this.stressFlash = Math.max(0, this.stressFlash - dt);

        if (this.step === 'complete' || this.step === 'failed' || this.step === 'intro') {
            this.bpm += (74 - this.bpm) * Math.min(1, dt * 2);
            return;
        }

        // Natural gentle BPM relaxation unless stressed high
        if (this.bpm > 135) {
            this.stability = Math.max(0, this.stability - dt * 4.5);
            if (this.stability <= 0) {
                this.step = 'failed';
                this.dialogue = 'Heart rate critical! Retry!';
                this.subDialogue = '心率超标！记得随时按 Space 注射稳心剂！';
            }
        }
        this.bpm += (76 - this.bpm) * Math.min(1, dt * 0.42);

        // Wriggle pixel germs organically during laser phase
        if (this.step === 'laser') {
            for (const g of this.germs) {
                if (g.zapped) continue;
                g.x = g.baseX + Math.sin(time * 3.4 + g.phase) * 24;
                g.y = g.baseY + Math.cos(time * 2.8 + g.phase) * 14;
            }
        }
    }
}

export class PixelVetAudio {
    public muted = false;
    private _ctx: AudioContext | null = null;

    public unlock(): void {
        if (this.muted) return;
        const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctx = g.AudioContext ?? g.webkitAudioContext;
        if (!Ctx) return;
        if (!this._ctx) this._ctx = new Ctx();
        if (this._ctx.state === 'suspended') this._ctx.resume().catch(() => {});
    }

    public playBeep(freq = 880, dur = 0.08, vol = 0.1, type: OscillatorType = 'square'): void {
        if (this.muted || !this._ctx) return;
        const now = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.015);
    }

    public playCuredFanfare(): void {
        if (this.muted || !this._ctx) return;
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            if (!this._ctx) return;
            const t = this._ctx.currentTime + i * 0.08;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(f, t);
            g.gain.setValueAtTime(0.09, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
            osc.connect(g);
            g.connect(this._ctx.destination);
            osc.start(t);
            osc.stop(t + 0.27);
        });
    }
}
