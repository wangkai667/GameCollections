"""
Stage 10 Art Expansion — Sculpt 2 Brand-New Multi-Material PBR Boss GLBs via Blender 4.2:
  1. projects/sb-arena-fps/assets/models/boss_mirage.glb
     — MIRAGE-ZERO Cryo-Mirror Sovereign (4.2m crystalline cyber-lord, 6 floating ice-prism mirror wings, twin cryo lances)
  2. projects/sb-zombie-rescue/assets/models/boss_driller.glb
     — DRILL-REAPER Industrial Tunnel-Bore Juggernaut (3.3m hazard-yellow demolition mech, giant stepped tungsten drill arm, bulldozer plow shield)
"""

import math
import os
import bpy
import bmesh
from mathutils import Matrix, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AFPS_OUT = os.path.join(ROOT, "projects", "sb-arena-fps", "assets", "models")
ZR_OUT = os.path.join(ROOT, "projects", "sb-zombie-rescue", "assets", "models")
os.makedirs(AFPS_OUT, exist_ok=True)
os.makedirs(ZR_OUT, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgba(h, a=1.0):
    h = h.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    return (r ** 2.2, g ** 2.2, b ** 2.2, a)


def make_mat(name, color_hex, metallic=0.25, roughness=0.40, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(color_hex)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission_hex and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_bevel_box(bm, size, loc=(0, 0, 0), rot_deg=(0, 0, 0), bevel_w=0.025, segs=1):
    sx, sy, sz = size
    m = (
        Matrix.Translation(loc)
        @ Euler([math.radians(a) for a in rot_deg], "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((sx, sy, sz, 1.0))
    )
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    verts = ret["verts"]
    if bevel_w > 0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel_w, segments=segs, affect="EDGES", clamp_overlap=True)


def add_cyl(bm, r1, r2, depth, segs=14, loc=(0, 0, 0), rot_deg=(0, 0, 0)):
    m = Matrix.Translation(loc) @ Euler([math.radians(a) for a in rot_deg], "XYZ").to_matrix().to_4x4()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=depth,
        matrix=m,
    )


def add_ico(bm, radius, subdivs=1, loc=(0, 0, 0), scale=(1, 1, 1)):
    m = Matrix.Translation(loc) @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    bmesh.ops.create_icosphere(bm, subdivisions=subdivs, radius=radius, matrix=m)


def finalize_mesh(name, bm, mat):
    mesh = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    size_kb = os.path.getsize(filepath) / 1024.0
    print(f"[stage10-blender] Exported {os.path.relpath(filepath, ROOT)} ({size_kb:.1f} KB)")


def build_boss_mirage():
    """MIRAGE-ZERO Cryo-Mirror Sovereign (Arena FPS Boss #4, Blender Z-up -> Y-up GLB, facing +Y/+Z)."""
    reset_scene()
    mat_armor = make_mat("MirageArmor", "#1E293B", metallic=0.68, roughness=0.28)
    mat_frost = make_mat("MirageFrost", "#E0F2FE", metallic=0.35, roughness=0.18, emission_hex="#38BDF8", emission_strength=0.45)
    mat_mirror = make_mat("MirageMirrors", "#67E8F9", metallic=0.85, roughness=0.10, emission_hex="#22D3EE", emission_strength=2.2)
    mat_core = make_mat("MirageCore", "#ECFEFF", metallic=0.10, roughness=0.15, emission_hex="#38BDF8", emission_strength=4.2)

    # 1. BossArmor — Tall angular sovereign chassis + armored greaves + diamond crown
    bm_arm = bmesh.new()
    # Hover-tapered crystalline greaves & shin blades
    for sgn in (-1, 1):
        add_bevel_box(bm_arm, (0.42, 0.48, 1.35), loc=(sgn * 0.56, 0.0, 0.78), rot_deg=(0, sgn * -5, 0), bevel_w=0.04)
        add_bevel_box(bm_arm, (0.52, 0.62, 0.34), loc=(sgn * 0.58, 0.10, 0.20), bevel_w=0.04)
        # Sleek shoulder pauldrons
        add_bevel_box(bm_arm, (0.72, 0.85, 0.54), loc=(sgn * 1.18, 0.0, 2.92), rot_deg=(0, sgn * 18, 0), bevel_w=0.05)
        # Armored forearms
        add_bevel_box(bm_arm, (0.36, 0.78, 0.38), loc=(sgn * 1.24, 0.52, 2.25), rot_deg=(12, 0, sgn * -8), bevel_w=0.03)
    # Waist & sculpted chest carapace
    add_bevel_box(bm_arm, (0.96, 0.72, 0.58), loc=(0, 0, 1.68), bevel_w=0.05)
    add_bevel_box(bm_arm, (1.58, 0.96, 1.18), loc=(0, 0.04, 2.55), bevel_w=0.07)
    # Crowned helmet & tall glacial crest
    add_bevel_box(bm_arm, (0.72, 0.78, 0.68), loc=(0, 0.05, 3.55), bevel_w=0.06)
    add_cyl(bm_arm, 0.26, 0.02, 0.75, segs=6, loc=(0, 0.0, 4.10))
    finalize_mesh("BossArmor", bm_arm, mat_armor)

    # 2. BossFrostPlates — White glacial trim & twin forward cryo rail-lances
    bm_fr = bmesh.new()
    for sgn in (-1, 1):
        add_bevel_box(bm_fr, (0.24, 1.65, 0.26), loc=(sgn * 1.26, 1.35, 2.22), bevel_w=0.03)
        add_cyl(bm_fr, 0.16, 0.02, 0.95, segs=6, loc=(sgn * 1.26, 2.45, 2.22), rot_deg=(-90, 0, 0))
        # Collar ice fins
        add_bevel_box(bm_fr, (0.20, 0.45, 0.88), loc=(sgn * 0.68, -0.18, 3.45), rot_deg=(-12, sgn * 16, 0), bevel_w=0.03)
    finalize_mesh("BossFrostTrim", bm_fr, mat_frost)

    # 3. BossMirrors — 6 Floating crystalline diamond ice-mirror wing shards in radiant halo!
    bm_mir = bmesh.new()
    wing_specs = [
        # (x, y, z, sx, sy, sz, rotY, rotZ)
        (1.95, -0.45, 3.55, 0.85, 0.14, 1.45, 24, -18),
        (2.65, -0.62, 2.75, 0.78, 0.14, 1.28, 38, -22),
        (2.15, -0.52, 1.85, 0.62, 0.14, 1.05, 48, -16),
    ]
    for sgn in (-1, 1):
        for (wx, wy, wz, sx, sy, sz, ry, rz) in wing_specs:
            add_bevel_box(
                bm_mir,
                (sx, sy, sz),
                loc=(sgn * wx, wy, wz),
                rot_deg=(0, sgn * ry, sgn * rz),
                bevel_w=0.04,
            )
    finalize_mesh("BossMirrors", bm_mir, mat_mirror)

    # 4. BossCore — Radiant absolute-zero chest diamond + piercing visor slit + lance tips
    bm_core = bmesh.new()
    add_ico(bm_core, 0.36, subdivs=1, loc=(0, 0.56, 2.58), scale=(1.0, 0.65, 1.35))
    add_bevel_box(bm_core, (0.58, 0.16, 0.16), loc=(0, 0.44, 3.56), bevel_w=0.02)
    for sgn in (-1, 1):
        add_ico(bm_core, 0.18, subdivs=1, loc=(sgn * 1.26, 2.85, 2.22), scale=(0.8, 1.6, 0.8))
    finalize_mesh("BossCore", bm_core, mat_core)

    export_glb(os.path.join(AFPS_OUT, "boss_mirage.glb"))


def build_boss_driller():
    """DRILL-REAPER Industrial Tunnel-Bore Boss (Midnight Rescue Boss #4, 3.3m heavy demolition mech)."""
    reset_scene()
    mat_hazard = make_mat("DrillerHazard", "#FACC15", metallic=0.42, roughness=0.38)
    mat_steel = make_mat("DrillerSteel", "#1E293B", metallic=0.72, roughness=0.34)
    mat_drill = make_mat("DrillerTungsten", "#94A3B8", metallic=0.90, roughness=0.22)
    mat_glow = make_mat("DrillerFurnace", "#FB923C", metallic=0.15, roughness=0.22, emission_hex="#F97316", emission_strength=3.6)

    # 1. BossArmor — Hazard-yellow heavy industrial torso, bulldozer shoulder plow & dome cockpit
    bm_arm = bmesh.new()
    add_bevel_box(bm_arm, (1.82, 1.32, 1.35), loc=(0, 0.0, 1.88), bevel_w=0.08)
    # Armored cockpit cowl
    add_bevel_box(bm_arm, (1.02, 0.96, 0.72), loc=(0, 0.12, 2.86), bevel_w=0.07)
    # Massive curved-look bulldozer plow shield on left arm (-X)
    add_bevel_box(bm_arm, (0.42, 1.55, 1.58), loc=(-1.38, 0.65, 1.68), rot_deg=(0, 12, -16), bevel_w=0.05)
    add_bevel_box(bm_arm, (0.68, 0.62, 0.56), loc=(1.22, 0.0, 2.38), bevel_w=0.05)
    finalize_mesh("BossArmor", bm_arm, mat_hazard)

    # 2. BossChassis — Obsidian heavy piston legs, treads, plow teeth & dorsal twin exhaust stacks
    bm_st = bmesh.new()
    for sgn in (-1, 1):
        # Heavy demolition legs + wide treaded boots
        add_bevel_box(bm_st, (0.62, 0.72, 1.12), loc=(sgn * 0.68, 0.0, 0.68), bevel_w=0.04)
        add_bevel_box(bm_st, (0.76, 1.08, 0.34), loc=(sgn * 0.68, 0.14, 0.18), bevel_w=0.04)
        # Dorsal twin diesel exhaust stacks
        add_cyl(bm_st, 0.16, 0.20, 1.25, segs=10, loc=(sgn * 0.56, -0.78, 2.88), rot_deg=(-14, 0, 0))
    # Bulldozer lower serrated teeth on left shield
    for k in range(4):
        add_cyl(bm_st, 0.12, 0.02, 0.42, segs=6, loc=(-1.42, 0.15 + k * 0.34, 0.88), rot_deg=(-80, 0, 0))
    # Heavy waist hydraulic ring
    add_cyl(bm_st, 0.78, 0.84, 0.52, segs=12, loc=(0, 0, 1.18))
    finalize_mesh("BossChassis", bm_st, mat_steel)

    # 3. BossDrill — Giant stepped tungsten spiral tunnel-bore auger on right arm (+X, pointing forward +Y)
    bm_dr = bmesh.new()
    # Drill motor housing + 5 stepped spiral auger segments tapering to razor point!
    add_cyl(bm_dr, 0.44, 0.44, 0.62, segs=12, loc=(1.32, 0.55, 1.72), rot_deg=(-90, 0, 0))
    auger_steps = [
        (0.54, 0.42, 0.38, 1.05),
        (0.45, 0.34, 0.38, 1.42),
        (0.36, 0.25, 0.38, 1.78),
        (0.27, 0.15, 0.36, 2.12),
        (0.16, 0.02, 0.42, 2.48),
    ]
    for (r1, r2, d, y_pos) in auger_steps:
        add_cyl(bm_dr, r1, r2, d, segs=10, loc=(1.32, y_pos, 1.72), rot_deg=(-90, 0, 0))
        # Raised helical cutting flange ring
        add_cyl(bm_dr, r1 + 0.08, r1 + 0.06, 0.08, segs=8, loc=(1.32, y_pos - 0.10, 1.72), rot_deg=(-90, 0, 22))
    finalize_mesh("BossDrill", bm_dr, mat_drill)

    # 4. BossFurnace — Molten cockpit visor, chest reactor bars & glowing heated drill tip
    bm_gl = bmesh.new()
    add_bevel_box(bm_gl, (0.76, 0.18, 0.24), loc=(0, 0.62, 2.86), bevel_w=0.02)
    add_bevel_box(bm_gl, (0.96, 0.16, 0.42), loc=(0, 0.68, 1.92), bevel_w=0.03)
    for sgn in (-1, 1):
        add_cyl(bm_gl, 0.14, 0.14, 0.12, segs=8, loc=(sgn * 0.56, -0.92, 3.48), rot_deg=(-14, 0, 0))
    add_ico(bm_gl, 0.15, subdivs=1, loc=(1.32, 2.66, 1.72), scale=(0.8, 1.5, 0.8))
    finalize_mesh("BossCore", bm_gl, mat_glow)

    export_glb(os.path.join(ZR_OUT, "boss_driller.glb"))


if __name__ == "__main__":
    build_boss_mirage()
    build_boss_driller()
    print("[stage10-blender] ALL 2 STAGE 10 BOSS GLBs SCULPTED & EXPORTED!")
