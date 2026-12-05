/**
 * Real LayaAir 3.4 Custom GLSL 2D Shader Library (ShaderFeatureType.D2_TextureSV).
 *
 * Provides 4 GPU-accelerated 2D fragment shaders assignable directly to any Laya.Sprite
 * via `sprite.material = mat`:
 * 1. `BackdropFlow2D`: Textured arena canvas + animated FBM flow (ink mist / magma heat / cyber grid)
 *    + Zone color grading + real-time cursor floor illumination + Overdrive radial speedline vignette.
 * 2. `EnergyAura2D`: GPU polar-coordinate rotating energy field, Fresnel rim glow, charge-up
 *    constriction, and Overdrive plasma flare for Sword Array / Laser Ring / Electric Field.
 * 3. `ShockwaveRing2D`: GPU multi-harmonic energy shockwave & sacred resonance circle / Boss barrier.
 * 4. `SpriteBloom2D`: GPU chromatic energy pulse & additive highlight booster for VFX layers.
 *
 * Gracefully returns `null` when running inside headless Node tests without WebGL Shader3D.
 */

const COMMON_2D_VS = `#define SHADER_NAME Custom2DVS
#include "Sprite2DVertex.glsl";
void main() {
    vertexInfo info;
    getVertexInfo(info);
    v_texcoordAlpha = info.texcoordAlpha;
    v_color = info.color;
    v_useTex = info.useTex;
    v_useClip = info.useClip;
    v_customs = info.customs;
    #ifdef USE_TEX_ARRAY
        v_texLayer = a_attribFlags.w;
    #endif
    gl_Position = getPosition(info.pos);
}`;

