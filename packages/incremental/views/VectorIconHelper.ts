/**
 * Pure vector icon helper using verified LayaAir 3.x Laya.Graphics APIs.
 * Draws crisp theme-consistent resource/skill icons without requiring external PNGs.
 */
export function drawVectorIcon(
    g: Laya.Graphics,
    shape: string,
    cx: number,
    cy: number,
    size: number,
    color: string,
    strokeColor?: string
): void {
    const r = size * 0.5;
    switch (shape) {
        case 'coin': {
            g.drawCircle(cx, cy, r, color, strokeColor ?? '#7A5410', 1.8);
            g.drawRect(cx - r * 0.28, cy - r * 0.28, r * 0.56, r * 0.56, null, strokeColor ?? '#7A5410', 1.4);
            break;
        }
        case 'drop': {
            const pts = [
                0, -r * 1.1,
                r * 0.72, r * 0.2,
                r * 0.55, r * 0.85,
                0, r * 1.05,
                -r * 0.55, r * 0.85,
                -r * 0.72, r * 0.2,
            ];
            g.drawPoly(cx, cy, pts, color, strokeColor, strokeColor ? 1.5 : 0);
            break;
        }
        case 'hex': {
            const pts: number[] = [];
            for (let i = 0; i < 6; i++) {
                const a = (Math.PI / 3) * i - Math.PI / 6;
                pts.push(Math.cos(a) * r, Math.sin(a) * r);
            }
            g.drawPoly(cx, cy, pts, color, strokeColor, strokeColor ? 1.5 : 0);
            break;
        }
        case 'cube': {
            const pts = [
                0, -r,
                r * 0.88, -r * 0.48,
                r * 0.88, r * 0.48,
                0, r,
                -r * 0.88, r * 0.48,
                -r * 0.88, -r * 0.48,
            ];
            g.drawPoly(cx, cy, pts, color, strokeColor ?? '#ffffff', 1.2);
            g.drawLine(cx, cy, cx, cy + r, '#ffffff', 1);
            g.drawLine(cx, cy, cx - r * 0.85, cy - r * 0.45, '#ffffff', 1);
            g.drawLine(cx, cy, cx + r * 0.85, cy - r * 0.45, '#ffffff', 1);
            break;
        }
        case 'triangle': {
            const pts = [0, -r, r * 0.92, r * 0.8, -r * 0.92, r * 0.8];
            g.drawPoly(cx, cy, pts, color, strokeColor, strokeColor ? 1.4 : 0);
            break;
        }
        case 'star': {
            const pts: number[] = [];
            for (let i = 0; i < 10; i++) {
                const rad = i % 2 === 0 ? r : r * 0.45;
                const a = (Math.PI / 5) * i - Math.PI / 2;
                pts.push(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            g.drawPoly(cx, cy, pts, color, strokeColor, strokeColor ? 1.2 : 0);
            break;
        }
        case 'core': {
            const pts = [0, -r, r * 0.72, 0, 0, r, -r * 0.72, 0];
            g.drawPoly(cx, cy, pts, color, strokeColor ?? '#ffffff', 1.4);
            break;
        }
        case 'square':
        default: {
            g.drawRect(cx - r * 0.82, cy - r * 0.82, r * 1.64, r * 1.64, color, strokeColor, strokeColor ? 1.4 : 0);
            break;
        }
    }
}
