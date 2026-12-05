import { StageViewport } from './StageViewport';

export interface GlbRendererSlot {
    r: Laya.MeshRenderer;
    orig: Laya.Material[];
}

export interface GlbInstance {
    root: Laya.Sprite3D;
    model: Laya.Sprite3D;
    animator: Laya.Animator | null;
    renderers: GlbRendererSlot[];
    currentClip: string;
    overridden: boolean;
}

/**
 * Shared LayaAir 3.4 Real WebGL 3D Scene Builder & Material/Texture Helper.
 * Reuses unit primitive meshes (box/sphere/cylinder/plane) for blazing 60fps mobile/web performance
 * and generates crisp procedural Canvas -> Texture2D maps (voxel, greybox grid, asphalt) with 0 KB asset bloat.
 */
export class Scene3DHelper {
    private static _unitBox: Laya.Mesh | null = null;
    private static _unitSphere: Laya.Mesh | null = null;
    private static _unitCylinder: Laya.Mesh | null = null;
    private static _unitPlane: Laya.Mesh | null = null;
    private static readonly _projOut = new Laya.Vector4();
    private static readonly _projIn = new Laya.Vector3();

    public static getUnitBox(): Laya.Mesh {
        if (!this._unitBox) this._unitBox = Laya.PrimitiveMesh.createBox(1, 1, 1);
        return this._unitBox;
    }

    public static getUnitSphere(): Laya.Mesh {
        if (!this._unitSphere) this._unitSphere = Laya.PrimitiveMesh.createSphere(0.5, 14, 14);
        return this._unitSphere;
    }

    public static getUnitCylinder(): Laya.Mesh {
        if (!this._unitCylinder) this._unitCylinder = Laya.PrimitiveMesh.createCylinder(0.5, 1, 12);
        return this._unitCylinder;
    }

    public static getUnitPlane(): Laya.Mesh {
        if (!this._unitPlane) this._unitPlane = Laya.PrimitiveMesh.createPlane(1, 1, 1, 1);
        return this._unitPlane;
    }

