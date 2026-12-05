"""
Headless Blender 4.2 Isometric 2.5D Sprite Baker for Kingdom Defense (03_昼夜王国塔防).
Imports a Tripo H3.0 GLB model, normalizes scale/pivot, sets up warm golden-hour sunlight
+ cool coastal sky fill matching 03_昼夜王国塔防.jpg, and renders crisp transparent RGBA PNGs
at exact isometric orthographic angles (single hero view or 8-direction turntable!).

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/bake-3d-sprites.py -- \
      --glb <path.glb> --out <out_prefix> --angles <1|4|8> --size <256> --yaw-offset <0>
"""
import sys
import os
import math
import bpy
from mathutils import Vector

argv = sys.argv
if "--" in argv:
    argv = argv[argv.index("--") + 1:]
else:
    argv = []

def get_arg(flag, default=None):
    if flag in argv:
        idx = argv.index(flag)
        if idx + 1 < len(argv):
            return argv[idx + 1]
    return default

glb_path = get_arg("--glb")
out_prefix = get_arg("--out")
num_angles = int(get_arg("--angles", "1"))
img_size = int(get_arg("--size", "256"))
yaw_offset_deg = float(get_arg("--yaw-offset", "0"))
elev_deg = float(get_arg("--elev", "34"))

if not glb_path or not out_prefix:
    print("ERROR: --glb and --out are required")
    sys.exit(1)

# 1. Clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# Choose fastest crisp engine (EEVEE Next in Blender 4.2)
if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]:
    scene.render.engine = "BLENDER_EEVEE_NEXT"
else:
    scene.render.engine = "BLENDER_EEVEE"

scene.render.film_transparent = True
scene.render.resolution_x = img_size
scene.render.resolution_y = img_size
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = -0.15

# 2. Import GLB or FBX
if glb_path.lower().endswith(".fbx"):
    bpy.ops.import_scene.fbx(filepath=glb_path)
else:
    bpy.ops.import_scene.gltf(filepath=glb_path)

meshes = [o for o in scene.objects if o.type == "MESH"]
if not meshes:
    print("ERROR: No mesh objects imported from", glb_path)
    sys.exit(1)

# Create parent pivot for clean centering & turntable rotation
root = bpy.data.objects.new("ModelPivot", None)
scene.collection.objects.link(root)

# Compute world bounding box across all meshes
min_v = Vector((1e9, 1e9, 1e9))
max_v = Vector((-1e9, -1e9, -1e9))
bpy.context.view_layer.update()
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
norm_scale = 2.0 / max_dim

# Parent top-level imported objects to root and normalize
top_objs = [o for o in scene.objects if o != root and o.parent is None]
for o in top_objs:
    o.parent = root
    o.location = (o.location - center) * norm_scale
    o.scale = o.scale * norm_scale

# Slightly boost material roughness/specular so PBR reads as vibrant stylized low-poly like 03_昼夜王国塔防.jpg
for mat in bpy.data.materials:
    if not mat.use_nodes:
        continue
    for node in mat.node_tree.nodes:
        if node.type == "BSDF_PRINCIPLED":
            if "Roughness" in node.inputs and not node.inputs["Roughness"].is_linked:
                node.inputs["Roughness"].default_value = max(0.45, node.inputs["Roughness"].default_value)

# 3. Stylized Golden-Hour Isometric Lighting matching 03_昼夜王国塔防.jpg
world = bpy.data.worlds.new("KingdomWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = (0.36, 0.48, 0.62, 1.0)  # Cool ocean-sky ambient fill
    bg.inputs[1].default_value = 0.85

def add_sun(name, rot_deg, energy, color):
    ldata = bpy.data.lights.new(name=name, type="SUN")
    ldata.energy = energy
    ldata.color = color
    lobj = bpy.data.objects.new(name=name, object_data=ldata)
    scene.collection.objects.link(lobj)
    lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    return lobj

# Warm golden key light from upper-left (matching castle & cliff highlights in concept art!)
add_sun("KeySun", (48, 12, -38), 3.6, (1.0, 0.90, 0.68))
# Soft cool teal rim from ocean side
add_sun("RimFill", (35, -18, 145), 1.3, (0.55, 0.82, 0.96))
# Gentle warm bounce from below-right
add_sun("GroundBounce", (115, 0, 35), 0.55, (0.95, 0.78, 0.45))

# 4. Orthographic Isometric Camera
cam_data = bpy.data.cameras.new("IsoCam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = 2.72
cam_obj = bpy.data.objects.new("IsoCam", cam_data)
scene.collection.objects.link(cam_obj)
scene.camera = cam_obj

dist = 6.0
elev_rad = math.radians(elev_deg)
cam_obj.location = Vector((0.0, -dist * math.cos(elev_rad), dist * math.sin(elev_rad)))
direction = Vector((0.0, 0.0, 0.0)) - cam_obj.location
cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

os.makedirs(os.path.dirname(os.path.abspath(out_prefix)), exist_ok=True)

# 5. Render requested angles
for i in range(num_angles):
    # Direction index 0 = facing right (+X screen / 3/4 isometric right)
    angle_deg = yaw_offset_deg + (360.0 * i / num_angles)
    root.rotation_euler = (0.0, 0.0, math.radians(angle_deg))
    bpy.context.view_layer.update()
    out_file = f"{out_prefix}.png" if num_angles == 1 else f"{out_prefix}_d{i}.png"
    scene.render.filepath = out_file
    bpy.ops.render.render(write_still=True)
    print(f"[bake-3d] Rendered: {out_file} (yaw={angle_deg:.1f} deg)")

print("[bake-3d] Done!")
