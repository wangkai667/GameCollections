"""
Blender 4.2 High-Clarity Toon + Thin Comic Ink Outline Baker (v3) for Tripo 3K Rigged & Animated GLBs:
  - Fixes Blender Freestyle line_thickness multiplier (scene.render.line_thickness = 1.0, ls.linestyle.thickness = 1.8!)
  - Preserves Tripo's packed color albedo texture cleanly (bright vibrant comic colors, never crushed dark!)
  - Tightly frames evaluated mesh bounds centered at (50%, 50%) for zero wasted margin!
"""
import os
import math
import bpy
from mathutils import Vector, Euler

ROOT = os.path.abspath(".")

def setup_scene(img_size=256, stroke_px=1.8):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    scene.render.film_transparent = True
    scene.render.resolution_x = img_size
    scene.render.resolution_y = img_size
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.25

    # Razor-thin crisp comic ink silhouette outline (scene.render.line_thickness = 1.0!)
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = "ABSOLUTE"
    scene.render.line_thickness = 1.0
    vl = scene.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    while len(fs.linesets) > 0:
        fs.linesets.remove(fs.linesets[0])
    ls = fs.linesets.new("OuterInk")
    ls.linestyle = bpy.data.linestyles.new("OuterInkStyle")
    ls.select_silhouette = False
    ls.select_border = False
    ls.select_crease = False
    ls.select_contour = False
    ls.select_external_contour = True
    ls.linestyle.color = (0.08, 0.07, 0.11)
    ls.linestyle.thickness = stroke_px

    world = bpy.data.worlds.new("TW")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
    world.node_tree.nodes["Background"].inputs[1].default_value = 1.25

    sd = bpy.data.lights.new("CelSun", type="SUN")
    sd.energy = 3.2
    so = bpy.data.objects.new("CelSun", sd)
    scene.collection.objects.link(so)
    so.rotation_euler = (math.radians(38), math.radians(15), math.radians(-25))
    return scene

def brighten_toon_materials(brightness_boost=1.22, tint_rgba=None):
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
        if not bsdf or not out:
            continue
        bc = bsdf.inputs.get("Base Color")
        if "Roughness" in bsdf.inputs and not bsdf.inputs["Roughness"].is_linked:
            bsdf.inputs["Roughness"].default_value = 0.85
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.15

        # Mix direct bright albedo (65%) + softly lit Principled (35%) so textures look crisp flat cel-shaded!
        if bc and bc.is_linked:
            tex_sock = bc.links[0].from_socket
            hsv = nt.nodes.new("ShaderNodeHueSaturation")
            hsv.inputs["Saturation"].default_value = 1.25
            hsv.inputs["Value"].default_value = brightness_boost
            nt.links.new(tex_sock, hsv.inputs["Color"])
            color_out = hsv.outputs["Color"]
            if tint_rgba is not None:
                tm = nt.nodes.new("ShaderNodeMix")
                tm.data_type = "RGBA"
                tm.blend_type = "MIX"
                tm.inputs["Factor"].default_value = 0.45
                nt.links.new(color_out, tm.inputs[6])
                tm.inputs[7].default_value = tint_rgba
                color_out = tm.outputs[2]
            nt.links.new(color_out, bc)
            em = nt.nodes.new("ShaderNodeEmission")
            em.inputs["Strength"].default_value = 1.05
            nt.links.new(color_out, em.inputs["Color"])
            msh = nt.nodes.new("ShaderNodeMixShader")
            msh.inputs["Fac"].default_value = 0.62
            nt.links.new(bsdf.outputs["BSDF"], msh.inputs[1])
            nt.links.new(em.outputs["Emission"], msh.inputs[2])
            nt.links.new(msh.outputs["Shader"], out.inputs["Surface"])

def eval_mesh_bounds(scene):
    deps = bpy.context.evaluated_depsgraph_get()
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for o in scene.objects:
        if o.type != "MESH":
            continue
        eo = o.evaluated_get(deps)
        mesh = eo.to_mesh()
        for v in mesh.vertices:
            wc = eo.matrix_world @ v.co
            min_v.x = min(min_v.x, wc.x); min_v.y = min(min_v.y, wc.y); min_v.z = min(min_v.z, wc.z)
            max_v.x = max(max_v.x, wc.x); max_v.y = max(max_v.y, wc.y); max_v.z = max(max_v.z, wc.z)
        eo.to_mesh_clear()
    return min_v, max_v

def aim_ortho_camera(scene, center, span, yaw_deg, pitch_deg):
    cd = bpy.data.cameras.new("Cam")
    cd.type = "ORTHO"
    cd.ortho_scale = span * 1.18
    co = bpy.data.objects.new("Cam", cd)
    scene.collection.objects.link(co)
    scene.camera = co
    dist = max(4.0, span * 4.0)
    pr = math.radians(pitch_deg)
    yr = math.radians(yaw_deg)
    offset = Vector((
        math.sin(yr) * dist * math.cos(pr),
        -math.cos(yr) * dist * math.cos(pr),
        dist * math.sin(pr),
    ))
    co.location = center + offset
    co.rotation_euler = (center - co.location).to_track_quat("-Z", "Y").to_euler()
    return co