const BACKDROP_FLOW_FS = `#define SHADER_NAME BackdropFlow2DFS
#if defined(GL_FRAGMENT_PRECISION_HIGH)
precision highp float;
#else
precision mediump float;
#endif
#include "Sprite2DFrag.glsl";

uniform float u_time;
uniform vec4 u_params;     // x: style (0=ink, 1=mining, 2=neon), y: overdrive (0..1), z: focusCharge (0..1), w: bossTension (0..1)
uniform vec4 u_cursor;     // xy: normalized cursor UV (0..1), z: glowRadius, w: glowIntensity
uniform vec4 u_zoneTint;   // rgb: zone tint color, a: tint strength (0..0.45)
uniform vec4 u_accentCol;  // rgb: theme accent glow color, a: unused

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float noise2d(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 3; i++) {
        v += amp * noise2d(p);
        p = p * 2.03 + vec2(17.1, 31.7);
        amp *= 0.5;
    }
    return v;
}

void main() {
    clip();
    vec2 uv = v_texcoordAlpha.xy;
    float t = u_time;
    float style = u_params.x;
    float od = u_params.y;
    float focus = u_params.z;
    float boss = u_params.w;

    // Subtle organic UV breath / heat-haze distortion near edges during Overdrive
    vec2 centerVec = uv - vec2(0.5);
    float distCenter = length(centerVec);
    vec2 sampleUv = uv;
    if (od > 0.01) {
        float wave = sin(distCenter * 22.0 - t * 9.0) * 0.0025 * od;
        sampleUv += normalize(centerVec + vec2(0.0001)) * wave;
    }

    vec4 texCol = getSpriteTextureColor();
    vec3 col = texCol.rgb;

    // Apply zone biome color grading
    col = mix(col, col * u_zoneTint.rgb * 1.15 + u_zoneTint.rgb * 0.12, u_zoneTint.a);

    if (style < 0.5) {
        // Style 0: Ink Sword — drifting sumi-e mist clouds + warm Xuan paper grain shimmer
        float mist = fbm(uv * 3.2 + vec2(t * 0.055, -t * 0.032));
        float mist2 = fbm(uv * 6.0 - vec2(t * 0.04, t * 0.06));
        float edgeMask = smoothstep(0.22, 0.72, distCenter);
        col = mix(col, col * vec3(0.86, 0.85, 0.82), mist * edgeMask * 0.36);
        col += vec3(0.05, 0.03, 0.01) * mist2 * (1.0 - edgeMask) * 0.35;
    } else if (style < 1.5) {
        // Style 1: Core Mining — geothermal lava ember pulse + subtle metallic hex sheen
        float heat = fbm(uv * 5.0 + vec2(0.0, -t * 0.14));
        float pulse = 0.5 + 0.5 * sin(t * 2.4 + heat * 6.0);
        float rim = smoothstep(0.32, 0.78, distCenter);
        col += u_accentCol.rgb * heat * pulse * rim * 0.16;
    } else {
        // Style 2: Neon Arc — sweeping holographic scan-wave + subtle radial energy grid
        float scan = smoothstep(0.96, 1.0, sin(uv.y * 42.0 - t * 3.5) * 0.5 + 0.5);
        float ringWave = smoothstep(0.92, 1.0, sin(distCenter * 28.0 - t * 4.2) * 0.5 + 0.5);
        col += u_accentCol.rgb * (scan * 0.035 + ringWave * 0.075 * (0.5 + 0.5 * od));
    }

    // Real-time interactive cursor illumination on the arena floor
    vec2 curDelta = uv - u_cursor.xy;
    float curDist = length(curDelta);
    float curGlow = exp(-curDist * curDist / max(0.002, u_cursor.z * u_cursor.z));
    if (style < 0.5) {
        // Warm vermilion/gold calligraphy aura reflection on Xuan paper
        col = mix(col, col * vec3(1.03, 0.96, 0.92) + u_accentCol.rgb * 0.14, curGlow * u_cursor.w * (0.55 + 0.45 * focus));
    } else {
        col += u_accentCol.rgb * curGlow * u_cursor.w * (0.35 + 0.55 * focus + 0.4 * od);
    }

    // Overdrive / Boss Tension radial speedlines & edge vignette
    float angle = atan(centerVec.y, centerVec.x);
    float rays = pow(max(0.0, sin(angle * 28.0 + t * 8.0) * 0.5 + 0.5), 4.0);
    float edgeVignette = smoothstep(0.35, 0.82, distCenter);
    if (od > 0.01) {
        col += u_accentCol.rgb * rays * edgeVignette * od * (style < 0.5 ? 0.22 : 0.34);
    }
    if (boss > 0.01) {
        float bossPulse = 0.5 + 0.5 * sin(t * 4.5);
        vec3 crimson = vec3(0.88, 0.18, 0.25);
        col = mix(col, col + crimson * 0.18, edgeVignette * boss * (0.45 + 0.55 * bossPulse));
    }

    setglColor(vec4(clamp(col, 0.0, 1.0), 1.0));
}`;

