/**
 * Commercial Multi-Layer Vector Game Icon Library for 《星穹魔塔 / Arcane Spire》 (Phase 4 R36).
 *
 * Replaces bare single-character placeholders with crisp, geometric Laya.Graphics vector emblems
 * modeled after Interface In Game benchmarks (Hades, Genshin Impact, AFK Journey, Diablo IV).
 * Zero image asset bloat, pixel-crisp at any DPI!
 */

export type MtIconKind =
    | 'sword'
    | 'haste'
    | 'crit'
    | 'crit_dmg'
    | 'range'
    | 'multishot'
    | 'heart'
    | 'regen'
    | 'shield'
    | 'thorns'
    | 'knockback'
    | 'lifesteal'
    | 'coin'
    | 'wave_gold'
    | 'interest'
    | 'soul'
    | 'free_up'
    | 'chrono'
    | 'flame'
    | 'meteor'
    | 'orb'
    | 'lightning'
    | 'frost'
    | 'bastion'
    | 'siphon'
    | 'aegis'
    | 'fountain'
    | 'pendant'
    | 'grimoire'
    | 'crown'
    | 'swarm'
    | 'rune'
    | 'flask'
    | 'scroll'
    | 'hat'
    | 'gear'
    | 'gem';

export class MtIcons {
    /** Draw a crisp multi-layer fantasy game icon centered at (cx, cy) with outer radius `r`. */
    public static draw(
        g: Laya.Graphics,
        kind: MtIconKind,
        cx: number,
        cy: number,
        r: number,
        color: string,
        accent = '#FFF8E6'
    ): void {
        switch (kind) {
            case 'sword': {
                // Diagonal greatsword blade + gold crossguard + pommel
                g.drawLine(cx - r * 0.65, cy + r * 0.65, cx + r * 0.72, cy - r * 0.72, accent, Math.max(2, r * 0.28));
                g.drawLine(cx - r * 0.48, cy + r * 0.48, cx + r * 0.68, cy - r * 0.68, color, Math.max(1.4, r * 0.14));
                g.drawLine(cx - r * 0.56, cy + r * 0.16, cx - r * 0.16, cy + r * 0.56, '#E2C285', Math.max(2, r * 0.22));
                g.drawCircle(cx - r * 0.68, cy + r * 0.68, r * 0.17, '#FACC15');
                break;
            }
            case 'haste': {
                // Triple slanted wind-lightning chevrons
                for (let i = -1; i <= 1; i++) {
                    const ox = i * r * 0.42;
                    g.drawLines(
                        cx + ox,
                        cy,
                        [-r * 0.22, -r * 0.52, r * 0.18, 0, -r * 0.22, r * 0.52],
                        i === 1 ? accent : color,
                        Math.max(1.8, r * 0.2)
                    );
                }
                break;
            }
            case 'crit': {
                // Precision astrolabe reticle + glowing center star
                g.drawCircle(cx, cy, r * 0.62, undefined, color, Math.max(1.6, r * 0.15));
                g.drawLine(cx - r * 0.85, cy, cx - r * 0.36, cy, accent, Math.max(1.4, r * 0.13));
                g.drawLine(cx + r * 0.36, cy, cx + r * 0.85, cy, accent, Math.max(1.4, r * 0.13));
                g.drawLine(cx, cy - r * 0.85, cx, cy - r * 0.36, accent, Math.max(1.4, r * 0.13));
                g.drawLine(cx, cy + r * 0.36, cx, cy + r * 0.85, accent, Math.max(1.4, r * 0.13));
                g.drawPoly(cx, cy, [0, -r * 0.3, r * 0.25, 0, 0, r * 0.3, -r * 0.25, 0], accent);
                break;
            }
            case 'crit_dmg': {
                // 4-point blazing explosive starburst
                g.drawPoly(
                    cx,
                    cy,
                    [
                        0, -r * 0.88,
                        r * 0.24, -r * 0.24,
                        r * 0.88, 0,
                        r * 0.24, r * 0.24,
                        0, r * 0.88,
                        -r * 0.24, r * 0.24,
                        -r * 0.88, 0,
                        -r * 0.24, -r * 0.24,
                    ],
                    color,
                    accent,
                    1.2
                );
                g.drawCircle(cx, cy, r * 0.22, accent);
                break;
            }
            case 'range': {
                // Concentric arcane range rings + outward cardinal arrows
                g.drawCircle(cx, cy, r * 0.78, undefined, color, Math.max(1.5, r * 0.14));
                g.drawCircle(cx, cy, r * 0.42, undefined, accent, Math.max(1.2, r * 0.1));
                g.drawCircle(cx, cy, r * 0.16, color);
                break;
            }
            case 'multishot': {
                // 3 fanned arcane bolts radiating up-right
                const angles = [-0.42, 0, 0.42];
                for (let i = 0; i < angles.length; i++) {
                    const a = -Math.PI * 0.25 + angles[i];
                    const x0 = cx - Math.cos(a) * r * 0.55;
                    const y0 = cy - Math.sin(a) * r * 0.55;
                    const x1 = cx + Math.cos(a) * r * 0.75;
                    const y1 = cy + Math.sin(a) * r * 0.75;
                    g.drawLine(x0, y0, x1, y1, i === 1 ? accent : color, Math.max(1.6, r * 0.16));
                    g.drawCircle(x1, y1, r * 0.16, accent);
                }
                break;
            }
            case 'heart': {
                // Faceted ruby heart emblem
                g.drawPoly(
                    cx,
                    cy,
                    [
                        0, r * 0.78,
                        -r * 0.76, -r * 0.05,
                        -r * 0.56, -r * 0.62,
                        0, -r * 0.26,
                        r * 0.56, -r * 0.62,
                        r * 0.76, -r * 0.05,
                    ],
                    color,
                    accent,
                    1.1
                );
                g.drawCircle(cx - r * 0.26, cy - r * 0.24, r * 0.13, accent);
                break;
            }
            case 'regen': {
                // Luminous verdant cross with outer pulse halo
                g.drawCircle(cx, cy, r * 0.72, undefined, color, 1.3);
                const t = r * 0.26;
                const l = r * 0.62;
                g.drawRect(cx - t * 0.5, cy - l, t, l * 2, color);
                g.drawRect(cx - l, cy - t * 0.5, l * 2, t, color);
                g.drawCircle(cx, cy, r * 0.14, accent);
                break;
            }
            case 'shield':
            case 'bastion':
            case 'aegis': {
                // Heraldic tower kite shield with central gold ridge
                g.drawPoly(
                    cx,
                    cy,
                    [
                        0, -r * 0.84,
                        r * 0.72, -r * 0.54,
                        r * 0.62, r * 0.22,
                        0, r * 0.86,
                        -r * 0.62, r * 0.22,
                        -r * 0.72, -r * 0.54,
                    ],
                    color,
                    accent,
                    1.3
                );
                g.drawLine(cx, cy - r * 0.64, cx, cy + r * 0.64, accent, Math.max(1.3, r * 0.12));
                if (kind === 'aegis') {
                    g.drawCircle(cx, cy - r * 0.06, r * 0.24, '#FEF08A');
                }
                break;
            }
            case 'thorns': {
                // Spiked iron-gold briar crown ring
                g.drawCircle(cx, cy, r * 0.44, undefined, color, Math.max(2, r * 0.18));
                for (let k = 0; k < 6; k++) {
                    const a = (k / 6) * Math.PI * 2;
                    g.drawLine(
                        cx + Math.cos(a) * r * 0.42,
                        cy + Math.sin(a) * r * 0.42,
                        cx + Math.cos(a) * r * 0.88,
                        cy + Math.sin(a) * r * 0.88,
                        accent,
                        Math.max(1.5, r * 0.14)
                    );
                }
                break;
            }
            case 'knockback': {
                // Shockwave crescent impact + outward burst arrow
                g.drawLines(
                    cx,
                    cy,
                    [-r * 0.25, -r * 0.68, r * 0.22, 0, -r * 0.25, r * 0.68],
                    color,
                    Math.max(2.2, r * 0.22)
                );
                g.drawLines(
                    cx + r * 0.36,
                    cy,
                    [-r * 0.18, -r * 0.52, r * 0.22, 0, -r * 0.18, r * 0.52],
                    accent,
                    Math.max(1.8, r * 0.18)
                );
                g.drawCircle(cx - r * 0.52, cy, r * 0.22, color);
                break;
            }
            case 'lifesteal':
            case 'siphon': {
                // Crimson-violet magic droplet with inner glint
                g.drawPoly(
                    cx,
                    cy,
                    [0, -r * 0.84, r * 0.58, r * 0.12, r * 0.38, r * 0.70, 0, r * 0.84, -r * 0.38, r * 0.70, -r * 0.58, r * 0.12],
                    color,
                    accent,
                    1.2
                );
                g.drawCircle(cx - r * 0.16, cy + r * 0.18, r * 0.14, accent);
                break;
            }
            case 'coin':
            case 'wave_gold':
            case 'fountain': {
                // Embossed gold coin with inner star diamond
                g.drawCircle(cx, cy, r * 0.78, color, accent, 1.4);
                g.drawCircle(cx, cy, r * 0.52, undefined, '#78350F', 1.2);
                g.drawPoly(cx, cy, [0, -r * 0.32, r * 0.24, 0, 0, r * 0.32, -r * 0.24, 0], accent);
                break;
            }
            case 'interest': {
                // Rising golden compound bars + upward arrow
                g.drawRect(cx - r * 0.68, cy + r * 0.12, r * 0.32, r * 0.58, color);
                g.drawRect(cx - r * 0.16, cy - r * 0.18, r * 0.32, r * 0.88, color);
                g.drawRect(cx + r * 0.36, cy - r * 0.58, r * 0.32, r * 1.28, accent);
                break;
            }
            case 'soul':
            case 'pendant': {
                // Faceted violet soul crystal
                g.drawPoly(
                    cx,
                    cy,
                    [0, -r * 0.86, r * 0.64, -r * 0.14, r * 0.42, r * 0.76, -r * 0.42, r * 0.76, -r * 0.64, -r * 0.14],
                    color,
                    accent,
                    1.2
                );
                g.drawPoly(cx, cy - r * 0.1, [0, -r * 0.46, r * 0.28, 0, 0, r * 0.36, -r * 0.28, 0], accent);
                break;
            }
            case 'gem': {
                // Emerald octagon gem
                g.drawPoly(
                    cx,
                    cy,
                    [0, -r * 0.86, r * 0.66, -r * 0.28, r * 0.46, r * 0.72, 0, r * 0.86, -r * 0.46, r * 0.72, -r * 0.66, -r * 0.28],
                    color,
                    accent,
                    1.2
                );
                g.drawPoly(cx, cy, [0, -r * 0.42, r * 0.32, 0, 0, r * 0.42, -r * 0.32, 0], '#A7F3D0');
                break;
            }
            case 'free_up': {
                // Twin upward golden mastery chevrons
                g.drawLines(cx, cy - r * 0.24, [-r * 0.52, r * 0.24, 0, -r * 0.36, r * 0.52, r * 0.24], accent, Math.max(2, r * 0.2));
                g.drawLines(cx, cy + r * 0.28, [-r * 0.52, r * 0.24, 0, -r * 0.36, r * 0.52, r * 0.24], color, Math.max(2, r * 0.2));
                break;
            }
            case 'chrono': {
                // Arcane hourglass with glowing golden sand
                g.drawPoly(
                    cx,
                    cy,
                    [-r * 0.56, -r * 0.78, r * 0.56, -r * 0.78, 0, 0, r * 0.56, r * 0.78, -r * 0.56, r * 0.78, 0, 0],
                    color,
                    accent,
                    1.2
                );
                g.drawLine(cx - r * 0.68, cy - r * 0.78, cx + r * 0.68, cy - r * 0.78, accent, 2);
                g.drawLine(cx - r * 0.68, cy + r * 0.78, cx + r * 0.68, cy + r * 0.78, accent, 2);
                break;
            }
            case 'flame': {
                // Stylized blazing phoenix flame tongue
                g.drawPoly(
                    cx,
                    cy,
                    [0, -r * 0.88, r * 0.64, r * 0.08, r * 0.42, r * 0.76, 0, r * 0.88, -r * 0.42, r * 0.76, -r * 0.64, r * 0.08],
                    color,
                    '#FDE047',
                    1.2
                );
                g.drawPoly(cx, cy + r * 0.14, [0, -r * 0.48, r * 0.28, r * 0.26, 0, r * 0.52, -r * 0.28, r * 0.26], '#FEF08A');
                break;
            }
            case 'meteor': {
                // Falling solar comet orb + fiery speed streaks
                g.drawLine(cx - r * 0.25, cy - r * 0.78, cx + r * 0.62, cy - r * 0.78 + r * 0.05, '#FB923C', 2);
                g.drawLine(cx - r * 0.65, cy - r * 0.35, cx + r * 0.35, cy - r * 0.85, '#FDE047', 2.2);
                g.drawLine(cx - r * 0.1, cy + r * 0.1, cx + r * 0.78, cy - r * 0.52, '#FB923C', 2);
                g.drawCircle(cx - r * 0.24, cy + r * 0.24, r * 0.48, color, '#FEF08A', 1.6);
                g.drawCircle(cx - r * 0.32, cy + r * 0.16, r * 0.20, '#FFFFFF');
                break;
            }
            case 'orb': {
                // Orbiting arcane sphere + tilted orbital track
                g.drawCircle(cx, cy, r * 0.76, undefined, color, 1.5);
                g.drawCircle(cx, cy, r * 0.36, color, accent, 1.3);
                g.drawCircle(cx + r * 0.68, cy - r * 0.34, r * 0.20, accent);
                g.drawCircle(cx - r * 0.68, cy + r * 0.34, r * 0.18, '#38BDF8');
                break;
            }
            case 'lightning': {
                // Sharp jagged thunderbolt
                g.drawPoly(
                    cx,
                    cy,
                    [
                        r * 0.18, -r * 0.88,
                        -r * 0.52, r * 0.06,
                        -r * 0.04, r * 0.06,
                        -r * 0.22, r * 0.88,
                        r * 0.54, -r * 0.08,
                        r * 0.06, -r * 0.08,
                    ],
                    color,
                    accent,
                    1.2
                );
                break;
            }
            case 'frost': {
                // 6-point crystalline frost ward snowflake
                for (let k = 0; k < 3; k++) {
                    const a = (k / 3) * Math.PI;
                    g.drawLine(
                        cx - Math.cos(a) * r * 0.82,
                        cy - Math.sin(a) * r * 0.82,
                        cx + Math.cos(a) * r * 0.82,
                        cy + Math.sin(a) * r * 0.82,
                        color,
                        Math.max(1.8, r * 0.17)
                    );
                }
                g.drawPoly(cx, cy, [0, -r * 0.36, r * 0.32, 0, 0, r * 0.36, -r * 0.32, 0], accent);
                break;
            }
            case 'grimoire':
            case 'scroll': {
                // Open gold-bound arcane spellbook
                g.drawPoly(
                    cx,
                    cy,
                    [-r * 0.78, -r * 0.56, 0, -r * 0.38, r * 0.78, -r * 0.56, r * 0.72, r * 0.62, 0, r * 0.78, -r * 0.72, r * 0.62],
                    color,
                    accent,
                    1.3
                );
                g.drawLine(cx, cy - r * 0.38, cx, cy + r * 0.78, accent, 1.5);
                break;
            }
            case 'crown': {
                // 3-peak gilded sovereign Boss Hunter crown
                g.drawPoly(
                    cx,
                    cy,
                    [
                        -r * 0.76, r * 0.56,
                        -r * 0.82, -r * 0.38,
                        -r * 0.32, r * 0.04,
                        0, -r * 0.72,
                        r * 0.32, r * 0.04,
                        r * 0.82, -r * 0.38,
                        r * 0.76, r * 0.56,
                    ],
                    color,
                    accent,
                    1.2
                );
                g.drawCircle(cx, cy - r * 0.76, r * 0.12, accent);
                break;
            }
            case 'swarm': {
                // Triple diamond horde crest
                g.drawPoly(cx, cy - r * 0.34, [0, -r * 0.34, r * 0.3, 0, 0, r * 0.34, -r * 0.3, 0], accent);
                g.drawPoly(cx - r * 0.42, cy + r * 0.32, [0, -r * 0.3, r * 0.26, 0, 0, r * 0.3, -r * 0.26, 0], color);
                g.drawPoly(cx + r * 0.42, cy + r * 0.32, [0, -r * 0.3, r * 0.26, 0, 0, r * 0.3, -r * 0.26, 0], color);
                break;
            }
            case 'rune': {
                // Carved arcane diamond tablet with inner glyph
                g.drawPoly(cx, cy, [0, -r * 0.86, r * 0.68, 0, 0, r * 0.86, -r * 0.68, 0], '#131C30', color, 1.8);
                g.drawLine(cx, cy - r * 0.5, cx, cy + r * 0.5, accent, 1.8);
                g.drawLine(cx - r * 0.32, cy - r * 0.16, cx + r * 0.32, cy + r * 0.16, color, 1.6);
                break;
            }
            case 'flask': {
                // Alchemist potion flask with glowing azure liquid
                g.drawRect(cx - r * 0.2, cy - r * 0.82, r * 0.4, r * 0.36, accent);
                g.drawPoly(
                    cx,
                    cy,
                    [-r * 0.22, -r * 0.46, r * 0.22, -r * 0.46, r * 0.72, r * 0.56, r * 0.52, r * 0.82, -r * 0.52, r * 0.82, -r * 0.72, r * 0.56],
                    color,
                    accent,
                    1.3
                );
                g.drawCircle(cx - r * 0.14, cy + r * 0.34, r * 0.14, accent);
                break;
            }
            case 'hat': {
                // Iconic pointed Wizard Hat silhouette
                g.drawPoly(
                    cx,
                    cy,
                    [r * 0.12, -r * 0.88, r * 0.56, r * 0.34, -r * 0.56, r * 0.34],
                    color,
                    accent,
                    1.2
                );
                g.drawPoly(
                    cx,
                    cy,
                    [-r * 0.88, r * 0.46, 0, r * 0.24, r * 0.88, r * 0.46, 0, r * 0.72],
                    color,
                    accent,
                    1.2
                );
                break;
            }
            case 'gear': {
                // Settings astrolabe cogwheel
                g.drawCircle(cx, cy, r * 0.52, undefined, color, Math.max(2.2, r * 0.22));
                g.drawCircle(cx, cy, r * 0.18, accent);
                for (let k = 0; k < 6; k++) {
                    const a = (k / 6) * Math.PI * 2;
                    g.drawLine(
                        cx + Math.cos(a) * r * 0.54,
                        cy + Math.sin(a) * r * 0.54,
                        cx + Math.cos(a) * r * 0.84,
                        cy + Math.sin(a) * r * 0.84,
                        color,
                        Math.max(2.2, r * 0.2)
                    );
                }
                break;
            }
        }
    }
}
