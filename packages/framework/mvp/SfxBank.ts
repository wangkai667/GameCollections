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

    constructor(manifest: Record<K, string>) {
        this._manifest = manifest;
    }

    /** Kick off background network prefetch (can run immediately on game init before AudioContext unlocks). */
    public prefetch(): void {
        if (this._fetchStarted || typeof fetch !== 'function' || typeof window === 'undefined') return;
        this._fetchStarted = true;
        const keys = Object.keys(this._manifest) as K[];
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const url = this._manifest[key];
            fetch(url)
                .then((res) => (res.ok ? res.arrayBuffer() : null))
                .then((buf) => {
                    if (buf) this._rawCache.set(key, buf);
                })
                .catch(() => {
                    // Silent fallback to procedural WebAudio synth if offline or missing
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
            } else if (typeof fetch === 'function' && typeof window !== 'undefined') {
                fetch(this._manifest[key])
                    .then((res) => (res.ok ? res.arrayBuffer() : null))
                    .then((buf) => {
                        if (buf) this._decodeOne(ctx, key, buf);
                    })
                    .catch(() => {});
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
        ctx.decodeAudioData(raw.slice(0))
            .then((decoded) => {
                this._buffers.set(key, decoded);
            })
            .catch(() => {
                // Keep synth fallback cleanly if browser codec rejects
            });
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
}
