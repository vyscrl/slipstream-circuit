"""Run with Blender -b --factory-startup -P tools/bake-heavy.py -- <glb-dir> [preview-dir]

Bakes the traffic bus, double-decker and box truck into dist/models/heavy.js. <glb-dir> holds the
Objaverse downloads named by the first eight characters of their id (credits in CREDITS.md):
c42b7bae.glb (city bus) and 656908d5.glb (box truck).

Each vehicle gets a near and a far body, one wheel that the game instances and rolls, and one small
texture. Interiors are removed (glazing is opaque in game). The double-decker is the city bus with a
second deck made from its window band. Vertices are 18 bytes: int16 position, int8 normal, surface
id, sRGB colour, padding, uint16 uv. Positions are millimetres (wheels: 1/10000 of radius and width).
"""
import base64
import json
import math
from pathlib import Path
import struct
import sys
import tempfile

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import numpy as np

ARGS = sys.argv[sys.argv.index('--') + 1:]
SOURCES, PREVIEW = Path(ARGS[0]), Path(ARGS[1]) if len(ARGS) > 1 else None
OUT = Path(__file__).resolve().parents[1] / 'dist/models/heavy.js'
# Surface ids, matched by HEAVY_SURFACES in dist/js/road-traffic.js.
PAINT, GLASS, TRIM, METAL, TAIL, HEAD, PLAIN, RUBBER = range(8)


class Tri:
    """One triangle: corners in Blender space (front is -Y, Z up), surface, linear colour, atlas uv."""
    __slots__ = ('p', 'kind', 'rgb', 'uv')

    def __init__(self, p, kind, rgb, uv):
        self.p, self.kind, self.rgb, self.uv = p, kind, rgb, uv


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SOURCES / (name + '.glb')))
    out = []
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH':
            continue
        mesh = obj.data
        mesh.calc_loop_triangles()
        uvs = mesh.uv_layers.active.data if mesh.uv_layers.active else None
        for t in mesh.loop_triangles:
            points = [obj.matrix_world @ mesh.vertices[i].co for i in t.vertices]
            uv = [tuple(uvs[l].uv) for l in t.loops] if uvs else [(0, 0)] * 3
            out.append((points, mesh.materials[t.material_index], uv))
    return out


def base_colour(material):
    node = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    return tuple(node.inputs['Base Color'].default_value)[:3]


def pixels(image):
    w, h = image.size
    data = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(data)
    return data.reshape(h, w, 4)[::-1]  # top row first


def jpeg(rgb):
    h, w = rgb.shape[:2]
    image = bpy.data.images.new('atlas', w, h, alpha=True)
    data = np.ones((h, w, 4), np.float32)
    data[:, :, :3] = rgb[::-1, :, :3]
    image.pixels.foreach_set(data.ravel())
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'a.jpg'
        image.filepath_raw, image.file_format = str(path), 'JPEG'
        image.save(quality=84)
        return 'data:image/jpeg;base64,' + base64.b64encode(path.read_bytes()).decode()


def shrink(rgba, w, h):
    sh, sw = rgba.shape[:2]
    fy, fx = sh // h, sw // w
    return rgba[:h * fy, :w * fx].reshape(h, fy, w, fx, 4).mean((1, 3))


