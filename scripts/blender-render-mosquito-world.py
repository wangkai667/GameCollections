"""
Blender 4.2 1:1 3D Cel-Shaded + Freestyle Comic Ink-Outlined World & Hands Renderer
for 《深夜拍蚊子》 (00:13–00:14 @lifemademe)!

Renders:
  1. room_study.jpg  (1280x720) — Exact 00:13 warm amber bedroom/study: floating shelf + colorful tilted books + window + moon + potted cactus!
  2. room_dining.jpg (1280x720) — Exact 00:14 dark indigo dining room: wooden table + blue table runner + 4 chairs + striped hanging lamp + kitchen doorway + acoustic guitar + wall switch!
  3. hands_open.png / hands_mid.png / hands_clap.png (960x540 RGBA) — Exact 3D cel-shaded cartoon hands with white pajama cuffs & black wristwatch on left wrist!
  4. book_idle.png / book_slam.png (512x512 RGBA) — 3D cel-shaded thick hardcover book!
  5. zapper_idle.png / zapper_slam.png (512x512 RGBA) — 3D cel-shaded electric mosquito racket!
"""
import os
import math
import bpy
from mathutils import Vector

OUT_DIR = os.path.abspath("projects/sb-mosquito-slap/assets/textures")
os.makedirs(OUT_DIR, exist_ok=True)

def reset_scene(res_x, res_y, transparent=False, outline=2.4):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    scene.render.film_transparent = transparent
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.0
    if transparent:
        scene.render.image_settings.file_format = "PNG"
        scene.render.image_settings.color_mode = "RGBA"
    else:
        scene.render.image_settings.file_format = "JPEG"
        scene.render.image_settings.quality = 88

    # Freestyle bold black comic outlines matching @lifemademe 00:13-00:14!
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = "ABSOLUTE"
    scene.render.line_thickness = outline
    vl = scene.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(122)
    ls = fs.linesets.new("ComicInk")
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.select_contour = True
    ls.linestyle.color = (0.06, 0.05, 0.07)
    ls.linestyle.thickness = outline
    return scene

def make_toon_mat(name, base_hex, shadow_hex=None, emit_strength=0.0):
    def h2c(hx):
        hx = hx.lstrip("#")
        return (int(hx[0:2], 16) / 255.0, int(hx[2:4], 16) / 255.0, int(hx[4:6], 16) / 255.0, 1.0)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bc = h2c(base_hex)
    if emit_strength > 0:
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = bc
        em.inputs["Strength"].default_value = emit_strength
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        return mat
    sc = h2c(shadow_hex) if shadow_hex else (bc[0] * 0.62, bc[1] * 0.58, bc[2] * 0.68, 1.0)
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = sc
    ramp.color_ramp.elements[1].position = 0.28
    ramp.color_ramp.elements[1].color = bc
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    nt.links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat

