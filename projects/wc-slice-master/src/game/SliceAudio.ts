import { BladeShape, PropKind } from './SliceMasterModel';

/**
 * Zero-asset WebAudio procedural ASMR sound synthesizer + WeChat MiniGame haptic bridge (`wx.vibrateShort`).
 * Synthesizes material-aware slices (juicy fruit, ASMR crisp soap, piggy-bank coin shatter, comical frying-pan clang),
 * knife flip whooshes, wood-stick thunks, handle recoil boings, trap trombone, and Jackpot fanfare.
 */
export class SliceAudio {
    private _ctx: AudioContext | null = null;
    public muted = false;

    public vibrate(type: 'light' | 'medium' | 'heavy'): void {
        const g = globalThis as {
            wx?: { vibrateShort?: (opts: { type: 'light' | 'medium' | 'heavy' }) => void };
            navigator?: { vibrate?: (ms: number) => boolean };
        };
        if (g.wx && typeof g.wx.vibrateShort === 'function') {
            try {
                g.wx.vibrateShort({ type });
            } catch {
                // Ignore unsupported platforms
            }
            return;
        }
        if (g.navigator && typeof g.navigator.vibrate === 'function') {
            try {
                g.navigator.vibrate(type === 'heavy' ? 35 : type === 'medium' ? 18 : 8);
            } catch {
                // Ignore desktop restrictions
            }
        }
    }

    private _ensure(): AudioContext | null {
        if (this.muted || typeof window === 'undefined') return null;
        if (!this._ctx) {
            const g = window as unknown as {
                AudioContext?: new () => AudioContext;
                webkitAudioContext?: new () => AudioContext;
            };
            const Ctor = g.AudioContext ?? g.webkitAudioContext;
            if (!Ctor) return null;
            try {
                this._ctx = new Ctor();
            } catch {
                return null;
            }
        }
        if (this._ctx.state === 'suspended') {
            void this._ctx.resume().catch(() => {});
        }
        return this._ctx;
    }

    public playFlip(pitchScale = 1): void {
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(530 * pitchScale, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(160 * pitchScale, now + 0.16);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
    }

    public playSlice(combo: number, kind: PropKind, bladeShape: BladeShape): void {
        this.vibrate(kind === 'piggy' || kind === 'golden' ? 'medium' : 'light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;

        const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
        const semi = scale[Math.min(scale.length - 1, Math.max(0, combo - 1))];
        const freq = 392 * Math.pow(2, semi / 12);

        // Comical metallic clang for Frying Pan blade!
        if (bladeShape === 'pan') {
            const panOsc = ctx.createOscillator();
            const panGain = ctx.createGain();
            panOsc.type = 'square';
            panOsc.frequency.setValueAtTime(freq * 1.45, now);
            panOsc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + 0.14);
            panGain.gain.setValueAtTime(0.1, now);
            panGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            panOsc.connect(panGain).connect(ctx.destination);
            panOsc.start(now);
            panOsc.stop(now + 0.17);
        }

        // Piggy-bank metallic coin shower chime!
        if (kind === 'piggy') {
            [1174, 1567, 2093].forEach((f, idx) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = 'sine';
                const t = now + idx * 0.04;
                o.frequency.setValueAtTime(f, t);
                g.gain.setValueAtTime(0.14, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
                o.connect(g).connect(ctx.destination);
                o.start(t);
                o.stop(t + 0.2);
            });
            return;
        }

        // Crisp tonal pop (higher shimmer for ASMR soap & golden fruit)
        const isCrisp = kind === 'soap' || kind === 'golden';
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = isCrisp ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq * 1.15, now);
        osc.frequency.exponentialRampToValueAtTime(freq * (isCrisp ? 1.85 : 0.72), now + 0.12);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);

        // Short ASMR slice noise burst
        const bufLen = Math.floor(ctx.sampleRate * (kind === 'soap' ? 0.08 : 0.055));
        const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = kind === 'soap' ? 4600 : kind === 'cake' || kind === 'donut' ? 1600 : 2500;
        filter.Q.value = 1.5;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.17, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        noise.connect(filter).connect(nGain).connect(ctx.destination);
        noise.start(now);
    }

    public playStick(): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
    }

    public playRecoil(): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(175, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.15);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
    }

    public playBounce(high = false): void {
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const base = high ? 320 : 210;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 2.2, now + 0.14);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
    }

    public playFever(): void {
        this.vibrate('medium');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            const t = now + idx * 0.045;
            osc.frequency.setValueAtTime(f, t);
            gain.gain.setValueAtTime(0.09, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
            osc.connect(gain).connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.3);
        });
    }

    public playJackpot(big: boolean): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const notes = big ? [523, 659, 784, 1046, 1318] : [440, 554, 659, 880];
        notes.forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            const t = now + idx * 0.065;
            osc.frequency.setValueAtTime(f, t);
            gain.gain.setValueAtTime(0.16, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
            osc.connect(gain).connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.34);
        });
    }

    /** Sad slide when hitting ÷2 or -100 trap on the finish wall! */
    public playTrap(): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.36);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.4);
    }

    public playFail(): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.31);
    }
}