# ---------- geometry helpers ----------
def box(x, y, z, sx, sy, sz, kind, rgb, uv):
    c = [Vector((x + i * sx / 2, y + j * sy / 2, z + k * sz / 2)) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return [Tri([c[a], c[b], c[d]], kind, rgb, [uv] * 3) for f in faces for a, b, d in (f[:3], (f[0], f[2], f[3]))]


def clip(tris, axis, value, sign):
    """Keep the part of the triangles where sign*(p[axis]-value) >= 0."""
    out = []
    for t in tris:
        d = [sign * (p[axis] - value) for p in t.p]
        if min(d) >= 0:
            out.append(t)
            continue
        if max(d) <= 0:
            continue
        poly = []
        for i in range(3):
            j = (i + 1) % 3
            if d[i] >= 0:
                poly.append((t.p[i], t.uv[i]))
            if d[i] * d[j] < 0:
                k = d[i] / (d[i] - d[j])
                poly.append((t.p[i].lerp(t.p[j], k), tuple(a + (b - a) * k for a, b in zip(t.uv[i], t.uv[j]))))
        for i in range(1, len(poly) - 1):
            out.append(Tri([poly[0][0], poly[i][0], poly[i + 1][0]], t.kind, t.rgb,
                           [poly[0][1], poly[i][1], poly[i + 1][1]]))
    return out


def single_sided(tris):
    """The source doubles every panel (outer and lining material). Keep one, preferring the outer finish."""
    rank = {PAINT: 0, GLASS: 1, TAIL: 2, HEAD: 2, TRIM: 3, METAL: 4, RUBBER: 4, PLAIN: 5}
    found = {}
    for t in tris:
        key = frozenset((round(p.x, 3), round(p.y, 3), round(p.z, 3)) for p in t.p)
        if len(key) == 3 and (key not in found or rank[t.kind] < rank[found[key].kind]):
            found[key] = t
    return list(found.values())


def visible(tris):
    """Drop everything that cannot be seen from outside (cabin fittings, chassis internals)."""
    verts = [p for t in tris for p in t.p]
    tree = BVHTree.FromPolygons(verts, [(i, i + 1, i + 2) for i in range(0, len(verts), 3)])
    dirs = [Vector((0, 0, 1))]
    for elevation, count in ((-0.12, 10), (0.22, 12), (0.75, 8)):
        for i in range(count):
            a = math.tau * (i + 0.37) / count
            dirs.append(Vector((math.cos(a) * math.cos(elevation), math.sin(a) * math.cos(elevation), math.sin(elevation))))
    keep = []
    for t in tris:
        a, b, c = t.p
        normal = (b - a).cross(c - a)
        if normal.length < 2e-6:
            continue
        samples = [(a + b + c) / 3] + [p * 0.8 + (a + b + c) / 3 * 0.2 for p in t.p]
        if any(tree.ray_cast(s + d * 0.004, d)[0] is None for s in samples for d in dirs):
            keep.append(t)
    return keep


def chunky(tris, size):
    """Drop loose pieces smaller than size (handles, bolts): they cannot be decimated and vanish at range."""
    parent = {}

    def find(k):
        while parent.setdefault(k, k) != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    keys = [[(round(p.x, 3), round(p.y, 3), round(p.z, 3)) for p in t.p] for t in tris]
    for a, b, c in keys:
        parent[find(a)] = find(b)
        parent[find(b)] = find(c)
    groups = {}
    for t, key in zip(tris, keys):
        groups.setdefault(find(key[0]), []).append(t)
    keep = []
    for group in groups.values():
        points = [p for t in group for p in t.p]
        if max(max(p[i] for p in points) - min(p[i] for p in points) for i in range(3)) >= size:
            keep += group
    return keep


def decimate(tris, budget, flatten=True):
    palette, mats, verts, index = {}, [], [], {}
    faces, face_mats, face_uvs = [], [], []
    for t in tris:
        key = (t.kind, tuple(round(v, 3) for v in t.rgb))
        if key not in palette:
            palette[key] = len(mats)
            mats.append(key)
        face = []
        for p in t.p:
            k = (round(p.x, 3), round(p.y, 3), round(p.z, 3))
            if k not in index:
                index[k] = len(verts)
                verts.append(k)
            face.append(index[k])
        if len(set(face)) == 3:
            faces.append(face)
            face_mats.append(palette[key])
            face_uvs.append(t.uv)
    mesh = bpy.data.meshes.new('m')
    mesh.from_pydata(verts, [], faces)
    for i in range(len(mats)):
        mesh.materials.append(bpy.data.materials.new('s%d' % i))
    layer = mesh.uv_layers.new()
    for poly, m, uv in zip(mesh.polygons, face_mats, face_uvs):
        poly.material_index = m
        for loop, value in zip(poly.loop_indices, uv):
            layer.data[loop].uv = value
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new('o', mesh)
    bpy.context.scene.collection.objects.link(obj)

    def apply(kind, **settings):
        modifier = obj.modifiers.new('d', kind)
        for k, v in settings.items():
            setattr(modifier, k, v)
        graph = bpy.context.evaluated_depsgraph_get()
        result = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
        obj.modifiers.clear()
        obj.data = result

    # flat panels first: this costs no visible shape
    if flatten:
        apply('DECIMATE', decimate_type='DISSOLVE', angle_limit=math.radians(2.5), delimit={'MATERIAL', 'UV'})
        apply('TRIANGULATE')
    if len(obj.data.polygons) > budget:
        apply('DECIMATE', ratio=budget / len(obj.data.polygons), use_collapse_triangulate=True)
    mesh = obj.data
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(34))
    mesh.calc_loop_triangles()
    normals = mesh.corner_normals
    layer = mesh.uv_layers.active.data
    out = []
    for t in mesh.loop_triangles:
        if t.area < 1e-7:
            continue
        kind, rgb = mats[t.material_index]
        out.append(([mesh.vertices[i].co.copy() for i in t.vertices], [Vector(normals[l].vector) for l in t.loops],
                    kind, rgb, [tuple(layer[l].uv) for l in t.loops]))
    bpy.data.objects.remove(obj)
    return out


