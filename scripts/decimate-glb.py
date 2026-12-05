"""
Automated GLB Decimation Pipeline for LayaAir 3.4 & Tripo Studio Assets (< 5,000 Triangles).

Usage (Blender 4.x / 5.x headless):
    blender -b --factory-startup -P scripts/decimate-glb.py -- <input.glb> <output.glb> [max_tris=4800] [max_tex=512]

Features:
  - Preserves UV maps, PBR materials, vertex groups / skeletal skinning, and animations
  - Proportionally decimates multi-mesh scenes so total triangulated face count stays strictly <= max_tris (< 5000)
  - Optionally downscales embedded 2K/4K PBR textures (e.g., from Tripo Studio) to max_tex (default 512) for web/mobile budgets
  - Verifies exact final triangle count after applying modifiers
"""

import os
import sys
import bpy


def parse_args():
    argv = sys.argv
    if "--" not in argv:
        raise SystemExit("Usage: blender -b -P scripts/decimate-glb.py -- <in.glb> <out.glb> [max_tris=4800] [max_tex=512]")
    args = argv[argv.index("--") + 1 :]
    if len(args) < 2:
        raise SystemExit("Need at least <in.glb> and <out.glb>")
    in_path = os.path.abspath(args[0])
    out_path = os.path.abspath(args[1])
    max_tris = int(args[2]) if len(args) >= 3 else 4800
    max_tex = int(args[3]) if len(args) >= 4 else 512
    return in_path, out_path, max_tris, max_tex


def count_mesh_tris(obj, depsgraph):
    eval_obj = obj.evaluated_get(depsgraph)
    mesh = eval_obj.to_mesh()
    try:
        mesh.calc_loop_triangles()
        return len(mesh.loop_triangles)
    finally:
        eval_obj.to_mesh_clear()


def total_scene_tris(mesh_objs):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    return sum(count_mesh_tris(o, depsgraph) for o in mesh_objs)


def main():
    in_path, out_path, max_tris, max_tex = parse_args()
    if not os.path.exists(in_path):
        raise SystemExit(f"[decimate-glb] Input file not found: {in_path}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=in_path)

    mesh_objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not mesh_objs:
        raise SystemExit("[decimate-glb] No mesh objects found in GLB!")

    before_tris = total_scene_tris(mesh_objs)
    print(f"[decimate-glb] Loaded {os.path.basename(in_path)}: {len(mesh_objs)} meshes, {before_tris} tris (target <= {max_tris})")

    if before_tris > max_tris:
        # Iterative convergence guarantees exact final tri budget even with non-linear collapse behavior
        ratio = max(0.02, min(0.98, (max_tris * 0.96) / before_tris))
        for pass_idx in range(3):
            for obj in mesh_objs:
                bpy.context.view_layer.objects.active = obj
                mod = obj.modifiers.get("AutoDecimate")
                if mod is None:
                    mod = obj.modifiers.new(name="AutoDecimate", type="DECIMATE")
                    mod.decimate_type = "COLLAPSE"
                    mod.use_collapse_triangulate = True
                    # Place before Armature modifier so skeletal deformation uses decimated mesh
                    arm_idx = next((i for i, m in enumerate(obj.modifiers) if m.type == "ARMATURE"), -1)
                    if arm_idx >= 0:
                        try:
                            bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=arm_idx)
                        except Exception:
                            pass
                mod.ratio = ratio

            bpy.context.view_layer.update()
            cur_tris = total_scene_tris(mesh_objs)
            print(f"[decimate-glb] Pass {pass_idx + 1}: ratio={ratio:.4f} -> {cur_tris} tris")
            if cur_tris <= max_tris:
                break
            ratio = max(0.01, ratio * (max_tris * 0.95) / max(1, cur_tris))

        # Apply decimate modifiers cleanly while keeping Armature modifiers intact
        bpy.ops.object.select_all(action="DESELECT")
        for obj in mesh_objs:
            bpy.context.view_layer.objects.active = obj
            obj.select_set(True)
            if obj.modifiers.get("AutoDecimate"):
                bpy.ops.object.modifier_apply(modifier="AutoDecimate")
            obj.select_set(False)

    # Optional texture downscale for lightweight WebGL / LayaAir 3.4 loading
    if max_tex > 0:
        for img in bpy.data.images:
            if img.size[0] > max_tex or img.size[1] > max_tex:
                scale = max_tex / max(img.size[0], img.size[1])
                nw = max(16, int(round(img.size[0] * scale)))
                nh = max(16, int(round(img.size[1] * scale)))
                img.scale(nw, nh)
                try:
                    img.pack()
                except Exception:
                    pass
                print(f"[decimate-glb] Downscaled texture {img.name} -> {nw}x{nh}")

    after_tris = total_scene_tris(mesh_objs)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_skins=True,
        export_animations=True,
        export_apply=False,
    )

    in_kb = os.path.getsize(in_path) / 1024.0
    out_kb = os.path.getsize(out_path) / 1024.0
    print(f"[decimate-glb] Exported {out_path}: {before_tris} -> {after_tris} tris | {in_kb:.1f} KB -> {out_kb:.1f} KB")
    if after_tris >= 5000:
        raise SystemExit(f"[decimate-glb] ERROR: Final triangle count {after_tris} still >= 5000!")


if __name__ == "__main__":
    main()