def bake_mosquito(tint_rgba, out_prefix, export_glb=None):
    scene = setup_scene(256, stroke_px=1.6)
    glb = os.path.join(ROOT, "projects/sb-mosquito-slap/assets/models/mosquito_rigged_3k.glb")
    bpy.ops.import_scene.gltf(filepath=glb)
    arm = next((o for o in scene.objects if o.type == "ARMATURE"), None)

    # Animate real Tripo avian skeleton wing & body bones across 6 flapping frames!
    if arm:
        if not arm.animation_data:
            arm.animation_data_create()
        act = bpy.data.actions.new("MosquitoFlyFlap")
        arm.animation_data.action = act
        for f_idx in range(6):
            frame = f_idx * 2 + 1
            scene.frame_set(frame)
            flap = math.sin(f_idx / 6.0 * math.tau)
            for pb in arm.pose.bones:
                pb.rotation_mode = "XYZ"
                lname = pb.name.lower()
                if "bone_" in lname or "wing" in lname or "arm" in lname:
                    sign = -1.0 if (hash(lname) % 2 == 0) else 1.0
                    pb.rotation_euler = Euler((math.radians(flap * 14), math.radians(sign * flap * 24), 0), "XYZ")
                    pb.keyframe_insert(data_path="rotation_euler", frame=frame)
                elif "spine" in lname or "root" in lname:
                    pb.rotation_euler = Euler((math.radians(flap * 6), 0, 0), "XYZ")
                    pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        if export_glb:
            bpy.ops.object.select_all(action="DESELECT")
            for o in scene.objects:
                if o.type in ("MESH", "ARMATURE"):
                    o.select_set(True)
            bpy.ops.export_scene.gltf(filepath=export_glb, use_selection=True, export_animations=True)

    brighten_toon_materials(brightness_boost=1.65, tint_rgba=tint_rgba)
    scene.frame_set(1)
    bpy.context.view_layer.update()
    min_v, max_v = eval_mesh_bounds(scene)
    center = (min_v + max_v) * 0.5
    span = max(max_v.x - min_v.x, max_v.y - min_v.y, max_v.z - min_v.z, 0.2)
    aim_ortho_camera(scene, center, span, yaw_deg=55, pitch_deg=18)

    for f_idx in range(6):
        scene.frame_set(f_idx * 2 + 1)
        if arm:
            flap = math.sin(f_idx / 6.0 * math.tau)
            arm.location.z = flap * span * 0.035
            arm.rotation_euler.y = math.radians(flap * 9.0)
        bpy.context.view_layer.update()
        out_f = f"{out_prefix}_f{f_idx}.png"
        scene.render.filepath = out_f
        bpy.ops.render.render(write_still=True)
        print(f"[tripo-v3] Rendered {out_f}")

def bake_buddy(anim_glb_rel, out_prefix, num_frames):
    scene = setup_scene(256, stroke_px=1.9)
    glb = os.path.join(ROOT, "projects/sb-rainbow-orbit/assets/models/buddy_rigged_3k.glb")
    bpy.ops.import_scene.gltf(filepath=glb)
    arm = next((o for o in scene.objects if o.type == "ARMATURE"), None)

    anim_path = os.path.join(ROOT, anim_glb_rel)
    f0, f1 = 1, 20
    if arm and os.path.exists(anim_path):
        before_objs = set(scene.objects)
        before_acts = set(bpy.data.actions)
        bpy.ops.import_scene.gltf(filepath=anim_path)
        new_objs = [o for o in scene.objects if o not in before_objs]
        new_acts = [a for a in bpy.data.actions if a not in before_acts]
        chosen = next((o.animation_data.action for o in new_objs if o.type == "ARMATURE" and o.animation_data and o.animation_data.action), new_acts[0] if new_acts else None)
        if chosen:
            if not arm.animation_data:
                arm.animation_data_create()
            arm.animation_data.action = chosen
            r0, r1 = chosen.frame_range
            f0, f1 = int(round(r0)), max(int(round(r0)) + 2, int(round(r1)))
        for o in new_objs:
            bpy.data.objects.remove(o, do_unlink=True)

    brighten_toon_materials(brightness_boost=1.18, tint_rgba=None)
    scene.frame_set(f0)
    bpy.context.view_layer.update()
    min_v, max_v = eval_mesh_bounds(scene)
    center = (min_v + max_v) * 0.5
    span = max(max_v.x - min_v.x, max_v.y - min_v.y, max_v.z - min_v.z, 0.2)
    # Front-3/4 view so BOTH cute dark oval eyes, rosy blush, sky-blue body & sprout shine!
    aim_ortho_camera(scene, center, span, yaw_deg=86, pitch_deg=6)

    for i in range(num_frames):
        fr = f0 + int(round((f1 - f0) * i / max(1, num_frames)))
        scene.frame_set(fr)
        bpy.context.view_layer.update()
        out_f = f"{out_prefix}_f{i}.png"
        scene.render.filepath = out_f
        bpy.ops.render.render(write_still=True)
        print(f"[tripo-v3] Rendered {out_f}")

bake_mosquito(
    None,
    os.path.join(ROOT, "projects/sb-mosquito-slap/assets/textures/mosquito_3d"),
    export_glb=os.path.join(ROOT, "projects/sb-mosquito-slap/assets/models/mosquito_animated_3k.glb"),
)
bake_mosquito(
    (0.72, 0.35, 1.0, 1.0),
    os.path.join(ROOT, "projects/sb-mosquito-slap/assets/textures/mosquito_armored"),
    export_glb=None,
)
bake_buddy("projects/sb-rainbow-orbit/assets/models/buddy_anim_idle.glb", os.path.join(ROOT, "projects/sb-rainbow-orbit/assets/textures/buddy_idle"), 4)
bake_buddy("projects/sb-rainbow-orbit/assets/models/buddy_anim_jump.glb", os.path.join(ROOT, "projects/sb-rainbow-orbit/assets/textures/buddy_jump"), 6)
print("[tripo-v3] Razor-sharp animated hero bake complete!")
