"""Build the nurse figure for /what-it-buys/ and export it for the web.

Run from the repo root:
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python art/build_nurse.py

Writes public/models/nurse.glb (what the site loads), art/nurse.blend (to open and tweak by hand)
and art/nurse-preview.png (a four-figure lineup). Blender's +Z is up and -Y is the figure's front;
the glTF export turns that into three.js's +Y up with the figure facing +Z, towards the camera.

The figure is split into parts so the site can recolour each copy without textures:
  Nurse_scrubs, Nurse_skin, Nurse_hair_*  plain white, tinted per figure with instance colours
  Nurse_trim                               shoes, eyes, blush, stethoscope, badge: fixed vertex colours
Feet stand at the origin; the figure is about 1.7 units tall, matching the old capsule figures.
"""
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
GLB = os.path.join(ROOT, 'public', 'models', 'nurse.glb')
BLEND = os.path.join(ROOT, 'art', 'nurse.blend')
PREVIEW = os.path.join(ROOT, 'art', 'nurse-preview.png')
NO_PREVIEW = '--no-preview' in sys.argv

# ---------- helpers ----------

def M(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    return Matrix.LocRotScale(Vector(loc), Euler([math.radians(a) for a in rot]), Vector(scale))

def sphere(bm, r, loc, scale=(1, 1, 1), u=12, v=8):
    return bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r, matrix=M(loc, (0, 0, 0), scale))['verts']

def cyl(bm, r1, r2, a, b, seg=8, scale_y=1.0):
    """Tapered cylinder from point a to point b."""
    a, b = Vector(a), Vector(b); d = b - a
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    m = Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4() @ Matrix.Diagonal((1, scale_y, 1, 1))
    return bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2,
                                 depth=d.length, matrix=m)['verts']

def box(bm, size, loc):
    return bmesh.ops.create_cube(bm, size=1, matrix=M(loc, (0, 0, 0), size))['verts']

def torus(bm, R, r, loc, rot=(0, 0, 0), seg=10, ring=4, arc=1.0, start=0.0):
    """Open torus arc (fraction `arc` of a full turn, starting at `start` turns)."""
    m = M(loc, rot); verts = []
    for i in range(seg + 1):
        a = 2 * math.pi * (start + arc * i / seg)
        for j in range(ring):
            b = 2 * math.pi * j / ring
            verts.append(bm.verts.new(m @ Vector(((R + r * math.cos(b)) * math.cos(a),
                                                  (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))))
    for i in range(seg):
        for j in range(ring):
            j2 = (j + 1) % ring
            bm.faces.new((verts[i * ring + j], verts[(i + 1) * ring + j], verts[(i + 1) * ring + j2], verts[i * ring + j2]))
    return verts

def faces_of(verts):
    vs = set(verts)
    return [f for f in {f for v in vs for f in v.link_faces} if all(x in vs for x in f.verts)]

HEAD_C = Vector((0, 0, 1.47)); HEAD_R = 0.21

def hair_cap(bm, r=0.225, front=0.06, back=-0.13, off=(0, 0.012, 0.015), u=12, v=8, scale=(1, 1, 1)):
    """A sphere over the head, cut along a line that sits high at the forehead and low at the nape."""
    c = HEAD_C + Vector(off)
    vs = sphere(bm, r, c, scale=scale, u=u, v=v)
    kill = [x for x in vs if (x.co - c).z < (front + back) / 2 + (back - front) / 2 * ((x.co - c).y / r)]
    bmesh.ops.delete(bm, geom=kill, context='VERTS')

def make(name, bm, col, smooth=lambda p: True):
    me = bpy.data.meshes.new(name)
    bm.normal_update(); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth(p)
    ob = bpy.data.objects.new(name, me); col.objects.link(ob)
    return ob

# ---------- fresh scene ----------

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sc = bpy.context.scene
parts = bpy.data.collections.new('NurseParts'); sc.collection.children.link(parts)

# scrubs
bm = bmesh.new()
cyl(bm, 0.215, 0.235, (0, 0, 0.66), (0, 0, 1.2), seg=10, scale_y=0.68)          # top
sphere(bm, 1, (0, 0, 1.19), scale=(0.25, 0.165, 0.08), u=10, v=5)              # shoulders
for s in (-1, 1):
    cyl(bm, 0.092, 0.085, (s * 0.105, 0, 0.1), (s * 0.11, 0, 0.72), seg=7)      # trouser legs
    cyl(bm, 0.082, 0.072, (s * 0.235, 0, 1.17), (s * 0.285, 0, 0.97), seg=7)    # short sleeves
make('Nurse_scrubs', bm, parts, smooth=lambda p: abs(p.normal.z) < 0.7)

# skin
bm = bmesh.new()
sphere(bm, HEAD_R, HEAD_C, scale=(1, 0.95, 1.05), u=12, v=9)
cyl(bm, 0.062, 0.066, (0, 0, 1.18), (0, 0, 1.33), seg=8)                        # neck
for s in (-1, 1):
    cyl(bm, 0.052, 0.046, (s * 0.28, 0, 1.0), (s * 0.31, 0, 0.74), seg=6)       # forearms
    sphere(bm, 0.058, (s * 0.315, 0, 0.70), u=6, v=5)                          # hands
    sphere(bm, 0.04, (s * 0.205, 0.0, 1.47), scale=(0.6, 1, 1), u=6, v=4)      # ears
make('Nurse_skin', bm, parts)

# hair, four styles
bm = bmesh.new(); hair_cap(bm); sphere(bm, 0.105, (0, 0.11, 1.68), u=10, v=7)
make('Nurse_hair_bun', bm, parts)
bm = bmesh.new(); hair_cap(bm, r=0.228, front=0.05, back=-0.06)
make('Nurse_hair_short', bm, parts)
bm = bmesh.new(); hair_cap(bm); sphere(bm, 0.05, (0, 0.2, 1.55), u=6, v=5)
cyl(bm, 0.07, 0.03, (0, 0.21, 1.54), (0.05, 0.26, 1.2), seg=7)
make('Nurse_hair_pony', bm, parts)
bm = bmesh.new(); hair_cap(bm, r=0.29, front=0.085, back=-0.2, off=(0, 0.04, 0.06), u=14, v=10, scale=(1, 0.95, 0.9))
make('Nurse_hair_puff', bm, parts)

# trim, with fixed sRGB vertex colours
NAVY = '#2b3a48'
bm = bmesh.new(); groups = []
def g(verts, hexc, flat=False): groups.append((faces_of(verts), hexc, flat))
for s in (-1, 1):
    g(box(bm, (0.12, 0.19, 0.07), (s * 0.105, -0.03, 0.035)), NAVY, True)                       # shoes
    g(sphere(bm, 0.024, (s * 0.072, -0.188, 1.49), scale=(1, 0.6, 1.35), u=6, v=4), '#1c1714')  # eyes
    g(sphere(bm, 0.03, (s * 0.118, -0.165, 1.43), scale=(1, 0.35, 0.6), u=6, v=3), '#f19a9a')   # blush
g(torus(bm, 0.118, 0.017, (0, 0, 1.285), rot=(14, 0, 0), seg=12, ring=4, arc=0.72, start=0.64), NAVY)  # stethoscope
g(cyl(bm, 0.015, 0.015, (0.07, -0.112, 1.265), (0.07, -0.178, 0.99), seg=5), NAVY)
g(cyl(bm, 0.015, 0.015, (-0.07, -0.112, 1.265), (-0.05, -0.176, 1.03), seg=5), NAVY)
g(cyl(bm, 0.036, 0.036, (0.07, -0.163, 0.975), (0.07, -0.195, 0.975), seg=8), '#d7dee0', True)  # chest piece
g(box(bm, (0.075, 0.012, 0.1), (-0.13, -0.165, 1.05)), '#fbfbfb', True)                           # ID badge
g(box(bm, (0.075, 0.014, 0.022), (-0.13, -0.166, 1.085)), '#c5222b', True)
bm.faces.index_update()
look = {f.index: (h, flat) for fs, h, flat in groups for f in fs}
trim = make('Nurse_trim', bm, parts)
attr = trim.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
trim.data.color_attributes.active_color = attr
for p in trim.data.polygons:
    h, flat = look[p.index]; p.use_smooth = not flat
    rgb = tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
    for li in p.loop_indices: attr.data[li].color_srgb = (*rgb, 1)

tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts.objects}
print('NURSE_TRIS', tris)

