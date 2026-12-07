/**
 * Lightweight zero-dependency WebAudio Sample Bank for AI-generated SFX (ComfyUI Stable Audio Open).
 *
 * Features:
 * - Preloads & decodes `.m4a`/`.mp3`/`.wav` clips asynchronously into AudioBuffers
 * - Routes directly into any game's master AudioNode / BiquadFilterNode (preserves Air Bullet-Time
 *   lowpass sweeps and hurt sidechain ducking!)
 * - Supports natural polyphonic overlap & micro pitch-jitter (`playbackRate`) to prevent robotic loops
 * - Gracefully no-ops in headless Node.js unit-test environments so synth fallback remains 100% safe
 */
export class SfxBank<K extends string> {
    private readonly _manifest: Record<K, string>;
    private readonly _buffers = new Map<K, AudioBuffer>();
    private readonly _rawCache = new Map<K, ArrayBuffer>();
    private _fetchStarted = false;
    private _decodeStarted = false;
    private _activeLoopSrc: AudioBufferSourceNode | null = null;
    private _activeLoopGain: GainNode | null = null;
    private _activeLoopKey: K | null = null;
    private _pendingLoop: { ctx: AudioContext; dest: AudioNode; key: K; gain: number; fadeSec: number } | null = null;

    constructor(manifest: Record<K, string>) {
        this._manifest = manifest;
    }

    private _loadRawBuffer(url: string, onLoaded: (buf: ArrayBuffer) => void): void {
        const wxObj = (globalThis as {
            wx?: {
                getFileSystemManager?: () => {
                    readFile: (opts: {
                        filePath: string;
                        success: (res: { data: ArrayBuffer | string }) => void;
                        fail?: () => void;
                    }) => void;
                };
            };
        }).wx;
        if (wxObj?.getFileSystemManager) {
            try {
                const fsMgr = wxObj.getFileSystemManager();
                const filePath = url.replace(/^\.\//, '');
                fsMgr.readFile({
                    filePath,
                    success: (res) => {
                        if (res?.data && res.data instanceof ArrayBuffer) {
                            onLoaded(res.data);
                        }
                    },
                    fail: () => {},
                });
                return;
            } catch {
                // fallback below
            }
        }
        if (typeof fetch === 'function' && typeof window !== 'undefined') {
            fetch(url)
                .then((res) => (res.ok ? res.arrayBuffer() : null))
                .then((buf) => {
                    if (buf) onLoaded(buf);
                })
                .catch(() => {
                    // Silent fallback to procedural WebAudio synth if offline or missing
                });
        }
    }

    /** Kick off background prefetch (Web fetch OR WeChat Mini-Game local FS read). */
    public prefetch(): void {
        if (this._fetchStarted) return;
        const hasWx = Boolean((globalThis as { wx?: { getFileSystemManager?: unknown } }).wx?.getFileSystemManager);
        if (!hasWx && (typeof fetch !== 'function' || typeof window === 'undefined')) return;
        this._fetchStarted = true;
        const keys = Object.keys(this._manifest) as K[];
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const url = this._manifest[key];
            this._loadRawBuffer(url, (buf) => {
                this._rawCache.set(key, buf);
            });
        }
    }