const ENERGY_AURA_FS = `#define SHADER_NAME EnergyAura2DFS
#if defined(GL_FRAGMENT_PRECISION_HIGH)
precision highp float;
#else
precision mediump float;
#endif
#include "Sprite2DFrag.glsl";

uniform float u_time;
uniform vec4 u_params;      // x: style (0=ink, 1=mining, 2=neon), y: focusCharge (0..1), z: overdrive (0..1), w: resonance (0..1)
uniform vec4 u_primaryCol;  // rgb: primary ring color, a: base alpha
uniform vec4 u_hotCol;      // rgb: overdrive/charge color, a: unused

void main() {
    clip();
    vec2 p = v_texcoordAlpha.xy * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float t = u_time;
    float style = u_params.x;
    float charge = u_params.y;
    float od = u_params.z;
    float res = u_params.w;

    float ang = atan(p.y, p.x);
    float spin = t * (2.2 + charge * 3.5 + od * 4.0);

    // Outer razor Fresnel energy rim with animated angular harmonic ripples
    float harmonics = sin(ang * (style < 0.5 ? 8.0 : style < 1.5 ? 6.0 : 12.0) + spin) * 0.025
                    + sin(ang * 16.0 - spin * 1.7) * 0.015;
    float rimRadius = 0.84 - charge * 0.06 + harmonics * (0.6 + od * 0.9);
    float rimDist = abs(r - rimRadius);
    float coreRim = exp(-rimDist * rimDist * (240.0 - od * 90.0));
    float outerHalo = exp(-rimDist * rimDist * 26.0) * 0.45;

    // Inner swirling energy filaments
    float swirl = 0.5 + 0.5 * sin(ang * 5.0 - r * 14.0 + spin * 1.4);
    float swirl2 = 0.5 + 0.5 * cos(ang * 9.0 + r * 18.0 - spin * 2.1);
    float innerFill = smoothstep(rimRadius, 0.05, r) * (0.09 + 0.14 * swirl * swirl2 + 0.16 * charge);

    // Subtle segmented tactical ticks around the perimeter
    float ticks = smoothstep(0.65, 0.95, sin(ang * (style < 1.5 ? 8.0 : 16.0) - spin * 0.6))
                * exp(-abs(r - (rimRadius - 0.11)) * 42.0) * 0.72;

    // Center focal cross / core pulse
    float centerPulse = exp(-r * r * 36.0) * (0.28 + 0.45 * charge + 0.35 * od);

    float intensity = coreRim * 1.15 + outerHalo + innerFill + ticks + centerPulse;
    float hotMix = clamp(charge * 0.65 + od * 0.85 + res * 0.45, 0.0, 1.0);
    vec3 col = mix(u_primaryCol.rgb, u_hotCol.rgb, hotMix);
    col += vec3(1.0) * coreRim * (0.35 + 0.35 * od);

    float alpha = clamp(intensity * u_primaryCol.a * (1.0 - smoothstep(0.92, 1.0, r)), 0.0, 0.95);
    setglColor(vec4(col, alpha));
}`;

const SHOCKWAVE_RING_FS = `#define SHADER_NAME ShockwaveRing2DFS
#if defined(GL_FRAGMENT_PRECISION_HIGH)
precision highp float;
#else
precision mediump float;
#endif
#include "Sprite2DFrag.glsl";

uniform float u_time;
uniform vec4 u_params;     // x: ringCount (1..3), y: runeSegments, z: pulseSpeed, w: fillAlpha
uniform vec4 u_colorA;     // rgb: primary color, a: alpha
uniform vec4 u_colorB;     // rgb: secondary accent, a: unused

void main() {
    clip();
    vec2 p = v_texcoordAlpha.xy * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float t = u_time * max(0.5, u_params.z);
    float ang = atan(p.y, p.x);

    // Dual counter-rotating sacred rune rings
    float r1 = exp(-pow(r - 0.86, 2.0) * 260.0);
    float r2 = exp(-pow(r - 0.68, 2.0) * 210.0) * 0.75;
    float segs = max(4.0, u_params.y);
    float runes = smoothstep(0.45, 0.85, sin(ang * segs + t * 2.2)) * exp(-pow(r - 0.77, 2.0) * 180.0);
    float spokes = smoothstep(0.86, 0.98, abs(sin(ang * (segs * 0.5) - t * 1.4))) * smoothstep(0.86, 0.25, r) * 0.28;
    float ripple = (0.5 + 0.5 * sin(r * 24.0 - t * 6.0)) * smoothstep(0.88, 0.15, r) * u_params.w;

    float glow = r1 + r2 + runes * 0.9 + spokes + ripple;
    vec3 col = mix(u_colorA.rgb, u_colorB.rgb, clamp(runes + r1 * 0.5, 0.0, 1.0));
    float alpha = clamp(glow * u_colorA.a * (1.0 - smoothstep(0.93, 1.0, r)), 0.0, 0.92);
    setglColor(vec4(col, alpha));
}`;

