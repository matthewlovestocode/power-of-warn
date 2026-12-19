"""Build the background skyline for /what-it-buys/ and export it for the web.

Run from the repo root:
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python art/build_skyline.py

Writes public/models/skyline.glb, art/skyline.blend and art/skyline-preview.png.
Blender's +Z is up and -Y faces the camera; the export turns that into three.js's +Y up, facing +Z.

Two meshes, each a strip about 360 units wide standing on z = 0, with fixed sRGB vertex colours:
  Skyline_near  landmarks inspired by Sacramento (a domed capitol, a gold lift bridge, a pyramid-topped
                tower) among towers with setbacks, crowns, antennas and window bands
  Skyline_far   a paler, lower row that sits further back and drifts at a different speed
The site places and moves them; fog softens them further. No outlines: this is atmosphere.
Normals are left out to halve the file; the site draws it flat-shaded, which needs none.
"""
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')) if '__file__' in globals() else os.getcwd()
GLB = os.path.join(ROOT, 'public', 'models', 'skyline.glb')
BLEND = os.path.join(ROOT, 'art', 'skyline.blend')
PREVIEW = os.path.join(ROOT, 'art', 'skyline-preview.png')

NEAR = {'a': '#a3cec7', 'b': '#b0d7d0', 'c': '#97c4bd', 'band': '#8bb9b2', 'light': '#c4e2dc',
        'gold': '#d8b955', 'dome': '#e4d7a2', 'white': '#d9ece8'}
FAR = {'a': '#c3e1dc', 'b': '#cde6e2', 'c': '#bcdcd6'}

def srgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))

def rng(seed):
    s = [seed]
    def r():
        s[0] = (s[0] * 16807) % 2147483647
        return (s[0] - 1) / 2147483646
    return r


class Strip:
    """Accumulates coloured primitives into one bmesh."""
    def __init__(self):
        self.bm = bmesh.new(); self.color = {}

    def _tag(self, verts, col):
        vs = set(verts)
        for f in {f for v in vs for f in v.link_faces}:
            if all(x in vs for x in f.verts): self.color[f] = col

    def box(self, x0, x1, z0, z1, col, y0=-2.0, y1=2.0, rot_y=0.0):
        m = (Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Rotation(rot_y, 4, 'Y')
             @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1)))
        self._tag(bmesh.ops.create_cube(self.bm, size=1, matrix=m)['verts'], col)

    def beam(self, a, b, t, col, y=-2.2):
        """A thin bar from (x, z) point a to b, in the facade plane (for truss diagonals)."""
        (ax, az), (bx, bz) = a, b
        L = math.hypot(bx - ax, bz - az); ang = math.atan2(bz - az, bx - ax)
        m = (Matrix.Translation(((ax + bx) / 2, y, (az + bz) / 2)) @ Matrix.Rotation(-ang, 4, 'Y')
             @ Matrix.Diagonal((L, t, t, 1)))
        self._tag(bmesh.ops.create_cube(self.bm, size=1, matrix=m)['verts'], col)

    def cyl(self, x, z0, z1, r1, r2, col, seg=12, y=0.0, rot=0.0):
        m = Matrix.Translation((x, y, (z0 + z1) / 2)) @ Matrix.Rotation(rot, 4, 'Z')
        self._tag(bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2,
                                        depth=z1 - z0, matrix=m)['verts'], col)

    def dome(self, x, z, r, col, y=0.0):
        vs = bmesh.ops.create_uvsphere(self.bm, u_segments=16, v_segments=10, radius=r,
                                       matrix=Matrix.Translation((x, y, z)))['verts']
        bmesh.ops.delete(self.bm, geom=[v for v in vs if v.co.z < z - 1e-4], context='VERTS')
        self._tag([v for v in vs if v.is_valid], col)

    def gable(self, x0, x1, z0, h, col, y0=-2.0, y1=2.0):
        """Triangular pediment / roof prism along X."""
        xm = (x0 + x1) / 2
        def v(x, y, z): return self.bm.verts.new((x, y, z))
        a, b, c = v(x0, y0, z0), v(x1, y0, z0), v(xm, y0, z0 + h)
        d, e, f = v(x0, y1, z0), v(x1, y1, z0), v(xm, y1, z0 + h)
        fs = [self.bm.faces.new(q) for q in ((a, c, b), (d, e, f), (a, b, e, d), (b, c, f, e), (c, a, d, f))]
        for fc in fs: self.color[fc] = col

    def finish(self, name, collection):
        self.bm.normal_update(); self.bm.faces.index_update()
        cols = {f.index: c for f, c in self.color.items()}
        me = bpy.data.meshes.new(name); self.bm.to_mesh(me); self.bm.free()
        attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); me.color_attributes.active_color = attr
        for p in me.polygons:
            p.use_smooth = False
            c = srgb(cols.get(p.index, '#ff00ff'))
            for li in p.loop_indices: attr.data[li].color_srgb = (*c, 1)
        ob = bpy.data.objects.new(name, me); collection.objects.link(ob)
        return ob


