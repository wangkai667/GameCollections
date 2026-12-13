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
    | 'gem'
    | 'sound_on'
    | 'sound_off'
    | 'chevron_l'
    | 'chevron_r'
    | 'play_video'
    | 'close_x'
    | 'warning'
    | 'pause'
    | 'speed';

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
                // Sculpted faceted diagonal greatsword blade + curved gold crossguard + ruby pommel
                g.drawPoly(
                    cx,
                    cy,
                    [
                        r * 0.78, -r * 0.78,
                        r * 0.62, -r * 0.30,
                        -r * 0.22, r * 0.44,
                        -r * 0.44, r * 0.22,
                        r * 0.30, -r * 0.62,
                    ],
                    color,
                    accent,
                    1.1
                );
                // Crisp center fuller highlight ridge
                g.drawLine(cx - r * 0.24, cy + r * 0.24, cx + r * 0.68, cy - r * 0.68, accent, Math.max(1.2, r * 0.1));
                // Gilded crossguard
                g.drawLine(cx - r * 0.56, cy + r * 0.06, cx - r * 0.06, cy + r * 0.56, '#F6E0A6', Math.max(2.2, r * 0.22));
                // Grip + pommel
                g.drawLine(cx - r * 0.34, cy + r * 0.34, cx - r * 0.66, cy + r * 0.66, '#78350F', Math.max(2.2, r * 0.2));
                g.drawCircle(cx - r * 0.70, cy + r * 0.70, r * 0.17, '#FACC15', '#78350F', 0.8);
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
                // Concentric arcane range compass + 4 outward cardinal arrows
                g.drawCircle(cx, cy, r * 0.62, undefined, color, Math.max(1.5, r * 0.14));
                g.drawCircle(cx, cy, r * 0.24, color, accent, 1.0);
                const dirs: Array<[number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]];
                for (const [dx, dy] of dirs) {
                    const tipX = cx + dx * r * 0.92;
                    const tipY = cy + dy * r * 0.92;
                    const bx = cx + dx * r * 0.58;
                    const by = cy + dy * r * 0.58;
                    g.drawPoly(
                        0,
                        0,
                        [tipX, tipY, bx - dy * r * 0.16, by + dx * r * 0.16, bx + dy * r * 0.16, by - dx * r * 0.16],
                        accent
                    );
                }
                break;
            }
            case 'multishot': {
                // 3 fanned tapered energy arrows with crisp arrowheads
                const angles = [-0.42, 0, 0.42];
                for (let i = 0; i < angles.length; i++) {
                    const a = -Math.PI * 0.25 + angles[i];
                    const ca = Math.cos(a);
                    const sa = Math.sin(a);
                    const nx = -sa;
                    const ny = ca;
                    const x0 = cx - ca * r * 0.58;
                    const y0 = cy - sa * r * 0.58;
                    const x1 = cx + ca * r * 0.78;
                    const y1 = cy + sa * r * 0.78;
                    g.drawLine(x0, y0, x1 - ca * r * 0.22, y1 - sa * r * 0.22, i === 1 ? accent : color, Math.max(1.7, r * 0.16));
                    const headBaseX = x1 - ca * r * 0.34;
                    const headBaseY = y1 - sa * r * 0.34;
                    g.drawPoly(
                        0,
                        0,
                        [
                            x1, y1,
                            headBaseX + nx * r * 0.19, headBaseY + ny * r * 0.19,
                            headBaseX - nx * r * 0.19, headBaseY - ny * r * 0.19,
                        ],
                        i === 1 ? '#FFFFFF' : accent
                    );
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
            case 'bastion': {
                // Dedicated crenellated castle tower parapet
                g.drawRect(cx - r * 0.58, cy - r * 0.18, r * 1.16, r * 0.96, color, accent, 1.2);
                // 3 battlement merlons
                g.drawRect(cx - r * 0.66, cy - r * 0.72, r * 0.34, r * 0.54, color, accent, 1.1);
                g.drawRect(cx - r * 0.17, cy - r * 0.72, r * 0.34, r * 0.54, color, accent, 1.1);
                g.drawRect(cx + r * 0.32, cy - r * 0.72, r * 0.34, r * 0.54, color, accent, 1.1);
                // Arched gate slit
                g.drawRect(cx - r * 0.16, cy + r * 0.16, r * 0.32, r * 0.58, '#0B101E');
                break;
            }
            case 'shield':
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
            case 'wave_gold': {
                // Twin stacked embossed bounty coins
                g.drawCircle(cx + r * 0.26, cy - r * 0.22, r * 0.54, '#CA8A04', accent, 1.2);
                g.drawCircle(cx - r * 0.20, cy + r * 0.18, r * 0.58, color, accent, 1.4);
                g.drawPoly(cx - r * 0.20, cy + r * 0.18, [0, -r * 0.24, r * 0.18, 0, 0, r * 0.24, -r * 0.18, 0], accent);
                break;
            }
            case 'coin':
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
            case 'pendant': {
                // Ornate arcane amulet medallion on gilded chain arc
                g.drawLines(cx, cy, [-r * 0.52, -r * 0.72, 0, -r * 0.24, r * 0.52, -r * 0.72], '#F6E0A6', Math.max(1.5, r * 0.14));
                g.drawCircle(cx, cy + r * 0.22, r * 0.56, '#1E1B4B', '#F6E0A6', 1.6);
                g.drawPoly(cx, cy + r * 0.22, [0, -r * 0.34, r * 0.28, 0, 0, r * 0.34, -r * 0.28, 0], color, accent, 1.0);
                break;
            }
            case 'soul': {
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
                // Cohesive blazing diagonal solar comet + fiery wake streaks
                g.drawPoly(
                    cx,
                    cy,
                    [
                        -r * 0.58, r * 0.04,
                        r * 0.68, -r * 0.84,
                        r * 0.18, -r * 0.06,
                        r * 0.82, -r * 0.38,
                        r * 0.04, r * 0.56,
                    ],
                    '#EA580C'
                );
                g.drawLine(cx - r * 0.32, cy + r * 0.06, cx + r * 0.58, cy - r * 0.76, '#FDE047', Math.max(1.8, r * 0.18));
                g.drawCircle(cx - r * 0.24, cy + r * 0.24, r * 0.46, color, '#FEF08A', 1.5);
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
                // True 6-branch crystalline frost snowflake with outer V-barbs
                const lw = Math.max(1.6, r * 0.15);
                for (let k = 0; k < 6; k++) {
                    const a = (k / 6) * Math.PI * 2 - Math.PI * 0.5;
                    const ca = Math.cos(a);
                    const sa = Math.sin(a);
                    g.drawLine(cx, cy, cx + ca * r * 0.86, cy + sa * r * 0.86, color, lw);
                    // Crisp outer crystal V-barbs
                    const bx = cx + ca * r * 0.52;
                    const by = cy + sa * r * 0.52;
                    const b1 = a + 0.68;
                    const b2 = a - 0.68;
                    g.drawLine(bx, by, bx + Math.cos(b1) * r * 0.28, by + Math.sin(b1) * r * 0.28, accent, Math.max(1.1, r * 0.1));
                    g.drawLine(bx, by, bx + Math.cos(b2) * r * 0.28, by + Math.sin(b2) * r * 0.28, accent, Math.max(1.1, r * 0.1));
                }
                g.drawPoly(cx, cy, [0, -r * 0.30, r * 0.26, 0, 0, r * 0.30, -r * 0.26, 0], accent);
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
                // Sculpted curved-brim pointed Wizard Hat with golden star band
                g.drawPoly(
                    cx,
                    cy,
                    [-r * 0.90, r * 0.44, -r * 0.36, r * 0.22, r * 0.36, r * 0.22, r * 0.90, r * 0.44, 0, r * 0.68],
                    color,
                    accent,
                    1.2
                );
                g.drawPoly(
                    cx,
                    cy,
                    [r * 0.24, -r * 0.86, -r * 0.08, -r * 0.42, r * 0.54, r * 0.32, -r * 0.54, r * 0.32],
                    color,
                    accent,
                    1.2
                );
                g.drawLine(cx - r * 0.48, cy + r * 0.24, cx + r * 0.48, cy + r * 0.24, '#FACC15', Math.max(2, r * 0.18));
                g.drawPoly(cx, cy + r * 0.10, [0, -r * 0.16, r * 0.12, 0, 0, r * 0.16, -r * 0.12, 0], '#FEF08A');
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
            case 'sound_on': {
                // Crisp vector speaker cone + dual sound arcs
                g.drawPoly(
                    cx,
                    cy,
                    [-r * 0.72, -r * 0.28, -r * 0.32, -r * 0.28, r * 0.14, -r * 0.68, r * 0.14, r * 0.68, -r * 0.32, r * 0.28, -r * 0.72, r * 0.28],
                    color
                );
                g.drawLines(cx, cy, [r * 0.38, -r * 0.34, r * 0.56, 0, r * 0.38, r * 0.34], accent, Math.max(1.6, r * 0.16));
                g.drawLines(cx, cy, [r * 0.64, -r * 0.56, r * 0.86, 0, r * 0.64, r * 0.56], color, Math.max(1.5, r * 0.15));
                break;
            }
            case 'sound_off': {
                // Muted speaker cone + crisp crimson slash
                g.drawPoly(
                    cx,
                    cy,
                    [-r * 0.72, -r * 0.28, -r * 0.32, -r * 0.28, r * 0.14, -r * 0.68, r * 0.14, r * 0.68, -r * 0.32, r * 0.28, -r * 0.72, r * 0.28],
                    '#64748B'
                );
                g.drawLine(cx + r * 0.32, cy - r * 0.36, cx + r * 0.82, cy + r * 0.36, '#F43F5E', Math.max(1.8, r * 0.18));
                g.drawLine(cx + r * 0.82, cy - r * 0.36, cx + r * 0.32, cy + r * 0.36, '#F43F5E', Math.max(1.8, r * 0.18));
                break;
            }
            case 'chevron_l': {
                g.drawLines(cx, cy, [r * 0.28, -r * 0.62, -r * 0.34, 0, r * 0.28, r * 0.62], color, Math.max(2.2, r * 0.24));
                break;
            }
            case 'chevron_r': {
                g.drawLines(cx, cy, [-r * 0.28, -r * 0.62, r * 0.34, 0, -r * 0.28, r * 0.62], color, Math.max(2.2, r * 0.24));
                break;
            }
            case 'play_video': {
                // Sleek rounded video play badge
                g.drawCircle(cx, cy, r * 0.82, undefined, color, Math.max(1.5, r * 0.16));
                g.drawPoly(cx, cy, [-r * 0.26, -r * 0.44, r * 0.50, 0, -r * 0.26, r * 0.44], accent);
                break;
            }
            case 'close_x': {
                const lw = Math.max(2, r * 0.22);
                g.drawLine(cx - r * 0.56, cy - r * 0.56, cx + r * 0.56, cy + r * 0.56, color, lw);
                g.drawLine(cx + r * 0.56, cy - r * 0.56, cx - r * 0.56, cy + r * 0.56, color, lw);
                break;
            }
            case 'warning': {
                g.drawPoly(cx, cy, [0, -r * 0.82, r * 0.84, r * 0.70, -r * 0.84, r * 0.70], color, accent, 1.2);
                g.drawLine(cx, cy - r * 0.32, cx, cy + r * 0.18, '#1A0B0E', Math.max(2, r * 0.22));
                g.drawCircle(cx, cy + r * 0.44, Math.max(1.4, r * 0.13), '#1A0B0E');
                break;
            }
            case 'pause': {
                g.drawRect(cx - r * 0.46, cy - r * 0.58, r * 0.32, r * 1.16, color);
                g.drawRect(cx + r * 0.14, cy - r * 0.58, r * 0.32, r * 1.16, color);
                break;
            }
            case 'speed': {
                g.drawPoly(cx, cy, [-r * 0.74, -r * 0.52, -r * 0.04, 0, -r * 0.74, r * 0.52], color);
                g.drawPoly(cx, cy, [0, -r * 0.52, r * 0.74, 0, 0, r * 0.52], accent);
                break;
            }
        }
    }
}