const SPRITE_BLOOM_FS = `#define SHADER_NAME SpriteBloom2DFS
#if defined(GL_FRAGMENT_PRECISION_HIGH)
precision highp float;
#else
precision mediump float;
#endif
#include "Sprite2DFrag.glsl";

uniform float u_time;
uniform vec4 u_params;     // x: boostIntensity (1.0..2.2), y: shimmerSpeed, z: chromaShift (0..0.01), w: unused

void main() {
    clip();
    vec4 texCol = getSpriteTextureColor();
    float pulse = 1.0 + sin(u_time * max(1.0, u_params.y)) * 0.12;
    vec3 col = texCol.rgb * u_params.x * pulse;
    // Slight hot-core bloom whitening on high luminance fragments
    float lum = dot(texCol.rgb, vec3(0.299, 0.587, 0.114));
    col += vec3(0.22) * smoothstep(0.55, 1.0, lum) * (u_params.x - 0.8);
    setglColor(vec4(clamp(col, 0.0, 1.0), texCol.a));
}`;

const DOMAIN_FIELD_FS = `#define SHADER_NAME DomainField2DFS
#if defined(GL_FRAGMENT_PRECISION_HIGH)
precision highp float;
#else
precision mediump float;
#endif
#include "Sprite2DFrag.glsl";

uniform float u_time;
uniform vec4 u_params;    // x: style (0=ink, 1=mining, 2=neon), y: intensity (0..1), z: radialRays, w: progress (0..1)
uniform vec4 u_colorA;    // rgb: primary domain color, a: alpha
uniform vec4 u_colorB;    // rgb: secondary accent color, a: unused

void main() {
    clip();
    vec2 p = v_texcoordAlpha.xy * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0 || u_params.y <= 0.01) discard;

    float t = u_time;
    float ang = atan(p.y, p.x);
    float style = u_params.x;
    float power = u_params.y;

    // Expanding mandala / orbital strike / singularity horizon rings
    float outerRim = exp(-pow(r - 0.90, 2.0) * 180.0);
    float innerRim = exp(-pow(r - 0.56, 2.0) * 140.0) * 0.75;
    float wave = exp(-pow(fract(r * 2.2 - t * 1.15) - 0.5, 2.0) * 90.0) * (1.0 - r) * 0.55;

    float petals = style < 0.5 ? 12.0 : style < 1.5 ? 6.0 : 16.0;
    float mandala = smoothstep(0.55, 0.95, abs(sin(ang * petals + t * 2.4))) * exp(-pow(r - 0.74, 2.0) * 110.0);
    float rays = pow(max(0.0, sin(ang * max(8.0, u_params.z) - t * 5.0) * 0.5 + 0.5), 5.0) * smoothstep(0.95, 0.15, r) * 0.48;
    float core = exp(-r * r * 12.0) * 0.65;

    float energy = (outerRim + innerRim + wave + mandala * 0.95 + rays + core) * power;
    vec3 col = mix(u_colorA.rgb, u_colorB.rgb, clamp(mandala + rays + core, 0.0, 1.0));
    col += vec3(1.0) * outerRim * 0.35;

    float alpha = clamp(energy * u_colorA.a * (1.0 - smoothstep(0.93, 1.0, r)), 0.0, 0.88);
    setglColor(vec4(col, alpha));
}`;

