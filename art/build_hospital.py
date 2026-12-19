"""Build the hospital for /what-it-buys/ and export it for the web.

Run from the repo root:
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python art/build_hospital.py

Writes public/models/hospital.glb (what the site loads), art/hospital.blend and art/hospital-preview.png.
Blender's +Z is up and -Y is the front; the glTF export turns that into three.js's +Y up, facing +Z.
About 26 units wide including the forecourt and 14 tall, standing on the origin, like the old box hospital.

Two meshes:
  Hospital      everything, with fixed sRGB vertex colours
  Hospital_ink  an inside-out copy pushed out a little: drawn in ink, it gives the cartoon outline
The same build() runs inside a live Blender session (for previews) without touching other scenes.
"""
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')) if '__file__' in globals() else os.getcwd()
GLB = os.path.join(ROOT, 'public', 'models', 'hospital.glb')
BLEND = os.path.join(ROOT, 'art', 'hospital.blend')
PREVIEW = os.path.join(ROOT, 'art', 'hospital-preview.png')
INK = 0.07  # outline thickness, in model units

COL = {
    'wall': '#f4f7f6', 'wing': '#e6edef', 'trim': '#cfd9dc', 'roof': '#b9c5ca', 'glass': '#3fb6c9',
    'glass_dark': '#24788a', 'teal': '#0a8a84', 'red': '#c5222b', 'white': '#ffffff', 'door': '#8fa3ad',
    'plaza': '#dfe6e4', 'road': '#b7c2c4', 'hedge': '#5fa86a', 'leaf': '#4f9a5c', 'trunk': '#8a5a3b',
    'tyre': '#2b3a48', 'stripe': '#c5222b',
}

def srgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))


class Builder:
    """Collects boxes and other primitives into one bmesh, remembering a colour and an ink flag per face."""
    def __init__(self):
        self.bm = bmesh.new(); self.color = {}; self.inked = []   # inked: lists of verts to outline

    def _tag(self, verts, col, ink):
        vs = set(verts)
        for f in {f for v in vs for f in v.link_faces}:
            if all(x in vs for x in f.verts): self.color[f] = col
        if ink: self.inked.append(list(verts))
        return verts

    def box(self, x0, x1, y0, y1, z0, z1, col, ink=True):
        m = Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1))
        return self._tag(bmesh.ops.create_cube(self.bm, size=1, matrix=m)['verts'], col, ink)

    def cyl(self, x, y, z0, z1, r, col, seg=8, ink=True):
        m = Matrix.Translation((x, y, (z0 + z1) / 2))
        vs = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=z1 - z0, matrix=m)['verts']
        return self._tag(vs, col, ink)

    def wheel(self, x, y, r, width, col):
        """A wheel on an axle along X, resting on the ground."""
        m = Matrix.Translation((x, y, r)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        vs = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=10, radius1=r, radius2=r, depth=width, matrix=m)['verts']
        return self._tag(vs, col, True)

    def ball(self, x, y, z, r, col, sz=1.0, ink=True):
        vs = bmesh.ops.create_icosphere(self.bm, subdivisions=1, radius=r, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, sz, 1)))['verts']
        return self._tag(vs, col, ink)

    def mesh_from_object(self, ob, col, dg):
        """Pull in an evaluated object's mesh (used for the sign's lettering)."""
        me = ob.evaluated_get(dg).to_mesh()
        me.transform(ob.matrix_world)
        n0 = len(self.bm.verts)
        self.bm.from_mesh(me)
        self.bm.verts.ensure_lookup_table()
        ob.evaluated_get(dg).to_mesh_clear()
        return self._tag(self.bm.verts[n0:], col, False)