    public static hexColor(hex: string, alpha = 1): Laya.Color {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.slice(0, 2), 16) / 255;
        const g = parseInt(clean.slice(2, 4), 16) / 255;
        const b = parseInt(clean.slice(4, 6), 16) / 255;
        return new Laya.Color(r, g, b, alpha);
    }

    /** Create a crisp procedural repeating Texture2D from a 2D canvas drawing callback. */
    public static createCanvasTexture(
        size: number,
        draw: (ctx: CanvasRenderingContext2D, s: number) => void,
        pixelArt = false
    ): Laya.Texture2D | null {
        if (typeof document === 'undefined') return null;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        draw(ctx, size);
        const tex = new Laya.Texture2D(size, size, Laya.TextureFormat.R8G8B8A8, !pixelArt, false, true);
        tex.setImageData(canvas, false, false);
        tex.wrapModeU = Laya.WrapMode.Repeat;
        tex.wrapModeV = Laya.WrapMode.Repeat;
        tex.filterMode = pixelArt ? Laya.FilterMode.Point : Laya.FilterMode.Bilinear;
        return tex;
    }

    public static makeLitMat(
        hex: string,
        tex?: Laya.Texture2D | null,
        tileX = 1,
        tileY = 1,
        shininess = 0.08,
        specIntensity = 0.15
    ): Laya.BlinnPhongMaterial {
        const mat = new Laya.BlinnPhongMaterial();
        mat.albedoColor = this.hexColor(hex, 1);
        mat.shininess = shininess;
        mat.specularColor = new Laya.Color(specIntensity, specIntensity, specIntensity, 1);
        if (tex) {
            mat.albedoTexture = tex;
            mat.tilingOffset = new Laya.Vector4(tileX, tileY, 0, 0);
        }
        return mat;
    }

    public static makeUnlitMat(hex: string, alpha = 1): Laya.UnlitMaterial {
        const mat = new Laya.UnlitMaterial();
        mat.albedoColor = this.hexColor(hex, alpha);
        if (alpha < 0.999) {
            mat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_TRANSPARENT;
            mat.depthWrite = false;
        }
        return mat;
    }

    /** Create an alpha-blended or additive-glow ground/VFX decal material (depthWrite=false, CULL_NONE). */
    public static makeDecalMat(
        tex: Laya.Texture2D | null,
        hex: string,
        alpha = 1,
        additive = false
    ): Laya.UnlitMaterial {
        const mat = new Laya.UnlitMaterial();
        mat.albedoColor = this.hexColor(hex, alpha);
        if (tex) {
            tex.wrapModeU = Laya.WrapMode.Clamp;
            tex.wrapModeV = Laya.WrapMode.Clamp;
            mat.albedoTexture = tex;
        }
        mat.materialRenderMode = additive
            ? Laya.MaterialRenderMode.RENDERMODE_ADDTIVE
            : Laya.MaterialRenderMode.RENDERMODE_TRANSPARENT;
        mat.depthWrite = false;
        mat.cull = Laya.RenderState.CULL_NONE;
        return mat;
    }

    /** Create an inside-out unlit sky dome material (CULL_FRONT) with optional Canvas Texture2D. */
    public static makeSkyDomeMat(tex: Laya.Texture2D | null, tintHex = '#FFFFFF'): Laya.UnlitMaterial {
        const mat = new Laya.UnlitMaterial();
        mat.albedoColor = this.hexColor(tintHex, 1);
        if (tex) {
            tex.wrapModeU = Laya.WrapMode.Repeat;
            tex.wrapModeV = Laya.WrapMode.Clamp;
            mat.albedoTexture = tex;
        }
        mat.cull = Laya.RenderState.CULL_FRONT;
        mat.depthWrite = false;
        return mat;
    }

    /** Load a LayaAir 3.4 glTF/GLB resource as a reusable Laya.Prefab (returns null on failure). */
    public static loadGlbPrefab(url: string): Promise<Laya.Prefab | null> {
        return new Promise((resolve) => {
            Laya.loader
                .load(url)
                .then((res: unknown) => {
                    if (res instanceof Laya.Prefab) {
                        resolve(res);
                    } else {
                        resolve(null);
                    }
                })
                .catch(() => resolve(null));
        });
    }

    /** Instantiate a loaded GLB Prefab under a clean transform wrapper, caching Animator and Renderers for zero-GC updates. */
    public static instantiateGlb(
        prefab: Laya.Prefab,
        parent: Laya.Node,
        scale: number,
        rotYDeg = 0,
        yOffset = 0,
        rotXDeg = 0,
        rotZDeg = 0
    ): GlbInstance {
        const root = new Laya.Sprite3D();
        parent.addChild(root);
        const created = prefab.create();
        const model = created instanceof Laya.Sprite3D ? created : new Laya.Sprite3D();
        if (!(created instanceof Laya.Sprite3D)) {
            model.addChild(created);
        }
        model.transform.localScale = new Laya.Vector3(scale, scale, scale);
        model.transform.localPosition = new Laya.Vector3(0, yOffset, 0);
        if (Math.abs(rotXDeg) > 0.001 || Math.abs(rotYDeg) > 0.001 || Math.abs(rotZDeg) > 0.001) {
            model.transform.localRotationEuler = new Laya.Vector3(rotXDeg, rotYDeg, rotZDeg);
        }
        root.addChild(model);

        let animator: Laya.Animator | null = null;
        const renderers: GlbRendererSlot[] = [];
        const walk = (node: Laya.Node): void => {
            if (node instanceof Laya.Sprite3D) {
                if (!animator) {
                    const anim = node.getComponent(Laya.Animator);
                    if (anim) animator = anim;
                }
                const smr = node.getComponent(Laya.SkinnedMeshRenderer);
                const mr = smr ?? node.getComponent(Laya.MeshRenderer);
                if (mr) {
                    renderers.push({ r: mr, orig: mr.sharedMaterials.slice() });
                }
            }
            for (let i = 0; i < node.numChildren; i++) {
                const child = node.getChildAt(i);
                if (child) walk(child);
            }
        };
        walk(model);
        const animComp = animator as Laya.Animator | null;
        if (animComp) {
            const layer = animComp.getControllerLayer(0);
            if (layer) {
                const states = layer.states;
                for (let i = 0; i < states.length; i++) {
                    const clip = states[i].clip;
                    if (clip) clip.islooping = true;
                }
            }
        }
        return { root, model, animator: animComp, renderers, currentClip: '', overridden: false };
    }

    /** Switch or speed-adjust a GLB Animator clip safely without restarting if already playing. */
    public static playGlbAnim(
        inst: GlbInstance,
        clipName: string,
        speed = 1,
        forceRestart = false,
        crossFadeNorm = 0
    ): void {
        if (!inst.animator) return;
        inst.animator.speed = speed;
        if (forceRestart || inst.currentClip !== clipName) {
            const hadClip = inst.currentClip !== '';
            inst.currentClip = clipName;
            if (!forceRestart && hadClip && crossFadeNorm > 0) {
                inst.animator.crossFade(clipName, crossFadeNorm, 0);
            } else {
                inst.animator.play(clipName, 0, forceRestart ? 0 : undefined);
            }
        }
    }

    /** Override all renderers in a GLB instance with a single material (e.g. bright yellow hit flash or team tint), or pass null to restore original PBR textures. */
    public static setGlbOverrideMat(inst: GlbInstance, mat: Laya.Material | null): void {
        if (mat) {
            for (let i = 0; i < inst.renderers.length; i++) {
                inst.renderers[i].r.sharedMaterial = mat;
            }
            inst.overridden = true;
        } else if (inst.overridden) {
            for (let i = 0; i < inst.renderers.length; i++) {
                const slot = inst.renderers[i];
                slot.r.sharedMaterials = slot.orig;
            }
            inst.overridden = false;
        }
    }

    /** Override only GLB renderers whose owner node name matches a predicate (e.g., team armor without overwriting weapon/visor!). */
    public static setGlbFilteredMat(
        inst: GlbInstance,
        mat: Laya.Material | null,
        predicate: (nodeName: string) => boolean
    ): void {
        for (let i = 0; i < inst.renderers.length; i++) {
            const slot = inst.renderers[i];
            const name = slot.r.owner ? slot.r.owner.name : '';
            if (!predicate(name)) continue;
            if (mat) {
                slot.r.sharedMaterial = mat;
            } else {
                slot.r.sharedMaterials = slot.orig;
            }
        }
    }

    public static addMeshNode(
        parent: Laya.Node,
        mesh: Laya.Mesh,
        mat: Laya.Material,
        sx: number,
        sy: number,
        sz: number,
        x = 0,
        y = 0,
        z = 0,
        rotYDeg = 0
    ): Laya.Sprite3D {
        const sp = new Laya.Sprite3D();
        const mf = sp.addComponent(Laya.MeshFilter);
        mf.sharedMesh = mesh;
        const mr = sp.addComponent(Laya.MeshRenderer);
        mr.sharedMaterial = mat;
        sp.transform.localScale = new Laya.Vector3(sx, sy, sz);
        sp.transform.localPosition = new Laya.Vector3(x, y, z);
        if (Math.abs(rotYDeg) > 0.001) {
            sp.transform.localRotationEuler = new Laya.Vector3(0, rotYDeg, 0);
        }
        parent.addChild(sp);
        return sp;
    }

    public static addBox(
        parent: Laya.Node,
        sx: number,
        sy: number,
        sz: number,
        mat: Laya.Material,
        x = 0,
        y = 0,
        z = 0,
        rotYDeg = 0
    ): Laya.Sprite3D {
        return this.addMeshNode(parent, this.getUnitBox(), mat, sx, sy, sz, x, y, z, rotYDeg);
    }

    public static addSphere(
        parent: Laya.Node,
        diameter: number,
        mat: Laya.Material,
        x = 0,
        y = 0,
        z = 0
    ): Laya.Sprite3D {
        return this.addMeshNode(parent, this.getUnitSphere(), mat, diameter, diameter, diameter, x, y, z, 0);
    }

    public static addCylinder(
        parent: Laya.Node,
        diameter: number,
        height: number,
        mat: Laya.Material,
        x = 0,
        y = 0,
        z = 0
    ): Laya.Sprite3D {
        return this.addMeshNode(parent, this.getUnitCylinder(), mat, diameter, height, diameter, x, y, z, 0);
    }

    /** Add a flat horizontal XZ ground decal quad (contact shadows, hollow shockwave rings, light pools, comic splatters). */
    public static addGroundDecal(
        parent: Laya.Node,
        sx: number,
        sz: number,
        mat: Laya.Material,
        x = 0,
        y = 0.03,
        z = 0,
        rotYDeg = 0
    ): Laya.Sprite3D {
        return this.addMeshNode(parent, this.getUnitPlane(), mat, sx, 1, sz, x, y, z, rotYDeg);
    }

    /** Zero-allocation projection into a caller-supplied `{ x, y, visible }` object. */
    public static projectToVirtualInto(
        camera: Laya.Camera,
        vp: StageViewport,
        wx: number,
        wy: number,
        wz: number,
        out: { x: number; y: number; visible: boolean }
    ): { x: number; y: number; visible: boolean } {
        this._projIn.setValue(wx, wy, wz);
        camera.worldToViewportPoint(this._projIn, this._projOut);
        const z = this._projOut.z;
        out.visible = z >= 0 && z <= 1;
        vp.stageToVirtualInto(this._projOut.x, this._projOut.y, out);
        return out;
    }

    /** Project a 3D world point into 1280x720 virtual 2D HUD coordinates (returns null if behind camera). */
    public static projectToVirtual(
        camera: Laya.Camera,
        vp: StageViewport,
        wx: number,
        wy: number,
        wz: number
    ): { x: number; y: number; visible: boolean } {
        return this.projectToVirtualInto(camera, vp, wx, wy, wz, { x: 0, y: 0, visible: false });
    }
}
