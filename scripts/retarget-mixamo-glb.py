"""
Mixamo FBX / GLB Animation Retargeting + Smart Decimation Pipeline for LayaAir 3.4 & Tripo Studio.

Usage (Blender 4.2+ headless):
  blender -b --factory-startup -P scripts/retarget-mixamo-glb.py -- \
    <rigged_model.glb> <output.glb> [max_tris=3200] [max_tex=512] \
    [clipA=path/to/mixamo_idle.fbx] [clipB=path/to/mixamo_cast.fbx] ...

Features:
  - Imports a Mixamo-rigged Tripo GLB (spec="mixamo") or standard humanoid GLB
  - Grafts 1..N external Mixamo .fbx (With/Without Skin) or .glb animation clips onto the model's Armature
  - Normalizes bone names (mixamorig:, mixamorig1:, mixamorig_, case-insensitive) and bakes clean NLA tracks
  - Strips root horizontal drift (optional in-place locomotion for Tower Defense units)
  - Preserves existing GLB clips when no external clips are passed (pure decimation + texture budget mode)
  - Decimates skinned meshes cleanly <= max_tris and downscales textures <= max_tex for WebGL / TapTap 4MB budgets
"""

import os
import re
import sys
import bpy


def parse_args():
    argv = sys.argv
    if "--" not in argv:
        raise SystemExit(
            "Usage: blender -b --factory-startup -P scripts/retarget-mixamo-glb.py -- "
            "<rigged.glb> <out.glb> [max_tris=3200] [max_tex=512] [name=file.fbx ...]"
        )
    args = argv[argv.index("--") + 1 :]
    if len(args) < 2:
        raise SystemExit("Need at least <rigged.glb> and <out.glb>")
    in_glb = os.path.abspath(args[0])
    out_glb = os.path.abspath(args[1])
    max_tris = int(args[2]) if len(args) >= 3 else 3200
    max_tex = int(args[3]) if len(args) >= 4 else 512
    clips = []
    for raw in args[4:]:
        if "=" in raw:
            cname, cpath = raw.split("=", 1)
            clips.append((cname.strip(), os.path.abspath(cpath.strip())))
        else:
            p = os.path.abspath(raw.strip())
            cname = os.path.splitext(os.path.basename(p))[0]
            clips.append((cname, p))
    return in_glb, out_glb, max_tris, max_tex, clips


def norm_bone(name):
    s = re.sub(r"^mixamorig\d*[:_.]?", "", name, flags=re.IGNORECASE)
    s = re.sub(r"[^a-z0-9]", "", s.lower())
    aliases = {
        "pelvis": "hips",
        "root": "hips",
        "hip": "hips",
        "chest": "spine1",
        "upperchest": "spine2",
        "lshoulder": "leftshoulder",
        "rshoulder": "rightshoulder",
        "lupperarm": "leftarm",
        "rupperarm": "rightarm",
        "lforearm": "leftforearm",
        "rforearm": "rightforearm",
        "lhand": "lefthand",
        "rhand": "righthand",
        "lthigh": "leftupleg",
        "rthigh": "rightupleg",
        "lcalf": "leftleg",
        "rcalf": "rightleg",
        "lfoot": "leftfoot",
        "rfoot": "rightfoot",
    }
    return aliases.get(s, s)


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


def import_anim_source(path):
    before = set(bpy.context.scene.objects)
    before_acts = set(bpy.data.actions)
    ext = os.path.splitext(path)[1].lower()
    if ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path, automatic_bone_orientation=False, use_anim=True)
    elif ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=path)
    else:
        raise SystemExit(f"[retarget-mixamo] Unsupported animation extension: {ext}")
    new_objs = [o for o in bpy.context.scene.objects if o not in before]
    new_acts = [a for a in bpy.data.actions if a not in before_acts]
    src_arm = next((o for o in new_objs if o.type == "ARMATURE"), None)
    return src_arm, new_objs, new_acts