def pack(tris, scale=1000.0):
    vertices, indices = {}, []
    for points, normals, kind, rgb, uvs in tris:
        srgb = [round(255 * min(1, max(0, v)) ** (1 / 2.2)) for v in rgb]
        for p, n, uv in zip(points, normals, uvs):
            if n.length_squared < 0.01:
                n = (points[1] - points[0]).cross(points[2] - points[0])
            n = n.normalized()
            key = struct.pack('<3h3bB3Bx2H', round(p.x * scale), round(p.z * scale), round(-p.y * scale),
                              round(n.x * 127), round(n.z * 127), round(-n.y * 127), kind, *srgb,
                              *(round(min(1, max(0, v)) * 65535) for v in (uv[0], 1 - uv[1])))
            indices.append(vertices.setdefault(key, len(vertices)))
    assert len(vertices) < 65536, len(vertices)
    data = b''.join(vertices) + struct.pack('<%dH' % len(indices), *indices)
    return [len(vertices), base64.b64encode(data).decode()]


def wheel_unit(tris, centre, radius, width):
    for t in tris:
        t.p = [Vector(((p.x - centre.x) / width, (p.y - centre.y) / radius, (p.z - centre.z) / radius)) for p in t.p]
    return tris


def finish(name, body, wheel, axles, texture, budgets, flatten=True):
    # textured panels must not be dissolved or their lettering shears
    near, far = decimate(body, budgets[0], flatten), decimate(chunky(body, 0.3), budgets[1], flatten)
    wheel = single_sided(wheel)
    w_near, w_far = decimate(wheel, budgets[2], flatten), decimate(wheel, budgets[3], flatten)
    print(name, 'triangles near', len(near), 'far', len(far), 'wheel', len(w_near), len(w_far), flush=True)
    if PREVIEW:
        preview(name, near, axles, w_near, texture)
    return dict(length=round(max(p.y for t in near for p in t[0]) - min(p.y for t in near for p in t[0]), 3),
                near=pack(near), far=pack(far), wheel=pack(w_near, 10000), wheelFar=pack(w_far, 10000),
                axles=axles, tex=texture)


def preview(name, body, axles, wheel, texture):
    """Workbench renders of the baked result, wheels in place, for checking by eye."""
    path = PREVIEW / (name + '-tex.jpg')
    path.write_bytes(base64.b64decode(texture.split(',')[1]))
    image = bpy.data.images.load(str(path))
    tris = list(body)
    for x, z, radius, width in axles:
        for side in (-1, 1):
            for points, normals, kind, rgb, uvs in wheel:
                moved = [Vector((side * (x + p.x * width), -z + side * p.y * radius, radius + p.z * radius)) for p in points]
                tris.append((moved, normals, kind, rgb, uvs))
    mesh = bpy.data.meshes.new('p')
    mesh.from_pydata([p for t in tris for p in t[0]], [], [(i, i + 1, i + 2) for i in range(0, len(tris) * 3, 3)])
    layer = mesh.uv_layers.new()
    mats = {}
    for poly, (points, normals, kind, rgb, uvs) in zip(mesh.polygons, tris):
        colour = (0.45, 0.02, 0.03) if kind == PAINT else (0.6, 0, 0) if kind == TAIL else (1, 0.9, 0.6) if kind == HEAD else rgb
        key = (tuple(round(v, 2) for v in colour), kind in (PAINT, GLASS, TAIL, HEAD))
        if key not in mats:
            mats[key] = len(mats)
            mat = bpy.data.materials.new('p')
            mat.use_nodes = True
            mat.diffuse_color = (*colour, 1)
            node = mat.node_tree.nodes.new('ShaderNodeTexImage')
            node.image = image
            if key[1] or tuple(rgb) != (1.0, 1.0, 1.0):
                node.image = bpy.data.images.new('flat', 1, 1)
                node.image.pixels[:] = [v ** (1 / 2.2) for v in colour] + [1]
            mat.node_tree.nodes.active = node
            mesh.materials.append(mat)
        poly.material_index = mats[key]
        for loop, uv in zip(poly.loop_indices, uvs):
            layer.data[loop].uv = uv
    obj = bpy.data.objects.new('p', mesh)
    scene = bpy.context.scene
    for other in list(scene.collection.objects):
        bpy.data.objects.remove(other)
    scene.collection.objects.link(obj)
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'TEXTURE'
    scene.render.resolution_x, scene.render.resolution_y = 800, 500
    camera = bpy.data.cameras.new('c')
    camera.type, camera.ortho_scale = 'ORTHO', max(obj.dimensions) * 1.08
    cam = bpy.data.objects.new('c', camera)
    scene.collection.objects.link(cam)
    scene.camera = cam
    centre = Vector((0, 0, obj.dimensions.z / 2))
    for i, (azimuth, elevation) in enumerate([(-90, 0), (90, 0), (0, 4), (180, 4), (-35, 14), (145, 14)]):
        a, e = math.radians(azimuth), math.radians(elevation)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        cam.location = centre + d * 40
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = str(PREVIEW / ('%s_%d.png' % (name, i)))
        bpy.ops.render.render(write_still=True)


