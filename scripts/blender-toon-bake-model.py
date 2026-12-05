"""
Blender 4.2 Headless Cel-Shaded + Freestyle Comic Ink Outline Baker for Tripo Studio 3D GLBs.
Supports:
  - Importing a Tripo rigged or static GLB
  - Optionally importing a standalone Tripo retarget animation clip GLB and transferring its Action onto the rigged Armature!
  - Converting PBR textures into vibrant 2-tone Cel/Toon Shading matching Sandbox indie cartoon style
  - Enabling Blender Freestyle crisp black comic ink outlines
  - Rendering 1 static view or N animated keyframes into crisp transparent RGBA PNGs!

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender-toon-bake-model.py -- \
    --glb model.glb [--anim clip.glb] --out out_prefix --frames 6 --size 256 --yaw 35 --pitch 18 --outline 2.2
"""
import sys
import os
import math
import bpy
from mathutils import Vector

argv = sys.argv
args = argv[argv.index("--") + 1:] if "--" in argv else []

def get_arg(flag, default=None):
    if flag in args:
        i = args.index(flag)
        if i + 1 < len(args):
            return args[i + 1]
    return default

glb_path = get_arg("--glb")
anim_path = get_arg("--anim", "")
out_prefix = get_arg("--out")
num_frames = int(get_arg("--frames", "1"))
img_size = int(get_arg("--size", "256"))
yaw_deg = float(get_arg("--yaw", "25"))
pitch_deg = float(get_arg("--pitch", "15"))
outline_px = float(get_arg("--outline", "2.4"))
ortho_scale = float(get_arg("--ortho", "2.55"))
tint_hex = get_arg("--tint", "")

if not glb_path or not out_prefix:
    print("ERROR: --glb and --out are required")
    sys.exit(1)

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
scene.view_settings.exposure = 0.05

# Enable Freestyle crisp comic black ink outlines!
scene.render.use_freestyle = True
scene.render.line_thickness_mode = "ABSOLUTE"
scene.render.line_thickness = outline_px
view_layer = scene.view_layers[0]
view_layer.use_freestyle = True
fs = view_layer.freestyle_settings
fs.crease_angle = math.radians(125)
while len(fs.linesets) > 0:
    fs.linesets.remove(fs.linesets[0])
ls = fs.linesets.new("ComicInk")
ls.linestyle = bpy.data.linestyles.new("ComicInkStyle")
ls.select_silhouette = True
ls.select_border = True
ls.select_crease = True
ls.select_contour = True
ls.select_external_contour = True
ls.linestyle.color = (0.07, 0.06, 0.08)
ls.linestyle.thickness = outline_px

# Import primary model GLB
bpy.ops.import_scene.gltf(filepath=glb_path)
meshes = [o for o in scene.objects if o.type == "MESH"]
armatures = [o for o in scene.objects if o.type == "ARMATURE"]

if not meshes:
    print("ERROR: No meshes in", glb_path)
    sys.exit(1)

# Optional: import Tripo standalone retarget animation clip GLB and bind its Action to our rigged armature
frame_start = 1
frame_end = 1
if anim_path and os.path.exists(anim_path) and armatures:
    before_objs = set(scene.objects)
    before_actions = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=anim_path)
    new_objs = [o for o in scene.objects if o not in before_objs]
    new_actions = [a for a in bpy.data.actions if a not in before_actions]
    target_arm = armatures[0]
    chosen_action = None
    for o in new_objs:
        if o.type == "ARMATURE" and o.animation_data and o.animation_data.action:
            chosen_action = o.animation_data.action
            break
    if not chosen_action and new_actions:
        chosen_action = new_actions[0]
    if chosen_action:
        if not target_arm.animation_data:
            target_arm.animation_data_create()
        target_arm.animation_data.action = chosen_action
        r0, r1 = chosen_action.frame_range
        frame_start = int(round(r0))
        frame_end = max(frame_start + 1, int(round(r1)))
        print(f"[toon-bake] Bound animation '{chosen_action.name}' frames {frame_start}..{frame_end}")
    # Remove duplicate skeleton objects from clip GLB
    for o in new_objs:
        bpy.data.objects.remove(o, do_unlink=True)
elif armatures and armatures[0].animation_data and armatures[0].animation_data.action:
    r0, r1 = armatures[0].animation_data.action.frame_range
    frame_start = int(round(r0))
    frame_end = max(frame_start + 1, int(round(r1)))

# Normalize imported hierarchy around origin
root = bpy.data.objects.new("ToonPivot", None)
scene.collection.objects.link(root)

