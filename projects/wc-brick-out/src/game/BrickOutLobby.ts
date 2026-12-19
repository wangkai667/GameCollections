import { DESIGN_H, DESIGN_W } from './BrickOutConfig';
import type { BrickRenderContext } from './BrickOutRenderer';
import type { BrickOutArtCache, RobotFaceExpr } from './BrickOutArtCache';

const FILE = 'assets/textures/toy.jpg';
const SIZE = 1254;
const VISOR_TILT_RAD = (-20.3 * Math.PI) / 180;

// Rounded UVs isolate the molded keys from the blue studio backdrop.
function capsule(cx: number, cy: number, width: number, height: number) {
    const radius = height / 2;
    const points = [0, 0], uv = [cx / SIZE, cy / SIZE], indices: number[] = [];
    for (let i = 0; i < 66; i++) {
        const angle = Math.PI * ((i % 33) / 32 - 0.5 + (i >= 33 ? 1 : 0));
        const x = (i >= 33 ? -1 : 1) * (width / 2 - radius) + radius * Math.cos(angle);
        const y = radius * Math.sin(angle);
        points.push(x, y);
        uv.push((cx + x) / SIZE, (cy + y) / SIZE);
        indices.push(0, i + 1, (i + 1) % 66 + 1);
    }
    return { points, vertices: new Float32Array(points), uv: new Float32Array(uv), indices: new Uint16Array(indices) };
}

const PLAY = capsule(312, 1067, 505, 149);
const DAILY = capsule(313, 1197, 322, 75);
const GEAR = capsule(66, 66, 80, 80);

// WX local package URLs and IDE resource-root URLs differ from the standalone Web build.
async function loadAtlas(): Promise<Laya.Texture> {
    const wx = (globalThis as { wx?: { createImage?: () => HTMLImageElement } }).wx;
    if (wx?.createImage) {
        try {
            const image = wx.createImage();
            await new Promise<void>((resolve, reject) => {
                image.onload = () => resolve();
                image.onerror = reject;
                image.src = FILE;
            });
            const bitmap = new Laya.Texture2D(SIZE, SIZE, Laya.TextureFormat.R8G8B8A8, false, false, true);
            bitmap.setImageData(image, false, false);
            return new Laya.Texture(bitmap);
        } catch (error) {
            console.warn('Local toy atlas unavailable, trying Laya loader', error);
        }
    }
    for (const path of [FILE, 'textures/toy.jpg']) {
        try {
            const texture: Laya.Texture | null = await Laya.loader.load(path, Laya.Loader.IMAGE);
            if (texture) return texture;
        } catch (error) {
            console.warn('Cannot load ' + path, error);
        }
    }
    throw new Error('Missing toy artwork');
}

function parts(sheet: Laya.Texture) {
    const cut = (x: number, y: number, w: number, h: number) => Laya.Texture.create(sheet, x, y, w, h);
    return {
        sheet,
        sky: cut(155, 2, 405, 64),
        logo: cut(1, 110, 623, 198),
        corner: cut(144, 48, 116, 32),
        hero: cut(1, 308, 623, 679),
        left: cut(1, 110, 2, 877),
        right: cut(622, 110, 2, 877),
        floor: cut(1, 984, 623, 3),
    };
}

export class BrickOutLobby {
    private loading = true;
    private art?: ReturnType<typeof parts>;
    private readonly _visorMtx = new Laya.Matrix();
    private readonly _sparkMtxs: Laya.Matrix[] = [];
    private _pokeUntilSec = -1;

    public get sheet(): Laya.Texture | undefined { return this.art?.sheet; }

    public async load(): Promise<void> {
        try {
            this.art = parts(await loadAtlas());
        } catch (error) {
            console.warn('Using compact lobby without artwork', error);
        } finally {
            this.loading = false;
        }
    }

    private _resolveRobotExpression(time: number, pressedId: string | null): RobotFaceExpr {
        if (pressedId === 'btn_play_main' || pressedId === 'btn_daily' || time < this._pokeUntilSec) {
            return 'excited';
        }
        // Lively organic 7.6s idle personality loop: happy -> blink -> curious glance -> happy -> wink -> double blink!
        const cycle = time % 7.6;
        if (cycle >= 1.55 && cycle < 1.70) return 'blink';
        if (cycle >= 2.25 && cycle < 3.45) return 'curious';
        if (cycle >= 3.45 && cycle < 3.59) return 'blink';
        if (cycle >= 4.75 && cycle < 5.75) return 'wink';
        if ((cycle >= 6.80 && cycle < 6.94) || (cycle >= 7.06 && cycle < 7.19)) return 'blink';
        return 'happy';
    }