def add_box(name, loc, scale, rot_deg=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    if mat:
        o.data.materials.append(mat)
    return o

def add_cyl(name, loc, r, h, rot_deg=(0, 0, 0), mat=None, verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    if mat:
        o.data.materials.append(mat)
    return o

def add_sphere(name, loc, r, scale=(1, 1, 1), mat=None, segs=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=14, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    if mat:
        o.data.materials.append(mat)
    return o

def add_point_light(name, loc, energy, color):
    ld = bpy.data.lights.new(name, type="POINT")
    ld.energy = energy
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    bpy.context.scene.collection.objects.link(lo)
    lo.location = loc
    return lo

def set_camera(loc, target, lens=28.0):
    cd = bpy.data.cameras.new("Cam")
    cd.lens = lens
    co = bpy.data.objects.new("Cam", cd)
    bpy.context.scene.collection.objects.link(co)
    co.location = Vector(loc)
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = co
    return co

# ==================== 1. Exact 00:13 Warm Study Room ====================
def render_study_room():
    scene = reset_scene(1280, 720, transparent=False, outline=2.6)
    world = bpy.data.worlds.new("NightStudyWorld")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.04, 0.05, 0.11, 1.0)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.25

    m_wall = make_toon_mat("WallWarm", "#8C5429", "#5C351B")
    m_wall_side = make_toon_mat("WallSide", "#6F4322", "#3D2414")
    m_floor = make_toon_mat("Floor", "#5A3923", "#362115")
    m_wood = make_toon_mat("WoodShelf", "#B6723A", "#7A4820")
    m_frame = make_toon_mat("WinFrame", "#3F2A1E", "#241710")
    m_sky = make_toon_mat("NightSky", "#162038", emit_strength=1.0)
    m_moon = make_toon_mat("Moon", "#FEF3C7", emit_strength=1.4)
    m_pot = make_toon_mat("Pot", "#C2410C", "#7C2D12")
    m_cactus = make_toon_mat("Cactus", "#22C55E", "#15803D")

    # Room shell
    add_box("BackWall", (0, 3.2, 1.8), (11, 0.2, 5.2), mat=m_wall)
    add_box("LeftWall", (-4.8, 0.0, 1.8), (0.2, 8.0, 5.2), mat=m_wall_side)
    add_box("Floor", (0, 0, -0.7), (12, 8, 0.2), mat=m_floor)
    add_box("Baseboard", (0, 3.08, -0.48), (11, 0.08, 0.28), mat=m_frame)

    # Floating Bookshelf on Left-Center (exact 00:13!)
    add_box("Shelf", (-1.55, 2.82, 1.55), (2.7, 0.55, 0.14), mat=m_wood)
    book_specs = [
        (-2.55, 1.98, 0.22, 0.72, 0, "#2D6A4F"),
        (-2.28, 1.94, 0.18, 0.64, 0, "#F59E0B"),
        (-2.02, 2.02, 0.24, 0.80, 0, "#DC2626"),
        (-1.72, 1.92, 0.19, 0.60, 0, "#F1F5F9"),
        (-1.44, 1.96, 0.22, 0.68, 0, "#2563EB"),
        (-1.05, 1.94, 0.20, 0.68, -22, "#EA580C"),
    ]
    for i, (bx, bz, bw, bh, rot, col) in enumerate(book_specs):
        add_box(f"Book{i}", (bx, 2.84, bz), (bw, 0.42, bh), rot_deg=(0, rot, 0), mat=make_toon_mat(f"BM{i}", col))

    # Desk + Warm Glowing Study Lamp beneath bookshelf
    add_box("DeskTop", (-1.6, 2.55, 0.25), (3.1, 1.0, 0.12), mat=m_wood)
    add_cyl("LampBase", (-2.65, 2.55, 0.35), 0.16, 0.08, mat=m_frame)
    add_cyl("LampStem", (-2.65, 2.55, 0.68), 0.04, 0.65, mat=m_frame)
    add_cyl("LampShade", (-2.65, 2.55, 1.05), 0.28, 0.32, mat=make_toon_mat("Shade", "#FEF08A", emit_strength=1.5))

    # Large Night Window on Right (exact 00:13 window with midnight sky, silhouettes & cute cactus!)
    add_box("NightSkyBackdrop", (2.0, 3.06, 1.7), (2.68, 0.04, 2.42), mat=m_sky)
    add_sphere("Moon", (2.82, 3.01, 2.46), 0.24, mat=m_moon)
    add_box("OutHouse1", (1.28, 3.02, 1.04), (0.76, 0.04, 0.92), mat=make_toon_mat("OH1", "#1E293B", emit_strength=0.95))
    add_box("OutHouse2", (2.42, 3.02, 0.94), (0.98, 0.04, 0.72), mat=make_toon_mat("OH2", "#0F172A", emit_strength=0.95))
    # Window Frame & Mullions
    add_box("WinTop", (2.0, 2.94, 2.92), (2.85, 0.22, 0.18), mat=m_frame)
    add_box("WinBot", (2.0, 2.86, 0.48), (2.95, 0.56, 0.16), mat=m_wood)
    add_box("WinL", (0.62, 2.94, 1.7), (0.18, 0.22, 2.55), mat=m_frame)
    add_box("WinR", (3.38, 2.94, 1.7), (0.18, 0.22, 2.55), mat=m_frame)
    add_box("WinMidV", (2.0, 2.96, 1.7), (0.10, 0.14, 2.4), mat=m_frame)
    add_box("WinMidH", (2.0, 2.96, 1.72), (2.68, 0.14, 0.10), mat=m_frame)

    # Adorable 3D Potted Cactus on Windowsill (exact 00:13 right corner!)
    add_cyl("CactusPot", (1.18, 2.75, 0.72), 0.22, 0.34, mat=m_pot)
    add_cyl("CactusBody", (1.18, 2.75, 1.15), 0.14, 0.62, mat=m_cactus)
    add_sphere("CactusTop", (1.18, 2.75, 1.46), 0.14, mat=m_cactus)
    add_cyl("CactusArmL", (0.98, 2.75, 1.16), 0.08, 0.28, rot_deg=(0, 35, 0), mat=m_cactus)
    add_cyl("CactusArmR", (1.38, 2.75, 1.24), 0.08, 0.26, rot_deg=(0, -35, 0), mat=m_cactus)

    add_point_light("WarmDesk", (-2.2, 1.8, 1.4), 260, (1.0, 0.72, 0.38))
    add_point_light("FillRoom", (0.8, 0.2, 2.2), 130, (0.95, 0.76, 0.55))

    set_camera((0.0, -2.55, 1.45), (0.05, 3.0, 1.38), lens=26.0)
    scene.render.filepath = os.path.join(OUT_DIR, "room_study.jpg")
    bpy.ops.render.render(write_still=True)
    print("[mosquito-3d] Rendered room_study.jpg")

# ==================== 2. Exact 00:14 Indigo Dining Room & Kitchen ====================
def render_dining_room():
    scene = reset_scene(1280, 720, transparent=False, outline=2.6)
    world = bpy.data.worlds.new("NightDiningWorld")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.04, 0.06, 0.14, 1.0)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.22

    m_wall = make_toon_mat("IndigoWall", "#2B3258", "#181C36")
    m_kitchen = make_toon_mat("KitchenWall", "#23494A", "#13292B")
    m_floor = make_toon_mat("DarkFloor", "#3C2D2A", "#221918")
    m_table = make_toon_mat("WoodTable", "#5E3C2C", "#362118")
    m_runner = make_toon_mat("BlueRunner", "#2563EB", "#1D4ED8")
    m_door = make_toon_mat("DoorFrame", "#CBD5E1", "#64748B")
    m_lamp = make_toon_mat("Pendant", "#E2E8F0", "#94A3B8")
    m_guitar = make_toon_mat("Guitar", "#D97706", "#92400E")
    m_switch = make_toon_mat("Switch", "#F8FAFC", "#CBD5E1")

    # Room architecture
    add_box("Floor", (0, 1.5, -0.7), (12, 12, 0.2), mat=m_floor)
    add_box("BackWallL", (-3.1, 4.0, 1.8), (3.8, 0.25, 5.2), mat=m_wall)
    add_box("BackWallR", (3.1, 4.0, 1.8), (3.8, 0.25, 5.2), mat=m_wall)
    add_box("BackWallTop", (0, 4.0, 3.6), (2.6, 0.25, 1.8), mat=m_wall)
    add_box("LeftWall", (-4.8, 1.0, 1.8), (0.25, 9.0, 5.2), mat=m_wall)
    add_box("RightWall", (4.8, 1.0, 1.8), (0.25, 9.0, 5.2), mat=m_wall)

    # Recessed Dim Kitchen behind doorway (exact 00:14 center!)
    add_box("KitchenBack", (0, 6.4, 1.8), (3.4, 0.2, 4.8), mat=m_kitchen)
    add_box("KitchenCounter", (0, 5.9, 0.05), (3.0, 0.8, 1.3), mat=make_toon_mat("KCab", "#2F5E5B", "#1B3B3A"))
    add_box("KitchenUpperL", (-0.85, 6.05, 2.05), (1.1, 0.5, 0.9), mat=make_toon_mat("KUp1", "#2A5452", "#183332"))
    add_box("KitchenUpperR", (0.85, 6.05, 2.05), (1.1, 0.5, 0.9), mat=make_toon_mat("KUp2", "#2A5452", "#183332"))

    # Striped Round Pendant Lamp hanging centered over table (00:14!)
    add_cyl("LampCord", (0, 1.8, 3.3), 0.025, 1.4, mat=make_toon_mat("Cord", "#14110F"))
    add_sphere("PendantOrb", (0, 1.8, 2.58), 0.42, scale=(1.15, 1.15, 0.85), mat=m_lamp)
    add_cyl("PendantGlow", (0, 1.8, 2.26), 0.16, 0.06, mat=make_toon_mat("GlowBulb", "#FEF9C3", emit_strength=2.2))

    # Dining Table with Royal-Blue Runner & 4 Chairs (00:14!)
    add_box("TableTop", (0, 1.9, 0.28), (1.95, 2.55, 0.12), mat=m_table)
    add_box("BlueCloth", (0, 1.9, 0.35), (0.62, 2.62, 0.02), mat=m_runner)
    for lx in (-0.82, 0.82):
        for ly in (0.78, 3.02):
            add_box(f"Leg_{lx}_{ly}", (lx, ly, -0.2), (0.10, 0.10, 0.96), mat=m_table)
    for sx in (-1.28, 1.28):
        for sy in (1.28, 2.48):
            add_box(f"Seat_{sx}_{sy}", (sx, sy, -0.04), (0.56, 0.56, 0.09), mat=m_table)
            add_box(f"Back_{sx}_{sy}", (sx + (0.24 if sx > 0 else -0.24), sy, 0.42), (0.09, 0.54, 0.92), mat=m_table)

    # Acoustic Guitar leaning against left wall (00:14!)
    add_sphere("GuitarBodyLo", (-2.65, 3.55, 0.12), 0.34, scale=(1.0, 0.45, 1.1), mat=m_guitar)
    add_sphere("GuitarBodyHi", (-2.65, 3.55, 0.52), 0.24, scale=(1.0, 0.45, 1.0), mat=m_guitar)
    add_box("GuitarNeck", (-2.65, 3.55, 1.12), (0.10, 0.08, 0.95), mat=m_table)

    # White Right Doorway & Light Switch on Right Wall (00:14!)
    add_box("RightDoor", (2.65, 3.88, 1.15), (1.25, 0.12, 3.4), mat=m_door)
    add_box("LightSwitchPlate", (4.65, 1.5, 1.18), (0.06, 0.18, 0.28), mat=m_switch)

    add_point_light("DiningLamp", (0, 1.8, 2.05), 240, (0.98, 0.92, 0.78))
    add_point_light("KitchenAmbient", (0, 5.4, 1.9), 90, (0.45, 0.85, 0.82))
    add_point_light("RoomCoolFill", (-1.5, -1.2, 2.0), 85, (0.48, 0.58, 0.95))

    set_camera((0.0, -2.8, 1.48), (0.0, 2.8, 1.15), lens=26.0)
    scene.render.filepath = os.path.join(OUT_DIR, "room_dining.jpg")
    bpy.ops.render.render(write_still=True)
    print("[mosquito-3d] Rendered room_dining.jpg")

# ==================== 3. Exact 00:13–00:14 3D Cel-Shaded Pajama Hands + Watch ====================
def render_hands_frames():
    poses = [
        ("hands_open.png", 1.55, 0.0, 14),   # 00:14 spread open framing center!
        ("hands_mid.png", 0.72, 0.18, 5),    # mid-clap
        ("hands_clap.png", 0.09, 0.36, -6),  # 00:13 slammed shut clap!
    ]
    for fname, spread, lift, yaw in poses:
        scene = reset_scene(960, 540, transparent=True, outline=3.2)
        world = bpy.data.worlds.new("HandWorld")
        scene.world = world
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs[0].default_value = (0.7, 0.7, 0.78, 1.0)
        world.node_tree.nodes["Background"].inputs[1].default_value = 0.6

        m_skin = make_toon_mat("Skin", "#E2AB7D", "#B87E52")
        m_cuff = make_toon_mat("Pajama", "#F1F5F9", "#CBD5E1")
        m_watch = make_toon_mat("Watch", "#1E293B", "#090D16")
        m_watch_face = make_toon_mat("WatchFace", "#38BDF8", emit_strength=1.2)

        for side in (-1, 1):
            pivot = bpy.data.objects.new(f"HandPivot_{side}", None)
            scene.collection.objects.link(pivot)
            pivot.location = (side * spread, 0.0, -0.55 + lift)
            pivot.rotation_euler = (math.radians(-18 + lift * 20), math.radians(side * (24 - lift * 45)), math.radians(side * yaw))

            # Pajama forearm sleeve
            arm = add_cyl(f"Arm_{side}", (side * 0.95, -0.55, -0.55), 0.34, 1.85, rot_deg=(65, 0, side * -38), mat=m_cuff)
            arm.parent = pivot
            # Wrist watch on LEFT wrist (exact 00:14 detail!)
            if side == -1:
                band = add_cyl("WatchBand", (-0.36, -0.14, -0.18), 0.25, 0.18, rot_deg=(65, 0, 38), mat=m_watch)
                band.parent = pivot
                face = add_box("WatchFace", (-0.34, -0.05, -0.02), (0.18, 0.14, 0.06), rot_deg=(20, -15, 18), mat=m_watch_face)
                face.parent = pivot

            # Palm & curled 3D cartoon fingers
            palm = add_box(f"Palm_{side}", (0.0, 0.08, 0.06), (0.34, 0.56, 0.58), mat=m_skin)
            palm.parent = pivot
            for fi in range(4):
                fz = -0.14 + fi * 0.115
                fing = add_cyl(f"F_{side}_{fi}", (0.0, 0.44, 0.10 + fz), 0.068, 0.42, rot_deg=(88, 0, 0), mat=m_skin, verts=14)
                fing.parent = pivot
            thumb = add_cyl(f"Thumb_{side}", (-side * 0.05, 0.22, 0.36), 0.075, 0.34, rot_deg=(58, side * -22, 0), mat=m_skin, verts=14)
            thumb.parent = pivot

        add_point_light("HandKey", (0.0, -2.5, 2.5), 240, (1.0, 0.92, 0.80))
        set_camera((0.0, -4.4, 0.25), (0.0, 0.3, -0.12), lens=32.0)
        scene.render.filepath = os.path.join(OUT_DIR, fname)
        bpy.ops.render.render(write_still=True)
        print(f"[mosquito-3d] Rendered {fname}")

# ==================== 4. 3D Cel-Shaded Book & Electric Zapper ====================
def render_weapons():
    # Hardcover Book (idle & slam)
    for fname, rot in [("book_idle.png", (18, -22, 16)), ("book_slam.png", (4, -6, 3))]:
        scene = reset_scene(512, 512, transparent=True, outline=3.2)
        world = bpy.data.worlds.new("W")
        scene.world = world
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs[1].default_value = 0.55

        m_cover = make_toon_mat("Cover", "#1E3A8A", "#172554")
        m_pages = make_toon_mat("Pages", "#FEF3C7", "#E5D5A8")
        m_gold = make_toon_mat("GoldTrim", "#FACC15", "#B45309")

        p = bpy.data.objects.new("BookP", None)
        scene.collection.objects.link(p)
        p.rotation_euler = tuple(math.radians(a) for a in rot)

        b1 = add_box("CoverF", (0, -0.22, 0), (1.35, 0.08, 1.75), mat=m_cover)
        b2 = add_box("CoverB", (0, 0.22, 0), (1.35, 0.08, 1.75), mat=m_cover)
        b3 = add_box("Spine", (-0.66, 0, 0), (0.12, 0.52, 1.78), mat=m_cover)
        b4 = add_box("Pages", (0.04, 0, 0), (1.24, 0.38, 1.66), mat=m_pages)
        b5 = add_box("Emblem", (0.05, -0.27, 0.15), (0.76, 0.04, 0.42), mat=m_gold)
        for o in (b1, b2, b3, b4, b5):
            o.parent = p

        add_point_light("L", (-1.8, -3.2, 2.2), 260, (1.0, 0.94, 0.85))
        set_camera((0.0, -4.6, 0.15), (0, 0, 0), lens=42.0)
        scene.render.filepath = os.path.join(OUT_DIR, fname)
        bpy.ops.render.render(write_still=True)
        print(f"[mosquito-3d] Rendered {fname}")

    # Electric Zapper Racket
    for fname, rot in [("zapper_idle.png", (16, 18, -14)), ("zapper_slam.png", (2, 4, -2))]:
        scene = reset_scene(512, 512, transparent=True, outline=3.0)
        world = bpy.data.worlds.new("W2")
        scene.world = world
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs[1].default_value = 0.55

        m_handle = make_toon_mat("Handle", "#FACC15", "#CA8A04")
        m_rim = make_toon_mat("Rim", "#0284C7", "#075985")
        m_grid = make_toon_mat("Grid", "#38BDF8", emit_strength=1.4)

        p = bpy.data.objects.new("ZapP", None)
        scene.collection.objects.link(p)
        p.rotation_euler = tuple(math.radians(a) for a in rot)

        h1 = add_cyl("Handle", (0, 0, -1.05), 0.14, 1.15, mat=m_handle)
        h1.parent = p
        bpy.ops.mesh.primitive_torus_add(major_radius=0.78, minor_radius=0.10, location=(0, 0, 0.32), rotation=(math.radians(90), 0, 0))
        rim = bpy.context.active_object
        rim.data.materials.append(m_rim)
        rim.parent = p
        for gx in (-0.45, -0.22, 0, 0.22, 0.45):
            w = add_box(f"W_{gx}", (gx, 0, 0.32), (0.03, 0.03, 1.35), mat=m_grid)
            w.parent = p
        for gz in (-0.15, 0.10, 0.35, 0.60, 0.85):
            w = add_box(f"H_{gz}", (0, 0, gz), (1.32, 0.03, 0.03), mat=m_grid)
            w.parent = p

        add_point_light("L2", (-1.5, -3.5, 2.2), 260, (0.9, 0.96, 1.0))
        set_camera((0.0, -5.2, 0.1), (0, 0, 0), lens=44.0)
        scene.render.filepath = os.path.join(OUT_DIR, fname)
        bpy.ops.render.render(write_still=True)
        print(f"[mosquito-3d] Rendered {fname}")

render_study_room()
render_dining_room()
render_weapons()
print("[mosquito-3d] All 3D toon rooms & weapons complete!")
