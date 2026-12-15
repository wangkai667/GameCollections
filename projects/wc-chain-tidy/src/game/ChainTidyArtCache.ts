/**
 * 《一抽带一串：连锁收杂物》 (Chain Tidy) — Hybrid Studio AI Art + Procedural Fallback Cache.
 * Loads our Nano Banana studio textures (`assets/textures/desk_*.jpg` & 3 cutout RGBA 576×576 atlases)
 * asynchronously via Laya.loader, slices crisp 192×192 sub-textures for all 23 item types + desk pets,
 * and seamlessly serves premultiplied-alpha procedural canvas sprites during the ~30ms load frame!
 */

import { DESIGN_W, LAYOUT, PropKind, TidyCategory, TidyItemType } from './ChainTidyConfig';
import { DeskCompanionId, DeskThemeId, ROOM_THEME_MAP, ROOM_THEMES } from './ChainTidyMeta';

const CELL = 192;

interface AtlasSlot {
    sheet: 'anchors_tech' | 'clothing_metal' | 'daily_special' | 'v4_items' | 'v5_snack' | 'v5_study';
    col: number;
    row: number;
}

/** Exact 3×3 cell map matching scripts/process-chain-tidy-art.py */
const ITEM_ATLAS_MAP: Record<TidyItemType, AtlasSlot> = {
    power_strip: { sheet: 'anchors_tech', col: 0, row: 0 },
    clothesline: { sheet: 'anchors_tech', col: 1, row: 0 },
    magnet: { sheet: 'anchors_tech', col: 2, row: 0 },
    usb_cable: { sheet: 'anchors_tech', col: 0, row: 1 },
    adapter: { sheet: 'anchors_tech', col: 1, row: 1 },
    mouse: { sheet: 'anchors_tech', col: 2, row: 1 },
    headphones: { sheet: 'anchors_tech', col: 0, row: 2 },
    flash_drive: { sheet: 'anchors_tech', col: 1, row: 2 },
    gamepad_mini: { sheet: 'anchors_tech', col: 2, row: 2 },

    sock: { sheet: 'clothing_metal', col: 0, row: 0 },
    tshirt: { sheet: 'clothing_metal', col: 0, row: 1 },
    beanie: { sheet: 'clothing_metal', col: 1, row: 1 },
    mitten: { sheet: 'clothing_metal', col: 2, row: 1 },
    scarf: { sheet: 'clothing_metal', col: 0, row: 2 },
    key: { sheet: 'clothing_metal', col: 1, row: 2 },
    coin: { sheet: 'clothing_metal', col: 2, row: 2 },

    paperclip: { sheet: 'daily_special', col: 0, row: 0 },
    scissors: { sheet: 'daily_special', col: 1, row: 0 },
    mug: { sheet: 'daily_special', col: 2, row: 0 },
    tape: { sheet: 'daily_special', col: 0, row: 1 },
    notebook: { sheet: 'daily_special', col: 1, row: 1 },
    comb: { sheet: 'daily_special', col: 2, row: 1 },
    wooden_tray: { sheet: 'daily_special', col: 0, row: 2 },

    // v4.0 Expanded World Items & 5th Anchor Ribbon Bundle!
    ribbon_bundle: { sheet: 'v4_items', col: 0, row: 0 },
    camera_mini: { sheet: 'v4_items', col: 1, row: 0 },
    earbuds_case: { sheet: 'v4_items', col: 2, row: 0 },
    slipper_plush: { sheet: 'v4_items', col: 0, row: 1 },
    sunglasses: { sheet: 'v4_items', col: 1, row: 1 },
    watch_metal: { sheet: 'v4_items', col: 2, row: 1 },
    alarm_clock: { sheet: 'v4_items', col: 1, row: 2 },

    // v5.0 5-Category Expansion: Mint Café Snacks (Green) & Lavender Stationery (Purple)!
    boba_tea: { sheet: 'v5_snack', col: 0, row: 0 },
    matcha_donut: { sheet: 'v5_snack', col: 1, row: 0 },
    cookie_tin: { sheet: 'v5_snack', col: 0, row: 1 },
    pen_set: { sheet: 'v5_study', col: 0, row: 0 },
    sticky_notes: { sheet: 'v5_study', col: 1, row: 0 },
    eraser_cute: { sheet: 'v5_study', col: 0, row: 1 },
};

const SOCK_COLOR_SLOTS: Record<string, AtlasSlot> = {
    '#FB7185': { sheet: 'clothing_metal', col: 0, row: 0 },
    '#38BDF8': { sheet: 'clothing_metal', col: 1, row: 0 },
    '#FACC15': { sheet: 'clothing_metal', col: 2, row: 0 },
};