# ---------- export ----------

os.makedirs(os.path.dirname(GLB), exist_ok=True)
bpy.ops.object.select_all(action='DESELECT')
for o in parts.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_materials='NONE',
                          export_vertex_color='ACTIVE', export_normals=True, export_texcoords=False,
                          export_apply=True, export_yup=True, export_cameras=False, export_lights=False)
print('NURSE_GLB', GLB, os.path.getsize(GLB))

# ---------- preview lineup and .blend ----------

def srgb_to_linear(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)

def material(name, hexc=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.8
    if hexc: bsdf.inputs['Base Color'].default_value = (*srgb_to_linear(hexc), 1)
    else:
        vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
        m.node_tree.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    return m

preview = bpy.data.collections.new('NursePreview'); sc.collection.children.link(preview)
trim_mat = material('trim')
LOOKS = [('bun', '#0a8a84', '#c68642', '#2a1a12'), ('short', '#2c4a8a', '#f1c9a5', '#6b4226'),
         ('pony', '#7a2a4a', '#8d5524', '#1a1210'), ('puff', '#0a8a84', '#5c3a1e', '#15100d')]
for i, (hair, scrub, skin, hcol) in enumerate(LOOKS):
    for part, hexc in (('scrubs', scrub), ('skin', skin), ('hair_' + hair, hcol), ('trim', None)):
        src = bpy.data.objects['Nurse_' + part]
        o = bpy.data.objects.new(f'preview{i}_{part}', src.data); preview.objects.link(o)
        o.location.x = (i - 1.5) * 0.85
        if not o.data.materials: o.data.materials.append(None)
        o.material_slots[0].link = 'OBJECT'
        o.material_slots[0].material = trim_mat if hexc is None else material(f'preview{i}_{part}', hexc)
parts.hide_render = True

cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); sc.collection.objects.link(cam)
cam.data.lens = 50; cam.location = (2.6, -5.6, 1.9)
cam.rotation_euler = (Vector((0.2, 0, 0.88)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.camera = cam
sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 3.5; sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(30))
sc.world = sc.world or bpy.data.worlds.new('World'); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes['Background']
bg.inputs[0].default_value = (0.79, 0.9, 0.88, 1); bg.inputs[1].default_value = 0.9
sc.view_settings.view_transform = 'Standard'
sc.render.engine = 'BLENDER_EEVEE'
sc.render.resolution_x, sc.render.resolution_y = 1200, 700
sc.render.filepath = PREVIEW
if not NO_PREVIEW:
    bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print('NURSE_DONE')