    public draw(g: Laya.Graphics, ctx: BrickRenderContext, cache: BrickOutArtCache): void {
        const art = this.art;
        const { titleInset: extra, safeTop, safeBottom, time } = ctx;
        const top = -extra + safeTop;
        const bottom = DESIGN_H + extra - Math.max(22, safeBottom);
        const scale = Math.min(DESIGN_W / 623, (bottom - top) / 1240);
        const w = 623 * scale, edge = (DESIGN_W - w) / 2;
        const space = bottom - top - 1240 * scale;
        const baseLogoY = top + 110 * scale + space * 0.38;
        // Subtle organic idle float on the whole studio hero + playful bounce when poked!
        const pokeRem = Math.max(0, this._pokeUntilSec - time);
        const pokeHop = pokeRem > 0 ? Math.sin((1 - pokeRem / 1.1) * Math.PI * 3) * 5.5 * scale * (pokeRem / 1.1) : 0;
        const heroBob = Math.sin(time * 2.0) * 2.4 * scale - pokeHop;
        const logoY = baseLogoY + heroBob;
        const playY = baseLogoY + 963 * scale + space * 0.3;
        const dailyY = playY + 128 * scale;
        const gearY = top + 56 * scale;
        g.drawRect(0, -extra, DESIGN_W, DESIGN_H + 2 * extra, '#ADD6EB');
        if (this.loading) {
            for (let i = 0; i < 3; i++) {
                const lift = 8 * Math.sin(time * 6 - i);
                g.drawCircle(332 + i * 28, 640 - lift, 8, '#FFF7E7');
            }
            return;
        }
        if (art) {
            g.drawTexture(art.sky, 0, -extra, DESIGN_W, logoY + extra + 1);
            g.drawTexture(art.logo, edge, logoY, w, 198 * scale + 0.5);
            g.drawTexture(art.corner, edge, logoY - 1, 117 * scale, 25 * scale);
            g.drawTexture(art.hero, edge, logoY + 198 * scale, w, 679 * scale + 0.5);
            if (edge > 0) {
                g.drawTexture(art.left, 0, logoY, edge + 0.5, 877 * scale);
                g.drawTexture(art.right, DESIGN_W - edge - 0.5, logoY, edge + 0.5, 877 * scale);
            }
            const floorY = logoY + 877 * scale;
            g.drawTexture(art.sky, 0, floorY, DESIGN_W, DESIGN_H + extra - floorY + 1);
            for (let i = 0; i < 8; i++) {
                g.drawTexture(art.floor, edge, floorY + i * 3, w, 3.2, null, 1 - i / 8);
            }

            // 1. Live Animated Expressive Robot LED Visor Face (100% seamless over toy.jpg's visor!)
            const expr = this._resolveRobotExpression(time, ctx.pressedId);
            const faceTex = cache.getRobotFaceTex(expr);
            if (faceTex) {
                const visorCx = edge + (240 - 1) * scale;
                const visorCy = logoY + (470 - 110) * scale;
                const eyeFloat = Math.sin(time * 2.8) * 1.1 * scale;
                const vw = 156 * scale;
                const vh = 92 * scale;
                const m = this._visorMtx;
                m.identity();
                m.translate(-vw * 0.5, -vh * 0.5 + eyeFloat);
                m.rotate(VISOR_TILT_RAD);
                m.translate(visorCx, visorCy);
                g.drawTexture(faceTex, 0, 0, vw, vh, m);
            }

            // 2. Crisp Vector Star Twinkles beside Wind-Up Key & Popping Red Brick (ZERO blurry glow blobs!)
            const sparkTex = cache.getParticleSprite('spark');
            if (sparkTex) {
                const glints: Array<{ tx: number; ty: number; phase: number; sz: number; col: string }> = [
                    { tx: 108, ty: 334, phase: 0.0, sz: 22, col: '#FFF9D6' },
                    { tx: 226, ty: 320, phase: 2.1, sz: 17, col: '#FFE278' },
                    { tx: 462, ty: 334, phase: 1.0, sz: 20, col: '#FFFDF0' },
                    { tx: 548, ty: 404, phase: 3.4, sz: 16, col: '#BAE6FD' },
                ];
                for (let i = 0; i < glints.length; i++) {
                    const gl = glints[i];
                    const pulse = Math.pow(Math.max(0, Math.sin(time * 2.6 + gl.phase)), 3);
                    if (pulse < 0.08) continue;
                    const gx = edge + (gl.tx - 1) * scale;
                    const gy = logoY + (gl.ty - 110) * scale;
                    const sSz = gl.sz * scale * (0.55 + 0.55 * pulse);
                    let sm = this._sparkMtxs[i];
                    if (!sm) {
                        sm = new Laya.Matrix();
                        this._sparkMtxs[i] = sm;
                    }
                    sm.identity();
                    sm.translate(-sSz * 0.5, -sSz * 0.5);
                    sm.rotate(time * 0.8 + gl.phase);
                    sm.translate(gx, gy);
                    g.drawTexture(sparkTex, 0, 0, sSz, sSz, sm, Math.min(0.95, pulse * 0.92), gl.col);
                }
            }

            // 3. Interactive Robot Mascot Tap Reaction (tap robot head/body for a delighted hop + grin!)
            if (ctx.activeModal === 'none') {
                const rx = edge + 78 * scale;
                const ry = logoY + 206 * scale;
                ctx.registerHit('lobby_robot_poke', rx, ry, 286 * scale, 260 * scale, () => {
                    this._pokeUntilSec = ctx.time + 1.1;
                });
            }
        } else {
            const logo = cache.getHeroLogo();
            if (logo) g.drawTexture(logo, 30, logoY, 660, 172);
            const board = cache.getLobbyPlaceholder();
            if (board) g.drawTexture(board, 104, logoY + 240 * scale, 512, 512);
        }

        const button = (id: string, mesh: typeof PLAY, cx: number, cy: number, width: number, height: number,
                        text: string, onClick: () => void, breathe = false) => {
            const down = ctx.pressedId === id;
            const breathScale = breathe && !down ? 1 + 0.014 * Math.sin(time * 2.7) : 1;
            const s = scale * (down ? 0.955 : breathScale);
            const y = cy + (down ? 5 : 0);
            const shadow = cache.getLobbyShadow(width, height);
            if (shadow) {
                g.drawTexture(shadow, cx - (width / 2 + 32) * s, y - (height / 2 + 32) * s,
                    (width + 64) * s, (height + 64) * s, null, down ? 0.36 : 0.82);
            }
            if (art) {
                for (let i = 0; i < mesh.points.length; i++) mesh.vertices[i] = mesh.points[i] * s;
                g.drawTriangles(art.sheet, cx, y, mesh.vertices, mesh.uv, mesh.indices);
            } else {
                const key = cache.get3DCushionCardTex(width, height, height / 2,
                    mesh === PLAY ? '#FFA745' : '#FFFFF8', mesh === PLAY ? '#FF6503' : '#F0DABE',
                    mesh === PLAY ? '#B44810' : '#C5AC94', '#FFFFFF', '#E8CCA3', 6, 2, false, '#C6B195');
                if (key) g.drawTexture(key, cx - width * s / 2, y - height * s / 2, width * s, height * s);
                const size = Math.round((mesh === PLAY ? 58 : 32) * s);
                g.fillText(text, cx, y - size * 0.56, '900 ' + size + 'px sans-serif', mesh === PLAY ? '#FFFFFF' : '#0B4551', 'center');
            }
            if (ctx.activeModal === 'none') {
                ctx.registerHit(id, cx - width * scale / 2 - 5, cy - height * scale / 2 - 5, width * scale + 10, height * scale + 10, onClick);
            }
        };
        button('settings', GEAR, 76, gearY, 80, 80, '⚙', () => ctx.onOpenModal('menu'));
        button('btn_play_main', PLAY, 360, playY, 505, 149, '开始游戏', () => ctx.onStartCampaign(false), true);
        button('btn_daily', DAILY, 360, dailyY, 322, 75, '每日挑战', ctx.onStartDaily);
    }
}