def bounds(points, axis):
    return min(p[axis] for p in points), max(p[axis] for p in points)


# ---------- city bus and double-decker (MAZ 203) ----------
def bus_sources():
    source = load('c42b7bae')
    turn = Matrix.Rotation(-math.pi / 2, 4, 'Z')  # the source faces +X
    everything = [turn @ p for points, _, _ in source for p in points]
    body_width = [turn @ p for points, m, _ in source if m.name == 'Color_F06' for p in points]
    cx = sum(bounds(body_width, 0)) / 2
    cy = sum(bounds(everything, 1)) / 2
    ground = bounds(everything, 2)[0]
    k = 11.6 / (bounds(everything, 1)[1] - bounds(everything, 1)[0])
    kx = 2.5 / (bounds(body_width, 0)[1] - bounds(body_width, 0)[0])

    def place(p):
        q = turn @ p
        return Vector(((q.x - cx) * kx, (q.y - cy) * k, (q.z - ground) * k))

    wheel_image = next(n for n in bpy.data.materials['maz203_koleso'].node_tree.nodes if n.type == 'TEX_IMAGE').image
    atlas = np.ones((512, 256, 4), np.float32)
    atlas[:256] = shrink(pixels(wheel_image), 256, 256)
    white = (0.5, 0.2)  # bottom half of the atlas
    interior = ('Carpet', 'Wood', 'Fencing', 'sh203', 'Metal_')
    tris = []
    for points, material, uv in source:
        name = material.name
        if name.startswith(interior):
            continue
        rgb = base_colour(material)
        kind = PLAIN
        if name == 'Color_F06':
            kind, rgb = PAINT, (1, 1, 1)
        elif name.startswith('Translucent') or name in ('Color_002_1', 'Color_002_2'):
            kind, rgb = GLASS, (0.018, 0.028, 0.036)
        elif max(rgb) < 0.13:
            kind = TRIM
        elif name.startswith('Color_006') or name == 'Color_003_1':
            kind = METAL
        out_uv = [white] * 3
        if name == 'maz203_koleso':
            rgb, out_uv = (1, 1, 1), [(u % 1.0001, 0.5 + (v % 1.0001) * 0.5) for u, v in uv]
        tris.append(Tri([place(p) for p in points], kind, rgb, out_uv))
    # Wheels: everything inside the tyre cylinder at the two axles, outboard of the chassis.
    radius = 18.5 * k
    axle_y = [-(x * 1.0) for x in (443.87, 210.57)]
    axle_y = [(y - cy) * k for y in axle_y]
    body, wheel = [], []
    for t in tris:
        hit = None
        for y in axle_y:
            if all(math.hypot(p.y - y, p.z - radius) < radius * 1.012 and abs(p.x) > 0.62 for p in t.p):
                hit = y
        if hit is None:
            body.append(t)
        elif hit == axle_y[0] and sum(p.x for p in t.p) > 0:
            wheel.append(t)
    lo, hi = bounds([p for t in wheel for p in t.p], 0)
    centre = Vector(((lo + hi) / 2, axle_y[0], radius))
    width = hi - lo
    track = (lo + hi) / 2
    axles = [[round(track, 3), round(-y, 3), round(radius, 3), round(width, 3)] for y in axle_y]
    wheel = wheel_unit(wheel, centre, radius, width)
    return body, wheel, axles, jpeg(atlas), white


