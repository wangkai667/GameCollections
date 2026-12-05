"""
Blender 4.2 1:1 3D Cel-Shaded + Freestyle Comic Ink-Outlined World & Planet Baker
for 《彩虹引力画线》 (00:02–00:03 @RicardoDeZoete)!

Renders:
  1. purple_platform_3d.png (512x256 RGBA) — Exact 00:02 tilted 3D lavender-purple block with sprouting cartoon grass tufts & crisp black Freestyle outline!
  2. pink_cloud_3d.png      (400x200 RGBA) — Bouncy pastel pink comic-outlined cloud pad!
  3. sunny_planet_3d.png    (320x320 RGBA) — Exact 00:02–00:03 butter-yellow planet with soft pink & sky-blue blotch patches & comic ink outline!
  4. gravity_planet_3d.png  (256x256 RGBA) — Ice-blue/mint orbiting gravity well planet!
  5. repel_planet_3d.png    (256x256 RGBA) — Pastel rose-pink repelling planet!
  6. saturn_bg_3d.png       (480x480 RGBA) — Giant pastel blue-mint ringed Saturn planet for upper-left corner!
  7. crystal_3d.png         (220x220 RGBA) — Floating faceted pastel-ice crystal asteroid!
"""
import os
import math
import bpy
from mathutils import Vector

OUT_DIR = os.path.abspath("projects/sb-rainbow-orbit/assets/textures")
os.makedirs(OUT_DIR, exist_ok=True)

def reset_scene(res_x, res_y, outline=3.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    scene.render.film_transparent = True
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"

    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = "ABSOLUTE"
    scene.render.line_thickness = outline
    vl = scene.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(122)
    ls = fs.linesets.new("PastelInk")
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.select_contour = True
    ls.linestyle.color = (0.09, 0.08, 0.12)
    ls.linestyle.thickness = outline

    world = bpy.data.worlds.new("PW")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.9, 0.9, 0.95, 1.0)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.7

    sd = bpy.data.lights.new("Sun", type="SUN")
    sd.energy = 3.0
    so = bpy.data.objects.new("Sun", sd)
    scene.collection.objects.link(so)
    so.rotation_euler = (math.radians(40), math.radians(18), math.radians(-30))
    return scene

def make_toon_mat(name, base_hex, shadow_hex):
    def h2c(hx):
        hx = hx.lstrip("#")
        return (int(hx[0:2], 16) / 255.0, int(hx[2:4], 16) / 255.0, int(hx[4:6], 16) / 255.0, 1.0)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = h2c(shadow_hex)
    ramp.color_ramp.elements[1].position = 0.32
    ramp.color_ramp.elements[1].color = h2c(base_hex)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    nt.links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat

def set_ortho_cam(loc, target, ortho=3.2):
    cd = bpy.data.cameras.new("Cam")
    cd.type = "ORTHO"
    cd.ortho_scale = ortho
    co = bpy.data.objects.new("Cam", cd)
    bpy.context.scene.collection.objects.link(co)
    co.location = Vector(loc)
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = co

# 1. Exact 00:02 3D Lavender-Purple Platform Block with Tiny Sprouting Cartoon Grass!
def render_purple_platform():
    scene = reset_scene(512, 256, outline=2.0)
    m_purp = make_toon_mat("Purp", "#9385FF", "#7666F2")
    m_grass = make_toon_mat("Grass", "#86EFAC", "#4ADE80")
    m_flw = make_toon_mat("Flower", "#FEF08A", "#FDE047")

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
    blk = bpy.context.active_object
    blk.scale = (3.4, 1.05, 0.72)
    blk.data.materials.append(m_purp)

    # Cute tiny sprouting grass tufts along top face
    for gx in (-1.22, -0.68, 0.58, 1.16):
        bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.06, depth=0.22, location=(gx, 0.0, 0.44))
        t = bpy.context.active_object
        t.data.materials.append(m_grass)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.075, location=(gx, 0.0, 0.56))
        fl = bpy.context.active_object
        fl.data.materials.append(m_flw)

    set_ortho_cam((0.55, -5.0, 1.45), (0, 0.0, 0.05), ortho=4.35)
    scene.render.filepath = os.path.join(OUT_DIR, "purple_platform_3d.png")
    bpy.ops.render.render(write_still=True)
    print("[rainbow-3d] Rendered purple_platform_3d.png")