bpy.context.view_layer.update()
min_v = Vector((1e9, 1e9, 1e9))
max_v = Vector((-1e9, -1e9, -1e9))
for obj in meshes:
    for corner in obj.bound_box:
        wc = obj.matrix_world @ Vector(corner)
        min_v.x = min(min_v.x, wc.x)
        min_v.y = min(min_v.y, wc.y)
        min_v.z = min(min_v.z, wc.z)
        max_v.x = max(max_v.x, wc.x)
        max_v.y = max(max_v.y, wc.y)
        max_v.z = max(max_v.z, wc.z)

center = (min_v + max_v) * 0.5
dims = max_v - min_v
max_dim = max(dims.x, dims.y, dims.z, 0.001)
norm_scale = 1.9 / max_dim

top_objs = [o for o in scene.objects if o != root and o.parent is None]
for o in top_objs:
    o.parent = root
    o.location = (o.location - center) * norm_scale
    o.scale = o.scale * norm_scale

root.rotation_euler = (0.0, 0.0, math.radians(yaw_deg))

# Convert materials into vibrant 2-tone Cel/Toon Shading!
def hex_to_rgba(hx):
    hx = hx.lstrip("#")
    return (int(hx[0:2], 16) / 255.0, int(hx[2:4], 16) / 255.0, int(hx[4:6], 16) / 255.0, 1.0)

for mat in bpy.data.materials:
    if not mat.use_nodes:
        continue
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    out_node = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
    if not bsdf or not out_node:
        continue
    # Flatten roughness & specular for crisp stylized cel feel
    if "Roughness" in bsdf.inputs and not bsdf.inputs["Roughness"].is_linked:
        bsdf.inputs["Roughness"].default_value = 0.85
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.15

    # Build clean ShaderToRGB -> ColorRamp cel-band mixed with Base Color!
    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.64, 0.62, 0.72, 1.0)
    ramp.color_ramp.elements[1].position = 0.36
    ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

    diffuse = nt.nodes.new("ShaderNodeBsdfDiffuse")
    nt.links.new(diffuse.outputs["BSDF"], s2rgb.inputs["Shader"])
    nt.links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0

    # Pull original base color link or value
    bc_input = bsdf.inputs.get("Base Color")
    if tint_hex:
        mix.inputs[6].default_value = hex_to_rgba(tint_hex)
    elif bc_input and bc_input.is_linked:
        src_sock = bc_input.links[0].from_socket
        nt.links.new(src_sock, mix.inputs[6])
    elif bc_input:
        mix.inputs[6].default_value = tuple(bc_input.default_value)
    else:
        mix.inputs[6].default_value = (0.85, 0.85, 0.9, 1.0)

    nt.links.new(ramp.outputs["Color"], mix.inputs[7])
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.0
    nt.links.new(mix.outputs[2], emit.inputs["Color"])
    nt.links.new(emit.outputs["Emission"], out_node.inputs["Surface"])

# Clean cel lighting
world = bpy.data.worlds.new("ToonWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = (0.7, 0.72, 0.8, 1.0)
    bg.inputs[1].default_value = 0.45

sun_data = bpy.data.lights.new("CelSun", type="SUN")
sun_data.energy = 3.2
sun_obj = bpy.data.objects.new("CelSun", sun_data)
scene.collection.objects.link(sun_obj)
sun_obj.rotation_euler = (math.radians(42), math.radians(15), math.radians(-35))

# Orthographic Camera
cam_data = bpy.data.cameras.new("ToonCam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = ortho_scale
cam_obj = bpy.data.objects.new("ToonCam", cam_data)
scene.collection.objects.link(cam_obj)
scene.camera = cam_obj

dist = 6.0
pr = math.radians(pitch_deg)
cam_obj.location = Vector((0.0, -dist * math.cos(pr), dist * math.sin(pr)))
cam_obj.rotation_euler = (Vector((0, 0, 0)) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()

os.makedirs(os.path.dirname(os.path.abspath(out_prefix)), exist_ok=True)

for idx in range(num_frames):
    if num_frames > 1 and frame_end > frame_start:
        f = frame_start + int(round((frame_end - frame_start) * idx / num_frames))
        scene.frame_set(f)
    elif num_frames > 1:
        # Subtle procedural hover/bounce pose variation if static
        root.rotation_euler = (
            math.radians(math.sin(idx / num_frames * math.tau) * 6),
            math.radians(math.cos(idx / num_frames * math.tau) * 4),
            math.radians(yaw_deg + math.sin(idx / num_frames * math.tau) * 10),
        )
    bpy.context.view_layer.update()
    out_file = f"{out_prefix}.png" if num_frames == 1 else f"{out_prefix}_f{idx}.png"
    scene.render.filepath = out_file
    bpy.ops.render.render(write_still=True)
    print(f"[toon-bake] Rendered {out_file}")

print("[toon-bake] Complete!")