def bus_lamps(body, white, top=None):
    front, rear = bounds([p for t in body for p in t.p], 1)
    out = []
    for k in (-1, 1):
        out += box(k * 1.0, rear - 0.015, 1.02, 0.14, 0.07, 0.36, TAIL, (0.55, 0.006, 0.004), white)
        out += box(k * 0.82, front + 0.025, 0.72, 0.36, 0.07, 0.15, HEAD, (0.85, 0.88, 0.92), white)
        if top:
            out += box(k * 1.02, rear - 0.01, top - 0.2, 0.13, 0.05, 0.1, TAIL, (0.55, 0.006, 0.004), white)
    out += box(0, rear - 0.01, 0.78, 0.52, 0.03, 0.13, PLAIN, (0.75, 0.74, 0.68), white)
    out += box(0, front + 0.01, 0.55, 0.52, 0.03, 0.13, PLAIN, (0.75, 0.74, 0.68), white)
    return out


def bake_bus(fleet):
    body, wheel, axles, texture, white = bus_sources()
    body = visible(single_sided(body))
    body += bus_lamps(body, white)
    copy = lambda tris: [Tri(list(t.p), t.kind, t.rgb, list(t.uv)) for t in tris]
    fleet['bus'] = finish('bus', body, copy(wheel), axles, texture, (13000, 2600, 620, 110))

    # Double-decker: the window band and roof of the plain (doorless) side, mirrored and stacked.
    sill = 1.14
    height = bounds([p for t in body for p in t.p if t.kind == PAINT], 2)[1]
    lift = Vector((0, 0, height - sill))
    half = clip(clip([t for t in body if t.kind not in (TAIL, HEAD)], 2, sill, 1), 0, 0, 1)
    upper = [Tri([p + lift for p in t.p], t.kind, t.rgb, list(t.uv)) for t in half]
    upper += [Tri([Vector((-p.x, p.y, p.z)) + lift for p in reversed(t.p)], t.kind, t.rgb, list(reversed(t.uv))) for t in half]
    decker = visible(body + upper)
    decker += bus_lamps(decker, white, height * 2 - sill)
    fleet['decker'] = finish('decker', decker, copy(wheel), axles, texture, (16500, 3400, 620, 110))


# ---------- box truck (Japanese Box Truck, fictional) ----------
def bake_truck(fleet):
    source = load('656908d5')
    material = source[0][1]
    image = material.node_tree.nodes['Principled BSDF'].inputs['Base Color'].links[0].from_node.image
    colours = pixels(image)
    # square the model up: area-weighted direction of the upright faces, modulo a quarter turn
    s = c = 0
    for points, _, _ in source:
        n = (points[1] - points[0]).cross(points[2] - points[0])
        if abs(n.z) < n.length * 0.2:
            a = math.atan2(n.y, n.x) * 4
            s, c = s + math.sin(a) * n.length, c + math.cos(a) * n.length
    square = Matrix.Rotation(-math.atan2(s, c) / 4, 4, 'Z')
    pts = [square @ p for points, _, _ in source for p in points]
    dx, dy = bounds(pts, 0)[1] - bounds(pts, 0)[0], bounds(pts, 1)[1] - bounds(pts, 1)[0]
    if dx > dy:
        square = Matrix.Rotation(math.pi / 2, 4, 'Z') @ square
    # the cab is the low end: the box stands far taller behind it
    pts = [square @ p for points, _, _ in source for p in points]
    lo, hi = bounds(pts, 1)
    top = [max(p.z for p in pts if abs(p.y - end) < (hi - lo) * 0.08) for end in (lo, hi)]
    if top[0] > top[1]:
        square = Matrix.Rotation(math.pi, 4, 'Z') @ square
    pts = [square @ p for points, _, _ in source for p in points]
    lo, hi = bounds(pts, 1)
    ground, roof = bounds(pts, 2)
    cargo = [p for p in pts if p.z > ground + (roof - ground) * 0.72]
    cx = sum(bounds(cargo, 0)) / 2
    cy = (lo + hi) / 2
    k = 7.8 / (hi - lo)
    kx = 2.36 / (bounds(cargo, 0)[1] - bounds(cargo, 0)[0])

    # Too tall for its length: squash the body above the wheels only, so they stay round.
    waist, full = 1.2, (roof - ground) * k
    squash = (3.7 - waist) / (full - waist)

    def place(p):
        q = square @ p
        z = (q.z - ground) * k
        return Vector(((q.x - cx) * kx, (q.y - cy) * k, z if z < waist else waist + (z - waist) * squash))

    atlas = shrink(colours, 1024, 512) if image.size[0] > 1024 else colours
    th, tw = colours.shape[:2]

    def sample(uv):
        return colours[min(th - 1, int((1 - uv[1] % 1) * th)), int(uv[0] % 1 * tw) % tw][:3]

    tris = []
    for points, _, uv in source:
        tris.append(Tri([place(p) for p in points], PLAIN, (1, 1, 1), uv))
    if PREVIEW:
        flat = [p for t in tris for p in t.p]
        print('truck bounds', [tuple(round(v, 2) for v in bounds(flat, i)) for i in range(3)], flush=True)
        print('truck uv', bounds([Vector((*uv, 0)) for _, _, u in source for uv in u], 0),
              bounds([Vector((*uv, 0)) for _, _, u in source for uv in u], 1), flush=True)
    return tris, sample, jpeg(atlas)