function canvasToLayaTexture(canvas: HTMLCanvasElement): Laya.Texture | null {
    if (typeof Laya === 'undefined' || !Laya.Texture2D || !Laya.Texture) return null;
    try {
        // LayaAir 3.4 2D WebGL renders sprites with premultiplied alpha blending (ONE, ONE_MINUS_SRC_ALPHA)
        const tex2d = new Laya.Texture2D(
            canvas.width,
            canvas.height,
            Laya.TextureFormat.R8G8B8A8,
            false,
            false,
            false,
            true
        );
        tex2d.setImageData(canvas, true, false);
        tex2d.wrapModeU = Laya.WrapMode.Clamp;
        tex2d.wrapModeV = Laya.WrapMode.Clamp;
        tex2d.filterMode = Laya.FilterMode.Bilinear;
        return new Laya.Texture(tex2d);
    } catch {
        return null;
    }
}

function loadLayaTexture(url: string): Promise<Laya.Texture | null> {
    if (typeof Laya === 'undefined' || !Laya.loader) return Promise.resolve(null);
    return new Promise((resolve) => {
        Laya.loader
            .load(url)
            .then((res: unknown) => {
                if (res instanceof Laya.Texture) {
                    resolve(res);
                } else if (res instanceof Laya.Texture2D) {
                    resolve(new Laya.Texture(res));
                } else {
                    resolve(null);
                }
            })
            .catch(() => resolve(null));
    });
}

export class ChainTidyArtCache {
    private readonly _aiDesks = new Map<DeskThemeId, Laya.Texture>();
    private readonly _fallbackDesks = new Map<DeskThemeId, Laya.Texture>();
    private readonly _atlasSheets = new Map<string, Laya.Texture>();
    private readonly _slicedSprites = new Map<string, Laya.Texture>();
    private _softShadowTex: Laya.Texture | null = null;
    private _preloaded = false;