# ---------- landmarks ----------

def capitol(S, x):
    P = NEAR
    S.box(x - 16, x + 16, 0, 8, P['white'], -3, 3)                      # wings
    S.box(x - 6, x + 6, 0, 11, P['white'], -4, 3)                        # centre block
    S.gable(x - 6.4, x + 6.4, 11, 2.6, P['white'], -4.4, -2.5)           # pediment
    for i in range(6):                                                   # portico columns
        S.cyl(x - 5 + i * 2, 0, 11, 0.42, 0.42, P['light'], seg=8, y=-4.6)
    for k in range(2):                                                   # window rows on the wings
        for s in (-1, 1):
            S.box(x + s * 15.5 if s < 0 else x + 7.5, x + s * 7.5 if s < 0 else x + 15.5,
                  2 + k * 3, 2.6 + k * 3, P['band'], -3.15, -3.0)
    S.cyl(x, 11, 16, 4.4, 4.4, P['white'], seg=16)                       # drum
    for i in range(16):                                                  # drum columns
        a = 2 * math.pi * i / 16
        if math.sin(a) < 0.2:
            S.cyl(x + 4.55 * math.cos(a), 11.3, 15.6, 0.22, 0.22, P['light'], seg=6, y=4.55 * math.sin(a))
    S.cyl(x, 16, 17.6, 3.9, 3.9, P['white'], seg=16)
    S.dome(x, 17.6, 3.8, P['dome'])
    S.cyl(x, 21.2, 23.6, 0.75, 0.75, P['white'], seg=8)                  # lantern
    S.dome(x, 23.6, 0.8, P['dome'])
    S.cyl(x, 24.3, 25.6, 0.08, 0.08, P['dome'], seg=4)

def lift_bridge(S, x):
    P = NEAR
    gap = 13
    S.box(x - 34, x + 34, 4.2, 5.0, P['c'], -2, 2)                       # road deck
    for s in (-1, 1):                                                    # piers
        S.box(x + s * gap - 1.4, x + s * gap + 1.4, 0, 4.2, P['c'], -2, 2)
    for s in (-1, 1):                                                    # twin lift towers
        cx = x + s * gap
        for l in (-1, 1):
            S.box(cx + l * 1.6 - 0.55, cx + l * 1.6 + 0.55, 4.2, 26, P['gold'], -1.2, 1.2)
        for z in (11, 17, 23):                                           # cross bracing
            S.box(cx - 1.6, cx + 1.6, z, z + 0.5, P['gold'], -0.8, 0.8)
            S.beam((cx - 1.6, z - 5.5), (cx + 1.6, z), 0.3, P['gold'])
        S.box(cx - 2.4, cx + 2.4, 26, 27.4, P['gold'], -1.6, 1.6)        # machinery house
        S.gable(cx - 2.6, cx + 2.6, 27.4, 1.6, P['gold'], -1.8, 1.8)
    # lift span between the towers: a truss
    x0, x1, zb, zt = x - gap + 2.2, x + gap - 2.2, 5.0, 9.0
    S.box(x0, x1, zb, zb + 0.5, P['gold'], -1.4, 1.4)
    S.box(x0 + 1, x1 - 1, zt, zt + 0.5, P['gold'], -1.4, 1.4)
    n = 8
    for i in range(n + 1):
        xi = x0 + 1 + (x1 - x0 - 2) * i / n
        S.box(xi - 0.15, xi + 0.15, zb, zt, P['gold'], -1.3, -1.0)
        if i < n:
            xj = x0 + 1 + (x1 - x0 - 2) * (i + 1) / n
            S.beam((xi, zb) if i % 2 == 0 else (xi, zt), (xj, zt) if i % 2 == 0 else (xj, zb), 0.25, P['gold'], y=-1.2)
    S.beam((x0, zb), (x0 + 1, zt), 0.3, P['gold'], y=-1.2)
    S.beam((x1, zb), (x1 - 1, zt), 0.3, P['gold'], y=-1.2)

def pyramid_tower(S, x):
    P = NEAR
    S.box(x - 4.5, x + 4.5, 0, 30, P['b'], -4, 4)
    S.box(x - 3.6, x + 3.6, 30, 34, P['a'], -3.4, 3.4)
    S.cyl(x, 34, 40, 5.0, 0.2, P['light'], seg=4, rot=math.pi / 4)      # pyramid crown
    for k in range(14):                                                  # window bands
        S.box(x - 4.3, x + 4.3, 1.5 + k * 2.05, 2.2 + k * 2.05, P['band'], -4.12, -3.9)

# ---------- ordinary towers ----------

