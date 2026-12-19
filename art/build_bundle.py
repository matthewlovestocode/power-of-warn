"""Build the $100,000 cash bundle for /what-it-buys/ and export it for the web.

Run from the repo root:
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python art/build_bundle.py

Writes public/models/bundle.glb (what the site loads), art/bundle.blend and art/bundle-preview.png.
The bundle is the same size as the old brick: 1.5 wide, 0.36 tall, 0.8 deep, centred on the origin.

Two parts:
  Bundle_bills  grey shading only (vertex colours); the site multiplies it by green, or gold for the CEO's
                bonus, so the colour can still fade from one to the other
  Bundle_band   the paper strap, fixed cream
"""
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
GLB = os.path.join(ROOT, 'public', 'models', 'bundle.glb')
BLEND = os.path.join(ROOT, 'art', 'bundle.blend')
PREVIEW = os.path.join(ROOT, 'art', 'bundle-preview.png')
NO_PREVIEW = '--no-preview' in sys.argv

W, D, H = 1.5, 0.8, 0.36

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sc = bpy.context.scene
parts = bpy.data.collections.new('BundleParts'); sc.collection.children.link(parts)

def finish(name, bm, shade_of):
    """Turn a bmesh into an object, colouring each face with shade_of(face): a grey level or an RGB tuple (sRGB)."""
    bm.normal_update(); bm.faces.index_update()
    shades = [shade_of(f) for f in bm.faces]
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); me.color_attributes.active_color = attr
    for p in me.polygons:
        v = shades[p.index]; c = v if isinstance(v, tuple) else (v, v, v)
        for li in p.loop_indices: attr.data[li].color_srgb = (*c, 1)
    ob = bpy.data.objects.new(name, me); parts.objects.link(ob)
    return ob

# ---- bills: bevelled block, printed panels with two medallions top and bottom, page lines round the sides ----
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((W, D, H, 1)))
bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.035, segments=1, affect='EDGES', profile=0.5)
tag = {}
def face(pts, shade, flip=False):
    vs = [bm.verts.new(p) for p in pts]
    f = bm.faces.new(vs[::-1] if flip else vs); tag[f] = shade
for s in (1, -1):
    z = s * (H / 2 + 0.003)
    face([(-0.6, -0.27, z), (0.6, -0.27, z), (0.6, 0.27, z), (-0.6, 0.27, z)], 0.66, flip=s < 0)    # printed panel
    z = s * (H / 2 + 0.006)
    for x in (-0.38, 0.38):                                                                          # medallions
        face([(x + 0.13 * math.cos(a), 0.1 * math.sin(a), z) for a in (2 * math.pi * i / 8 for i in range(8))], 0.74, flip=s < 0)
for zl in (-0.075, 0.0, 0.075):                                                                      # page lines
    h = 0.008
    for s in (1, -1):
        y = s * (D / 2 + 0.002)
        face([(-W / 2 + 0.05, y, zl - h), (W / 2 - 0.05, y, zl - h), (W / 2 - 0.05, y, zl + h), (-W / 2 + 0.05, y, zl + h)], 0.72, flip=s > 0)
        x = s * (W / 2 + 0.002)
        face([(x, -D / 2 + 0.05, zl - h), (x, D / 2 - 0.05, zl - h), (x, D / 2 - 0.05, zl + h), (x, -D / 2 + 0.05, zl + h)], 0.72, flip=s < 0)
def bill_shade(f):
    if f in tag: return tag[f]
    n = f.normal
    if abs(n.z) > 0.95: return 0.84                                         # top and bottom bills
    if abs(n.z) < 0.05 and (abs(n.x) > 0.95 or abs(n.y) > 0.95): return 1.0  # paper edges, palest
    return 0.92                                                             # bevels
finish('Bundle_bills', bm, bill_shade)

# ---- band ----
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((0.3, D + 0.024, H + 0.024, 1)))
finish('Bundle_band', bm, lambda f: (0.93, 0.86, 0.68) if abs(f.normal.x) < 0.5 else (0.85, 0.78, 0.6))

for o in parts.objects:
    for p in o.data.polygons: p.use_smooth = False
print('BUNDLE_TRIS', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts.objects})

# ---- export ----
os.makedirs(os.path.dirname(GLB), exist_ok=True)
bpy.ops.object.select_all(action='DESELECT')
for o in parts.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_materials='NONE',
                          export_vertex_color='ACTIVE', export_normals=True, export_texcoords=False,
                          export_apply=True, export_yup=True, export_cameras=False, export_lights=False)
print('BUNDLE_GLB', GLB, os.path.getsize(GLB))

# ---- preview pile and .blend ----
def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)

def material(name, tint=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.85
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    if tint:
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0; mix.inputs[6].default_value = (*lin(tint), 1)
        nt.links.new(vc.outputs['Color'], mix.inputs[7]); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    else:
        nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])
    return m

preview = bpy.data.collections.new('BundlePreview'); sc.collection.children.link(preview)
green, gold, cream = material('bills_green', '#6dbb74'), material('bills_gold', '#f2b233'), material('band')
bills, band = bpy.data.objects['Bundle_bills'].data, bpy.data.objects['Bundle_band'].data
def put(x, y, z, m, rz=0):
    for me, mm in ((bills, m), (band, cream)):
        o = bpy.data.objects.new('preview', me); preview.objects.link(o)
        o.location = (x, y, z); o.rotation_euler.z = rz
        if not o.data.materials: o.data.materials.append(None)
        o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = mm
for layer in range(3):
    for c in range(5):
        for r in range(3):
            put((c - 2) * 1.6, (r - 1) * 0.9, 0.18 + layer * 0.42 + (0.9 if layer == 2 else 0), gold if layer == 2 else green)
put(4.8, -1.6, 0.18, green, 0.4)
parts.hide_render = True

cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); sc.collection.objects.link(cam)
cam.location = (8.5, -9.5, 5.2); cam.data.lens = 45
cam.rotation_euler = (Vector((0.8, 0, 0.8)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.camera = cam
sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 3.5; sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(30))
sc.world = sc.world or bpy.data.worlds.new('World'); sc.world.use_nodes = True
sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.79, 0.9, 0.88, 1)
sc.view_settings.view_transform = 'Standard'
sc.render.engine = 'BLENDER_EEVEE'
sc.render.resolution_x, sc.render.resolution_y = 900, 530
sc.render.filepath = PREVIEW
if not NO_PREVIEW:
    bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print('BUNDLE_DONE')