def truck_parts(fleet):
    tris, sample, texture = bake_truck(fleet)
    front = bounds([p for t in tris for p in t.p], 1)[0]
    rear = bounds([p for t in tris for p in t.p], 1)[1]
    radius = 0.55
    treads = [p for t in tris for p in t.p if p.z < 0.03]  # only the tyres reach the road
    axle_y = []
    for sign in (-1, 1):  # front, rear (Blender -Y is forward)
        ys = [p.y for p in treads if p.y * sign > 0]
        axle_y.append((min(ys) + max(ys)) / 2)
    print('truck axles', [round(v, 3) for v in axle_y], flush=True)
    body, wheel = [], []
    for t in tris:
        hit = None
        for y in axle_y:
            if all(math.hypot(p.y - y, p.z - radius) < radius * 1.06 and abs(p.x) > 0.55 for p in t.p):
                hit = y
        if hit is None:
            body.append(t)
        elif hit == axle_y[0] and sum(p.x for p in t.p) > 0:
            wheel.append(t)
    lo, hi = bounds([p for t in wheel for p in t.p], 0)
    centre = Vector(((lo + hi) / 2, axle_y[0], radius))
    axles = [[round((lo + hi) / 2, 3), round(-y, 3), radius, round(hi - lo, 3)] for y in axle_y]
    wheel = wheel_unit(wheel, centre, radius, hi - lo)
    body = visible(single_sided(body))
    for t in body:
        mid = (t.p[0] + t.p[1] + t.p[2]) / 3
        seen = [sample(tuple((t.uv[0][i] * a + t.uv[1][i] * b + t.uv[2][i] * c) for i in (0, 1)))
                for a, b, c in ((0.34, 0.33, 0.33), (0.7, 0.15, 0.15), (0.15, 0.7, 0.15), (0.15, 0.15, 0.7))]
        if mid.y < front + 1.7 and mid.z > 1.0:  # the cab
            if all(v.max() < 0.16 for v in seen) and mid.z > 1.5:
                t.kind = GLASS
            elif sum(v.min() > 0.55 for v in seen) >= 3 and mid.z < 2.6 and abs(mid.x) < 1.2:
                t.kind = PAINT
    uv = (0.001, 0.999)
    for k in (-1, 1):
        body += box(k * 0.9, rear - 0.02, 1.0, 0.24, 0.07, 0.13, TAIL, (1, 0.04, 0.03), uv)
        body += box(k * 0.82, front + 0.05, 0.98, 0.2, 0.05, 0.14, HEAD, (1, 1, 1), uv)
    fleet['truck'] = finish('truck', body, wheel, axles, texture, (16000, 2400, 500, 100), False)


fleet = {}
bake_bus(fleet)
truck_parts(fleet)
OUT.write_text('// Generated by tools/bake-heavy.py. Sources in CREDITS.md.\n'
               'window.HEAVY_BODIES = ' + json.dumps(fleet) + ';\n')
print('wrote', OUT.stat().st_size, flush=True)