    /** Preload all 4 AI room desks + 3 cutout 576×576 studio sprite atlases asynchronously (448 KB total!). */
    public preloadStudioAssetsAsync(): void {
        if (this._preloaded) return;
        this._preloaded = true;

        for (const theme of ROOM_THEMES) {
            loadLayaTexture(`assets/textures/${theme.texFile}`).then((tex) => {
                if (tex) this._aiDesks.set(theme.id, tex);
            });
        }

        const sheets: Array<{ key: AtlasSlot['sheet']; file: string }> = [
            { key: 'anchors_tech', file: 'atlas_anchors_tech.png' },
            { key: 'clothing_metal', file: 'atlas_clothing_metal.png' },
            { key: 'daily_special', file: 'atlas_daily_special.png' },
            { key: 'v4_items', file: 'atlas_v4_items.png' },
        ];
        for (const sh of sheets) {
            loadLayaTexture(`assets/textures/${sh.file}`).then((tex) => {
                if (!tex) return;
                this._atlasSheets.set(sh.key, tex);
                const cw = Math.round((tex.width || CELL * 3) / 3);
                const ch = Math.round((tex.height || CELL * 3) / 3);
                for (let row = 0; row < 3; row++) {
                    for (let col = 0; col < 3; col++) {
                        const sub = Laya.Texture.createFromTexture(tex, col * cw, row * ch, cw, ch);
                        if (sub) this._slicedSprites.set(`${sh.key}:${col},${row}`, sub);
                    }
                }
            });
        }

        // Load 2×2 Extras Atlas (Brass Desk Lamp, Golden Bell Charm, Handheld Vacuum Nozzle, Gift Box!)
        loadLayaTexture('assets/textures/atlas_extras.png').then((tex) => {
            if (!tex) return;
            this._atlasSheets.set('extras', tex);
            const cw = Math.round((tex.width || CELL * 2) / 2);
            const ch = Math.round((tex.height || CELL * 2) / 2);
            const keys = [
                ['desk_lamp', 0, 0],
                ['desk_charm', 1, 0],
                ['gift_box', 1, 1],
            ] as const;
            for (const [k, col, row] of keys) {
                const sub = Laya.Texture.createFromTexture(tex, col * cw, row * ch, cw, ch);
                if (sub) this._slicedSprites.set(`extra:${k}`, sub);
            }
        });

        // Load 2×2 Sculpted Storage Bins & Trophy Rosette Atlas (256px cells!)
        loadLayaTexture('assets/textures/atlas_bins_ui.png').then((tex) => {
            if (!tex) return;
            this._atlasSheets.set('bins_ui', tex);
            const cw = Math.round((tex.width || 512) / 2);
            const ch = Math.round((tex.height || 512) / 2);
            const keys = [
                ['bin:tech', 0, 0],
                ['bin:clothing', 1, 0],
                ['bin:daily', 0, 1],
                ['extra:trophy_rosette', 1, 1],
            ] as const;
            for (const [k, col, row] of keys) {
                const sub = Laya.Texture.createFromTexture(tex, col * cw, row * ch, cw, ch);
                if (sub) this._slicedSprites.set(k, sub);
            }
        });

        // Load 2×2 Cozy Boosters & Gold Coin Stack Atlas!
        loadLayaTexture('assets/textures/atlas_boosters.png').then((tex) => {
            if (!tex) return;
            this._atlasSheets.set('boosters', tex);
            const cw = Math.round((tex.width || CELL * 2) / 2);
            const ch = Math.round((tex.height || CELL * 2) / 2);
            const keys = [
                ['booster:xray', 0, 0],
                ['booster:scatter', 0, 1],
                ['extra:coin_stack', 1, 1],
            ] as const;
            for (const [k, col, row] of keys) {
                const sub = Laya.Texture.createFromTexture(tex, col * cw, row * ch, cw, ch);
                if (sub) this._slicedSprites.set(k, sub);
            }
        });

        // Load 3×3 v4.0 Boosters, New Desk Pets & Event/Quest Emblems Atlas!
        loadLayaTexture('assets/textures/atlas_v4_boosters_pets.png').then((tex) => {
            if (!tex) return;
            this._atlasSheets.set('v4_boosters_pets', tex);
            const cw = Math.round((tex.width || CELL * 3) / 3);
            const ch = Math.round((tex.height || CELL * 3) / 3);
            const keys = [
                ['booster:freeze', 0, 0],
                ['booster:sort_storm', 1, 0],
                ['booster:magnet_surge', 2, 0],
                ['comp:desk_shiba', 0, 1],
                ['comp:desk_bunny', 1, 1],
                ['comp:desk_musicbox', 2, 1],
                ['comp:desk_maneki', 0, 2],
                ['extra:event_crown', 1, 2],
                ['extra:quest_chest', 2, 2],
            ] as const;
            for (const [k, col, row] of keys) {
                const sub = Laya.Texture.createFromTexture(tex, col * cw, row * ch, cw, ch);
                if (sub) this._slicedSprites.set(k, sub);
            }
        });

        // Load 2×2 v5.0 Mint Café Snack Atlas (boba_tea, matcha_donut, cookie_tin + Mint Snack Basket!)
        loadLayaTexture('assets/textures/atlas_v5_snack.png').then((tex) => {
            if (!tex) return;
            this._atlasSheets.set('v5_snack', tex);
            const cw = Math.round((tex.width || 512) / 2);
            const ch = Math.round((tex.height || 512) / 2);
            for (let row = 0; row < 2; row++) {
                for (let col = 0; col < 2; col++) {
                    const sub = Laya.Texture.createFromTexture(tex, col * cw, row * ch, cw, ch);
                    if (sub) this._slicedSprites.set(`v5_snack:${col},${row}`, sub);
                }
            }
            const binSub = Laya.Texture.createFromTexture(tex, cw, ch, cw, ch);
            if (binSub) this._slicedSprites.set('bin:snack', binSub);
        });

        // Load 2×2 v5.0 Lavender Stationery Atlas (pen_set, sticky_notes, eraser_cute + Lavender Study Box!)
        loadLayaTexture('assets/textures/atlas_v5_study.png').then((tex) => {
            if (!tex) return;
            this._atlasSheets.set('v5_study', tex);
            const cw = Math.round((tex.width || 512) / 2);
            const ch = Math.round((tex.height || 512) / 2);
            for (let row = 0; row < 2; row++) {
                for (let col = 0; col < 2; col++) {
                    const sub = Laya.Texture.createFromTexture(tex, col * cw, row * ch, cw, ch);
                    if (sub) this._slicedSprites.set(`v5_study:${col},${row}`, sub);
                }
            }
            const binSub = Laya.Texture.createFromTexture(tex, cw, ch, cw, ch);
            if (binSub) this._slicedSprites.set('bin:study', binSub);
        });
    }