const BEAM_PLASMA_FS = `#define SHADER_NAME BeamPlasma2DFS
#if defined(GL_FRAGMENT_PRECISION_HIGH)
precision highp float;
#else
precision mediump float;
#endif
#include "Sprite2DFrag.glsl";

uniform float u_time;
uniform vec4 u_params;    // x: flowSpeed, y: coreSharpness, z: pulseAmp, w: unused
uniform vec4 u_colorA;    // rgb: outer plasma glow, a: alpha
uniform vec4 u_colorB;    // rgb: hot core color, a: unused

void main() {
    clip();
    vec2 uv = v_texcoordAlpha.xy;
    float dy = abs(uv.y - 0.5) * 2.0;
    float t = u_time * max(1.0, u_params.x);
    float wobble = sin(uv.x * 26.0 - t * 6.0) * 0.08 + cos(uv.x * 48.0 + t * 9.0) * 0.04;
    float d = max(0.0, dy + wobble * u_params.z);

    float core = exp(-d * d * max(8.0, u_params.y));
    float halo = exp(-d * d * 3.2) * 0.65;
    float endFade = smoothstep(0.0, 0.08, uv.x) * smoothstep(1.0, 0.92, uv.x);

    vec3 col = mix(u_colorA.rgb, u_colorB.rgb, clamp(core * 1.15, 0.0, 1.0));
    float alpha = clamp((core + halo) * endFade * u_colorA.a, 0.0, 0.95);
    setglColor(vec4(col, alpha));
}`;

export class GameShaders2D {
    private static _initialized = false;
    private static _available = false;

    public static readonly BACKDROP_FLOW = 'ThreeInOne_BackdropFlow2D';
    public static readonly ENERGY_AURA = 'ThreeInOne_EnergyAura2D';
    public static readonly SHOCKWAVE_RING = 'ThreeInOne_ShockwaveRing2D';
    public static readonly SPRITE_BLOOM = 'ThreeInOne_SpriteBloom2D';
    public static readonly DOMAIN_FIELD = 'ThreeInOne_DomainField2D';
    public static readonly BEAM_PLASMA = 'ThreeInOne_BeamPlasma2D';

    public static init(): boolean {
        if (this._initialized) return this._available;
        this._initialized = true;

        try {
            if (
                typeof Laya === 'undefined' ||
                !Laya.Shader3D ||
                typeof Laya.Shader3D.add !== 'function' ||
                !Laya.SubShader ||
                !Laya.Shader2D ||
                !Laya.Shader2D.graphicsAttribute ||
                !Laya.ShaderFeatureType
            ) {
                this._available = false;
                return false;
            }

            const attrs = Laya.Shader2D.graphicsAttribute;

            this._registerShader(
                this.BACKDROP_FLOW,
                attrs,
                {
                    u_time: Laya.ShaderDataType.Float,
                    u_params: Laya.ShaderDataType.Vector4,
                    u_cursor: Laya.ShaderDataType.Vector4,
                    u_zoneTint: Laya.ShaderDataType.Vector4,
                    u_accentCol: Laya.ShaderDataType.Vector4,
                },
                {
                    u_time: 0,
                    u_params: new Laya.Vector4(0, 0, 0, 0),
                    u_cursor: new Laya.Vector4(0.5, 0.5, 0.22, 0.6),
                    u_zoneTint: new Laya.Vector4(1, 1, 1, 0),
                    u_accentCol: new Laya.Vector4(0.9, 0.3, 0.2, 1),
                },
                BACKDROP_FLOW_FS
            );

            this._registerShader(
                this.ENERGY_AURA,
                attrs,
                {
                    u_time: Laya.ShaderDataType.Float,
                    u_params: Laya.ShaderDataType.Vector4,
                    u_primaryCol: Laya.ShaderDataType.Vector4,
                    u_hotCol: Laya.ShaderDataType.Vector4,
                },
                {
                    u_time: 0,
                    u_params: new Laya.Vector4(0, 0, 0, 0),
                    u_primaryCol: new Laya.Vector4(0.22, 0.97, 1.0, 0.85),
                    u_hotCol: new Laya.Vector4(0.99, 0.88, 0.28, 1.0),
                },
                ENERGY_AURA_FS
            );

            this._registerShader(
                this.SHOCKWAVE_RING,
                attrs,
                {
                    u_time: Laya.ShaderDataType.Float,
                    u_params: Laya.ShaderDataType.Vector4,
                    u_colorA: Laya.ShaderDataType.Vector4,
                    u_colorB: Laya.ShaderDataType.Vector4,
                },
                {
                    u_time: 0,
                    u_params: new Laya.Vector4(2, 8, 1.6, 0.16),
                    u_colorA: new Laya.Vector4(0.83, 0.63, 0.14, 0.85),
                    u_colorB: new Laya.Vector4(0.98, 0.9, 0.45, 1.0),
                },
                SHOCKWAVE_RING_FS
            );

            this._registerShader(
                this.SPRITE_BLOOM,
                attrs,
                {
                    u_time: Laya.ShaderDataType.Float,
                    u_params: Laya.ShaderDataType.Vector4,
                },
                {
                    u_time: 0,
                    u_params: new Laya.Vector4(1.35, 6.0, 0.0, 0.0),
                },
                SPRITE_BLOOM_FS
            );

            this._registerShader(
                this.DOMAIN_FIELD,
                attrs,
                {
                    u_time: Laya.ShaderDataType.Float,
                    u_params: Laya.ShaderDataType.Vector4,
                    u_colorA: Laya.ShaderDataType.Vector4,
                    u_colorB: Laya.ShaderDataType.Vector4,
                },
                {
                    u_time: 0,
                    u_params: new Laya.Vector4(0, 0, 16, 0),
                    u_colorA: new Laya.Vector4(0.88, 0.24, 0.16, 0.8),
                    u_colorB: new Laya.Vector4(0.98, 0.85, 0.25, 1.0),
                },
                DOMAIN_FIELD_FS
            );

            this._registerShader(
                this.BEAM_PLASMA,
                attrs,
                {
                    u_time: Laya.ShaderDataType.Float,
                    u_params: Laya.ShaderDataType.Vector4,
                    u_colorA: Laya.ShaderDataType.Vector4,
                    u_colorB: Laya.ShaderDataType.Vector4,
                },
                {
                    u_time: 0,
                    u_params: new Laya.Vector4(3.0, 26.0, 0.8, 0),
                    u_colorA: new Laya.Vector4(0.22, 0.97, 1.0, 0.9),
                    u_colorB: new Laya.Vector4(1.0, 1.0, 1.0, 1.0),
                },
                BEAM_PLASMA_FS
            );

            this._available = true;
            return true;
        } catch {
            this._available = false;
            return false;
        }
    }

