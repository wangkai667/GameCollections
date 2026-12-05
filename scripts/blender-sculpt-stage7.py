"""
Stage 7 Art Upgrade — Sculpt 9 Multi-Material Hard-Surface & Biomechanical PBR GLBs
for 《灰盒钩索 FPS / Arena Grapple 3D》 & 《暗夜街区双枪 / Midnight Rescue》 via Blender 4.2.

Outputs (all lightweight < 160 KB, zero heavy 2K textures, crisp beveled silhouettes):
  Arena FPS (projects/sb-arena-fps/assets/models/):
    1. railgun.glb       — Weapon #6 Arc Railgun FP Viewmodel (+WeaponAccentRail / +WeaponHoloReticle)
    2. boss_omega.glb    — OMEGA-09 Heavy Titan Mech (4.2m)
    3. boss_valkyrie.glb — VALKYRIE-07 Swept-Wing Aerial Titan (4.2m, 6.6m wingspan)
    4. boss_inferno.glb  — INFERNO-X Molten Siege Mortar Titan (4.2m)

  Zombie Rescue (projects/sb-zombie-rescue/assets/models/):
    5. cryo_beam.glb        — Weapon #7 Cryo-Beam Twin Liquid-Nitrogen Emitter
    6. chakram.glb          — Weapon #8 Void Chakram 8-Blade Cyber Disc
    7. boss_juggernaut.glb  — Abomination Juggernaut Street Boss (3.2m)
    8. boss_plague.glb      — Plague Queen Bio-Acid Matriarch Boss (3.2m)
    9. boss_voltaic.glb     — Voltaic Warden Tesla Riot Boss (3.2m)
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
    # sRGB to linear approximation for accurate glTF PBR albedo
    return (r ** 2.2, g ** 2.2, b ** 2.2, a)


def make_mat(name, color_hex, metallic=0.25, roughness=0.42, emission_hex=None, emission_strength=0.0):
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


def add_bevel_box(bm, size, loc=(0, 0, 0), rot_deg=(0, 0, 0), bevel_w=0.02, segs=1):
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
        bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=bevel_w,
            segments=segs,
            affect="EDGES",
            clamp_overlap=True,
        )


def add_cyl(bm, r1, r2, depth, segs=14, loc=(0, 0, 0), rot_deg=(0, 0, 0)):
    m = (
        Matrix.Translation(loc)
        @ Euler([math.radians(a) for a in rot_deg], "XYZ").to_matrix().to_4x4()
    )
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


def add_ico(bm, radius, subdivs=2, loc=(0, 0, 0), scale=(1, 1, 1)):
    m = Matrix.Translation(loc) @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    bmesh.ops.create_icosphere(bm, subdivisions=subdivs, radius=radius, matrix=m)


def finalize_mesh(name, bm, mat):
    mesh = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    # Flat-faceted hard-surface look or smooth for organic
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
        export_normals=True,
        export_texcoords=False,
    )
    kb = os.path.getsize(filepath) / 1024.0
    print(f"[blender-sculpt-stage7] Exported {os.path.basename(filepath)} ({kb:.1f} KB)")


# ==============================================================================
# 1. ARENA FPS — WEAPON #6 ARC RAILGUN (FP VIEWMODEL, +Y = MUZZLE -> glTF -Z!)
# ==============================================================================
def build_afps_railgun():
    reset_scene()
    m_body = make_mat("RailBody", "#1C273B", metallic=0.55, roughness=0.34)
    m_frame = make_mat("RailFrame", "#334155", metallic=0.72, roughness=0.28)
    m_core = make_mat("RailCore", "#6D28D9", metallic=0.3, roughness=0.2, emission_hex="#A855F7", emission_strength=2.2)
    m_accent = make_mat("RailAccent", "#22D3EE", metallic=0.2, roughness=0.18, emission_hex="#22D3EE", emission_strength=2.8)
    m_holo = make_mat("RailHolo", "#67E8F9", metallic=0.0, roughness=0.1, emission_hex="#67E8F9", emission_strength=3.5)

    # Main receiver chassis & sculpted stock
    bm = bmesh.new()
    add_bevel_box(bm, (0.11, 0.56, 0.125), loc=(0, -0.02, 0.04), bevel_w=0.016)
    add_bevel_box(bm, (0.095, 0.30, 0.11), loc=(0, -0.36, 0.015), rot_deg=(-6, 0, 0), bevel_w=0.014)
    add_bevel_box(bm, (0.075, 0.14, 0.14), loc=(0, -0.49, -0.01), bevel_w=0.012)  # Buttpad
    add_bevel_box(bm, (0.06, 0.085, 0.16), loc=(0, -0.18, -0.10), rot_deg=(-18, 0, 0), bevel_w=0.01)  # Grip
    add_bevel_box(bm, (0.065, 0.10, 0.15), loc=(0, 0.12, -0.085), rot_deg=(12, 0, 0), bevel_w=0.01)  # Battery Mag
    finalize_mesh("RailgunBody", bm, m_body)

    # Twin parallel electromagnetic accelerator rails + cooling fins + optic bridge
    bm = bmesh.new()
    for sx in (-0.044, 0.044):
        add_bevel_box(bm, (0.028, 0.66, 0.068), loc=(sx, 0.45, 0.065), bevel_w=0.006)
        add_bevel_box(bm, (0.024, 0.52, 0.032), loc=(sx, 0.42, 0.005), bevel_w=0.004)
    # 5 transverse electromagnetic coil clamps along barrel
    for yi in range(5):
        y = 0.22 + yi * 0.135
        add_bevel_box(bm, (0.128, 0.032, 0.095), loc=(0, y, 0.055), bevel_w=0.005)
    # Top open holographic bridge hood
    add_bevel_box(bm, (0.084, 0.16, 0.018), loc=(0, -0.14, 0.125), bevel_w=0.004)
    for sx in (-0.036, 0.036):
        add_bevel_box(bm, (0.012, 0.11, 0.075), loc=(sx, -0.17, 0.165), bevel_w=0.003)
    add_bevel_box(bm, (0.084, 0.11, 0.012), loc=(0, -0.17, 0.205), bevel_w=0.003)
    finalize_mesh("RailgunFrame", bm, m_frame)

    # Violet high-voltage capacitor cells seated inside the twin rails
    bm = bmesh.new()
    for yi in range(4):
        y = 0.28 + yi * 0.135
        add_cyl(bm, 0.024, 0.024, 0.09, segs=12, loc=(0, y, 0.055), rot_deg=(90, 0, 0))
    add_bevel_box(bm, (0.055, 0.26, 0.04), loc=(0, 0.04, 0.092), bevel_w=0.006)
    finalize_mesh("RailgunCapacitor", bm, m_core)

    # Live-tintable WeaponAccentRail (reacts to Skin & Branch A/B/C!)
    bm = bmesh.new()
    for sx in (-0.062, 0.062):
        add_bevel_box(bm, (0.012, 0.62, 0.018), loc=(sx, 0.44, 0.072), bevel_w=0.002)
        add_bevel_box(bm, (0.014, 0.34, 0.022), loc=(sx, -0.02, 0.065), bevel_w=0.003)
    # Glowing inner rail magnetic channel strip
    add_bevel_box(bm, (0.018, 0.60, 0.014), loc=(0, 0.46, 0.055), bevel_w=0.002)
    finalize_mesh("WeaponAccentRail", bm, m_accent)

    # Crisp centered holo diamond reticle inside sight frame
    bm = bmesh.new()
    add_bevel_box(bm, (0.024, 0.004, 0.024), loc=(0, -0.20, 0.175), rot_deg=(0, 45, 0), bevel_w=0.0)
    finalize_mesh("WeaponHoloReticle", bm, m_holo)

    export_glb(os.path.join(AFPS_OUT, "railgun.glb"))


# ==============================================================================
# 2. ARENA FPS — BOSS #1: OMEGA-09 HEAVY TITAN MECH (4.2m, faces -Y -> glTF +Z)
# ==============================================================================
def build_afps_boss_omega():
    reset_scene()
    m_armor = make_mat("OmegaArmor", "#B91C1C", metallic=0.45, roughness=0.35)
    m_frame = make_mat("OmegaFrame", "#1E293B", metallic=0.7, roughness=0.32)
    m_glow = make_mat("OmegaGlow", "#22D3EE", metallic=0.1, roughness=0.15, emission_hex="#22D3EE", emission_strength=3.0)
    m_gold = make_mat("OmegaGold", "#FACC15", metallic=0.65, roughness=0.24, emission_hex="#F59E0B", emission_strength=1.4)

    # Armor plating (BossArmor — hit-flashes on bullet hit!)
    bm = bmesh.new()
    # Heavy slanted chest carapace & collar guard
    add_bevel_box(bm, (2.2, 1.35, 1.45), loc=(0, 0.0, 2.55), bevel_w=0.12)
    add_bevel_box(bm, (1.55, 0.55, 0.65), loc=(0, -0.58, 2.75), rot_deg=(14, 0, 0), bevel_w=0.08)
    # Giant angled armored pauldrons
    for sx in (-1, 1):
        add_bevel_box(bm, (1.05, 1.25, 1.05), loc=(sx * 1.58, -0.05, 3.12), rot_deg=(0, sx * -14, 0), bevel_w=0.1)
        # Shin armor greaves & heavy armored boots
        add_bevel_box(bm, (0.76, 0.92, 1.15), loc=(sx * 0.82, -0.06, 0.78), bevel_w=0.08)
        add_bevel_box(bm, (0.94, 1.28, 0.36), loc=(sx * 0.82, -0.18, 0.18), bevel_w=0.06)
        # Forearm armored gauntlets
        add_bevel_box(bm, (0.64, 1.15, 0.64), loc=(sx * 1.65, -0.52, 2.12), bevel_w=0.07)
    # Angular Dreadnought Mech Head
    add_bevel_box(bm, (0.96, 0.98, 0.72), loc=(0, -0.12, 3.66), bevel_w=0.08)
    add_bevel_box(bm, (0.22, 0.88, 0.32), loc=(0, -0.10, 4.05), bevel_w=0.04)  # Mohawk crest
    finalize_mesh("BossArmor", bm, m_armor)

    # Dark mechanical endoskeleton, twin shoulder missile pods & dual rotary plasma cannons
    bm = bmesh.new()
    add_bevel_box(bm, (1.45, 0.95, 0.58), loc=(0, 0.05, 1.68), bevel_w=0.06)  # Waist pelvis
    for sx in (-1, 1):
        add_cyl(bm, 0.28, 0.34, 1.1, segs=12, loc=(sx * 0.82, 0.04, 1.35))  # Thigh pistons
        # Shoulder twin rocket pods
        add_bevel_box(bm, (0.68, 0.95, 0.62), loc=(sx * 1.58, 0.12, 3.78), bevel_w=0.06)
        # Twin heavy arm plasma barrels pointing forward (-Y -> glTF +Z)
        add_cyl(bm, 0.14, 0.16, 1.45, segs=12, loc=(sx * 1.54, -1.35, 2.18), rot_deg=(90, 0, 0))
        add_cyl(bm, 0.14, 0.16, 1.45, segs=12, loc=(sx * 1.78, -1.35, 2.02), rot_deg=(90, 0, 0))
    # Back thruster pack
    add_bevel_box(bm, (1.65, 0.72, 1.35), loc=(0, 0.85, 2.68), bevel_w=0.08)
    finalize_mesh("BossFrame", bm, m_frame)

    # Glowing Cyan Reactor Core + Cannon Muzzle Coils
    bm = bmesh.new()
    add_cyl(bm, 0.44, 0.44, 0.24, segs=16, loc=(0, -0.84, 2.62), rot_deg=(90, 0, 0))
    for sx in (-1, 1):
        add_cyl(bm, 0.16, 0.16, 0.18, segs=12, loc=(sx * 1.54, -2.02, 2.18), rot_deg=(90, 0, 0))
        add_cyl(bm, 0.16, 0.16, 0.18, segs=12, loc=(sx * 1.78, -2.02, 2.02), rot_deg=(90, 0, 0))
    finalize_mesh("BossGlow", bm, m_glow)

    # Golden Visor + Shoulder Trim Chevron
    bm = bmesh.new()
    add_bevel_box(bm, (0.86, 0.22, 0.20), loc=(0, -0.58, 3.68), bevel_w=0.03)
    for sx in (-1, 1):
        add_bevel_box(bm, (0.98, 1.02, 0.14), loc=(sx * 1.58, -0.05, 3.68), rot_deg=(0, sx * -14, 0), bevel_w=0.02)
    finalize_mesh("BossTrim", bm, m_gold)

    export_glb(os.path.join(AFPS_OUT, "boss_omega.glb"))


# ==============================================================================
# 3. ARENA FPS — BOSS #2: VALKYRIE-07 SWEPT-WING AERIAL TITAN (4.2m)
# ==============================================================================
def build_afps_boss_valkyrie():
    reset_scene()
    m_armor = make_mat("ValkArmor", "#6D28D9", metallic=0.55, roughness=0.28)
    m_frame = make_mat("ValkFrame", "#1E1B4B", metallic=0.72, roughness=0.3)
    m_wing = make_mat("ValkWing", "#38BDF8", metallic=0.2, roughness=0.15, emission_hex="#38BDF8", emission_strength=3.0)
    m_core = make_mat("ValkCore", "#E879F9", metallic=0.15, roughness=0.15, emission_hex="#E879F9", emission_strength=3.2)

    bm = bmesh.new()
    # Sleek tapered aero-torso & V-crest head
    add_bevel_box(bm, (1.65, 1.15, 1.55), loc=(0, 0.0, 2.55), bevel_w=0.12)
    add_bevel_box(bm, (0.82, 1.05, 0.68), loc=(0, -0.14, 3.68), bevel_w=0.09)
    for sx in (-1, 1):
        # Swept shoulder fins
        add_bevel_box(bm, (0.85, 1.10, 0.72), loc=(sx * 1.28, 0.0, 3.15), rot_deg=(0, sx * -24, 0), bevel_w=0.07)
        # Sleek inverted-knee jet legs
        add_bevel_box(bm, (0.48, 0.68, 1.25), loc=(sx * 0.64, 0.14, 1.32), rot_deg=(-12, 0, 0), bevel_w=0.06)
        add_bevel_box(bm, (0.44, 0.64, 1.15), loc=(sx * 0.68, -0.05, 0.56), rot_deg=(10, 0, 0), bevel_w=0.05)
        # Sleek twin beam-lance arms
        add_bevel_box(bm, (0.42, 1.85, 0.42), loc=(sx * 1.38, -0.82, 2.22), bevel_w=0.05)
    finalize_mesh("BossArmor", bm, m_armor)

    bm = bmesh.new()
    # Dorsal aero-turbine wing pylon + twin jet engine nozzles
    add_bevel_box(bm, (1.45, 0.75, 1.25), loc=(0, 0.72, 2.75), bevel_w=0.08)
    for sx in (-1, 1):
        add_cyl(bm, 0.34, 0.24, 0.92, segs=14, loc=(sx * 0.58, 1.12, 2.38), rot_deg=(65, 0, 0))
        # Structural wing spars
        add_bevel_box(bm, (2.6, 0.42, 0.22), loc=(sx * 2.1, 0.58, 3.25), rot_deg=(0, sx * -18, sx * -14), bevel_w=0.03)
        add_bevel_box(bm, (2.1, 0.35, 0.18), loc=(sx * 1.9, 0.62, 2.52), rot_deg=(0, sx * -10, sx * -12), bevel_w=0.03)
    finalize_mesh("BossFrame", bm, m_frame)

    # 6 Swept Cyan Energy Feather Blades (iconic Valkyrie silhouette!)
    bm = bmesh.new()
    for sx in (-1, 1):
        add_bevel_box(bm, (3.1, 0.68, 0.12), loc=(sx * 2.55, 0.64, 3.48), rot_deg=(0, sx * -22, sx * -16), bevel_w=0.02)
        add_bevel_box(bm, (2.65, 0.56, 0.10), loc=(sx * 2.35, 0.70, 2.86), rot_deg=(0, sx * -14, sx * -14), bevel_w=0.02)
        add_bevel_box(bm, (2.05, 0.46, 0.09), loc=(sx * 1.95, 0.74, 2.26), rot_deg=(0, sx * -6, sx * -12), bevel_w=0.02)
    finalize_mesh("BossWings", bm, m_wing)

    # Magenta Energy Core + Visor + Lance Tips
    bm = bmesh.new()
    add_ico(bm, 0.42, subdivs=2, loc=(0, -0.62, 2.66), scale=(1.0, 0.65, 1.1))
    add_bevel_box(bm, (0.76, 0.24, 0.16), loc=(0, -0.64, 3.70), bevel_w=0.02)
    for sx in (-1, 1):
        add_cyl(bm, 0.02, 0.18, 0.72, segs=8, loc=(sx * 1.38, -2.02, 2.22), rot_deg=(-90, 0, 0))
    finalize_mesh("BossGlow", bm, m_core)

    export_glb(os.path.join(AFPS_OUT, "boss_valkyrie.glb"))


# ==============================================================================
# 4. ARENA FPS — BOSS #3: INFERNO-X MOLTEN SIEGE MORTAR TITAN (4.2m)
# ==============================================================================
def build_afps_boss_inferno():
    reset_scene()
    m_armor = make_mat("InfArmor", "#9A3412", metallic=0.45, roughness=0.4)
    m_frame = make_mat("InfFrame", "#18181B", metallic=0.68, roughness=0.36)
    m_magma = make_mat("InfMagma", "#F97316", metallic=0.1, roughness=0.2, emission_hex="#F97316", emission_strength=3.2)
    m_heat = make_mat("InfHeat", "#FDE047", metallic=0.1, roughness=0.15, emission_hex="#FACC15", emission_strength=3.6)

    bm = bmesh.new()
    # Massive fortress furnace hull
    add_bevel_box(bm, (2.55, 1.65, 1.68), loc=(0, 0.0, 2.45), bevel_w=0.14)
    # Furnace helmet cowling
    add_bevel_box(bm, (1.12, 1.10, 0.78), loc=(0, -0.15, 3.55), bevel_w=0.1)
    for sx in (-1, 1):
        # Fortress siege legs
        add_bevel_box(bm, (0.95, 1.25, 1.38), loc=(sx * 0.94, 0.0, 0.72), bevel_w=0.1)
        # Massive slag-shield forearms
        add_bevel_box(bm, (0.86, 1.35, 0.88), loc=(sx * 1.82, -0.45, 2.15), bevel_w=0.1)
        # Armored volcano cowlings on shoulders
        add_bevel_box(bm, (1.15, 1.25, 0.92), loc=(sx * 1.55, 0.15, 3.25), bevel_w=0.1)
    finalize_mesh("BossArmor", bm, m_armor)

    bm = bmesh.new()
    # Twin towering dorsal Siege Mortar Stacks!
    for sx in (-1, 1):
        add_cyl(bm, 0.44, 0.54, 1.85, segs=14, loc=(sx * 1.32, 0.42, 3.92), rot_deg=(-12, 0, 0))
        add_cyl(bm, 0.58, 0.58, 0.24, segs=14, loc=(sx * 1.32, 0.56, 4.65), rot_deg=(-12, 0, 0))
        # Twin thermal arm flamers
        add_cyl(bm, 0.24, 0.28, 1.35, segs=12, loc=(sx * 1.82, -1.35, 2.12), rot_deg=(90, 0, 0))
    finalize_mesh("BossFrame", bm, m_frame)

    # Glowing Molten Magma Vents & Mortar Orbs
    bm = bmesh.new()
    add_bevel_box(bm, (1.55, 0.22, 0.95), loc=(0, -0.82, 2.48), bevel_w=0.04)  # Chest Furnace Grill
    for sx in (-1, 1):
        add_ico(bm, 0.42, subdivs=2, loc=(sx * 1.32, 0.62, 4.78))
    finalize_mesh("BossGlow", bm, m_magma)

    bm = bmesh.new()
    add_bevel_box(bm, (0.84, 0.24, 0.22), loc=(0, -0.68, 3.58), bevel_w=0.03)  # Visor
    add_ico(bm, 0.48, subdivs=2, loc=(0, -0.86, 2.48), scale=(1.1, 0.45, 0.85))  # White-hot Furnace Core
    finalize_mesh("BossCore", bm, m_heat)

    export_glb(os.path.join(AFPS_OUT, "boss_inferno.glb"))


# ==============================================================================
# 5. ZOMBIE RESCUE — WEAPON #7 CRYO-BEAM EMITTER (faces -Y -> glTF +Z)
# ==============================================================================
def build_zr_cryo_beam():
    reset_scene()
    m_body = make_mat("CryoBody", "#1E3A5F", metallic=0.62, roughness=0.3)
    m_frost = make_mat("CryoFrost", "#67E8F9", metallic=0.15, roughness=0.12, emission_hex="#38BDF8", emission_strength=3.0)
    m_crystal = make_mat("CryoCrystal", "#ECFEFF", metallic=0.05, roughness=0.08, emission_hex="#BAE6FD", emission_strength=3.5)

    bm = bmesh.new()
    add_bevel_box(bm, (0.14, 0.52, 0.14), loc=(0, -0.10, 0.04), bevel_w=0.018)
    add_bevel_box(bm, (0.09, 0.12, 0.18), loc=(0, 0.10, -0.09), rot_deg=(16, 0, 0), bevel_w=0.012)
    # 3 cryo radiator fins
    for yi in range(3):
        add_bevel_box(bm, (0.20, 0.035, 0.18), loc=(0, -0.14 - yi * 0.09, 0.05), bevel_w=0.005)
    finalize_mesh("CryoChassis", bm, m_body)

    # Twin side liquid-nitrogen canisters
    bm = bmesh.new()
    for sx in (-0.11, 0.11):
        add_cyl(bm, 0.042, 0.042, 0.34, segs=12, loc=(sx, -0.16, 0.04), rot_deg=(90, 0, 0))
    finalize_mesh("CryoTanks", bm, m_frost)

    # Hexagonal glowing frost-crystal emitter prism at barrel tip (-Y -> glTF +Z)
    bm = bmesh.new()
    add_cyl(bm, 0.075, 0.012, 0.24, segs=6, loc=(0, -0.48, 0.04), rot_deg=(-90, 0, 0))
    finalize_mesh("CryoPrism", bm, m_crystal)

    export_glb(os.path.join(ZR_OUT, "cryo_beam.glb"))


# ==============================================================================
# 6. ZOMBIE RESCUE — WEAPON #8 VOID CHAKRAM 8-BLADE CYBER DISC (flat XY -> glTF XZ)
# ==============================================================================
def build_zr_chakram():
    reset_scene()
    m_ring = make_mat("ChakramRing", "#2E1065", metallic=0.72, roughness=0.25)
    m_blade = make_mat("ChakramBlade", "#E879F9", metallic=0.45, roughness=0.18, emission_hex="#D946EF", emission_strength=2.8)
    m_core = make_mat("ChakramCore", "#FDE047", metallic=0.2, roughness=0.12, emission_hex="#FACC15", emission_strength=3.2)

    # Octagonal hollow cyber-ring frame
    bm = bmesh.new()
    segs = 8
    r_mid = 0.36
    for i in range(segs):
        a = (i / segs) * math.pi * 2
        x = math.cos(a) * r_mid
        y = math.sin(a) * r_mid
        deg = math.degrees(a) + 90
        add_bevel_box(bm, (0.31, 0.095, 0.055), loc=(x, y, 0), rot_deg=(0, 0, deg), bevel_w=0.01)
    finalize_mesh("ChakramBody", bm, m_ring)

    # 8 Razor Swept Neon-Violet Energy Blades around outer rim!
    bm = bmesh.new()
    for i in range(segs):
        a = (i / segs) * math.pi * 2
        x = math.cos(a) * 0.49
        y = math.sin(a) * 0.49
        deg = math.degrees(a) + 28
        add_bevel_box(bm, (0.24, 0.075, 0.026), loc=(x, y, 0), rot_deg=(0, 0, deg), bevel_w=0.005)
    finalize_mesh("ChakramBlades", bm, m_blade)

    # 4 Golden Inner Arc Nodes
    bm = bmesh.new()
    for i in range(4):
        a = (i / 4) * math.pi * 2
        add_ico(bm, 0.068, subdivs=1, loc=(math.cos(a) * 0.28, math.sin(a) * 0.28, 0), scale=(1, 1, 0.65))
    finalize_mesh("ChakramNodes", bm, m_core)

    export_glb(os.path.join(ZR_OUT, "chakram.glb"))


# ==============================================================================
# 7. ZOMBIE RESCUE — BOSS #1: ABOMINATION JUGGERNAUT (3.2m, faces -Y -> glTF +Z)
# ==============================================================================
def build_zr_boss_juggernaut():
    reset_scene()
    m_armor = make_mat("JugArmor", "#7F1D1D", metallic=0.25, roughness=0.52)
    m_dark = make_mat("JugDark", "#18181B", metallic=0.55, roughness=0.4)
    m_glow = make_mat("JugGlow", "#F97316", metallic=0.1, roughness=0.2, emission_hex="#F97316", emission_strength=3.0)
    m_eye = make_mat("JugEye", "#FACC15", metallic=0.1, roughness=0.15, emission_hex="#FACC15", emission_strength=3.5)

    bm = bmesh.new()
    # Hulking hunched torso + massive muscular arms
    add_bevel_box(bm, (1.92, 1.32, 1.42), loc=(0, 0.0, 1.78), rot_deg=(-8, 0, 0), bevel_w=0.14)
    for sx in (-1, 1):
        add_bevel_box(bm, (0.68, 0.74, 1.15), loc=(sx * 0.62, 0.0, 0.58), bevel_w=0.09)  # Legs
        add_bevel_box(bm, (0.62, 0.66, 1.38), loc=(sx * 1.38, -0.25, 1.42), rot_deg=(-14, 0, 0), bevel_w=0.09)
    # Horned skull/helmet
    add_bevel_box(bm, (0.88, 0.86, 0.72), loc=(0, -0.28, 2.74), bevel_w=0.09)
    finalize_mesh("BossArmor", bm, m_armor)

    bm = bmesh.new()
    # Wrecked steel pauldron spikes + iron street-barricade hammer fist!
    for sx in (-1, 1):
        add_bevel_box(bm, (0.86, 0.96, 0.78), loc=(sx * 1.32, 0.04, 2.28), rot_deg=(0, sx * -16, 0), bevel_w=0.08)
        # Bull horns curving forward (-Y)
        add_cyl(bm, 0.14, 0.03, 0.78, segs=8, loc=(sx * 0.54, -0.52, 3.05), rot_deg=(-62, sx * 22, 0))
    # Giant rebar concrete smasher on right arm
    add_bevel_box(bm, (0.72, 1.15, 0.72), loc=(1.42, -0.78, 0.88), bevel_w=0.08)
    finalize_mesh("BossFrame", bm, m_dark)

    # Dorsal crimson-orange bio-crystal spikes erupting from back
    bm = bmesh.new()
    for sx, sy, sz, h in [(-0.48, 0.52, 2.55, 0.95), (0.48, 0.52, 2.55, 0.95), (0.0, 0.66, 2.25, 1.15)]:
        add_cyl(bm, 0.18, 0.02, h, segs=6, loc=(sx, sy, sz), rot_deg=(28, 0, 0))
    finalize_mesh("BossGlow", bm, m_glow)

    bm = bmesh.new()
    add_bevel_box(bm, (0.68, 0.18, 0.16), loc=(0, -0.68, 2.78), bevel_w=0.02)
    finalize_mesh("BossVisor", bm, m_eye)

    export_glb(os.path.join(ZR_OUT, "boss_juggernaut.glb"))


# ==============================================================================
# 8. ZOMBIE RESCUE — BOSS #2: PLAGUE QUEEN BIO-ACID MATRIARCH (3.2m)
# ==============================================================================
def build_zr_boss_plague():
    reset_scene()
    m_armor = make_mat("PlagueArmor", "#3F6212", metallic=0.18, roughness=0.45)
    m_bone = make_mat("PlagueBone", "#1E293B", metallic=0.35, roughness=0.42)
    m_acid = make_mat("PlagueAcid", "#84CC16", metallic=0.05, roughness=0.12, emission_hex="#A3E635", emission_strength=3.2)

    bm = bmesh.new()
    # Tall sinuous bio-matriarch torso + wide armored skirt carapace
    add_bevel_box(bm, (1.42, 1.15, 1.52), loc=(0, 0.0, 1.78), bevel_w=0.14)
    add_cyl(bm, 1.15, 0.72, 1.18, segs=10, loc=(0, 0.08, 0.58))
    add_bevel_box(bm, (0.76, 0.84, 0.74), loc=(0, -0.22, 2.82), bevel_w=0.1)
    finalize_mesh("BossArmor", bm, m_armor)

    # Scythe-mantis bone claws + spiked plague crown
    bm = bmesh.new()
    for sx in (-1, 1):
        add_bevel_box(bm, (0.36, 1.25, 0.42), loc=(sx * 1.18, -0.45, 1.85), rot_deg=(-12, 0, sx * 12), bevel_w=0.06)
        add_cyl(bm, 0.18, 0.02, 1.42, segs=6, loc=(sx * 1.32, -1.25, 1.35), rot_deg=(-125, 0, sx * -15))
        add_cyl(bm, 0.10, 0.02, 0.65, segs=6, loc=(sx * 0.34, -0.18, 3.35), rot_deg=(10, sx * -18, 0))
    add_cyl(bm, 0.12, 0.02, 0.78, segs=6, loc=(0, -0.20, 3.42))
    finalize_mesh("BossFrame", bm, m_bone)

    # Glowing Neon-Lime Toxic Acid Blister Sacs across back & shoulders + toxic eyes!
    bm = bmesh.new()
    for loc, r in [
        ((0.0, 0.68, 2.25), 0.56),
        ((-0.68, 0.52, 2.38), 0.44),
        ((0.68, 0.52, 2.38), 0.44),
        ((-0.52, 0.64, 1.65), 0.38),
        ((0.52, 0.64, 1.65), 0.38),
        ((0.0, -0.58, 2.02), 0.32),
    ]:
        add_ico(bm, r, subdivs=2, loc=loc)
    add_bevel_box(bm, (0.62, 0.18, 0.16), loc=(0, -0.62, 2.86), bevel_w=0.02)
    finalize_mesh("BossGlow", bm, m_acid)

    export_glb(os.path.join(ZR_OUT, "boss_plague.glb"))


# ==============================================================================
# 9. ZOMBIE RESCUE — BOSS #3: VOLTAIC WARDEN TESLA RIOT BOSS (3.2m)
# ==============================================================================
def build_zr_boss_voltaic():
    reset_scene()
    m_armor = make_mat("VoltArmor", "#1D4ED8", metallic=0.58, roughness=0.3)
    m_dark = make_mat("VoltDark", "#0F172A", metallic=0.72, roughness=0.32)
    m_arc = make_mat("VoltArc", "#22D3EE", metallic=0.1, roughness=0.12, emission_hex="#22D3EE", emission_strength=3.4)
    m_gold = make_mat("VoltGold", "#FACC15", metallic=0.6, roughness=0.22, emission_hex="#FACC15", emission_strength=2.0)

    bm = bmesh.new()
    # Heavy Riot Exo-Suit Torso + Armored Legs + Tactical Helm
    add_bevel_box(bm, (1.82, 1.22, 1.42), loc=(0, 0.0, 1.82), bevel_w=0.12)
    add_bevel_box(bm, (0.86, 0.88, 0.72), loc=(0, -0.12, 2.82), bevel_w=0.09)
    for sx in (-1, 1):
        add_bevel_box(bm, (0.64, 0.72, 1.18), loc=(sx * 0.58, 0.0, 0.60), bevel_w=0.08)
        add_bevel_box(bm, (0.76, 0.86, 0.72), loc=(sx * 1.28, 0.0, 2.28), bevel_w=0.08)
        add_bevel_box(bm, (0.52, 0.95, 0.52), loc=(sx * 1.28, -0.38, 1.52), bevel_w=0.06)
    finalize_mesh("BossArmor", bm, m_armor)

    # Twin Dorsal High-Voltage Tesla Pylons + Heavy Riot Arc-Shield (Left) + Shock Halberd (Right)
    bm = bmesh.new()
    for sx in (-1, 1):
        add_cyl(bm, 0.16, 0.22, 1.45, segs=12, loc=(sx * 0.68, 0.68, 2.68), rot_deg=(16, sx * -10, 0))
    # Left electromagnetic tower shield
    add_bevel_box(bm, (0.24, 1.38, 1.88), loc=(-1.42, -0.78, 1.55), rot_deg=(0, 0, -24), bevel_w=0.05)
    # Right Voltaic Shock Halberd shaft
    add_cyl(bm, 0.08, 0.08, 2.45, segs=10, loc=(1.38, -0.95, 1.65), rot_deg=(72, 0, 0))
    finalize_mesh("BossFrame", bm, m_dark)

    # Glowing Cyan Tesla Coil Rings, Shield Rim & Halberd Blade!
    bm = bmesh.new()
    for sx in (-1, 1):
        for zi in range(3):
            add_cyl(bm, 0.34, 0.34, 0.10, segs=14, loc=(sx * 0.72, 0.74 + zi * 0.06, 2.75 + zi * 0.28), rot_deg=(16, sx * -10, 0))
        add_ico(bm, 0.28, subdivs=2, loc=(sx * 0.76, 0.92, 3.55))
    # Halberd glowing arc blade
    add_bevel_box(bm, (0.14, 0.72, 0.52), loc=(1.38, -1.98, 1.98), rot_deg=(-18, 0, 0), bevel_w=0.03)
    # Shield central glowing energy strip
    add_bevel_box(bm, (0.28, 0.32, 1.52), loc=(-1.42, -0.78, 1.55), rot_deg=(0, 0, -24), bevel_w=0.02)
    finalize_mesh("BossGlow", bm, m_arc)

    bm = bmesh.new()
    add_bevel_box(bm, (0.74, 0.18, 0.18), loc=(0, -0.56, 2.86), bevel_w=0.02)
    finalize_mesh("BossVisor", bm, m_gold)

    export_glb(os.path.join(ZR_OUT, "boss_voltaic.glb"))


if __name__ == "__main__":
    build_afps_railgun()
    build_afps_boss_omega()
    build_afps_boss_valkyrie()
    build_afps_boss_inferno()
    build_zr_cryo_beam()
    build_zr_chakram()
    build_zr_boss_juggernaut()
    build_zr_boss_plague()
    build_zr_boss_voltaic()
    print("[blender-sculpt-stage7] ALL 9 STAGE-7 3D GLB ASSETS SCULPTED SUCCESSFULLY!")