# 2. Bouncy Pink Cloud Pad
def render_pink_cloud():
    scene = reset_scene(400, 200, outline=3.2)
    m_pk = make_toon_mat("PinkC", "#FBCFE8", "#F472B6")
    for (x, z, r) in [(-1.0, 0.0, 0.55), (-0.42, 0.22, 0.68), (0.35, 0.24, 0.70), (1.02, 0.02, 0.56), (0.0, -0.05, 0.65)]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=r, location=(x, 0, z))
        bpy.context.active_object.data.materials.append(m_pk)
    set_ortho_cam((0.0, -5.0, 0.4), (0, 0, 0.05), ortho=3.7)
    scene.render.filepath = os.path.join(OUT_DIR, "pink_cloud_3d.png")
    bpy.ops.render.render(write_still=True)
    print("[rainbow-3d] Rendered pink_cloud_3d.png")

# 3. Patched Pastel Planets (Goal Sunny Planet + Gravity Blue + Repel Pink)
def render_planet(fname, body_h, body_s, p1_h, p1_s, p2_h, p2_s, size=320):
    scene = reset_scene(size, size, outline=3.4)
    m_body = make_toon_mat("Body", body_h, body_s)
    m_p1 = make_toon_mat("P1", p1_h, p1_s)
    m_p2 = make_toon_mat("P2", p2_h, p2_s)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=1.0, location=(0, 0, 0))
    bpy.context.active_object.data.materials.append(m_body)
    # Soft organic pastel patches nestled cleanly on sphere surface (matching 00:02-00:03 yellow planet!)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.46, location=(-0.62, -0.45, 0.16))
    bpy.context.active_object.data.materials.append(m_p1)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.38, location=(0.64, -0.52, -0.18))
    bpy.context.active_object.data.materials.append(m_p2)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.22, location=(0.25, -0.78, 0.45))
    bpy.context.active_object.data.materials.append(m_p1)

    set_ortho_cam((0.0, -5.0, 0.25), (0, 0, 0), ortho=2.45)
    scene.render.filepath = os.path.join(OUT_DIR, fname)
    bpy.ops.render.render(write_still=True)
    print(f"[rainbow-3d] Rendered {fname}")

# 4. Giant Ringed Pastel Saturn Background Planet (exact 00:02 upper-left!)
def render_saturn():
    scene = reset_scene(480, 480, outline=2.2)
    m_b = make_toon_mat("SatB", "#93E6FA", "#7DD3FC")
    m_r = make_toon_mat("SatR", "#FEF08A", "#FDE68A")
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.82, location=(0, 0, 0))
    bpy.context.active_object.data.materials.append(m_b)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.35, minor_radius=0.14, location=(0, 0, 0))
    ring = bpy.context.active_object
    ring.scale = (1.0, 1.0, 0.14)
    ring.rotation_euler = (math.radians(18), math.radians(-22), 0)
    ring.data.materials.append(m_r)
    set_ortho_cam((0, -5.0, 0.35), (0, 0, 0), ortho=3.35)
    scene.render.filepath = os.path.join(OUT_DIR, "saturn_bg_3d.png")
    bpy.ops.render.render(write_still=True)
    print("[rainbow-3d] Rendered saturn_bg_3d.png")

# 5. Floating Faceted Pastel Crystal Asteroid (00:02–00:03 floating ice rocks!)
def render_crystal():
    scene = reset_scene(220, 220, outline=3.0)
    m_cr = make_toon_mat("Crys", "#E0E7FF", "#C4B5FD")
    m_ac = make_toon_mat("CrysAc", "#FDA4AF", "#F43F5E")
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.82, location=(0, 0, 0))
    o = bpy.context.active_object
    o.scale = (1.05, 0.92, 0.85)
    o.rotation_euler = (0.4, 0.6, 0.2)
    o.data.materials.append(m_cr)
    bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=0.35, depth=0.95, location=(0.25, -0.25, 0.55))
    sp = bpy.context.active_object
    sp.rotation_euler = (0.3, 0.4, 0.1)
    sp.data.materials.append(m_ac)
    set_ortho_cam((0, -5.0, 0.5), (0, 0, 0.1), ortho=2.55)
    scene.render.filepath = os.path.join(OUT_DIR, "crystal_3d.png")
    bpy.ops.render.render(write_still=True)
    print("[rainbow-3d] Rendered crystal_3d.png")

render_purple_platform()
render_pink_cloud()
render_planet("sunny_planet_3d.png", "#FFE26A", "#F6C945", "#FBCFE8", "#F9A8D4", "#93C5FD", "#60A5FA", 320)
render_planet("gravity_planet_3d.png", "#A5F3FC", "#67E8F9", "#DDD6FE", "#C4B5FD", "#FFFFFF", "#E0F2FE", 256)
render_planet("repel_planet_3d.png", "#FBCFE8", "#F472B6", "#FEF08A", "#FDE047", "#FFFFFF", "#FCE7F3", 256)
render_saturn()
render_crystal()
print("[rainbow-3d] All pastel 3D toon assets complete!")