    private static _registerShader(
        name: string,
        attrs: Record<string, [number, Laya.ShaderDataType]>,
        uniformMap: Record<string, Laya.ShaderDataType>,
        defaultValue: Record<string, Laya.ShaderDataItem>,
        fs: string
    ): void {
        if (Laya.Shader3D.find(name)) return;
        const shader = Laya.Shader3D.add(name, false, false);
        shader.shaderType = Laya.ShaderFeatureType.D2_TextureSV;
        const subShader = new Laya.SubShader(attrs, uniformMap, defaultValue);
        shader.addSubShader(subShader);
        subShader.addShaderPass(COMMON_2D_VS, fs);
    }

    public static createMaterial(shaderName: string): Laya.Material | null {
        if (!this.init()) return null;
        try {
            const mat = new Laya.Material();
            mat.setShaderName(shaderName);
            return mat;
        } catch {
            return null;
        }
    }

    public static hexToVec4(hex: string, alpha = 1): Laya.Vector4 {
        const clean = hex.replace('#', '');
        const num = parseInt(clean.length === 3
            ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
            : clean.slice(0, 6), 16);
        const r = ((num >> 16) & 255) / 255;
        const g = ((num >> 8) & 255) / 255;
        const b = (num & 255) / 255;
        return new Laya.Vector4(r, g, b, alpha);
    }

    public static getWhiteTexture(): Laya.Texture | null {
        try {
            const w2d = Laya.Texture2D?.whiteTexture;
            if (!w2d) return null;
            return new Laya.Texture(w2d);
        } catch {
            return null;
        }
    }
}