def retarget_clip(target_arm, clip_name, anim_path):
    src_arm, new_objs, new_acts = import_anim_source(anim_path)
    if src_arm is None:
        print(f"[retarget-mixamo] WARNING: No armature found in {anim_path}, skipping {clip_name}")
        for o in new_objs:
            bpy.data.objects.remove(o, do_unlink=True)
        return None

    src_action = src_arm.animation_data.action if (src_arm.animation_data and src_arm.animation_data.action) else (new_acts[0] if new_acts else None)
    if src_action is None:
        print(f"[retarget-mixamo] WARNING: No animation action found in {anim_path}, skipping {clip_name}")
        for o in new_objs:
            bpy.data.objects.remove(o, do_unlink=True)
        return None

    f_start = max(1, int(round(src_action.frame_range[0])))
    raw_end = max(f_start + 1, int(round(src_action.frame_range[1])))
    f_end = min(raw_end, f_start + 150)
    step = 2 if (f_end - f_start) > 48 else 1
    bpy.context.scene.frame_start = f_start
    bpy.context.scene.frame_end = f_end

    src_map = {norm_bone(pb.name): pb.name for pb in src_arm.pose.bones}
    matched = 0

    # Attach Copy Rotation (+ Copy Location on Hips) constraints onto target_arm
    added_constraints = []
    for tpb in target_arm.pose.bones:
        key = norm_bone(tpb.name)
        s_name = src_map.get(key)
        if not s_name:
            continue
        matched += 1
        c_rot = tpb.constraints.new("COPY_ROTATION")
        c_rot.target = src_arm
        c_rot.subtarget = s_name
        c_rot.target_space = "LOCAL"
        c_rot.owner_space = "LOCAL"
        added_constraints.append((tpb, c_rot))
        if key == "hips":
            c_loc = tpb.constraints.new("COPY_LOCATION")
            c_loc.target = src_arm
            c_loc.subtarget = s_name
            c_loc.target_space = "LOCAL"
            c_loc.owner_space = "LOCAL"
            c_loc.use_x = False
            c_loc.use_y = True
            c_loc.use_z = False
            added_constraints.append((tpb, c_loc))

    print(f"[retarget-mixamo] Retargeting '{clip_name}' ({f_start}..{f_end}, matched {matched} Mixamo bones)")

    bpy.ops.object.select_all(action="DESELECT")
    target_arm.select_set(True)
    bpy.context.view_layer.objects.active = target_arm
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.select_all(action="SELECT")
    bpy.ops.nla.bake(
        frame_start=f_start,
        frame_end=f_end,
        step=step,
        only_selected=True,
        visual_keying=True,
        clear_constraints=False,
        clear_parents=False,
        use_current_action=False,
        bake_types={"POSE"},
    )
    bpy.ops.object.mode_set(mode="OBJECT")

    baked_action = target_arm.animation_data.action
    baked_action.name = clip_name

    # Remove temporary constraints and imported source objects
    for tpb, con in added_constraints:
        tpb.constraints.remove(con)
    for o in new_objs:
        bpy.data.objects.remove(o, do_unlink=True)
    for a in new_acts:
        if a != baked_action and a.users == 0:
            bpy.data.actions.remove(a)

    # Push baked clip into an NLA track so glTF exporter writes ALL clips cleanly
    if not target_arm.animation_data:
        target_arm.animation_data_create()
    track = target_arm.animation_data.nla_tracks.new()
    track.name = clip_name
    track.strips.new(clip_name, f_start, baked_action)
    target_arm.animation_data.action = None
    return baked_action