def tower(S, x, w, h, kind, r, P, banded=True, d=3.0):
    col = [P['a'], P['b'], P['c']][int(r() * 3)]
    S.box(x - w / 2, x + w / 2, 0, h, col, -d, d)
    if banded and 'band' in P:
        step = 1.6 + r() * 0.8
        z = 1.4
        while z < h - 1.2:
            S.box(x - w / 2 + 0.25, x + w / 2 - 0.25, z, z + 0.55, P['band'], -d - 0.12, -d + 0.1)
            z += step
    if kind == 'setback':
        h2 = h * (0.12 + r() * 0.12); w2 = w * (0.55 + r() * 0.2)
        S.box(x - w2 / 2, x + w2 / 2, h, h + h2, col, -d * 0.7, d * 0.7)
        if r() < 0.5:
            S.box(x - w2 / 4, x + w2 / 4, h + h2, h + h2 * 1.5, col, -d * 0.4, d * 0.4)
    elif kind == 'antenna':
        S.box(x - w * 0.3, x + w * 0.3, h, h + 1.2, col, -d * 0.6, d * 0.6)
        S.cyl(x, h + 1.2, h + 6 + r() * 4, 0.15, 0.06, P.get('band', col), seg=4)
    elif kind == 'slant':
        s = 1 if r() < 0.5 else -1
        S.gable(x - w / 2, x + w / 2, h, w * 0.35, col, -d, d) if r() < 0.4 else \
            S.box(x - w / 2, x + w / 2, h, h + 0.8, P.get('light', col), -d, d)
    elif kind == 'crown':
        S.box(x - w / 2 - 0.3, x + w / 2 + 0.3, h, h + 0.7, P.get('light', col), -d - 0.3, d + 0.3)
        S.box(x - w * 0.35, x + w * 0.35, h + 0.7, h + 2.2, col, -d * 0.7, d * 0.7)

def near_row(S):
    r = rng(31)
    LAND = {-48: capitol, 32: lift_bridge, -8: pyramid_tower}
    # keep-out zones around the landmarks (they set their own skyline there)
    keep = [(-66, -30), (-14, -2), (-4, 68)]
    x = -182
    while x < 182:
        w = 4 + r() * 6
        cx = x + w / 2
        free = all(not (a - 1 < cx < b + 1) for a, b in keep)
        if free:
            h = 8 + r() * 22 * (1.25 - abs(cx) / 240)        # taller towards the middle
            kind = ['flat', 'setback', 'antenna', 'slant', 'crown'][int(r() * 5)]
            tower(S, cx, w, h, kind, r, NEAR, banded=r() < 0.7)
        x += w + 0.6 + r() * 2.2
    # low buildings in front of the bridge approaches and around the capitol grounds
    for cx in (-62, -34, 6, 60, 66):
        tower(S, cx, 5, 5 + r() * 3, 'flat', r, NEAR, banded=False, d=2.5)
    for xx, fn in LAND.items():
        fn(S, xx)

def far_row(S):
    r = rng(57)
    x = -190
    while x < 190:
        w = 5 + r() * 9
        h = 10 + r() * 26 * (1.2 - abs(x) / 260)
        kind = ['flat', 'setback', 'antenna', 'flat'][int(r() * 4)]
        tower(S, x + w / 2, w, h, kind, r, FAR, banded=False, d=2.5)
        x += w + r() * 1.5


def build(scene, collection):
    S = Strip(); near_row(S); near = S.finish('Skyline_near', collection)
    S = Strip(); far_row(S); far = S.finish('Skyline_far', collection)
    return near, far


def preview_setup(scene, collection, near, far):
    m = bpy.data.materials.new('skyline_vc'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.9
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])
    near.data.materials.append(m); far.data.materials.append(m)
    far.location.y = 40; far.location.z = -4
    cam = bpy.data.objects.new('SkylineCam', bpy.data.cameras.new('SkylineCam')); collection.objects.link(cam)
    cam.location = (0, -190, 12); cam.data.lens = 32
    cam.rotation_euler = (Vector((0, 0, 14)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    sun = bpy.data.objects.new('SkylineSun', bpy.data.lights.new('SkylineSun', 'SUN')); collection.objects.link(sun)
    sun.data.energy = 3.0; sun.rotation_euler = (math.radians(55), math.radians(10), math.radians(30))
    scene.world = scene.world or bpy.data.worlds.new('SkylineWorld'); scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.79, 0.9, 0.88, 1)
    scene.view_settings.view_transform = 'Standard'
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 1400, 420


def main():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    sc = bpy.context.scene
    col = bpy.data.collections.new('SkylineParts'); sc.collection.children.link(col)
    near, far = build(sc, col)
    print('SKYLINE_TRIS', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (near, far)})
    os.makedirs(os.path.dirname(GLB), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    near.select_set(True); far.select_set(True)
    bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_materials='NONE',
                              export_vertex_color='ACTIVE', export_normals=False, export_texcoords=False,
                              export_apply=True, export_yup=True, export_cameras=False, export_lights=False)
    print('SKYLINE_GLB', GLB, os.path.getsize(GLB))
    preview_setup(sc, col, near, far)
    sc.render.filepath = PREVIEW
    if '--no-preview' not in sys.argv:
        bpy.ops.render.render(write_still=True)
    far.location = (0, 0, 0)  # leave the saved file with both strips at the origin, as exported
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    print('SKYLINE_DONE')


if __name__ == '__main__' and bpy.app.background:
    main()