def hospital(B, letters, dg):
    W, D = 6, 4            # main block half-width / half-depth
    TOP = 13
    WING_X, WING_D, WING_H = 11, 3.5, 7

    # forecourt and drive
    B.box(-13.5, 13.5, -11, 5, -0.12, 0.0, COL['plaza'], ink=False)
    B.box(5.2, 11.8, -11, -3.5, -0.1, 0.02, COL['road'], ink=False)

    # main block, wings, parapets, rooftop plant
    B.box(-W, W, -D, D, 0, TOP, COL['wall'])
    B.box(-W - 0.25, W + 0.25, -D - 0.25, D + 0.25, TOP, TOP + 0.45, COL['trim'])
    for s in (-1, 1):
        x0, x1 = sorted((s * W, s * WING_X))
        B.box(x0, x1, -WING_D, WING_D, 0, WING_H, COL['wing'])
        B.box(x0 - (0.25 if s < 0 else 0), x1 + (0.25 if s > 0 else 0), -WING_D - 0.25, WING_D + 0.25, WING_H, WING_H + 0.4, COL['trim'])
    B.box(-4.5, -1.5, -1.5, 2.5, TOP + 0.45, TOP + 1.6, COL['roof'])
    B.box(2.2, 4.6, -0.5, 2.8, TOP + 0.45, TOP + 1.2, COL['roof'])

    # centre bay: a glass curtain wall standing proud of the front, with floor bands
    BX, BY = 2.6, -D - 0.7
    B.box(-BX, BX, BY, -D, 0, TOP + 0.7, COL['wall'])
    B.box(-BX + 0.35, BX - 0.35, BY - 0.06, BY, 3.7, 10.3, COL['glass'])
    for z in (5.3, 7.4, 9.5):
        B.box(-BX + 0.35, BX - 0.35, BY - 0.14, BY, z - 0.12, z + 0.12, COL['white'], ink=False)
    for x in (-0.85, 0.85):
        B.box(x - 0.08, x + 0.08, BY - 0.14, BY, 3.7, 10.3, COL['white'], ink=False)

    # red cross on a white panel at the top of the bay
    B.box(-1.3, 1.3, BY - 0.12, BY, 10.75, 13.35, COL['white'])
    B.box(-1.05, 1.05, BY - 0.22, BY - 0.1, 11.7, 12.4, COL['red'], ink=False)
    B.box(-0.35, 0.35, BY - 0.22, BY - 0.1, 11.0, 13.1, COL['red'], ink=False)

    # main entrance: glass doors, teal canopy on two columns
    B.box(-1.7, 1.7, BY - 0.08, BY, 0, 2.7, COL['glass_dark'], ink=False)
    B.box(-0.04, 0.04, BY - 0.14, BY, 0, 2.7, COL['white'], ink=False)
    B.box(-3.2, 3.2, BY - 2.6, BY, 3.0, 3.35, COL['teal'])
    for x in (-2.7, 2.7):
        B.cyl(x, BY - 2.3, 0, 3.0, 0.16, COL['white'])

    # windows with sills: main block either side of the bay, five floors; wings, two floors
    def window(x, y, z, w=1.0, h=1.3):
        B.box(x - w / 2, x + w / 2, y - 0.1, y, z, z + h, COL['glass'], ink=False)
        B.box(x - w / 2 - 0.12, x + w / 2 + 0.12, y - 0.22, y, z - 0.16, z - 0.02, COL['trim'], ink=False)
    for k in range(5):
        z = 1.6 + k * 2.2
        for x in (-5.0, -3.6, 3.6, 5.0):
            window(x, -D, z)
    for s in (-1, 1):
        for z in (1.4, 4.1):
            for x in (7.2, 8.8, 10.2):
                if s > 0 and z < 2 and x > 7: continue  # the emergency bay takes the right wing's ground floor
                window(s * x, -WING_D, z, w=0.9, h=1.2)

    # emergency bay on the right wing: roller door, red sign with lettering, ambulance out front
    B.box(7.0, 10.6, -WING_D - 0.06, -WING_D, 0, 2.8, COL['door'], ink=False)
    for z in (0.7, 1.4, 2.1):
        B.box(7.0, 10.6, -WING_D - 0.1, -WING_D, z - 0.03, z + 0.03, COL['trim'], ink=False)
    B.box(6.7, 10.9, -WING_D - 0.2, -WING_D, 3.0, 3.75, COL['red'])
    B.mesh_from_object(letters, COL['white'], dg)
    # ambulance, facing out of the bay
    ax, ay = 8.8, -7.2
    B.box(ax - 1.0, ax + 1.0, ay - 1.4, ay + 1.6, 0.45, 2.6, COL['white'])               # box body
    B.box(ax - 0.95, ax + 0.95, ay - 2.6, ay - 1.4, 0.45, 1.8, COL['white'])             # cab
    B.box(ax - 0.8, ax + 0.8, ay - 2.62, ay - 2.2, 1.15, 1.7, COL['glass_dark'], ink=False)  # windscreen
    B.box(ax - 1.02, ax + 1.02, ay - 1.35, ay + 1.55, 1.25, 1.55, COL['stripe'], ink=False)  # side stripe
    B.box(ax - 0.5, ax + 0.5, ay - 1.9, ay - 1.6, 1.8, 2.05, COL['red'], ink=False)        # light bar
    B.box(ax - 0.12, ax + 0.12, ay + 0.0, ay + 0.6, 2.6, 2.62, COL['red'], ink=False)
    for wx in (ax - 0.92, ax + 0.92):
        for wy in (ay - 1.9, ay + 0.9):
            B.wheel(wx, wy, 0.42, 0.3, COL['tyre'])

    # hedges along the wings and two trees
    for s in (-1, 1):
        for x in (7.2, 9.4) if s < 0 else ():
            B.ball(s * x, -WING_D - 0.9, 0.45, 0.75, COL['hedge'], sz=0.65)
        B.cyl(s * 12.6, -6.5, 0, 1.6, 0.22, COL['trunk'], seg=6)
        B.ball(s * 12.6, -6.5, 2.6, 1.35, COL['leaf'], sz=1.15)
    for x in (-4.4, -3.4, 3.4, 4.4):
        B.ball(x, -D - 0.8, 0.4, 0.55, COL['hedge'], sz=0.7)