def decimate_and_shrink_textures(mesh_objs, max_tris, max_tex):
    before_tris = total_scene_tris(mesh_objs)
    if before_tris > max_tris:
        ratio = max(0.03, min(0.98, (max_tris * 0.96) / before_tris))
        for pass_idx in range(3):
            for obj in mesh_objs:
                bpy.context.view_layer.objects.active = obj
                mod = obj.modifiers.get("AutoDecimate")
                if mod is None:
                    mod = obj.modifiers.new(name="AutoDecimate", type="DECIMATE")
                    mod.decimate_type = "COLLAPSE"
                    mod.use_collapse_triangulate = True
                    arm_idx = next((i for i, m in enumerate(obj.modifiers) if m.type == "ARMATURE"), -1)
                    if arm_idx >= 0:
                        try:
                            bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=arm_idx)
                        except Exception:
                            pass
                mod.ratio = ratio
            bpy.context.view_layer.update()
            cur_tris = total_scene_tris(mesh_objs)
            print(f"[retarget-mixamo] Decimate pass {pass_idx + 1}: ratio={ratio:.4f} -> {cur_tris} tris")
            if cur_tris <= max_tris:
                break
            ratio = max(0.02, ratio * (max_tris * 0.94) / max(1, cur_tris))

        bpy.ops.object.select_all(action="DESELECT")
        for obj in mesh_objs:
            bpy.context.view_layer.objects.active = obj
            obj.select_set(True)
            if obj.modifiers.get("AutoDecimate"):
                bpy.ops.object.modifier_apply(modifier="AutoDecimate")
            obj.select_set(False)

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
                print(f"[retarget-mixamo] Resized texture {img.name} -> {nw}x{nh}")

    after_tris = total_scene_tris(mesh_objs)
    return before_tris, after_tris


def main():
    in_glb, out_glb, max_tris, max_tex, clips = parse_args()
    if not os.path.exists(in_glb):
        raise SystemExit(f"[retarget-mixamo] Input GLB not found: {in_glb}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=in_glb)

    mesh_objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    target_arm = next((o for o in bpy.context.scene.objects if o.type == "ARMATURE"), None)
    if not mesh_objs:
        raise SystemExit("[retarget-mixamo] No mesh objects found in input GLB!")

    if clips:
        if target_arm is None:
            raise SystemExit("[retarget-mixamo] External clips supplied but input GLB has no Armature!")
        # Clear any pre-existing NLA tracks so output contains cleanly named Mixamo clips
        if target_arm.animation_data:
            while len(target_arm.animation_data.nla_tracks) > 0:
                target_arm.animation_data.nla_tracks.remove(target_arm.animation_data.nla_tracks[0])
            target_arm.animation_data.action = None
        for cname, cpath in clips:
            if os.path.exists(cpath):
                retarget_clip(target_arm, cname, cpath)
            else:
                print(f"[retarget-mixamo] WARNING: Clip file not found: {cpath}")

    before_tris, after_tris = decimate_and_shrink_textures(mesh_objs, max_tris, max_tex)

    # Print evaluated world bounds so engine integration gets exact height & ground offset
    deps = bpy.context.evaluated_depsgraph_get()
    min_z = 1e9
    max_z = -1e9
    for obj in mesh_objs:
        eo = obj.evaluated_get(deps)
        me = eo.to_mesh()
        for v in me.vertices:
            wz = (eo.matrix_world @ v.co).z
            if wz < min_z:
                min_z = wz
            if wz > max_z:
                max_z = wz
        eo.to_mesh_clear()

    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        export_image_format="JPEG",
        export_image_quality=80,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_skins=True,
        export_animations=True,
        export_nla_strips=True,
        export_optimize_animation_size=True,
        export_apply=False,
    )

    in_kb = os.path.getsize(in_glb) / 1024.0
    out_kb = os.path.getsize(out_glb) / 1024.0
    print(
        f"[retarget-mixamo] DONE {out_glb}: {before_tris} -> {after_tris} tris | "
        f"{in_kb:.1f} KB -> {out_kb:.1f} KB | height={max_z - min_z:.3f} (minZ={min_z:.3f})"
    )
    if after_tris > max_tris + 200:
        raise SystemExit(f"[retarget-mixamo] ERROR: Final triangle count {after_tris} exceeded budget {max_tris}!")


if __name__ == "__main__":
    main()