    /** Soft Gaussian-feathered contact drop shadow texture (premultiplied alpha -> clean warm dark shadow!). */
    public getSoftShadowTexture(): Laya.Texture | null {
        if (this._softShadowTex) return this._softShadowTex;
        if (typeof document === 'undefined') return null;
        const s = 96;
        const canvas = document.createElement('canvas');
        canvas.width = s;
        canvas.height = s;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        const c = s * 0.5;
        const grd = ctx.createRadialGradient(c, c, s * 0.06, c, c, s * 0.48);
        grd.addColorStop(0, 'rgba(32,16,6,0.36)');
        grd.addColorStop(0.46, 'rgba(32,16,6,0.19)');
        grd.addColorStop(0.76, 'rgba(32,16,6,0.06)');
        grd.addColorStop(1, 'rgba(32,16,6,0)');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, s, s);
        this._softShadowTex = canvasToLayaTexture(canvas);
        return this._softShadowTex;
    }

    /** Returns AI-illustrated Room Desk background texture (or warm procedural wood fallback during initial 30ms). */
    public getDeskTexture(themeId: DeskThemeId): Laya.Texture | null {
        const ai = this._aiDesks.get(themeId);
        if (ai) return ai;
        const fb = this._fallbackDesks.get(themeId);
        if (fb) return fb;
        if (typeof document === 'undefined') return null;

        const spec = ROOM_THEME_MAP[themeId] ?? ROOM_THEME_MAP.warm_oak;
        const w = DESIGN_W;
        const h = LAYOUT.playBottom - LAYOUT.playTop + 8;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        const grd = ctx.createLinearGradient(0, 0, w, h);
        grd.addColorStop(0, spec.woodLight);
        grd.addColorStop(0.55, spec.woodBase);
        grd.addColorStop(1, spec.woodGrain);
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, w, h);
        const tex = canvasToLayaTexture(canvas);
        if (tex) this._fallbackDesks.set(themeId, tex);
        return tex;
    }

    /** Returns crisp 192×192 AI cutout studio sprite for any clutter or chain anchor item! */
    public getItemTexture(type: TidyItemType, primaryColor: string): Laya.Texture | null {
        let slot: AtlasSlot = ITEM_ATLAS_MAP[type];
        if (type === 'sock' && SOCK_COLOR_SLOTS[primaryColor]) {
            slot = SOCK_COLOR_SLOTS[primaryColor];
        }
        return this._slicedSprites.get(`${slot.sheet}:${slot.col},${slot.row}`) ?? null;
    }

    /** Returns AI studio cutout sprite for ALL 8 Cozy Desk Companions! */
    public getCompanionTexture(compId: DeskCompanionId): Laya.Texture | null {
        if (compId === 'desk_cat') return this._slicedSprites.get('daily_special:1,2') ?? null;
        if (compId === 'desk_succulent') return this._slicedSprites.get('daily_special:2,2') ?? null;
        if (compId === 'desk_lamp') return this._slicedSprites.get('extra:desk_lamp') ?? null;
        if (compId === 'desk_charm') return this._slicedSprites.get('extra:desk_charm') ?? null;
        if (compId === 'desk_shiba') return this._slicedSprites.get('comp:desk_shiba') ?? null;
        if (compId === 'desk_bunny') return this._slicedSprites.get('comp:desk_bunny') ?? null;
        if (compId === 'desk_musicbox') return this._slicedSprites.get('comp:desk_musicbox') ?? null;
        if (compId === 'desk_maneki') return this._slicedSprites.get('comp:desk_maneki') ?? null;
        return null;
    }

    public getBinTexture(cat: TidyCategory): Laya.Texture | null {
        return this._slicedSprites.get(`bin:${cat}`) ?? null;
    }

    public getBoosterTexture(kind: PropKind): Laya.Texture | null {
        return this._slicedSprites.get(`booster:${kind}`) ?? null;
    }

    public getExtraTexture(
        key:
            | 'gift_box'
            | 'trophy_rosette'
            | 'coin_stack'
            | 'golden_piggy'
            | 'frost_cube'
            | 'event_crown'
            | 'quest_chest'
    ): Laya.Texture | null {
        if (key === 'golden_piggy') return this._slicedSprites.get('v4_items:0,2') ?? null;
        if (key === 'frost_cube') return this._slicedSprites.get('v4_items:2,2') ?? null;
        return this._slicedSprites.get(`extra:${key}`) ?? null;
    }

    public dispose(): void {
        for (const t of this._fallbackDesks.values()) t.destroy();
        if (this._softShadowTex) this._softShadowTex.destroy();
        this._softShadowTex = null;
        this._fallbackDesks.clear();
        this._aiDesks.clear();
        this._atlasSheets.clear();
        this._slicedSprites.clear();
    }
}