def make_letters(col, view_layer):
    cu = bpy.data.curves.new('EmergencyText', 'FONT')
    cu.body = 'EMERGENCY'; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.size = 0.5; cu.extrude = 0.02
    ob = bpy.data.objects.new('EmergencyText', cu); col.objects.link(ob)
    ob.rotation_euler = (math.pi / 2, 0, 0)          # stand it up, facing -Y
    ob.location = (8.8, -3.5 - 0.24, 3.36)
    view_layer.update()
    return ob


def build(scene, collection):
    """Build the hospital meshes into `collection` (linked in `scene`); returns (hospital, ink) objects."""
    vl = scene.view_layers[0]
    letters = make_letters(collection, vl)
    dg = vl.depsgraph; dg.update()
    B = Builder()
    hospital(B, letters, dg)
    bpy.data.objects.remove(letters, do_unlink=True)

    # ink shell: copy each outlined part, push it out along its vertex normals, turn it inside out
    ink = bmesh.new()
    B.bm.normal_update()
    for verts in B.inked:
        vs = set(verts)
        faces = [f for f in {f for v in vs for f in v.link_faces} if all(x in vs for x in f.verts)]
        vmap = {v: ink.verts.new(v.co + v.normal * INK) for v in vs}
        for f in faces:
            ink.faces.new([vmap[v] for v in reversed(f.verts)])
    ink_me = bpy.data.meshes.new('Hospital_ink'); ink.to_mesh(ink_me); ink.free()

    bm = B.bm
    bm.faces.index_update()
    cols = {f.index: c for f, c in B.color.items()}
    me = bpy.data.meshes.new('Hospital'); bm.normal_update(); bm.to_mesh(me); bm.free()
    attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); me.color_attributes.active_color = attr
    for p in me.polygons:
        p.use_smooth = False
        c = srgb(cols.get(p.index, '#ff00ff'))
        for li in p.loop_indices: attr.data[li].color_srgb = (*c, 1)
    h = bpy.data.objects.new('Hospital', me); collection.objects.link(h)
    k = bpy.data.objects.new('Hospital_ink', ink_me); collection.objects.link(k)
    return h, k


def preview_setup(scene, collection, hosp, ink):
    """Materials, light and camera for a preview render of `scene`."""
    m = bpy.data.materials.new('hospital_vc'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.85
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])
    hosp.data.materials.append(m)
    km = bpy.data.materials.new('ink'); km.use_nodes = True
    km.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.008, 0.03, 0.026, 1)
    km.use_backface_culling = True
    ink.data.materials.append(km)
    cam = bpy.data.objects.new('HospitalCam', bpy.data.cameras.new('HospitalCam')); collection.objects.link(cam)
    cam.location = (12, -46, 9); cam.data.lens = 40
    cam.rotation_euler = (Vector((0, 0, 6)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    sun = bpy.data.objects.new('HospitalSun', bpy.data.lights.new('HospitalSun', 'SUN')); collection.objects.link(sun)
    sun.data.energy = 3.2; sun.rotation_euler = (math.radians(50), math.radians(12), math.radians(35))
    scene.world = scene.world or bpy.data.worlds.new('HospitalWorld'); scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.79, 0.9, 0.88, 1)
    scene.view_settings.view_transform = 'Standard'
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 1100, 650


def main():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    sc = bpy.context.scene
    col = bpy.data.collections.new('HospitalParts'); sc.collection.children.link(col)
    hosp, ink = build(sc, col)
    print('HOSPITAL_TRIS', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (hosp, ink)})
    os.makedirs(os.path.dirname(GLB), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    hosp.select_set(True); ink.select_set(True)
    bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_materials='NONE',
                              export_vertex_color='ACTIVE', export_normals=True, export_texcoords=False,
                              export_apply=True, export_yup=True, export_cameras=False, export_lights=False)
    print('HOSPITAL_GLB', GLB, os.path.getsize(GLB))
    preview_setup(sc, col, hosp, ink)
    sc.render.filepath = PREVIEW
    if '--no-preview' not in sys.argv:
        bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    print('HOSPITAL_DONE')


if __name__ == '__main__' and bpy.app.background:
    main()