    /** Decode all prefetched ArrayBuffers once AudioContext is unlocked by a user gesture. */
    public decodeAll(ctx: AudioContext): void {
        if (this._decodeStarted) {
            this._decodePending(ctx);
            return;
        }
        this._decodeStarted = true;
        this.prefetch();
        const keys = Object.keys(this._manifest) as K[];
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const cached = this._rawCache.get(key);
            if (cached) {
                this._decodeOne(ctx, key, cached);
            } else {
                this._loadRawBuffer(this._manifest[key], (buf) => {
                    this._decodeOne(ctx, key, buf);
                });
            }
        }
    }

    private _decodePending(ctx: AudioContext): void {
        for (const [key, raw] of this._rawCache.entries()) {
            if (!this._buffers.has(key)) {
                this._decodeOne(ctx, key, raw);
            }
        }
    }

    private _decodeOne(ctx: AudioContext, key: K, raw: ArrayBuffer): void {
        this._rawCache.delete(key);
        const onDecoded = (decoded: AudioBuffer) => {
            this._buffers.set(key, decoded);
            if (this._pendingLoop && this._pendingLoop.key === key) {
                const p = this._pendingLoop;
                this._pendingLoop = null;
                this.playLoop(p.ctx, p.dest, p.key, p.gain, p.fadeSec);
            }
        };
        try {
            const ret = ctx.decodeAudioData(raw.slice(0), onDecoded, () => {});
            if (ret && typeof ret.catch === 'function') {
                ret.catch(() => {});
            }
        } catch {
            // Keep synth fallback cleanly if browser codec rejects
        }
    }

    public has(key: K): boolean {
        return this._buffers.has(key);
    }

    /** Play a decoded SFX buffer through `dest` with gain + optional pitch rate/jitter. Returns true if played. */
    public play(
        ctx: AudioContext,
        dest: AudioNode,
        key: K,
        gainValue = 0.65,
        rateBase = 1.0,
        rateJitter = 0.06
    ): boolean {
        const buf = this._buffers.get(key);
        if (!buf) {
            this._decodePending(ctx);
            return false;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const jitter = rateJitter > 0 ? 1 + (Math.random() * 2 - 1) * rateJitter : 1;
        src.playbackRate.value = Math.max(0.5, Math.min(2.0, rateBase * jitter));
        const g = ctx.createGain();
        g.gain.value = gainValue;
        src.connect(g);
        g.connect(dest);
        src.start(ctx.currentTime);
        return true;
    }

    /** Start (or smoothly cross-level) a seamless looping BGM track through `dest`. Auto-starts once decoded! */
    public playLoop(
        ctx: AudioContext,
        dest: AudioNode,
        key: K,
        gainValue = 0.24,
        fadeSec = 0.45
    ): boolean {
        if (this._activeLoopSrc && this._activeLoopKey === key) {
            this.setLoopGain(ctx, gainValue, fadeSec);
            return true;
        }
        const buf = this._buffers.get(key);
        if (!buf) {
            this._pendingLoop = { ctx, dest, key, gain: gainValue, fadeSec };
            this._decodePending(ctx);
            return false;
        }
        this.stopLoop(ctx, 0.15);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = ctx.createGain();
        const now = ctx.currentTime;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(Math.max(0.0001, gainValue), now + Math.max(0.02, fadeSec));
        src.connect(g);
        g.connect(dest);
        src.start(now);
        this._activeLoopSrc = src;
        this._activeLoopGain = g;
        this._activeLoopKey = key;
        this._pendingLoop = null;
        return true;
    }

    /** Smoothly adjust active BGM loop gain (e.g., ducking on menu/pause/mute/combat). */
    public setLoopGain(ctx: AudioContext, gainValue: number, rampSec = 0.25): void {
        if (this._pendingLoop) {
            this._pendingLoop.gain = gainValue;
        }
        if (!this._activeLoopGain) return;
        const now = ctx.currentTime;
        const g = this._activeLoopGain.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        g.linearRampToValueAtTime(Math.max(0.0001, gainValue), now + Math.max(0.02, rampSec));
    }

    /** Stop the active BGM loop cleanly with a short fade-out to avoid clicks. */
    public stopLoop(ctx?: AudioContext | null, fadeSec = 0.18): void {
        this._pendingLoop = null;
        const src = this._activeLoopSrc;
        const g = this._activeLoopGain;
        this._activeLoopSrc = null;
        this._activeLoopGain = null;
        this._activeLoopKey = null;
        if (!src) return;
        try {
            if (ctx && g && fadeSec > 0.01) {
                const now = ctx.currentTime;
                g.gain.cancelScheduledValues(now);
                g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
                g.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
                src.stop(now + fadeSec + 0.02);
            } else {
                src.stop();
            }
        } catch {
            // already stopped
        }
    }

    public isLoopPlaying(): boolean {
        return this._activeLoopSrc !== null;
    }
}
